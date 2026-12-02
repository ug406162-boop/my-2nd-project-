'use client';

import { useState, useEffect } from "react";
import {
  ArrowLeft,
  Building2,
  Briefcase,
  Users,
  PlusCircle,
  Eye,
  Plus,
  Sparkles,
  CheckCircle2,
  Camera,
  Menu,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  LayoutDashboard,
  Settings,
  Search,
  Trash2,
  Edit3,
  AlertCircle,
  Loader2,
  Check,
  FileText,
  Clock,
  Layers,
  Wrench,
  GraduationCap,
  Target
} from "lucide-react";
import {
  analyzeJobDescriptionAPI,
  createJobAPI,
  updateJobAPI,
  deleteJobAPI,
  updateJobStatusAPI
} from "../services/ai-service";
import { BackButton } from "./BackButton";

export const EmployerDashboard = ({
  profile,
  onUpdateProfile,
  jobs,
  employerJobs,
  applications,
  employerApplications,
  onAddJob,
  onUpdateJob,
  onDeleteJob,
  onUpdateJobStatus,
  onUpdateApplicationStatus,
  onViewCandidateCV,
  onOpenChatWithPrompt,
  onNavigateHome,
  initialTab = "overview"
}) => {
  const currentJobs = jobs || employerJobs || [];
  const currentApplications = applications || employerApplications || [];

  // Active navigation tab
  const [activeTab, setActiveTab] = useState(initialTab || "overview");

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  // Filters for Applicants Tab
  const [selectedJobFilter, setSelectedJobFilter] = useState("All");
  const [applicantStatusFilter, setApplicantStatusFilter] = useState("All");

  // Post a Job: 2-Step AI Analysis & Review Workflow
  const [postJobStep, setPostJobStep] = useState("input"); // 'input' | 'review'
  const [draftTitle, setDraftTitle] = useState("");
  const [draftDepartment, setDraftDepartment] = useState("Engineering");
  const [draftLocation, setDraftLocation] = useState("Remote / Hybrid");
  const [draftType, setDraftType] = useState("Full-time");
  const [draftSalary, setDraftSalary] = useState("$130,000 - $165,000");
  const [draftDescription, setDraftDescription] = useState("");
  const [isAnalyzingJob, setIsAnalyzingJob] = useState(false);
  const [analysisError, setAnalysisError] = useState(null);
  const [publishSuccess, setPublishSuccess] = useState(false);

  // Extracted Structured Requirements (Review Stage)
  const [extractedRequirements, setExtractedRequirements] = useState({
    title: "",
    department: "Engineering",
    location: "Remote",
    type: "Full-time",
    experienceLevel: "Mid-Level",
    requiredExperience: "",
    educationRequirements: "",
    salaryRange: "$130,000 - $165,000",
    requiredSkills: [],
    preferredSkills: [],
    programmingLanguages: [],
    frameworksAndTechnologies: [],
    responsibilities: [],
    certifications: [],
    otherRequirements: [],
    formattedDescription: ""
  });

  // Inputs for adding new tags during review
  const [newReqSkillInput, setNewReqSkillInput] = useState("");
  const [newPrefSkillInput, setNewPrefSkillInput] = useState("");
  const [newLangInput, setNewLangInput] = useState("");
  const [newTechInput, setNewTechInput] = useState("");
  const [newRespInput, setNewRespInput] = useState("");

  // Edit Existing Job State
  const [editingJob, setEditingJob] = useState(null);
  const [editSuccessMessage, setEditSuccessMessage] = useState(null);

  // Find Candidates Tab State
  const [findCandidateJobId, setFindCandidateJobId] = useState(currentJobs[0]?.id || "");

  // Settings State
  const [settingsAutoScreen, setSettingsAutoScreen] = useState(true);
  const [settingsNotifyEmail, setSettingsNotifyEmail] = useState(true);
  const [settingsMinScore, setSettingsMinScore] = useState(50);
  const [settingsSaved, setSettingsSaved] = useState(false);

  // Synchronize candidate job selector if jobs change
  useEffect(() => {
    if (!findCandidateJobId && currentJobs.length > 0) {
      setFindCandidateJobId(currentJobs[0].id);
    }
  }, [currentJobs, findCandidateJobId]);

  // Logo upload
  const handleLogoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result;
      onUpdateProfile({
        ...profile,
        avatar: dataUrl
      });
    };
    reader.readAsDataURL(file);
  };

  // Step 1: Run AI Job Analysis on draft description
  const handleRunAIJobAnalysis = async (e) => {
    if (e) e.preventDefault();
    if (!draftDescription.trim()) {
      setAnalysisError("Please provide a job description or outline for AI analysis.");
      return;
    }

    setIsAnalyzingJob(true);
    setAnalysisError(null);

    try {
      const res = await analyzeJobDescriptionAPI(
        draftDescription.trim(),
        draftTitle.trim(),
        draftDepartment.trim()
      );

      if (!res.success || !res.analysis) {
        throw new Error(res.error || "Failed to analyze job description.");
      }

      const a = res.analysis;
      setExtractedRequirements({
        title: a.title || draftTitle.trim() || "Software Engineer",
        department: draftDepartment.trim() || "Engineering",
        location: a.location || draftLocation.trim() || "Remote",
        type: a.employmentType || draftType || "Full-time",
        experienceLevel: a.requiredExperience || "Mid-Level",
        requiredExperience: a.requiredExperience || "Mid-Level (2-4 years)",
        educationRequirements: a.educationRequirements || "BS in Computer Science, STEM, or equivalent experience",
        salaryRange: draftSalary.trim() || "$130,000 - $165,000",
        requiredSkills: Array.isArray(a.requiredSkills) ? a.requiredSkills : [],
        preferredSkills: Array.isArray(a.preferredSkills) ? a.preferredSkills : [],
        programmingLanguages: Array.isArray(a.programmingLanguages) ? a.programmingLanguages : [],
        frameworksAndTechnologies: Array.isArray(a.frameworksAndTechnologies) ? a.frameworksAndTechnologies : [],
        responsibilities: Array.isArray(a.responsibilities) ? a.responsibilities : [],
        certifications: Array.isArray(a.certifications) ? a.certifications : [],
        otherRequirements: Array.isArray(a.otherRequirements) ? a.otherRequirements : [],
        formattedDescription: a.formattedDescription || draftDescription.trim()
      });

      setPostJobStep("review");
    } catch (err) {
      setAnalysisError(`AI Job Analysis error: ${err.message}`);
    } finally {
      setIsAnalyzingJob(false);
    }
  };

  // Step 2: Save and Publish Job
  const handleSaveAndPublishJob = async () => {
    if (!extractedRequirements.title.trim()) {
      setAnalysisError("Position title is required.");
      return;
    }

    try {
      const newJobPayload = {
        title: extractedRequirements.title.trim(),
        company: profile.company || "Enterprise Partner",
        department: extractedRequirements.department.trim() || "Engineering",
        location: extractedRequirements.location.trim() || "Remote",
        type: extractedRequirements.type || "Full-time",
        experienceLevel: extractedRequirements.experienceLevel || "Mid-Level",
        requiredExperience: extractedRequirements.requiredExperience || "",
        educationRequirements: extractedRequirements.educationRequirements || "",
        salaryRange: extractedRequirements.salaryRange.trim() || "$130,000 - $165,000",
        requiredSkills: extractedRequirements.requiredSkills,
        preferredSkills: extractedRequirements.preferredSkills,
        programmingLanguages: extractedRequirements.programmingLanguages,
        frameworksAndTechnologies: extractedRequirements.frameworksAndTechnologies,
        responsibilities: extractedRequirements.responsibilities,
        certifications: extractedRequirements.certifications,
        otherRequirements: extractedRequirements.otherRequirements,
        description: extractedRequirements.formattedDescription || draftDescription.trim(),
        employerId: profile.id || "employer-1"
      };

      const res = await createJobAPI(newJobPayload);
      if (res.success && res.job) {
        onAddJob(res.job);
        setPublishSuccess(true);
        setTimeout(() => {
          setPublishSuccess(false);
          setPostJobStep("input");
          setDraftTitle("");
          setDraftDescription("");
          setActiveTab("my-jobs");
        }, 1200);
      } else {
        setAnalysisError(res.error || "Failed to save job to persistent storage.");
      }
    } catch (err) {
      setAnalysisError("Failed to publish requisition: " + err.message);
    }
  };

  // Handle Editing an existing job
  const handleSaveEditJob = async (e) => {
    e.preventDefault();
    if (!editingJob) return;

    try {
      const res = await updateJobAPI(editingJob.id, editingJob);
      if (res.success && res.job) {
        if (onUpdateJob) onUpdateJob(res.job);
        setEditSuccessMessage("Requisition updated successfully.");
        setTimeout(() => {
          setEditSuccessMessage(null);
          setEditingJob(null);
        }, 1000);
      } else {
        setEditSuccessMessage("Failed to update requisition: " + (res.error || "Unknown error"));
      }
    } catch (err) {
      setEditSuccessMessage("Failed to update requisition: " + err.message);
    }
  };

  // Handle Deleting a job
  const handleDeleteJobClick = async (jobId) => {
    try {
      const res = await deleteJobAPI(jobId);
      if (res.success) {
        if (onDeleteJob) onDeleteJob(jobId);
      }
    } catch (err) {
      console.error("Failed to delete requisition:", err);
    }
  };

  // Filtered applicants
  const filteredApplicants = currentApplications.filter((app) => {
    if (selectedJobFilter !== "All" && app.jobId !== selectedJobFilter) return false;
    if (applicantStatusFilter !== "All") {
      const normAppStatus = (app.status || "").toUpperCase().replace(/[\s_]+/g, "");
      const normFilter = applicantStatusFilter.toUpperCase().replace(/[\s_]+/g, "");
      if (normAppStatus !== normFilter) return false;
    }
    return true;
  });

  const topRankedCandidate =
    currentApplications.length > 0
      ? [...currentApplications].sort((a, b) => b.matchPercentage - a.matchPercentage)[0]
      : null;

  // Selected job for candidate recommendations
  const activeCandidateJob = currentJobs.find((j) => j.id === findCandidateJobId) || currentJobs[0];

  // Candidates for Find Candidates tab: candidate snapshots evaluated for this job
  const matchingApplicantsForJob = currentApplications
    .filter((a) => !activeCandidateJob || a.jobId === activeCandidateJob.id)
    .sort((a, b) => b.matchPercentage - a.matchPercentage);

  // Tab definitions matching Workflow 3 requirements
  const tabOptions = [
    {
      id: "overview",
      label: "Overview",
      icon: LayoutDashboard,
      badge: null
    },
    {
      id: "my-jobs",
      label: "My Jobs",
      icon: Briefcase,
      badge: currentJobs.length > 0 ? `${currentJobs.length}` : null
    },
    {
      id: "applicants",
      label: "Applicants",
      icon: Users,
      badge: currentApplications.length > 0 ? `${currentApplications.length}` : null
    },
    {
      id: "find-candidates",
      label: "Find Candidates",
      icon: Sparkles,
      badge: null
    },
    {
      id: "company",
      label: "Company Profile",
      icon: Building2,
      badge: null
    },
    {
      id: "settings",
      label: "Settings",
      icon: Settings,
      badge: null
    }
  ];

  const currentTabObj = tabOptions.find((t) => t.id === activeTab) || (activeTab === "post-job" ? { id: "post-job", label: "Post a Job" } : tabOptions[0]);

  const handleSelectTab = (tabId) => {
    setActiveTab(tabId);
    setMobileDrawerOpen(false);
  };

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 lg:py-8 space-y-4 sm:space-y-6 bg-[#F6F2E9] text-[#292929] overflow-hidden">
      {/* Corporate Employer Header Banner */}
      <div className="flex items-center justify-between pb-1">
        <div className="flex items-center gap-3 min-w-0">
          <div className="md:hidden">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              className="p-1.5 border border-[#E8E0D2] rounded-xl text-[#292929] bg-white hover:bg-[#E8E0D2] cursor-pointer shadow-sm"
              aria-label="Open portal navigation"
            >
              <Menu className="w-4 h-4" />
            </button>
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono uppercase bg-[#783B46]/10 text-[#783B46] border border-[#783B46]/20 px-2 py-0.5 rounded-full font-bold">
                Employer Hub
              </span>
              <span className="text-[#5E5B54]/40">·</span>
              <span className="text-xs text-[#5E5B54] truncate font-medium">{profile.company || "Enterprise Talent Hub"}</span>
            </div>
            <h1 className="font-serif text-lg sm:text-xl font-bold text-[#243247] tracking-tight truncate mt-0.5">
              {currentTabObj.label}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {onNavigateHome && (
            <BackButton onClick={onNavigateHome}>
              Back to Home
            </BackButton>
          )}

          <button
            type="button"
            onClick={() => {
              setPostJobStep("input");
              setActiveTab("post-job");
            }}
            className="px-4 py-2 bg-[#783B46] hover:bg-[#622e37] text-white rounded-xl text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 shadow-[0_4px_12px_rgba(120,59,70,0.25)] hover:shadow-[0_6px_16px_rgba(120,59,70,0.35)]"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Post a Job</span>
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div className="fixed inset-0 bg-[#292929]/40 backdrop-blur-2xs" onClick={() => setMobileDrawerOpen(false)} />
          <div className="relative w-72 max-w-[80vw] bg-[#F6F2E9] h-full shadow-xl flex flex-col z-10 border-r border-[#E8E0D2]">
            <div className="p-4 border-b border-[#E8E0D2] bg-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-md bg-[#243247] text-[#F6F2E9] flex items-center justify-center font-serif text-[11px] font-bold border border-[#B59A63]/30">
                  J.
                </span>
                <span className="font-bold text-xs text-[#243247] uppercase tracking-wider">Employer Hub</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                className="p-1 rounded-lg text-[#5E5B54] hover:text-[#243247] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 space-y-1.5 flex-1 overflow-y-auto">
              <div className="pb-2">
                <button
                  type="button"
                  onClick={() => {
                    setPostJobStep("input");
                    setActiveTab("post-job");
                    setMobileDrawerOpen(false);
                  }}
                  className="w-full py-2.5 px-3 bg-[#783B46] hover:bg-[#622e37] text-white rounded-xl text-xs font-semibold transition-all cursor-pointer flex items-center justify-center gap-2 shadow-sm"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Post a Job</span>
                </button>
              </div>

              {tabOptions.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => handleSelectTab(tab.id)}
                    className={`w-full flex items-center justify-between p-2.5 rounded-xl text-xs font-medium transition-all text-left cursor-pointer ${
                      isActive
                        ? "bg-[#243247] text-white font-semibold shadow-sm"
                        : "text-[#292929] hover:bg-white"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Icon className={`w-4 h-4 shrink-0 ${isActive ? "text-[#B59A63]" : "text-[#5E5B54]"}`} />
                      <span className="truncate">{tab.label}</span>
                    </div>
                    {tab.badge && (
                      <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full shrink-0 ${isActive ? "bg-white/20 text-white font-bold" : "bg-[#E8E0D2] text-[#243247]"}`}>
                        {tab.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Main Workspace Layout */}
      <div className="flex flex-col md:flex-row gap-4 lg:gap-6 items-start">
        {/* Desktop Navigation Sidebar */}
        <aside className={`hidden md:flex flex-col shrink-0 transition-all duration-200 ${sidebarCollapsed ? "w-14" : "w-48 lg:w-56"}`}>
          <div className="w-full bg-white border border-[#E8E0D2] rounded-[18px] p-3 space-y-2.5 shadow-[0_8px_24px_rgba(36,50,71,0.06)]">
            <div className="flex items-center justify-between px-2 py-1 border-b border-[#E8E0D2] pb-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-6 h-6 rounded-md bg-[#243247] text-[#F6F2E9] flex items-center justify-center font-serif text-[11px] font-bold border border-[#B59A63]/30 shrink-0 shadow-2xs">
                  J.
                </div>
                {!sidebarCollapsed && (
                  <span className="text-[10px] font-bold text-[#243247] uppercase tracking-wider truncate">
                    Employer Hub
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
                className="p-1 text-[#5E5B54] hover:text-[#243247] rounded-md hover:bg-[#E8E0D2] transition-colors ml-auto cursor-pointer"
                title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              >
                {sidebarCollapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
              </button>
            </div>

            {/* Primary Action Button: Post a Job */}
            <div className="pt-0.5 pb-1">
              <button
                type="button"
                onClick={() => {
                  setPostJobStep("input");
                  setActiveTab("post-job");
                }}
                className={`w-full py-2.5 px-3 bg-[#783B46] hover:bg-[#622e37] text-white rounded-xl text-xs font-semibold transition-all cursor-pointer flex items-center justify-center gap-2 shadow-[0_4px_12px_rgba(120,59,70,0.25)] hover:shadow-[0_6px_16px_rgba(120,59,70,0.35)] ${
                  activeTab === "post-job" ? "ring-2 ring-[#B59A63]" : ""
                }`}
                title="Post a Job"
              >
                <Plus className="w-3.5 h-3.5 text-white" />
                {!sidebarCollapsed && <span>Post a Job</span>}
              </button>
            </div>

            <nav className="space-y-1">
              {tabOptions.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    title={tab.label}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs transition-all cursor-pointer text-left ${
                      isActive
                        ? "bg-[#243247] text-white font-semibold shadow-[0_4px_12px_rgba(36,50,71,0.2)]"
                        : "text-[#292929] hover:bg-[#F6F2E9] hover:text-[#243247]"
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${isActive ? "text-[#B59A63]" : "text-[#5E5B54]"}`} />
                    {!sidebarCollapsed && (
                      <div className="flex-1 flex items-center justify-between min-w-0">
                        <span className="truncate">{tab.label}</span>
                        {tab.badge && (
                          <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full shrink-0 ml-1.5 ${isActive ? "bg-white/20 text-white font-bold" : "bg-[#E8E0D2] text-[#243247] font-semibold"}`}>
                            {tab.badge}
                          </span>
                        )}
                      </div>
                    )}
                  </button>
                );
              })}
            </nav>

            {!sidebarCollapsed && (
              <div className="pt-2.5 border-t border-[#E8E0D2] text-[11px] text-[#5E5B54] px-2 space-y-1">
                <div className="flex justify-between">
                  <span>Requisitions:</span>
                  <span className="font-mono font-bold text-[#243247]">{currentJobs.length}</span>
                </div>
                <div className="flex justify-between">
                  <span>Applicants:</span>
                  <span className="font-mono font-bold text-[#243247]">{currentApplications.length}</span>
                </div>
              </div>
            )}
          </div>
        </aside>

        {/* Dashboard Content Container */}
        <main className="flex-1 min-w-0 w-full space-y-5">
          {/* ======================================================== */}
          {/* TAB 1: OVERVIEW                                          */}
          {/* ======================================================== */}
          {activeTab === "overview" && (
            <div className="space-y-5">
              {/* Metrics KPI Cards with 18px corners & 3D shadow lift */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
                <div className="border border-[#E8E0D2] rounded-[18px] p-4 sm:p-5 bg-white space-y-1.5 shadow-[0_8px_24px_rgba(36,50,71,0.06)] hover:-translate-y-0.5 hover:shadow-[0_12px_28px_rgba(36,50,71,0.1)] transition-all duration-200">
                  <div className="flex items-center justify-between text-[#5E5B54]">
                    <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#5E5B54]">Active Jobs</span>
                    <Briefcase className="w-4 h-4 text-[#783B46]" />
                  </div>
                  <div className="text-xl sm:text-2xl font-bold font-mono text-[#243247]">{currentJobs.length}</div>
                  <div className="text-[11px] text-[#5E5B54]">Live on candidate directory</div>
                </div>

                <div className="border border-[#E8E0D2] rounded-[18px] p-4 sm:p-5 bg-white space-y-1.5 shadow-[0_8px_24px_rgba(36,50,71,0.06)] hover:-translate-y-0.5 hover:shadow-[0_12px_28px_rgba(36,50,71,0.1)] transition-all duration-200">
                  <div className="flex items-center justify-between text-[#5E5B54]">
                    <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#5E5B54]">Applicants</span>
                    <Users className="w-4 h-4 text-[#243247]" />
                  </div>
                  <div className="text-xl sm:text-2xl font-bold font-mono text-[#243247]">{currentApplications.length}</div>
                  <div className="text-[11px] text-[#5E5B54]">Total CV submissions</div>
                </div>

                <div className="border border-[#E8E0D2] rounded-[18px] p-4 sm:p-5 bg-white space-y-1.5 shadow-[0_8px_24px_rgba(36,50,71,0.06)] hover:-translate-y-0.5 hover:shadow-[0_12px_28px_rgba(36,50,71,0.1)] transition-all duration-200">
                  <div className="flex items-center justify-between text-[#5E5B54]">
                    <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#5E5B54]">Top Match Fit</span>
                    <Sparkles className="w-4 h-4 text-[#B59A63]" />
                  </div>
                  <div className="text-xl sm:text-2xl font-bold font-mono text-[#783B46]">
                    {topRankedCandidate ? `${topRankedCandidate.matchPercentage}%` : "—"}
                  </div>
                  <div className="text-[11px] text-[#5E5B54]">Highest compatibility score</div>
                </div>

                <div className="border border-[#E8E0D2] rounded-[18px] p-4 sm:p-5 bg-white space-y-1.5 shadow-[0_8px_24px_rgba(36,50,71,0.06)] hover:-translate-y-0.5 hover:shadow-[0_12px_28px_rgba(36,50,71,0.1)] transition-all duration-200">
                  <div className="flex items-center justify-between text-[#5E5B54]">
                    <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#5E5B54]">Pending Review</span>
                    <Clock className="w-4 h-4 text-[#783B46]" />
                  </div>
                  <div className="text-xl sm:text-2xl font-bold font-mono text-[#243247]">
                    {currentApplications.filter((a) => (a.status || "").toLowerCase().includes("applied") || (a.status || "").toLowerCase().includes("review")).length}
                  </div>
                  <div className="text-[11px] text-[#5E5B54]">Awaiting recruiter action</div>
                </div>
              </div>

              {/* Primary Action Card: Post a Job */}
              <div className="border border-[#E8E0D2] bg-white p-5 sm:p-6 rounded-[18px] flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[0_8px_24px_rgba(36,50,71,0.06)] hover:shadow-[0_12px_28px_rgba(36,50,71,0.09)] transition-all">
                <div className="space-y-1">
                  <h3 className="font-serif font-bold text-[#243247] text-base sm:text-lg">Create New Job Requisition</h3>
                  <p className="text-xs text-[#5E5B54] max-w-xl leading-relaxed">
                    Publish openings with structured competency requirements to automatically evaluate candidate compatibility.
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setPostJobStep("input");
                      setActiveTab("post-job");
                    }}
                    className="px-5 py-2.5 bg-[#783B46] hover:bg-[#622e37] text-white text-xs font-semibold rounded-xl cursor-pointer shadow-[0_4px_12px_rgba(120,59,70,0.25)] hover:shadow-[0_6px_16px_rgba(120,59,70,0.35)] transition-all flex items-center gap-2"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Post a Job</span>
                  </button>
                </div>
              </div>

              {/* Spotlight Top Candidate */}
              {topRankedCandidate && (
                <div className="border border-[#E8E0D2] rounded-[18px] p-5 sm:p-6 bg-white space-y-3.5 shadow-[0_8px_24px_rgba(36,50,71,0.06)] hover:shadow-[0_12px_28px_rgba(36,50,71,0.09)] transition-all">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-[#E8E0D2] pb-3">
                    <div className="flex items-center gap-2.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#783B46]" />
                      <span className="font-serif text-sm font-bold text-[#243247]">
                        Top Compatibility Match: {topRankedCandidate.candidateName}
                      </span>
                    </div>
                    <span className="text-xs font-mono font-bold text-[#783B46] bg-[#783B46]/10 px-3 py-1 rounded-full border border-[#783B46]/20">
                      {topRankedCandidate.matchPercentage}% Calibrated Fit
                    </span>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
                    <div className="space-y-1.5 min-w-0 flex-1">
                      <div className="text-[#243247] font-semibold text-sm">{topRankedCandidate.jobTitle}</div>
                      <div className="text-[#5E5B54] text-[11px]">
                        CV Document: <span className="font-mono text-[#243247] font-medium">{topRankedCandidate.uploadedFileName || "Candidate_CV.pdf"}</span>
                      </div>
                      <p className="text-[#5E5B54] text-xs leading-relaxed max-w-2xl bg-[#F6F2E9]/60 p-3 rounded-xl border border-[#E8E0D2]">
                        {topRankedCandidate.matchRationale}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => onViewCandidateCV(topRankedCandidate)}
                      className="px-4 py-2 bg-[#243247] hover:bg-[#192434] text-white font-semibold text-xs rounded-xl cursor-pointer shrink-0 transition-colors shadow-2xs"
                    >
                      Inspect Candidate CV →
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ======================================================== */}
          {/* TAB 2: MY JOBS                                           */}
          {/* ======================================================== */}
          {activeTab === "my-jobs" && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-[#E8E0D2] pb-2">
                <div>
                  <h2 className="text-base sm:text-lg font-serif font-bold text-[#243247]">
                    My Job Requisitions ({currentJobs.length})
                  </h2>
                  <p className="text-xs text-[#5E5B54] mt-0.5">
                    Manage active postings, edit structured requirements, review applicants, or adjust statuses.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setPostJobStep("input");
                    setActiveTab("post-job");
                  }}
                  className="self-start sm:self-auto px-4 py-2 bg-[#783B46] hover:bg-[#622e37] text-white text-xs font-semibold rounded-xl transition-all cursor-pointer flex items-center gap-1.5 shadow-[0_4px_12px_rgba(120,59,70,0.25)]"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Post New Requisition</span>
                </button>
              </div>

              {currentJobs.length === 0 ? (
                <div className="border border-[#E8E0D2] rounded-[18px] p-8 sm:p-10 bg-white text-center space-y-3 shadow-[0_8px_24px_rgba(36,50,71,0.06)]">
                  <Briefcase className="w-8 h-8 text-[#B59A63] mx-auto" />
                  <h3 className="font-serif text-base font-bold text-[#243247]">No Job Requisitions Published</h3>
                  <p className="text-xs text-[#5E5B54] max-w-sm mx-auto">
                    Publish your first requisition with automated AI requirements analysis to receive matched candidates.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setPostJobStep("input");
                      setActiveTab("post-job");
                    }}
                    className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 bg-[#783B46] hover:bg-[#622e37] text-white text-xs font-semibold rounded-xl cursor-pointer shadow-sm transition-all"
                  >
                    <PlusCircle className="w-4 h-4" />
                    <span>Create Requisition</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-3.5">
                  {currentJobs.map((job) => {
                    const jobApplicants = currentApplications.filter((a) => a.jobId === job.id);
                    return (
                      <div
                        key={job.id}
                        className="border border-[#E8E0D2] hover:border-[#B59A63] rounded-[18px] p-5 bg-white space-y-3.5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_28px_rgba(36,50,71,0.1)] shadow-[0_8px_24px_rgba(36,50,71,0.06)]"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3.5">
                          <div className="min-w-0 flex-1 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2.5">
                              <h3 className="font-serif font-bold text-[#243247] text-base truncate">{job.title}</h3>
                              <span
                                className={`text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full border ${
                                  job.status === "active"
                                    ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                                    : "bg-[#F6F2E9] text-[#5E5B54] border-[#E8E0D2]"
                                }`}
                              >
                                {job.status}
                              </span>
                              <span className="text-[10px] font-mono bg-[#243247]/10 text-[#243247] border border-[#243247]/20 px-2 py-0.5 rounded-md font-semibold">
                                {job.type || "Full-time"}
                              </span>
                            </div>

                            <div className="text-xs text-[#5E5B54] flex flex-wrap items-center gap-2">
                              <span className="font-medium text-[#243247]">{job.department}</span>
                              <span className="text-[#D4CAB8]">·</span>
                              <span>{job.location}</span>
                              <span className="text-[#D4CAB8]">·</span>
                              <span className="font-mono font-semibold text-[#243247]">{job.salaryRange}</span>
                              <span className="text-[#D4CAB8]">·</span>
                              <span className="text-[11px] text-[#5E5B54] font-mono">ID: {job.id}</span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedJobFilter(job.id);
                                setActiveTab("applicants");
                              }}
                              className="px-3.5 py-1.5 bg-[#783B46]/10 hover:bg-[#783B46]/20 text-[#783B46] border border-[#783B46]/20 rounded-xl text-xs font-semibold cursor-pointer transition-colors"
                            >
                              View {jobApplicants.length} Applicants
                            </button>

                            <button
                              type="button"
                              onClick={() => setEditingJob({ ...job })}
                              className="p-1.5 border border-[#E8E0D2] hover:border-[#243247] text-[#5E5B54] hover:text-[#243247] rounded-lg cursor-pointer transition-colors"
                              title="Edit Requisition"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>

                            <button
                              type="button"
                              onClick={() => onUpdateJobStatus(job.id, job.status === "active" ? "closed" : "active")}
                              className="px-3 py-1.5 text-xs border border-[#E8E0D2] hover:bg-[#F6F2E9] text-[#243247] rounded-lg cursor-pointer font-medium transition-colors"
                            >
                              {job.status === "active" ? "Close" : "Reopen"}
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDeleteJobClick(job.id)}
                              className="p-1.5 border border-rose-200 hover:bg-rose-50 text-rose-600 rounded-lg cursor-pointer transition-colors"
                              title="Delete Requisition"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Structured Core Requirements Preview */}
                        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#E8E0D2] text-xs">
                          <span className="text-[10px] font-bold text-[#5E5B54] uppercase tracking-wider mr-1">
                            Required Skills:
                          </span>
                          {(job.requiredSkills || []).map((s) => (
                            <span
                              key={s}
                              className="text-[11px] px-2.5 py-0.5 rounded-md bg-[#F6F2E9] text-[#243247] border border-[#E8E0D2] font-medium"
                            >
                              {s}
                            </span>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ======================================================== */}
          {/* TAB 3: POST A JOB (WITH AI JOB ANALYSIS)                 */}
          {/* ======================================================== */}
          {activeTab === "post-job" && (
            <div className="max-w-3xl mx-auto space-y-5">
              {publishSuccess && (
                <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-900 flex items-center gap-2.5 shadow-xs">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span className="font-semibold">Requisition published successfully with structured AI requirements!</span>
                </div>
              )}

              {/* Step Navigation Pill */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-[#E8E0D2] rounded-2xl p-4 sm:p-5 shadow-[0_8px_24px_rgba(36,50,71,0.06)]">
                <div className="space-y-0.5">
                  <span className="text-[10px] uppercase font-bold tracking-widest text-[#B59A63]">Requisition Builder</span>
                  <h2 className="text-base font-serif font-bold text-[#243247]">
                    {postJobStep === "input" ? "Step 1: Enter Job Outline & Run AI Analysis" : "Step 2: Review & Refine Requirements"}
                  </h2>
                  <p className="text-xs text-[#5E5B54]">
                    {postJobStep === "input"
                      ? "Paste raw job descriptions or requirements. AI will extract structured skills and criteria."
                      : "Fine-tune the extracted responsibilities, required skills, and compensation before saving."}
                  </p>
                </div>

                <div className="flex items-center gap-2 text-xs font-medium shrink-0">
                  <span className={`px-3 py-1.5 rounded-lg transition-all ${postJobStep === "input" ? "bg-[#243247] text-white font-bold shadow-xs" : "bg-[#F6F2E9] text-[#5E5B54] border border-[#E8E0D2]"}`}>
                    1. Outline
                  </span>
                  <span className="text-[#B59A63]">→</span>
                  <span className={`px-3 py-1.5 rounded-lg transition-all ${postJobStep === "review" ? "bg-[#783B46] text-white font-bold shadow-xs" : "bg-[#F6F2E9] text-[#5E5B54] border border-[#E8E0D2]"}`}>
                    2. Review & Publish
                  </span>
                </div>
              </div>

              {analysisError && (
                <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{analysisError}</span>
                </div>
              )}

              {/* STEP 1: INPUT DESCRIPTION */}
              {postJobStep === "input" && (
                <form onSubmit={handleRunAIJobAnalysis} className="dashboard-card border border-[#E8E0D2] rounded-2xl p-6 sm:p-7 bg-white space-y-5 text-xs shadow-[0_8px_24px_rgba(36,50,71,0.06)]">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#243247] uppercase tracking-wider mb-1.5">
                      Position Title (Optional hint)
                    </label>
                    <input
                      type="text"
                      value={draftTitle}
                      onChange={(e) => setDraftTitle(e.target.value)}
                      placeholder="e.g. Senior Full-Stack Cloud Engineer"
                      className="w-full px-3.5 py-2.5 text-xs bg-[#F6F2E9]/40 border border-[#E8E0D2] rounded-xl focus:border-[#783B46] focus:bg-white focus:outline-hidden transition-all"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-[11px] font-semibold text-[#243247] uppercase tracking-wider mb-1.5">
                        Department
                      </label>
                      <input
                        type="text"
                        value={draftDepartment}
                        onChange={(e) => setDraftDepartment(e.target.value)}
                        placeholder="e.g. Platform Infrastructure"
                        className="w-full px-3.5 py-2.5 text-xs bg-[#F6F2E9]/40 border border-[#E8E0D2] rounded-xl focus:border-[#783B46] focus:bg-white focus:outline-hidden transition-all"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-[#243247] uppercase tracking-wider mb-1.5">
                        Location / Arrangement
                      </label>
                      <input
                        type="text"
                        value={draftLocation}
                        onChange={(e) => setDraftLocation(e.target.value)}
                        placeholder="e.g. San Francisco, CA (Hybrid)"
                        className="w-full px-3.5 py-2.5 text-xs bg-[#F6F2E9]/40 border border-[#E8E0D2] rounded-xl focus:border-[#783B46] focus:bg-white focus:outline-hidden transition-all"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-[11px] font-semibold text-[#243247] uppercase tracking-wider">
                        Job Description / Requirements Outline *
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setDraftTitle("Senior Distributed Systems Engineer");
                          setDraftDepartment("Cloud Core");
                          setDraftLocation("Remote / US");
                          setDraftDescription(
`We are seeking a Senior Distributed Systems Engineer to scale our real-time matching services.

Responsibilities:
- Architect and operate microservices handling high-throughput event processing.
- Build reliable REST and gRPC API interfaces with automated end-to-end testing.
- Partner with infrastructure teams to manage containerized deployments on Kubernetes.
- Conduct thorough peer code reviews and optimize database query latency.

Required Skills & Qualifications:
- 4+ years of professional software engineering experience.
- Strong proficiency in Go (Golang) or TypeScript/Node.js.
- Extensive experience with Docker, Kubernetes, and AWS cloud services.
- Solid background in PostgreSQL database optimization and Redis caching.
- Bachelor's degree in Computer Science or equivalent practical STEM experience.

Preferred Qualifications:
- Experience with Kafka streaming architectures and Terraform infrastructure-as-code.
- Familiarity with CI/CD automation pipelines.`
                          );
                        }}
                        className="text-[11px] text-[#783B46] hover:text-[#5E2B35] font-semibold transition-colors cursor-pointer"
                      >
                        Insert Sample Tech Spec
                      </button>
                    </div>

                    <textarea
                      rows={10}
                      required
                      value={draftDescription}
                      onChange={(e) => setDraftDescription(e.target.value)}
                      placeholder="Paste your unformatted job description, responsibilities, and required qualifications here..."
                      className="w-full p-3.5 text-xs bg-[#F6F2E9]/40 border border-[#E8E0D2] rounded-xl focus:border-[#783B46] focus:bg-white focus:outline-hidden leading-relaxed font-sans transition-all"
                    />
                  </div>

                  <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-[#E8E0D2]">
                    <span className="text-[11px] text-[#5E5B54]">
                      AI analyzes skills, frameworks, languages, experience, and education.
                    </span>

                    <button
                      type="submit"
                      disabled={isAnalyzingJob || !draftDescription.trim()}
                      className="px-6 py-2.5 bg-[#783B46] hover:bg-[#5E2B35] disabled:opacity-50 text-white font-semibold rounded-xl transition-all cursor-pointer flex items-center justify-center gap-2 shadow-[0_4px_12px_rgba(120,59,70,0.25)] hover:shadow-[0_6px_16px_rgba(120,59,70,0.32)] active:scale-98"
                    >
                      {isAnalyzingJob ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Analyzing Requisition with AI...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-4 h-4" />
                          <span>Run AI Job Analysis →</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              )}

              {/* STEP 2: REVIEW & EDIT EXTRACTED REQUIREMENTS */}
              {postJobStep === "review" && (
                <div className="dashboard-card border border-[#E8E0D2] rounded-2xl p-6 sm:p-7 bg-white space-y-5 text-xs shadow-[0_8px_24px_rgba(36,50,71,0.06)]">
                  <div className="bg-[#F6F2E9] border border-[#E8E0D2] rounded-xl p-3.5 flex items-start gap-3">
                    <Sparkles className="w-4 h-4 text-[#783B46] shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold text-[#243247] block text-xs">
                        AI Job Analysis Complete — Review & Edit
                      </span>
                      <p className="text-[11px] text-[#5E5B54]">
                        Review the extracted parameters below. You can add, edit, or remove skills, responsibilities,
                        and qualifications before publishing.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-[11px] font-semibold text-[#243247] uppercase tracking-wider mb-1.5">
                        Position Title *
                      </label>
                      <input
                        type="text"
                        value={extractedRequirements.title}
                        onChange={(e) => setExtractedRequirements({ ...extractedRequirements, title: e.target.value })}
                        className="w-full px-3 py-2 text-xs bg-[#F6F2E9]/40 border border-[#E8E0D2] rounded-xl focus:border-[#783B46] focus:bg-white focus:outline-hidden transition-all"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-[#243247] uppercase tracking-wider mb-1.5">
                        Department
                      </label>
                      <input
                        type="text"
                        value={extractedRequirements.department}
                        onChange={(e) => setExtractedRequirements({ ...extractedRequirements, department: e.target.value })}
                        className="w-full px-3 py-2 text-xs bg-[#F6F2E9]/40 border border-[#E8E0D2] rounded-xl focus:border-[#783B46] focus:bg-white focus:outline-hidden transition-all"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-[#243247] uppercase tracking-wider mb-1.5">
                        Location / Model
                      </label>
                      <input
                        type="text"
                        value={extractedRequirements.location}
                        onChange={(e) => setExtractedRequirements({ ...extractedRequirements, location: e.target.value })}
                        className="w-full px-3 py-2 text-xs bg-[#F6F2E9]/40 border border-[#E8E0D2] rounded-xl focus:border-[#783B46] focus:bg-white focus:outline-hidden transition-all"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-[#243247] uppercase tracking-wider mb-1.5">
                        Compensation Band
                      </label>
                      <input
                        type="text"
                        value={extractedRequirements.salaryRange}
                        onChange={(e) => setExtractedRequirements({ ...extractedRequirements, salaryRange: e.target.value })}
                        className="w-full px-3 py-2 text-xs bg-[#F6F2E9]/40 border border-[#E8E0D2] rounded-xl focus:border-[#783B46] focus:bg-white focus:outline-hidden transition-all font-mono"
                      />
                    </div>
                  </div>

                  {/* Required Skills (50% Weight) */}
                  <div className="space-y-2 border-t border-[#E8E0D2] pt-4">
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] font-bold text-[#243247] uppercase tracking-wider flex items-center gap-1.5">
                        <Wrench className="w-3.5 h-3.5 text-[#783B46]" />
                        <span>Required Core Skills ({extractedRequirements.requiredSkills.length})</span>
                      </label>
                      <span className="text-[10px] font-mono text-[#783B46] font-semibold">50% Matching Weight</span>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {extractedRequirements.requiredSkills.map((skill, index) => (
                        <span
                          key={index}
                          className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#F6F2E9] text-[#243247] border border-[#E8E0D2] rounded-lg text-xs font-medium"
                        >
                          <span>{skill}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setExtractedRequirements({
                                ...extractedRequirements,
                                requiredSkills: extractedRequirements.requiredSkills.filter((_, i) => i !== index)
                              })
                            }
                            className="text-[#783B46] hover:text-[#5E2B35] font-bold cursor-pointer"
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>

                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={newReqSkillInput}
                        onChange={(e) => setNewReqSkillInput(e.target.value)}
                        placeholder="Add required skill (e.g. Docker, TypeScript)..."
                        className="flex-1 px-3 py-2 text-xs bg-[#F6F2E9]/40 border border-[#E8E0D2] rounded-xl focus:border-[#783B46] focus:bg-white focus:outline-hidden transition-all"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (newReqSkillInput.trim()) {
                            setExtractedRequirements({
                              ...extractedRequirements,
                              requiredSkills: [...extractedRequirements.requiredSkills, newReqSkillInput.trim()]
                            });
                            setNewReqSkillInput("");
                          }
                        }}
                        className="px-4 py-2 bg-[#243247] hover:bg-[#192434] text-white text-xs font-semibold rounded-xl cursor-pointer transition-colors"
                      >
                        Add
                      </button>
                    </div>
                  </div>

                  {/* Preferred Skills */}
                  <div className="space-y-2 border-t border-[#E8E0D2] pt-4">
                    <label className="text-[11px] font-bold text-[#243247] uppercase tracking-wider flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-[#5E5B54]" />
                      <span>Preferred / Bonus Skills ({extractedRequirements.preferredSkills.length})</span>
                    </label>

                    <div className="flex flex-wrap gap-1.5">
                      {extractedRequirements.preferredSkills.map((skill, index) => (
                        <span
                          key={index}
                          className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#F6F2E9] text-[#5E5B54] border border-[#E8E0D2] rounded-lg text-xs"
                        >
                          <span>{skill}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setExtractedRequirements({
                                ...extractedRequirements,
                                preferredSkills: extractedRequirements.preferredSkills.filter((_, i) => i !== index)
                              })
                            }
                            className="text-[#5E5B54] hover:text-[#243247] font-bold cursor-pointer"
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>

                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={newPrefSkillInput}
                        onChange={(e) => setNewPrefSkillInput(e.target.value)}
                        placeholder="Add preferred skill (e.g. Kafka, Redis)..."
                        className="flex-1 px-3 py-2 text-xs bg-[#F6F2E9]/40 border border-[#E8E0D2] rounded-xl focus:border-[#783B46] focus:bg-white focus:outline-hidden transition-all"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (newPrefSkillInput.trim()) {
                            setExtractedRequirements({
                              ...extractedRequirements,
                              preferredSkills: [...extractedRequirements.preferredSkills, newPrefSkillInput.trim()]
                            });
                            setNewPrefSkillInput("");
                          }
                        }}
                        className="px-4 py-2 bg-[#F6F2E9] hover:bg-[#E8E0D2] text-[#243247] border border-[#E8E0D2] text-xs font-semibold rounded-xl cursor-pointer transition-colors"
                      >
                        Add
                      </button>
                    </div>
                  </div>

                  {/* Experience & Education Requirements */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 border-t border-[#E8E0D2] pt-4">
                    <div>
                      <label className="block text-[11px] font-semibold text-[#243247] uppercase tracking-wider mb-1.5">
                        Experience Requirement (20% Weight)
                      </label>
                      <input
                        type="text"
                        value={extractedRequirements.requiredExperience}
                        onChange={(e) => setExtractedRequirements({ ...extractedRequirements, requiredExperience: e.target.value })}
                        placeholder="e.g. 3+ years in cloud systems / Entry-level accepted"
                        className="w-full px-3 py-2 text-xs bg-[#F6F2E9]/40 border border-[#E8E0D2] rounded-xl focus:border-[#783B46] focus:bg-white focus:outline-hidden transition-all"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-[#243247] uppercase tracking-wider mb-1.5">
                        Education Requirement (10% Weight)
                      </label>
                      <input
                        type="text"
                        value={extractedRequirements.educationRequirements}
                        onChange={(e) => setExtractedRequirements({ ...extractedRequirements, educationRequirements: e.target.value })}
                        placeholder="e.g. BS in Computer Science or STEM coursework"
                        className="w-full px-3 py-2 text-xs bg-[#F6F2E9]/40 border border-[#E8E0D2] rounded-xl focus:border-[#783B46] focus:bg-white focus:outline-hidden transition-all"
                      />
                    </div>
                  </div>

                  {/* Responsibilities list */}
                  <div className="space-y-2 border-t border-[#E8E0D2] pt-4">
                    <label className="block text-[11px] font-semibold text-[#243247] uppercase tracking-wider">
                      Core Responsibilities ({extractedRequirements.responsibilities.length})
                    </label>

                    <div className="space-y-1.5">
                      {extractedRequirements.responsibilities.map((resp, index) => (
                        <div key={index} className="flex items-start gap-2 bg-[#F6F2E9]/60 p-2.5 rounded-xl border border-[#E8E0D2]">
                          <span className="text-[#783B46] font-bold">•</span>
                          <span className="flex-1 text-[#243247] text-xs">{resp}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setExtractedRequirements({
                                ...extractedRequirements,
                                responsibilities: extractedRequirements.responsibilities.filter((_, i) => i !== index)
                              })
                            }
                            className="text-[#5E5B54] hover:text-[#783B46] text-xs font-bold cursor-pointer"
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>

                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={newRespInput}
                        onChange={(e) => setNewRespInput(e.target.value)}
                        placeholder="Add responsibility bullet..."
                        className="flex-1 px-3 py-2 text-xs bg-[#F6F2E9]/40 border border-[#E8E0D2] rounded-xl focus:border-[#783B46] focus:bg-white focus:outline-hidden transition-all"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (newRespInput.trim()) {
                            setExtractedRequirements({
                              ...extractedRequirements,
                              responsibilities: [...extractedRequirements.responsibilities, newRespInput.trim()]
                            });
                            setNewRespInput("");
                          }
                        }}
                        className="px-4 py-2 bg-[#243247] hover:bg-[#192434] text-white text-xs font-semibold rounded-xl cursor-pointer transition-colors"
                      >
                        Add
                      </button>
                    </div>
                  </div>

                  {/* Formatted Description */}
                  <div className="border-t border-[#E8E0D2] pt-4">
                    <label className="block text-[11px] font-semibold text-[#243247] uppercase tracking-wider mb-1.5">
                      Final Published Job Description
                    </label>
                    <textarea
                      rows={5}
                      value={extractedRequirements.formattedDescription}
                      onChange={(e) => setExtractedRequirements({ ...extractedRequirements, formattedDescription: e.target.value })}
                      className="w-full p-3 text-xs bg-[#F6F2E9]/40 border border-[#E8E0D2] rounded-xl focus:border-[#783B46] focus:bg-white focus:outline-hidden leading-relaxed transition-all"
                    />
                  </div>

                  {/* Action Buttons */}
                  <div className="pt-3 flex items-center justify-between border-t border-[#E8E0D2]">
                    <BackButton onClick={() => setPostJobStep("input")}>
                      Back to Draft
                    </BackButton>

                    <button
                      type="button"
                      onClick={handleSaveAndPublishJob}
                      className="px-6 py-2.5 bg-[#783B46] hover:bg-[#5E2B35] text-white text-xs font-semibold rounded-xl transition-all cursor-pointer shadow-[0_4px_12px_rgba(120,59,70,0.25)] hover:shadow-[0_6px_16px_rgba(120,59,70,0.32)] flex items-center gap-2 active:scale-98"
                    >
                      <Check className="w-4 h-4" />
                      <span>Save & Publish Requisition</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ======================================================== */}
          {/* TAB 4: APPLICANTS PIPELINE                               */}
          {/* ======================================================== */}
          {activeTab === "applicants" && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-[#E8E0D2] pb-2">
                <div>
                  <h2 className="font-serif text-base sm:text-lg font-bold text-[#243247]">
                    Candidate Applicants Pipeline ({filteredApplicants.length})
                  </h2>
                  <p className="text-xs text-[#5E5B54] mt-0.5">
                    Evaluated candidates with job-specific compatibility matching and verified CV documents.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[#5E5B54] font-medium">Requisition:</span>
                    <select
                      value={selectedJobFilter}
                      onChange={(e) => setSelectedJobFilter(e.target.value)}
                      className="px-3 py-1.5 bg-white border border-[#E8E0D2] rounded-xl text-xs font-medium text-[#243247] focus:outline-hidden shadow-2xs"
                    >
                      <option value="All">All Requisitions ({currentApplications.length})</option>
                      {currentJobs.map((j) => (
                        <option key={j.id} value={j.id}>
                          {j.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-1 bg-[#E8E0D2]/70 p-1 rounded-full border border-[#E8E0D2] text-xs">
                    {["All", "Applied", "Under Review", "Accepted", "Rejected"].map((status) => (
                      <button
                        key={status}
                        onClick={() => setApplicantStatusFilter(status)}
                        className={`px-3 py-1 rounded-full font-medium transition-all cursor-pointer text-[11px] ${
                          applicantStatusFilter === status ? "bg-white text-[#243247] font-bold shadow-2xs" : "text-[#5E5B54] hover:text-[#243247]"
                        }`}
                      >
                        {status}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {filteredApplicants.length === 0 ? (
                <div className="border border-[#E8E0D2] rounded-[18px] p-8 sm:p-10 bg-white text-center space-y-2 shadow-[0_8px_24px_rgba(36,50,71,0.06)]">
                  <Users className="w-8 h-8 text-[#B59A63] mx-auto" />
                  <h3 className="font-serif text-base font-bold text-[#243247]">No applicants matching filter</h3>
                  <p className="text-xs text-[#5E5B54] max-w-sm mx-auto">
                    When candidates apply for your positions, their CVs will appear here with calculated match fits.
                  </p>
                </div>
              ) : (
                <div className="space-y-3.5">
                  {filteredApplicants.map((app) => (
                    <div
                      key={app.id}
                      className="border border-[#E8E0D2] hover:border-[#B59A63] rounded-[18px] p-5 bg-white space-y-3.5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_28px_rgba(36,50,71,0.1)] shadow-[0_8px_24px_rgba(36,50,71,0.06)]"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3.5">
                        <div className="flex items-start gap-3.5 min-w-0">
                          {app.candidateAvatar ? (
                            <img
                              src={app.candidateAvatar}
                              alt={app.candidateName}
                              className="w-10 h-10 rounded-full object-cover border-2 border-[#E8E0D2] shrink-0 shadow-sm"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-full bg-[#243247] text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-2xs">
                              {app.candidateName ? app.candidateName.charAt(0).toUpperCase() : "C"}
                            </div>
                          )}

                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2.5">
                              <span className="font-serif font-bold text-[#243247] text-base truncate">{app.candidateName}</span>
                              <span className="text-[11px] font-mono font-bold text-[#783B46] bg-[#783B46]/10 border border-[#783B46]/20 px-2.5 py-0.5 rounded-full">
                                {app.matchPercentage}% Job Fit
                              </span>
                            </div>

                            <div className="text-[11px] text-[#5E5B54] flex flex-wrap items-center gap-2">
                              <span className="font-semibold text-[#243247]">{app.jobTitle}</span>
                              <span className="text-[#D4CAB8]">·</span>
                              <span>Applied {app.appliedAt}</span>
                              <span className="text-[#D4CAB8]">·</span>
                              <span className="font-mono text-[#783B46] bg-[#783B46]/10 px-2 py-0.5 rounded-md border border-[#783B46]/20">
                                CV: {app.uploadedFileName || "Candidate_CV.pdf"}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
                          <select
                            value={app.status}
                            onChange={(e) => onUpdateApplicationStatus(app.id, e.target.value)}
                            className="px-3 py-1.5 text-xs border border-[#E8E0D2] rounded-xl font-medium bg-[#F6F2E9]/60 hover:bg-white focus:outline-hidden cursor-pointer transition-colors"
                          >
                            <option value="Applied">Applied</option>
                            <option value="Under Review">Under Review</option>
                            <option value="Accepted">Accept & Advance</option>
                            <option value="Rejected">Reject</option>
                          </select>

                          <button
                            type="button"
                            onClick={() => onViewCandidateCV(app)}
                            className="px-3.5 py-1.5 bg-[#243247] hover:bg-[#192434] text-white text-xs font-semibold rounded-xl transition-all cursor-pointer flex items-center gap-1.5 shadow-2xs"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Inspect CV</span>
                          </button>
                        </div>
                      </div>

                      {/* Matching Skills vs Missing */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs border-t border-[#E8E0D2]">
                        <div className="bg-[#F6F2E9]/40 p-3 rounded-xl border border-[#E8E0D2]/60">
                          <span className="text-[10px] font-bold text-[#243247] uppercase tracking-wider block mb-1.5">
                            Matching Core Skills ({(app.matchingSkills || []).length}):
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {(app.matchingSkills || []).map((s) => (
                              <span
                                key={s}
                                className="text-[11px] px-2.5 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 font-medium"
                              >
                                ✓ {s}
                              </span>
                            ))}
                            {(!app.matchingSkills || app.matchingSkills.length === 0) && (
                              <span className="text-[#5E5B54] italic text-[11px]">No exact required skills match</span>
                            )}
                          </div>
                        </div>

                        <div className="bg-[#F6F2E9]/40 p-3 rounded-xl border border-[#E8E0D2]/60">
                          <span className="text-[10px] font-bold text-[#5E5B54] uppercase tracking-wider block mb-1.5">
                            Missing Skills ({(app.missingSkills || []).length}):
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {(app.missingSkills || []).map((s) => (
                              <span
                                key={s}
                                className="text-[11px] px-2.5 py-0.5 rounded-md bg-[#F6F2E9] text-[#5E5B54] border border-[#E8E0D2]"
                              >
                                ! {s}
                              </span>
                            ))}
                            {(!app.missingSkills || app.missingSkills.length === 0) && (
                              <span className="text-emerald-700 font-medium text-[11px]">All required skills matched!</span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ======================================================== */}
          {/* TAB 5: FIND CANDIDATES                                   */}
          {/* ======================================================== */}
          {activeTab === "find-candidates" && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-[#E8E0D2] pb-2">
                <div>
                  <h2 className="font-serif text-base sm:text-lg font-bold text-[#243247]">
                    Candidate Compatibility Matching
                  </h2>
                  <p className="text-xs text-[#5E5B54] mt-0.5">
                    Evaluate candidate talent pool specifically against your selected job requisition.
                  </p>
                </div>

                {currentJobs.length > 0 && (
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-[#5E5B54] font-medium">Evaluate for:</span>
                    <select
                      value={findCandidateJobId}
                      onChange={(e) => setFindCandidateJobId(e.target.value)}
                      className="px-3 py-1.5 bg-white border border-[#E8E0D2] rounded-xl text-xs font-semibold text-[#243247] focus:outline-hidden shadow-2xs"
                    >
                      {currentJobs.map((j) => (
                        <option key={j.id} value={j.id}>
                          {j.title}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {currentJobs.length === 0 ? (
                <div className="border border-[#E8E0D2] rounded-[18px] p-8 bg-white text-center text-xs text-[#5E5B54] shadow-[0_8px_24px_rgba(36,50,71,0.06)]">
                  Please post a job requisition first to match qualified candidates.
                </div>
              ) : matchingApplicantsForJob.length === 0 ? (
                <div className="border border-[#E8E0D2] rounded-[18px] p-8 sm:p-10 bg-white text-center space-y-2 shadow-[0_8px_24px_rgba(36,50,71,0.06)]">
                  <Sparkles className="w-8 h-8 text-[#B59A63] mx-auto" />
                  <div className="font-serif text-base font-bold text-[#243247]">No applicants yet for {activeCandidateJob?.title}</div>
                  <p className="text-xs text-[#5E5B54] max-w-sm mx-auto">
                    As candidates apply, they will automatically be benchmarked and ranked against this role's requirements.
                  </p>
                </div>
              ) : (
                <div className="space-y-3.5">
                  {matchingApplicantsForJob.map((app) => (
                    <div
                      key={app.id}
                      className="border border-[#E8E0D2] hover:border-[#B59A63] rounded-[18px] p-5 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:-translate-y-0.5 hover:shadow-[0_12px_28px_rgba(36,50,71,0.1)] transition-all duration-200 shadow-[0_8px_24px_rgba(36,50,71,0.06)]"
                    >
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex items-center gap-2.5">
                          <span className="font-serif font-bold text-[#243247] text-base truncate">{app.candidateName}</span>
                          <span className="font-mono font-bold text-[#783B46] bg-[#783B46]/10 border border-[#783B46]/20 px-2.5 py-0.5 rounded-full text-xs">
                            {app.matchPercentage}% Compatibility
                          </span>
                        </div>
                        <div className="text-xs text-[#5E5B54]">
                          {app.candidateTitle || "Technical Candidate"} ·{" "}
                          <span className="font-mono text-[#243247] font-medium">CV: {app.uploadedFileName || "Verified_CV.pdf"}</span>
                        </div>
                        <p className="text-xs text-[#5E5B54] line-clamp-2 pt-1 leading-relaxed">{app.matchRationale}</p>
                      </div>

                      <div className="shrink-0 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onViewCandidateCV(app)}
                          className="px-4 py-2 bg-[#243247] hover:bg-[#192434] text-white text-xs font-semibold rounded-xl transition-all cursor-pointer shadow-2xs"
                        >
                          Inspect Match Fit →
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ======================================================== */}
          {/* TAB 6: COMPANY PROFILE                                   */}
          {/* ======================================================== */}
          {activeTab === "company" && (
            <div className="max-w-2xl mx-auto space-y-5">
              <div className="border border-[#E8E0D2] rounded-[18px] p-5 sm:p-6 bg-white space-y-4 text-xs shadow-[0_8px_24px_rgba(36,50,71,0.06)]">
                <div className="border-b border-[#E8E0D2] pb-3">
                  <h2 className="font-serif text-base sm:text-lg font-bold text-[#243247]">
                    Organization Profile & Talent Branding
                  </h2>
                  <p className="text-xs text-[#5E5B54] mt-0.5">
                    Displayed on your published requisitions and candidate offers.
                  </p>
                </div>

                <div className="flex items-center gap-4">
                  {profile.avatar ? (
                    <img
                      src={profile.avatar}
                      alt={profile.company}
                      className="w-14 h-14 rounded-full object-cover border-2 border-[#E8E0D2] shadow-sm"
                    />
                  ) : (
                    <div className="w-14 h-14 rounded-full bg-[#F6F2E9] border-2 border-dashed border-[#D4CAB8] flex items-center justify-center text-[#783B46] shadow-inner">
                      <Building2 className="w-6 h-6" />
                    </div>
                  )}

                  <div className="space-y-1">
                    <label className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-[#E8E0D2] hover:border-[#783B46] rounded-xl text-xs font-medium text-[#243247] cursor-pointer transition-colors shadow-2xs">
                      <Camera className="w-3.5 h-3.5 text-[#783B46]" />
                      <span>Upload Organization Logo</span>
                      <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
                    </label>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#243247] uppercase tracking-wider mb-1">
                      Company Name
                    </label>
                    <input
                      type="text"
                      value={profile.company || ""}
                      onChange={(e) => onUpdateProfile({ ...profile, company: e.target.value })}
                      className="w-full px-3 py-2 text-xs bg-[#F6F2E9]/40 border border-[#E8E0D2] rounded-xl focus:border-[#783B46] focus:bg-white focus:outline-hidden"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-[#243247] uppercase tracking-wider mb-1">
                      Industry
                    </label>
                    <input
                      type="text"
                      value={profile.industry || ""}
                      onChange={(e) => onUpdateProfile({ ...profile, industry: e.target.value })}
                      placeholder="e.g. Enterprise Cloud & AI"
                      className="w-full px-3 py-2 text-xs bg-[#F6F2E9]/40 border border-[#E8E0D2] rounded-xl focus:border-[#783B46] focus:bg-white focus:outline-hidden"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-[#243247] uppercase tracking-wider mb-1">
                      HQ Location
                    </label>
                    <input
                      type="text"
                      value={profile.location || ""}
                      onChange={(e) => onUpdateProfile({ ...profile, location: e.target.value })}
                      placeholder="e.g. San Francisco, CA"
                      className="w-full px-3 py-2 text-xs bg-[#F6F2E9]/40 border border-[#E8E0D2] rounded-xl focus:border-[#783B46] focus:bg-white focus:outline-hidden"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-[#243247] uppercase tracking-wider mb-1">
                      Website URL
                    </label>
                    <input
                      type="text"
                      value={profile.website || ""}
                      onChange={(e) => onUpdateProfile({ ...profile, website: e.target.value })}
                      placeholder="https://company.example.com"
                      className="w-full px-3 py-2 text-xs bg-[#F6F2E9]/40 border border-[#E8E0D2] rounded-xl focus:border-[#783B46] focus:bg-white focus:outline-hidden font-mono"
                    />
                  </div>
                </div>

                <div className="pt-1">
                  <label className="block text-[11px] font-semibold text-[#243247] uppercase tracking-wider mb-1">
                    About the Organization
                  </label>
                  <textarea
                    rows={4}
                    value={profile.about || ""}
                    onChange={(e) => onUpdateProfile({ ...profile, about: e.target.value })}
                    placeholder="Describe your engineering mission, platform scale, and organizational vision..."
                    className="w-full p-3 text-xs bg-[#F6F2E9]/40 border border-[#E8E0D2] rounded-xl focus:border-[#783B46] focus:bg-white focus:outline-hidden leading-relaxed"
                  />
                </div>
              </div>
            </div>
          )}

          {/* ======================================================== */}
          {/* TAB 7: SETTINGS                                          */}
          {/* ======================================================== */}
          {activeTab === "settings" && (
            <div className="max-w-2xl mx-auto space-y-5">
              <div className="border border-[#E8E0D2] rounded-[18px] p-5 sm:p-6 bg-white space-y-4 text-xs shadow-[0_8px_24px_rgba(36,50,71,0.06)]">
                <div className="border-b border-[#E8E0D2] pb-3">
                  <h2 className="font-serif text-base sm:text-lg font-bold text-[#243247]">
                    Recruiter & Hiring Preferences
                  </h2>
                  <p className="text-xs text-[#5E5B54] mt-0.5">
                    Configure automated screening thresholds and notification parameters.
                  </p>
                </div>

                {settingsSaved && (
                  <div className="p-3.5 bg-emerald-50 border border-emerald-300 rounded-xl text-xs text-emerald-900 flex items-center gap-2 font-medium shadow-sm">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>Preferences successfully updated.</span>
                  </div>
                )}

                <div className="space-y-3 pt-1">
                  <div className="flex items-center justify-between p-3.5 bg-[#F6F2E9]/60 border border-[#E8E0D2] rounded-xl">
                    <div>
                      <span className="font-semibold text-[#243247] block text-xs">Automated Match Scoring</span>
                      <span className="text-[11px] text-[#5E5B54]">
                        Calculate job-specific compatibility score upon applicant CV submission.
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={settingsAutoScreen}
                      onChange={(e) => setSettingsAutoScreen(e.target.checked)}
                      className="w-4 h-4 text-[#783B46] rounded-md cursor-pointer accent-[#783B46]"
                    />
                  </div>

                  <div className="flex items-center justify-between p-3.5 bg-[#F6F2E9]/60 border border-[#E8E0D2] rounded-xl">
                    <div>
                      <span className="font-semibold text-[#243247] block text-xs">Application Email Alerts</span>
                      <span className="text-[11px] text-[#5E5B54]">
                        Receive instant notifications when verified candidates submit applications.
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={settingsNotifyEmail}
                      onChange={(e) => setSettingsNotifyEmail(e.target.checked)}
                      className="w-4 h-4 text-[#783B46] rounded-md cursor-pointer accent-[#783B46]"
                    />
                  </div>

                  <div className="p-3.5 bg-[#F6F2E9]/60 border border-[#E8E0D2] rounded-xl space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[#243247] text-xs">Minimum Benchmark Fit (%):</span>
                      <span className="font-mono font-bold text-[#783B46] text-sm">{settingsMinScore}%</span>
                    </div>
                    <input
                      type="range"
                      min="20"
                      max="90"
                      value={settingsMinScore}
                      onChange={(e) => setSettingsMinScore(Number(e.target.value))}
                      className="w-full cursor-pointer accent-[#783B46]"
                    />
                  </div>
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setSettingsSaved(true);
                      setTimeout(() => setSettingsSaved(false), 2000);
                    }}
                    className="px-5 py-2.5 bg-[#243247] hover:bg-[#192434] text-white rounded-xl font-semibold text-xs cursor-pointer shadow-2xs transition-colors"
                  >
                    Save Settings
                  </button>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Edit Job Modal */}
      {editingJob && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/40 backdrop-blur-2xs overflow-y-auto">
          <div className="bg-white rounded-sm max-w-2xl w-full max-h-[90vh] my-auto flex flex-col border border-[#E8E0D2] shadow-xl overflow-hidden text-xs">
            <div className="px-5 py-4 border-b border-[#E8E0D2] flex items-center justify-between bg-white shrink-0">
              <h2 className="text-sm font-bold text-[#292929] uppercase tracking-wider">
                Edit Requisition: {editingJob.title}
              </h2>
              <button
                type="button"
                onClick={() => setEditingJob(null)}
                className="text-[#5E5B54] hover:text-[#292929] p-1 rounded-xs cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEditJob} className="flex-1 overflow-y-auto p-5 space-y-4">
              {editSuccessMessage && (
                <div className="p-3 bg-[#243247]/10 border border-[#243247]/30 rounded-xs text-xs text-[#243247] flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#243247]" />
                  <span>{editSuccessMessage}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[#292929] uppercase mb-1">Title</label>
                  <input
                    type="text"
                    required
                    value={editingJob.title}
                    onChange={(e) => setEditingJob({ ...editingJob, title: e.target.value })}
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#E8E0D2] rounded-xs focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#292929] uppercase mb-1">Department</label>
                  <input
                    type="text"
                    value={editingJob.department || ""}
                    onChange={(e) => setEditingJob({ ...editingJob, department: e.target.value })}
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#E8E0D2] rounded-xs focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#292929] uppercase mb-1">Location</label>
                  <input
                    type="text"
                    value={editingJob.location || ""}
                    onChange={(e) => setEditingJob({ ...editingJob, location: e.target.value })}
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#E8E0D2] rounded-xs focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#292929] uppercase mb-1">Compensation</label>
                  <input
                    type="text"
                    value={editingJob.salaryRange || ""}
                    onChange={(e) => setEditingJob({ ...editingJob, salaryRange: e.target.value })}
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#E8E0D2] rounded-xs focus:outline-hidden font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#292929] uppercase mb-1">
                  Required Core Skills (comma-separated)
                </label>
                <input
                  type="text"
                  value={(editingJob.requiredSkills || []).join(", ")}
                  onChange={(e) =>
                    setEditingJob({
                      ...editingJob,
                      requiredSkills: e.target.value.split(",").map((s) => s.trim()).filter(Boolean)
                    })
                  }
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#E8E0D2] rounded-xs focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#292929] uppercase mb-1">
                  Preferred Skills (comma-separated)
                </label>
                <input
                  type="text"
                  value={(editingJob.preferredSkills || []).join(", ")}
                  onChange={(e) =>
                    setEditingJob({
                      ...editingJob,
                      preferredSkills: e.target.value.split(",").map((s) => s.trim()).filter(Boolean)
                    })
                  }
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#E8E0D2] rounded-xs focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#292929] uppercase mb-1">
                  Description
                </label>
                <textarea
                  rows={6}
                  value={editingJob.description || ""}
                  onChange={(e) => setEditingJob({ ...editingJob, description: e.target.value })}
                  className="w-full p-2.5 text-xs bg-white border border-[#E8E0D2] rounded-xs focus:outline-hidden leading-relaxed"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t border-[#E8E0D2]">
                <button
                  type="button"
                  onClick={() => setEditingJob(null)}
                  className="px-3.5 py-1.5 border border-[#E8E0D2] text-[#292929] hover:bg-[#E8E0D2] rounded-xs font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-[#243247] hover:bg-[#192434] text-white rounded-xs font-semibold cursor-pointer"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
