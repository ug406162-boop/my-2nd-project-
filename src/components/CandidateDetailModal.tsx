'use client';

import React, { useState } from 'react';
import {
  X,
  MapPin,
  Mail,
  FileText,
} from 'lucide-react';

export interface CandidateDetailModalProps {
  application: any;
  onClose: () => void;
  onUpdateStatus: (applicationId: string, status: string, notes?: string) => void;
  onOpenChatWithPrompt?: (prompt: string) => void;
}

export const CandidateDetailModal: React.FC<CandidateDetailModalProps> = ({
  application,
  onClose,
  onUpdateStatus,
  onOpenChatWithPrompt,
}) => {
  if (!application) return null;

  const candidate = application.candidateProfileSnapshot || {};
  const [currentStatus, setCurrentStatus] = useState<string>(application.status || 'Applied');
  const [notes, setNotes] = useState<string>(application.notes || '');

  const handleSaveStatus = () => {
    onUpdateStatus(application.id, currentStatus, notes);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-[#243247]/50 backdrop-blur-xs overflow-y-auto">
      <div className="bg-[#F6F2E9] rounded-2xl max-w-2xl w-full max-h-[92vh] my-auto flex flex-col border border-[#E8E0D2] shadow-[0_24px_60px_rgba(36,50,71,0.18)] overflow-hidden text-xs text-[#292929]">
        {/* Header */}
        <div className="px-6 py-5 border-b border-[#E8E0D2] flex items-start justify-between gap-3 bg-white shrink-0">
          <div className="flex items-center gap-3.5 min-w-0">
            {application.candidateAvatar ? (
              <img
                src={application.candidateAvatar}
                alt={application.candidateName}
                referrerPolicy="no-referrer"
                className="w-11 h-11 rounded-full object-cover border-2 border-[#E8E0D2] shrink-0"
              />
            ) : (
              <div className="w-11 h-11 rounded-xl bg-[#243247] text-white flex items-center justify-center font-bold text-sm shrink-0 shadow-xs">
                {application.candidateName ? application.candidateName.charAt(0).toUpperCase() : 'C'}
              </div>
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-serif font-bold text-[#243247] truncate">{application.candidateName}</h2>
                <span className="text-[11px] font-mono font-bold text-[#783B46] border border-[#783B46]/20 bg-[#783B46]/10 px-2.5 py-0.5 rounded-full shrink-0">
                  {application.matchPercentage}% Fit
                </span>
              </div>
              <p className="text-xs text-[#5E5B54] font-medium truncate">{application.candidateTitle}</p>
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#5E5B54] mt-1">
                <span className="flex items-center gap-1 truncate max-w-[140px]">
                  <MapPin className="w-3 h-3 text-[#B59A63] shrink-0" />
                  {candidate.location || 'Location Not Specified'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="flex items-center gap-1 font-mono text-[#5E5B54] truncate max-w-[160px]">
                  <Mail className="w-3 h-3 text-[#B59A63] shrink-0" />
                  {application.candidateEmail}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-[#243247] bg-[#F6F2E9] border border-[#E8E0D2] px-2 py-0.5 rounded-md flex items-center gap-1">
                  <FileText className="w-3 h-3 text-[#783B46]" />
                  CV: {application.uploadedFileName || 'Uploaded_CV.pdf'}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="text-[#5E5B54] hover:text-[#243247] p-1.5 rounded-lg hover:bg-[#F6F2E9] transition-colors cursor-pointer shrink-0"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4 text-xs bg-[#F6F2E9]">
          {/* AI Match Overview */}
          <div className="border border-[#E8E0D2] rounded-xl p-5 bg-white space-y-3 shadow-[0_4px_16px_rgba(36,50,71,0.04)]">
            <div className="flex items-center justify-between">
              <span className="font-bold text-[#243247] text-xs uppercase tracking-wider">
                Recruiter Screening Summary
              </span>
              <span className="text-[#5E5B54] text-[11px]">Requisition: <span className="font-semibold text-[#243247]">{application.jobTitle}</span></span>
            </div>

            <p className="text-[#243247] leading-relaxed bg-[#F6F2E9]/70 p-3 border border-[#E8E0D2] rounded-xl text-xs">
              {application.matchRationale}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <span className="text-[10px] font-bold text-[#B59A63] uppercase tracking-wider block mb-1.5">
                  Matching Core Skills:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {(application.matchingSkills || []).map((s: string) => (
                    <span
                      key={s}
                      className="px-2.5 py-1 border border-[#E8E0D2] bg-[#F6F2E9] text-[#243247] text-[11px] rounded-lg font-semibold"
                    >
                      ✓ {s}
                    </span>
                  ))}
                  {(!application.matchingSkills || application.matchingSkills.length === 0) && (
                    <span className="text-[#5E5B54] text-[11px] italic">No matching skills</span>
                  )}
                </div>
              </div>

              <div>
                <span className="text-[10px] font-bold text-[#5E5B54] uppercase tracking-wider block mb-1.5">
                  Missing Or Unverified Keywords:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {(application.missingSkills || []).length > 0 ? (
                    application.missingSkills.map((s: string) => (
                      <span
                        key={s}
                        className="px-2.5 py-1 border border-[#E8E0D2] bg-white text-[#5E5B54] text-[11px] rounded-lg"
                      >
                        ! {s}
                      </span>
                    ))
                  ) : (
                    <span className="text-emerald-700 text-[11px] font-medium">Zero gaps detected</span>
                  )}
                </div>
              </div>
            </div>

            {/* Evidence Breakdown */}
            <div className="space-y-2 pt-2 border-t border-[#E8E0D2]">
              {application.experienceMatch && (
                <div className="bg-[#F6F2E9]/60 p-2.5 rounded-xl border border-[#E8E0D2]">
                  <span className="font-semibold text-[#243247] block text-[11px]">Experience Match:</span>
                  <p className="text-[#5E5B54] text-[11px] mt-0.5">{application.experienceMatch}</p>
                </div>
              )}
              {application.educationMatch && (
                <div className="bg-[#F6F2E9]/60 p-2.5 rounded-xl border border-[#E8E0D2]">
                  <span className="font-semibold text-[#243247] block text-[11px]">Education Match:</span>
                  <p className="text-[#5E5B54] text-[11px] mt-0.5">{application.educationMatch}</p>
                </div>
              )}
              {application.projectRelevance && (
                <div className="bg-[#F6F2E9]/60 p-2.5 rounded-xl border border-[#E8E0D2]">
                  <span className="font-semibold text-[#243247] block text-[11px]">Project Relevance:</span>
                  <p className="text-[#5E5B54] text-[11px] mt-0.5">{application.projectRelevance}</p>
                </div>
              )}
            </div>
          </div>

          {/* Bio */}
          {candidate.bio && (
            <div className="space-y-1.5">
              <h3 className="font-bold text-[#243247] text-xs uppercase tracking-wider">Executive Summary</h3>
              <p className="text-[#5E5B54] leading-relaxed border border-[#E8E0D2] rounded-xl p-3 bg-white shadow-xs">
                {candidate.bio}
              </p>
            </div>
          )}

          {/* Experience History */}
          <div className="space-y-2.5">
            <h3 className="font-bold text-[#243247] text-xs uppercase tracking-wider">Employment History</h3>
            <div className="space-y-3">
              {(candidate.experience || []).map((exp: any) => (
                <div key={exp.id || exp.role} className="border-l-2 border-[#783B46] pl-3.5 space-y-0.5">
                  <div className="font-semibold text-[#243247] text-xs">{exp.role}</div>
                  <div className="text-[#5E5B54] text-[11px]">
                    {exp.company} <span className="text-[#D4CAB8]">·</span> {exp.duration}
                  </div>
                  <p className="text-[#5E5B54] leading-relaxed pt-0.5">{exp.description}</p>
                </div>
              ))}
              {(!candidate.experience || candidate.experience.length === 0) && (
                <p className="text-[#5E5B54] italic text-xs">No commercial work history listed (student / entry-level profile).</p>
              )}
            </div>
          </div>

          {/* Education & Projects */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="border border-[#E8E0D2] rounded-xl p-3.5 bg-white space-y-1.5 shadow-xs">
              <h3 className="font-bold text-[#243247] text-xs uppercase tracking-wider">Education</h3>
              {(candidate.education || []).map((edu: any) => (
                <div key={edu.id || edu.degree} className="text-[11px] text-[#5E5B54]">
                  <span className="font-medium text-[#243247]">{edu.degree}</span> · {edu.institution} ({edu.year})
                </div>
              ))}
              {(!candidate.education || candidate.education.length === 0) && (
                <p className="text-[#5E5B54] italic text-xs">No education records provided.</p>
              )}
            </div>

            <div className="border border-[#E8E0D2] rounded-xl p-3.5 bg-white space-y-1.5 shadow-xs">
              <h3 className="font-bold text-[#243247] text-xs uppercase tracking-wider">Projects</h3>
              {(candidate.projects || []).map((proj: any) => (
                <div key={proj.id || proj.title} className="text-[11px] text-[#5E5B54]">
                  <span className="font-medium text-[#243247]">{proj.title}</span>
                  {proj.link && (
                    <a href={proj.link} target="_blank" rel="noreferrer" className="text-[#783B46] ml-1 hover:underline font-medium">
                      [Link]
                    </a>
                  )}
                </div>
              ))}
              {(!candidate.projects || candidate.projects.length === 0) && (
                <p className="text-[#5E5B54] italic text-xs">No individual projects listed.</p>
              )}
            </div>
          </div>

          {/* Recruiter Notes */}
          <div className="border-t border-[#E8E0D2] pt-3.5 space-y-2">
            <h3 className="font-bold text-[#243247] text-xs uppercase tracking-wider">Internal Evaluation Notes</h3>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Record candidate evaluation notes or next interview rounds..."
              className="w-full p-3 text-xs bg-white border border-[#E8E0D2] rounded-xl focus:border-[#783B46] focus:outline-hidden text-[#243247] transition-all"
            />
          </div>
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-4 bg-white border-t border-[#E8E0D2] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 shrink-0">
          {onOpenChatWithPrompt ? (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenChatWithPrompt(
                  `Generate 3 targeted technical interview questions for candidate ${application.candidateName} for the ${application.jobTitle} position.`
                );
              }}
              className="text-xs text-[#783B46] hover:text-[#5E2B35] font-semibold text-left cursor-pointer transition-colors"
            >
              Generate Interview Rubric with Career Assistant →
            </button>
          ) : <div />}

          <div className="flex items-center gap-2.5 w-full sm:w-auto">
            <select
              value={currentStatus}
              onChange={(e) => setCurrentStatus(e.target.value)}
              className="flex-1 sm:flex-none px-3 py-2 text-xs font-medium rounded-xl bg-white border border-[#E8E0D2] text-[#243247] cursor-pointer focus:border-[#783B46] focus:outline-hidden"
            >
              <option value="Applied">Applied</option>
              <option value="Under Review">Under Review</option>
              <option value="Accepted">Accept & Advance</option>
              <option value="Rejected">Reject</option>
            </select>

            <button
              type="button"
              onClick={handleSaveStatus}
              className="flex-1 sm:flex-none px-5 py-2 bg-[#783B46] hover:bg-[#5E2B35] text-white font-semibold text-xs rounded-xl transition-all cursor-pointer text-center shadow-xs"
            >
              Update Decision
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CandidateDetailModal;
