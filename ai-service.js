/**
 * CareerMatch AI - Client API & AI Service (JavaScript / ES6 Module)
 * 
 * Provides clean functions for:
 * 1. Validating whether an uploaded document is a genuine CV/resume or an assignment/paper.
 * 2. Parsing valid CV text into structured candidate profile data (without inventing fake info).
 * 3. Calculating deterministic 50/20/10/10/10 match scores and evidence.
 * 4. Real-time Database API calls for Jobs, Applications, Auth, and Profiles.
 * 5. Interactive CareerBot using real database data.
 */

/**
 * 1. Validate whether text is a genuine CV and parse structured profile
 * Rejects assignments, papers, reports, notes, or random PDFs with strict error message.
 * @param {string} cvText - The text extracted from document
 * @param {string} [fileName] - Original uploaded filename
 * @returns {Promise<{success: boolean, isCV: boolean, profile?: object, analysis?: object, error?: string}>}
 */
export async function validateAndParseCV(cvText, fileName = 'CV.pdf') {
  try {
    const response = await fetch('/api/ai/validate-and-parse-cv', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cvText, fileName }),
    });
    const data = await response.json();
    return data;
  } catch (error) {
    console.error('Failed to validate/parse CV:', error);
    return {
      success: false,
      isCV: false,
      error: error.message || 'Error communicating with CV validation service.',
    };
  }
}

export const parseCV = validateAndParseCV;

/**
 * 2. Calculate deterministic match percentage and skill compatibility
 * Uses 50% Req Skills, 10% Pref Skills, 20% Experience, 10% Education, 10% Projects
 * @param {object} candidateProfile - Structured candidate profile
 * @param {object} job - Target job requisition
 * @returns {Promise<{success: boolean, match: object, error?: string}>}
 */
export async function calculateJobMatch(candidateProfile, job) {
  try {
    const response = await fetch('/api/ai/match', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ candidateProfile, job }),
    });
    return await response.json();
  } catch (error) {
    console.error('Failed to calculate match:', error);
    return { success: false, error: error.message };
  }
}

/**
 * 3. Interactive AI Agent / Chat Assistant ("CareerBot")
 * Communicates with real data context without inventing candidates, jobs, or percentages.
 * @param {object} options
 * @param {string} options.message - User prompt
 * @param {string} options.role - 'candidate' | 'employer'
 * @param {Array} [options.history] - Chat conversation history
 * @param {object} [options.candidateProfile] - Active candidate profile
 * @param {object} [options.employerProfile] - Active employer profile
 * @param {object} [options.activeJob] - Active focused job
 * @returns {Promise<{success: boolean, reply: string, suggestedPrompts?: string[]}>}
 */
export async function chatWithAgent({
  message,
  role = 'candidate',
  history = [],
  candidateProfile = null,
  employerProfile = null,
  activeJob = null,
}) {
  try {
    const response = await fetch('/api/ai/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message,
        role,
        history,
        candidateProfile,
        employerProfile,
        activeJob,
      }),
    });
    return await response.json();
  } catch (error) {
    console.error('Failed to chat with agent:', error);
    return { success: false, reply: 'Agent is temporarily unavailable.', error: error.message };
  }
}

/**
 * 4. Analyze candidate CV for strengths, weaknesses, and ATS optimization
 * @param {object} profile - Candidate profile
 * @param {string} [targetRole] - Target position or domain
 * @returns {Promise<{success: boolean, analysis: object, error?: string}>}
 */
export async function analyzeCV(profile, targetRole) {
  try {
    const response = await fetch('/api/ai/analyze-cv', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ profile, targetRole }),
    });
    return await response.json();
  } catch (error) {
    console.error('Failed to analyze CV:', error);
    return { success: false, error: error.message };
  }
}

// -------------------------------------------------------------
// Database API Helpers (Jobs, Applications, Auth)
// -------------------------------------------------------------
export async function fetchJobs(employerId = null) {
  try {
    const url = employerId ? `/api/jobs?employerId=${encodeURIComponent(employerId)}` : '/api/jobs';
    const res = await fetch(url);
    const data = await res.json();
    return data.jobs || [];
  } catch (err) {
    console.error('Failed to fetch jobs:', err);
    return [];
  }
}

export async function createJob(jobData) {
  const res = await fetch('/api/jobs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(jobData),
  });
  return await res.json();
}

export async function updateJobStatus(jobId, status) {
  const res = await fetch(`/api/jobs/${encodeURIComponent(jobId)}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status }),
  });
  return await res.json();
}

export async function fetchApplications(query = {}) {
  try {
    const params = new URLSearchParams(query);
    const res = await fetch(`/api/applications?${params.toString()}`);
    const data = await res.json();
    return data.applications || [];
  } catch (err) {
    console.error('Failed to fetch applications:', err);
    return [];
  }
}

export async function submitApplication(jobId, candidateId, candidateProfile) {
  const res = await fetch('/api/applications', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jobId, candidateId, candidateProfile }),
  });
  return await res.json();
}

export async function updateApplicationStatus(id, status, notes = '') {
  const res = await fetch(`/api/applications/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status, notes }),
  });
  return await res.json();
}

export async function registerUser(payload) {
  const res = await fetch('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return await res.json();
}

export async function loginUser(payload) {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return await res.json();
}

export async function updateCandidateProfile(candidateId, profile) {
  const res = await fetch(`/api/candidates/profile/${encodeURIComponent(candidateId)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(profile),
  });
  return await res.json();
}

export async function updateEmployerProfile(employerId, profile) {
  const res = await fetch(`/api/employers/profile/${encodeURIComponent(employerId)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(profile),
  });
  return await res.json();
}
