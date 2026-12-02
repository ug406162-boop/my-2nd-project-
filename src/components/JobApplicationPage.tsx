'use client';

import React, { useState, useEffect } from 'react';
import {
  UploadCloud,
  FileText,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Building2,
  Check,
  ArrowRight,
  User as UserIcon,
} from 'lucide-react';
import { validateAndParseCV, analyzeCVForJobAPI, submitApplicationAPI } from '../services/ai-service';
import { BackButton } from './BackButton';
import { Job, CandidateProfile, User } from '../types';

export interface JobApplicationPageProps {
  job: Job | null;
  candidateProfile?: CandidateProfile | null;
  currentUser?: User | null;
  alreadyApplied?: boolean;
  onApplicationSubmitted?: (app: any) => void;
  onNavigateBack: () => void;
  onNavigateToDashboard?: () => void;
  onOpenSignIn?: (role?: string) => void;
  onUpdateCandidateProfile?: (profile: CandidateProfile) => void;
}

export const JobApplicationPage: React.FC<JobApplicationPageProps> = ({
  job,
  candidateProfile,
  currentUser,
  alreadyApplied,
  onApplicationSubmitted,
  onNavigateBack,
  onNavigateToDashboard,
  onOpenSignIn,
  onUpdateCandidateProfile,
}) => {
  if (!job) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12 text-center space-y-4 bg-[#F6F2E9]">
        <h2 className="text-base font-bold text-[#292929]">Job Requisition Not Found</h2>
        <p className="text-xs text-[#5E5B54]">The selected job may have been closed or is unavailable.</p>
        <div className="pt-2 flex justify-center">
          <BackButton onClick={onNavigateBack} />
        </div>
      </div>
    );
  }

  // Active CV & Validation State
  const [, setCvFile] = useState<File | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(
    candidateProfile?.cvFileName || null
  );
  const [extractedProfile, setExtractedProfile] = useState<CandidateProfile | null>(() => {
    if (!candidateProfile) return null;
    const hasAny =
      (Array.isArray(candidateProfile.skills) && candidateProfile.skills.length > 0) ||
      (Array.isArray(candidateProfile.education) && candidateProfile.education.length > 0) ||
      (Array.isArray(candidateProfile.projects) && candidateProfile.projects.length > 0) ||
      (Array.isArray(candidateProfile.experience) && candidateProfile.experience.length > 0) ||
      !!candidateProfile.cvFileName;
    return hasAny ? candidateProfile : null;
  });
  const [rawCVText, setRawCVText] = useState('');

  // Processing States
  const [isProcessingFile, setIsProcessingFile] = useState(false);
  const [isAnalyzingJob, setIsAnalyzingJob] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Error & Status Messages
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [validationSuccess, setValidationSuccess] = useState<string | null>(null);

  // Job-Specific Match Analysis Result
  const [jobMatchResult, setJobMatchResult] = useState<any | null>(null);

  // Application Submission Success
  const [submittedApp, setSubmittedApp] = useState<any | null>(null);

  // If candidate already has verified credentials/skills on mount, synchronize active CV and calculate initial job match
  useEffect(() => {
    let isMounted = true;
    async function initMatch() {
      if (!job) return;
      const activeProf = extractedProfile || candidateProfile;
      const hasVerifiedCredentials =
        activeProf &&
        ((Array.isArray(activeProf.skills) && activeProf.skills.length > 0) ||
          (Array.isArray(activeProf.education) && activeProf.education.length > 0) ||
          (Array.isArray(activeProf.projects) && activeProf.projects.length > 0) ||
          (Array.isArray(activeProf.experience) && activeProf.experience.length > 0) ||
          !!activeProf.cvFileName);

      if (hasVerifiedCredentials) {
        if (!extractedProfile) {
          setExtractedProfile(activeProf);
        }
        if (activeProf.cvFileName && !uploadedFileName) {
          setUploadedFileName(activeProf.cvFileName);
        }

        setIsAnalyzingJob(true);
        try {
          const res = await analyzeCVForJobAPI(job.id, activeProf);
          if (isMounted && res.success && res.match) {
            setJobMatchResult(res.match);
          }
        } catch (e) {
          console.error('Job match calculation error:', e);
        } finally {
          if (isMounted) setIsAnalyzingJob(false);
        }
      }
    }
    initMatch();
    return () => {
      isMounted = false;
    };
  }, [job?.id]);

  // Run job-specific CV analysis when profileToAnalyze is available
  const runJobSpecificAnalysis = async (profileToAnalyze: CandidateProfile) => {
    if (!profileToAnalyze || !job) return;
    setIsAnalyzingJob(true);
    setUploadError(null);
    try {
      const res = await analyzeCVForJobAPI(job.id, profileToAnalyze);
      if (res.success && res.match) {
        setJobMatchResult(res.match);
      } else {
        throw new Error(res.error || 'Failed to analyze CV against this requisition.');
      }
    } catch (err: any) {
      console.error('Error analyzing CV against job:', err);
      setUploadError(`Job Compatibility Analysis error: ${err?.message}`);
    } finally {
      setIsAnalyzingJob(false);
    }
  };

  // Execute CV parsing pipeline
  const executeCVParsing = async (fileName: string, content: any) => {
    setIsProcessingFile(true);
    setUploadError(null);
    setValidationSuccess(null);
    try {
      const res = await validateAndParseCV(content, fileName);
      if (!res.success || res.isCV === false || !res.profile) {
        setUploadError(
          res.error ||
            'This document does not appear to be a CV/resume. Please upload a valid CV containing your education, skills, projects, experience, or professional background.'
        );
        return;
      }

      const parsed = res.profile;
      const verifiedSkills = Array.from(new Set([...(parsed.skills || [])]));
      const verifiedEducation = parsed.education && parsed.education.length > 0 ? parsed.education : [];
      const verifiedProjects = parsed.projects && parsed.projects.length > 0 ? parsed.projects : [];
      const verifiedExperience = parsed.experience && parsed.experience.length > 0 ? parsed.experience : [];

      const merged: CandidateProfile = {
        ...candidateProfile,
        id: candidateProfile?.id || currentUser?.id || 'anon',
        name: parsed.name || candidateProfile?.name || currentUser?.name || 'Candidate',
        email: parsed.email || candidateProfile?.email || currentUser?.email || '',
        gender: candidateProfile?.gender || currentUser?.gender || '',
        phone: parsed.phone || candidateProfile?.phone || '',
        location: parsed.location || candidateProfile?.location || '',
        title: parsed.title || candidateProfile?.title || 'Technical Candidate',
        bio: parsed.bio || candidateProfile?.bio || '',
        skills: verifiedSkills,
        experience: verifiedExperience,
        education: verifiedEducation,
        projects: verifiedProjects,
        cvFileName: fileName,
        cvUploadedAt: new Date().toISOString(),
      };

      setUploadedFileName(fileName);
      setExtractedProfile(merged);
      if (onUpdateCandidateProfile) {
        onUpdateCandidateProfile(merged);
      }

      // Generate honest, accurate extraction summary
      const parts: string[] = [];
      if (verifiedSkills.length > 0) parts.push(`${verifiedSkills.length} skill(s)`);
      if (verifiedEducation.length > 0) parts.push(`${verifiedEducation.length} academic credential(s)`);
      if (verifiedProjects.length > 0) parts.push(`${verifiedProjects.length} project(s)`);
      if (verifiedExperience.length > 0) parts.push(`${verifiedExperience.length} work experience record(s)`);

      const detailsStr =
        parts.length > 0
          ? `Extracted ${parts.join(', ')}.`
          : 'Candidate credentials and background validated successfully.';

      setValidationSuccess(`CV "${fileName}" successfully validated! ${detailsStr}`);

      // Immediately analyze CV specifically against THIS selected job
      await runJobSpecificAnalysis(merged);
    } catch (err: any) {
      setUploadError(`Error processing document: ${err?.message}`);
    } finally {
      setIsProcessingFile(false);
    }
  };

  // File Upload Handler (PDF, DOCX, TXT)
  const processUploadedFile = (file: File) => {
    if (!file) return;
    const fileName = file.name;
    const fileExtension = fileName.split('.').pop()?.toLowerCase() || '';
    setUploadError(null);
    setValidationSuccess(null);
    setCvFile(file);

    if (!['pdf', 'docx', 'txt'].includes(fileExtension)) {
      setUploadError('Unsupported file format. Please upload a PDF, DOCX, or TXT resume file.');
      return;
    }

    if (fileExtension === 'txt') {
      const reader = new FileReader();
      reader.onload = async (event) => {
        try {
          const textContent = (event.target?.result || '').toString();
          if (!textContent || textContent.trim().length < 30) {
            setUploadError('The uploaded TXT file contains insufficient readable text. Please verify the file contents.');
            return;
          }
          await executeCVParsing(fileName, textContent.trim());
        } catch (err: any) {
          setUploadError(`Error reading TXT file: ${err?.message}`);
        }
      };
      reader.onerror = () => {
        setUploadError('Failed to read TXT file from your device.');
      };
      reader.readAsText(file, 'UTF-8');
    } else {
      // PDF or DOCX binary file
      const reader = new FileReader();
      reader.onload = async (event) => {
        try {
          const dataUrl = (event.target?.result || '').toString();
          const base64Data = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
          await executeCVParsing(fileName, {
            fileBase64: base64Data,
            fileName,
            fileType: file.type || (fileExtension === 'pdf' ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'),
            fileSize: file.size,
          });
        } catch (err: any) {
          setUploadError(`Error processing uploaded document: ${err?.message}`);
        }
      };
      reader.onerror = () => {
        setUploadError('Failed to read document binary data from your device.');
      };
      reader.readAsDataURL(file);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processUploadedFile(file);
      e.target.value = '';
    }
  };

  const handleFileDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const file = e.dataTransfer?.files?.[0];
    if (file) {
      processUploadedFile(file);
    }
  };

  // Submit Application Handler
  const handleSubmitApplication = async () => {
    if (isSubmitting || !job) return;

    if (!currentUser) {
      if (onOpenSignIn) onOpenSignIn('candidate');
      return;
    }

    if (currentUser.role !== 'candidate') {
      setUploadError('Only registered candidates can submit job applications. Please sign in with a Candidate account.');
      return;
    }

    if (job.status !== 'active') {
      setUploadError('This job requisition is no longer accepting applications.');
      return;
    }

    if (alreadyApplied || submittedApp) {
      setUploadError('You have already submitted an application for this position.');
      return;
    }

    const activeProf = extractedProfile || candidateProfile;
    // Verify candidate has genuine CV credentials (skills, education, projects, experience, or uploaded file)
    const hasValidCV =
      activeProf &&
      ((Array.isArray(activeProf.skills) && activeProf.skills.length > 0) ||
        (Array.isArray(activeProf.education) && activeProf.education.length > 0) ||
        (Array.isArray(activeProf.projects) && activeProf.projects.length > 0) ||
        (Array.isArray(activeProf.experience) && activeProf.experience.length > 0) ||
        !!uploadedFileName ||
        !!activeProf.cvFileName);

    if (!hasValidCV) {
      setUploadError('Please upload and validate your CV or paste resume text before submitting this application.');
      return;
    }

    setIsSubmitting(true);
    setUploadError(null);

    try {
      const candidateId = currentUser.id || candidateProfile?.id || 'anon';
      const fileToSubmit = uploadedFileName || activeProf?.cvFileName || 'Candidate_CV.pdf';
      const candidatePayload = {
        ...(activeProf || {}),
        id: candidateId,
        name: activeProf?.name || currentUser.name || 'Candidate',
        email: activeProf?.email || currentUser.email || '',
        cvFileName: fileToSubmit,
        cvAnalysis: jobMatchResult || null,
      };

      const res = await submitApplicationAPI(
        job.id,
        candidateId,
        candidatePayload as CandidateProfile,
        fileToSubmit,
        jobMatchResult || null
      );

      if (res.success && res.application) {
        setSubmittedApp(res.application);
        if (onApplicationSubmitted) {
          onApplicationSubmitted(res.application);
        }
      } else {
        throw new Error(res.error || 'Failed to submit application.');
      }
    } catch (err: any) {
      setUploadError(err?.message || 'Error submitting application.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 bg-[#F6F2E9] text-[#292929]">
      {/* Top Header & Breadcrumb: Premium 3D Back button */}
      <div className="flex items-center justify-between pb-3 border-b border-[#E8E0D2]">
        <BackButton onClick={onNavigateBack} />

        <span className="text-[11px] font-mono text-[#5E5B54]">Requisition ID: {job.id}</span>
      </div>

      {/* Target Job Header Banner */}
      <div className="bg-white border border-[#E8E0D2] text-[#292929] rounded-sm p-5 sm:p-6 shadow-2xs space-y-2">
        <div className="flex flex-wrap items-center gap-2 text-[#5E5B54] text-xs font-medium">
          <span className="uppercase tracking-wider font-semibold text-[11px] text-[#243247] bg-[#E8E0D2] px-1.5 py-0.5 rounded-2xs">
            Formal Application
          </span>
          <span>·</span>
          <span>{job.department}</span>
          <span>·</span>
          <span>{job.type}</span>
          <span>·</span>
          <span>{job.location}</span>
        </div>

        <div className="space-y-1">
          <div className="text-xs uppercase font-semibold text-[#5E5B54] tracking-wider">Apply for:</div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#292929]">{job.title}</h1>
          <div className="text-sm font-medium text-[#5E5B54] flex items-center gap-1.5 pt-0.5">
            <Building2 className="w-4 h-4 text-[#243247]" />
            <span>Company: <strong className="text-[#292929]">{job.company}</strong></span>
          </div>
        </div>

        <div className="pt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-[#5E5B54] font-mono border-t border-[#E8E0D2]">
          <span>Required Core Skills:</span>
          {(job.requiredSkills || []).map((s) => (
            <span key={s} className="px-1.5 py-0.2 bg-[#E8E0D2] text-[#292929] rounded-2xs border border-[#E8E0D2]">
              {s}
            </span>
          ))}
        </div>
      </div>

      {/* Already Applied Warning / Confirmation */}
      {(alreadyApplied || submittedApp) && (
        <div className="bg-white border border-[#243247] rounded-sm p-4 sm:p-5 flex items-start gap-3 shadow-2xs">
          <CheckCircle2 className="w-5 h-5 text-[#243247] shrink-0 mt-0.5" />
          <div className="space-y-1 flex-1">
            <h3 className="text-sm font-bold text-[#292929]">
              Application Successfully Submitted
            </h3>
            <p className="text-xs text-[#5E5B54] leading-relaxed">
              Your application for <span className="font-semibold text-[#292929]">{job.title}</span> at <span className="font-semibold text-[#292929]">{job.company}</span> has been received and stored in the database under status <span className="font-mono font-bold uppercase text-[#243247]">APPLIED</span>.
            </p>
            {jobMatchResult && (
              <p className="text-xs font-semibold text-[#292929] pt-0.5">
                Calculated Requisition Fit: <span className="font-mono text-sm text-[#243247]">{jobMatchResult.matchPercentage}%</span>
              </p>
            )}
            <div className="pt-2 flex flex-wrap gap-2">
              {onNavigateToDashboard && (
                <button
                  type="button"
                  onClick={onNavigateToDashboard}
                  className="px-3.5 py-1.5 bg-[#243247] hover:bg-[#192434] text-white text-xs font-semibold rounded-xs cursor-pointer transition-colors shadow-2xs"
                >
                  View in Candidate Applications →
                </button>
              )}
              <button
                type="button"
                onClick={onNavigateBack}
                className="px-3 py-1.5 bg-white text-[#292929] hover:bg-[#E8E0D2] border border-[#E8E0D2] text-xs font-medium rounded-xs cursor-pointer"
              >
                Browse Other Positions
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Not Signed In Warning */}
      {!currentUser && (
        <div className="bg-white border border-amber-300 rounded-sm p-4 flex items-center justify-between gap-3 text-xs shadow-2xs">
          <div className="flex items-center gap-2 text-amber-900">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>You need to be signed in as a Candidate to submit your application.</span>
          </div>
          <button
            type="button"
            onClick={() => onOpenSignIn && onOpenSignIn('candidate')}
            className="px-3.5 py-1.5 bg-[#243247] hover:bg-[#192434] text-white rounded-xs font-semibold cursor-pointer shrink-0 transition-colors shadow-2xs"
          >
            Sign In / Register
          </button>
        </div>
      )}

      {/* Step 1: CV Upload & Extraction */}
      <div className="bg-white border border-[#E8E0D2] rounded-sm p-5 sm:p-6 space-y-4 shadow-2xs">
        <div className="flex items-center justify-between border-b border-[#E8E0D2] pb-3">
          <div className="space-y-0.5">
            <h2 className="text-sm font-bold text-[#292929] flex items-center gap-2">
              <span className="w-5 h-5 rounded-xs bg-[#243247] text-white text-[11px] font-mono flex items-center justify-center font-bold">1</span>
              <span>Upload CV for {job.title}</span>
            </h2>
            <p className="text-xs text-[#5E5B54]">
              Provide your resume to extract skills, education, and credentials specifically for this position.
            </p>
          </div>

          {uploadedFileName && (
            <span className="text-[11px] font-mono font-medium text-[#243247] bg-[#E8E0D2] px-2.5 py-1 rounded-xs border border-[#E8E0D2]">
              Active CV: {uploadedFileName}
            </span>
          )}
        </div>

        {/* Error message */}
        {uploadError && (
          <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xs text-xs text-rose-800 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <span className="font-semibold block">Validation Rejected:</span>
              <span className="leading-relaxed">{uploadError}</span>
            </div>
          </div>
        )}

        {/* Success message */}
        {validationSuccess && (
          <div className="p-3 bg-[#E8E0D2] border border-[#243247] rounded-xs text-xs text-[#243247] flex items-start gap-2 font-medium">
            <CheckCircle2 className="w-4 h-4 text-[#243247] shrink-0 mt-0.5" />
            <span>{validationSuccess}</span>
          </div>
        )}

        {/* Upload Drop Zone */}
        <div
          onDragOver={(e) => e.preventDefault()}
          onDragEnter={(e) => e.preventDefault()}
          onDrop={handleFileDrop}
          className={`border-2 border-dashed rounded-xs p-6 text-center transition-colors ${
            isProcessingFile
              ? 'border-[#243247] bg-[#E8E0D2]'
              : 'border-[#E8E0D2] bg-[#F6F2E9] hover:bg-[#E8E0D2]/50'
          }`}
        >
          {isProcessingFile ? (
            <div className="space-y-2 py-4">
              <Loader2 className="w-6 h-6 text-[#243247] animate-spin mx-auto" />
              <div className="text-xs font-semibold text-[#292929]">
                AI Engine reading file, validating document, and extracting competencies...
              </div>
              <div className="text-[11px] text-[#5E5B54]">
                Validating legitimate candidate credentials (student and fresh graduate profiles accepted)
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <UploadCloud className="w-8 h-8 text-[#5E5B54] mx-auto" />
              <div>
                <span className="text-xs font-bold text-[#292929] block">
                  Select or drop PDF, DOCX, or TXT resume file
                </span>
                <span className="text-[11px] text-[#5E5B54] block mt-0.5">
                  Full UTF-8 support for student, graduate, and professional CVs
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <label className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#243247] hover:bg-[#192434] text-white rounded-xs text-xs font-medium cursor-pointer transition-colors shadow-2xs">
                  <FileText className="w-3.5 h-3.5" />
                  <span>Choose Resume File</span>
                  <input
                    type="file"
                    accept=".pdf,.docx,.txt"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>

                {candidateProfile?.cvFileName && uploadedFileName !== candidateProfile.cvFileName && (
                  <button
                    type="button"
                    onClick={() => {
                      setUploadedFileName(candidateProfile.cvFileName || null);
                      setExtractedProfile(candidateProfile);
                      setValidationSuccess(`Using loaded profile CV: "${candidateProfile.cvFileName}"`);
                      runJobSpecificAnalysis(candidateProfile);
                    }}
                    className="px-3 py-2 bg-white text-[#292929] hover:bg-[#E8E0D2] border border-[#E8E0D2] rounded-xs text-xs font-medium cursor-pointer"
                  >
                    Use Profile CV ({candidateProfile.cvFileName})
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Or Paste Resume Plaintext */}
        <div className="border-t border-[#E8E0D2] pt-3 space-y-2">
          <label className="block text-[11px] font-semibold text-[#5E5B54] uppercase tracking-wider">
            Or Paste Resume Plaintext
          </label>
          <textarea
            rows={3}
            value={rawCVText}
            onChange={(e) => setRawCVText(e.target.value)}
            placeholder="Paste raw unformatted CV/resume text here..."
            className="w-full p-2.5 text-xs bg-white border border-[#E8E0D2] text-[#292929] rounded-xs focus:border-[#243247] focus:outline-hidden font-mono"
          />
          <div className="flex justify-end">
            <button
              type="button"
              disabled={isProcessingFile || !rawCVText.trim()}
              onClick={() => executeCVParsing('Pasted_Resume.txt', rawCVText)}
              className="px-3.5 py-1.5 bg-[#292929] hover:bg-[#1C201F] disabled:opacity-40 text-white rounded-xs text-xs font-medium cursor-pointer"
            >
              Parse Plaintext CV
            </button>
          </div>
        </div>
      </div>

      {/* Step 2: Job-Specific CV Analysis */}
      <div className="bg-white border border-[#E8E0D2] rounded-sm p-5 sm:p-6 space-y-4 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#E8E0D2] pb-3">
          <div className="space-y-0.5">
            <h2 className="text-sm font-bold text-[#292929] flex items-center gap-2">
              <span className="w-5 h-5 rounded-xs bg-[#243247] text-white text-[11px] font-mono flex items-center justify-center font-bold">2</span>
              <span>Requisition Match Analysis ({job.title})</span>
            </h2>
            <p className="text-xs text-[#5E5B54]">
              Evaluated specifically against {job.company}'s requirements using calibrated rubric weights.
            </p>
          </div>

          {jobMatchResult && (
            <div className="flex items-center gap-2 self-start sm:self-auto bg-[#E8E0D2] border border-[#E8E0D2] px-3 py-1.5 rounded-xs">
              <span className="text-xs font-semibold text-[#5E5B54]">Calculated Compatibility:</span>
              <span className="text-base font-bold font-mono text-[#243247]">{jobMatchResult.matchPercentage}%</span>
            </div>
          )}
        </div>

        {isAnalyzingJob ? (
          <div className="py-8 text-center space-y-2">
            <Loader2 className="w-6 h-6 text-[#243247] animate-spin mx-auto" />
            <div className="text-xs font-semibold text-[#292929]">
              Analyzing your verified credentials specifically against {job.title} requisitions...
            </div>
            <div className="text-[11px] text-[#5E5B54]">
              Evaluating required skills (50%), experience (20%), education (10%), projects (10%), preferred skills (10%)
            </div>
          </div>
        ) : !jobMatchResult ? (
          <div className="py-6 text-center text-xs text-[#5E5B54] border border-dashed border-[#E8E0D2] rounded-xs bg-[#F6F2E9]">
            Upload or select a validated CV above to see your calibrated match breakdown for {job.title}.
          </div>
        ) : (
          <div className="space-y-4 text-xs">
            {/* Match Score & Overview Banner */}
            <div className="p-4 bg-[#F6F2E9] border border-[#E8E0D2] rounded-xs space-y-2.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#292929]">
                    Match Score: <span className="font-mono text-sm text-[#243247]">{jobMatchResult.matchPercentage}%</span>
                  </span>
                  <span className="text-[10px] px-2 py-0.5 rounded-2xs bg-[#E8E0D2] text-[#292929] font-medium font-mono border border-[#E8E0D2]">
                    Deterministic Model
                  </span>
                </div>

                <div className="text-[11px] text-[#5E5B54]">
                  Target: <span className="font-medium text-[#292929]">{job.title} ({job.company})</span>
                </div>
              </div>

              {/* Progress bar */}
              <div className="w-full h-2.5 bg-[#E8E0D2] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#243247] transition-all duration-300"
                  style={{ width: `${jobMatchResult.matchPercentage}%` }}
                />
              </div>

              {/* Rationale */}
              <p className="text-[#292929] leading-relaxed bg-white p-2.5 border border-[#E8E0D2] rounded-2xs">
                {jobMatchResult.matchRationale}
              </p>
            </div>

            {/* Skills Matching & Missing Breakdown (50% Required + 10% Preferred) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Matching Skills */}
              <div className="border border-[#E8E0D2] rounded-xs p-3.5 bg-white space-y-2 shadow-2xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#243247] text-[11px] flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#243247]" />
                    Matching Required Skills ({(jobMatchResult.matchingSkills || []).length}):
                  </span>
                  <span className="text-[10px] font-mono text-[#243247] font-bold">50% Weight</span>
                </div>
                <div className="flex flex-wrap gap-1">
                  {(jobMatchResult.matchingSkills || []).map((s: string) => (
                    <span
                      key={s}
                      className="px-2 py-0.5 rounded-2xs bg-[#E8E0D2] text-[#243247] border border-[#E8E0D2] text-[11px] font-semibold"
                    >
                      ✓ {s}
                    </span>
                  ))}
                  {(!jobMatchResult.matchingSkills || jobMatchResult.matchingSkills.length === 0) && (
                    <span className="text-[#5E5B54] italic text-[11px]">No exact required skill matches found.</span>
                  )}
                </div>
              </div>

              {/* Missing Skills */}
              <div className="border border-[#E8E0D2] rounded-xs p-3.5 bg-white space-y-2 shadow-2xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#5E5B54] text-[11px] flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5 text-[#5E5B54]" />
                    Missing Required Skills ({(jobMatchResult.missingSkills || []).length}):
                  </span>
                  <span className="text-[10px] font-mono text-[#5E5B54]">Gaps</span>
                </div>
                <div className="flex flex-wrap gap-1">
                  {(jobMatchResult.missingSkills || []).map((s: string) => (
                    <span
                      key={s}
                      className="px-2 py-0.5 rounded-2xs bg-[#E8E0D2] text-[#5E5B54] border border-[#E8E0D2] text-[11px]"
                    >
                      ! {s}
                    </span>
                  ))}
                  {(!job.requiredSkills || job.requiredSkills.length === 0) ? (
                    <span className="text-[#5E5B54] italic text-[11px]">
                      No explicit required skills configured for this role.
                    </span>
                  ) : (!jobMatchResult.missingSkills || jobMatchResult.missingSkills.length === 0) && (jobMatchResult.matchingSkills && jobMatchResult.matchingSkills.length > 0) ? (
                    <span className="text-[#243247] font-medium text-[11px]">
                      All required competencies matched! ✓
                    </span>
                  ) : (!jobMatchResult.matchingSkills || jobMatchResult.matchingSkills.length === 0) ? (
                    <span className="text-[#5E5B54] text-[11px]">
                      No required competencies matched yet.
                    </span>
                  ) : null}
                </div>
              </div>
            </div>

            {/* Evidence Breakdown: Experience (20%), Education (10%), Projects (10%) */}
            <div className="space-y-2.5 pt-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#5E5B54]">
                Detailed Requirement Evidence & Breakdown
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {/* Experience Match (20%) */}
                <div className="border border-[#E8E0D2] rounded-xs p-3 bg-white space-y-1 shadow-2xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#292929] text-[11px]">Experience Match</span>
                    <span className="text-[10px] font-mono text-[#5E5B54] font-bold">20%</span>
                  </div>
                  <p className="text-[#5E5B54] text-[11px] leading-relaxed">
                    {jobMatchResult.experienceMatch || 'Evaluated commercial experience history.'}
                  </p>
                </div>

                {/* Education Match (10%) */}
                <div className="border border-[#E8E0D2] rounded-xs p-3 bg-white space-y-1 shadow-2xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#292929] text-[11px]">Education Match</span>
                    <span className="text-[10px] font-mono text-[#5E5B54] font-bold">10%</span>
                  </div>
                  <p className="text-[#5E5B54] text-[11px] leading-relaxed">
                    {jobMatchResult.educationMatch || 'Evaluated academic degrees and coursework.'}
                  </p>
                </div>

                {/* Project Relevance (10%) */}
                <div className="border border-[#E8E0D2] rounded-xs p-3 bg-white space-y-1 shadow-2xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#292929] text-[11px]">Project Relevance</span>
                    <span className="text-[10px] font-mono text-[#5E5B54] font-bold">10%</span>
                  </div>
                  <p className="text-[#5E5B54] text-[11px] leading-relaxed">
                    {jobMatchResult.projectRelevance || 'Evaluated technical projects against tech stack.'}
                  </p>
                </div>
              </div>
            </div>

            {/* Why You Match & Areas to Improve */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div className="border border-[#E8E0D2] rounded-xs p-3 bg-white space-y-1 shadow-2xs">
                <span className="font-semibold text-[#243247] text-[11px] block">
                  Why You Match:
                </span>
                <p className="text-[#292929] text-[11px] leading-relaxed">
                  {jobMatchResult.whyYouMatch || jobMatchResult.matchRationale}
                </p>
              </div>

              <div className="border border-[#E8E0D2] rounded-xs p-3 bg-white space-y-1 shadow-2xs">
                <span className="font-semibold text-amber-800 text-[11px] block">
                  Areas to Improve:
                </span>
                <p className="text-[#292929] text-[11px] leading-relaxed">
                  {jobMatchResult.areasToImprove ||
                    'Review technical challenges and system requirements prior to screening.'}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Step 3: Final Submission */}
      <div className="bg-white border border-[#E8E0D2] rounded-sm p-5 sm:p-6 space-y-4 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-0.5">
            <h2 className="text-sm font-bold text-[#292929] flex items-center gap-2">
              <span className="w-5 h-5 rounded-xs bg-[#243247] text-white text-[11px] font-mono flex items-center justify-center font-bold">3</span>
              <span>Submit Application for {job.title}</span>
            </h2>
            <p className="text-xs text-[#5E5B54]">
              Your application will be saved to the database and ranked on the employer's applicant pipeline.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onNavigateBack}
              className="px-4 py-2.5 border border-[#E8E0D2] text-[#5E5B54] hover:text-[#292929] hover:bg-[#E8E0D2] rounded-xl text-xs font-medium cursor-pointer transition-colors"
            >
              Cancel
            </button>

            {/* Redesigned Primary Submit Application Button */}
            <button
              type="button"
              disabled={isSubmitting || alreadyApplied || !!submittedApp}
              onClick={handleSubmitApplication}
              className={`group relative inline-flex items-center justify-center gap-2.5 px-6 sm:px-8 py-3.5 text-xs sm:text-[13px] font-semibold text-white rounded-2xl border border-[#B59A63] bg-gradient-to-r from-[#192434] via-[#243247] to-[#192434] shadow-[0_6px_18px_rgba(36,50,71,0.28)] select-none cursor-pointer transition-all duration-200 ease-out hover:-translate-y-0.5 hover:shadow-[0_10px_26px_rgba(36,50,71,0.38)] hover:border-[#D4CAB8] hover:ring-2 hover:ring-[#B59A63]/30 active:translate-y-0 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none disabled:shadow-none disabled:ring-0 ${
                isSubmitting ? 'pointer-events-none' : ''
              }`}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-[#B59A63]" />
                  <span>Submitting Application...</span>
                </>
              ) : alreadyApplied || submittedApp ? (
                <>
                  <Check className="w-4 h-4 text-emerald-400" />
                  <span>Application Submitted ✓</span>
                </>
              ) : !currentUser ? (
                <>
                  <UserIcon className="w-4 h-4 text-[#B59A63]" />
                  <span>Sign In as Candidate to Apply</span>
                  <ArrowRight className="w-4 h-4 text-white/80 transition-transform duration-200 group-hover:translate-x-1" />
                </>
              ) : (
                <>
                  <span>Submit Application</span>
                  <ArrowRight className="w-4 h-4 text-white transition-transform duration-200 group-hover:translate-x-1" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default JobApplicationPage;
