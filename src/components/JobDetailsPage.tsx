'use client';

import React, { useState } from 'react';
import {
  MapPin,
  Briefcase,
  Building2,
  DollarSign,
  Calendar,
  CheckCircle2,
  Sparkles,
  FileText,
  Copy,
  Check,
  GraduationCap,
  Layers,
  Wrench,
  CheckSquare,
} from 'lucide-react';
import { generateCoverLetter } from '../services/ai-service';
import { BackButton } from './BackButton';
import { Job, CandidateProfile } from '../types';

export interface JobDetailsPageProps {
  job: Job | null;
  candidateProfile?: CandidateProfile | null;
  alreadyApplied?: boolean;
  onNavigateBack: () => void;
  onNavigateToApply: (jobId: string) => void;
  onOpenChatWithPrompt?: (prompt: string) => void;
  onOpenSignIn?: () => void;
}

export const JobDetailsPage: React.FC<JobDetailsPageProps> = ({
  job,
  candidateProfile,
  alreadyApplied,
  onNavigateBack,
  onNavigateToApply,
  onOpenChatWithPrompt,
}) => {
  if (!job) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12 text-center space-y-4 bg-[#F6F2E9]">
        <h2 className="text-base font-bold text-[#292929]">Job Requisition Not Found</h2>
        <p className="text-xs text-[#5E5B54]">The selected job may have been closed or is unavailable.</p>
        <div className="pt-2 flex justify-center">
          <BackButton onClick={onNavigateBack} />
        </div>
      </div>
    );
  }

  const [coverLetter, setCoverLetter] = useState<string | null>(null);
  const [isGeneratingCL, setIsGeneratingCL] = useState(false);
  const [copiedCL, setCopiedCL] = useState(false);

  const handleGenerateCoverLetter = async () => {
    setIsGeneratingCL(true);
    try {
      const text = await generateCoverLetter(candidateProfile || { id: 'anon', skills: [] }, job);
      setCoverLetter(text);
    } catch (e) {
      console.warn('Cover letter error:', e);
    } finally {
      setIsGeneratingCL(false);
    }
  };

  const handleCopyCL = () => {
    if (!coverLetter || typeof navigator === 'undefined') return;
    navigator.clipboard.writeText(coverLetter);
    setCopiedCL(true);
    setTimeout(() => setCopiedCL(false), 2000);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 bg-[#F6F2E9] text-[#292929]">
      {/* Top Navigation: Premium 3D Back button */}
      <div className="flex items-center justify-between pb-3 border-b border-[#E8E0D2]">
        <BackButton onClick={onNavigateBack} />

        <span className="text-[11px] font-mono text-[#5E5B54]">Requisition ID: {job.id}</span>
      </div>

      {/* Main Job Banner */}
      <div className="bg-white border border-[#E8E0D2] rounded-sm p-5 sm:p-6 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-1.5 min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2 py-0.5 text-[11px] font-mono uppercase bg-[#E8E0D2] text-[#292929] rounded-2xs font-semibold">
                {job.department || 'Engineering'}
              </span>
              <span className="px-2 py-0.5 text-[11px] bg-[#E8E0D2] text-[#243247] border border-[#E8E0D2] rounded-2xs font-bold">
                {job.type || 'Full-time'}
              </span>
              <span className="px-2 py-0.5 text-[11px] bg-[#E8E0D2] text-[#5E5B54] rounded-2xs border border-[#E8E0D2]">
                {job.workplaceType || 'Hybrid'}
              </span>
            </div>

            <h1 className="text-xl sm:text-2xl font-bold text-[#292929] tracking-tight">{job.title}</h1>

            <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs text-[#5E5B54] pt-0.5">
              <span className="font-semibold text-[#292929] flex items-center gap-1">
                <Building2 className="w-3.5 h-3.5 text-[#5E5B54]" />
                {job.company}
              </span>
              <span className="text-[#D4CAB8]">·</span>
              <span className="flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-[#5E5B54]" />
                {job.location}
              </span>
              <span className="text-[#D4CAB8]">·</span>
              <span className="font-mono font-medium text-[#292929] flex items-center gap-1">
                <DollarSign className="w-3.5 h-3.5 text-[#5E5B54]" />
                {job.salaryRange || 'Competitive'}
              </span>
              <span className="text-[#D4CAB8]">·</span>
              <span className="text-[#5E5B54] flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-[#5E5B54]" />
                Posted {job.postedAt || 'Recently'}
              </span>
            </div>
          </div>

          {/* Primary CTA: Apply Now button */}
          <div className="shrink-0 self-start sm:self-auto w-full sm:w-auto">
            <button
              type="button"
              disabled={alreadyApplied}
              onClick={() => onNavigateToApply(job.id)}
              className={`w-full sm:w-auto px-6 py-2.5 rounded-xs text-xs font-semibold transition-colors cursor-pointer shadow-xs flex items-center justify-center gap-2 ${
                alreadyApplied
                  ? 'bg-[#E8E0D2] text-[#243247] border border-[#243247] cursor-default'
                  : 'bg-[#243247] hover:bg-[#192434] text-white'
              }`}
            >
              {alreadyApplied ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-[#243247]" />
                  <span>Application Submitted ✓</span>
                </>
              ) : (
                <>
                  <span>Apply Now</span>
                  <span>→</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Role Overview & Details */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Main Content (2 cols) */}
        <div className="md:col-span-2 space-y-6">
          {/* Description */}
          <div className="bg-white border border-[#E8E0D2] rounded-sm p-5 space-y-2.5 shadow-2xs">
            <h2 className="text-xs font-bold text-[#292929] uppercase tracking-wider flex items-center gap-1.5">
              <Briefcase className="w-3.5 h-3.5 text-[#243247]" />
              Role Description
            </h2>
            <div className="text-xs text-[#292929] leading-relaxed whitespace-pre-line">
              {job.description}
            </div>
          </div>

          {/* Core Responsibilities */}
          <div className="bg-white border border-[#E8E0D2] rounded-sm p-5 space-y-2.5 shadow-2xs">
            <h2 className="text-xs font-bold text-[#292929] uppercase tracking-wider flex items-center gap-1.5">
              <CheckSquare className="w-3.5 h-3.5 text-[#243247]" />
              Core Responsibilities & Deliverables
            </h2>
            <ul className="space-y-1.5 text-xs text-[#292929]">
              <li className="flex items-start gap-2">
                <span className="text-[#243247] font-bold">•</span>
                <span>Architect, implement, and maintain scalable solutions aligned with {job.title} best practices.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-[#243247] font-bold">•</span>
                <span>Collaborate cross-functionally across engineering, product design, and architectural governance.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-[#243247] font-bold">•</span>
                <span>Write rigorous automated tests, ensure robust performance, and participate in peer code reviews.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-[#243247] font-bold">•</span>
                <span>Contribute to technical documentation, service reliability, and platform modernization initiatives.</span>
              </li>
            </ul>
          </div>

          {/* Required Core Skills */}
          <div className="bg-white border border-[#E8E0D2] rounded-sm p-5 space-y-3 shadow-2xs">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold text-[#292929] uppercase tracking-wider flex items-center gap-1.5">
                <Wrench className="w-3.5 h-3.5 text-[#243247]" />
                Required Core Skills & Qualifications (50% Weight)
              </h2>
              <span className="text-[11px] text-[#5E5B54] font-mono">
                {(job.requiredSkills || []).length} required
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(job.requiredSkills || []).map((skill) => (
                <span
                  key={skill}
                  className="px-2.5 py-1 text-xs rounded-2xs bg-[#E8E0D2] text-[#243247] border border-[#E8E0D2] font-semibold"
                >
                  {skill}
                </span>
              ))}
            </div>
          </div>

          {/* Preferred Skills */}
          {(job.preferredSkills || []).length > 0 && (
            <div className="bg-white border border-[#E8E0D2] rounded-sm p-5 space-y-3 shadow-2xs">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-bold text-[#292929] uppercase tracking-wider flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-[#243247]" />
                  Preferred Qualifications & Bonus Tools (10% Weight)
                </h2>
                <span className="text-[11px] text-[#5E5B54] font-mono">
                  {(job.preferredSkills || []).length} preferred
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(job.preferredSkills || []).map((skill) => (
                  <span
                    key={skill}
                    className="px-2.5 py-1 text-xs rounded-2xs bg-[#E8E0D2] text-[#292929] border border-[#E8E0D2] font-normal"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Cover Letter Generator Feature */}
          <div className="bg-white border border-[#E8E0D2] rounded-sm p-5 space-y-3 shadow-2xs">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold text-[#292929] uppercase tracking-wider flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-[#243247]" />
                Tailored Cover Letter Assistant
              </h2>
              <button
                type="button"
                disabled={isGeneratingCL}
                onClick={handleGenerateCoverLetter}
                className="text-xs text-[#243247] hover:underline font-semibold cursor-pointer flex items-center gap-1"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#243247]" />
                <span>{isGeneratingCL ? 'Drafting...' : 'Draft Cover Letter'}</span>
              </button>
            </div>

            {coverLetter ? (
              <div className="border border-[#E8E0D2] rounded-xs p-3 bg-[#F6F2E9] space-y-2">
                <div className="flex items-center justify-between pb-1.5 border-b border-[#E8E0D2] text-[#5E5B54] text-[11px]">
                  <span>Application Draft Letter</span>
                  <button
                    type="button"
                    onClick={handleCopyCL}
                    className="flex items-center gap-1 text-[#292929] hover:text-[#243247] font-medium cursor-pointer"
                  >
                    {copiedCL ? <Check className="w-3 h-3 text-[#243247]" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedCL ? 'Copied' : 'Copy Draft'}</span>
                  </button>
                </div>
                <div className="whitespace-pre-wrap text-[#292929] leading-relaxed text-xs font-sans">
                  {coverLetter}
                </div>
              </div>
            ) : (
              <p className="text-xs text-[#5E5B54]">
                Generate a targeted cover letter draft customized to this requisition's tech stack and company profile.
              </p>
            )}
          </div>
        </div>

        {/* Sidebar Summary (1 col) */}
        <div className="space-y-4">
          {/* Quick Facts Card */}
          <div className="bg-white border border-[#E8E0D2] rounded-sm p-4 space-y-3 shadow-2xs">
            <h3 className="text-xs font-bold text-[#292929] uppercase tracking-wider border-b border-[#E8E0D2] pb-2">
              Requisition Specifications
            </h3>

            <div className="space-y-2.5 text-xs">
              <div>
                <span className="text-[#5E5B54] block text-[10px] uppercase font-semibold">Experience Level (20% Weight)</span>
                <span className="font-semibold text-[#292929]">{job.experienceLevel || 'Entry-Level / Fresher to Senior'}</span>
              </div>

              <div>
                <span className="text-[#5E5B54] block text-[10px] uppercase font-semibold">Education Requirement (10% Weight)</span>
                <div className="flex items-center gap-1 text-[#292929] font-medium">
                  <GraduationCap className="w-3.5 h-3.5 text-[#243247]" />
                  <span>BS Computer Science, STEM, or relevant coursework</span>
                </div>
              </div>

              <div>
                <span className="text-[#5E5B54] block text-[10px] uppercase font-semibold">Project Relevance (10% Weight)</span>
                <span className="text-[#292929]">Demonstrated code repositories or software projects in required tech stack</span>
              </div>

              <div>
                <span className="text-[#5E5B54] block text-[10px] uppercase font-semibold">Workplace Model</span>
                <span className="text-[#292929] font-medium">{job.workplaceType || 'Hybrid'} ({job.location})</span>
              </div>

              <div>
                <span className="text-[#5E5B54] block text-[10px] uppercase font-semibold">Employment Status</span>
                <span className="text-[#292929] font-medium">{job.type || 'Full-time'}</span>
              </div>

              <div>
                <span className="text-[#5E5B54] block text-[10px] uppercase font-semibold">Compensation Band</span>
                <span className="font-mono font-bold text-[#292929]">{job.salaryRange}</span>
              </div>
            </div>

            {/* Bottom Apply Button */}
            <div className="pt-3 border-t border-[#E8E0D2]">
              <button
                type="button"
                disabled={alreadyApplied}
                onClick={() => onNavigateToApply(job.id)}
                className={`w-full py-2.5 rounded-xs text-xs font-semibold transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                  alreadyApplied
                    ? 'bg-[#E8E0D2] text-[#243247] border border-[#E8E0D2] cursor-default'
                    : 'bg-[#243247] hover:bg-[#192434] text-white shadow-2xs'
                }`}
              >
                {alreadyApplied ? 'Application Already Submitted ✓' : 'Proceed to Apply →'}
              </button>
            </div>
          </div>

          {/* Career Assistant Helper */}
          <div className="bg-white border border-[#E8E0D2] rounded-sm p-4 space-y-2 text-xs shadow-2xs">
            <h3 className="font-bold text-[#292929] text-xs">Interview Preparation</h3>
            <p className="text-[#5E5B54] text-[11px] leading-relaxed">
              Have questions about {job.title} at {job.company}? Career Assistant can generate custom technical interview practice questions.
            </p>
            {onOpenChatWithPrompt && (
              <button
                type="button"
                onClick={() => onOpenChatWithPrompt(`What technical interview questions should I prepare for ${job.title} at ${job.company}?`)}
                className="text-[#243247] hover:underline font-semibold text-xs inline-flex items-center gap-1 pt-1 cursor-pointer"
              >
                Ask Career Assistant for Prep Tips →
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default JobDetailsPage;
