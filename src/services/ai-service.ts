/**
 * J. - Intelligence Architecture & Database Client Service (TypeScript)
 */

import {
  CandidateProfile,
  EmployerProfile,
  Job,
  JobApplication,
  MatchResult,
  CVAnalysisResult,
  User,
  ApplicationStatus,
} from '../types';

export interface CVParseResponse {
  success: boolean;
  isCV?: boolean;
  profile?: CandidateProfile | null;
  analysis?: any;
  error?: string;
}

export async function validateAndParseCV(
  cvInput: any,
  fileName?: string
): Promise<CVParseResponse> {
  try {
    let payload: any = {};
    if (typeof cvInput === 'object' && cvInput !== null) {
      payload = {
        cvText: cvInput.cvText || '',
        fileName: cvInput.fileName || fileName || 'CV.pdf',
        fileBase64: cvInput.fileBase64 || '',
        fileType: cvInput.fileType || '',
        fileSize: cvInput.fileSize || 0,
      };
    } else {
      payload = {
        cvText: cvInput || '',
        fileName: fileName || 'CV.pdf',
      };
    }

    const res = await fetch('/api/ai/verify-and-extract-cv', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.isCV === false || data.success === false) {
      return {
        success: false,
        isCV: false,
        profile: null,
        error:
          data.error ||
          'This document does not appear to be a CV/resume. Please upload a valid CV containing your education, skills, projects, experience, or professional background.',
      };
    }

    return {
      success: true,
      isCV: true,
      profile: data.profile,
      analysis: data.analysis,
    };
  } catch (error: any) {
    console.error('Failed to validate/parse CV:', error);
    return {
      success: false,
      isCV: false,
      error: error?.message || 'Error communicating with CV validation service',
    };
  }
}

export const parseCVText = validateAndParseCV;

export async function analyzeCV(
  profile: CandidateProfile,
  targetRole?: string
): Promise<{ success: boolean; analysis: any; error?: string }> {
  try {
    const res = await fetch('/api/ai/analyze-cv', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ profile, targetRole }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || `HTTP error ${res.status}`);
    }

    return await res.json();
  } catch (error: any) {
    console.error('Failed to analyze CV:', error);
    return {
      success: false,
      analysis: {
        atsScore: 40,
        summary: 'Candidate profile evaluation.',
        strengths:
          profile?.skills && profile.skills.length > 0
            ? [`Skills: ${profile.skills.slice(0, 4).join(', ')}`]
            : [],
        weaknesses: ['Add quantifiable impact metrics to role descriptions'],
        missingKeywords: ['System Architecture', 'CI/CD Pipelines'],
        improvementTips: ['Ensure all technical competencies are clearly categorized.'],
        analyzedAt: new Date().toISOString(),
      },
      error: error?.message,
    };
  }
}

export async function calculateJobMatch(
  candidateProfile: CandidateProfile,
  job: Job
): Promise<{ success: boolean; match: MatchResult; error?: string }> {
  try {
    const res = await fetch('/api/ai/match', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ candidateProfile, job }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || `HTTP error ${res.status}`);
    }

    return await res.json();
  } catch (error: any) {
    console.error('Failed to match job via API, computing local deterministic score:', error);
    const candSkills = (candidateProfile?.skills || []).map((s) => s.toLowerCase());
    const matched = (job.requiredSkills || []).filter((r) =>
      candSkills.some((c) => c.includes(r.toLowerCase()) || r.toLowerCase().includes(c))
    );
    const missing = (job.requiredSkills || []).filter((r) => !matched.includes(r));
    const reqRatio = (job.requiredSkills || []).length > 0 ? matched.length / job.requiredSkills.length : 1;
    const reqScore = Math.round(reqRatio * 50);
    const expScore = (candidateProfile?.experience || []).length > 0 ? 15 : 0;
    const eduScore = (candidateProfile?.education || []).length > 0 ? 10 : 2;
    const projScore = (candidateProfile?.projects || []).length > 0 ? 10 : 0;

    return {
      success: true,
      match: {
        jobId: job.id,
        matchPercentage: Math.max(0, Math.min(100, reqScore + expScore + eduScore + projScore)),
        matchingSkills: matched,
        missingSkills: missing,
        experienceMatch: (candidateProfile?.experience || []).length
          ? `Candidate has ${candidateProfile.experience?.length} documented role(s).`
          : 'No commercial experience listed.',
        educationMatch: (candidateProfile?.education || []).length
          ? `Candidate holds education credentials.`
          : 'No formal degree listed.',
        projectRelevance: (candidateProfile?.projects || []).length
          ? `Candidate completed ${candidateProfile.projects?.length} project(s).`
          : 'No projects listed.',
        matchRationale: `Candidate possesses ${matched.length} of ${(job.requiredSkills || []).length} required skills.`,
      },
    };
  }
}

export async function sendChatMessage(params: {
  message: string;
  history?: any[];
  userRole?: string;
  candidateProfile?: CandidateProfile | null;
}): Promise<{ success: boolean; reply: string; error?: string }> {
  try {
    const res = await fetch('/api/ai/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || `HTTP error ${res.status}`);
    }

    return await res.json();
  } catch (error: any) {
    console.error('Failed to communicate with Career Assistant:', error);
    return {
      success: false,
      reply: 'Career Assistant is currently offline or unreachable. Please try again in a moment.',
      error: error?.message,
    };
  }
}

export async function enhanceJobDescription(
  title: string,
  keySkills: string[],
  currentDesc?: string
): Promise<string> {
  try {
    const res = await fetch('/api/ai/generate-job-description', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, keySkills }),
    });
    const data = await res.json();
    return data.description || currentDesc || '';
  } catch (e) {
    return currentDesc || `Position for ${title} requiring ${(keySkills || []).join(', ')}.`;
  }
}

export async function generateCoverLetter(
  candidateProfile: CandidateProfile,
  job: Job
): Promise<string> {
  try {
    const res = await fetch('/api/ai/cover-letter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ candidateProfile, job }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data.coverLetter) return data.coverLetter;
    }
  } catch (err) {
    console.warn('Backend cover letter generation failed, using local template:', err);
  }

  const skillsList = (candidateProfile?.skills || []).slice(0, 5).join(', ');
  const recentExp = candidateProfile?.experience?.[0];
  const edu = candidateProfile?.education?.[0];

  return `Dear Hiring Team at ${job.company},

I am writing to express my enthusiastic interest in the ${job.title} role. With a proven background in ${skillsList || 'software development'} and demonstrated results in technical execution, I am confident in my ability to make an immediate, positive contribution to your engineering initiatives.

${recentExp ? `Most recently, as a ${recentExp.role} at ${recentExp.company}, I was responsible for delivering high-impact solutions and collaborating closely with cross-functional partners.` : 'Throughout my career, I have focused on building performant, reliable applications adhering to rigorous software engineering best practices.'}

${edu ? `My academic foundation with a ${edu.degree} from ${edu.institution} has provided me with deep technical rigor and strong problem-solving capabilities.` : ''}

I am particularly excited about ${job.company}'s work and look forward to the possibility of discussing how my skills and background align with your requirements.

Sincerely,
${candidateProfile?.name || 'Applicant'}
${candidateProfile?.email ? `Email: ${candidateProfile.email}` : ''}
${candidateProfile?.phone ? `Phone: ${candidateProfile.phone}` : ''}`;
}

// -------------------------------------------------------------
// Database API Helpers
// -------------------------------------------------------------
export async function fetchJobsAPI(employerId?: string): Promise<Job[]> {
  try {
    const url = employerId ? `/api/jobs?employerId=${encodeURIComponent(employerId)}` : '/api/jobs';
    const res = await fetch(url);
    const data = await res.json();
    return data.jobs || [];
  } catch (err) {
    console.error('Failed to fetch jobs from API:', err);
    return [];
  }
}

export interface PaginatedJobsQuery {
  page?: number;
  limit?: number;
  status?: string;
  search?: string;
  department?: string;
  workplaceType?: string;
  experienceLevel?: string;
  sort?: 'latest' | 'salary' | 'match';
  skills?: string[];
  employerId?: string;
  signal?: AbortSignal;
}

export interface PaginatedJobsResponse {
  jobs: Job[];
  currentPage: number;
  totalPages: number;
  totalJobs: number;
  limit: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
  facets: {
    departments: string[];
    workplaceTypes: string[];
  };
}

export async function fetchPaginatedJobsAPI({
  page = 1,
  limit = 6,
  status = 'active',
  search = '',
  department = 'All',
  workplaceType = 'All',
  experienceLevel = 'All',
  sort = 'latest',
  skills = [],
  employerId,
  signal,
}: PaginatedJobsQuery = {}): Promise<PaginatedJobsResponse> {
  const params = new URLSearchParams();
  params.set('page', String(page));
  params.set('limit', String(limit));
  if (status) params.set('status', status);
  if (employerId) params.set('employerId', employerId);
  if (search && search.trim()) params.set('search', search.trim());
  if (department && department !== 'All') params.set('department', department);
  if (workplaceType && workplaceType !== 'All') params.set('workplaceType', workplaceType);
  if (experienceLevel && experienceLevel !== 'All') params.set('experienceLevel', experienceLevel);
  if (sort) params.set('sort', sort);
  if (Array.isArray(skills) && skills.length > 0) {
    params.set('skills', skills.join(','));
  }

  const res = await fetch(`/api/jobs?${params.toString()}`, { signal });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.success === false) {
    throw new Error(data.error || `Failed to load jobs (HTTP ${res.status})`);
  }

  return {
    jobs: data.jobs || [],
    currentPage: data.currentPage ?? page,
    totalPages: data.totalPages ?? 0,
    totalJobs: data.totalJobs ?? 0,
    limit: data.limit ?? limit,
    hasNextPage: Boolean(data.hasNextPage),
    hasPreviousPage: Boolean(data.hasPreviousPage),
    facets: data.facets || { departments: [], workplaceTypes: [] },
  };
}

export async function fetchJobByIdAPI(jobId: string): Promise<Job | null> {
  try {
    const res = await fetch(`/api/jobs/${encodeURIComponent(jobId)}`);
    const data = await res.json();
    if (data.success && data.job) {
      return data.job;
    }
    return null;
  } catch (err) {
    console.error('Failed to fetch job by ID:', err);
    return null;
  }
}

export async function analyzeCVForJobAPI(
  jobId: string,
  candidateProfile: CandidateProfile
): Promise<any> {
  try {
    const res = await fetch(`/api/jobs/${encodeURIComponent(jobId)}/analyze-cv`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ candidateProfile }),
    });
    return await res.json();
  } catch (err: any) {
    console.error('Failed to analyze CV for job:', err);
    return { success: false, error: err?.message };
  }
}

export async function analyzeJobDescriptionAPI(
  description: string,
  title?: string,
  department?: string
): Promise<any> {
  try {
    const res = await fetch('/api/ai/analyze-job-description', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ description, title, department }),
    });
    return await res.json();
  } catch (err: any) {
    console.error('Failed to analyze job description via API:', err);
    return { success: false, error: err?.message };
  }
}

export async function createJobAPI(jobData: Partial<Job>): Promise<any> {
  try {
    const res = await fetch('/api/jobs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(jobData),
    });
    return await res.json();
  } catch (err: any) {
    return { success: false, error: err?.message };
  }
}

export async function updateJobAPI(jobId: string, jobData: Partial<Job>): Promise<any> {
  try {
    const res = await fetch(`/api/jobs/${encodeURIComponent(jobId)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(jobData),
    });
    return await res.json();
  } catch (err: any) {
    return { success: false, error: err?.message };
  }
}

export async function deleteJobAPI(jobId: string): Promise<any> {
  try {
    const res = await fetch(`/api/jobs/${encodeURIComponent(jobId)}`, {
      method: 'DELETE',
    });
    return await res.json();
  } catch (err: any) {
    return { success: false, error: err?.message };
  }
}

export async function updateJobStatusAPI(jobId: string, status: Job['status']): Promise<any> {
  try {
    const res = await fetch(`/api/jobs/${encodeURIComponent(jobId)}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    return await res.json();
  } catch (err: any) {
    return { success: false, error: err?.message };
  }
}

export async function fetchApplicationsAPI(filter?: {
  candidateId?: string;
  employerId?: string;
  jobId?: string;
}): Promise<JobApplication[]> {
  try {
    const params = new URLSearchParams();
    if (filter?.candidateId) params.append('candidateId', filter.candidateId);
    if (filter?.employerId) params.append('employerId', filter.employerId);
    if (filter?.jobId) params.append('jobId', filter.jobId);

    const res = await fetch(`/api/applications?${params.toString()}`);
    const data = await res.json();
    return data.applications || [];
  } catch (err) {
    console.error('Failed to fetch applications from API:', err);
    return [];
  }
}

export async function submitApplicationAPI(
  jobId: string,
  candidateId: string,
  candidateProfile: CandidateProfile,
  uploadedFileName?: string,
  cvAnalysis?: any
): Promise<any> {
  try {
    const res = await fetch('/api/applications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jobId, candidateId, candidateProfile, uploadedFileName, cvAnalysis }),
    });
    return await res.json();
  } catch (err: any) {
    return { success: false, error: err?.message };
  }
}

export async function updateApplicationStatusAPI(
  applicationId: string,
  status: ApplicationStatus,
  notes?: string
): Promise<any> {
  try {
    const res = await fetch(`/api/applications/${encodeURIComponent(applicationId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status, notes }),
    });
    return await res.json();
  } catch (err: any) {
    return { success: false, error: err?.message };
  }
}

export async function registerUserAPI(payload: any): Promise<any> {
  try {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { success: false, error: data.error || 'Registration failed.' };
    }
    return data;
  } catch (err: any) {
    return { success: false, error: err?.message };
  }
}

export async function loginUserAPI(payload: any): Promise<any> {
  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        success: false,
        error: data.message || data.error || 'Invalid email or password',
        message: data.message || data.error || 'Invalid email or password',
      };
    }
    return {
      success: true,
      user: data.user,
      candidateProfile: data.candidateProfile,
      employerProfile: data.employerProfile,
    };
  } catch (err: any) {
    return { success: false, error: err?.message, message: err?.message };
  }
}

export async function fetchCandidateProfileAPI(candidateId: string): Promise<CandidateProfile | null> {
  try {
    const res = await fetch(`/api/candidates/profile/${encodeURIComponent(candidateId)}`);
    if (!res.ok) return null;
    const data = await res.json();
    return data.success ? data.profile : null;
  } catch (err) {
    console.error('Failed to fetch candidate profile from server:', err);
    return null;
  }
}

export async function updateCandidateProfileAPI(candidateId: string, profile: Partial<CandidateProfile>): Promise<void> {
  try {
    await fetch(`/api/candidates/profile/${encodeURIComponent(candidateId)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(profile),
    });
  } catch (err) {
    console.error('Failed to sync candidate profile to server:', err);
  }
}

export async function fetchEmployerProfileAPI(employerId: string): Promise<EmployerProfile | null> {
  try {
    const res = await fetch(`/api/employers/profile/${encodeURIComponent(employerId)}`);
    if (!res.ok) return null;
    const data = await res.json();
    return data.success ? data.profile : null;
  } catch (err) {
    console.error('Failed to fetch employer profile from server:', err);
    return null;
  }
}

export async function updateEmployerProfileAPI(employerId: string, profile: Partial<EmployerProfile>): Promise<void> {
  try {
    await fetch(`/api/employers/profile/${encodeURIComponent(employerId)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(profile),
    });
  } catch (err) {
    console.error('Failed to sync employer profile to server:', err);
  }
}
