import dotenv from 'dotenv';
import {
  MONGODB_DB_NAME,
  pingDatabase,
  closeMongoConnection,
} from '../lib/mongodb.js';

dotenv.config();

async function main() {
  console.log(`--- CareerMatch AI: Testing MongoDB Atlas Connection (Database: "${MONGODB_DB_NAME}") ---`);
  try {
    const result = await pingDatabase({ forceReconnect: true });
    if (result.ok && result.connected) {
      console.log(`SUCCESS: Connected to MongoDB Atlas database "${result.database}" and ping passed in ${result.latencyMs}ms.`);
      process.exitCode = 0;
    } else {
      console.error(`CONNECTION FAILED: ${result.diagnostic || 'Unable to reach MongoDB Atlas.'}`);
      process.exitCode = 1;
    }
  } catch (err) {
    console.error(`CONNECTION ERROR: ${err?.message || err}`);
    process.exitCode = 1;
  } finally {
    await closeMongoConnection();
  }
}

main();
