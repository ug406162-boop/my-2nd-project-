import { MongoClient, ServerApiVersion } from 'mongodb';

/**
 * Reusable Server-Side MongoDB Atlas Connection Module
 * - Uses official MongoDB Node.js driver (`mongodb`)
 * - Reads URI strictly from `process.env.MONGODB_URI` (server-side only)
 * - Connects to the existing `careermatch` database
 * - Caches client/db across invocations and exposes a safe `pingDatabase()` test
 */

export const MONGODB_DB_NAME = 'careermatch';

const COLLECTION_NAMES = {
  users: 'users',
  jobs: 'jobs',
  applications: 'applications',
  candidateProfiles: 'candidateProfiles',
  employerProfiles: 'employerProfiles',
};

const globalCache = globalThis.__careerMatchMongoCache || {
  client: null,
  db: null,
  collections: null,
  connectPromise: null,
  connected: false,
  lastError: null,
  lastLoggedStatus: null,
  lastCheckedAt: null,
  indexesEnsured: false,
};

globalThis.__careerMatchMongoCache = globalCache;

/**
 * Strip any accidental MongoDB URI or credential substrings from log/diagnostic text.
 */
export function redactMongoSecrets(input) {
  const text = typeof input === 'string' ? input : String(input || '');
  return text.replace(/mongodb(?:\+srv)?:\/\/[^\s'"`]+/gi, 'mongodb+srv://[REDACTED]');
}

/**
 * Validate that MONGODB_URI is present, non-placeholder, and uses a valid MongoDB scheme.
 */
export function validateMongoUri(rawUri) {
  const uri = (rawUri || '').trim();
  if (!uri) {
    return { valid: false, reason: 'MONGODB_URI environment variable is not set.' };
  }
  if (
    /CLUSTER_ADDRESS|<[a-zA-Z0-9_\-.]+>|YOUR_|MY_CLUSTER|example\.com|username:password@/i.test(uri) ||
    uri.includes('@cluster0.abcde.')
  ) {
    return {
      valid: false,
      reason: 'PLACEHOLDER_URI: MONGODB_URI contains placeholder values instead of a real MongoDB Atlas URI.',
    };
  }
  if (!uri.startsWith('mongodb://') && !uri.startsWith('mongodb+srv://')) {
    return {
      valid: false,
      reason: 'INVALID_URI: MONGODB_URI must begin with mongodb:// or mongodb+srv://.',
    };
  }
  return { valid: true, uri };
}

/**
 * Translate raw driver/network errors into safe, actionable diagnostics without leaking credentials.
 */
export function parseMongoError(err) {
  const rawMsg = redactMongoSecrets(err?.message || String(err || 'Unknown MongoDB error'));
  const lower = rawMsg.toLowerCase();

  if (lower.includes('alert number 80') || lower.includes('tlsv1 alert internal error')) {
    return 'IP_ACCESS_LIST_RESTRICTED: MongoDB Atlas terminated the TLS handshake with SSL alert 80 because the current server outbound IP is not allowed in Atlas Network Access (IP Access List).';
  }
  if (lower.includes('bad auth') || lower.includes('authentication failed') || err?.code === 8000) {
    return 'AUTH_FAILED: MongoDB Atlas authentication failed. Verify the database username and password in MONGODB_URI.';
  }
  if (lower.includes('enotfound') || lower.includes('querysrv') || lower.includes('getaddrinfo')) {
    return 'DNS_RESOLUTION_FAILED: Could not resolve the MongoDB Atlas cluster hostname from MONGODB_URI.';
  }
  if (lower.includes('server selection timed out') || lower.includes('etimedout') || lower.includes('timed out')) {
    return `CONNECTION_TIMEOUT: Timed out connecting to MongoDB Atlas (${rawMsg}).`;
  }
  return rawMsg;
}

export function sanitizeDoc(doc) {
  if (!doc) return null;
  const { _id, ...rest } = doc;
  if (!rest.id && _id) {
    rest.id = String(_id);
  }
  return rest;
}

export function sanitizeDocs(docs) {
  if (!Array.isArray(docs)) return [];
  return docs.map(sanitizeDoc);
}

function buildCollections(db) {
  return {
    users: db.collection(COLLECTION_NAMES.users),
    jobs: db.collection(COLLECTION_NAMES.jobs),
    applications: db.collection(COLLECTION_NAMES.applications),
    candidateProfiles: db.collection(COLLECTION_NAMES.candidateProfiles),
    employerProfiles: db.collection(COLLECTION_NAMES.employerProfiles),
  };
}

async function ensureIndexes(collections) {
  if (globalCache.indexesEnsured) return;
  await Promise.allSettled([
    collections.users.createIndex({ id: 1 }, { unique: true, sparse: true }),
    collections.users.createIndex({ email: 1, role: 1 }),
    collections.jobs.createIndex({ id: 1 }, { unique: true, sparse: true }),
    collections.jobs.createIndex({ employerId: 1, status: 1 }),
    collections.applications.createIndex({ id: 1 }, { unique: true, sparse: true }),
    collections.applications.createIndex({ jobId: 1, candidateId: 1 }),
    collections.candidateProfiles.createIndex({ id: 1 }, { unique: true, sparse: true }),
    collections.employerProfiles.createIndex({ id: 1 }, { unique: true, sparse: true }),
  ]);
  globalCache.indexesEnsured = true;
}

/**
 * Connect to MongoDB Atlas database `careermatch` using process.env.MONGODB_URI.
 * Returns `{ connected, client, db, collections, diagnostic }`.
 */
export async function connectToDatabase(options = {}) {
  const { forceReconnect = false, silent = false } = options;

  const validation = validateMongoUri(process.env.MONGODB_URI);
  if (!validation.valid) {
    globalCache.connected = false;
    globalCache.lastError = validation.reason;
    globalCache.lastCheckedAt = new Date().toISOString();
    if (!silent && globalCache.lastLoggedStatus !== validation.reason) {
      globalCache.lastLoggedStatus = validation.reason;
      console.warn(`[MongoDB] Connection skipped (using local fallback): ${validation.reason}`);
    }
    return {
      connected: false,
      client: null,
      db: null,
      collections: null,
      diagnostic: validation.reason,
    };
  }

  if (!forceReconnect && globalCache.connected && globalCache.client && globalCache.db && globalCache.collections) {
    return {
      connected: true,
      client: globalCache.client,
      db: globalCache.db,
      collections: globalCache.collections,
      diagnostic: null,
    };
  }

  if (globalCache.connectPromise && !forceReconnect) {
    return globalCache.connectPromise;
  }

  globalCache.connectPromise = (async () => {
    try {
      if (globalCache.client) {
        await globalCache.client.close().catch(() => {});
        globalCache.client = null;
        globalCache.db = null;
        globalCache.collections = null;
        globalCache.indexesEnsured = false;
      }

      const client = new MongoClient(validation.uri, {
        serverApi: {
          version: ServerApiVersion.v1,
          deprecationErrors: true,
        },
        connectTimeoutMS: 8000,
        serverSelectionTimeoutMS: 8000,
        maxPoolSize: 10,
      });

      await client.connect();
      const db = client.db(MONGODB_DB_NAME);

      // Verify connectivity with MongoDB ping command
      await db.command({ ping: 1 });

      const collections = buildCollections(db);
      await ensureIndexes(collections);

      globalCache.client = client;
      globalCache.db = db;
      globalCache.collections = collections;
      globalCache.connected = true;
      globalCache.lastError = null;
      globalCache.lastCheckedAt = new Date().toISOString();

      if (!silent && globalCache.lastLoggedStatus !== 'CONNECTED') {
        globalCache.lastLoggedStatus = 'CONNECTED';
        console.log(`[MongoDB] Connected successfully to MongoDB Atlas (database: "${MONGODB_DB_NAME}") and ping succeeded.`);
      }

      return {
        connected: true,
        client,
        db,
        collections,
        diagnostic: null,
      };
    } catch (err) {
      const diagnostic = parseMongoError(err);
      globalCache.connected = false;
      globalCache.lastError = diagnostic;
      globalCache.lastCheckedAt = new Date().toISOString();

      if (globalCache.client) {
        await globalCache.client.close().catch(() => {});
        globalCache.client = null;
      }
      globalCache.db = null;
      globalCache.collections = null;
      globalCache.indexesEnsured = false;

      if (!silent && globalCache.lastLoggedStatus !== diagnostic) {
        globalCache.lastLoggedStatus = diagnostic;
        console.warn(`[MongoDB] Atlas unreachable for database "${MONGODB_DB_NAME}" (using local fallback): ${diagnostic}`);
      }

      return {
        connected: false,
        client: null,
        db: null,
        collections: null,
        diagnostic,
      };
    } finally {
      globalCache.connectPromise = null;
    }
  })();

  return globalCache.connectPromise;
}

export async function getDatabase() {
  const res = await connectToDatabase();
  return res.connected ? res.db : null;
}

export async function getCollections() {
  const res = await connectToDatabase();
  return res.connected ? res.collections : null;
}

/**
 * Safe database connection test using MongoDB `{ ping: 1 }` command.
 * Never exposes MONGODB_URI or credentials.
 */
export async function pingDatabase(options = {}) {
  const startedAt = Date.now();
  const res = await connectToDatabase({
    forceReconnect: Boolean(options.forceReconnect),
    silent: Boolean(options.silent),
  });

  if (!res.connected || !res.db) {
    const latencyMs = Date.now() - startedAt;
    return {
      ok: false,
      connected: false,
      database: MONGODB_DB_NAME,
      pingOk: false,
      latencyMs,
      diagnostic: res.diagnostic || globalCache.lastError || 'Not connected to MongoDB Atlas.',
      timestamp: new Date().toISOString(),
    };
  }

  try {
    const pingResult = await res.db.command({ ping: 1 });
    const latencyMs = Date.now() - startedAt;
    const pingOk = pingResult?.ok === 1;
    globalCache.connected = pingOk;
    globalCache.lastError = pingOk ? null : 'Ping returned non-ok response.';
    globalCache.lastCheckedAt = new Date().toISOString();

    if (!options.silent) {
      console.log(`[MongoDB] Ping succeeded on database "${MONGODB_DB_NAME}" (${latencyMs}ms).`);
    }

    return {
      ok: pingOk,
      connected: pingOk,
      database: MONGODB_DB_NAME,
      pingOk,
      latencyMs,
      diagnostic: null,
      timestamp: globalCache.lastCheckedAt,
    };
  } catch (err) {
    const latencyMs = Date.now() - startedAt;
    const diagnostic = parseMongoError(err);
    globalCache.connected = false;
    globalCache.lastError = diagnostic;
    globalCache.lastCheckedAt = new Date().toISOString();

    if (!options.silent) {
      console.warn(`[MongoDB] Ping notice on database "${MONGODB_DB_NAME}": ${diagnostic}`);
    }

    return {
      ok: false,
      connected: false,
      database: MONGODB_DB_NAME,
      pingOk: false,
      latencyMs,
      diagnostic,
      timestamp: globalCache.lastCheckedAt,
    };
  }
}

export function getMongoStatus() {
  return {
    connected: globalCache.connected,
    database: MONGODB_DB_NAME,
    diagnostic: globalCache.lastError,
    lastCheckedAt: globalCache.lastCheckedAt,
  };
}

export async function closeMongoConnection() {
  if (globalCache.client) {
    await globalCache.client.close().catch(() => {});
  }
  globalCache.client = null;
  globalCache.db = null;
  globalCache.collections = null;
  globalCache.connected = false;
  globalCache.indexesEnsured = false;
}
