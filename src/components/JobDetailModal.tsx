'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  Loader2,
  FileText,
} from 'lucide-react';
import { calculateJobMatch, generateCoverLetter } from '../services/ai-service';
import { Job, CandidateProfile, MatchResult } from '../types';

export interface JobDetailModalProps {
  job: Job | null;
  onClose: () => void;
  candidateProfile?: CandidateProfile | null;
  alreadyApplied?: boolean;
  onApply: (job: Job) => void;
  onOpenChatWithPrompt?: (prompt: string) => void;
}

export const JobDetailModal: React.FC<JobDetailModalProps> = ({
  job,
  onClose,
  candidateProfile,
  alreadyApplied,
  onApply,
  onOpenChatWithPrompt,
}) => {
  if (!job) return null;

  const [matchData, setMatchData] = useState<MatchResult | null>(null);
  const [isMatching, setIsMatching] = useState(false);
  const [coverLetter, setCoverLetter] = useState<string | null>(null);
  const [isGeneratingCL, setIsGeneratingCL] = useState(false);
  const [copiedCL, setCopiedCL] = useState(false);

  useEffect(() => {
    let isMounted = true;
    async function loadMatch() {
      if (!job) return;
      setIsMatching(true);
      try {
        const res = await calculateJobMatch(candidateProfile || { id: 'anon', skills: [] }, job);
        if (isMounted && res.success && res.match) {
          setMatchData(res.match);
        }
      } catch (e) {
        console.error(e);
      } finally {
        if (isMounted) setIsMatching(false);
      }
    }
    loadMatch();
    return () => {
      isMounted = false;
    };
  }, [job, candidateProfile]);

  const handleGenerateCoverLetter = async () => {
    if (!job) return;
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#292929]/50 backdrop-blur-2xs overflow-y-auto">
      <div className="bg-[#F6F2E9] rounded-sm max-w-2xl w-full max-h-[90vh] my-auto flex flex-col border border-[#E8E0D2] shadow-lg overflow-hidden text-xs text-[#292929]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#E8E0D2] flex items-start justify-between gap-3 bg-white shrink-0">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-mono text-[#5E5B54] uppercase">
                {job.department}
              </span>
              <span className="text-xs text-[#D4CAB8]">·</span>
              <span className="text-[11px] text-[#5E5B54]">{job.type}</span>
            </div>
            <h2 className="text-base font-bold text-[#292929] mt-0.5 truncate">{job.title}</h2>
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#5E5B54] mt-0.5">
              <span className="font-semibold text-[#292929]">{job.company}</span>
              <span aria-hidden="true" className="text-[#D4CAB8]">·</span>
              <span className="truncate max-w-[150px]">{job.location}</span>
              <span aria-hidden="true" className="text-[#D4CAB8]">·</span>
              <span className="font-mono font-medium text-[#292929]">{job.salaryRange}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="text-[#5E5B54] hover:text-[#292929] p-1 rounded-xs transition-colors cursor-pointer shrink-0"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 text-xs bg-[#F6F2E9]">
          {/* AI Match Overview */}
          <div className="border border-[#E8E0D2] rounded-xs p-4 bg-white space-y-3 shadow-2xs">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="font-semibold text-[#292929] text-xs uppercase tracking-wider">
                  Compatibility Fit Analysis
                </h4>
                <p className="text-[11px] text-[#5E5B54]">
                  Benchmarked against role qualifications
                </p>
              </div>

              {isMatching ? (
                <div className="flex items-center gap-1.5 text-[#5E5B54] font-mono text-xs">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#243247]" />
                  <span>Calculating...</span>
                </div>
              ) : (
                <div className="text-right">
                  <span className="text-lg sm:text-xl font-bold font-mono text-[#243247] tabular-nums">
                    {matchData?.matchPercentage ? `${matchData.matchPercentage}%` : '—'}
                  </span>
                  <span className="text-[10px] text-[#5E5B54] font-medium block">Fit Score</span>
                </div>
              )}
            </div>

            {matchData && (
              <>
                <p className="text-[#292929] leading-relaxed bg-[#F6F2E9] p-2.5 border border-[#E8E0D2] rounded-2xs">
                  {matchData.matchRationale}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <div className="font-semibold text-[#243247] flex items-center gap-1 mb-1 text-[11px]">
                      <CheckCircle2 className="w-3 h-3 text-[#243247]" />
                      Matching Skills ({matchData.matchingSkills.length})
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {matchData.matchingSkills.map((s) => (
                        <span
                          key={s}
                          className="px-1.5 py-0.2 border border-[#E8E0D2] bg-[#E8E0D2] text-[#243247] text-[11px] rounded-2xs font-semibold"
                        >
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="font-semibold text-[#5E5B54] flex items-center gap-1 mb-1 text-[11px]">
                      <AlertCircle className="w-3 h-3 text-[#5E5B54]" />
                      Skill Gaps ({matchData.missingSkills.length})
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {matchData.missingSkills.length > 0 ? (
                        matchData.missingSkills.map((s) => (
                          <span
                            key={s}
                            className="px-1.5 py-0.2 border border-[#E8E0D2] bg-white text-[#5E5B54] text-[11px] rounded-2xs"
                          >
                            {s}
                          </span>
                        ))
                      ) : (
                        <span className="text-[#243247] text-[11px] font-medium">Zero gaps detected</span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Evidence Breakdown */}
                <div className="space-y-2 pt-2 border-t border-[#E8E0D2]">
                  {matchData.experienceMatch && (
                    <div className="bg-[#F6F2E9] p-2 rounded-2xs border border-[#E8E0D2]">
                      <span className="font-semibold text-[#292929] block text-[11px]">Experience Match:</span>
                      <p className="text-[#5E5B54] text-[11px] mt-0.5">{matchData.experienceMatch}</p>
                    </div>
                  )}
                  {matchData.educationMatch && (
                    <div className="bg-[#F6F2E9] p-2 rounded-2xs border border-[#E8E0D2]">
                      <span className="font-semibold text-[#292929] block text-[11px]">Education Match:</span>
                      <p className="text-[#5E5B54] text-[11px] mt-0.5">{matchData.educationMatch}</p>
                    </div>
                  )}
                  {matchData.projectRelevance && (
                    <div className="bg-[#F6F2E9] p-2 rounded-2xs border border-[#E8E0D2]">
                      <span className="font-semibold text-[#292929] block text-[11px]">Project Relevance:</span>
                      <p className="text-[#5E5B54] text-[11px] mt-0.5">{matchData.projectRelevance}</p>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Description */}
          <div className="space-y-1">
            <h3 className="font-semibold text-[#292929] text-xs uppercase tracking-wider">Description</h3>
            <p className="text-[#5E5B54] leading-relaxed whitespace-pre-line bg-white p-3 rounded-xs border border-[#E8E0D2]">
              {job.description}
            </p>
          </div>

          {/* Required Skills */}
          <div className="space-y-1">
            <h3 className="font-semibold text-[#292929] text-xs uppercase tracking-wider">Qualifications</h3>
            <div className="flex flex-wrap gap-1">
              {(job.requiredSkills || []).map((skill) => (
                <span
                  key={skill}
                  className="px-2 py-0.5 rounded-2xs bg-[#E8E0D2] text-[#292929] border border-[#E8E0D2] text-xs font-normal"
                >
                  {skill}
                </span>
              ))}
            </div>
          </div>

          {/* Cover Letter Generator Area */}
          <div className="border-t border-[#E8E0D2] pt-4 space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-[#292929] text-xs uppercase tracking-wider flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-[#243247]" />
                Tailored Cover Letter
              </h3>
              <button
                type="button"
                disabled={isGeneratingCL}
                onClick={handleGenerateCoverLetter}
                className="text-xs text-[#243247] hover:underline font-medium cursor-pointer"
              >
                {isGeneratingCL ? 'Generating...' : 'Generate Cover Letter'}
              </button>
            </div>

            {coverLetter && (
              <div className="border border-[#E8E0D2] rounded-xs p-3 bg-white space-y-2">
                <div className="flex items-center justify-between pb-1.5 border-b border-[#E8E0D2] text-[#5E5B54]">
                  <span className="text-[11px]">Draft Application Letter</span>
                  <button
                    type="button"
                    onClick={handleCopyCL}
                    className="flex items-center gap-1 text-[#292929] hover:text-[#243247] font-medium text-xs cursor-pointer"
                  >
                    {copiedCL ? <Check className="w-3 h-3 text-[#243247]" /> : <Copy className="w-3 h-3 text-[#5E5B54]" />}
                    <span>{copiedCL ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <div className="whitespace-pre-wrap text-[#292929] leading-relaxed font-sans text-xs">
                  {coverLetter}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Modal Footer */}
        <div className="px-5 py-3 bg-white border-t border-[#E8E0D2] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shrink-0">
          {onOpenChatWithPrompt ? (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenChatWithPrompt(`What interview questions should I prepare for ${job.title} at ${job.company}?`);
              }}
              className="text-xs text-[#243247] hover:underline font-medium text-left cursor-pointer"
            >
              Ask Career Assistant for Interview Prep →
            </button>
          ) : <div />}

          <div className="flex items-center justify-end gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 sm:flex-none px-3 py-1.5 text-xs font-medium text-[#5E5B54] hover:text-[#292929] border border-[#E8E0D2] hover:bg-[#E8E0D2] rounded-xs transition-colors text-center cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              disabled={alreadyApplied}
              onClick={() => {
                onApply(job);
                onClose();
              }}
              className={`flex-1 sm:flex-none px-4 py-1.5 text-xs font-medium rounded-xs transition-colors cursor-pointer text-center ${
                alreadyApplied
                  ? 'bg-[#E8E0D2] text-[#243247] border border-[#E8E0D2] cursor-default'
                  : 'bg-[#243247] hover:bg-[#192434] text-white shadow-2xs'
              }`}
            >
              {alreadyApplied ? 'Applied ✓' : 'Submit Application'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default JobDetailModal;
