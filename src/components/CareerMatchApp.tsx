'use client';

import React, { useState, useEffect } from 'react';
import {
  MessageSquare,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import {
  INITIAL_CANDIDATE,
  INITIAL_EMPLOYER,
  INITIAL_JOBS,
  INITIAL_APPLICATIONS,
} from '../data/mockData';
import {
  saveRegisteredAccount,
  saveAuthSession,
  getAuthSession,
  clearAuthSession
} from '../services/storage-service';
import {
  fetchJobsAPI,
  fetchJobByIdAPI,
  fetchApplicationsAPI,
  submitApplicationAPI,
  updateApplicationStatusAPI,
  fetchCandidateProfileAPI,
  updateCandidateProfileAPI,
  fetchEmployerProfileAPI,
  updateEmployerProfileAPI
} from '../services/ai-service';
import { Navbar } from './Navbar';
import { LandingHero } from './LandingHero';
import { JobsDirectoryPage } from './JobsDirectoryPage';
import { CandidateDashboard } from './CandidateDashboard';
import { EmployerDashboard } from './EmployerDashboard';
import { JobDetailsPage } from './JobDetailsPage';
import { JobApplicationPage } from './JobApplicationPage';
import { CareerBotChat } from './CareerBotChat';
import { JobDetailModal } from './JobDetailModal';
import { CandidateDetailModal } from './CandidateDetailModal';
import { AuthModal } from './AuthModal';
import { User, Job, CandidateProfile, EmployerProfile, JobApplication } from '../types';

export default function CareerMatchApp() {
  // Authentication & Session State
  const [currentUser, setCurrentUser] = useState<User | null>(null);

  // View state: 'home' | 'jobs' | 'candidate-dashboard' | 'employer-dashboard' | 'job-details' | 'job-apply'
  const [currentView, setCurrentView] = useState('home');
  const [previousView, setPreviousView] = useState('home');
  const [activeJobId, setActiveJobId] = useState(null);
  const [candidateDashboardTab, setCandidateDashboardTab] = useState('jobs');
  const [employerDashboardTab, setEmployerDashboardTab] = useState('overview');

  // Core Data State - real database sync
  const [candidateProfile, setCandidateProfile] = useState(INITIAL_CANDIDATE);
  const [employerProfile, setEmployerProfile] = useState(INITIAL_EMPLOYER);
  const [jobs, setJobs] = useState(INITIAL_JOBS);
  const [applications, setApplications] = useState(INITIAL_APPLICATIONS);

  // Modals & UI State
  const [selectedJob, setSelectedJob] = useState(null);
  const [selectedApplication, setSelectedApplication] = useState(null);

  // Auth Modal State
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState('signin');
  const [authModalRole, setAuthModalRole] = useState('candidate');

  // Assistant State
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [externalChatPrompt, setExternalChatPrompt] = useState(null);

  // Toast Notification
  const [toastMessage, setToastMessage] = useState(null);

  const showToast = (text, type = 'success') => {
    setToastMessage({ text, type });
    setTimeout(() => setToastMessage(null), 3000);
  };

  // Helper to parse route from URL pathname and hash
  const parseCurrentRoute = () => {
    if (typeof window === 'undefined') return { view: 'home', jobId: null };
    const path = window.location.pathname;
    const hash = (window.location.hash || '').replace('#', '').replace(/^\//, '');

    const applyMatch = path.match(/^\/jobs\/([^/]+)\/apply$/) || hash.match(/^jobs\/([^/]+)\/apply$/);
    if (applyMatch) {
      return { view: 'job-apply', jobId: applyMatch[1] };
    }

    const jobMatch = path.match(/^\/jobs\/([^/]+)$/) || hash.match(/^jobs\/([^/]+)$/);
    if (jobMatch) {
      return { view: 'job-details', jobId: jobMatch[1] };
    }

    if (path === '/jobs' || hash === 'jobs' || hash === 'featured-jobs') {
      return { view: 'jobs', jobId: null };
    }

    if (hash === 'candidate-dashboard') {
      return { view: 'candidate-dashboard', jobId: null };
    }

    if (hash === 'employer-dashboard') {
      return { view: 'employer-dashboard', jobId: null };
    }

    return { view: 'home', jobId: null };
  };

  // 1. Session Restoration on Initial Load & Route Initialization
  useEffect(() => {
    const session = getAuthSession();
    let loadedUser = null;
    if (session && session.user) {
      loadedUser = session.user;
      setCurrentUser(session.user);
      if (session.candidateProfile) setCandidateProfile(session.candidateProfile);
      if (session.employerProfile) setEmployerProfile(session.employerProfile);

      // Hydrate authoritative profile from backend MongoDB database
      if (session.user.role === 'candidate' && session.user.id) {
        fetchCandidateProfileAPI(session.user.id).then((freshProfile) => {
          if (freshProfile) {
            setCandidateProfile(freshProfile);
            saveAuthSession({
              user: session.user,
              candidateProfile: freshProfile,
              employerProfile: session.employerProfile,
            });
          }
        }).catch(() => {});
      } else if (session.user.role === 'employer' && session.user.id) {
        fetchEmployerProfileAPI(session.user.id).then((freshProfile) => {
          if (freshProfile) {
            setEmployerProfile(freshProfile);
            saveAuthSession({
              user: session.user,
              candidateProfile: session.candidateProfile,
              employerProfile: freshProfile,
            });
          }
        }).catch(() => {});
      }
    }

    const initialRoute = parseCurrentRoute();
    if (initialRoute.view === 'job-apply') {
      setActiveJobId(initialRoute.jobId);
      setCurrentView('job-apply');
    } else if (initialRoute.view === 'job-details') {
      setActiveJobId(initialRoute.jobId);
      setCurrentView('job-details');
    } else if (initialRoute.view === 'jobs') {
      setCurrentView('jobs');
    } else if (initialRoute.view === 'candidate-dashboard' && loadedUser?.role === 'candidate') {
      setCurrentView('candidate-dashboard');
    } else if (initialRoute.view === 'employer-dashboard' && loadedUser?.role === 'employer') {
      setCurrentView('employer-dashboard');
    }
  }, []);

  // 2. Fetch Real Database Jobs on Initial Load
  useEffect(() => {
    async function loadData() {
      try {
        const liveJobs = await fetchJobsAPI();
        if (liveJobs && Array.isArray(liveJobs)) {
          setJobs(liveJobs);
        }
      } catch (err) {
        console.error('Failed to load live jobs:', err);
      }
      try {
        const liveApps = await fetchApplicationsAPI();
        if (liveApps && Array.isArray(liveApps)) {
          setApplications(liveApps);
        }
      } catch (err) {
        console.error('Failed to load applications:', err);
      }
    }
    loadData();
  }, []);

  // 3. Browser Back / Forward History Navigation
  useEffect(() => {
    const handlePopState = (e) => {
      const stateView = e.state && e.state.view;
      const stateJobId = e.state && e.state.jobId;

      if (stateView === 'job-details' && stateJobId) {
        setActiveJobId(stateJobId);
        setCurrentView('job-details');
        return;
      }

      if (stateView === 'job-apply' && stateJobId) {
        setActiveJobId(stateJobId);
        setCurrentView('job-apply');
        return;
      }

      const parsed = parseCurrentRoute();
      if (parsed.view === 'job-apply' && parsed.jobId) {
        setActiveJobId(parsed.jobId);
        setCurrentView('job-apply');
        return;
      }

      if (parsed.view === 'job-details' && parsed.jobId) {
        setActiveJobId(parsed.jobId);
        setCurrentView('job-details');
        return;
      }

      const targetView = stateView || parsed.view || 'home';
      if (targetView === 'candidate-dashboard') {
        if (!currentUser || currentUser.role !== 'candidate') {
          setCurrentView('home');
          return;
        }
      }
      if (targetView === 'employer-dashboard') {
        if (!currentUser || currentUser.role !== 'employer') {
          setCurrentView('home');
          return;
        }
      }
      setCurrentView(targetView);
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [currentUser]);

  const navigateToView = (view: string) => {
    if (view === 'candidate-dashboard' && (!currentUser || currentUser.role !== 'candidate')) {
      handleOpenSignIn('candidate');
      return;
    }
    if (view === 'employer-dashboard' && (!currentUser || currentUser.role !== 'employer')) {
      handleOpenSignIn('employer');
      return;
    }
    setPreviousView(currentView);
    setCurrentView(view);
    const path = view === 'home' ? '/' : `/#${view}`;
    window.history.pushState({ view }, '', path);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const upsertJobIntoState = (jobObj: Job | null) => {
    if (!jobObj || !jobObj.id) return;
    setJobs((prev) =>
      prev.some((j) => j.id === jobObj.id)
        ? prev.map((j) => (j.id === jobObj.id ? jobObj : j))
        : [jobObj, ...prev]
    );
  };

  useEffect(() => {
    if ((currentView === 'job-details' || currentView === 'job-apply') && activeJobId) {
      const exists = jobs.some((j) => j.id === activeJobId);
      if (!exists) {
        let cancelled = false;
        fetchJobByIdAPI(activeJobId)
          .then((fetchedJob) => {
            if (!cancelled && fetchedJob) {
              upsertJobIntoState(fetchedJob);
            }
          })
          .catch(() => {});
        return () => {
          cancelled = true;
        };
      }
    }
  }, [currentView, activeJobId]);

  const handleNavigateToJobDetails = (jobId: string, fromView: string | null = null, jobObj: Job | null = null) => {
    if (jobObj) upsertJobIntoState(jobObj);
    if (fromView) setPreviousView(fromView);
    else if (currentView !== 'job-details') setPreviousView(currentView);
    setActiveJobId(jobId);
    setCurrentView('job-details');
    window.history.pushState({ view: 'job-details', jobId }, '', `/jobs/${jobId}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigateToJobApply = (jobId: string, fromView: string | null = null, jobObj: Job | null = null) => {
    if (jobObj) upsertJobIntoState(jobObj);
    if (fromView) setPreviousView(fromView);
    else if (currentView !== 'job-apply') setPreviousView(currentView);
    setActiveJobId(jobId);
    setCurrentView('job-apply');
    window.history.pushState({ view: 'job-apply', jobId }, '', `/jobs/${jobId}/apply`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleApplicationSubmitted = (newApp) => {
    setApplications((prev) => [newApp, ...prev.filter((a) => a.id !== newApp.id)]);
    setJobs((prev) =>
      prev.map((j) => (j.id === newApp.jobId ? { ...j, applicantCount: (j.applicantCount || 0) + 1 } : j))
    );
    showToast(`Application submitted to ${newApp.company} (${newApp.matchPercentage}% match fit).`);
  };

  // Auth Action Handlers
  const handleOpenSignIn = (role = 'candidate') => {
    setAuthModalMode('signin');
    setAuthModalRole(role);
    setIsAuthOpen(true);
  };

  const handleOpenRegister = (role = 'candidate') => {
    setAuthModalMode('register');
    setAuthModalRole(role);
    setIsAuthOpen(true);
  };

  const handleSelectRole = (role) => {
    if (!currentUser) {
      handleOpenSignIn(role);
      return;
    }
    if (currentUser.role !== role) {
      showToast(`Please sign in to access ${role === 'candidate' ? 'Candidate Dashboard' : 'Employer Hub'}.`, 'info');
      handleOpenSignIn(role);
    }
  };

  const handleAuthSuccess = (user, loadedCandidate, loadedEmployer) => {
    setCurrentUser(user);
    let cand = loadedCandidate || INITIAL_CANDIDATE;
    let emp = loadedEmployer || INITIAL_EMPLOYER;

    if (user.role === 'candidate') {
      cand = loadedCandidate || {
        ...INITIAL_CANDIDATE,
        id: user.id,
        name: user.name,
        email: user.email,
        gender: user.gender || '',
      };
      setCandidateProfile(cand);
      setCurrentView('candidate-dashboard');
      window.history.pushState({ view: 'candidate-dashboard' }, '', '/#candidate-dashboard');
      showToast(`Welcome, ${user.name}!`);
    } else {
      emp = loadedEmployer || {
        ...INITIAL_EMPLOYER,
        id: user.id,
        name: user.name,
        company: user.company || '',
        email: user.email,
      };
      setEmployerProfile(emp);
      setCurrentView('employer-dashboard');
      window.history.pushState({ view: 'employer-dashboard' }, '', '/#employer-dashboard');
      showToast(`Welcome to Employer Hub, ${user.name}!`);
    }

    saveAuthSession({
      user,
      candidateProfile: cand,
      employerProfile: emp,
    });
  };

  const handleSignOut = () => {
    clearAuthSession();
    setCurrentUser(null);
    setCandidateProfile(INITIAL_CANDIDATE);
    setEmployerProfile(INITIAL_EMPLOYER);
    setCurrentView('home');
    window.history.pushState({ view: 'home' }, '', '/');
    showToast('Signed out successfully.');
  };

  // Profile update handlers synced to storage & session
  const handleUpdateCandidateProfile = (updated) => {
    setCandidateProfile(updated);
    if (currentUser) {
      const account = findAccountByEmail(currentUser.email, 'candidate');
      if (account) {
        saveRegisteredAccount({
          ...account,
          name: updated.name,
          gender: updated.gender,
          candidateProfile: updated,
        });
      }
      saveAuthSession({
        user: currentUser,
        candidateProfile: updated,
        employerProfile,
      });
      // Synchronize directly with backend database
      updateCandidateProfileAPI(currentUser.id, updated).catch((e) =>
        console.warn('Backend profile sync:', e)
      );
    }
    showToast('Profile records updated.');
  };

  const handleUpdateEmployerProfile = (updated) => {
    setEmployerProfile(updated);
    if (currentUser) {
      const account = findAccountByEmail(currentUser.email, 'employer');
      if (account) {
        saveRegisteredAccount({
          ...account,
          name: updated.name,
          company: updated.company,
          employerProfile: updated,
        });
      }
      saveAuthSession({
        user: currentUser,
        candidateProfile,
        employerProfile: updated,
      });
      // Synchronize directly with backend database
      updateEmployerProfileAPI(currentUser.id, updated).catch((e) =>
        console.warn('Backend employer sync:', e)
      );
    }
    showToast('Organization profile updated.');
  };

  // Candidate Actions: Apply to Job
  const handleApplyToJob = async (job) => {
    if (!currentUser) {
      handleOpenSignIn('candidate');
      return;
    }

    if (currentUser.role !== 'candidate') {
      showToast('Please sign in with a Candidate account to submit job applications.', 'info');
      return;
    }

    const candidateId = candidateProfile.id || currentUser.id;
    if (applications.some((a) => a.jobId === job.id && (a.candidateId === candidateId || a.candidateEmail === currentUser.email))) {
      showToast(`Already submitted an application for ${job.title}.`, 'info');
      return;
    }

    try {
      const res = await submitApplicationAPI(
        job.id,
        candidateId,
        candidateProfile,
        candidateProfile.uploadedFileName || 'Candidate_CV.pdf',
        candidateProfile.cvAnalysis || null
      );
      if (res.success && res.application) {
        setApplications((prev) => [res.application, ...prev]);
        setJobs((prev) =>
          prev.map((j) => (j.id === job.id ? { ...j, applicantCount: (j.applicantCount || 0) + 1 } : j))
        );
        showToast(`Application submitted to ${job.company} (${res.application.matchPercentage}% match fit).`);
        return;
      }
      if (res.error) {
        showToast(res.error, 'error');
        return;
      }
      showToast('Unable to submit application to database. Please try again.', 'error');
    } catch (err) {
      console.warn('API submission failed:', err);
      showToast(err.message || 'Error submitting application.', 'error');
      return;
    }
  };

  // Employer Actions
  const handleAddJob = (newJob) => {
    setJobs((prev) => [newJob, ...prev]);
    showToast(`New requisition "${newJob.title}" published.`);
  };

  const handleUpdateJob = (updatedJob) => {
    setJobs((prev) => prev.map((j) => (j.id === updatedJob.id ? { ...j, ...updatedJob } : j)));
    showToast(`Requisition "${updatedJob.title}" updated.`);
  };

  const handleDeleteJob = (jobId) => {
    setJobs((prev) => prev.filter((j) => j.id !== jobId));
    setApplications((prev) => prev.filter((a) => a.jobId !== jobId));
    showToast(`Requisition deleted.`);
  };

  const handleUpdateJobStatus = (jobId, status) => {
    setJobs((prev) => prev.map((j) => (j.id === jobId ? { ...j, status } : j)));
    showToast(`Requisition status updated to ${status}.`);
  };

  const handleUpdateApplicationStatus = async (appId, status, notes) => {
    try {
      const res = await updateApplicationStatusAPI(appId, status, notes);
      if (res && res.success && res.application) {
        setApplications((prev) =>
          prev.map((app) => (app.id === appId ? res.application : app))
        );
        if (selectedApplication && selectedApplication.id === appId) {
          setSelectedApplication(res.application);
        }
        showToast(`Candidate status set to "${status}".`);
        return;
      }
      showToast(res?.error || 'Failed to update application status in database.', 'error');
    } catch (err: any) {
      showToast(err?.message || 'Failed to update application status.', 'error');
    }
  };

  const handleOpenChatWithPrompt = (prompt) => {
    setExternalChatPrompt(prompt);
    setIsChatOpen(true);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F2E9] text-[#292929] selection:bg-[#243247] selection:text-white">
      {/* Top Corporate Navigation */}
      <Navbar
        currentUser={currentUser}
        currentView={currentView}
        setCurrentView={navigateToView}
        onSelectRole={handleSelectRole}
        onOpenSignIn={handleOpenSignIn}
        onOpenRegister={handleOpenRegister}
        onSignOut={handleSignOut}
        onToggleChat={() => setIsChatOpen(!isChatOpen)}
      />

      {/* Corporate Toast Notification */}
      {toastMessage && (
        <div className="fixed top-18 right-6 z-50 animate-in fade-in duration-150">
          <div className="bg-[#243247] text-white px-3.5 py-2.5 rounded-xs shadow-md border border-[#B59A63]/30 flex items-center gap-2 text-xs font-normal">
            {toastMessage.type === 'success' ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-[#B59A63] shrink-0" />
            ) : (
              <AlertCircle className="w-3.5 h-3.5 text-[#783B46] shrink-0" />
            )}
            <span>{toastMessage.text}</span>
          </div>
        </div>
      )}

      {/* Main View Flow Router */}
      <main className="flex-1 bg-[#F6F2E9]">
        {/* Landing View: Visible on initial load and when unauthenticated */}
        {currentView === 'home' && (
          <LandingHero
            jobs={jobs.filter((j) => j.status === 'active')}
            currentUser={currentUser}
            onSelectJob={(job) => handleNavigateToJobDetails(job.id, 'home')}
            onNavigateToJobs={() => navigateToView('jobs')}
            onOpenSignIn={handleOpenSignIn}
            onOpenRegister={handleOpenRegister}
            onNavigateToCandidate={(tab) => {
              if (tab) setCandidateDashboardTab(tab);
              if (!currentUser) {
                handleOpenSignIn('candidate');
              } else if (currentUser.role === 'candidate') {
                navigateToView('candidate-dashboard');
              } else {
                showToast('You are signed in as an employer. Please sign in with a candidate account.', 'info');
                handleOpenSignIn('candidate');
              }
            }}
            onNavigateToEmployer={(tab) => {
              if (tab) setEmployerDashboardTab(tab);
              if (!currentUser) {
                handleOpenSignIn('employer');
              } else if (currentUser.role === 'employer') {
                navigateToView('employer-dashboard');
              } else {
                showToast('You are signed in as a candidate. Please sign in with an employer account.', 'info');
                handleOpenSignIn('employer');
              }
            }}
            candidateSkills={candidateProfile.skills}
            onOpenChatWithPrompt={handleOpenChatWithPrompt}
          />
        )}

        {/* Dedicated Jobs Directory Page */}
        {currentView === 'jobs' && (
          <JobsDirectoryPage
            jobs={jobs.filter((j) => j.status === 'active')}
            candidateProfile={candidateProfile}
            currentUser={currentUser}
            onSelectJob={(job) => handleNavigateToJobDetails(job.id, 'jobs', job)}
            onNavigateToApply={(jobId, job) => handleNavigateToJobApply(jobId, 'jobs', job || null)}
            onNavigateHome={() => navigateToView('home')}
            onOpenChatWithPrompt={handleOpenChatWithPrompt}
            onOpenSignIn={handleOpenSignIn}
          />
        )}

        {/* Job Details Page: Preserves Job ID in URL */}
        {currentView === 'job-details' && (
          <JobDetailsPage
            job={jobs.find((j) => j.id === activeJobId) || jobs[0]}
            candidateProfile={candidateProfile}
            alreadyApplied={
              activeJobId
                ? applications.some((a) => a.jobId === activeJobId && (a.candidateId === (candidateProfile.id || currentUser?.id) || (currentUser?.email && a.candidateEmail?.toLowerCase() === currentUser.email.toLowerCase())))
                : false
            }
            onNavigateBack={() => {
              if (previousView === 'jobs') {
                navigateToView('jobs');
              } else if (currentUser?.role === 'candidate' && previousView === 'candidate-dashboard') {
                navigateToView('candidate-dashboard');
              } else if (currentUser?.role === 'employer' && previousView === 'employer-dashboard') {
                navigateToView('employer-dashboard');
              } else if (previousView === 'home') {
                navigateToView('home');
              } else {
                navigateToView('jobs');
              }
            }}
            onNavigateToApply={(jobId) => handleNavigateToJobApply(jobId, 'job-details')}
            onOpenChatWithPrompt={handleOpenChatWithPrompt}
            onOpenSignIn={handleOpenSignIn}
          />
        )}

        {/* Job-Specific Application Page: Candidate Uploads CV, Validates, and Matches Against THIS Job */}
        {currentView === 'job-apply' && (
          <JobApplicationPage
            job={jobs.find((j) => j.id === activeJobId) || jobs[0]}
            candidateProfile={candidateProfile}
            currentUser={currentUser}
            alreadyApplied={
              activeJobId
                ? applications.some((a) => a.jobId === activeJobId && (a.candidateId === (candidateProfile.id || currentUser?.id) || (currentUser?.email && a.candidateEmail?.toLowerCase() === currentUser.email.toLowerCase())))
                : false
            }
            onApplicationSubmitted={handleApplicationSubmitted}
            onNavigateBack={() => {
              if (activeJobId) {
                handleNavigateToJobDetails(activeJobId, previousView);
              } else if (previousView === 'jobs') {
                navigateToView('jobs');
              } else {
                navigateToView('candidate-dashboard');
              }
            }}
            onNavigateToDashboard={() => {
              setCandidateDashboardTab('applications');
              navigateToView('candidate-dashboard');
            }}
            onOpenSignIn={handleOpenSignIn}
            onUpdateCandidateProfile={handleUpdateCandidateProfile}
          />
        )}

        {/* Candidate Dashboard: Accessible only when authenticated as Candidate */}
        {currentView === 'candidate-dashboard' && currentUser && currentUser.role === 'candidate' && (
          <CandidateDashboard
            profile={candidateProfile}
            onUpdateProfile={handleUpdateCandidateProfile}
            jobs={jobs.filter((j) => j.status === 'active')}
            applications={applications.filter((a) => a.candidateId === candidateProfile.id)}
            onApplyToJob={(job) => handleNavigateToJobApply(job.id)}
            onApplyJob={(job) => handleNavigateToJobApply(job.id)}
            onSelectJob={(job) => handleNavigateToJobDetails(job.id)}
            onOpenChatWithPrompt={handleOpenChatWithPrompt}
            onNavigateHome={() => navigateToView('home')}
            initialTab={candidateDashboardTab}
          />
        )}

        {/* Employer Dashboard: Accessible only when authenticated as Employer */}
        {currentView === 'employer-dashboard' && currentUser && currentUser.role === 'employer' && (
          <EmployerDashboard
            profile={employerProfile}
            onUpdateProfile={handleUpdateEmployerProfile}
            jobs={jobs.filter((j) => !j.employerId || j.employerId === currentUser.id || j.employerId === employerProfile.id || j.employerId === 'system')}
            onAddJob={handleAddJob}
            onUpdateJob={handleUpdateJob}
            onDeleteJob={handleDeleteJob}
            onUpdateJobStatus={handleUpdateJobStatus}
            applications={applications.filter((a) => {
              const myJobIds = jobs
                .filter((j) => !j.employerId || j.employerId === currentUser.id || j.employerId === employerProfile.id || j.employerId === 'system')
                .map((j) => j.id);
              return myJobIds.includes(a.jobId);
            })}
            onUpdateApplicationStatus={handleUpdateApplicationStatus}
            onViewCandidateCV={(app) => setSelectedApplication(app)}
            onOpenChatWithPrompt={handleOpenChatWithPrompt}
            onNavigateHome={() => navigateToView('home')}
            initialTab={employerDashboardTab}
          />
        )}
      </main>

      {/* Career Assistant Chat Bubble (Bottom Right) */}
      {!isChatOpen && (
        <div className="fixed bottom-3 right-3 sm:bottom-5 sm:right-5 z-40">
          <button
            onClick={() => setIsChatOpen(true)}
            className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-[#243247] hover:bg-[#192434] text-white flex items-center justify-center shadow-md transition-transform hover:scale-105 cursor-pointer relative border border-[#B59A63]/30"
            title="Open Career Assistant"
            aria-label="Open Career Assistant"
          >
            <MessageSquare className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
            <span className="absolute top-0 right-0 w-2.5 h-2.5 rounded-full bg-[#B59A63] border-2 border-white" />
          </button>
        </div>
      )}

      {/* Career Assistant Console */}
      <CareerBotChat
        isOpen={isChatOpen}
        onClose={() => setIsChatOpen(false)}
        userRole={currentUser?.role || 'candidate'}
        candidateProfile={candidateProfile}
        activeJob={selectedJob}
        externalPrompt={externalChatPrompt}
        onClearExternalPrompt={() => setExternalChatPrompt(null)}
      />

      {/* Job Details Modal */}
      <JobDetailModal
        job={selectedJob}
        onClose={() => setSelectedJob(null)}
        candidateProfile={candidateProfile}
        alreadyApplied={
          selectedJob
            ? applications.some(
                (a) => a.jobId === selectedJob.id && a.candidateId === candidateProfile.id
              )
            : false
        }
        onApply={handleApplyToJob}
        onOpenChatWithPrompt={handleOpenChatWithPrompt}
      />

      {/* Candidate CV Inspection Modal */}
      <CandidateDetailModal
        application={selectedApplication}
        onClose={() => setSelectedApplication(null)}
        onUpdateStatus={handleUpdateApplicationStatus}
        onOpenChatWithPrompt={handleOpenChatWithPrompt}
      />

      {/* Dedicated Authentication Modal (Sign In / Role-based Register) */}
      <AuthModal
        isOpen={isAuthOpen}
        onClose={() => setIsAuthOpen(false)}
        initialMode={authModalMode}
        initialRole={authModalRole}
        onSuccess={handleAuthSuccess}
        onNavigateHome={() => navigateToView('home')}
      />

      {/* Classic Refined Minimal Footer */}
      <footer className="border-t border-[#E8E0D2] bg-[#F6F2E9] text-[#5E5B54] text-xs py-6 mt-auto">
        <div className="max-w-[1250px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-3 text-center md:text-left">
          <div className="flex items-center justify-center md:justify-start gap-2">
            <span className="font-serif font-bold text-base text-[#243247] tracking-tight">J<span className="text-[#B59A63]">.</span></span>
            <span className="text-[#B59A63]">·</span>
            <span className="font-medium text-[#5E5B54]">Premier Talent & Career Architecture</span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-6 text-[#5E5B54]">
            <button
              onClick={() => navigateToView('home')}
              className="hover:text-[#243247] transition-colors cursor-pointer"
            >
              Home
            </button>
            <button
              onClick={() => navigateToView('jobs')}
              className="hover:text-[#243247] transition-colors cursor-pointer"
            >
              Jobs
            </button>
            {currentUser ? (
              <>
                <button
                  onClick={() => navigateToView(currentUser.role === 'candidate' ? 'candidate-dashboard' : 'employer-dashboard')}
                  className="hover:text-[#243247] transition-colors cursor-pointer font-medium"
                >
                  {currentUser.role === 'candidate' ? 'Dashboard' : 'Employer Hub'}
                </button>
                <button
                  onClick={handleSignOut}
                  className="hover:text-[#783B46] transition-colors cursor-pointer"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={() => handleOpenSignIn('candidate')}
                  className="hover:text-[#243247] transition-colors cursor-pointer"
                >
                  Sign In
                </button>
                <button
                  onClick={() => handleOpenRegister('candidate')}
                  className="hover:text-[#783B46] transition-colors cursor-pointer font-medium"
                >
                  Get Started
                </button>
              </>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
