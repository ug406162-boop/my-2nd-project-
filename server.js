import express from 'express';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';
import dotenv from 'dotenv';
import { ObjectId } from 'mongodb';
import { GoogleGenAI, Type } from '@google/genai';
import mammoth from 'mammoth';
import {
  MONGODB_DB_NAME,
  connectToDatabase,
  pingDatabase,
  getMongoStatus,
  sanitizeDoc,
  sanitizeDocs,
} from './lib/mongodb.js';

const require = createRequire(import.meta.url);
const pdfParse = require('pdf-parse');

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Parse CLI flags and environment variables
const args = process.argv.slice(2);
let PORT = parseInt(process.env.PORT || '3000', 10);
let HOST = '0.0.0.0';

for (let i = 0; i < args.length; i++) {
  if (args[i] === '--port' && args[i + 1]) {
    PORT = parseInt(args[i + 1], 10);
    i++;
  } else if (args[i].startsWith('--port=')) {
    PORT = parseInt(args[i].split('=')[1], 10);
  } else if (args[i] === '--host' && args[i + 1]) {
    HOST = args[i + 1];
    i++;
  } else if (args[i].startsWith('--host=')) {
    HOST = args[i].split('=')[1];
  }
}

const app = express();
const httpServer = http.createServer(app);

// Safe process error handlers to prevent restart loops
process.on('unhandledRejection', (reason) => {
  console.warn('[process] Unhandled Rejection safely caught:', reason?.message || reason);
});

process.on('uncaughtException', (err) => {
  console.error('[process] Uncaught Exception safely caught:', err?.message || err);
});

httpServer.on('clientError', (err, socket) => {
  if (err.code === 'ECONNRESET' || !socket.writable) {
    return;
  }
  socket.end('HTTP/1.1 400 Bad Request\r\n\r\n');
});

// Middleware for parsing JSON with generous payload limit for CV uploads
app.use(express.json({ limit: '15mb' }));
app.use(express.urlencoded({ extended: true, limit: '15mb' }));

// CORS headers for safety
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
  if (req.method === 'OPTIONS') {
    return res.sendStatus(200);
  }
  next();
});

// -------------------------------------------------------------
// Database Layer: MongoDB Atlas (Database: careermatch) with Local JSON Fallback
// -------------------------------------------------------------
const DB_DIR = path.resolve(__dirname, 'data');
const DB_FILE = path.resolve(DB_DIR, 'db.json');

function initDB() {
  if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_FILE)) {
    const empty = {
      users: [],
      jobs: [],
      applications: [],
      candidateProfiles: {},
      employerProfiles: {},
    };
    fs.writeFileSync(DB_FILE, JSON.stringify(empty, null, 2), 'utf-8');
    return empty;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return {
      users: parsed.users || [],
      jobs: parsed.jobs || [],
      applications: parsed.applications || [],
      candidateProfiles: parsed.candidateProfiles || {},
      employerProfiles: parsed.employerProfiles || {},
    };
  } catch (e) {
    console.error('Error reading db.json, re-initializing clean database:', e);
    const empty = {
      users: [],
      jobs: [],
      applications: [],
      candidateProfiles: {},
      employerProfiles: {},
    };
    fs.writeFileSync(DB_FILE, JSON.stringify(empty, null, 2), 'utf-8');
    return empty;
  }
}

let db = initDB();

function saveDB() {
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf-8');
  } catch (err) {
    console.error('Failed to save to db.json:', err);
  }
}

// MongoDB Atlas Configuration & Collections via Reusable Module (lib/mongodb.js)
let migrationCompleted = false;

function escapeRegex(value) {
  return String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildIdFilter(id) {
  if (typeof id === 'string' && ObjectId.isValid(id) && String(new ObjectId(id)) === id) {
    return { $or: [{ id }, { _id: new ObjectId(id) }] };
  }
  return { id };
}

async function getActiveCollections() {
  const status = getMongoStatus();
  if (status.connected) {
    const conn = await connectToDatabase({ silent: true });
    if (conn.connected && conn.collections) {
      return conn.collections;
    }
  }
  return null;
}

async function initMongoDB(forceReconnect = false) {
  const conn = await connectToDatabase({ forceReconnect });
  if (conn.connected && conn.collections) {
    if (!migrationCompleted) {
      await migrateLocalDataToMongo(conn.collections);
      migrationCompleted = true;
    }
    return true;
  }
  return false;
}

async function migrateLocalDataToMongo(collections) {
  if (!collections) return;
  try {
    const local = initDB();

    // Only seed into empty collections so existing MongoDB Atlas records are never overwritten or deleted
    const userCount = await collections.users.countDocuments();
    if (userCount === 0 && local.users && local.users.length > 0) {
      await collections.users.insertMany(local.users.map((u) => ({ ...u })));
      console.log(`[Database Migration] Seeded ${local.users.length} users into empty MongoDB collection.`);
    }

    const jobCount = await collections.jobs.countDocuments();
    if (jobCount === 0 && local.jobs && local.jobs.length > 0) {
      await collections.jobs.insertMany(local.jobs.map((j) => ({ ...j })));
      console.log(`[Database Migration] Seeded ${local.jobs.length} jobs into empty MongoDB collection.`);
    }

    const appCount = await collections.applications.countDocuments();
    if (appCount === 0 && local.applications && local.applications.length > 0) {
      await collections.applications.insertMany(local.applications.map((a) => ({ ...a })));
      console.log(`[Database Migration] Seeded ${local.applications.length} applications into empty MongoDB collection.`);
    }

    const candCount = await collections.candidateProfiles.countDocuments();
    if (candCount === 0 && local.candidateProfiles && Object.keys(local.candidateProfiles).length > 0) {
      const docs = Object.entries(local.candidateProfiles).map(([id, prof]) => ({
        id: prof.id || id,
        ...prof,
      }));
      if (docs.length > 0) {
        await collections.candidateProfiles.insertMany(docs);
        console.log(`[Database Migration] Seeded ${docs.length} candidate profiles into empty MongoDB collection.`);
      }
    }

    const empCount = await collections.employerProfiles.countDocuments();
    if (empCount === 0 && local.employerProfiles && Object.keys(local.employerProfiles).length > 0) {
      const docs = Object.entries(local.employerProfiles).map(([id, prof]) => ({
        id: prof.id || id,
        ...prof,
      }));
      if (docs.length > 0) {
        await collections.employerProfiles.insertMany(docs);
        console.log(`[Database Migration] Seeded ${docs.length} employer profiles into empty MongoDB collection.`);
      }
    }
  } catch (migErr) {
    console.error('[Database Migration] Notice during empty-collection check:', migErr?.message || migErr);
  }
}

// -------------------------------------------------------------
// Authoritative Data Access Methods (MongoDB Atlas `careermatch` / JSON Fallback)
// -------------------------------------------------------------
async function dbFindUser(filterFn, mongoQuery) {
  const cols = await getActiveCollections();
  if (cols && mongoQuery) {
    let doc = await cols.users.findOne(mongoQuery);
    if (!doc && mongoQuery.email && typeof mongoQuery.email === 'string') {
      const ciQuery = {
        ...mongoQuery,
        email: { $regex: `^${escapeRegex(mongoQuery.email)}$`, $options: 'i' },
      };
      doc = await cols.users.findOne(ciQuery);
    }
    return sanitizeDoc(doc);
  }
  return db.users.find(filterFn) || null;
}

async function dbCreateUser(userDoc) {
  const cols = await getActiveCollections();
  if (cols) {
    await cols.users.insertOne({ ...userDoc });
  }
  db.users.push(userDoc);
  saveDB();
  return userDoc;
}

async function dbGetCandidateProfile(id) {
  const cols = await getActiveCollections();
  if (cols) {
    const doc = await cols.candidateProfiles.findOne({ $or: [{ id }, { userId: id }] });
    return sanitizeDoc(doc);
  }
  return db.candidateProfiles[id] || null;
}

async function dbSaveCandidateProfile(id, profile) {
  const payload = { ...profile, id, updatedAt: new Date().toISOString() };
  delete payload._id;
  const cols = await getActiveCollections();
  if (cols) {
    await cols.candidateProfiles.updateOne({ id }, { $set: payload }, { upsert: true });
    const savedDoc = await cols.candidateProfiles.findOne({ id });
    db.candidateProfiles[id] = { ...(db.candidateProfiles[id] || {}), ...payload };
    saveDB();
    return sanitizeDoc(savedDoc) || payload;
  }
  db.candidateProfiles[id] = { ...(db.candidateProfiles[id] || {}), ...payload };
  saveDB();
  return db.candidateProfiles[id];
}

async function dbGetEmployerProfile(id) {
  const cols = await getActiveCollections();
  if (cols) {
    const doc = await cols.employerProfiles.findOne({ $or: [{ id }, { userId: id }] });
    return sanitizeDoc(doc);
  }
  return db.employerProfiles[id] || null;
}

async function dbSaveEmployerProfile(id, profile) {
  const payload = { ...profile, id, updatedAt: new Date().toISOString() };
  delete payload._id;
  const cols = await getActiveCollections();
  if (cols) {
    await cols.employerProfiles.updateOne({ id }, { $set: payload }, { upsert: true });
    const savedDoc = await cols.employerProfiles.findOne({ id });
    db.employerProfiles[id] = { ...(db.employerProfiles[id] || {}), ...payload };
    saveDB();
    return sanitizeDoc(savedDoc) || payload;
  }
  db.employerProfiles[id] = { ...(db.employerProfiles[id] || {}), ...payload };
  saveDB();
  return db.employerProfiles[id];
}

async function dbGetAllCandidateProfiles() {
  const cols = await getActiveCollections();
  if (cols) {
    const docs = await cols.candidateProfiles.find({}).toArray();
    return sanitizeDocs(docs);
  }
  return Object.values(db.candidateProfiles);
}

async function dbGetJobs(filter = {}) {
  const cols = await getActiveCollections();
  if (cols) {
    const query = {};
    if (filter.employerId) query.employerId = filter.employerId;
    if (filter.status) query.status = filter.status;
    const docs = await cols.jobs.find(query).sort({ createdAt: -1 }).toArray();
    return sanitizeDocs(docs);
  }
  let results = [...db.jobs];
  if (filter.employerId) results = results.filter((j) => j.employerId === filter.employerId);
  if (filter.status) results = results.filter((j) => j.status === filter.status);
  return results;
}

function extractSalaryNumeric(salaryRange) {
  const match = String(salaryRange || '').replace(/,/g, '').match(/\d+/);
  return match ? parseInt(match[0], 10) : 0;
}

async function dbGetJobsPaginated(options = {}) {
  const {
    employerId,
    status,
    search,
    department,
    workplaceType,
    experienceLevel,
    sort = 'latest',
    skills = [],
    page,
    limit,
  } = options;

  const hasPagination = page !== undefined || limit !== undefined;
  const parsedLimit = hasPagination ? Math.min(50, Math.max(1, parseInt(limit, 10) || 6)) : 0;
  const requestedPage = hasPagination ? Math.max(1, parseInt(page, 10) || 1) : 1;
  const skip = hasPagination ? (requestedPage - 1) * parsedLimit : 0;

  const cols = await getActiveCollections();
  if (cols) {
    const baseQuery = {};
    if (employerId) baseQuery.employerId = employerId;
    if (status) baseQuery.status = status;

    const query = { ...baseQuery };
    if (department && department !== 'All') query.department = department;
    if (workplaceType && workplaceType !== 'All') query.workplaceType = workplaceType;
    if (experienceLevel && experienceLevel !== 'All') query.experienceLevel = experienceLevel;

    if (search && search.trim()) {
      const rx = { $regex: escapeRegex(search.trim()), $options: 'i' };
      query.$or = [
        { title: rx },
        { company: rx },
        { description: rx },
        { location: rx },
        { department: rx },
        { requiredSkills: rx },
      ];
    }

    const [totalJobs, distinctDepts, distinctWorkplaces] = await Promise.all([
      cols.jobs.countDocuments(query),
      cols.jobs.distinct('department', baseQuery),
      cols.jobs.distinct('workplaceType', baseQuery),
    ]);

    const totalPages = hasPagination
      ? (totalJobs === 0 ? 0 : Math.ceil(totalJobs / parsedLimit))
      : (totalJobs > 0 ? 1 : 0);

    let docs = [];
    if (sort === 'match' && Array.isArray(skills) && skills.length > 0) {
      const allMatching = sanitizeDocs(await cols.jobs.find(query).sort({ createdAt: -1 }).toArray());
      allMatching.sort((a, b) => {
        const mA = calculateJobMatchScore({ skills }, a).matchPercentage;
        const mB = calculateJobMatchScore({ skills }, b).matchPercentage;
        return mB - mA;
      });
      docs = hasPagination ? allMatching.slice(skip, skip + parsedLimit) : allMatching;
    } else if (sort === 'salary') {
      const pipeline = [
        { $match: query },
        {
          $addFields: {
            _salaryNum: {
              $convert: {
                input: {
                  $let: {
                    vars: { m: { $regexFind: { input: { $ifNull: ['$salaryRange', ''] }, regex: /[0-9,]+/ } } },
                    in: { $replaceAll: { input: { $ifNull: ['$$m.match', '0'] }, find: ',', replacement: '' } },
                  },
                },
                to: 'double',
                onError: 0,
                onNull: 0,
              },
            },
          },
        },
        { $sort: { _salaryNum: -1, createdAt: -1 } },
        { $skip: skip },
        ...(hasPagination ? [{ $limit: parsedLimit }] : []),
        { $project: { _salaryNum: 0 } },
      ];
      docs = sanitizeDocs(await cols.jobs.aggregate(pipeline).toArray());
    } else {
      let cursor = cols.jobs.find(query).sort({ createdAt: -1 }).skip(skip);
      if (hasPagination) {
        cursor = cursor.limit(parsedLimit);
      }
      docs = sanitizeDocs(await cursor.toArray());
    }

    return {
      jobs: docs,
      currentPage: requestedPage,
      totalPages,
      totalJobs,
      limit: hasPagination ? parsedLimit : totalJobs,
      hasNextPage: hasPagination ? requestedPage < totalPages : false,
      hasPreviousPage: hasPagination ? requestedPage > 1 && totalPages > 0 : false,
      facets: {
        departments: distinctDepts.filter(Boolean).sort(),
        workplaceTypes: distinctWorkplaces.filter(Boolean).sort(),
      },
    };
  }

  // Persistent JSON fallback (mirrors exact same filter, sort, skip & limit behavior)
  let baseList = [...db.jobs];
  if (employerId) baseList = baseList.filter((j) => j.employerId === employerId);
  if (status) baseList = baseList.filter((j) => j.status === status);

  const distinctDepts = Array.from(new Set(baseList.map((j) => j.department).filter(Boolean))).sort();
  const distinctWorkplaces = Array.from(new Set(baseList.map((j) => j.workplaceType).filter(Boolean))).sort();

  let filtered = baseList.filter((job) => {
    if (department && department !== 'All' && job.department !== department) return false;
    if (workplaceType && workplaceType !== 'All' && job.workplaceType !== workplaceType) return false;
    if (experienceLevel && experienceLevel !== 'All' && job.experienceLevel !== experienceLevel) return false;
    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      const hit =
        job.title?.toLowerCase().includes(q) ||
        job.company?.toLowerCase().includes(q) ||
        job.description?.toLowerCase().includes(q) ||
        job.location?.toLowerCase().includes(q) ||
        job.department?.toLowerCase().includes(q) ||
        (job.requiredSkills || []).some((s) => s.toLowerCase().includes(q));
      if (!hit) return false;
    }
    return true;
  });

  filtered.sort((a, b) => {
    if (sort === 'match' && Array.isArray(skills) && skills.length > 0) {
      const mA = calculateJobMatchScore({ skills }, a).matchPercentage;
      const mB = calculateJobMatchScore({ skills }, b).matchPercentage;
      return mB - mA;
    }
    if (sort === 'salary') {
      return extractSalaryNumeric(b.salaryRange) - extractSalaryNumeric(a.salaryRange);
    }
    return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
  });

  const totalJobs = filtered.length;
  const totalPages = hasPagination
    ? (totalJobs === 0 ? 0 : Math.ceil(totalJobs / parsedLimit))
    : (totalJobs > 0 ? 1 : 0);

  const paged = hasPagination ? filtered.slice(skip, skip + parsedLimit) : filtered;

  return {
    jobs: paged,
    currentPage: requestedPage,
    totalPages,
    totalJobs,
    limit: hasPagination ? parsedLimit : totalJobs,
    hasNextPage: hasPagination ? requestedPage < totalPages : false,
    hasPreviousPage: hasPagination ? requestedPage > 1 && totalPages > 0 : false,
    facets: {
      departments: distinctDepts,
      workplaceTypes: distinctWorkplaces,
    },
  };
}

async function dbGetJobById(id) {
  const cols = await getActiveCollections();
  if (cols) {
    const doc = await cols.jobs.findOne(buildIdFilter(id));
    return sanitizeDoc(doc);
  }
  return db.jobs.find((j) => j.id === id) || null;
}

async function dbCreateJob(jobDoc) {
  const cols = await getActiveCollections();
  if (cols) {
    await cols.jobs.insertOne({ ...jobDoc });
  }
  db.jobs.unshift(jobDoc);
  saveDB();
  return jobDoc;
}

async function dbUpdateJob(id, updates) {
  const cleanUpdates = { ...updates, updatedAt: new Date().toISOString() };
  delete cleanUpdates._id;
  const cols = await getActiveCollections();
  if (cols) {
    const filter = buildIdFilter(id);
    await cols.jobs.updateOne(filter, { $set: cleanUpdates });
    const doc = await cols.jobs.findOne(filter);
    const sanitized = sanitizeDoc(doc);
    const localIdx = db.jobs.findIndex((j) => j.id === id);
    if (localIdx !== -1) {
      db.jobs[localIdx] = { ...db.jobs[localIdx], ...cleanUpdates };
      saveDB();
    }
    return sanitized;
  }
  const existing = db.jobs.find((j) => j.id === id);
  if (!existing) return null;
  Object.assign(existing, cleanUpdates);
  saveDB();
  return existing;
}

async function dbDeleteJob(id) {
  const cols = await getActiveCollections();
  if (cols) {
    await cols.jobs.deleteOne(buildIdFilter(id));
    await cols.applications.deleteMany({ jobId: id });
  }
  const idx = db.jobs.findIndex((j) => j.id === id);
  if (idx !== -1) {
    db.jobs.splice(idx, 1);
  }
  db.applications = db.applications.filter((a) => a.jobId !== id);
  saveDB();
  return true;
}

async function dbGetApplications(filter = {}) {
  const cols = await getActiveCollections();
  if (cols) {
    const query = {};
    if (filter.candidateId) query.candidateId = filter.candidateId;
    if (filter.jobId) query.jobId = filter.jobId;
    if (filter.employerJobIds && Array.isArray(filter.employerJobIds)) {
      query.jobId = { $in: filter.employerJobIds };
    }
    const docs = await cols.applications.find(query).sort({ createdAt: -1 }).toArray();
    return sanitizeDocs(docs);
  }
  let list = [...db.applications];
  if (filter.candidateId) list = list.filter((a) => a.candidateId === filter.candidateId);
  if (filter.jobId) list = list.filter((a) => a.jobId === filter.jobId);
  if (filter.employerJobIds && Array.isArray(filter.employerJobIds)) {
    list = list.filter((a) => filter.employerJobIds.includes(a.jobId));
  }
  return list;
}

async function dbFindExistingApplication(jobId, candidateId, candidateEmail) {
  const cols = await getActiveCollections();
  if (cols) {
    const orConditions = [{ candidateId }];
    if (candidateEmail) {
      orConditions.push({ candidateEmail: candidateEmail.toLowerCase() });
      orConditions.push({ candidateEmail: { $regex: `^${escapeRegex(candidateEmail)}$`, $options: 'i' } });
    }
    const doc = await cols.applications.findOne({
      jobId,
      $or: orConditions,
    });
    return sanitizeDoc(doc);
  }
  return db.applications.find(
    (a) => a.jobId === jobId && (a.candidateId === candidateId || (candidateEmail && a.candidateEmail?.toLowerCase() === candidateEmail.toLowerCase()))
  ) || null;
}

async function dbCreateApplication(appDoc) {
  const cols = await getActiveCollections();
  if (cols) {
    await cols.applications.insertOne({ ...appDoc });
    await cols.jobs.updateOne(buildIdFilter(appDoc.jobId), { $inc: { applicantCount: 1 } });
  }
  db.applications.unshift(appDoc);
  const localJob = db.jobs.find((j) => j.id === appDoc.jobId);
  if (localJob) {
    localJob.applicantCount = (localJob.applicantCount || 0) + 1;
  }
  saveDB();
  return appDoc;
}

async function dbUpdateApplication(id, updates) {
  const cleanUpdates = { ...updates, updatedAt: new Date().toISOString() };
  delete cleanUpdates._id;
  const cols = await getActiveCollections();
  if (cols) {
    const filter = buildIdFilter(id);
    await cols.applications.updateOne(filter, { $set: cleanUpdates });
    const doc = await cols.applications.findOne(filter);
    const sanitized = sanitizeDoc(doc);
    const localApp = db.applications.find((a) => a.id === id);
    if (localApp) {
      Object.assign(localApp, cleanUpdates);
      saveDB();
    }
    return sanitized;
  }
  const application = db.applications.find((a) => a.id === id);
  if (!application) return null;
  Object.assign(application, cleanUpdates);
  saveDB();
  return application;
}

async function dbGetCounts() {
  const cols = await getActiveCollections();
  if (cols) {
    const [u, j, a, cp, ep] = await Promise.all([
      cols.users.countDocuments(),
      cols.jobs.countDocuments(),
      cols.applications.countDocuments(),
      cols.candidateProfiles.countDocuments(),
      cols.employerProfiles.countDocuments(),
    ]);
    return { users: u, jobs: j, applications: a, candidateProfiles: cp, employerProfiles: ep };
  }
  return {
    users: db.users.length,
    jobs: db.jobs.length,
    applications: db.applications.length,
    candidateProfiles: Object.keys(db.candidateProfiles || {}).length,
    employerProfiles: Object.keys(db.employerProfiles || {}).length,
  };
}

// -------------------------------------------------------------
// Initialize Google GenAI Server-Side (Zero Client Exposure)
// -------------------------------------------------------------
const apiKey = process.env.GEMINI_API_KEY;
let aiClient = null;

if (apiKey) {
  aiClient = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function cleanJsonOutput(raw) {
  let cleaned = (raw || '').trim();
  if (cleaned.startsWith('```json')) {
    cleaned = cleaned.replace(/^```json\s*/i, '').replace(/\s*```$/, '');
  } else if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```\s*/i, '').replace(/\s*```$/, '');
  }
  return cleaned.trim();
}

// -------------------------------------------------------------
// Unified Text Normalization Pipeline
// Preserves real resume structure while eliminating encoding noise
// -------------------------------------------------------------
function normalizeText(rawText) {
  if (!rawText || typeof rawText !== 'string') return '';
  return rawText
    // Remove UTF-8 Byte Order Mark (BOM)
    .replace(/^\uFEFF/, '')
    // Normalize newlines (\r\n, \r -> \n)
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    // Remove non-printable control characters except tab and newline
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, ' ')
    // Replace non-breaking spaces with standard space
    .replace(/\u00A0/g, ' ')
    // Normalize line endings and collapse excessive empty lines
    .split('\n')
    .map((line) => line.trimEnd())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

// -------------------------------------------------------------
// Multi-Format Text Extraction Engine (TXT, PDF, DOCX)
// -------------------------------------------------------------
async function extractTextFromUploadedFile(fileBase64, fileName, rawCvText) {
  const ext = (fileName || '').split('.').pop()?.toLowerCase() || '';

  // 1. Plain text directly provided (pasted text OR uploaded text file content)
  if (rawCvText && typeof rawCvText === 'string' && rawCvText.trim().length > 0) {
    const normalized = normalizeText(rawCvText);
    return {
      success: true,
      text: normalized,
      method: ext === 'txt' ? 'TXT' : (fileName === 'Pasted_Resume.txt' ? 'PASTE' : 'PLAINTEXT'),
      fileType: 'text/plain',
      fileSize: Buffer.byteLength(normalized, 'utf-8'),
    };
  }

  // 2. Base64 encoded file payload provided
  if (fileBase64 && typeof fileBase64 === 'string' && fileBase64.trim().length > 0) {
    const cleanBase64 = (fileBase64.includes(',') ? fileBase64.split(',')[1] : fileBase64).trim().replace(/\s+/g, '');
    const buffer = Buffer.from(cleanBase64, 'base64');
    const fileSize = buffer.length;

    // Handle TXT files
    if (ext === 'txt') {
      const text = buffer.toString('utf-8');
      const normalized = normalizeText(text);
      return {
        success: true,
        text: normalized,
        method: 'TXT',
        fileType: 'text/plain',
        fileSize,
      };
    }

    // Handle PDF files (with Gemini OCR fallback for scanned/image PDFs)
    if (ext === 'pdf') {
      try {
        const parser = new pdfParse.PDFParse({ data: buffer });
        const res = await parser.getText();
        let extracted = '';
        if (res && typeof res.text === 'string') {
          extracted = res.text.replace(/--\s*\d+\s+of\s+\d+\s*--/g, '');
        } else if (res && Array.isArray(res.pages)) {
          extracted = res.pages.map((p) => p.text).join('\n');
        }
        let normalized = normalizeText(extracted);

        // If text layer is missing or < 30 chars (scanned PDF), use Gemini Multimodal OCR
        if ((!normalized || normalized.length < 30) && aiClient) {
          try {
            console.log('[CV Extraction] Attempting Gemini OCR for scanned/image PDF...');
            const ocrResponse = await aiClient.models.generateContent({
              model: 'gemini-3.8-flash',
              contents: [
                {
                  inlineData: {
                    mimeType: 'application/pdf',
                    data: cleanBase64,
                  },
                },
                {
                  text: 'Transcribe all text from this scanned resume/CV PDF document accurately. Preserve all sections including contact info, summary, education, technical skills, projects, and work history. Return clean plain text without commentary.',
                },
              ],
            });
            const ocrNormalized = normalizeText(ocrResponse.text || '');
            if (ocrNormalized && ocrNormalized.length >= 30) {
              console.log(`[CV Extraction] Gemini OCR succeeded for PDF: ${ocrNormalized.length} chars.`);
              return {
                success: true,
                text: ocrNormalized,
                method: 'PDF_OCR',
                fileType: 'application/pdf',
                fileSize,
              };
            }
          } catch (ocrErr) {
            console.warn('[CV Extraction] Gemini PDF OCR notice:', ocrErr.message);
          }
        }

        if (!normalized || normalized.length < 30) {
          return {
            success: false,
            extractionFailed: true,
            error: 'Unable to extract readable text from this PDF file. Please ensure the document contains selectable text or paste your resume text.',
            method: 'PDF',
            fileType: 'application/pdf',
            fileSize,
            extractedLength: normalized ? normalized.length : 0,
          };
        }

        return {
          success: true,
          text: normalized,
          method: 'PDF',
          fileType: 'application/pdf',
          fileSize,
        };
      } catch (pdfErr) {
        console.error('[CV Extraction] PDF extraction failed:', pdfErr.message);

        // Try Gemini OCR even if pdfParse failed entirely
        if (aiClient) {
          try {
            console.log('[CV Extraction] Trying Gemini OCR after PDF parser error...');
            const ocrResponse = await aiClient.models.generateContent({
              model: 'gemini-3.8-flash',
              contents: [
                {
                  inlineData: {
                    mimeType: 'application/pdf',
                    data: cleanBase64,
                  },
                },
                {
                  text: 'Transcribe all text from this scanned resume/CV PDF document accurately. Return plain text.',
                },
              ],
            });
            const ocrNormalized = normalizeText(ocrResponse.text || '');
            if (ocrNormalized && ocrNormalized.length >= 30) {
              return {
                success: true,
                text: ocrNormalized,
                method: 'PDF_OCR',
                fileType: 'application/pdf',
                fileSize,
              };
            }
          } catch (e) {
            console.warn('[CV Extraction] Gemini OCR fallback error:', e.message);
          }
        }

        return {
          success: false,
          extractionFailed: true,
          error: 'Unable to extract readable text from this PDF file. Please ensure the document is not password-protected.',
          method: 'PDF',
          fileType: 'application/pdf',
          fileSize,
        };
      }
    }

    // Handle DOCX / DOC Word files
    if (ext === 'docx' || ext === 'doc') {
      try {
        const result = await mammoth.extractRawText({ buffer });
        const normalized = normalizeText(result.value || '');

        if (!normalized || normalized.length < 30) {
          return {
            success: false,
            extractionFailed: true,
            error: 'Unable to extract text from this document. Please try another PDF or DOCX file.',
            method: ext.toUpperCase(),
            fileType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            fileSize,
            extractedLength: normalized.length,
          };
        }

        return {
          success: true,
          text: normalized,
          method: ext.toUpperCase(),
          fileType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          fileSize,
        };
      } catch (docxErr) {
        console.error(`[CV Extraction] ${ext.toUpperCase()} extraction failed:`, docxErr.message);
        return {
          success: false,
          extractionFailed: true,
          error: 'Unable to extract text from this Word document. Please save as PDF or DOCX and retry.',
          method: ext.toUpperCase(),
          fileType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          fileSize,
        };
      }
    }

    // Handle CV Photos and Scanned Images (PNG, JPG, JPEG, WEBP)
    if (['png', 'jpg', 'jpeg', 'webp'].includes(ext)) {
      const mime = ext === 'png' ? 'image/png' : (ext === 'webp' ? 'image/webp' : 'image/jpeg');
      if (aiClient) {
        try {
          console.log(`[CV Extraction] Running Gemini OCR on image CV (${ext})...`);
          const ocrResponse = await aiClient.models.generateContent({
            model: 'gemini-3.8-flash',
            contents: [
              {
                inlineData: {
                  mimeType: mime,
                  data: cleanBase64,
                },
              },
              {
                text: 'Extract and transcribe all text from this resume/CV image verbatim. Include candidate name, contact details, education, technical skills, projects, and employment history. Return clean plain text without extra commentary.',
              },
            ],
          });
          const ocrNormalized = normalizeText(ocrResponse.text || '');
          if (ocrNormalized && ocrNormalized.length >= 30) {
            console.log(`[CV Extraction] Gemini OCR succeeded for image: ${ocrNormalized.length} chars.`);
            return {
              success: true,
              text: ocrNormalized,
              method: 'IMAGE_OCR',
              fileType: mime,
              fileSize,
            };
          }
        } catch (imgErr) {
          console.warn('[CV Extraction] Image OCR notice:', imgErr.message);
        }
      }
      return {
        success: false,
        extractionFailed: true,
        error: 'Unable to extract readable text from this image. Please upload a clear photo of your CV or a PDF/DOCX file.',
        method: 'IMAGE_OCR',
        fileType: mime,
        fileSize,
      };
    }

    // Generic UTF-8 fallback for other text-based uploads
    const text = buffer.toString('utf-8');
    const normalized = normalizeText(text);
    return {
      success: true,
      text: normalized,
      method: 'GENERIC_UTF8',
      fileType: 'application/octet-stream',
      fileSize,
    };
  }

  // 3. Fallback to raw text if provided
  if (rawCvText) {
    const normalized = normalizeText(rawCvText);
    return {
      success: true,
      text: normalized,
      method: 'PLAINTEXT_FALLBACK',
      fileType: 'text/plain',
      fileSize: Buffer.byteLength(normalized, 'utf-8'),
    };
  }

  return {
    success: false,
    extractionFailed: true,
    error: 'No document text or file payload provided.',
    method: 'NONE',
  };
}

// -------------------------------------------------------------
// CV Verification Helper: Reject Assignments, Papers, Reports
// -------------------------------------------------------------
function isDocumentLikelyNotCV(text, fileName) {
  const clean = (text || '').trim();
  if (clean.length < 40) {
    return { isNotCV: true, reason: 'Document text is empty or too brief to be a valid CV/resume.' };
  }

  const lower = clean.toLowerCase();

  const assignmentKeywords = [
    'assignment 1', 'assignment 2', 'assignment 3', 'assignment 4', 'assignment 5',
    'homework 1', 'homework 2', 'homework 3', 'homework 4', 'homework 5',
    'lab report', 'lab 1', 'lab 2', 'lab 3', 'problem set', 'problem 1', 'problem 2',
    'exercise 1', 'exercise 2', 'solution manual', 'lecture notes',
    'course syllabus', 'midterm exam', 'final examination', 'exam question',
    'term paper', 'student id:', 'instructor:', 'professor:', 'due date:',
    'submitted to the faculty of', 'in partial fulfillment of the requirements for the degree',
    'abstract\n', 'literature review', 'ieee transactions', 'doi:10.'
  ];

  let assignmentCount = 0;
  for (const kw of assignmentKeywords) {
    if (lower.includes(kw)) {
      assignmentCount++;
    }
  }

  const cvKeywords = [
    'experience', 'work experience', 'employment', 'education', 'skills',
    'technical skills', 'programming languages', 'curriculum vitae', 'resume', 'projects',
    'academic projects', 'software projects', 'personal projects', 'contact', 'phone', 'email',
    'degree', 'university', 'college', 'bachelor', 'master', 'bs computer science',
    'coursework', 'relevant coursework', 'career objective', 'professional summary',
    'certifications', 'achievements', 'cgpa', 'gpa', 'languages'
  ];

  let cvCount = 0;
  for (const kw of cvKeywords) {
    if (lower.includes(kw)) {
      cvCount++;
    }
  }

  const first150 = lower.slice(0, 150);
  if (
    first150.startsWith('assignment') ||
    first150.startsWith('lab report') ||
    first150.startsWith('homework') ||
    first150.startsWith('problem set') ||
    first150.startsWith('solution') ||
    first150.includes('assignment #') ||
    first150.includes('assignment 1') ||
    first150.includes('assignment 2') ||
    first150.includes('homework #') ||
    first150.includes('lab #') ||
    first150.includes('course syllabus')
  ) {
    return {
      isNotCV: true,
      reason: 'Document heading specifies an academic assignment, lab report, or homework rather than a CV/resume.'
    };
  }

  if (assignmentCount >= 2 && cvCount < 3) {
    return {
      isNotCV: true,
      reason: 'Document appears to be an academic assignment, report, or paper rather than a CV/resume.'
    };
  }

  return { isNotCV: false };
}

// -------------------------------------------------------------
// Deterministic CV Validator & Parser (Fallback & Offline)
// Accurately validates and extracts Student/Fresher CVs without inventing data
// -------------------------------------------------------------
function deterministicValidateAndParseCV(cleanText, fileName) {
  const lower = cleanText.toLowerCase();

  const techVocabulary = [
    'JavaScript', 'TypeScript', 'Python', 'Java', 'C++', 'C#', 'C', 'Go', 'Golang', 'Rust', 'Ruby', 'PHP', 'Swift', 'Kotlin', 'Dart', 'SQL', 'NoSQL',
    'React', 'React.js', 'React Native', 'Next.js', 'Vue', 'Vue.js', 'Angular', 'Node.js', 'Node', 'Express', 'Express.js', 'Django', 'Flask', 'FastAPI', 'Spring Boot', 'Spring',
    'HTML', 'HTML5', 'CSS', 'CSS3', 'Tailwind', 'Tailwind CSS', 'Bootstrap', 'Sass', 'PostgreSQL', 'Postgres', 'MySQL', 'MongoDB', 'Redis', 'SQLite', 'Firebase', 'Supabase',
    'Docker', 'Kubernetes', 'AWS', 'GCP', 'Azure', 'Git', 'GitHub', 'GitLab', 'GraphQL', 'REST', 'RESTful API', 'Linux', 'Unix', 'CI/CD', 'Agile', 'Scrum', 'Figma', 'Postman',
    'Data Structures', 'Algorithms', 'OOP', 'Object-Oriented Programming', 'Machine Learning', 'AI', 'Deep Learning', 'Pandas', 'NumPy', 'TensorFlow', 'PyTorch', 'WebSockets',
    'Unit Testing', 'Jest', 'Mocha', 'Cypress', 'Webpack', 'Vite', 'Babel', 'Redux', 'Zustand', 'Prisma', 'Drizzle', 'Sequelize', 'TypeORM',
    'Software Engineering', 'Database Systems', 'Computer Networks', 'Operating Systems', 'System Design'
  ];

  const detectedSkills = [];
  for (const skill of techVocabulary) {
    const escaped = skill.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (new RegExp(`(?:^|[^a-zA-Z0-9_#+])${escaped}(?:$|[^a-zA-Z0-9_#+])`, 'i').test(cleanText)) {
      if (!detectedSkills.some((s) => s.toLowerCase() === skill.toLowerCase())) {
        detectedSkills.push(skill);
      }
    }
  }

  // Also dynamically parse skills from explicit Skills / Technologies header lines
  const linesForSkills = cleanText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  let inSkillsSection = false;
  for (let i = 0; i < linesForSkills.length; i++) {
    const line = linesForSkills[i];
    const lLower = line.toLowerCase();
    if (/\b(technical skills|programming languages|technologies|core competencies|skills & tools|skills)\b/i.test(lLower) && lLower.length < 40) {
      inSkillsSection = true;
      // Also check inline skills on same line after colon: e.g. "Skills: React, Node, Python"
      const colonIdx = line.indexOf(':');
      if (colonIdx !== -1) {
        const afterColon = line.slice(colonIdx + 1);
        const tokens = afterColon.split(/[,•|;\/]/).map((t) => t.trim().replace(/^[-*•\s]+/, '')).filter((t) => t.length >= 2 && t.length <= 25);
        for (const tok of tokens) {
          if (!/^(and|with|including|etc)\.?$/i.test(tok) && !detectedSkills.some((s) => s.toLowerCase() === tok.toLowerCase())) {
            detectedSkills.push(tok);
          }
        }
      }
      continue;
    }
    if (inSkillsSection) {
      if (/\b(experience|education|projects|certifications|awards|summary|languages)\b/i.test(lLower) && lLower.length < 35) {
        inSkillsSection = false;
        break;
      }
      const cleanedLine = line.replace(/^[A-Za-z\s]+:\s*/, '');
      const tokens = cleanedLine.split(/[,•|;\/]/).map((t) => t.trim().replace(/^[-*•\s]+/, '')).filter((t) => t.length >= 2 && t.length <= 25);
      for (const tok of tokens) {
        if (!/^(and|with|including|etc)\.?$/i.test(tok) && !detectedSkills.some((s) => s.toLowerCase() === tok.toLowerCase())) {
          detectedSkills.push(tok);
        }
      }
    }
  }

  const emailMatch = cleanText.match(/[\w.-]+@[\w.-]+\.\w+/);
  const phoneMatch = cleanText.match(/(?:\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/) || cleanText.match(/\+?\d{10,14}/);

  const hasEducation = /\b(education|degree|bachelor|master|phd|bs|bsc|b\.tech|btech|be|b\.e|bca|mca|m\.tech|mtech|ms|msc|b\.s|b\.sc|university|college|institute|cgpa|gpa|coursework)\b/i.test(cleanText);
  const hasSkills = /\b(skills|technical skills|programming languages|technologies|tools|web development|database)\b/i.test(cleanText) || detectedSkills.length >= 1;
  const hasProjects = /\b(projects|academic projects|software projects|personal projects|portfolio)\b/i.test(cleanText);
  const hasExperience = /\b(experience|work experience|employment|internship|professional experience)\b/i.test(cleanText);
  const hasSummary = /\b(summary|objective|career objective|professional summary|about me|profile)\b/i.test(cleanText);
  const hasContact = !!(emailMatch || phoneMatch);

  const signalCount = [hasContact, hasEducation, hasSkills, hasProjects, hasExperience, hasSummary].filter(Boolean).length;

  // A legitimate student CV has education + skills/projects, or 2+ clear CV indicators
  const isValidCV = signalCount >= 2 || (hasEducation && (hasSkills || hasProjects)) || (hasProjects && (hasSkills || hasContact));

  if (!isValidCV) {
    return {
      isCV: false,
      error: 'This document does not appear to be a CV/resume. Please upload a valid CV containing your education, skills, projects, experience, or professional background.',
    };
  }

  const lines = cleanText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

  // Extract Name from top lines
  let extractedName = '';
  const nonNameKeywords = ['curriculum vitae', 'resume', 'cv', 'contact', 'email', 'phone', 'summary', 'education', 'skills', 'projects', 'assignment', 'homework'];
  for (let i = 0; i < Math.min(6, lines.length); i++) {
    const line = lines[i];
    const lineLower = line.toLowerCase();
    if (nonNameKeywords.some((kw) => lineLower === kw || lineLower.startsWith(kw + ':'))) continue;
    if (line.includes('@') || /\d{3}/.test(line)) continue;
    const words = line.split(/\s+/);
    if (words.length >= 1 && words.length <= 4 && words.every((w) => /^[A-Za-z.'-]+$/.test(w))) {
      extractedName = line;
      break;
    }
  }

  // Extract Education (Real degree and university if present)
  const education = [];
  const degreeRegex = /(Bachelor(?:\s+of\s+[A-Za-z\s]+)?|B\.?Tech(?:\s+in\s+[A-Za-z\s]+)?|B\.?E\.?(?:\s+in\s+[A-Za-z\s]+)?|BCA|MCA|BS(?:c)?(?:\s+in\s+[A-Za-z\s]+|\s+[A-Za-z\s]+)?|Master(?:\s+of\s+[A-Za-z\s]+)?|M\.?Tech(?:\s+in\s+[A-Za-z\s]+)?|MS(?:c)?(?:\s+in\s+[A-Za-z\s]+|\s+[A-Za-z\s]+)?|Associate(?:\s+degree)?|Doctor(?:\s+of\s+[A-Za-z\s]+)?|PhD|B\.S\.|M\.S\.)/i;
  const universityRegex = /([A-Z][A-Za-z\s&.-]*(?:University|College|Institute|Academy|School|Polytechnic)[A-Za-z\s&.-]*)/;
  const yearRegex = /\b(201\d|202\d)\b/;

  let degreeFound = '';
  let instFound = '';
  let yearFound = '';

  for (const line of lines) {
    if (!degreeFound) {
      const dm = line.match(degreeRegex);
      if (dm) degreeFound = line.slice(0, 80).trim();
    }
    if (!instFound) {
      const um = line.match(universityRegex);
      if (um) instFound = um[0].trim();
    }
    if (!yearFound) {
      const ym = line.match(yearRegex);
      if (ym) yearFound = ym[0];
    }
  }

  if (degreeFound || instFound) {
    education.push({
      id: `edu-${Date.now()}-0`,
      degree: degreeFound || 'Degree / Formal Studies',
      institution: instFound || 'University / Higher Education Institution',
      year: yearFound || 'Graduated / In Progress',
    });
  }

  // Extract Projects
  const projects = [];
  let inProjects = false;
  let currentProject = null;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const lLower = line.toLowerCase();
    if (/\b(projects|academic projects|software projects|selected projects)\b/i.test(lLower) && lLower.length < 35) {
      inProjects = true;
      continue;
    }
    if (inProjects) {
      if (/\b(experience|education|skills|certifications|extracurricular|languages|references|achievements)\b/i.test(lLower) && lLower.length < 35) {
        inProjects = false;
        if (currentProject) {
          projects.push(currentProject);
          currentProject = null;
        }
        break;
      }
      if (/^[•*-]\s+[A-Z]/.test(line) || (/^[A-Z][A-Za-z0-9\s-_:]{3,45}$/.test(line) && !line.includes('.'))) {
        if (currentProject) {
          projects.push(currentProject);
        }
        currentProject = {
          id: `proj-${Date.now()}-${projects.length}`,
          title: line.replace(/^[•*-]\s*/, '').trim(),
          description: '',
          tech: [],
        };
      } else if (currentProject) {
        currentProject.description = currentProject.description ? `${currentProject.description} ${line}` : line;
        for (const skill of techVocabulary) {
          if (new RegExp(`(?:^|[^a-zA-Z0-9_#+])${skill.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:$|[^a-zA-Z0-9_#+])`, 'i').test(line)) {
            if (!currentProject.tech.includes(skill)) {
              currentProject.tech.push(skill);
            }
            if (!detectedSkills.some((s) => s.toLowerCase() === skill.toLowerCase())) {
              detectedSkills.push(skill);
            }
          }
        }
      }
    }
  }
  if (currentProject) {
    projects.push(currentProject);
  }

  // Extract Summary / Objective if present
  let bio = '';
  let inBio = false;
  for (const line of lines) {
    const lLower = line.toLowerCase();
    if (/\b(objective|career objective|professional summary|summary|about me)\b/i.test(lLower) && lLower.length < 35) {
      inBio = true;
      continue;
    }
    if (inBio) {
      if (/\b(education|skills|experience|projects|certifications)\b/i.test(lLower) && lLower.length < 35) {
        inBio = false;
        break;
      }
      bio = bio ? `${bio} ${line}` : line;
      if (bio.length > 250) break;
    }
  }

  // Real Work Experience only. DO NOT invent fake data for students!
  const experience = [];
  let inExp = false;
  let currentExp = null;
  for (const line of lines) {
    const lLower = line.toLowerCase();
    if (/\b(work experience|professional experience|employment history)\b/i.test(lLower) && lLower.length < 35) {
      inExp = true;
      continue;
    }
    if (inExp) {
      if (/\b(education|skills|projects|certifications|languages|achievements)\b/i.test(lLower) && lLower.length < 35) {
        inExp = false;
        if (currentExp) {
          experience.push(currentExp);
          currentExp = null;
        }
        break;
      }
      if (/^[•*-]\s+[A-Z]/.test(line) || (/^[A-Z][A-Za-z0-9\s,|-]{3,50}$/.test(line) && (line.includes(' at ') || line.includes(' - ') || line.includes('|')))) {
        if (currentExp) {
          experience.push(currentExp);
        }
        const parts = line.replace(/^[•*-]\s*/, '').split(/[-|]| at /);
        currentExp = {
          id: `exp-${Date.now()}-${experience.length}`,
          role: parts[0]?.trim() || 'Contributor',
          company: parts[1]?.trim() || 'Organization',
          duration: 'Documented Period',
          description: '',
          highlights: [],
        };
      } else if (currentExp) {
        currentExp.description = currentExp.description ? `${currentExp.description} ${line}` : line;
      }
    }
  }
  if (currentExp) {
    experience.push(currentExp);
  }

  let title = 'Technical Candidate';
  if (degreeFound && degreeFound.toLowerCase().includes('computer science')) {
    title = 'Computer Science Graduate';
  } else if (detectedSkills.length > 0) {
    title = `${detectedSkills[0]} Developer`;
  }

  const cleanProfile = {
    name: extractedName,
    email: emailMatch ? emailMatch[0] : '',
    phone: phoneMatch ? phoneMatch[0] : '',
    location: '',
    title,
    bio: bio || '',
    skills: detectedSkills,
    experience,
    education,
    projects,
    uploadedFileName: fileName || 'Uploaded_CV.pdf',
    uploadedAt: new Date().toISOString(),
  };

  const skillCount = cleanProfile.skills.length;
  const expCount = cleanProfile.experience.length;
  const eduCount = cleanProfile.education.length;
  const projCount = cleanProfile.projects.length;

  const baseScore = Math.min(95, Math.max(50, skillCount * 5 + eduCount * 15 + projCount * 10 + expCount * 12));

  const summaryParts = [];
  if (skillCount > 0) summaryParts.push(`${skillCount} verified skill(s)`);
  if (eduCount > 0) summaryParts.push(`${eduCount} academic credential(s)`);
  if (projCount > 0) summaryParts.push(`${projCount} project(s)`);
  if (expCount > 0) summaryParts.push(`${expCount} work experience record(s)`);

  const summary = summaryParts.length > 0
    ? `Extracted ${summaryParts.join(', ')} from document "${fileName}".`
    : `Candidate profile and academic background successfully verified from "${fileName}".`;

  const analysis = {
    atsScore: baseScore,
    summary,
    strengths: [
      ...(cleanProfile.skills.length > 0 ? [`Verified skills: ${cleanProfile.skills.slice(0, 6).join(', ')}`] : []),
      ...(cleanProfile.education.length > 0 ? [`Academic credentials: ${cleanProfile.education.map((e) => e.degree).join(', ')}`] : []),
      ...(cleanProfile.projects.length > 0 ? [`Documented ${cleanProfile.projects.length} academic/software project(s)`] : []),
      ...(cleanProfile.experience.length > 0 ? [`Documented work history across ${cleanProfile.experience.length} position(s)`] : []),
    ],
    weaknesses: [
      ...(cleanProfile.skills.length < 5 ? ['CV lists fewer than 5 explicit technical competencies'] : []),
      ...(cleanProfile.experience.length === 0 ? ['No commercial work experience records documented (Fresher/Student profile)'] : []),
    ],
    missingKeywords: ['System Design', 'CI/CD Pipelines', 'Automated Testing'].filter(
      (k) => !cleanProfile.skills.map((s) => s.toLowerCase()).includes(k.toLowerCase())
    ),
    improvementTips: [
      'Include metrics or outcomes (e.g. performance, user adoption) in project descriptions.',
      'Ensure technical tools and frameworks are grouped clearly by category.',
    ],
    analyzedAt: new Date().toISOString(),
  };

  return {
    isCV: true,
    profile: cleanProfile,
    analysis,
  };
}

// -------------------------------------------------------------
// Deterministic Matching Engine
// Required Skills = 50%, Experience = 20%, Education = 10%, Projects = 10%, Preferred Skills = 10%
// -------------------------------------------------------------
function calculateJobMatchScore(candidate, job) {
  if (!candidate || !job) {
    return {
      jobId: job?.id || '',
      matchPercentage: 0,
      matchingSkills: [],
      missingSkills: job?.requiredSkills || [],
      matchingPreferredSkills: [],
      experienceMatch: 'No candidate profile data available.',
      educationMatch: 'No educational credentials verified.',
      projectRelevance: 'No relevant projects identified.',
      matchRationale: 'Insufficient profile data to calculate compatibility.',
    };
  }

  const candSkills = (candidate.skills || []).map((s) => s.toLowerCase().trim()).filter(Boolean);
  const candExp = candidate.experience || [];
  const candEdu = candidate.education || [];
  const candProj = candidate.projects || [];

  const fullCandText = [
    ...candSkills,
    ...candExp.map((e) => `${e.role || ''} ${e.company || ''} ${e.description || ''} ${(e.highlights || []).join(' ')}`),
    ...candEdu.map((e) => `${e.degree || ''} ${e.institution || ''}`),
    ...candProj.map((p) => `${p.title || ''} ${p.description || ''} ${(p.tech || []).join(' ')}`),
  ].join(' ').toLowerCase();

  const reqSkills = job.requiredSkills || [];
  const prefSkills = job.preferredSkills || [];

  const hasSkillMatch = (skill) => {
    const s = (skill || '').toLowerCase().trim();
    if (!s) return false;
    if (candSkills.some((cs) => cs === s || cs.includes(s) || s.includes(cs))) return true;
    const escaped = s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (new RegExp(`\\b${escaped}\\b`, 'i').test(fullCandText)) return true;
    if (s === 'react' && candSkills.includes('react.js')) return true;
    if (s === 'node.js' && (candSkills.includes('node') || candSkills.includes('nodejs'))) return true;
    if (s === 'typescript' && candSkills.includes('ts')) return true;
    if (s === 'javascript' && candSkills.includes('js')) return true;
    if (s === 'k8s' && candSkills.includes('kubernetes')) return true;
    if (s === 'kubernetes' && candSkills.includes('k8s')) return true;
    if (s === 'postgres' && candSkills.includes('postgresql')) return true;
    if (s === 'postgresql' && candSkills.includes('postgres')) return true;
    return false;
  };

  const matchingSkills = [];
  const missingSkills = [];
  reqSkills.forEach((skill) => {
    if (hasSkillMatch(skill)) {
      matchingSkills.push(skill);
    } else {
      missingSkills.push(skill);
    }
  });

  const matchingPrefSkills = [];
  prefSkills.forEach((skill) => {
    if (hasSkillMatch(skill)) {
      matchingPrefSkills.push(skill);
    }
  });

  // 1. Required Skills Score (50%)
  let reqSkillScore = 0;
  if (reqSkills.length > 0) {
    const reqRatio = matchingSkills.length / reqSkills.length;
    reqSkillScore = Math.round(reqRatio * 50);
  } else {
    // When no specific required skills are configured on the job requisition,
    // benchmark against candidate's verified skills & project technical competencies
    reqSkillScore = candSkills.length > 0 ? Math.min(40, 15 + candSkills.length * 3) : (candProj.length > 0 ? 25 : 15);
  }

  // 2. Preferred Skills Score (10%)
  let prefSkillScore = 0;
  if (prefSkills.length > 0) {
    const prefRatio = matchingPrefSkills.length / prefSkills.length;
    prefSkillScore = Math.round(prefRatio * 10);
  } else {
    prefSkillScore = candSkills.length > 0 ? 7 : 4;
  }

  // 3. Experience Score (20%)
  let expScore = 0;
  let experienceEvidence = '';
  if (candExp.length === 0) {
    expScore = 0;
    experienceEvidence = 'No documented commercial work experience found on verified CV (Student/Fresher profile).';
  } else {
    let yearEstimate = candExp.length * 1.5;
    const expText = candExp.map((e) => `${e.role || ''} ${e.description || ''}`).join(' ').toLowerCase();
    const hasJobDomainKeywords = reqSkills.some((r) => expText.includes(r.toLowerCase()));

    if (hasJobDomainKeywords && candExp.length >= 2) {
      expScore = 20;
      experienceEvidence = `Candidate has ${candExp.length} documented role(s) (approx. ${Math.round(yearEstimate)}+ yrs) with direct domain experience in ${job.title}.`;
    } else if (hasJobDomainKeywords || candExp.length >= 1) {
      expScore = 15;
      experienceEvidence = `Candidate has ${candExp.length} role(s) documented with transferable engineering exposure.`;
    } else {
      expScore = 8;
      experienceEvidence = `Candidate has general employment records across ${candExp.length} role(s), but lacking direct keyword match to ${job.title}.`;
    }
  }

  // 4. Education Score (10%)
  let eduScore = 0;
  let educationEvidence = '';
  if (candEdu.length === 0) {
    eduScore = 2;
    educationEvidence = 'No academic degree or formal education listed in CV.';
  } else {
    const primaryDegree = candEdu[0];
    const degText = `${primaryDegree.degree || ''} ${primaryDegree.institution || ''}`.toLowerCase();
    const isTechDegree = degText.includes('computer') || degText.includes('software') || degText.includes('science') || degText.includes('engineering') || degText.includes('information') || degText.includes('data') || degText.includes('technology');

    if (isTechDegree) {
      eduScore = 10;
      educationEvidence = `Candidate completed ${primaryDegree.degree} at ${primaryDegree.institution}, matching technical field requirements.`;
    } else {
      eduScore = 7;
      educationEvidence = `Candidate completed ${primaryDegree.degree} at ${primaryDegree.institution}.`;
    }
  }

  // 5. Projects Score (10%)
  let projScore = 0;
  let projectEvidence = '';
  if (candProj.length === 0) {
    projScore = 0;
    projectEvidence = 'No individual technical projects listed.';
  } else {
    const hasOverlappingProject = candProj.some((p) => {
      const pTech = (p.tech || []).map((t) => t.toLowerCase());
      return reqSkills.some((r) => pTech.includes(r.toLowerCase()) || (p.description || '').toLowerCase().includes(r.toLowerCase()));
    });
    if (hasOverlappingProject) {
      projScore = 10;
      projectEvidence = `Candidate completed '${candProj[0].title}' utilizing relevant technologies (${(candProj[0].tech || []).join(', ') || 'applied tools'}), directly validating job requirements.`;
    } else {
      projScore = 6;
      projectEvidence = `Candidate has ${candProj.length} project(s) documented (${candProj.map((p) => p.title).join(', ')}).`;
    }
  }

  const rawTotal = reqSkillScore + prefSkillScore + expScore + eduScore + projScore;
  const matchPercentage = Math.max(0, Math.min(100, Math.round(rawTotal)));

  const matchRationale = reqSkills.length > 0
    ? `${candidate.name || 'Candidate'} matches ${matchingSkills.length} of ${reqSkills.length} required skills (${matchingSkills.join(', ') || 'none'}). ${experienceEvidence} ${educationEvidence}`
    : `${candidate.name || 'Candidate'} evaluated against general requisition scope for ${job.title}. ${educationEvidence} ${projectEvidence}`;

  const whyYouMatch = reqSkills.length > 0
    ? (matchingSkills.length > 0
        ? `Matches ${matchingSkills.length} of ${reqSkills.length} required qualifications (${matchingSkills.join(', ')}). ${educationEvidence} ${projectEvidence}`
        : `Candidate profile reviewed against ${job.title}. ${educationEvidence}`)
    : `Candidate profile reviewed against ${job.title} requisition. ${educationEvidence} ${projectEvidence}`;

  const areasToImprove = reqSkills.length > 0
    ? (missingSkills.length > 0
        ? `Develop competency in ${missingSkills.join(', ')} to increase compatibility with this requisition.`
        : 'All required technical competencies matched! Review system architecture and domain workflows prior to interview.')
    : 'No explicit required skill gaps configured for this role. Prepare project portfolio for technical review.';

  return {
    jobId: job.id,
    matchPercentage,
    matchingSkills,
    missingSkills,
    matchingPreferredSkills: matchingPrefSkills,
    experienceMatch: experienceEvidence,
    educationMatch: educationEvidence,
    projectRelevance: projectEvidence,
    whyYouMatch,
    areasToImprove,
    matchRationale,
  };
}

// -------------------------------------------------------------
// API Route: Authentication
// -------------------------------------------------------------
app.post('/api/auth/register', async (req, res) => {
  try {
    const { name, email, password, role, gender, company } = req.body;
    if (!name || !email || !password || !role) {
      return res.status(400).json({ error: 'Name, email, password, and role are required.' });
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanName = name.trim();

    if (password.length < 4) {
      return res.status(400).json({ error: 'Password must be at least 4 characters.' });
    }

    if (role === 'candidate' && !gender) {
      return res.status(400).json({ error: 'Gender selection is required for candidate registration.' });
    }

    if (role === 'employer' && (!company || !company.trim())) {
      return res.status(400).json({ error: 'Company Name is required for employer registration.' });
    }

    const existingUser = await dbFindUser(
      (u) => u.email.toLowerCase() === cleanEmail && u.role === role,
      { email: cleanEmail, role }
    );
    if (existingUser) {
      return res.status(400).json({ error: 'An account with this email already exists for this role.' });
    }

    const userId = `usr-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`;
    const newUser = {
      id: userId,
      name: cleanName,
      email: cleanEmail,
      password: password,
      role,
      gender: gender || '',
      company: company ? company.trim() : '',
      createdAt: new Date().toISOString(),
    };

    await dbCreateUser(newUser);

    let candidateProfile = null;
    let employerProfile = null;

    if (role === 'candidate') {
      candidateProfile = {
        id: userId,
        name: cleanName,
        email: cleanEmail,
        phone: '',
        location: '',
        gender: gender || '',
        title: '',
        avatar: '',
        bio: '',
        skills: [],
        experience: [],
        education: [],
        projects: [],
        cvAnalysis: null,
        uploadedFileName: null,
        uploadedAt: null,
      };
      await dbSaveCandidateProfile(userId, candidateProfile);
    } else {
      employerProfile = {
        id: userId,
        name: cleanName,
        company: company ? company.trim() : 'Organization',
        title: 'Hiring Manager',
        email: cleanEmail,
        location: '',
        website: '',
        about: '',
        avatar: '',
        industry: '',
        size: '',
      };
      await dbSaveEmployerProfile(userId, employerProfile);
    }

    const safeUser = {
      id: newUser.id,
      name: newUser.name,
      email: newUser.email,
      role: newUser.role,
      gender: newUser.gender,
      company: newUser.company,
    };

    return res.json({
      success: true,
      user: safeUser,
      candidateProfile,
      employerProfile,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Registration failed.' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password, role } = req.body;
    if (!email || !password || !role) {
      return res.status(400).json({
        success: false,
        message: 'Email, password, and role are required.',
        error: 'Email, password, and role are required.'
      });
    }

    const cleanEmail = email.trim().toLowerCase();
    const user = await dbFindUser(
      (u) => u.email.toLowerCase() === cleanEmail && u.role === role,
      { email: cleanEmail, role }
    );

    // Explicit 401 on incorrect credentials as requested
    if (!user || user.password !== password) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
        error: 'Invalid email or password'
      });
    }

    const safeUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      gender: user.gender,
      company: user.company,
    };

    const candidateProfile = user.role === 'candidate' ? (await dbGetCandidateProfile(user.id)) || null : null;
    const employerProfile = user.role === 'employer' ? (await dbGetEmployerProfile(user.id)) || null : null;

    return res.json({
      success: true,
      user: safeUser,
      candidateProfile,
      employerProfile,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Login failed.' });
  }
});

// -------------------------------------------------------------
// API Route: Jobs Management (Real Database)
// -------------------------------------------------------------
app.get('/api/jobs', async (req, res) => {
  try {
    const {
      employerId,
      status,
      search,
      department,
      workplaceType,
      experienceLevel,
      sort,
      skills,
      page,
      limit,
    } = req.query;

    const skillsArr = typeof skills === 'string' && skills.trim()
      ? skills.split(',').map((s) => s.trim()).filter(Boolean)
      : [];

    const result = await dbGetJobsPaginated({
      employerId: typeof employerId === 'string' ? employerId : undefined,
      status: typeof status === 'string' ? status : undefined,
      search: typeof search === 'string' ? search : undefined,
      department: typeof department === 'string' ? department : undefined,
      workplaceType: typeof workplaceType === 'string' ? workplaceType : undefined,
      experienceLevel: typeof experienceLevel === 'string' ? experienceLevel : undefined,
      sort: typeof sort === 'string' ? sort : 'latest',
      skills: skillsArr,
      page: typeof page === 'string' ? page : undefined,
      limit: typeof limit === 'string' ? limit : undefined,
    });

    return res.json({
      success: true,
      jobs: result.jobs,
      currentPage: result.currentPage,
      totalPages: result.totalPages,
      totalJobs: result.totalJobs,
      limit: result.limit,
      hasNextPage: result.hasNextPage,
      hasPreviousPage: result.hasPreviousPage,
      facets: result.facets,
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

app.get('/api/jobs/:id', async (req, res) => {
  try {
    const job = await dbGetJobById(req.params.id);
    if (!job) {
      return res.status(404).json({ success: false, error: 'Job not found.' });
    }
    return res.json({ success: true, job });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

app.post('/api/jobs/:id/analyze-cv', async (req, res) => {
  try {
    const { id } = req.params;
    const { candidateProfile } = req.body;
    const job = await dbGetJobById(id);
    if (!job) {
      return res.status(404).json({ success: false, error: 'Job requisition not found in database.' });
    }
    if (job.status !== 'active') {
      return res.status(400).json({ success: false, error: 'This job requisition is closed or inactive.' });
    }
    if (!candidateProfile) {
      return res.status(400).json({ success: false, error: 'Candidate profile data is required for matching.' });
    }

    const match = calculateJobMatchScore(candidateProfile, job);
    return res.json({ success: true, match, job });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

app.post('/api/jobs', async (req, res) => {
  try {
    const {
      title,
      department,
      location,
      type,
      workplaceType,
      experienceLevel,
      requiredExperience,
      educationRequirements,
      certifications,
      salaryRange,
      requiredSkills,
      preferredSkills,
      programmingLanguages,
      frameworksAndTechnologies,
      responsibilities,
      otherRequirements,
      description,
      employerId,
      company,
    } = req.body;

    if (!title || !description) {
      return res.status(400).json({ error: 'Title and description are required.' });
    }

    const cleanReqSkills = Array.isArray(requiredSkills)
      ? Array.from(new Set(requiredSkills.map((s) => s.trim()).filter(Boolean)))
      : [];
    const cleanPrefSkills = Array.isArray(preferredSkills)
      ? Array.from(new Set(preferredSkills.map((s) => s.trim()).filter(Boolean)))
      : [];
    const cleanLangs = Array.isArray(programmingLanguages)
      ? Array.from(new Set(programmingLanguages.map((s) => s.trim()).filter(Boolean)))
      : [];
    const cleanTech = Array.isArray(frameworksAndTechnologies)
      ? Array.from(new Set(frameworksAndTechnologies.map((s) => s.trim()).filter(Boolean)))
      : [];
    const cleanResp = Array.isArray(responsibilities)
      ? responsibilities.map((s) => s.trim()).filter(Boolean)
      : [];
    const cleanCerts = Array.isArray(certifications)
      ? certifications.map((s) => s.trim()).filter(Boolean)
      : [];
    const cleanOther = Array.isArray(otherRequirements)
      ? otherRequirements.map((s) => s.trim()).filter(Boolean)
      : [];

    const newJob = {
      id: `job-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      title: title.trim(),
      company: (company || 'Enterprise Partner').trim(),
      department: department || 'Engineering',
      location: location || 'Remote',
      type: type || 'Full-time',
      workplaceType: workplaceType || 'Hybrid',
      experienceLevel: experienceLevel || requiredExperience || 'Mid-Level',
      requiredExperience: requiredExperience || experienceLevel || 'Mid-Level (2-4 years)',
      educationRequirements: educationRequirements || 'BS in Computer Science, STEM, or equivalent experience',
      salaryRange: salaryRange || '$90,000 - $130,000',
      requiredSkills: cleanReqSkills,
      preferredSkills: cleanPrefSkills,
      programmingLanguages: cleanLangs,
      frameworksAndTechnologies: cleanTech,
      responsibilities: cleanResp,
      certifications: cleanCerts,
      otherRequirements: cleanOther,
      structuredRequirements: {
        requiredSkills: cleanReqSkills,
        preferredSkills: cleanPrefSkills,
        programmingLanguages: cleanLangs,
        frameworksAndTechnologies: cleanTech,
        responsibilities: cleanResp,
        requiredExperience: requiredExperience || experienceLevel || '',
        educationRequirements: educationRequirements || '',
        certifications: cleanCerts,
        otherRequirements: cleanOther,
      },
      description: description.trim(),
      postedAt: 'Just now',
      status: 'active',
      applicantCount: 0,
      employerId: employerId || 'system',
      createdAt: new Date().toISOString(),
    };

    await dbCreateJob(newJob);

    return res.json({ success: true, job: newJob });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

app.put('/api/jobs/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const existing = await dbGetJobById(id);
    if (!existing) {
      return res.status(404).json({ error: 'Job not found' });
    }

    const {
      title,
      department,
      location,
      type,
      workplaceType,
      experienceLevel,
      requiredExperience,
      educationRequirements,
      certifications,
      salaryRange,
      requiredSkills,
      preferredSkills,
      programmingLanguages,
      frameworksAndTechnologies,
      responsibilities,
      otherRequirements,
      description,
      status,
      company,
    } = req.body;

    const updates = {};
    if (title) updates.title = title.trim();
    if (company) updates.company = company.trim();
    if (department) updates.department = department.trim();
    if (location) updates.location = location.trim();
    if (type) updates.type = type.trim();
    if (workplaceType) updates.workplaceType = workplaceType.trim();
    if (experienceLevel) updates.experienceLevel = experienceLevel.trim();
    if (requiredExperience !== undefined) updates.requiredExperience = requiredExperience;
    if (educationRequirements !== undefined) updates.educationRequirements = educationRequirements;
    if (salaryRange) updates.salaryRange = salaryRange.trim();
    if (description) updates.description = description.trim();
    if (status) updates.status = status;

    if (Array.isArray(requiredSkills)) {
      updates.requiredSkills = Array.from(new Set(requiredSkills.map((s) => s.trim()).filter(Boolean)));
    }
    if (Array.isArray(preferredSkills)) {
      updates.preferredSkills = Array.from(new Set(preferredSkills.map((s) => s.trim()).filter(Boolean)));
    }
    if (Array.isArray(programmingLanguages)) {
      updates.programmingLanguages = Array.from(new Set(programmingLanguages.map((s) => s.trim()).filter(Boolean)));
    }
    if (Array.isArray(frameworksAndTechnologies)) {
      updates.frameworksAndTechnologies = Array.from(new Set(frameworksAndTechnologies.map((s) => s.trim()).filter(Boolean)));
    }
    if (Array.isArray(responsibilities)) {
      updates.responsibilities = responsibilities.map((s) => s.trim()).filter(Boolean);
    }
    if (Array.isArray(certifications)) {
      updates.certifications = certifications.map((s) => s.trim()).filter(Boolean);
    }
    if (Array.isArray(otherRequirements)) {
      updates.otherRequirements = otherRequirements.map((s) => s.trim()).filter(Boolean);
    }

    updates.structuredRequirements = {
      requiredSkills: updates.requiredSkills || existing.requiredSkills || [],
      preferredSkills: updates.preferredSkills || existing.preferredSkills || [],
      programmingLanguages: updates.programmingLanguages || existing.programmingLanguages || [],
      frameworksAndTechnologies: updates.frameworksAndTechnologies || existing.frameworksAndTechnologies || [],
      responsibilities: updates.responsibilities || existing.responsibilities || [],
      requiredExperience: updates.requiredExperience || existing.requiredExperience || existing.experienceLevel || '',
      educationRequirements: updates.educationRequirements || existing.educationRequirements || '',
      certifications: updates.certifications || existing.certifications || [],
      otherRequirements: updates.otherRequirements || existing.otherRequirements || [],
    };

    const updatedJob = await dbUpdateJob(id, updates);
    return res.json({ success: true, job: updatedJob });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

app.delete('/api/jobs/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const existing = await dbGetJobById(id);
    if (!existing) {
      return res.status(404).json({ error: 'Job not found' });
    }

    await dbDeleteJob(id);
    return res.json({ success: true, message: 'Job and associated applications deleted.' });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

app.patch('/api/jobs/:id/status', async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    const job = await dbGetJobById(id);
    if (!job) {
      return res.status(404).json({ error: 'Job not found' });
    }
    const cleanStatus = status === 'active' || status === 'closed' || status === 'draft' ? status : (job.status === 'active' ? 'closed' : 'active');

    const updatedJob = await dbUpdateJob(id, { status: cleanStatus });
    return res.json({ success: true, job: updatedJob });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// -------------------------------------------------------------
// API Route: Applications Management
// -------------------------------------------------------------
app.get('/api/applications', async (req, res) => {
  try {
    const { candidateId, employerId, jobId } = req.query;

    let employerJobIds = null;
    if (employerId && typeof employerId === 'string') {
      const employerJobs = await dbGetJobs({ employerId });
      employerJobIds = employerJobs.map((j) => j.id);
    }

    const list = await dbGetApplications({
      candidateId: typeof candidateId === 'string' ? candidateId : undefined,
      jobId: typeof jobId === 'string' ? jobId : undefined,
      employerJobIds: employerJobIds || undefined,
    });

    return res.json({ success: true, applications: list });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

app.post('/api/applications', async (req, res) => {
  try {
    const { jobId, candidateId, candidateProfile, uploadedFileName, cvAnalysis } = req.body;
    if (!jobId || !candidateId) {
      return res.status(400).json({ error: 'jobId and candidateId are required.' });
    }

    // Verify candidate role if registered user
    const user = await dbFindUser(
      (u) => u.id === candidateId || (candidateProfile?.email && u.email.toLowerCase() === candidateProfile.email.toLowerCase()),
      candidateProfile?.email ? { $or: [{ id: candidateId }, { email: candidateProfile.email.toLowerCase() }] } : { id: candidateId }
    );
    if (user && user.role !== 'candidate') {
      return res.status(403).json({ error: 'Only registered candidates can submit job applications.' });
    }

    const job = await dbGetJobById(jobId);
    if (!job) {
      return res.status(404).json({ error: 'The requested job requisition does not exist.' });
    }

    if (job.status !== 'active') {
      return res.status(400).json({ error: 'This job is no longer accepting applications.' });
    }

    // Resolve candidate record
    const storedCandProf = await dbGetCandidateProfile(candidateId);
    const candidate = candidateProfile || storedCandProf || { name: user?.name || 'Candidate', email: user?.email || '' };

    // Prevent duplicate applications for this candidate and job
    const existing = await dbFindExistingApplication(jobId, candidateId, candidate.email);
    if (existing) {
      return res.status(400).json({ error: 'You have already submitted an application for this position.' });
    }

    // Verify candidate has genuine CV credentials (skills, education, projects, or background)
    const hasSkills = Array.isArray(candidate.skills) && candidate.skills.length > 0;
    const hasEducation = Array.isArray(candidate.education) && candidate.education.length > 0;
    const hasProjects = Array.isArray(candidate.projects) && candidate.projects.length > 0;
    const hasExperience = Array.isArray(candidate.experience) && candidate.experience.length > 0;
    const hasCVRecord = hasSkills || hasEducation || hasProjects || hasExperience || !!uploadedFileName || !!candidate.uploadedFileName;

    if (!hasCVRecord) {
      return res.status(400).json({
        error: 'A validated CV containing your education, skills, projects, or background is required to submit an application.',
      });
    }

    // Synchronize validated candidate record in persistent DB
    const updatedCandidateProfile = {
      ...(storedCandProf || {}),
      ...candidate,
      id: candidateId,
      name: candidate.name || user?.name || 'Candidate',
      email: candidate.email || user?.email || '',
      uploadedFileName: uploadedFileName || candidate.uploadedFileName || 'Uploaded_CV.pdf',
      cvAnalysis: cvAnalysis || candidate.cvAnalysis || null,
      updatedAt: new Date().toISOString(),
    };
    await dbSaveCandidateProfile(candidateId, updatedCandidateProfile);

    const match = calculateJobMatchScore(updatedCandidateProfile, job);
    const finalMatchPercentage = (cvAnalysis && typeof cvAnalysis.matchPercentage === 'number')
      ? cvAnalysis.matchPercentage
      : match.matchPercentage;

    const newApp = {
      id: `app-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      jobId,
      candidateId,
      candidateName: candidate.name || user?.name || 'Candidate',
      candidateEmail: candidate.email || user?.email || '',
      candidateAvatar: candidate.avatar || '',
      candidateTitle: candidate.title || 'Technical Candidate',
      jobTitle: job.title,
      company: job.company,
      uploadedFileName: uploadedFileName || candidate.uploadedFileName || 'Uploaded_CV.pdf',
      appliedAt: 'Just now',
      status: 'APPLIED',
      matchPercentage: finalMatchPercentage,
      matchingSkills: (cvAnalysis && Array.isArray(cvAnalysis.matchingSkills)) ? cvAnalysis.matchingSkills : match.matchingSkills,
      missingSkills: (cvAnalysis && Array.isArray(cvAnalysis.missingSkills)) ? cvAnalysis.missingSkills : match.missingSkills,
      experienceMatch: cvAnalysis?.experienceMatch || match.experienceMatch,
      educationMatch: cvAnalysis?.educationMatch || match.educationMatch,
      projectRelevance: cvAnalysis?.projectRelevance || match.projectRelevance,
      whyYouMatch: cvAnalysis?.whyYouMatch || match.whyYouMatch || match.matchRationale,
      areasToImprove: cvAnalysis?.areasToImprove || match.areasToImprove || '',
      matchRationale: cvAnalysis?.matchRationale || match.matchRationale,
      cvAnalysis: cvAnalysis || candidate.cvAnalysis || null,
      candidateProfileSnapshot: candidate,
      notes: '',
      createdAt: new Date().toISOString(),
    };

    await dbCreateApplication(newApp);

    return res.json({ success: true, application: newApp });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

app.patch('/api/applications/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { status, notes } = req.body;

    const updates = {};
    if (status) updates.status = status;
    if (notes !== undefined) updates.notes = notes;

    const updatedApp = await dbUpdateApplication(id, updates);
    if (!updatedApp) {
      return res.status(404).json({ error: 'Application not found.' });
    }

    return res.json({ success: true, application: updatedApp });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// -------------------------------------------------------------
// Profile Synchronization Routes
// -------------------------------------------------------------
app.get('/api/candidates/profile/:id', async (req, res) => {
  try {
    const profile = await dbGetCandidateProfile(req.params.id);
    if (!profile) {
      return res.status(404).json({ success: false, error: 'Candidate profile not found.' });
    }
    return res.json({ success: true, profile });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

app.put('/api/candidates/profile/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const updated = req.body;
    const profile = await dbSaveCandidateProfile(id, updated);
    return res.json({ success: true, profile });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

app.get('/api/employers/profile/:id', async (req, res) => {
  try {
    const profile = await dbGetEmployerProfile(req.params.id);
    if (!profile) {
      return res.status(404).json({ success: false, error: 'Employer profile not found.' });
    }
    return res.json({ success: true, profile });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

app.put('/api/employers/profile/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const updated = req.body;
    const profile = await dbSaveEmployerProfile(id, updated);
    return res.json({ success: true, profile });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// -------------------------------------------------------------
// API Route 1: Validate & Extract CV (Strict 2-Stage Verification)
// Multi-Format: TXT, PDF, DOCX, and Plaintext
// -------------------------------------------------------------
app.post('/api/ai/verify-and-extract-cv', async (req, res) => {
  try {
    const { cvText, content, fileName, fileBase64, fileType, fileSize } = req.body;
    const rawInputText = cvText || content || '';

    // 1. Unified Multi-Format Text Extraction
    const extraction = await extractTextFromUploadedFile(fileBase64, fileName, rawInputText);

    if (!extraction.success) {
      console.log(`[CV Pipeline] File received: ${fileName || 'Unnamed'}`);
      console.log(`[CV Pipeline] Extraction failed: ${extraction.error}`);
      return res.status(400).json({
        success: false,
        isCV: null,
        extractionFailed: true,
        error: extraction.error || 'Failed to extract text from the uploaded file.',
      });
    }

    const cleanText = extraction.text;

    // Safe Server-Side Debugging
    console.log(`[CV Pipeline] File received: ${fileName || 'Pasted_Resume.txt'}`);
    console.log(`[CV Pipeline] File type: ${extraction.fileType || fileType || 'text/plain'}`);
    console.log(`[CV Pipeline] File size: ${extraction.fileSize || fileSize || Buffer.byteLength(cleanText, 'utf-8')} bytes`);
    console.log(`[CV Pipeline] Extraction method: ${extraction.method}`);
    console.log(`[CV Pipeline] Extracted text length: ${cleanText.length}`);
    console.log(`[CV Pipeline] Empty text: ${cleanText.length === 0}`);

    if (!cleanText || cleanText.length < 30) {
      console.log(`[CV Pipeline] Validation result: REJECTED_NOT_CV (Text too brief: ${cleanText.length} chars)`);
      return res.status(400).json({
        success: false,
        isCV: false,
        error: 'This document contains insufficient readable text to be a valid CV/resume.',
      });
    }

    // 2. Fast Pattern Pre-check for academic assignments / homework
    const preCheck = isDocumentLikelyNotCV(cleanText, fileName);
    if (preCheck.isNotCV) {
      console.log(`[CV Pipeline] Validation result: REJECTED_NOT_CV (Reason: ${preCheck.reason})`);
      return res.status(400).json({
        success: false,
        isCV: false,
        error: 'This document does not appear to be a CV/resume. Please upload a valid CV containing your education, skills, projects, experience, or professional background.',
      });
    }

    // 3. AI Document Validation & Extraction
    if (aiClient) {
      try {
        const validationResponse = await aiClient.models.generateContent({
          model: 'gemini-3.8-flash',
          contents: `You are an expert ATS and CV verification engine.
Inspect the following text and determine whether it is a genuine Curriculum Vitae (CV) / Resume / Student Profile, or a non-CV document (such as a university assignment, homework, essay, lab report, research paper, exam, lecture notes, syllabus, invoice, receipt, or random text).

CRITICAL VERIFICATION RULES:
1. VALID CV CRITERIA:
   - A legitimate CV/resume presents an individual's background for employment, internship, or career opportunities.
   - STUDENT & FRESH GRADUATE CVs ARE 100% VALID: A student or fresh graduate CV containing education (e.g. BS in Computer Science, university name, coursework), technical/programming skills, academic/personal projects, career objective, or contact details is a VALID CV (isCV: true) EVEN IF they have NO prior professional work experience, no internships, and no previous jobs.
   - Do NOT require professional work experience, LinkedIn, certifications, previous employment, or salary details.
   - Set isCV to true if the document reasonably represents a candidate's credentials (education, skills, projects, objective, or experience).

2. INVALID DOCUMENT CRITERIA (Reject these with isCV: false):
   - Academic homework, university assignments, problem sets, exam questions, solutions.
   - Lab reports, scientific research papers, essays, lecture notes, course syllabi.
   - Invoices, receipts, legal contracts, or random non-candidate text.

3. DATA EXTRACTION RULES (DO NOT INVENT DATA):
   - If isCV is true, extract ONLY information explicitly present in the text.
   - NEVER invent work experience, company names, job titles, certifications, degrees, dates, or skills.
   - If work experience is not present in the document, return an empty array [] for experience.
   - For student CVs, extract their actual degree, university/college, graduation year, projects with tech stack, and skills explicitly listed.

Document Text:
${cleanText.slice(0, 15000)}`,
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                isCV: { type: Type.BOOLEAN },
                documentType: { type: Type.STRING },
                name: { type: Type.STRING },
                email: { type: Type.STRING },
                phone: { type: Type.STRING },
                location: { type: Type.STRING },
                title: { type: Type.STRING },
                bio: { type: Type.STRING },
                skills: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                experience: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      role: { type: Type.STRING },
                      company: { type: Type.STRING },
                      duration: { type: Type.STRING },
                      description: { type: Type.STRING },
                      highlights: {
                        type: Type.ARRAY,
                        items: { type: Type.STRING },
                      },
                    },
                    required: ['role', 'company', 'duration', 'description'],
                  },
                },
                education: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      degree: { type: Type.STRING },
                      institution: { type: Type.STRING },
                      year: { type: Type.STRING },
                    },
                    required: ['degree', 'institution', 'year'],
                  },
                },
                projects: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      title: { type: Type.STRING },
                      description: { type: Type.STRING },
                      tech: {
                        type: Type.ARRAY,
                        items: { type: Type.STRING },
                      },
                    },
                    required: ['title', 'description'],
                  },
                },
              },
              required: ['isCV', 'documentType'],
            },
          },
        });

        const parsed = JSON.parse(cleanJsonOutput(validationResponse.text || '{}'));

        if (!parsed.isCV) {
          console.log(`[CV Pipeline] Validation result: REJECTED_NOT_CV (AI classified as non-CV)`);
          return res.status(400).json({
            success: false,
            isCV: false,
            error: 'This document does not appear to be a CV/resume. Please upload a valid CV containing your education, skills, projects, experience, or professional background.',
          });
        }

        // Clean extracted fields - only what was verified
        const cleanProfile = {
          name: parsed.name || '',
          email: parsed.email || '',
          phone: parsed.phone || '',
          location: parsed.location || '',
          title: parsed.title || '',
          bio: parsed.bio || '',
          skills: Array.isArray(parsed.skills) ? parsed.skills.filter(Boolean) : [],
          experience: (parsed.experience || []).map((e, idx) => ({
            ...e,
            id: e.id || `exp-${Date.now()}-${idx}`,
            highlights: e.highlights || [],
          })),
          education: (parsed.education || []).map((ed, idx) => ({
            ...ed,
            id: ed.id || `edu-${Date.now()}-${idx}`,
          })),
          projects: (parsed.projects || []).map((p, idx) => ({
            ...p,
            id: p.id || `proj-${Date.now()}-${idx}`,
            tech: p.tech || [],
          })),
          uploadedFileName: fileName || 'Uploaded_CV.pdf',
          uploadedAt: new Date().toISOString(),
        };

        const skillCount = cleanProfile.skills.length;
        const expCount = cleanProfile.experience.length;
        const eduCount = cleanProfile.education.length;
        const projCount = cleanProfile.projects.length;
        const summaryParts = [];
        if (skillCount > 0) summaryParts.push(`${skillCount} verified skill(s)`);
        if (eduCount > 0) summaryParts.push(`${eduCount} academic credential(s)`);
        if (projCount > 0) summaryParts.push(`${projCount} project(s)`);
        if (expCount > 0) summaryParts.push(`${expCount} work experience record(s)`);

        const summary = summaryParts.length > 0
          ? `Extracted ${summaryParts.join(', ')} from document "${fileName}".`
          : `Candidate profile and academic background successfully verified from "${fileName}".`;

        const analysis = {
          atsScore: baseScore,
          summary,
          strengths: [
            ...(cleanProfile.skills.length > 0 ? [`Identified competencies: ${cleanProfile.skills.slice(0, 5).join(', ')}`] : []),
            ...(cleanProfile.education.length > 0 ? [`Academic credentials: ${cleanProfile.education.map((e) => e.degree).join(', ')}`] : []),
            ...(cleanProfile.projects.length > 0 ? [`Documented ${cleanProfile.projects.length} project(s)`] : []),
            ...(cleanProfile.experience.length > 0 ? [`Documented work history across ${cleanProfile.experience.length} position(s)`] : []),
          ],
          weaknesses: [
            ...(cleanProfile.skills.length < 5 ? ['CV lists fewer than 5 explicit technical/professional skills'] : []),
            ...(cleanProfile.experience.length === 0 ? ['No commercial work experience records documented (Student/Fresher profile)'] : []),
          ],
          missingKeywords: [
            'System Architecture', 'Automated Testing', 'CI/CD Pipelines', 'Performance Optimization'
          ].filter((k) => !cleanProfile.skills.map((s) => s.toLowerCase()).includes(k.toLowerCase())),
          improvementTips: [
            'Highlight quantifiable achievements in each project and role description.',
            'Include primary technical tools and frameworks in a dedicated skills header.',
          ],
          analyzedAt: new Date().toISOString(),
        };

        console.log(`[CV Pipeline] Validation result: VALID_CV (AI Verified)`);
        return res.json({
          success: true,
          isCV: true,
          profile: cleanProfile,
          analysis,
        });
      } catch (geminiErr) {
        console.warn(`[CV Pipeline] Gemini verification unavailable (${geminiErr.status || geminiErr.code || ''} ${geminiErr.message}), falling back to deterministic CV engine.`);
      }
    }

    // 4. Deterministic CV Engine Fallback (handles AI 503, 429, 404, offline)
    const deterministicResult = deterministicValidateAndParseCV(cleanText, fileName);
    if (!deterministicResult.isCV) {
      console.log(`[CV Pipeline] Validation result: REJECTED_NOT_CV (Deterministic: ${deterministicResult.error})`);
      return res.status(400).json({
        success: false,
        isCV: false,
        error: deterministicResult.error || 'This document does not appear to be a CV/resume. Please upload a valid CV containing your education, skills, projects, experience, or professional background.',
      });
    }

    console.log(`[CV Pipeline] Validation result: VALID_CV (Deterministic Verified)`);
    return res.json({
      success: true,
      isCV: true,
      profile: deterministicResult.profile,
      analysis: deterministicResult.analysis,
    });
  } catch (err) {
    console.error('[CV Pipeline] Unhandled error during CV processing:', err);
    return res.status(500).json({ error: err.message });
  }
});

// Alias endpoint for validate-and-parse-cv
app.post('/api/ai/validate-and-parse-cv', async (req, res, next) => {
  // Delegate directly to the verified handler
  req.url = '/api/ai/verify-and-extract-cv';
  app.handle(req, res, next);
});

// -------------------------------------------------------------
// API Route 2: Standalone Profile Analysis
// -------------------------------------------------------------
app.post('/api/ai/analyze-cv', async (req, res) => {
  try {
    const { profile, criteria, targetRole, cvText } = req.body;
    if (!profile) {
      return res.status(400).json({ error: 'Profile data is required for analysis.' });
    }

    const evaluationCriteria = (criteria || targetRole || '').trim();

    // 1. If Gemini AI is configured, run deep AI evaluation against criteria
    if (aiClient) {
      try {
        const skillsList = (profile.skills || []).join(', ') || 'None explicitly listed';
        const expList = (profile.experience || []).map((e) => `${e.role} at ${e.company} (${e.duration}): ${e.description || ''}`).join('\n');
        const eduList = (profile.education || []).map((ed) => `${ed.degree} from ${ed.institution} (${ed.year})`).join('\n');
        const projList = (profile.projects || []).map((p) => `${p.title}: ${p.description || ''} [Tech: ${(p.tech || []).join(', ')}]`).join('\n');

        const prompt = `You are a Principal Talent Assessor, ATS Engineer, and Technical Hiring Manager.
Conduct a thorough, objective audit of this candidate's CV against the provided evaluation criteria or job description.

Candidate Profile:
Name: ${profile.name || 'Candidate'}
Title: ${profile.title || 'Technical Professional'}
Bio: ${profile.bio || 'None'}
Verified Skills: ${skillsList}
Education:
${eduList || 'No formal education listed'}
Work Experience:
${expList || 'No commercial experience listed (Student / Early Career profile)'}
Projects:
${projList || 'No projects listed'}
${cvText ? `\nExtracted CV Text Excerpt:\n${cvText.slice(0, 4000)}` : ''}

Target Evaluation Criteria / Job Description:
${evaluationCriteria || 'General industry competency, technical depth, resume presentation, and ATS readiness.'}

CRITICAL AUDIT INSTRUCTIONS:
1. Benchmark the candidate's actual documented credentials directly against the criteria.
2. Provide:
   - atsScore: An integer between 0 and 100 representing overall suitability, keyword coverage, and qualification match.
   - matchRating: "Exceptional Fit" (90-100), "Strong Match" (75-89), "Moderate Match" (60-74), or "Developing Alignment" (<60).
   - summary: A balanced, concise 2-3 sentence executive evaluation explaining how well the candidate meets the criteria.
   - relevantSkills: Array of specific skills from the candidate's CV that directly match or satisfy the criteria.
   - qualifications: Array of academic degrees, credentials, or certifications from the CV that satisfy the criteria.
   - experienceAssessment: A 2-3 sentence assessment of candidate's commercial tenure, role level, or project depth compared to the requirements.
   - matchingRequirements: Array of specific requirements from the criteria that the candidate successfully meets, with brief evidence from their CV.
   - missingSkills: Array of critical technologies, skills, or domain areas required by the criteria that are NOT found in the candidate's CV.
   - missingQualifications: Array of degrees, certifications, or experience thresholds required by the criteria that the candidate lacks.
   - improvementSuggestions: Array of 3-5 concrete, actionable, high-impact suggestions to improve the CV, bridge gaps, and boost interview selection chances.
   - strengths: Array of 3-4 key standout strengths.
   - weaknesses: Array of 2-3 areas needing reinforcement or potential interview red flags.`;

        const response = await aiClient.models.generateContent({
          model: 'gemini-3.8-flash',
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                atsScore: { type: Type.INTEGER },
                matchRating: { type: Type.STRING },
                summary: { type: Type.STRING },
                relevantSkills: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                qualifications: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                experienceAssessment: { type: Type.STRING },
                matchingRequirements: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                missingSkills: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                missingQualifications: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                improvementSuggestions: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                strengths: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                weaknesses: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
              },
              required: [
                'atsScore',
                'summary',
                'relevantSkills',
                'qualifications',
                'experienceAssessment',
                'matchingRequirements',
                'missingSkills',
                'improvementSuggestions',
                'strengths',
                'weaknesses',
              ],
            },
          },
        });

        const parsed = JSON.parse(cleanJsonOutput(response.text || '{}'));
        if (parsed && typeof parsed.atsScore === 'number') {
          const analysis = {
            ...parsed,
            atsScore: Math.max(15, Math.min(100, Math.round(parsed.atsScore))),
            matchRating: parsed.matchRating || (parsed.atsScore >= 80 ? 'Strong Match' : parsed.atsScore >= 60 ? 'Moderate Match' : 'Developing Alignment'),
            criteriaUsed: evaluationCriteria || 'Standard Technical Competency',
            analyzedAt: new Date().toISOString(),
          };

          return res.json({ success: true, analysis });
        }
      } catch (geminiErr) {
        console.warn('[CV Audit] Gemini analysis notice:', geminiErr.message);
      }
    }

    // 2. High-quality Deterministic Fallback if Gemini unavailable or transient error
    const skills = (profile.skills || []).map((s) => s.trim()).filter(Boolean);
    const criteriaLower = evaluationCriteria.toLowerCase();

    const matchedSkills = skills.filter((s) => criteriaLower.includes(s.toLowerCase()));

    const COMMON_TECH = [
      'React', 'TypeScript', 'Node.js', 'Python', 'AWS', 'Docker', 'Kubernetes',
      'PostgreSQL', 'MongoDB', 'GraphQL', 'CI/CD', 'Git', 'REST APIs',
      'System Architecture', 'Agile', 'Testing', 'Redis', 'Microservices'
    ];
    const missingFromCriteria = COMMON_TECH.filter(
      (tech) => criteriaLower.includes(tech.toLowerCase()) && !skills.map((s) => s.toLowerCase()).includes(tech.toLowerCase())
    );

    const baseScore = Math.min(
      95,
      Math.max(
        35,
        matchedSkills.length * 12 +
        (profile.experience || []).length * 10 +
        (profile.education || []).length * 10 +
        (profile.projects || []).length * 8
      )
    );

    const fallbackAnalysis = {
      atsScore: baseScore,
      matchRating: baseScore >= 80 ? 'Strong Match' : baseScore >= 60 ? 'Moderate Match' : 'Developing Alignment',
      summary: evaluationCriteria
        ? `Evaluated CV against target criteria: Identified ${matchedSkills.length} directly matching core competencies and ${missingFromCriteria.length} potential requirement gaps.`
        : `Verified candidate profile with ${skills.length} skills, ${(profile.education || []).length} academic credentials, and ${(profile.experience || []).length} work history entries.`,
      relevantSkills: matchedSkills.length > 0 ? matchedSkills : skills.slice(0, 6),
      qualifications: (profile.education || []).map((e) => `${e.degree} - ${e.institution}`),
      experienceAssessment: (profile.experience || []).length > 0
        ? `Candidate presents ${(profile.experience || []).length} verified employment record(s) spanning ${profile.experience.map((e) => e.role).join(', ')}.`
        : 'Early-career or graduate profile: Emphasis on verified personal and academic projects.',
      matchingRequirements: matchedSkills.map((s) => `Demonstrated competency in ${s}`),
      missingSkills: missingFromCriteria.length > 0 ? missingFromCriteria : ['CI/CD Pipelines', 'Cloud Deployment'],
      missingQualifications: (profile.education || []).length === 0 ? ['Formal degree or accredited certification'] : [],
      improvementSuggestions: [
        'Tailor bullet points to directly echo terminology from the target job criteria.',
        'Add quantifiable metrics (e.g. latency reduced, users served, features delivered) to role descriptions.',
        'Highlight primary technology proficiencies prominently at the top of the CV.',
      ],
      strengths: [
        ...(skills.length > 0 ? [`Verified skills: ${skills.slice(0, 5).join(', ')}`] : []),
        ...((profile.education || []).length > 0 ? [`Academic credentials: ${profile.education.map((e) => e.degree).join(', ')}`] : []),
        ...((profile.projects || []).length > 0 ? [`Documented ${(profile.projects || []).length} technical project(s)`] : []),
      ],
      weaknesses: [
        ...(missingFromCriteria.length > 0 ? [`Missing keywords from criteria: ${missingFromCriteria.join(', ')}`] : []),
        ...((profile.skills || []).length < 5 ? ['Resume lists fewer than 5 explicit technical skills'] : []),
      ],
      criteriaUsed: evaluationCriteria || 'Standard Technical Competency',
      analyzedAt: new Date().toISOString(),
    };

    return res.json({ success: true, analysis: fallbackAnalysis });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// -------------------------------------------------------------
// API Route 3: Deterministic Job Match
// -------------------------------------------------------------
app.post('/api/ai/match', (req, res) => {
  try {
    const { candidateProfile, job } = req.body;
    if (!candidateProfile || !job) {
      return res.status(400).json({ error: 'Both candidateProfile and job are required.' });
    }

    const match = calculateJobMatchScore(candidateProfile, job);
    return res.json({ success: true, match });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// -------------------------------------------------------------
// API Route 4: Candidate Recommended Jobs
// Only recommend jobs after a VALID CV has been analyzed!
// -------------------------------------------------------------
app.get('/api/candidates/:candidateId/recommended-jobs', async (req, res) => {
  try {
    const { candidateId } = req.params;
    const profile = await dbGetCandidateProfile(candidateId);

    if (!profile || (!profile.uploadedFileName && !profile.cvAnalysis)) {
      return res.json({
        success: true,
        hasCV: false,
        message: 'Upload a valid CV to receive personalized job recommendations.',
        recommendations: [],
      });
    }

    const activeJobs = await dbGetJobs({ status: 'active' });
    const recommendations = activeJobs.map((job) => {
      const match = calculateJobMatchScore(profile, job);
      return {
        job,
        match,
      };
    }).sort((a, b) => b.match.matchPercentage - a.match.matchPercentage);

    return res.json({
      success: true,
      hasCV: true,
      recommendations,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// -------------------------------------------------------------
// API Route 5: Employer Recommended Candidates
// -------------------------------------------------------------
app.get('/api/employers/jobs/:jobId/candidate-recommendations', async (req, res) => {
  try {
    const { jobId } = req.params;
    const job = await dbGetJobById(jobId);
    if (!job) {
      return res.status(404).json({ error: 'Job not found.' });
    }

    // Only candidates who have uploaded a VALID CV
    const candidateProfilesList = await dbGetAllCandidateProfiles();
    const validCandidates = candidateProfilesList.filter(
      (c) => c.uploadedFileName && c.cvAnalysis
    );

    const ranked = validCandidates.map((candidate) => {
      const match = calculateJobMatchScore(candidate, job);
      return {
        candidateId: candidate.id,
        candidateName: candidate.name,
        candidateEmail: candidate.email,
        candidateAvatar: candidate.avatar,
        candidateTitle: candidate.title,
        matchPercentage: match.matchPercentage,
        matchingSkills: match.matchingSkills,
        missingSkills: match.missingSkills,
        experience: candidate.experience || [],
        education: candidate.education || [],
        relevantProjects: candidate.projects || [],
        experienceMatch: match.experienceMatch,
        educationMatch: match.educationMatch,
        projectRelevance: match.projectRelevance,
        matchRationale: match.matchRationale,
      };
    }).sort((a, b) => b.matchPercentage - a.matchPercentage);

    return res.json({ success: true, candidates: ranked });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// -------------------------------------------------------------
// API Route 6: CareerBot AI Agent
// Uses REAL database data. NEVER invents fake candidates/jobs/scores.
// -------------------------------------------------------------
app.post('/api/ai/chat', async (req, res) => {
  try {
    const {
      message,
      history,
      role,
      candidateProfile,
      employerProfile,
      activeJob,
    } = req.body;

    if (!message || typeof message !== 'string') {
      return res.status(400).json({ error: 'Message is required.' });
    }

    const cleanMsg = message.trim();
    const lower = cleanMsg.toLowerCase();

    // Prepare real context data
    const activeJobsList = await dbGetJobs({ status: 'active' });

    let candidateContext = 'No candidate profile loaded.';
    let employerContext = 'No employer profile loaded.';

    if (role === 'candidate' && candidateProfile) {
      const hasCV = !!(candidateProfile.uploadedFileName && candidateProfile.cvAnalysis);
      candidateContext = JSON.stringify({
        name: candidateProfile.name,
        hasUploadedCV: hasCV,
        uploadedFileName: candidateProfile.uploadedFileName || 'None',
        skills: candidateProfile.skills || [],
        experience: (candidateProfile.experience || []).map((e) => `${e.role} at ${e.company} (${e.duration})`),
        education: (candidateProfile.education || []).map((ed) => `${ed.degree} from ${ed.institution}`),
        projects: (candidateProfile.projects || []).map((p) => `${p.title} (${(p.tech || []).join(', ')})`),
        atsScore: candidateProfile.cvAnalysis?.atsScore || null,
        improvementTips: candidateProfile.cvAnalysis?.improvementTips || [],
      });
    }

    if (role === 'employer' && employerProfile) {
      const myJobs = await dbGetJobs({ employerId: employerProfile.id });
      const myApps = await dbGetApplications({ employerJobIds: myJobs.map((j) => j.id) });
      employerContext = JSON.stringify({
        company: employerProfile.company,
        postedJobs: myJobs.map((j) => ({ id: j.id, title: j.title, status: j.status, requiredSkills: j.requiredSkills })),
        applicants: myApps.map((a) => ({ candidateName: a.candidateName, jobTitle: a.jobTitle, matchPercentage: a.matchPercentage, status: a.status })),
      });
    }

    if (aiClient) {
      try {
        const systemPrompt = `You are "Career Assistant", the official talent and recruitment advisor inside J.
You answer strictly based on REAL application data provided in the context.

CRITICAL RULES:
1. NEVER invent, hallucinate, or fabricate candidates, jobs, skills, experience, applications, or match percentages.
2. If a candidate asks "Is my CV valid?": Check if they have uploaded a CV. If not, state clearly that no CV has been uploaded yet. If yes, confirm with their real uploaded file name and extracted skills.
3. If a candidate asks "What skills are in my CV?": List ONLY their real skills from their profile. If none, state that no skills are listed.
4. If asked about matching jobs: Refer ONLY to the active jobs in the database and their calculated match scores.
5. If an employer asks about candidates: Refer ONLY to real applicants and registered candidate profiles.
6. Provide concise, professional, actionable responses.

Persona: ${role === 'employer' ? 'Employer Recruiter Assistant' : 'Candidate Career Advisor'}
Candidate Profile: ${candidateContext}
Employer Profile: ${employerContext}
Active Focused Job: ${activeJob ? JSON.stringify({ title: activeJob.title, company: activeJob.company, requiredSkills: activeJob.requiredSkills }) : 'None'}
Available Real Database Jobs: ${JSON.stringify(activeJobsList.map((j) => ({ id: j.id, title: j.title, company: j.company, requiredSkills: j.requiredSkills })))}`;

        const conversationText = (history || [])
          .slice(-6)
          .map((m) => `${m.role === 'user' ? 'User' : 'Career Assistant'}: ${m.content}`)
          .join('\n');

        const prompt = `${conversationText ? conversationText + '\n' : ''}User: ${cleanMsg}\nCareer Assistant:`;

        const response = await aiClient.models.generateContent({
          model: 'gemini-3.8-flash',
          contents: prompt,
          config: {
            systemInstruction: systemPrompt,
            temperature: 0.3,
          },
        });

        const reply = response.text || 'I am ready to assist with your career or recruitment inquiries.';
        return res.json({ success: true, reply });
      } catch (geminiError) {
        console.warn('Gemini chat error, using deterministic assistant:', geminiError.message);
      }
    }

    // High quality deterministic responder based on real facts
    let reply = '';
    const suggestedPrompts = [];

    if (role === 'candidate') {
      const skills = candidateProfile?.skills || [];
      const hasCV = !!(candidateProfile?.uploadedFileName && candidateProfile?.cvAnalysis);

      if (lower.includes('valid') || lower.includes('is my cv')) {
        if (hasCV) {
          reply = `Yes, your CV **"${candidateProfile.uploadedFileName}"** is valid and successfully verified. It contains ${skills.length} extracted technical competencies and an ATS score of ${candidateProfile.cvAnalysis?.atsScore || 'N/A'}/100.`;
        } else {
          reply = `You have not uploaded a verified CV yet. Please navigate to the **"Upload & Parse CV"** tab to upload your resume for automatic parsing and verification.`;
        }
      } else if (lower.includes('skill') || lower.includes('what skills')) {
        if (skills.length > 0) {
          reply = `Your verified profile contains the following **${skills.length} skills**: ${skills.join(', ')}.`;
        } else {
          reply = `There are currently no skills extracted in your profile. Please upload a valid CV to automatically extract your skills.`;
        }
      } else if (lower.includes('which jobs') || lower.includes('match me')) {
        if (!hasCV) {
          reply = `Please upload a valid CV first to receive personalized job recommendations based on your actual verified skills.`;
        } else if (activeJobsList.length === 0) {
          reply = `There are currently no active job requisitions published in the database. When employers post openings, they will automatically be evaluated against your profile.`;
        } else {
          const matches = activeJobsList.map((j) => ({ job: j, match: calculateJobMatchScore(candidateProfile, j) }));
          matches.sort((a, b) => b.match.matchPercentage - a.match.matchPercentage);
          reply = `Here are the active jobs matching your profile:\n\n` +
            matches.map((m) => `• **${m.job.title}** at ${m.job.company} — **${m.match.matchPercentage}% Match** (${m.match.matchingSkills.length} matching skills: ${m.match.matchingSkills.join(', ') || 'none'}).`).join('\n');
        }
      } else if (lower.includes('application') || lower.includes('status')) {
        const myApps = await dbGetApplications({ candidateId: candidateProfile?.id });
        if (myApps.length === 0) {
          reply = `You have not submitted any job applications yet. Browse the Jobs page or Recommended Roles to apply.`;
        } else {
          reply = `Here is the current status of your applications:\n\n` +
            myApps.map((a) => `• **${a.jobTitle}** at ${a.company}: **${a.status}** (${a.matchPercentage}% match)`).join('\n');
        }
      } else {
        reply = `Hello! I am Career Assistant. I can answer questions about your CV analysis, extracted competencies, real matching jobs, and application statuses.`;
        suggestedPrompts.push('Is my CV valid?', 'What skills are in my CV?', 'Which jobs match me?', 'What is my application status?');
      }
    } else {
      // Employer role
      const myJobs = await dbGetJobs({ employerId: employerProfile?.id });
      const myApps = await dbGetApplications({ employerJobIds: myJobs.map((j) => j.id) });

      if (lower.includes('candidate') || lower.includes('applicant') || lower.includes('who')) {
        if (myApps.length === 0) {
          reply = `You currently have 0 applicant submissions across your posted requisitions. You have ${myJobs.length} active job posting(s).`;
        } else {
          reply = `Here are your current candidates:\n\n` +
            myApps.map((a) => `• **${a.candidateName}** for *${a.jobTitle}* — **${a.matchPercentage}% Match** (Status: ${a.status})`).join('\n');
        }
      } else {
        reply = `Hello! I am Career Assistant for Employers. I can help you review real applicants, analyze candidate skills against your job requirements, and assess candidate fit.`;
        suggestedPrompts.push('Who are the strongest candidates?', 'Which skills are missing from applicants?');
      }
    }

    return res.json({ success: true, reply, suggestedPrompts });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// -------------------------------------------------------------
// API Route 7: Generate Job Description
// -------------------------------------------------------------
app.post('/api/ai/generate-job-description', async (req, res) => {
  try {
    const { title, department, experienceLevel, keySkills } = req.body;
    if (!title) {
      return res.status(400).json({ error: 'Job title is required.' });
    }

    if (aiClient) {
      try {
        const response = await aiClient.models.generateContent({
          model: 'gemini-3.8-flash',
          contents: `Create a professional job description for:
Position: ${title}
Department: ${department || 'Engineering'}
Seniority: ${experienceLevel || 'Mid-Level'}
Key Skills: ${(keySkills || []).join(', ') || 'Modern software development'}

Provide a 2-paragraph overview, 4-5 core responsibilities, and 4-5 ideal qualifications.`,
        });
        return res.json({ success: true, description: response.text });
      } catch (geminiError) {
        console.warn('Gemini job desc error:', geminiError.message);
      }
    }

    const fallbackDesc = `We are seeking an experienced ${title} to join our ${department || 'Engineering'} team. In this position, you will design, deploy, and maintain robust technical systems while collaborating across engineering and product teams.

### Key Responsibilities:
- Build, test, and ship production-grade software according to engineering standards.
- Collaborate with team members on architectural designs, code reviews, and API contracts.
- Ensure high performance, scalability, and automated testing coverage.
- Troubleshoot, debug, and optimize existing systems.

### Qualifications:
- Demonstrated competence in ${(keySkills || ['modern development technologies']).slice(0, 4).join(', ')}.
- Strong analytical and problem-solving skills.
- Effective communication and collaboration abilities.`;

    return res.json({ success: true, description: fallbackDesc });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// -------------------------------------------------------------
// Fallback Deterministic Job Description Analyzer
// -------------------------------------------------------------
function fallbackAnalyzeJobDescription(text, titleHint, deptHint) {
  const clean = (text || '').trim();
  const lines = clean.split('\n').map((l) => l.trim()).filter(Boolean);

  let title = titleHint || '';
  if (!title) {
    const titleMatch = clean.match(/(?:title|position|role|job title|hiring for)\s*[:\-–]?\s*([^\n\r]+)/i);
    if (titleMatch && titleMatch[1]) {
      title = titleMatch[1].replace(/[*#_]/g, '').trim();
    } else if (lines.length > 0 && lines[0].length < 60) {
      title = lines[0].replace(/[*#_]/g, '').trim();
    } else {
      title = 'Software Engineer';
    }
  }

  const commonLangs = [
    'JavaScript', 'TypeScript', 'Python', 'Go', 'Golang', 'Java', 'C++', 'C#', '.NET',
    'Ruby', 'Rust', 'PHP', 'Swift', 'Kotlin', 'SQL', 'HTML', 'HTML5', 'CSS', 'CSS3', 'Bash', 'Shell'
  ];
  const detectedLangs = commonLangs.filter((lang) => {
    const esc = lang.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`\\b${esc}\\b`, 'i').test(clean);
  });

  const commonTech = [
    'React', 'React.js', 'Next.js', 'Vue', 'Angular', 'Node.js', 'Express', 'Django',
    'FastAPI', 'Spring', 'Docker', 'Kubernetes', 'K8s', 'AWS', 'GCP', 'Azure',
    'PostgreSQL', 'Postgres', 'MySQL', 'MongoDB', 'Redis', 'GraphQL', 'REST', 'RESTful APIs',
    'Git', 'CI/CD', 'Linux', 'Tailwind', 'Tailwind CSS', 'Kafka', 'Terraform'
  ];
  const detectedTech = commonTech.filter((t) => {
    const esc = t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`\\b${esc}\\b`, 'i').test(clean);
  });

  const respLines = [];
  const reqSkillLines = [];
  const prefSkillLines = [];

  let currentSection = 'overview';
  lines.forEach((line) => {
    const lower = line.toLowerCase();
    if (lower.includes('responsibilit') || lower.includes('duties') || lower.includes('what you will do') || lower.includes('what you’ll do')) {
      currentSection = 'resp';
      return;
    }
    if (lower.includes('preferred') || lower.includes('nice to have') || lower.includes('bonus') || lower.includes('plus')) {
      currentSection = 'pref';
      return;
    }
    if (lower.includes('requirement') || lower.includes('qualification') || lower.includes('skills required') || lower.includes('what we are looking for') || lower.includes('what we need')) {
      currentSection = 'req';
      return;
    }

    const cleanBullet = line.replace(/^[-*•\d.)\]\s]+/, '').trim();
    if (cleanBullet.length > 3) {
      if (currentSection === 'resp') {
        respLines.push(cleanBullet);
      } else if (currentSection === 'req') {
        reqSkillLines.push(cleanBullet);
      } else if (currentSection === 'pref') {
        prefSkillLines.push(cleanBullet);
      }
    }
  });

  let requiredExperience = '';
  const expMatch = clean.match(/(?:(?:at least|\bminimum of|\bhas)\s*)?(\d+\+?\s*(?:to\s*\d+\+?)?\s*years?(?:\s+of\s+[\w\s]+experience)?)/i);
  if (expMatch) {
    requiredExperience = expMatch[0].trim();
  } else if (/entry[\s-]level|fresher|junior/i.test(clean)) {
    requiredExperience = 'Entry-Level / Fresher';
  } else if (/senior|lead|principal|staff/i.test(clean)) {
    requiredExperience = 'Senior-Level (5+ years)';
  } else {
    requiredExperience = 'Mid-Level (2-4 years)';
  }

  let educationRequirements = '';
  const eduMatch = clean.match(/(?:bachelor(?:'s)?|master(?:'s)?|b\.?s\.?|m\.?s\.?|ph\.?d\.?|degree|diploma)\s*(?:in\s+[\w\s,]+(?:science|engineering|technology|stem|related field))?/i);
  if (eduMatch) {
    educationRequirements = eduMatch[0].trim();
  } else if (/computer science|software engineering|stem/i.test(clean)) {
    educationRequirements = 'BS in Computer Science, Software Engineering, or related STEM degree';
  } else {
    educationRequirements = 'BS in Computer Science, STEM, or equivalent practical experience';
  }

  const certs = [];
  ['AWS Certified', 'GCP Certified', 'Azure Certified', 'CKA', 'CISSP', 'PMP'].forEach((c) => {
    if (new RegExp(`\\b${c}\\b`, 'i').test(clean)) certs.push(c);
  });

  let location = 'Remote / Hybrid';
  const locMatch = clean.match(/(?:location|workplace|based in)\s*[:\-–]?\s*([^\n\r,]+(?:,\s*[A-Z]{2})?)/i);
  if (locMatch) {
    location = locMatch[1].trim();
  } else if (/remote/i.test(clean)) {
    location = 'Remote';
  } else if (/hybrid/i.test(clean)) {
    location = 'Hybrid';
  }

  let employmentType = 'Full-time';
  if (/contract|contractor/i.test(clean)) employmentType = 'Contract';
  else if (/part[\s-]time/i.test(clean)) employmentType = 'Part-time';
  else if (/intern|internship/i.test(clean)) employmentType = 'Internship';

  const extractedReqSkills = Array.from(new Set([
    ...detectedLangs.slice(0, 4),
    ...detectedTech.slice(0, 5),
    ...reqSkillLines.slice(0, 4)
  ]));

  const extractedPrefSkills = Array.from(new Set([
    ...detectedTech.slice(5, 8),
    ...prefSkillLines.slice(0, 3)
  ]));

  return {
    title,
    responsibilities: respLines.length > 0 ? respLines.slice(0, 6) : [
      `Design, implement, and maintain high-performance software systems for ${title}.`,
      'Collaborate with product, architecture, and engineering teammates on technical roadmaps.',
      'Write clean, well-tested code and perform constructive peer code reviews.',
      'Ensure reliability, scalability, and observability across production workloads.'
    ],
    requiredSkills: extractedReqSkills.length > 0 ? extractedReqSkills : ['TypeScript', 'React', 'Node.js', 'System Architecture'],
    preferredSkills: extractedPrefSkills,
    programmingLanguages: detectedLangs,
    frameworksAndTechnologies: detectedTech,
    requiredExperience,
    educationRequirements,
    certifications: certs,
    location,
    employmentType,
    otherRequirements: [],
    formattedDescription: clean
  };
}

// -------------------------------------------------------------
// API Route: AI Job Analysis (Workflow 2 Required Feature)
// -------------------------------------------------------------
app.post('/api/ai/analyze-job-description', async (req, res) => {
  try {
    const { description, title, department } = req.body;
    if (!description || typeof description !== 'string' || !description.trim()) {
      return res.status(400).json({ error: 'Job description text is required for AI Job Analysis.' });
    }

    const cleanDesc = description.trim();

    if (aiClient) {
      try {
        const prompt = `You are an expert talent intelligence system. Analyze the following job description and extract organized, structured job requirements.

RULES:
1. Do NOT invent requirements that are not supported by the job description text.
2. Separate explicitly required skills from preferred/nice-to-have skills.
3. If a field is missing or not mentioned, return an empty array [] or empty string "".
4. Separate programming languages from frameworks and technologies.
5. Only extract certifications if explicitly mentioned.
6. Provide output in pure JSON only without markdown fences:

{
  "title": "${title || 'Job Title'}",
  "responsibilities": ["string"],
  "requiredSkills": ["string"],
  "preferredSkills": ["string"],
  "programmingLanguages": ["string"],
  "frameworksAndTechnologies": ["string"],
  "requiredExperience": "string",
  "educationRequirements": "string",
  "certifications": ["string"],
  "location": "string",
  "employmentType": "Full-time | Part-time | Contract | Internship",
  "otherRequirements": ["string"],
  "formattedDescription": "string"
}

JOB DESCRIPTION TEXT:
${cleanDesc}`;

        const response = await aiClient.models.generateContent({
          model: 'gemini-3.8-flash',
          contents: prompt,
        });

        const rawText = (response.text || '').replace(/^```json/m, '').replace(/^```/m, '').replace(/```$/m, '').trim();
        const parsed = JSON.parse(rawText);

        if (parsed && typeof parsed === 'object') {
          return res.json({
            success: true,
            analysis: {
              title: parsed.title || title || 'Software Engineer',
              responsibilities: Array.isArray(parsed.responsibilities) ? parsed.responsibilities.filter(Boolean) : [],
              requiredSkills: Array.isArray(parsed.requiredSkills) ? parsed.requiredSkills.filter(Boolean) : [],
              preferredSkills: Array.isArray(parsed.preferredSkills) ? parsed.preferredSkills.filter(Boolean) : [],
              programmingLanguages: Array.isArray(parsed.programmingLanguages) ? parsed.programmingLanguages.filter(Boolean) : [],
              frameworksAndTechnologies: Array.isArray(parsed.frameworksAndTechnologies) ? parsed.frameworksAndTechnologies.filter(Boolean) : [],
              requiredExperience: parsed.requiredExperience || '',
              educationRequirements: parsed.educationRequirements || '',
              certifications: Array.isArray(parsed.certifications) ? parsed.certifications.filter(Boolean) : [],
              location: parsed.location || 'Remote',
              employmentType: parsed.employmentType || 'Full-time',
              otherRequirements: Array.isArray(parsed.otherRequirements) ? parsed.otherRequirements.filter(Boolean) : [],
              formattedDescription: parsed.formattedDescription || cleanDesc,
            },
          });
        }
      } catch (geminiError) {
        console.warn('[AI Job Analysis] Gemini parsing failed or unavailable, using deterministic extractor:', geminiError.message);
      }
    }

    // Deterministic fallback
    const fallback = fallbackAnalyzeJobDescription(cleanDesc, title, department);
    return res.json({ success: true, analysis: fallback });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// -------------------------------------------------------------
// API Route 8: AI Cover Letter Generation
// -------------------------------------------------------------
app.post('/api/ai/cover-letter', async (req, res) => {
  try {
    const { candidateProfile, job } = req.body;
    if (!job) {
      return res.status(400).json({ error: 'Job details are required.' });
    }

    if (aiClient) {
      try {
        const skills = (candidateProfile?.skills || []).join(', ');
        const roles = (candidateProfile?.experience || []).map((e) => `${e.role} at ${e.company}`).join('; ');
        const edu = (candidateProfile?.education || []).map((e) => `${e.degree} from ${e.institution}`).join('; ');

        const response = await aiClient.models.generateContent({
          model: 'gemini-3.8-flash',
          contents: `Write a concise, professional cover letter for an applicant applying to this position.
CRITICAL RULES:
- Use ONLY the applicant's real skills, education, and experiences provided below. Never invent certifications, skills, or employment history.
- If information is missing, focus cleanly on the verified details.
- Tone: confident, professional, standard business format.

Applicant Name: ${candidateProfile?.name || 'Applicant'}
Applicant Real Skills: ${skills || 'None explicitly listed'}
Applicant Work History: ${roles || 'None documented'}
Applicant Education: ${edu || 'None documented'}

Job Position: ${job.title}
Job Company: ${job.company}
Job Requirements: ${(job.requiredSkills || []).join(', ')}`,
        });

        if (response.text) {
          return res.json({ success: true, coverLetter: response.text });
        }
      } catch (geminiError) {
        console.warn('Gemini cover letter generation error:', geminiError.message);
      }
    }

    return res.json({ success: false, error: 'Falling back to client generator' });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// Health check endpoint (includes live MongoDB status without exposing credentials)
app.get('/api/health', async (req, res) => {
  const status = getMongoStatus();
  const ping = status.connected ? await pingDatabase({ silent: true }) : null;
  const counts = await dbGetCounts();
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    geminiConfigured: !!apiKey,
    model: 'gemini-3.8-flash',
    database: (ping?.connected ?? status.connected) ? 'mongodb-atlas' : 'local-json-fallback',
    databaseName: (ping?.connected ?? status.connected) ? MONGODB_DB_NAME : 'db.json',
    mongoConnected: ping?.connected ?? status.connected,
    mongoPingOk: ping ? ping.pingOk : false,
    mongoLatencyMs: ping ? ping.latencyMs : null,
    mongoDiagnostic: ping ? ping.diagnostic : status.diagnostic,
    totalUsers: counts.users,
    totalJobs: counts.jobs,
    totalApplications: counts.applications,
  });
});

// Safe MongoDB Atlas Ping Connection Test Endpoint
async function handleDbPing(_req, res) {
  const ping = await pingDatabase();
  if (ping.connected && !migrationCompleted) {
    const conn = await connectToDatabase({ silent: true });
    if (conn.connected && conn.collections) {
      await migrateLocalDataToMongo(conn.collections);
      migrationCompleted = true;
    }
  }
  return res.status(ping.ok ? 200 : 503).json(ping);
}

app.get('/api/db/ping', handleDbPing);
app.get('/api/database/ping', handleDbPing);

// Manual database reconnect trigger
app.post('/api/database/reconnect', async (req, res) => {
  const success = await initMongoDB(true);
  const status = getMongoStatus();
  res.json({
    success,
    connected: status.connected,
    database: status.connected ? 'mongodb-atlas' : 'local-json-fallback',
    databaseName: MONGODB_DB_NAME,
    diagnostic: status.diagnostic,
  });
});

// Vite Middleware integration for development, and static files for production
async function startServer() {
  const isProduction = process.env.NODE_ENV === 'production';

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');

    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'custom',
    });

    // Mount Vite middlewares (HMR, module transforms, static assets)
    app.use(vite.middlewares);

    // Serve transformed index.html for all SPA routes in development
    app.use('*', async (req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        return next();
      }
      const url = req.originalUrl;
      if (url.startsWith('/api') || url.startsWith('/@') || url.startsWith('/node_modules') || url.startsWith('/src')) {
        return next();
      }
      try {
        const indexPath = path.resolve(__dirname, 'index.html');
        let template = fs.readFileSync(indexPath, 'utf-8');
        template = await vite.transformIndexHtml(url, template);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(template);
      } catch (e) {
        vite.ssrFixStacktrace(e);
        next(e);
      }
    });
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, HOST, () => {
    console.log(`J. platform server running on http://${HOST}:${PORT} (geminiConfigured: ${!!apiKey})`);
    // Connect and ping MongoDB Atlas in the background without blocking server startup
    initMongoDB().catch(() => {});
  });

  // Background reconnect loop: automatically connects to MongoDB Atlas once reachable
  setInterval(() => {
    const status = getMongoStatus();
    if (!status.connected && process.env.MONGODB_URI) {
      initMongoDB().catch(() => {});
    }
  }, 20000);
}

startServer();
