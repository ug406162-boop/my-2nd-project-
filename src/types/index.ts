// CareerMatch AI - Comprehensive TypeScript Interfaces & Models

export type UserRole = 'candidate' | 'employer';
export type CandidateGender = 'male' | 'female' | 'other' | 'prefer-not-to-say' | string;

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  gender?: CandidateGender;
  company?: string;
  avatar?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ExperienceItem {
  company: string;
  role: string;
  duration?: string;
  highlights?: string[];
}

export interface EducationItem {
  institution: string;
  degree: string;
  field?: string;
  year?: string | number;
}

export interface ProjectItem {
  title: string;
  description: string;
  technologies?: string[];
  link?: string;
}

export interface CandidateProfile {
  id: string;
  name?: string;
  email?: string;
  phone?: string;
  gender?: CandidateGender;
  title?: string;
  bio?: string;
  location?: string;
  avatar?: string;
  yearsOfExperience?: number | string;
  skills?: string[];
  experience?: ExperienceItem[];
  education?: EducationItem[];
  projects?: ProjectItem[];
  certifications?: string[];
  languages?: string[];
  parsedCvRaw?: string;
  cvFileName?: string;
  uploadedFileName?: string;
  uploadedAt?: string;
  cvUploadedAt?: string;
  cvAnalysis?: any;
  updatedAt?: string;
}

export interface EmployerProfile {
  id: string;
  companyName: string;
  industry?: string;
  website?: string;
  location?: string;
  size?: string;
  tagline?: string;
  description?: string;
  culture?: string;
  benefits?: string[];
  contactEmail?: string;
  phone?: string;
  updatedAt?: string;
}

export type JobStatus = 'active' | 'closed' | 'draft';
export type WorkplaceType = 'On-site' | 'Hybrid' | 'Remote';
export type ExperienceLevel = 'Entry-Level' | 'Junior' | 'Mid-Level' | 'Senior' | 'Lead' | 'Executive';

export interface Job {
  id: string;
  employerId: string;
  title: string;
  company: string;
  department?: string;
  location: string;
  type: string;
  workplaceType: WorkplaceType | string;
  experienceLevel: ExperienceLevel | string;
  salaryRange: string;
  requiredSkills: string[];
  preferredSkills?: string[];
  description: string;
  responsibilities?: string[];
  qualifications?: string[];
  postedAt?: string;
  status: JobStatus;
  applicantCount?: number;
  createdAt: string;
  updatedAt?: string;
}

export type ApplicationStatus = 'submitted' | 'pending' | 'reviewing' | 'interview' | 'shortlisted' | 'offer' | 'rejected' | string;

export interface JobApplication {
  id: string;
  jobId: string;
  candidateId: string;
  candidateName: string;
  candidateEmail: string;
  candidatePhone?: string;
  candidateTitle?: string;
  candidateAvatar?: string;
  candidateProfileSnapshot?: any;
  jobTitle?: string;
  company?: string;
  appliedAt?: string;
  matchScore?: number;
  matchPercentage?: number;
  matchingSkills?: string[];
  missingSkills?: string[];
  matchRationale?: string;
  experienceMatch?: string;
  educationMatch?: string;
  projectRelevance?: string;
  whyYouMatch?: string;
  areasToImprove?: string;
  matchBreakdown?: {
    skillsScore?: number;
    experienceScore?: number;
    educationScore?: number;
    matchingSkills?: string[];
    missingSkills?: string[];
    matchingPreferredSkills?: string[];
  };
  coverLetter?: string;
  cvFileName?: string;
  uploadedFileName?: string;
  notes?: string;
  status: ApplicationStatus;
  timeline?: { status: ApplicationStatus; timestamp: string; note?: string }[];
  createdAt?: string;
  updatedAt?: string;
}

export interface MatchResult {
  jobId: string;
  matchPercentage: number;
  matchingSkills: string[];
  missingSkills: string[];
  matchingPreferredSkills?: string[];
  experienceMatch?: string;
  educationMatch?: string;
  projectRelevance?: string;
  whyYouMatch?: string;
  areasToImprove?: string;
  matchRationale?: string;
}

export interface CVAnalysisResult {
  name?: string;
  email?: string;
  phone?: string;
  gender?: string;
  title?: string;
  summary?: string;
  skills: string[];
  experience: ExperienceItem[];
  education: EducationItem[];
  projects?: ProjectItem[];
  certifications?: string[];
  rawText?: string;
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'bot';
  text: string;
  timestamp: string;
  suggestedPrompts?: string[];
}

export interface HealthResponse {
  status: 'ok' | 'error';
  timestamp: string;
  geminiConfigured: boolean;
  model: string;
  database: 'mongodb-atlas' | 'local-json-fallback';
  databaseName: string;
  mongoConnected: boolean;
  mongoDiagnostic?: string | null;
  totalUsers: number;
  totalJobs: number;
  totalApplications: number;
}
