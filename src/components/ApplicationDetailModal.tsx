'use client';

import React from 'react';
import {
  X,
  CheckCircle2,
  AlertCircle,
  FileText,
  Briefcase,
} from 'lucide-react';
import { Job } from '../types';

export interface ApplicationDetailModalProps {
  application: any;
  job?: Job | null;
  onClose: () => void;
  onViewJob?: (job: Job) => void;
}

export const ApplicationDetailModal: React.FC<ApplicationDetailModalProps> = ({
  application,
  job,
  onClose,
  onViewJob,
}) => {
  if (!application) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-[#243247]/50 backdrop-blur-xs overflow-y-auto">
      <div className="bg-[#F6F2E9] rounded-2xl max-w-2xl w-full max-h-[90vh] my-auto flex flex-col border border-[#E8E0D2] shadow-[0_24px_60px_rgba(36,50,71,0.18)] overflow-hidden text-xs text-[#292929]">
        {/* Header */}
        <div className="px-6 py-5 border-b border-[#E8E0D2] flex items-start justify-between gap-3 bg-white shrink-0">
          <div className="space-y-1.5 min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full font-mono text-[10px] uppercase font-bold bg-[#F6F2E9] text-[#783B46] border border-[#E8E0D2]">
                Application Record
              </span>
              <span
                className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border uppercase ${
                  application.status === 'Accepted'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : application.status === 'Under Review'
                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                    : application.status === 'Rejected'
                    ? 'bg-rose-50 text-rose-800 border-rose-200'
                    : 'bg-[#F6F2E9] text-[#243247] border-[#E8E0D2]'
                }`}
              >
                {application.status}
              </span>
            </div>

            <h2 className="text-base font-serif font-bold text-[#243247] truncate">{application.jobTitle}</h2>
            <div className="flex flex-wrap items-center gap-2 text-[#5E5B54] text-[11px]">
              <span className="font-semibold text-[#243247]">{application.company}</span>
              <span>·</span>
              <span>Applied {application.appliedAt}</span>
              {application.uploadedFileName && (
                <>
                  <span>·</span>
                  <span className="flex items-center gap-1 font-mono text-[#5E5B54]">
                    <FileText className="w-3 h-3 text-[#783B46]" />
                    {application.uploadedFileName}
                  </span>
                </>
              )}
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

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
          {/* Match Score Banner */}
          <div className="p-5 bg-white border border-[#E8E0D2] rounded-xl space-y-3 shadow-[0_4px_16px_rgba(36,50,71,0.04)]">
            <div className="flex items-center justify-between">
              <span className="font-bold uppercase tracking-wider text-[#243247] text-[11px]">
                Calculated Requisition Compatibility
              </span>
              <span className="text-base font-bold font-mono text-[#783B46]">
                {application.matchPercentage}% Fit
              </span>
            </div>

            <div className="w-full h-2.5 bg-[#F6F2E9] border border-[#E8E0D2] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#783B46]"
                style={{ width: `${application.matchPercentage}%` }}
              />
            </div>

            <p className="text-[#243247] leading-relaxed bg-[#F6F2E9]/70 p-3 border border-[#E8E0D2] rounded-xl text-xs">
              {application.matchRationale}
            </p>
          </div>

          {/* Skills Breakdown */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="border border-[#E8E0D2] rounded-xl p-4 bg-white space-y-2 shadow-xs">
              <span className="font-bold text-[#243247] text-[11px] flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                Matching Core Skills ({(application.matchingSkills || []).length})
              </span>
              <div className="flex flex-wrap gap-1.5">
                {(application.matchingSkills || []).map((s: string) => (
                  <span
                    key={s}
                    className="px-2.5 py-0.5 rounded-lg bg-[#F6F2E9] text-[#243247] border border-[#E8E0D2] text-[11px] font-semibold"
                  >
                    ✓ {s}
                  </span>
                ))}
                {(!application.matchingSkills || application.matchingSkills.length === 0) && (
                  <span className="text-[#5E5B54] italic text-[11px]">None listed</span>
                )}
              </div>
            </div>

            <div className="border border-[#E8E0D2] rounded-xl p-4 bg-white space-y-2 shadow-xs">
              <span className="font-bold text-[#5E5B54] text-[11px] flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
                Missing Core Skills ({(application.missingSkills || []).length})
              </span>
              <div className="flex flex-wrap gap-1.5">
                {(application.missingSkills || []).map((s: string) => (
                  <span
                    key={s}
                    className="px-2.5 py-0.5 rounded-lg bg-[#F6F2E9] text-[#5E5B54] border border-[#E8E0D2] text-[11px]"
                  >
                    ! {s}
                  </span>
                ))}
                {(!application.missingSkills || application.missingSkills.length === 0) && (
                  <span className="text-emerald-700 text-[11px] font-medium">All matched!</span>
                )}
              </div>
            </div>
          </div>

          {/* Evidence Details */}
          <div className="space-y-2 border-t border-[#E8E0D2] pt-3.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#B59A63]">
              Evaluation Evidence
            </div>

            {application.experienceMatch && (
              <div className="bg-white p-3 rounded-xl border border-[#E8E0D2] shadow-xs">
                <span className="font-semibold text-[#243247] block text-[11px]">Experience Evidence:</span>
                <p className="text-[#5E5B54] text-[11px] mt-0.5">{application.experienceMatch}</p>
              </div>
            )}

            {application.educationMatch && (
              <div className="bg-white p-3 rounded-xl border border-[#E8E0D2] shadow-xs">
                <span className="font-semibold text-[#243247] block text-[11px]">Education Evidence:</span>
                <p className="text-[#5E5B54] text-[11px] mt-0.5">{application.educationMatch}</p>
              </div>
            )}

            {application.projectRelevance && (
              <div className="bg-white p-3 rounded-xl border border-[#E8E0D2] shadow-xs">
                <span className="font-semibold text-[#243247] block text-[11px]">Project Evidence:</span>
                <p className="text-[#5E5B54] text-[11px] mt-0.5">{application.projectRelevance}</p>
              </div>
            )}

            {application.whyYouMatch && (
              <div className="bg-white p-3 rounded-xl border border-[#E8E0D2] shadow-xs">
                <span className="font-semibold text-[#783B46] block text-[11px]">Why You Match:</span>
                <p className="text-[#243247] text-[11px] mt-0.5">{application.whyYouMatch}</p>
              </div>
            )}

            {application.areasToImprove && (
              <div className="bg-white p-3 rounded-xl border border-[#E8E0D2] shadow-xs">
                <span className="font-semibold text-amber-800 block text-[11px]">Areas to Improve:</span>
                <p className="text-[#243247] text-[11px] mt-0.5">{application.areasToImprove}</p>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-white border-t border-[#E8E0D2] flex items-center justify-between shrink-0">
          {job && onViewJob ? (
            <button
              type="button"
              onClick={() => {
                onClose();
                onViewJob(job);
              }}
              className="text-xs text-[#783B46] hover:text-[#5E2B35] font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Briefcase className="w-3.5 h-3.5 text-[#783B46]" />
              <span>View Full Requisition Details →</span>
            </button>
          ) : (
            <span className="text-[11px] text-[#5E5B54]">Application ID: {application.id}</span>
          )}

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-[#243247] hover:bg-[#192434] text-white rounded-xl font-semibold text-xs cursor-pointer transition-colors shadow-xs"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

export default ApplicationDetailModal;
