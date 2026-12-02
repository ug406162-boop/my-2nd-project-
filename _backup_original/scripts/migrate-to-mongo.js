import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { MongoClient, ServerApiVersion } from 'mongodb';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DB_FILE = path.resolve(__dirname, '..', 'data', 'db.json');
const MONGODB_URI = (process.env.MONGODB_URI || '').trim();
const DB_NAME = 'careermatch';

async function runMigration() {
  console.log('--- CareerMatch AI: MongoDB Atlas Migration ---');

  if (!MONGODB_URI) {
    console.error('ERROR: MONGODB_URI environment variable is not defined.');
    console.error('Please add your MongoDB connection string in .env before running this script.');
    process.exit(1);
  }

  if (!fs.existsSync(DB_FILE)) {
    console.error(`ERROR: JSON database file not found at ${DB_FILE}`);
    process.exit(1);
  }

  let localData;
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    localData = JSON.parse(raw);
  } catch (err) {
    console.error('ERROR: Failed to read data/db.json:', err.message);
    process.exit(1);
  }

  const client = new MongoClient(MONGODB_URI, {
    connectTimeoutMS: 6000,
    serverSelectionTimeoutMS: 6000,
  });

  try {
    console.log(`Connecting to MongoDB Atlas database "${DB_NAME}"...`);
    await client.connect();
    const db = client.db(DB_NAME);
    await db.command({ ping: 1 });
    console.log('Connected successfully to MongoDB Atlas.');

    const usersCol = db.collection('users');
    const jobsCol = db.collection('jobs');
    const applicationsCol = db.collection('applications');
    const candidateProfilesCol = db.collection('candidateProfiles');
    const employerProfilesCol = db.collection('employerProfiles');

    // Setup indices
    await Promise.allSettled([
      usersCol.createIndex({ id: 1 }, { unique: true }),
      jobsCol.createIndex({ id: 1 }, { unique: true }),
      applicationsCol.createIndex({ id: 1 }, { unique: true }),
      candidateProfilesCol.createIndex({ id: 1 }, { unique: true }),
      employerProfilesCol.createIndex({ id: 1 }, { unique: true }),
    ]);

    // 1. Users
    if (localData.users && localData.users.length > 0) {
      let migratedUsers = 0;
      for (const user of localData.users) {
        const res = await usersCol.updateOne(
          { id: user.id },
          { $setOnInsert: { ...user } },
          { upsert: true }
        );
        if (res.upsertedCount > 0) migratedUsers++;
      }
      console.log(`Users: ${migratedUsers} newly inserted (${localData.users.length} total local users preserved).`);
    }

    // 2. Jobs
    if (localData.jobs && localData.jobs.length > 0) {
      let migratedJobs = 0;
      for (const job of localData.jobs) {
        const res = await jobsCol.updateOne(
          { id: job.id },
          { $setOnInsert: { ...job } },
          { upsert: true }
        );
        if (res.upsertedCount > 0) migratedJobs++;
      }
      console.log(`Jobs: ${migratedJobs} newly inserted (${localData.jobs.length} total local jobs preserved).`);
    }

    // 3. Applications
    if (localData.applications && localData.applications.length > 0) {
      let migratedApps = 0;
      for (const app of localData.applications) {
        const res = await applicationsCol.updateOne(
          { id: app.id },
          { $setOnInsert: { ...app } },
          { upsert: true }
        );
        if (res.upsertedCount > 0) migratedApps++;
      }
      console.log(`Applications: ${migratedApps} newly inserted (${localData.applications.length} total local applications preserved).`);
    }

    // 4. Candidate Profiles
    if (localData.candidateProfiles && Object.keys(localData.candidateProfiles).length > 0) {
      let migratedCand = 0;
      for (const [id, prof] of Object.entries(localData.candidateProfiles)) {
        const doc = { id: prof.id || id, ...prof };
        const res = await candidateProfilesCol.updateOne(
          { id: doc.id },
          { $setOnInsert: doc },
          { upsert: true }
        );
        if (res.upsertedCount > 0) migratedCand++;
      }
      console.log(`Candidate Profiles: ${migratedCand} newly inserted.`);
    }

    // 5. Employer Profiles
    if (localData.employerProfiles && Object.keys(localData.employerProfiles).length > 0) {
      let migratedEmp = 0;
      for (const [id, prof] of Object.entries(localData.employerProfiles)) {
        const doc = { id: prof.id || id, ...prof };
        const res = await employerProfilesCol.updateOne(
          { id: doc.id },
          { $setOnInsert: doc },
          { upsert: true }
        );
        if (res.upsertedCount > 0) migratedEmp++;
      }
      console.log(`Employer Profiles: ${migratedEmp} newly inserted.`);
    }

    console.log('Migration process completed safely without deleting existing JSON data.');
  } catch (err) {
    const msg = err?.message || String(err);
    if (msg.includes('alert number 80') || msg.includes('tlsv1 alert internal error')) {
      console.error('ERROR: MongoDB Atlas rejected the TLS connection (SSL alert 80).');
      console.error('CAUSE: The current IP address is not whitelisted in MongoDB Atlas Network Access.');
      console.error('FIX: In MongoDB Atlas, go to "Network Access" -> "Add IP Address" -> click "Allow Access from Anywhere" (0.0.0.0/0).');
    } else {
      console.error('Migration encountered an error:', msg);
    }
  } finally {
    await client.close();
  }
}

runMigration();
