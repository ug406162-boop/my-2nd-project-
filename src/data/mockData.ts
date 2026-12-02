import { CandidateProfile, EmployerProfile, Job, JobApplication } from '../types';

export const INITIAL_CANDIDATE: CandidateProfile = {
  id: '',
  name: '',
  email: '',
  phone: '',
  location: '',
  gender: '',
  title: '',
  bio: '',
  skills: [],
  experience: [],
  education: [],
  projects: [],
  cvFileName: undefined,
  cvUploadedAt: undefined,
};

export const INITIAL_EMPLOYER: EmployerProfile = {
  id: '',
  companyName: '',
  industry: '',
  website: '',
  location: '',
  size: '',
  description: '',
  contactEmail: '',
  phone: '',
};

export const INITIAL_JOBS: Job[] = [];

export const INITIAL_APPLICATIONS: JobApplication[] = [];
