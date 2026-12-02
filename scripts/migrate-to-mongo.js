import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import {
  MONGODB_DB_NAME,
  connectToDatabase,
  closeMongoConnection,
} from '../lib/mongodb.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DB_FILE = path.resolve(__dirname, '..', 'data', 'db.json');

async function runMigration() {
  console.log('--- CareerMatch AI: MongoDB Atlas Sync (Non-Destructive) ---');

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

  console.log(`Connecting to MongoDB Atlas database "${MONGODB_DB_NAME}"...`);
  const conn = await connectToDatabase({ forceReconnect: true });
  if (!conn.connected || !conn.collections) {
    console.error(`ERROR: Could not connect to MongoDB Atlas: ${conn.diagnostic}`);
    process.exit(1);
  }

  const {
    users: usersCol,
    jobs: jobsCol,
    applications: applicationsCol,
    candidateProfiles: candidateProfilesCol,
    employerProfiles: employerProfilesCol,
  } = conn.collections;

  try {
    // 1. Users ($setOnInsert preserves any existing MongoDB user records)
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
      console.log(`Users: ${migratedUsers} newly inserted (${localData.users.length} local records checked).`);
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
      console.log(`Jobs: ${migratedJobs} newly inserted (${localData.jobs.length} local records checked).`);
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
      console.log(`Applications: ${migratedApps} newly inserted (${localData.applications.length} local records checked).`);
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

    console.log('Sync completed safely without overwriting or deleting existing data.');
  } catch (err) {
    console.error('Migration encountered an error:', err?.message || String(err));
    process.exitCode = 1;
  } finally {
    await closeMongoConnection();
  }
}

runMigration();
