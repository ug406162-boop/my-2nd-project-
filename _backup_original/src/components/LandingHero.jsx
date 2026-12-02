import React, { useState } from 'react';
import {
  Search,
  MapPin,
  Briefcase,
  ArrowRight,
  UserCheck,
  Compass,
  Building2,
  User,
  CheckCircle2,
  Clock,
  Sparkles,
  FileText,
  Users,
  Eye,
  UploadCloud,
  BarChart3,
  CheckCheck,
  ListChecks,
  Award
} from 'lucide-react';
import officeProfessionalImg from '../assets/images/office_professional_1791568274678.jpg';
import { ViewDetailsButton } from './ViewDetailsButton';

export const LandingHero = ({
  jobs = [],
  currentUser,
  onSelectJob,
  onOpenSignIn,
  onOpenRegister,
  onNavigateToCandidate,
  onNavigateToEmployer,
  candidateSkills = [],
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [imgError, setImgError] = useState(false);
  const [activeHowItWorksRole, setActiveHowItWorksRole] = useState('candidate');

  // Filter jobs by title, company, location, or skills
  const filteredJobs = jobs.filter((job) => {
    const term = searchTerm.toLowerCase();
    const matchesSearch =
      !term ||
      job.title.toLowerCase().includes(term) ||
      job.company.toLowerCase().includes(term) ||
      (job.location || '').toLowerCase().includes(term) ||
      (job.requiredSkills || []).some((s) => s.toLowerCase().includes(term));
    return matchesSearch;
  });

  // Calculate calibrated fit score if candidate is logged in and has skills
  const getJobMatch = (job) => {
    if (!currentUser || currentUser.role !== 'candidate' || candidateSkills.length === 0) {
      return null;
    }
    const matched = (job.requiredSkills || []).filter((r) =>
      candidateSkills.some(
        (c) => c.toLowerCase().includes(r.toLowerCase()) || r.toLowerCase().includes(c.toLowerCase())
      )
    );
    const score = Math.round((matched.length / ((job.requiredSkills || []).length || 1)) * 100);
    return Math.max(15, Math.min(97, score));
  };

  const handleScrollToJobs = () => {
    const el = document.getElementById('featured-jobs');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleCandidateClick = () => {
    setActiveHowItWorksRole('candidate');
    const el = document.getElementById('how-it-works');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleEmployerClick = () => {
    setActiveHowItWorksRole('employer');
    const el = document.getElementById('how-it-works');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div className="space-y-16 sm:space-y-24 pb-20 bg-[#F6F2E9] text-[#292929]">
      {/* ======================================================== */}
      {/* 1. HERO SECTION                                         */}
      {/* ======================================================== */}
      <section className="relative pt-6 sm:pt-10 md:pt-12 lg:pt-16 pb-6 sm:pb-10">
        <div className="max-w-[1250px] mx-auto px-4 sm:px-6 lg:px-8">
          {/* Side-by-side on desktop (md and above) */}
          <div className="grid grid-cols-1 md:grid-cols-[0.85fr_1.15fr] lg:grid-cols-[0.82fr_1.18fr] gap-8 md:gap-10 lg:gap-12 items-center">
            {/* LEFT SIDE — approximately 42% width: Heading, Eyebrow, Supporting Text & Role Buttons */}
            <div className="space-y-5 sm:space-y-6 text-center md:text-left order-1">
              {/* Small gold eyebrow text */}
              <div className="inline-block">
                <span className="text-[11px] sm:text-xs font-semibold tracking-wider text-[#B59A63] uppercase">
                  YOUR CAREER. YOUR PRIORITY.
                </span>
              </div>

              {/* Large, elegant serif heading on two lines */}
              <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-[54px] xl:text-[60px] font-serif font-bold tracking-tight leading-[1.08]">
                <span className="block text-[#243247]">Find Your Next</span>
                <span className="block text-[#783B46]">Opportunity</span>
              </h1>

              {/* Supporting text */}
              <p className="text-xs sm:text-sm md:text-base text-[#5E5B54] leading-relaxed max-w-lg mx-auto md:mx-0 font-normal">
                Connect with top employers, explore great jobs, and build the career you deserve — all in one place.
              </p>

              {/* TWO ROLE BUTTONS (Candidate & Employer) */}
              <div className="pt-2 sm:pt-3 space-y-3">
                <div className="text-[11px] font-semibold tracking-wider text-[#5E5B54] uppercase flex items-center justify-center md:justify-start gap-2">
                  <span>Get Started By Selecting Your Role:</span>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center md:justify-start gap-3 sm:gap-4">
                  {/* Candidate Button: Deep navy (#243247), white text, rounded 14-16px, subtle 3D shadow */}
                  <button
                    type="button"
                    onClick={handleCandidateClick}
                    className="flex-1 sm:flex-initial sm:min-w-[195px] px-6 py-3.5 bg-[#243247] hover:bg-[#192434] text-white font-medium text-xs sm:text-sm rounded-2xl shadow-[0_4px_14px_rgba(36,50,71,0.18)] hover:shadow-[0_8px_22px_rgba(36,50,71,0.26)] hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200 flex items-center justify-center gap-2.5 cursor-pointer border border-[#243247] group"
                    title="For candidates looking for jobs"
                  >
                    <div className="w-6 h-6 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                      <User className="w-3.5 h-3.5 text-white" />
                    </div>
                    <div className="text-left">
                      <span className="block font-semibold leading-tight">I'm a Candidate</span>
                      <span className="block text-[10px] text-white/75 font-normal">Find jobs & track CV</span>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-white/70 group-hover:translate-x-0.5 group-hover:text-white transition-all ml-auto sm:ml-1" />
                  </button>

                  {/* Employer Button: Burgundy (#783B46), white text, rounded 14-16px, subtle 3D shadow */}
                  <button
                    type="button"
                    onClick={handleEmployerClick}
                    className="flex-1 sm:flex-initial sm:min-w-[195px] px-6 py-3.5 bg-[#783B46] hover:bg-[#5e2b35] text-white font-medium text-xs sm:text-sm rounded-2xl shadow-[0_4px_14px_rgba(120,59,70,0.22)] hover:shadow-[0_8px_22px_rgba(120,59,70,0.30)] hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200 flex items-center justify-center gap-2.5 cursor-pointer border border-[#783B46] group"
                    title="For employers looking to post jobs and review applicants"
                  >
                    <div className="w-6 h-6 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                      <Building2 className="w-3.5 h-3.5 text-white" />
                    </div>
                    <div className="text-left">
                      <span className="block font-semibold leading-tight">I'm an Employer</span>
                      <span className="block text-[10px] text-white/75 font-normal">Post roles & recruit</span>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-white/70 group-hover:translate-x-0.5 group-hover:text-white transition-all ml-auto sm:ml-1" />
                  </button>
                </div>

                {/* Secondary Option: Explore Jobs */}
                <div className="pt-1 flex items-center justify-center md:justify-start">
                  <button
                    type="button"
                    onClick={handleScrollToJobs}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#243247] hover:text-[#783B46] transition-colors py-1 cursor-pointer group"
                  >
                    <span>Or browse open vacancies directly</span>
                    <span className="text-[#B59A63] group-hover:translate-y-0.5 transition-transform">↓</span>
                  </button>
                </div>
              </div>
            </div>

            {/* RIGHT SIDE — approximately 58% width: Office Photograph with Layered 3D Shadow & Offset Beige Rectangle */}
            <div className="flex justify-center md:justify-end w-full order-2">
              <div className="relative w-full max-w-md md:max-w-none">
                {/* Subtle offset beige rectangular shape behind the image to create a refined layered 3D effect */}
                <div
                  className="absolute -bottom-3 -right-3 sm:-bottom-4 sm:-right-4 w-full h-full rounded-[20px] bg-[#E8E0D2] border border-[#D4CAB8]/80 pointer-events-none"
                  aria-hidden="true"
                />

                {/* Main Image Container: 4:3 aspect ratio, 20px rounded corners, realistic soft shadow */}
                <div className="relative z-10 w-full aspect-[4/3] rounded-[20px] overflow-hidden border border-[#E8E0D2]/80 bg-white shadow-xl shadow-[#243247]/12">
                  {!imgError ? (
                    <img
                      src={officeProfessionalImg}
                      alt="Professional working at a desk in a modern office"
                      className="w-full h-full object-cover object-center rounded-[20px] transition-transform duration-500 hover:scale-[1.01]"
                      onError={() => setImgError(true)}
                    />
                  ) : (
                    /* Refined Fallback Surface if image fails */
                    <div className="w-full h-full bg-[#E8E0D2]/40 rounded-[20px] flex flex-col items-center justify-center p-8 text-center space-y-3">
                      <Building2 className="w-12 h-12 text-[#243247]/60" />
                      <span className="font-serif font-bold text-lg text-[#243247]">J. Recruitment Architecture</span>
                      <p className="text-xs text-[#5E5B54] max-w-xs">A refined meeting point for exceptional professionals and employers.</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ======================================================== */}
      {/* 2. HOW IT WORKS SECTION — PREMIUM 3D CARDS              */}
      {/* ======================================================== */}
      <section id="how-it-works" className="max-w-[1250px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto space-y-2 mb-8 sm:mb-10">
          {/* Centered small gold eyebrow */}
          <div className="inline-block">
            <span className="text-[11px] sm:text-xs font-semibold tracking-wider text-[#B59A63] uppercase">
              HOW IT WORKS
            </span>
          </div>

          {/* Heading */}
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-serif font-bold text-[#243247] tracking-tight">
            Simple Steps to Recruit & Get Hired
          </h2>
          <p className="text-xs sm:text-sm text-[#5E5B54] leading-relaxed">
            An intuitive end-to-end workflow designed for candidates seeking career opportunities and employers hiring talent.
          </p>

          {/* Role selector buttons: Candidate and Employer */}
          <div className="pt-4 flex items-center justify-center gap-3 sm:gap-4">
            {/* Candidate Selector Button */}
            <button
              type="button"
              onClick={() => setActiveHowItWorksRole('candidate')}
              className={`px-5 sm:px-6 py-2.5 sm:py-3 rounded-2xl text-xs sm:text-sm font-semibold flex items-center gap-2 cursor-pointer transition-all duration-200 border ${
                activeHowItWorksRole === 'candidate'
                  ? 'bg-[#243247] text-white border-[#243247] shadow-[0_8px_20px_rgba(36,50,71,0.24)] -translate-y-0.5'
                  : 'bg-white text-[#243247] border-[#E8E0D2] hover:bg-[#F6F2E9] hover:border-[#B59A63] shadow-[0_4px_12px_rgba(36,50,71,0.06)]'
              }`}
              aria-pressed={activeHowItWorksRole === 'candidate'}
            >
              <User className={`w-4 h-4 ${activeHowItWorksRole === 'candidate' ? 'text-white' : 'text-[#243247]'}`} />
              <span>Candidate Workflow (6 Steps)</span>
            </button>

            {/* Employer Selector Button */}
            <button
              type="button"
              onClick={() => setActiveHowItWorksRole('employer')}
              className={`px-5 sm:px-6 py-2.5 sm:py-3 rounded-2xl text-xs sm:text-sm font-semibold flex items-center gap-2 cursor-pointer transition-all duration-200 border ${
                activeHowItWorksRole === 'employer'
                  ? 'bg-[#783B46] text-white border-[#783B46] shadow-[0_8px_20px_rgba(120,59,70,0.26)] -translate-y-0.5'
                  : 'bg-white text-[#783B46] border-[#E8E0D2] hover:bg-[#F6F2E9] hover:border-[#B59A63] shadow-[0_4px_12px_rgba(36,50,71,0.06)]'
              }`}
              aria-pressed={activeHowItWorksRole === 'employer'}
            >
              <Building2 className={`w-4 h-4 ${activeHowItWorksRole === 'employer' ? 'text-white' : 'text-[#783B46]'}`} />
              <span>Employer Workflow (7 Steps)</span>
            </button>
          </div>
        </div>

        {/* CANDIDATE STEPS (6 Functional Steps) */}
        {activeHowItWorksRole === 'candidate' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch">
            {/* Step 1: Create or complete candidate profile */}
            <div className="relative group h-full">
              <div className="absolute -bottom-2 -right-2 w-full h-full rounded-[22px] bg-[#E8E0D2] border border-[#D4CAB8]/80 pointer-events-none transition-transform duration-200 group-hover:translate-x-0.5 group-hover:translate-y-0.5" />
              <div className="relative z-10 h-full flex flex-col justify-between bg-white rounded-[22px] border border-[#E8E0D2] border-b-4 border-b-[#783B46] p-6 shadow-[0_8px_20px_rgba(36,50,71,0.08)] hover:-translate-y-1 transition-all duration-200">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="w-8 h-8 rounded-full bg-[#783B46] text-white font-serif font-bold text-xs flex items-center justify-center">01</span>
                    <div className="w-10 h-10 rounded-xl bg-[#F6F2E9] border border-[#E8E0D2] flex items-center justify-center">
                      <UserCheck className="w-5 h-5 text-[#243247]" />
                    </div>
                  </div>
                  <h3 className="text-base font-serif font-bold text-[#243247]">1. Create or Complete Profile</h3>
                  <p className="text-xs text-[#5E5B54] leading-relaxed">
                    Set up your candidate identity, title, bio, contact details, and career objectives to get started.
                  </p>
                </div>
                <div className="pt-4 border-t border-[#E8E0D2] mt-4">
                  <button
                    type="button"
                    onClick={() => {
                      if (!currentUser) onOpenRegister ? onOpenRegister('candidate') : onOpenSignIn('candidate');
                      else onNavigateToCandidate ? onNavigateToCandidate('profile') : null;
                    }}
                    className="w-full py-2 px-3 rounded-xl bg-[#243247] hover:bg-[#192434] text-white font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                  >
                    <span>{currentUser?.role === 'candidate' ? 'Edit Profile' : 'Create Profile'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Step 2: Upload CV in PDF or DOCX format */}
            <div className="relative group h-full">
              <div className="absolute -bottom-2 -right-2 w-full h-full rounded-[22px] bg-[#E8E0D2] border border-[#D4CAB8]/80 pointer-events-none transition-transform duration-200 group-hover:translate-x-0.5 group-hover:translate-y-0.5" />
              <div className="relative z-10 h-full flex flex-col justify-between bg-white rounded-[22px] border border-[#E8E0D2] border-b-4 border-b-[#783B46] p-6 shadow-[0_8px_20px_rgba(36,50,71,0.08)] hover:-translate-y-1 transition-all duration-200">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="w-8 h-8 rounded-full bg-[#783B46] text-white font-serif font-bold text-xs flex items-center justify-center">02</span>
                    <div className="w-10 h-10 rounded-xl bg-[#F6F2E9] border border-[#E8E0D2] flex items-center justify-center">
                      <UploadCloud className="w-5 h-5 text-[#243247]" />
                    </div>
                  </div>
                  <h3 className="text-base font-serif font-bold text-[#243247]">2. Upload CV (PDF / DOCX)</h3>
                  <p className="text-xs text-[#5E5B54] leading-relaxed">
                    Upload your resume document in PDF, DOCX, or TXT format with instant client validation and encoding support.
                  </p>
                </div>
                <div className="pt-4 border-t border-[#E8E0D2] mt-4">
                  <button
                    type="button"
                    onClick={() => {
                      if (!currentUser) onOpenSignIn ? onOpenSignIn('candidate') : null;
                      else onNavigateToCandidate ? onNavigateToCandidate('my-cv') : null;
                    }}
                    className="w-full py-2 px-3 rounded-xl bg-[#243247] hover:bg-[#192434] text-white font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                  >
                    <span>Upload Resume</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Step 3: Analyze CV & Extract Skills, Education, Experience */}
            <div className="relative group h-full">
              <div className="absolute -bottom-2 -right-2 w-full h-full rounded-[22px] bg-[#E8E0D2] border border-[#D4CAB8]/80 pointer-events-none transition-transform duration-200 group-hover:translate-x-0.5 group-hover:translate-y-0.5" />
              <div className="relative z-10 h-full flex flex-col justify-between bg-white rounded-[22px] border border-[#E8E0D2] border-b-4 border-b-[#783B46] p-6 shadow-[0_8px_20px_rgba(36,50,71,0.08)] hover:-translate-y-1 transition-all duration-200">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="w-8 h-8 rounded-full bg-[#783B46] text-white font-serif font-bold text-xs flex items-center justify-center">03</span>
                    <div className="w-10 h-10 rounded-xl bg-[#F6F2E9] border border-[#E8E0D2] flex items-center justify-center">
                      <Sparkles className="w-5 h-5 text-[#243247]" />
                    </div>
                  </div>
                  <h3 className="text-base font-serif font-bold text-[#243247]">3. Analyze & Extract Qualifications</h3>
                  <p className="text-xs text-[#5E5B54] leading-relaxed">
                    AI and deterministic parsing extract your technical skills, degrees, academic projects, and experience history.
                  </p>
                </div>
                <div className="pt-4 border-t border-[#E8E0D2] mt-4">
                  <button
                    type="button"
                    onClick={() => {
                      if (!currentUser) onOpenSignIn ? onOpenSignIn('candidate') : null;
                      else onNavigateToCandidate ? onNavigateToCandidate('my-cv') : null;
                    }}
                    className="w-full py-2 px-3 rounded-xl bg-[#243247] hover:bg-[#192434] text-white font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                  >
                    <span>Inspect CV Analysis</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Step 4: Browse recommended jobs with match percentages */}
            <div className="relative group h-full">
              <div className="absolute -bottom-2 -right-2 w-full h-full rounded-[22px] bg-[#E8E0D2] border border-[#D4CAB8]/80 pointer-events-none transition-transform duration-200 group-hover:translate-x-0.5 group-hover:translate-y-0.5" />
              <div className="relative z-10 h-full flex flex-col justify-between bg-white rounded-[22px] border border-[#E8E0D2] border-b-4 border-b-[#783B46] p-6 shadow-[0_8px_20px_rgba(36,50,71,0.08)] hover:-translate-y-1 transition-all duration-200">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="w-8 h-8 rounded-full bg-[#783B46] text-white font-serif font-bold text-xs flex items-center justify-center">04</span>
                    <div className="w-10 h-10 rounded-xl bg-[#F6F2E9] border border-[#E8E0D2] flex items-center justify-center">
                      <Compass className="w-5 h-5 text-[#243247]" />
                    </div>
                  </div>
                  <h3 className="text-base font-serif font-bold text-[#243247]">4. Browse Matched Jobs</h3>
                  <p className="text-xs text-[#5E5B54] leading-relaxed">
                    Explore curated positions benchmarked with calibrated compatibility percentages against role requirements.
                  </p>
                </div>
                <div className="pt-4 border-t border-[#E8E0D2] mt-4">
                  <button
                    type="button"
                    onClick={() => {
                      if (currentUser && currentUser.role === 'candidate') {
                        onNavigateToCandidate ? onNavigateToCandidate('jobs') : handleScrollToJobs();
                      } else {
                        handleScrollToJobs();
                      }
                    }}
                    className="w-full py-2 px-3 rounded-xl bg-[#243247] hover:bg-[#192434] text-white font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                  >
                    <span>Browse Openings</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Step 5: View job details and submit an application */}
            <div className="relative group h-full">
              <div className="absolute -bottom-2 -right-2 w-full h-full rounded-[22px] bg-[#E8E0D2] border border-[#D4CAB8]/80 pointer-events-none transition-transform duration-200 group-hover:translate-x-0.5 group-hover:translate-y-0.5" />
              <div className="relative z-10 h-full flex flex-col justify-between bg-white rounded-[22px] border border-[#E8E0D2] border-b-4 border-b-[#783B46] p-6 shadow-[0_8px_20px_rgba(36,50,71,0.08)] hover:-translate-y-1 transition-all duration-200">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="w-8 h-8 rounded-full bg-[#783B46] text-white font-serif font-bold text-xs flex items-center justify-center">05</span>
                    <div className="w-10 h-10 rounded-xl bg-[#F6F2E9] border border-[#E8E0D2] flex items-center justify-center">
                      <FileText className="w-5 h-5 text-[#243247]" />
                    </div>
                  </div>
                  <h3 className="text-base font-serif font-bold text-[#243247]">5. Apply with Validated CV</h3>
                  <p className="text-xs text-[#5E5B54] leading-relaxed">
                    Inspect role specifications, verify requirement alignment, and submit your verified application directly to employers.
                  </p>
                </div>
                <div className="pt-4 border-t border-[#E8E0D2] mt-4">
                  <button
                    type="button"
                    onClick={() => {
                      if (jobs.length > 0) {
                        onSelectJob ? onSelectJob(jobs[0]) : handleScrollToJobs();
                      } else {
                        handleScrollToJobs();
                      }
                    }}
                    className="w-full py-2 px-3 rounded-xl bg-[#243247] hover:bg-[#192434] text-white font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                  >
                    <span>View Role & Apply</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Step 6: Track application statuses */}
            <div className="relative group h-full">
              <div className="absolute -bottom-2 -right-2 w-full h-full rounded-[22px] bg-[#E8E0D2] border border-[#D4CAB8]/80 pointer-events-none transition-transform duration-200 group-hover:translate-x-0.5 group-hover:translate-y-0.5" />
              <div className="relative z-10 h-full flex flex-col justify-between bg-white rounded-[22px] border border-[#E8E0D2] border-b-4 border-b-[#783B46] p-6 shadow-[0_8px_20px_rgba(36,50,71,0.08)] hover:-translate-y-1 transition-all duration-200">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="w-8 h-8 rounded-full bg-[#783B46] text-white font-serif font-bold text-xs flex items-center justify-center">06</span>
                    <div className="w-10 h-10 rounded-xl bg-[#F6F2E9] border border-[#E8E0D2] flex items-center justify-center">
                      <ListChecks className="w-5 h-5 text-[#243247]" />
                    </div>
                  </div>
                  <h3 className="text-base font-serif font-bold text-[#243247]">6. Track Application Statuses</h3>
                  <p className="text-xs text-[#5E5B54] leading-relaxed">
                    Monitor employer feedback, review status progression from Applied to Shortlisted, and manage your pipeline.
                  </p>
                </div>
                <div className="pt-4 border-t border-[#E8E0D2] mt-4">
                  <button
                    type="button"
                    onClick={() => {
                      if (!currentUser) onOpenSignIn ? onOpenSignIn('candidate') : null;
                      else onNavigateToCandidate ? onNavigateToCandidate('applications') : null;
                    }}
                    className="w-full py-2 px-3 rounded-xl bg-[#243247] hover:bg-[#192434] text-white font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                  >
                    <span>View Applications</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* EMPLOYER STEPS (7 Functional Steps) */}
        {activeHowItWorksRole === 'employer' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch">
            {/* Step 1: Create or complete company profile */}
            <div className="relative group h-full">
              <div className="absolute -bottom-2 -right-2 w-full h-full rounded-[22px] bg-[#E8E0D2] border border-[#D4CAB8]/80 pointer-events-none transition-transform duration-200 group-hover:translate-x-0.5 group-hover:translate-y-0.5" />
              <div className="relative z-10 h-full flex flex-col justify-between bg-white rounded-[22px] border border-[#E8E0D2] border-b-4 border-b-[#783B46] p-6 shadow-[0_8px_20px_rgba(36,50,71,0.08)] hover:-translate-y-1 transition-all duration-200">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="w-8 h-8 rounded-full bg-[#783B46] text-white font-serif font-bold text-xs flex items-center justify-center">01</span>
                    <div className="w-10 h-10 rounded-xl bg-[#F6F2E9] border border-[#E8E0D2] flex items-center justify-center">
                      <Building2 className="w-5 h-5 text-[#783B46]" />
                    </div>
                  </div>
                  <h3 className="text-base font-serif font-bold text-[#243247]">1. Company Profile</h3>
                  <p className="text-xs text-[#5E5B54] leading-relaxed">
                    Set up your organization brand, industry category, headquarters location, website, and company overview.
                  </p>
                </div>
                <div className="pt-4 border-t border-[#E8E0D2] mt-4">
                  <button
                    type="button"
                    onClick={() => {
                      if (!currentUser) onOpenSignIn ? onOpenSignIn('employer') : null;
                      else onNavigateToEmployer ? onNavigateToEmployer('company') : null;
                    }}
                    className="w-full py-2 px-3 rounded-xl bg-[#783B46] hover:bg-[#622e37] text-white font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                  >
                    <span>Manage Company Profile</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Step 2: Post a job with requirements */}
            <div className="relative group h-full">
              <div className="absolute -bottom-2 -right-2 w-full h-full rounded-[22px] bg-[#E8E0D2] border border-[#D4CAB8]/80 pointer-events-none transition-transform duration-200 group-hover:translate-x-0.5 group-hover:translate-y-0.5" />
              <div className="relative z-10 h-full flex flex-col justify-between bg-white rounded-[22px] border border-[#E8E0D2] border-b-4 border-b-[#783B46] p-6 shadow-[0_8px_20px_rgba(36,50,71,0.08)] hover:-translate-y-1 transition-all duration-200">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="w-8 h-8 rounded-full bg-[#783B46] text-white font-serif font-bold text-xs flex items-center justify-center">02</span>
                    <div className="w-10 h-10 rounded-xl bg-[#F6F2E9] border border-[#E8E0D2] flex items-center justify-center">
                      <FileText className="w-5 h-5 text-[#783B46]" />
                    </div>
                  </div>
                  <h3 className="text-base font-serif font-bold text-[#243247]">2. Post a Job Requisition</h3>
                  <p className="text-xs text-[#5E5B54] leading-relaxed">
                    Create vacancies with detailed titles, descriptions, required & preferred skills, experience tier, and salary brackets.
                  </p>
                </div>
                <div className="pt-4 border-t border-[#E8E0D2] mt-4">
                  <button
                    type="button"
                    onClick={() => {
                      if (!currentUser) onOpenSignIn ? onOpenSignIn('employer') : null;
                      else onNavigateToEmployer ? onNavigateToEmployer('post-job') : null;
                    }}
                    className="w-full py-2 px-3 rounded-xl bg-[#783B46] hover:bg-[#622e37] text-white font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                  >
                    <span>Post New Job</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Step 3: View and manage posted jobs */}
            <div className="relative group h-full">
              <div className="absolute -bottom-2 -right-2 w-full h-full rounded-[22px] bg-[#E8E0D2] border border-[#D4CAB8]/80 pointer-events-none transition-transform duration-200 group-hover:translate-x-0.5 group-hover:translate-y-0.5" />
              <div className="relative z-10 h-full flex flex-col justify-between bg-white rounded-[22px] border border-[#E8E0D2] border-b-4 border-b-[#783B46] p-6 shadow-[0_8px_20px_rgba(36,50,71,0.08)] hover:-translate-y-1 transition-all duration-200">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="w-8 h-8 rounded-full bg-[#783B46] text-white font-serif font-bold text-xs flex items-center justify-center">03</span>
                    <div className="w-10 h-10 rounded-xl bg-[#F6F2E9] border border-[#E8E0D2] flex items-center justify-center">
                      <Briefcase className="w-5 h-5 text-[#783B46]" />
                    </div>
                  </div>
                  <h3 className="text-base font-serif font-bold text-[#243247]">3. Manage Posted Jobs</h3>
                  <p className="text-xs text-[#5E5B54] leading-relaxed">
                    View active and closed requisitions, edit role requirements, monitor applicant counters, and toggle listings.
                  </p>
                </div>
                <div className="pt-4 border-t border-[#E8E0D2] mt-4">
                  <button
                    type="button"
                    onClick={() => {
                      if (!currentUser) onOpenSignIn ? onOpenSignIn('employer') : null;
                      else onNavigateToEmployer ? onNavigateToEmployer('my-jobs') : null;
                    }}
                    className="w-full py-2 px-3 rounded-xl bg-[#783B46] hover:bg-[#622e37] text-white font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                  >
                    <span>View Posted Jobs</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Step 4: View applicants and their CV details */}
            <div className="relative group h-full">
              <div className="absolute -bottom-2 -right-2 w-full h-full rounded-[22px] bg-[#E8E0D2] border border-[#D4CAB8]/80 pointer-events-none transition-transform duration-200 group-hover:translate-x-0.5 group-hover:translate-y-0.5" />
              <div className="relative z-10 h-full flex flex-col justify-between bg-white rounded-[22px] border border-[#E8E0D2] border-b-4 border-b-[#783B46] p-6 shadow-[0_8px_20px_rgba(36,50,71,0.08)] hover:-translate-y-1 transition-all duration-200">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="w-8 h-8 rounded-full bg-[#783B46] text-white font-serif font-bold text-xs flex items-center justify-center">04</span>
                    <div className="w-10 h-10 rounded-xl bg-[#F6F2E9] border border-[#E8E0D2] flex items-center justify-center">
                      <Users className="w-5 h-5 text-[#783B46]" />
                    </div>
                  </div>
                  <h3 className="text-base font-serif font-bold text-[#243247]">4. Review Applicants & CVs</h3>
                  <p className="text-xs text-[#5E5B54] leading-relaxed">
                    Inspect applicant rosters, review candidate resumes, and read verified academic and technical credentials.
                  </p>
                </div>
                <div className="pt-4 border-t border-[#E8E0D2] mt-4">
                  <button
                    type="button"
                    onClick={() => {
                      if (!currentUser) onOpenSignIn ? onOpenSignIn('employer') : null;
                      else onNavigateToEmployer ? onNavigateToEmployer('applicants') : null;
                    }}
                    className="w-full py-2 px-3 rounded-xl bg-[#783B46] hover:bg-[#622e37] text-white font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                  >
                    <span>View Applicants</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Step 5: AI-based candidate matching */}
            <div className="relative group h-full">
              <div className="absolute -bottom-2 -right-2 w-full h-full rounded-[22px] bg-[#E8E0D2] border border-[#D4CAB8]/80 pointer-events-none transition-transform duration-200 group-hover:translate-x-0.5 group-hover:translate-y-0.5" />
              <div className="relative z-10 h-full flex flex-col justify-between bg-white rounded-[22px] border border-[#E8E0D2] border-b-4 border-b-[#783B46] p-6 shadow-[0_8px_20px_rgba(36,50,71,0.08)] hover:-translate-y-1 transition-all duration-200">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="w-8 h-8 rounded-full bg-[#783B46] text-white font-serif font-bold text-xs flex items-center justify-center">05</span>
                    <div className="w-10 h-10 rounded-xl bg-[#F6F2E9] border border-[#E8E0D2] flex items-center justify-center">
                      <Sparkles className="w-5 h-5 text-[#783B46]" />
                    </div>
                  </div>
                  <h3 className="text-base font-serif font-bold text-[#243247]">5. AI Candidate Matching</h3>
                  <p className="text-xs text-[#5E5B54] leading-relaxed">
                    Compare candidate CV credentials directly against job criteria with algorithmic rubric scoring.
                  </p>
                </div>
                <div className="pt-4 border-t border-[#E8E0D2] mt-4">
                  <button
                    type="button"
                    onClick={() => {
                      if (!currentUser) onOpenSignIn ? onOpenSignIn('employer') : null;
                      else onNavigateToEmployer ? onNavigateToEmployer('applicants') : null;
                    }}
                    className="w-full py-2 px-3 rounded-xl bg-[#783B46] hover:bg-[#622e37] text-white font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                  >
                    <span>Run Match Analysis</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Step 6: View matching skills, missing skills, match percentages */}
            <div className="relative group h-full">
              <div className="absolute -bottom-2 -right-2 w-full h-full rounded-[22px] bg-[#E8E0D2] border border-[#D4CAB8]/80 pointer-events-none transition-transform duration-200 group-hover:translate-x-0.5 group-hover:translate-y-0.5" />
              <div className="relative z-10 h-full flex flex-col justify-between bg-white rounded-[22px] border border-[#E8E0D2] border-b-4 border-b-[#783B46] p-6 shadow-[0_8px_20px_rgba(36,50,71,0.08)] hover:-translate-y-1 transition-all duration-200">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="w-8 h-8 rounded-full bg-[#783B46] text-white font-serif font-bold text-xs flex items-center justify-center">06</span>
                    <div className="w-10 h-10 rounded-xl bg-[#F6F2E9] border border-[#E8E0D2] flex items-center justify-center">
                      <BarChart3 className="w-5 h-5 text-[#783B46]" />
                    </div>
                  </div>
                  <h3 className="text-base font-serif font-bold text-[#243247]">6. Skills Gap & Fit Breakdown</h3>
                  <p className="text-xs text-[#5E5B54] leading-relaxed">
                    Inspect verified matching skills, missing competencies, education alignment, and overall fit percentages.
                  </p>
                </div>
                <div className="pt-4 border-t border-[#E8E0D2] mt-4">
                  <button
                    type="button"
                    onClick={() => {
                      if (!currentUser) onOpenSignIn ? onOpenSignIn('employer') : null;
                      else onNavigateToEmployer ? onNavigateToEmployer('applicants') : null;
                    }}
                    className="w-full py-2 px-3 rounded-xl bg-[#783B46] hover:bg-[#622e37] text-white font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                  >
                    <span>Inspect Match Breakdown</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Step 7: Update application statuses */}
            <div className="relative group h-full">
              <div className="absolute -bottom-2 -right-2 w-full h-full rounded-[22px] bg-[#E8E0D2] border border-[#D4CAB8]/80 pointer-events-none transition-transform duration-200 group-hover:translate-x-0.5 group-hover:translate-y-0.5" />
              <div className="relative z-10 h-full flex flex-col justify-between bg-white rounded-[22px] border border-[#E8E0D2] border-b-4 border-b-[#783B46] p-6 shadow-[0_8px_20px_rgba(36,50,71,0.08)] hover:-translate-y-1 transition-all duration-200">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="w-8 h-8 rounded-full bg-[#783B46] text-white font-serif font-bold text-xs flex items-center justify-center">07</span>
                    <div className="w-10 h-10 rounded-xl bg-[#F6F2E9] border border-[#E8E0D2] flex items-center justify-center">
                      <CheckCheck className="w-5 h-5 text-[#783B46]" />
                    </div>
                  </div>
                  <h3 className="text-base font-serif font-bold text-[#243247]">7. Update Application Statuses</h3>
                  <p className="text-xs text-[#5E5B54] leading-relaxed">
                    Advance candidates along the hiring pipeline: Reviewing, Shortlisted, Interview Scheduled, Offer Made, or Rejected.
                  </p>
                </div>
                <div className="pt-4 border-t border-[#E8E0D2] mt-4">
                  <button
                    type="button"
                    onClick={() => {
                      if (!currentUser) onOpenSignIn ? onOpenSignIn('employer') : null;
                      else onNavigateToEmployer ? onNavigateToEmployer('applicants') : null;
                    }}
                    className="w-full py-2 px-3 rounded-xl bg-[#783B46] hover:bg-[#622e37] text-white font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                  >
                    <span>Update Hiring Pipeline</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* ======================================================== */}
      {/* 3. FEATURED JOBS SECTION — MATCHING 3D CARDS            */}
      {/* ======================================================== */}
      <section id="featured-jobs" className="max-w-[1250px] mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E8E0D2] pb-5">
          <div className="space-y-1">
            <span className="text-[11px] sm:text-xs font-semibold tracking-wider text-[#B59A63] uppercase block">
              FEATURED JOBS
            </span>
            <h2 className="text-2xl sm:text-3xl font-serif font-bold text-[#243247] tracking-tight">
              Latest Opportunities
            </h2>
          </div>

          <div className="flex items-center gap-3">
            {/* Search filter input */}
            <div className="w-full sm:w-64 relative">
              <Search className="w-3.5 h-3.5 text-[#5E5B54] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Filter by title, company, skill..."
                className="w-full pl-8 pr-3 py-2 text-xs bg-white border border-[#E8E0D2] text-[#292929] rounded-xl focus:outline-hidden focus:border-[#243247] transition-colors shadow-2xs"
              />
            </div>

            {/* View All Jobs button at the right of the heading row */}
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
                const el = document.getElementById('featured-jobs');
                if (el) el.scrollIntoView({ behavior: 'smooth' });
              }}
              className="px-4 py-2 text-xs font-semibold text-[#783B46] hover:text-white bg-white hover:bg-[#783B46] border border-[#E8E0D2] hover:border-[#783B46] rounded-xl transition-all cursor-pointer shrink-0 shadow-2xs"
            >
              View All Jobs
            </button>
          </div>
        </div>

        {/* Real Job Cards Grid: Three-column desktop grid with 3D elevation */}
        {filteredJobs.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredJobs.map((job) => {
              const matchScore = getJobMatch(job);
              return (
                <div
                  key={job.id}
                  className="bg-white border border-[#E8E0D2] rounded-[20px] p-6 shadow-[0_8px_24px_rgba(36,50,71,0.06)] hover:shadow-[0_16px_36px_rgba(36,50,71,0.12)] hover:-translate-y-1 transition-all duration-200 flex flex-col justify-between group"
                >
                  <div className="space-y-4">
                    {/* Header: Rounded navy or burgundy icon tile + Title & Company */}
                    <div className="flex items-start gap-3.5">
                      <div className="w-11 h-11 rounded-xl bg-[#243247] text-white flex items-center justify-center shrink-0 shadow-xs group-hover:bg-[#783B46] transition-colors">
                        <Briefcase className="w-5 h-5 text-white" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="font-serif font-bold text-[#243247] text-base group-hover:text-[#783B46] transition-colors truncate">
                          {job.title}
                        </h3>
                        <p className="text-xs font-medium text-[#5E5B54] mt-0.5 truncate">
                          {job.company}
                        </p>
                      </div>
                    </div>

                    {/* Metadata: Location, Employment type & Match Fit badge */}
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="flex items-center gap-1 text-[#5E5B54]">
                        <MapPin className="w-3.5 h-3.5 text-[#B59A63] shrink-0" />
                        <span className="truncate max-w-[130px]">{job.location}</span>
                      </span>
                      <span aria-hidden="true" className="text-[#D4CAB8]">·</span>
                      <span className="text-[11px] font-medium text-[#243247] bg-[#F6F2E9] px-2.5 py-0.5 rounded-lg border border-[#E8E0D2]">
                        {job.type || 'Full-time'}
                      </span>
                      {matchScore !== null && (
                        <span className="text-[11px] font-mono font-bold text-[#783B46] bg-[#783B46]/10 px-2.5 py-0.5 rounded-lg border border-[#783B46]/20">
                          {matchScore}% Fit
                        </span>
                      )}
                    </div>

                    {/* Description snippet */}
                    <p className="text-xs text-[#5E5B54] line-clamp-2 leading-relaxed font-normal">
                      {job.description}
                    </p>

                    {/* Required Skills */}
                    {(job.requiredSkills || []).length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {job.requiredSkills.slice(0, 3).map((skill) => (
                          <span
                            key={skill}
                            className="text-[11px] px-2.5 py-0.5 rounded-md bg-[#F6F2E9] text-[#243247] border border-[#E8E0D2] font-medium"
                          >
                            {skill}
                          </span>
                        ))}
                        {job.requiredSkills.length > 3 && (
                          <span className="text-[11px] px-1 text-[#5E5B54] self-center">
                            +{job.requiredSkills.length - 3}
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Card Footer: Salary Band & View Details CTA */}
                  <div className="pt-4 mt-4 border-t border-[#E8E0D2] flex items-center justify-between gap-3 text-xs">
                    <span className="font-mono text-xs text-[#243247] font-semibold">
                      {job.salaryRange || 'Competitive'}
                    </span>
                    <ViewDetailsButton
                      onClick={() => onSelectJob(job)}
                      ariaLabel={`View details for ${job.title} at ${job.company}`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* Clean Empty State */
          <div className="text-center py-14 bg-white border border-[#E8E0D2] rounded-2xl px-4 space-y-3 shadow-sm">
            <Briefcase className="w-10 h-10 text-[#B59A63] mx-auto" />
            <h3 className="text-base font-serif font-bold text-[#243247]">No open requisitions found</h3>
            <p className="text-xs text-[#5E5B54] max-w-sm mx-auto leading-relaxed">
              {searchTerm
                ? 'No roles match your current search criteria. Try clearing your search term.'
                : 'There are currently no active openings posted. Please check back soon.'}
            </p>
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="mt-2 text-xs font-semibold text-[#783B46] underline cursor-pointer"
              >
                Clear filter
              </button>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
