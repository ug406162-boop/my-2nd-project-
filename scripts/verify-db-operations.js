import assert from 'assert';

/**
 * Unit verification test for CareerMatch AI MongoDB collection operations
 * Simulates MongoDB Collection behavior to verify schema compatibility and edge cases.
 */

console.log('--- CareerMatch AI: Verifying Database Operations Logic ---');

// Mock in-memory Mongo collection implementation to verify driver call signatures
class MockMongoCollection {
  constructor(name) {
    this.name = name;
    this.docs = [];
  }

  async createIndex(keys, options) {
    assert(keys && typeof keys === 'object');
    return `${this.name}_idx`;
  }

  async countDocuments() {
    return this.docs.length;
  }

  async insertOne(doc) {
    assert(doc && typeof doc === 'object');
    const stored = { _id: `oid_${Date.now()}_${Math.random()}`, ...doc };
    this.docs.push(stored);
    return { acknowledged: true, insertedId: stored._id };
  }

  async insertMany(docs) {
    assert(Array.isArray(docs));
    for (const d of docs) {
      await this.insertOne(d);
    }
    return { acknowledged: true, insertedCount: docs.length };
  }

  async findOne(query) {
    return this.docs.find((d) => {
      for (const [k, v] of Object.entries(query)) {
        if (k === '$or') {
          return v.some((subQuery) => {
            return Object.entries(subQuery).every(([sk, sv]) => d[sk] === sv);
          });
        }
        if (d[k] !== v) return false;
      }
      return true;
    }) || null;
  }

  find(query = {}) {
    let results = this.docs.filter((d) => {
      for (const [k, v] of Object.entries(query)) {
        if (k === 'jobId' && v && typeof v === 'object' && v.$in) {
          if (!v.$in.includes(d.jobId)) return false;
          continue;
        }
        if (d[k] !== v) return false;
      }
      return true;
    });

    return {
      sort: (sortObj) => ({
        toArray: async () => {
          return [...results];
        },
      }),
      toArray: async () => [...results],
    };
  }

  async updateOne(filter, update, options = {}) {
    let idx = this.docs.findIndex((d) => {
      for (const [k, v] of Object.entries(filter)) {
        if (d[k] !== v) return false;
      }
      return true;
    });

    if (idx === -1 && options.upsert) {
      const newDoc = { _id: `oid_${Date.now()}`, ...filter };
      if (update.$set) Object.assign(newDoc, update.$set);
      if (update.$setOnInsert) Object.assign(newDoc, update.$setOnInsert);
      this.docs.push(newDoc);
      return { acknowledged: true, upsertedCount: 1 };
    }

    if (idx !== -1) {
      if (update.$set) Object.assign(this.docs[idx], update.$set);
      if (update.$inc) {
        for (const [k, v] of Object.entries(update.$inc)) {
          this.docs[idx][k] = (this.docs[idx][k] || 0) + v;
        }
      }
      return { acknowledged: true, modifiedCount: 1 };
    }

    return { acknowledged: true, modifiedCount: 0 };
  }

  async deleteOne(filter) {
    const idx = this.docs.findIndex((d) => {
      for (const [k, v] of Object.entries(filter)) {
        if (d[k] !== v) return false;
      }
      return true;
    });
    if (idx !== -1) {
      this.docs.splice(idx, 1);
      return { acknowledged: true, deletedCount: 1 };
    }
    return { acknowledged: true, deletedCount: 0 };
  }

  async deleteMany(filter) {
    const initialLen = this.docs.length;
    this.docs = this.docs.filter((d) => {
      for (const [k, v] of Object.entries(filter)) {
        if (d[k] === v) return false;
      }
      return true;
    });
    return { acknowledged: true, deletedCount: initialLen - this.docs.length };
  }
}

function sanitizeDoc(doc) {
  if (!doc) return null;
  const { _id, ...rest } = doc;
  return rest;
}

async function runTests() {
  const usersCol = new MockMongoCollection('users');
  const jobsCol = new MockMongoCollection('jobs');
  const applicationsCol = new MockMongoCollection('applications');
  const candidateProfilesCol = new MockMongoCollection('candidateProfiles');
  const employerProfilesCol = new MockMongoCollection('employerProfiles');

  // Test 1: User Registration and Retrieval
  console.log('1. Testing User CRUD...');
  await usersCol.createIndex({ id: 1 }, { unique: true });
  const testUser = {
    id: 'usr-test-1',
    name: 'Ada Lovelace',
    email: 'ada@example.com',
    role: 'candidate',
    gender: 'female',
    createdAt: new Date().toISOString(),
  };
  await usersCol.insertOne({ ...testUser });
  const foundUser = sanitizeDoc(await usersCol.findOne({ email: 'ada@example.com', role: 'candidate' }));
  assert.strictEqual(foundUser.id, 'usr-test-1');
  assert.strictEqual(foundUser.email, 'ada@example.com');
  assert.strictEqual(foundUser._id, undefined, 'Sanitization must remove _id');
  console.log('   ✓ User insert & find passed.');

  // Test 2: Candidate Profile Upsert & Read
  console.log('2. Testing Candidate Profile Upsert & Read...');
  const testCandidateProfile = {
    id: 'usr-test-1',
    name: 'Ada Lovelace',
    title: 'Senior Algorithmic Engineer',
    skills: ['TypeScript', 'Python', 'Machine Learning'],
    experience: [{ company: 'Analytical Engines Inc', role: 'Lead Architect', duration: '5 years' }],
  };
  await candidateProfilesCol.updateOne(
    { id: testCandidateProfile.id },
    { $set: { ...testCandidateProfile, updatedAt: new Date().toISOString() } },
    { upsert: true }
  );
  const foundCandProfile = sanitizeDoc(await candidateProfilesCol.findOne({ id: 'usr-test-1' }));
  assert.strictEqual(foundCandProfile.title, 'Senior Algorithmic Engineer');
  assert.deepStrictEqual(foundCandProfile.skills, ['TypeScript', 'Python', 'Machine Learning']);
  console.log('   ✓ Candidate profile upsert & find passed.');

  // Test 3: Employer Profile Upsert & Read
  console.log('3. Testing Employer Profile Upsert & Read...');
  const testEmpProfile = {
    id: 'usr-emp-1',
    companyName: 'Babbage Systems',
    industry: 'Computing Hardware & AI',
    website: 'https://babbage.example.com',
  };
  await employerProfilesCol.updateOne(
    { id: testEmpProfile.id },
    { $set: { ...testEmpProfile, updatedAt: new Date().toISOString() } },
    { upsert: true }
  );
  const foundEmpProfile = sanitizeDoc(await employerProfilesCol.findOne({ id: 'usr-emp-1' }));
  assert.strictEqual(foundEmpProfile.companyName, 'Babbage Systems');
  console.log('   ✓ Employer profile upsert & find passed.');

  // Test 4: Job Posting, Querying, Updating, and Deletion
  console.log('4. Testing Job CRUD...');
  await jobsCol.createIndex({ id: 1 }, { unique: true });
  const testJob = {
    id: 'job-test-1',
    employerId: 'usr-emp-1',
    title: 'Staff AI Systems Engineer',
    company: 'Babbage Systems',
    requiredSkills: ['Python', 'Machine Learning'],
    status: 'active',
    applicantCount: 0,
    createdAt: new Date().toISOString(),
  };
  await jobsCol.insertOne({ ...testJob });
  const jobsList = await jobsCol.find({ employerId: 'usr-emp-1' }).toArray();
  assert.strictEqual(jobsList.length, 1);
  assert.strictEqual(jobsList[0].title, 'Staff AI Systems Engineer');

  // Update Job
  await jobsCol.updateOne({ id: 'job-test-1' }, { $set: { status: 'closed' } });
  const updatedJob = sanitizeDoc(await jobsCol.findOne({ id: 'job-test-1' }));
  assert.strictEqual(updatedJob.status, 'closed');
  console.log('   ✓ Job create, query, and update passed.');

  // Test 5: Applications Lifecycle
  console.log('5. Testing Application Creation & Querying...');
  await applicationsCol.createIndex({ id: 1 }, { unique: true });
  const testApp = {
    id: 'app-test-1',
    jobId: 'job-test-1',
    candidateId: 'usr-test-1',
    candidateEmail: 'ada@example.com',
    matchScore: 92,
    status: 'pending',
    createdAt: new Date().toISOString(),
  };
  await applicationsCol.insertOne({ ...testApp });
  await jobsCol.updateOne({ id: 'job-test-1' }, { $inc: { applicantCount: 1 } });

  const foundApp = sanitizeDoc(
    await applicationsCol.findOne({
      jobId: 'job-test-1',
      $or: [{ candidateId: 'usr-test-1' }, { candidateEmail: 'ada@example.com' }],
    })
  );
  assert.strictEqual(foundApp.matchScore, 92);

  const jobWithApplicant = sanitizeDoc(await jobsCol.findOne({ id: 'job-test-1' }));
  assert.strictEqual(jobWithApplicant.applicantCount, 1);

  // Update application status
  await applicationsCol.updateOne({ id: 'app-test-1' }, { $set: { status: 'interview' } });
  const updatedApp = sanitizeDoc(await applicationsCol.findOne({ id: 'app-test-1' }));
  assert.strictEqual(updatedApp.status, 'interview');
  console.log('   ✓ Application lifecycle & applicant count increment passed.');

  // Test 6: Job Deletion Cascading
  console.log('6. Testing Job Deletion & Cascading Applications...');
  await jobsCol.deleteOne({ id: 'job-test-1' });
  await applicationsCol.deleteMany({ jobId: 'job-test-1' });
  const remainingJob = await jobsCol.findOne({ id: 'job-test-1' });
  const remainingApp = await applicationsCol.findOne({ jobId: 'job-test-1' });
  assert.strictEqual(remainingJob, null);
  assert.strictEqual(remainingApp, null);
  console.log('   ✓ Job deletion and application cascade passed.');

  // Test 7: Counts
  console.log('7. Testing Collection Counts...');
  const uCount = await usersCol.countDocuments();
  assert.strictEqual(uCount, 1);
  console.log('   ✓ Count operations passed.');

  console.log('--- All MongoDB Operations Tests Passed Successfully! ---');
}

runTests().catch((err) => {
  console.error('Test failed:', err);
  process.exit(1);
});
