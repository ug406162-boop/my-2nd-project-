'use client';
import React, { useState, useEffect } from "react";
import {
  LayoutDashboard,
  Briefcase,
  Clock,
  User,
  FileCheck2,
  Settings,
  ArrowLeft,
  UploadCloud,
  CheckCircle2,
  AlertCircle,
  Plus,
  ArrowRight,
  FileText,
  Loader2,
  RefreshCw,
  Camera,
  Menu,
  X,
  Sparkles,
  PanelLeftClose,
  PanelLeftOpen,
  MapPin,
  DollarSign,
  Building2,
  LogOut,
  Target,
  Award,
  GraduationCap,
  Check,
  Copy,
  ListChecks,
  Sliders,
  TrendingUp,
  Info
} from "lucide-react";
import { validateAndParseCV, analyzeCV } from "../services/ai-service";
import { ApplicationDetailModal } from "./ApplicationDetailModal";
import { ViewDetailsButton } from "./ViewDetailsButton";
import { BackButton } from "./BackButton";

export const CandidateDashboard = ({
  profile,
  onUpdateProfile,
  jobs = [],
  applications = [],
  onApplyToJob,
  onApplyJob,
  onSelectJob,
  onOpenChatWithPrompt,
  onNavigateHome,
  initialTab = "overview"
}) => {
  const handleApply = onApplyToJob || onApplyJob || (() => {});
  const [activeTab, setActiveTab] = useState(initialTab || "overview");

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [selectedAppModal, setSelectedAppModal] = useState(null);
  const [jobsSearchTerm, setJobsSearchTerm] = useState("");
  const [jobsDeptFilter, setJobsDeptFilter] = useState("All");
  const [rawCVText, setRawCVText] = useState("");
  const [auditCriteria, setAuditCriteria] = useState("");
  const [copiedAudit, setCopiedAudit] = useState(false);
  const [activeUploadMode, setActiveUploadMode] = useState("file");
  const [isParsing, setIsParsing] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [uploadSuccessMessage, setUploadSuccessMessage] = useState(null);
  const [uploadErrorMessage, setUploadErrorMessage] = useState(null);
  const [newSkillInput, setNewSkillInput] = useState("");
  const [showAddExp, setShowAddExp] = useState(false);
  const [newExpRole, setNewExpRole] = useState("");
  const [newExpCompany, setNewExpCompany] = useState("");
  const [newExpDuration, setNewExpDuration] = useState("");
  const [newExpDesc, setNewExpDesc] = useState("");
  const [showAddEdu, setShowAddEdu] = useState(false);
  const [newEduDegree, setNewEduDegree] = useState("");
  const [newEduInstitution, setNewEduInstitution] = useState("");
  const [newEduYear, setNewEduYear] = useState("");
  const [showAddProj, setShowAddProj] = useState(false);
  const [newProjTitle, setNewProjTitle] = useState("");
  const [newProjDesc, setNewProjDesc] = useState("");
  const [newProjTech, setNewProjTech] = useState("");
  const [appStatusFilter, setAppStatusFilter] = useState("All");

  // Settings tab local state
  const [targetSalary, setTargetSalary] = useState("$120,000 - $160,000");
  const [preferredArrangement, setPreferredArrangement] = useState("Hybrid / Remote");
  const [notifyJobMatches, setNotifyJobMatches] = useState(true);
  const [settingsSaved, setSettingsSaved] = useState(false);

  const executeCVParsing = async (fileName, content) => {
    setIsParsing(true);
    setUploadSuccessMessage(null);
    setUploadErrorMessage(null);
    try {
      const res = await validateAndParseCV(content, fileName);
      if (!res.success || res.isCV === false || !res.profile) {
        setUploadErrorMessage(
          res.error ||
            "This document does not appear to be a CV/resume. Please upload a valid CV containing your education, skills, projects, experience, or professional background."
        );
        return;
      }
      const parsed = res.profile;
      const merged = {
        ...profile,
        name: parsed.name || profile.name || "Candidate",
        email: parsed.email || profile.email || "",
        gender: profile.gender,
        phone: parsed.phone || profile.phone || "",
        location: parsed.location || profile.location || "",
        title: parsed.title || profile.title || "Technical Candidate",
        bio: parsed.bio || profile.bio || "",
        skills: Array.from(new Set([...(parsed.skills || [])])),
        experience: parsed.experience && parsed.experience.length > 0 ? parsed.experience : [],
        education: parsed.education && parsed.education.length > 0 ? parsed.education : [],
        projects: parsed.projects && parsed.projects.length > 0 ? parsed.projects : [],
        uploadedFileName: fileName,
        uploadedAt: new Date().toISOString(),
        cvAnalysis: res.analysis || null
      };
      if (onUpdateProfile) {
        onUpdateProfile(merged);
      }
      const skillsCount = merged.skills.length;
      const eduCount = merged.education.length;
      const projCount = merged.projects.length;
      const expCount = merged.experience.length;
      const parts = [];
      if (skillsCount > 0) parts.push(`${skillsCount} skill(s)`);
      if (eduCount > 0) parts.push(`${eduCount} academic credential(s)`);
      if (projCount > 0) parts.push(`${projCount} project(s)`);
      if (expCount > 0) parts.push(`${expCount} work experience record(s)`);

      const summaryText = parts.length > 0
        ? `Extracted ${parts.join(', ')}.`
        : 'Student/candidate credentials parsed. No dedicated skills section detected.';

      setUploadSuccessMessage(
        `Successfully validated and parsed "${fileName}". ${summaryText}`
      );
      setActiveTab("my-cv");
    } catch (e) {
      setUploadErrorMessage("Error validating CV: " + e.message);
    } finally {
      setIsParsing(false);
    }
  };

  const processUploadedFile = (file) => {
    if (!file) return;
    const fileName = file.name;
    const fileExtension = fileName.split(".").pop()?.toLowerCase();
    setUploadErrorMessage(null);
    setUploadSuccessMessage(null);

    const allowedExtensions = ["pdf", "docx", "doc", "txt", "png", "jpg", "jpeg", "webp"];
    if (!allowedExtensions.includes(fileExtension)) {
      setUploadErrorMessage("Please upload a supported CV format: PDF, Word (DOC/DOCX), plain text (TXT), or photo/scan (PNG/JPG).");
      return;
    }

    if (fileExtension === "txt") {
      const reader = new FileReader();
      reader.onload = (event) => {
        const textContent = (event.target?.result || "").toString();
        if (!textContent.trim()) {
          setUploadErrorMessage("The selected text document is empty.");
          return;
        }
        setRawCVText(textContent.trim());
        executeCVParsing(fileName, textContent.trim());
      };
      reader.readAsText(file, "UTF-8");
    } else {
      const reader = new FileReader();
      reader.onload = (event) => {
        const dataUrl = (event.target?.result || "").toString();
        const base64Data = dataUrl.includes(",") ? dataUrl.split(",")[1] : dataUrl;
        let mime = file.type;
        if (!mime) {
          if (fileExtension === "pdf") mime = "application/pdf";
          else if (fileExtension === "docx") mime = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
          else if (fileExtension === "doc") mime = "application/msword";
          else if (fileExtension === "png") mime = "image/png";
          else if (fileExtension === "webp") mime = "image/webp";
          else mime = "image/jpeg";
        }
        executeCVParsing(fileName, {
          fileBase64: base64Data,
          fileName,
          fileType: mime,
          fileSize: file.size
        });
      };
      reader.readAsDataURL(file);
    }
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      processUploadedFile(file);
      e.target.value = "";
    }
  };

  const handleFileDrop = (e) => {
    e.preventDefault();
    const file = e.dataTransfer?.files?.[0];
    if (file) {
      processUploadedFile(file);
    }
  };

  const handleRunFullAnalysis = async (criteriaOverride) => {
    const criteriaToUse = (criteriaOverride !== undefined ? criteriaOverride : auditCriteria).trim();
    setUploadErrorMessage(null);
    setUploadSuccessMessage(null);

    const hasCV = !!(profile.uploadedFileName || (profile.skills && profile.skills.length > 0) || rawCVText.trim());
    if (!hasCV) {
      setUploadErrorMessage("Please upload or paste a CV document first before running the analysis.");
      return;
    }

    if (!criteriaToUse) {
      setUploadErrorMessage("Please enter target role criteria or a job description in the textarea to evaluate your CV against.");
      return;
    }

    setIsAnalyzing(true);
    try {
      const res = await analyzeCV(profile, criteriaToUse, profile.title || "Technical Professional", rawCVText);
      if (res.success && res.analysis) {
        onUpdateProfile({
          ...profile,
          cvAnalysis: res.analysis
        });
        setUploadSuccessMessage("CV Audit against target criteria completed successfully.");
        setTimeout(() => {
          const el = document.getElementById("cv-audit-results");
          if (el) el.scrollIntoView({ behavior: "smooth" });
        }, 120);
      } else {
        throw new Error(res.error || "Analysis failed.");
      }
    } catch (e) {
      setUploadErrorMessage("Error running AI Audit: " + (e.message || "Failed to analyze CV."));
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handlePhotoUpload = (e) => {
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

  const calculateCompatibility = (job) => {
    const candSkills = (profile.skills || []).map((s) => s.toLowerCase());
    const reqSkills = job.requiredSkills || [];
    const prefSkills = job.preferredSkills || [];
    const matched = reqSkills.filter((r) =>
      candSkills.some((c) => c.includes(r.toLowerCase()) || r.toLowerCase().includes(c))
    );
    const missing = reqSkills.filter((r) => !matched.includes(r));
    const reqRatio = reqSkills.length > 0 ? matched.length / reqSkills.length : 1;
    const reqSkillScore = reqRatio * 50;

    const matchedPref = prefSkills.filter((p) =>
      candSkills.some((c) => c.includes(p.toLowerCase()) || p.toLowerCase().includes(c))
    );
    const prefRatio = prefSkills.length > 0 ? matchedPref.length / prefSkills.length : 0.5;
    const prefSkillScore = prefRatio * 10;

    const candExp = profile.experience || [];
    let expScore = 0;
    let experienceEvidence = "";
    if (candExp.length === 0) {
      expScore = 5;
      experienceEvidence = "No documented commercial work experience (student/entry-level profile).";
    } else {
      expScore = Math.min(20, 10 + candExp.length * 3);
      experienceEvidence = `Candidate has ${candExp.length} documented professional role(s) (${candExp[0].role} at ${candExp[0].company}).`;
    }

    const candEdu = profile.education || [];
    let eduScore = 0;
    let educationEvidence = "";
    if (candEdu.length === 0) {
      eduScore = 2;
      educationEvidence = "No formal degree documented.";
    } else {
      eduScore = 10;
      educationEvidence = `Candidate holds ${candEdu[0].degree} from ${candEdu[0].institution}.`;
    }

    const candProj = profile.projects || [];
    let projScore = 0;
    let projectEvidence = "";
    if (candProj.length === 0) {
      projScore = 0;
      projectEvidence = "No technical projects listed in candidate profile.";
    } else {
      projScore = 10;
      projectEvidence = `Candidate completed ${candProj.length} project(s) (${candProj[0].title}).`;
    }

    const rawTotal = reqSkillScore + prefSkillScore + expScore + eduScore + projScore;
    const finalScore = Math.max(0, Math.min(100, Math.round(rawTotal)));
    return {
      score: finalScore,
      matchingSkills: matched,
      missingSkills: missing,
      experienceMatch: experienceEvidence,
      educationMatch: educationEvidence,
      projectRelevance: projectEvidence,
      explanation: `${profile.name || "Candidate"} matches ${matched.length} of ${reqSkills.length} required skills.`
    };
  };

  const filteredApplications = applications.filter((app) => {
    if (appStatusFilter === "All") return true;
    const normAppStatus = (app.status || "").toUpperCase().replace(/[\s_]+/g, "");
    const normFilter = appStatusFilter.toUpperCase().replace(/[\s_]+/g, "");
    return normAppStatus === normFilter;
  });

  // PART 4 Required Candidate Navigation:
  // 1. Overview, 2. Find Jobs, 3. My Applications, 4. My Profile, 5. My CV, 6. Settings
  const tabOptions = [
    { id: "overview", label: "Overview", icon: LayoutDashboard, badge: null },
    { id: "jobs", label: "Find Jobs", icon: Briefcase, badge: jobs.length > 0 ? `${jobs.length}` : null },
    { id: "applications", label: "My Applications", icon: Clock, badge: applications.length > 0 ? `${applications.length}` : null },
    { id: "profile", label: "My Profile", icon: User, badge: null },
    { id: "my-cv", label: "My CV", icon: FileCheck2, badge: profile.uploadedFileName ? "Active" : null },
    { id: "settings", label: "Settings", icon: Settings, badge: null }
  ];

  const currentTabObj = tabOptions.find((t) => t.id === activeTab) || tabOptions[0];

  const handleSelectTab = (tabId) => {
    setActiveTab(tabId);
    setMobileDrawerOpen(false);
  };

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 lg:py-8 space-y-4 sm:space-y-6 bg-[#F6F2E9] text-[#292929] overflow-hidden">
      {/* Top Banner Navigation: Premium 3D Back to Home button */}
      <div className="flex items-center justify-between pb-1">
        <BackButton onClick={onNavigateHome}>
          Back to Home
        </BackButton>

        <div className="md:hidden">
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(true)}
            className="p-1.5 border border-[#E8E0D2] rounded-xl text-[#292929] bg-white hover:bg-[#E8E0D2] cursor-pointer flex items-center gap-1.5 text-xs font-medium shadow-sm"
          >
            <Menu className="w-4 h-4" />
            <span>Menu</span>
          </button>
        </div>
      </div>

      {/* Candidate Profile Summary Header */}
      <div className="bg-white border border-[#E8E0D2] rounded-[18px] p-5 sm:p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-5 shadow-[0_8px_24px_rgba(36,50,71,0.06)] hover:shadow-[0_12px_28px_rgba(36,50,71,0.09)] transition-all">
        <div className="flex items-center gap-4 min-w-0 flex-1 w-full md:w-auto">
          <div className="relative group shrink-0">
            {profile.avatar ? (
              <img
                src={profile.avatar}
                alt={profile.name}
                referrerPolicy="no-referrer"
                className="w-14 h-14 rounded-full object-cover border-2 border-[#E8E0D2] shadow-sm"
              />
            ) : (
              <label
                className="w-14 h-14 rounded-full bg-[#F6F2E9] hover:bg-[#E8E0D2] border-2 border-dashed border-[#D4CAB8] flex flex-col items-center justify-center text-[#5E5B54] cursor-pointer transition-colors shrink-0 shadow-inner"
                title="Upload Photo"
              >
                <Camera className="w-4 h-4 text-[#783B46]" />
                <span className="text-[8px] font-semibold text-[#5E5B54] mt-0.5">Photo</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
              </label>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-serif text-lg sm:text-xl font-bold text-[#243247] truncate">
                {profile.name || "Candidate Profile"}
              </h1>
              <span className="text-[10px] font-bold text-[#783B46] bg-[#783B46]/10 border border-[#783B46]/20 px-2 py-0.5 rounded-full shrink-0">
                Candidate
              </span>
            </div>

            <p className="text-xs text-[#5E5B54] mt-0.5 truncate font-medium">
              {profile.title || "Technical Candidate"}
            </p>

            <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#5E5B54] mt-1 font-mono">
              <span className="truncate max-w-[220px]">{profile.email}</span>
              {profile.gender && (
                <>
                  <span aria-hidden="true" className="text-[#D4CAB8]">·</span>
                  <span>{profile.gender}</span>
                </>
              )}
              {profile.location && (
                <>
                  <span aria-hidden="true" className="text-[#D4CAB8]">·</span>
                  <span className="truncate max-w-[140px]">{profile.location}</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Tabular Metrics Block / Elevated Stats */}
        <div className="grid grid-cols-3 gap-3 md:flex md:items-center md:gap-6 border-t md:border-t-0 md:border-l border-[#E8E0D2] pt-4 md:pt-0 md:pl-6 w-full md:w-auto text-left">
          <div className="bg-[#F6F2E9]/70 rounded-xl px-3 py-2 border border-[#E8E0D2]/60">
            <div className="text-[10px] text-[#5E5B54] font-semibold uppercase tracking-wider">ATS Score</div>
            <div className="text-base sm:text-lg font-bold text-[#783B46] font-mono tabular-nums mt-0.5">
              {profile.cvAnalysis?.atsScore ? `${profile.cvAnalysis.atsScore}/100` : "—"}
            </div>
          </div>

          <div className="bg-[#F6F2E9]/70 rounded-xl px-3 py-2 border border-[#E8E0D2]/60">
            <div className="text-[10px] text-[#5E5B54] font-semibold uppercase tracking-wider">Skills</div>
            <div className="text-base sm:text-lg font-bold text-[#243247] font-mono tabular-nums mt-0.5">
              {profile.skills?.length || 0}
            </div>
          </div>

          <div className="bg-[#F6F2E9]/70 rounded-xl px-3 py-2 border border-[#E8E0D2]/60">
            <div className="text-[10px] text-[#5E5B54] font-semibold uppercase tracking-wider">Applications</div>
            <div className="text-base sm:text-lg font-bold text-[#243247] font-mono tabular-nums mt-0.5">
              {applications.length}
            </div>
          </div>
        </div>
      </div>

      {/* Main Workspace Layout: Sidebar + Content Area */}
      <div className="flex flex-col md:flex-row gap-4 lg:gap-6 items-start">
        {/* Desktop Navigation Sidebar */}
        <aside
          className={`hidden md:flex flex-col shrink-0 transition-all duration-150 ${
            sidebarCollapsed ? "w-14" : "w-48 lg:w-56"
          }`}
        >
          <div className="w-full bg-white border border-[#E8E0D2] rounded-[18px] p-3 space-y-2.5 shadow-[0_8px_24px_rgba(36,50,71,0.06)]">
            <div className="flex items-center justify-between px-2 py-1 border-b border-[#E8E0D2] pb-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-6 h-6 rounded-md bg-[#243247] text-[#F6F2E9] flex items-center justify-center font-serif text-[11px] font-bold border border-[#B59A63]/40 shrink-0 shadow-2xs">
                  J.
                </div>
                {!sidebarCollapsed && (
                  <span className="text-[10px] font-bold text-[#243247] uppercase tracking-wider truncate">
                    Candidate Hub
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
                className="p-1 text-[#5E5B54] hover:text-[#243247] rounded-md hover:bg-[#E8E0D2] transition-colors ml-auto cursor-pointer"
                title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
                aria-label="Toggle sidebar width"
              >
                {sidebarCollapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
              </button>
            </div>

            <nav className="space-y-1" aria-label="Candidate Navigation">
              {tabOptions.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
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
                          <span
                            className={`text-[10px] font-mono px-2 py-0.5 rounded-full shrink-0 ml-1.5 ${
                              isActive ? "bg-white/20 text-white font-bold" : "bg-[#E8E0D2] text-[#243247] font-semibold"
                            }`}
                          >
                            {tab.badge}
                          </span>
                        )}
                      </div>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>
        </aside>

        {/* Mobile Navigation Drawer */}
        {mobileDrawerOpen && (
          <div className="fixed inset-0 z-50 md:hidden flex">
            <div
              className="fixed inset-0 bg-[#292929]/40 backdrop-blur-2xs"
              onClick={() => setMobileDrawerOpen(false)}
            />
            <div className="relative w-72 max-w-[80vw] bg-[#F6F2E9] h-full shadow-xl flex flex-col z-10 border-r border-[#E8E0D2]">
              <div className="p-4 border-b border-[#E8E0D2] bg-white flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded-2xs bg-[#243247] text-white flex items-center justify-center font-serif text-[10px] font-bold border border-[#B59A63]/30">
                    J/C
                  </span>
                  <span className="font-bold text-xs text-[#292929] uppercase tracking-wider">
                    Candidate Hub
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(false)}
                  className="p-1 rounded-xs text-[#5E5B54] hover:text-[#292929] cursor-pointer"
                  aria-label="Close menu"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-3 space-y-1 flex-1 overflow-y-auto">
                {tabOptions.map((tab) => {
                  const Icon = tab.icon;
                  const isActive = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => handleSelectTab(tab.id)}
                      className={`w-full flex items-center justify-between p-2.5 rounded-xs text-xs font-medium transition-colors text-left cursor-pointer ${
                        isActive
                          ? "bg-[#243247] text-white font-semibold"
                          : "text-[#292929] hover:bg-[#E8E0D2]"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="truncate">{tab.label}</span>
                      </div>
                      {tab.badge && (
                        <span
                          className={`text-[10px] font-mono px-1.5 py-0.2 rounded-2xs shrink-0 ${
                            isActive ? "bg-white/20 text-white" : "bg-[#E8E0D2] text-[#5E5B54]"
                          }`}
                        >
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

        {/* Dashboard Content Container */}
        <main className="flex-1 min-w-0 w-full space-y-4">
          {/* ======================================================== */}
          {/* TAB 1: OVERVIEW                                          */}
          {/* ======================================================== */}
          {activeTab === "overview" && (
            <div className="space-y-5">
              <div className="bg-white border border-[#E8E0D2] rounded-[18px] p-5 sm:p-6 space-y-3.5 shadow-[0_8px_24px_rgba(36,50,71,0.06)]">
                <div className="space-y-1">
                  <h2 className="font-serif text-base sm:text-lg font-bold text-[#243247]">
                    Welcome back, {profile.name || "Candidate"}
                  </h2>
                  <p className="text-xs text-[#5E5B54] leading-relaxed max-w-2xl">
                    Track your job applications, benchmark your CV compatibility against open requisitions, and review AI recommendations tailored to your verified technical skills.
                  </p>
                </div>

                {/* Quick Action Shortcuts with 18px corners & lift effect */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab("jobs")}
                    className="p-4 bg-[#F6F2E9]/60 hover:bg-white border border-[#E8E0D2] rounded-[16px] text-left cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_8px_20px_rgba(36,50,71,0.08)] hover:border-[#B59A63] space-y-1.5 group"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-xs text-[#243247] group-hover:text-[#783B46] transition-colors">Find Jobs</span>
                      <Briefcase className="w-4 h-4 text-[#783B46]" />
                    </div>
                    <p className="text-[11px] text-[#5E5B54]">
                      {jobs.length} active technical requisition{jobs.length === 1 ? "" : "s"}
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab("my-cv")}
                    className="p-4 bg-[#F6F2E9]/60 hover:bg-white border border-[#E8E0D2] rounded-[16px] text-left cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_8px_20px_rgba(36,50,71,0.08)] hover:border-[#B59A63] space-y-1.5 group"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-xs text-[#243247] group-hover:text-[#783B46] transition-colors">My CV & ATS</span>
                      <FileCheck2 className="w-4 h-4 text-[#783B46]" />
                    </div>
                    <p className="text-[11px] text-[#5E5B54] truncate">
                      {profile.uploadedFileName || "Upload PDF/DOCX/TXT resume"}
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab("applications")}
                    className="p-4 bg-[#F6F2E9]/60 hover:bg-white border border-[#E8E0D2] rounded-[16px] text-left cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_8px_20px_rgba(36,50,71,0.08)] hover:border-[#B59A63] space-y-1.5 group"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-xs text-[#243247] group-hover:text-[#783B46] transition-colors">My Applications</span>
                      <Clock className="w-4 h-4 text-[#783B46]" />
                    </div>
                    <p className="text-[11px] text-[#5E5B54]">
                      {applications.length} submitted application{applications.length === 1 ? "" : "s"}
                    </p>
                  </button>
                </div>
              </div>

              {/* Recent Applications Preview */}
              <div className="bg-white border border-[#E8E0D2] rounded-[18px] p-5 sm:p-6 space-y-3.5 shadow-[0_8px_24px_rgba(36,50,71,0.06)]">
                <div className="flex items-center justify-between border-b border-[#E8E0D2] pb-3">
                  <h3 className="font-serif font-bold text-sm text-[#243247]">
                    Recent Submissions ({applications.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => setActiveTab("applications")}
                    className="text-xs text-[#783B46] hover:text-[#622e37] font-semibold cursor-pointer transition-colors"
                  >
                    View All →
                  </button>
                </div>

                {applications.length === 0 ? (
                  <p className="text-xs text-[#5E5B54] italic py-3">
                    No applications submitted yet. Browse open jobs to apply with your verified CV.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {applications.slice(0, 3).map((app) => (
                      <div
                        key={app.id}
                        onClick={() => setSelectedAppModal(app)}
                        className="p-3.5 border border-[#E8E0D2] hover:border-[#B59A63] rounded-[14px] flex items-center justify-between gap-3 cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_4px_12px_rgba(36,50,71,0.06)] bg-[#F6F2E9]/50 hover:bg-white"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-xs text-[#243247] truncate">
                            {app.jobTitle}
                          </div>
                          <div className="text-[11px] text-[#5E5B54] mt-0.5">
                            {app.company} · Applied {app.appliedAt}
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0">
                          <span className="text-[11px] font-mono font-bold text-[#783B46] bg-[#783B46]/10 px-2 py-0.5 rounded-full border border-[#783B46]/20">
                            {app.matchPercentage}% Fit
                          </span>
                          <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-white border border-[#E8E0D2] text-[#243247] font-semibold shadow-2xs">
                            {app.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ======================================================== */}
          {/* TAB 2: FIND JOBS                                         */}
          {/* ======================================================== */}
          {activeTab === "jobs" && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E8E0D2] pb-2">
                <div>
                  <h2 className="font-serif text-base sm:text-lg font-bold text-[#243247]">
                    Explore Open Requisitions ({jobs.length})
                  </h2>
                  <p className="text-xs text-[#5E5B54] mt-0.5">
                    Search and filter verified positions across engineering disciplines.
                  </p>
                </div>
              </div>

              {/* Search & Filter */}
              <div className="bg-white border border-[#E8E0D2] rounded-[18px] p-4 sm:p-5 space-y-3.5 shadow-[0_8px_24px_rgba(36,50,71,0.06)]">
                <input
                  type="text"
                  value={jobsSearchTerm}
                  onChange={(e) => setJobsSearchTerm(e.target.value)}
                  placeholder="Search by title, company, or required skill (e.g. Go, React, Docker)..."
                  className="w-full px-3.5 py-2.5 text-xs bg-[#F6F2E9]/40 border border-[#E8E0D2] text-[#292929] rounded-xl focus:border-[#783B46] focus:bg-white focus:outline-hidden transition-colors"
                />

                <div className="flex items-center gap-1.5 overflow-x-auto text-xs pt-2 border-t border-[#E8E0D2]">
                  <span className="text-[11px] font-semibold text-[#5E5B54] whitespace-nowrap">
                    Department:
                  </span>
                  {["All", "Core Engineering", "Platform Engineering", "DevOps & SRE", "Frontend", "Product"].map(
                    (dept) => (
                      <button
                        key={dept}
                        type="button"
                        onClick={() => setJobsDeptFilter(dept)}
                        className={`px-3 py-1 rounded-full text-[11px] whitespace-nowrap cursor-pointer transition-all ${
                          jobsDeptFilter === dept
                            ? "bg-[#243247] text-white font-semibold shadow-2xs"
                            : "text-[#5E5B54] hover:bg-[#E8E0D2] hover:text-[#243247]"
                        }`}
                      >
                        {dept}
                      </button>
                    )
                  )}
                </div>
              </div>

              {/* Job Cards with 18px rounded corners & 3D shadow lift */}
              <div className="space-y-3.5">
                {jobs
                  .filter((job) => {
                    const matchSearch =
                      job.title.toLowerCase().includes(jobsSearchTerm.toLowerCase()) ||
                      job.company.toLowerCase().includes(jobsSearchTerm.toLowerCase()) ||
                      (job.requiredSkills || []).some((s) =>
                        s.toLowerCase().includes(jobsSearchTerm.toLowerCase())
                      );
                    const matchDept =
                      jobsDeptFilter === "All" ||
                      (job.department || "").toLowerCase().includes(jobsDeptFilter.toLowerCase());
                    return matchSearch && matchDept;
                  })
                  .map((job) => {
                    const alreadyApplied = applications.some((a) => a.jobId === job.id);
                    const comp = calculateCompatibility(job);

                    return (
                      <div
                        key={job.id}
                        className="bg-white border border-[#E8E0D2] hover:border-[#B59A63] rounded-[18px] p-5 space-y-3.5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_28px_rgba(36,50,71,0.1)] shadow-[0_8px_24px_rgba(36,50,71,0.06)]"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3.5">
                          <div className="space-y-1.5 min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2.5">
                              <h3 className="font-serif font-bold text-base text-[#243247]">{job.title}</h3>
                              <span className="text-[11px] font-mono font-bold text-[#783B46] bg-[#783B46]/10 border border-[#783B46]/20 px-2.5 py-0.5 rounded-full">
                                {comp.score}% Calibrated Fit
                              </span>
                            </div>
                            <div className="text-xs text-[#5E5B54] flex flex-wrap items-center gap-2">
                              <span className="font-semibold text-[#243247]">{job.company}</span>
                              <span className="text-[#D4CAB8]">·</span>
                              <span>{job.location}</span>
                              <span className="text-[#D4CAB8]">·</span>
                              <span className="px-2 py-0.5 bg-[#F6F2E9] rounded-md border border-[#E8E0D2]/60 font-medium text-[11px]">{job.type}</span>
                            </div>
                          </div>
                        </div>

                        <p className="text-xs text-[#5E5B54] line-clamp-2 leading-relaxed">
                          {job.description}
                        </p>

                        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#E8E0D2] text-[11px]">
                          <span className="font-semibold text-[#5E5B54] mr-1">Required Skills:</span>
                          {(job.requiredSkills || []).map((skill) => (
                            <span
                              key={skill}
                              className="px-2 py-0.5 bg-[#F6F2E9] text-[#243247] rounded-md border border-[#E8E0D2] font-medium"
                            >
                              {skill}
                            </span>
                          ))}
                        </div>

                        {/* Card Footer: Salary band on left, Apply & View Details CTA on bottom-right */}
                        <div className="pt-3.5 border-t border-[#E8E0D2] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-center gap-2 text-xs text-[#5E5B54]">
                            <span className="font-mono font-semibold text-[#243247] text-xs">
                              {job.salaryRange || 'Competitive'}
                            </span>
                            <span className="text-[#D4CAB8]">·</span>
                            <span className="text-[11px] text-[#5E5B54]">{job.department || 'Technical'}</span>
                          </div>

                          <div className="flex items-center gap-3 self-end sm:self-auto ml-auto">
                            <button
                              type="button"
                              disabled={alreadyApplied}
                              onClick={() => handleApply(job)}
                              className={`px-4 py-2.5 rounded-full text-xs font-semibold cursor-pointer transition-all ${
                                alreadyApplied
                                  ? "bg-[#E8E0D2] text-[#5E5B54] border border-[#D4CAB8] cursor-default"
                                  : "bg-[#783B46] hover:bg-[#622e37] text-white shadow-[0_4px_12px_rgba(120,59,70,0.25)] hover:shadow-[0_6px_16px_rgba(120,59,70,0.35)]"
                              }`}
                            >
                              {alreadyApplied ? "Applied ✓" : "Apply Now →"}
                            </button>

                            <ViewDetailsButton
                              onClick={() => onSelectJob(job)}
                              ariaLabel={`View details for ${job.title} at ${job.company}`}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}

          {/* ======================================================== */}
          {/* TAB 3: MY APPLICATIONS                                   */}
          {/* ======================================================== */}
          {activeTab === "applications" && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E8E0D2] pb-2">
                <div>
                  <h2 className="font-serif text-base sm:text-lg font-bold text-[#243247]">
                    My Submitted Applications ({applications.length})
                  </h2>
                  <p className="text-xs text-[#5E5B54] mt-0.5">
                    Track evaluation decisions and inspect calibrated match evidence.
                  </p>
                </div>

                <div className="flex items-center gap-1 bg-[#E8E0D2]/70 p-1 rounded-full border border-[#E8E0D2] text-xs">
                  {["All", "Applied", "Under Review", "Accepted", "Rejected"].map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setAppStatusFilter(st)}
                      className={`px-3 py-1 rounded-full text-[11px] font-medium transition-all cursor-pointer ${
                        appStatusFilter === st
                          ? "bg-white text-[#243247] font-bold shadow-2xs"
                          : "text-[#5E5B54] hover:text-[#243247]"
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              {filteredApplications.length === 0 ? (
                <div className="p-8 sm:p-10 border border-[#E8E0D2] rounded-[18px] bg-white text-center space-y-2 shadow-[0_8px_24px_rgba(36,50,71,0.06)]">
                  <Clock className="w-8 h-8 text-[#B59A63] mx-auto" />
                  <div className="text-sm font-bold text-[#243247]">No applications found</div>
                  <p className="text-xs text-[#5E5B54] max-w-sm mx-auto">
                    You haven't submitted any applications under this filter. Explore open jobs in the directory to apply.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredApplications.map((app) => (
                    <div
                      key={app.id}
                      onClick={() => setSelectedAppModal(app)}
                      className="border border-[#E8E0D2] hover:border-[#B59A63] rounded-[18px] p-5 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_28px_rgba(36,50,71,0.1)] shadow-[0_8px_24px_rgba(36,50,71,0.06)]"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <h3 className="font-serif font-bold text-sm sm:text-base text-[#243247] truncate">
                            {app.jobTitle}
                          </h3>
                          <span className="text-[11px] font-mono font-bold text-[#783B46] bg-[#783B46]/10 border border-[#783B46]/20 px-2 py-0.5 rounded-full">
                            {app.matchPercentage}% Fit
                          </span>
                        </div>
                        <div className="text-[11px] text-[#5E5B54] flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-[#243247]">{app.company}</span>
                          <span className="text-[#D4CAB8]">·</span>
                          <span>Submitted {app.appliedAt}</span>
                          {app.uploadedFileName && (
                            <>
                              <span className="text-[#D4CAB8]">·</span>
                              <span className="font-mono text-[#5E5B54]">{app.uploadedFileName}</span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0">
                        <span
                          className={`text-xs font-semibold px-3 py-1 rounded-full border ${
                            app.status === "Accepted"
                              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                              : app.status === "Under Review"
                              ? "bg-amber-50 text-amber-900 border-amber-200"
                              : app.status === "Rejected"
                              ? "bg-rose-50 text-rose-800 border-rose-200"
                              : "bg-[#F6F2E9] text-[#243247] border-[#E8E0D2]"
                          }`}
                        >
                          {app.status}
                        </span>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedAppModal(app);
                          }}
                          className="px-3 py-1.5 text-xs text-[#243247] hover:bg-[#F6F2E9] border border-[#E8E0D2] rounded-xl font-semibold transition-colors cursor-pointer shadow-2xs"
                        >
                          Inspect Details
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ======================================================== */}
          {/* TAB 4: MY PROFILE                                        */}
          {/* ======================================================== */}
          {activeTab === "profile" && (
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-[#E8E0D2] pb-2">
                <div>
                  <h2 className="font-serif text-base sm:text-lg font-bold text-[#243247]">
                    My Candidate Profile & Records
                  </h2>
                  <p className="text-xs text-[#5E5B54] mt-0.5">
                    Manage contact info, work history, academic credentials, and projects.
                  </p>
                </div>
              </div>

              {/* Bio & Contact Details */}
              <div className="bg-white border border-[#E8E0D2] rounded-[18px] p-5 sm:p-6 space-y-3.5 shadow-[0_8px_24px_rgba(36,50,71,0.06)]">
                <h3 className="font-serif font-bold text-sm text-[#243247]">
                  Executive Bio & Professional Summary
                </h3>
                <textarea
                  rows={3}
                  value={profile.bio || ""}
                  onChange={(e) => onUpdateProfile({ ...profile, bio: e.target.value })}
                  placeholder="Summarize your professional specialization and engineering background..."
                  className="w-full p-3 text-xs bg-[#F6F2E9]/40 border border-[#E8E0D2] text-[#292929] rounded-xl focus:border-[#783B46] focus:bg-white focus:outline-hidden transition-colors leading-relaxed"
                />
              </div>

              {/* Skills Editor */}
              <div className="bg-white border border-[#E8E0D2] rounded-[18px] p-5 sm:p-6 space-y-3.5 shadow-[0_8px_24px_rgba(36,50,71,0.06)]">
                <div className="flex items-center justify-between">
                  <h3 className="font-serif font-bold text-sm text-[#243247]">
                    Verified Technical Skills ({(profile.skills || []).length})
                  </h3>
                </div>

                <div className="flex flex-wrap gap-2">
                  {(profile.skills || []).map((skill, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1.5 text-xs px-3 py-1 rounded-full bg-[#F6F2E9] text-[#243247] border border-[#E8E0D2] font-medium"
                    >
                      <span>{skill}</span>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateProfile({
                            ...profile,
                            skills: profile.skills.filter((_, i) => i !== idx)
                          })
                        }
                        className="text-[#5E5B54] hover:text-[#783B46] cursor-pointer ml-0.5"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>

                <div className="flex items-center gap-2 pt-2">
                  <input
                    type="text"
                    value={newSkillInput}
                    onChange={(e) => setNewSkillInput(e.target.value)}
                    placeholder="Add skill (e.g. Docker, GraphQL)..."
                    className="flex-1 px-3.5 py-2 text-xs bg-[#F6F2E9]/40 border border-[#E8E0D2] rounded-xl focus:border-[#783B46] focus:bg-white focus:outline-hidden"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newSkillInput.trim()) return;
                      onUpdateProfile({
                        ...profile,
                        skills: Array.from(new Set([...(profile.skills || []), newSkillInput.trim()]))
                      });
                      setNewSkillInput("");
                    }}
                    className="px-4 py-2 bg-[#243247] hover:bg-[#192434] text-white rounded-xl text-xs font-semibold cursor-pointer shadow-2xs transition-colors"
                  >
                    Add Skill
                  </button>
                </div>
              </div>

              {/* Work Experience */}
              <div className="bg-white border border-[#E8E0D2] rounded-[18px] p-5 sm:p-6 space-y-3.5 shadow-[0_8px_24px_rgba(36,50,71,0.06)]">
                <div className="flex items-center justify-between">
                  <h3 className="font-serif font-bold text-sm text-[#243247]">
                    Employment History ({(profile.experience || []).length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowAddExp(!showAddExp)}
                    className="text-xs text-[#783B46] hover:text-[#622e37] font-semibold cursor-pointer flex items-center gap-1 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Role</span>
                  </button>
                </div>

                {showAddExp && (
                  <div className="p-4 bg-[#F6F2E9]/60 border border-[#E8E0D2] rounded-xl space-y-2.5 text-xs">
                    <input
                      type="text"
                      placeholder="Role (e.g. Frontend Engineer)"
                      value={newExpRole}
                      onChange={(e) => setNewExpRole(e.target.value)}
                      className="w-full p-2.5 bg-white border border-[#E8E0D2] rounded-lg"
                    />
                    <input
                      type="text"
                      placeholder="Company"
                      value={newExpCompany}
                      onChange={(e) => setNewExpCompany(e.target.value)}
                      className="w-full p-2.5 bg-white border border-[#E8E0D2] rounded-lg"
                    />
                    <input
                      type="text"
                      placeholder="Duration (e.g. 2022 - Present)"
                      value={newExpDuration}
                      onChange={(e) => setNewExpDuration(e.target.value)}
                      className="w-full p-2.5 bg-white border border-[#E8E0D2] rounded-lg"
                    />
                    <textarea
                      placeholder="Key achievements and technologies used..."
                      rows={2}
                      value={newExpDesc}
                      onChange={(e) => setNewExpDesc(e.target.value)}
                      className="w-full p-2.5 bg-white border border-[#E8E0D2] rounded-lg"
                    />
                    <div className="flex justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setShowAddExp(false)}
                        className="px-3 py-1.5 bg-white border border-[#E8E0D2] text-[#5E5B54] rounded-lg cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (!newExpRole.trim() || !newExpCompany.trim()) return;
                          onUpdateProfile({
                            ...profile,
                            experience: [
                              ...(profile.experience || []),
                              {
                                id: `exp-${Date.now()}`,
                                role: newExpRole,
                                company: newExpCompany,
                                duration: newExpDuration,
                                description: newExpDesc
                              }
                            ]
                          });
                          setShowAddExp(false);
                          setNewExpRole("");
                          setNewExpCompany("");
                          setNewExpDuration("");
                          setNewExpDesc("");
                        }}
                        className="px-4 py-1.5 bg-[#243247] hover:bg-[#192434] text-white font-semibold rounded-lg cursor-pointer transition-colors shadow-2xs"
                      >
                        Save Role
                      </button>
                    </div>
                  </div>
                )}

                <div className="space-y-3">
                  {(profile.experience || []).map((exp, i) => (
                    <div key={i} className="border-l-2 border-[#783B46] pl-3.5 py-1 space-y-0.5">
                      <div className="font-semibold text-xs text-[#243247]">{exp.role}</div>
                      <div className="text-[11px] text-[#5E5B54]">
                        {exp.company} · {exp.duration}
                      </div>
                      <p className="text-xs text-[#5E5B54] pt-0.5 leading-relaxed">{exp.description}</p>
                    </div>
                  ))}
                  {(!profile.experience || profile.experience.length === 0) && (
                    <p className="text-xs text-[#5E5B54] italic py-1">
                      No commercial work history listed (student / entry-level profile).
                    </p>
                  )}
                </div>
              </div>

              {/* Education */}
              <div className="bg-white border border-[#E8E0D2] rounded-[18px] p-5 sm:p-6 space-y-3.5 shadow-[0_8px_24px_rgba(36,50,71,0.06)]">
                <div className="flex items-center justify-between">
                  <h3 className="font-serif font-bold text-sm text-[#243247]">
                    Education Credentials ({(profile.education || []).length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowAddEdu(!showAddEdu)}
                    className="text-xs text-[#783B46] hover:text-[#622e37] font-semibold cursor-pointer flex items-center gap-1 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Degree</span>
                  </button>
                </div>

                {showAddEdu && (
                  <div className="p-4 bg-[#F6F2E9]/60 border border-[#E8E0D2] rounded-xl space-y-2.5 text-xs">
                    <input
                      type="text"
                      placeholder="Degree (e.g. BS Computer Science)"
                      value={newEduDegree}
                      onChange={(e) => setNewEduDegree(e.target.value)}
                      className="w-full p-2.5 bg-white border border-[#E8E0D2] rounded-lg"
                    />
                    <input
                      type="text"
                      placeholder="Institution / University"
                      value={newEduInstitution}
                      onChange={(e) => setNewEduInstitution(e.target.value)}
                      className="w-full p-2.5 bg-white border border-[#E8E0D2] rounded-lg"
                    />
                    <input
                      type="text"
                      placeholder="Year (e.g. 2024)"
                      value={newEduYear}
                      onChange={(e) => setNewEduYear(e.target.value)}
                      className="w-full p-2.5 bg-white border border-[#E8E0D2] rounded-lg"
                    />
                    <div className="flex justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setShowAddEdu(false)}
                        className="px-3 py-1.5 bg-white border border-[#E8E0D2] text-[#5E5B54] rounded-lg cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (!newEduDegree.trim() || !newEduInstitution.trim()) return;
                          onUpdateProfile({
                            ...profile,
                            education: [
                              ...(profile.education || []),
                              {
                                id: `edu-${Date.now()}`,
                                degree: newEduDegree,
                                institution: newEduInstitution,
                                year: newEduYear
                              }
                            ]
                          });
                          setShowAddEdu(false);
                          setNewEduDegree("");
                          setNewEduInstitution("");
                          setNewEduYear("");
                        }}
                        className="px-4 py-1.5 bg-[#243247] hover:bg-[#192434] text-white font-semibold rounded-lg cursor-pointer transition-colors shadow-2xs"
                      >
                        Save Degree
                      </button>
                    </div>
                  </div>
                )}

                <div className="space-y-2.5">
                  {(profile.education || []).map((edu, i) => (
                    <div key={i} className="text-xs text-[#292929] bg-[#F6F2E9]/40 p-3 rounded-xl border border-[#E8E0D2]">
                      <span className="font-semibold text-[#243247]">{edu.degree}</span> · {edu.institution} ({edu.year})
                    </div>
                  ))}
                  {(!profile.education || profile.education.length === 0) && (
                    <p className="text-xs text-[#5E5B54] italic py-1">No education credentials documented.</p>
                  )}
                </div>
              </div>

              {/* Projects */}
              <div className="bg-white border border-[#E8E0D2] rounded-[18px] p-5 sm:p-6 space-y-3.5 shadow-[0_8px_24px_rgba(36,50,71,0.06)]">
                <div className="flex items-center justify-between">
                  <h3 className="font-serif font-bold text-sm text-[#243247]">
                    Technical Projects ({(profile.projects || []).length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowAddProj(!showAddProj)}
                    className="text-xs text-[#783B46] hover:text-[#622e37] font-semibold cursor-pointer flex items-center gap-1 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Project</span>
                  </button>
                </div>

                {showAddProj && (
                  <div className="p-4 bg-[#F6F2E9]/60 border border-[#E8E0D2] rounded-xl space-y-2.5 text-xs">
                    <input
                      type="text"
                      placeholder="Project Title"
                      value={newProjTitle}
                      onChange={(e) => setNewProjTitle(e.target.value)}
                      className="w-full p-2.5 bg-white border border-[#E8E0D2] rounded-lg"
                    />
                    <input
                      type="text"
                      placeholder="Technologies (comma separated)"
                      value={newProjTech}
                      onChange={(e) => setNewProjTech(e.target.value)}
                      className="w-full p-2.5 bg-white border border-[#E8E0D2] rounded-lg"
                    />
                    <textarea
                      placeholder="Project overview..."
                      rows={2}
                      value={newProjDesc}
                      onChange={(e) => setNewProjDesc(e.target.value)}
                      className="w-full p-2.5 bg-white border border-[#E8E0D2] rounded-lg"
                    />
                    <div className="flex justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setShowAddProj(false)}
                        className="px-3 py-1.5 bg-white border border-[#E8E0D2] text-[#5E5B54] rounded-lg cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (!newProjTitle.trim()) return;
                          onUpdateProfile({
                            ...profile,
                            projects: [
                              ...(profile.projects || []),
                              {
                                id: `proj-${Date.now()}`,
                                title: newProjTitle,
                                description: newProjDesc,
                                tech: newProjTech ? newProjTech.split(",").map((s) => s.trim()) : []
                              }
                            ]
                          });
                          setShowAddProj(false);
                          setNewProjTitle("");
                          setNewProjDesc("");
                          setNewProjTech("");
                        }}
                        className="px-4 py-1.5 bg-[#243247] hover:bg-[#192434] text-white font-semibold rounded-lg cursor-pointer transition-colors shadow-2xs"
                      >
                        Save Project
                      </button>
                    </div>
                  </div>
                )}

                <div className="space-y-2.5">
                  {(profile.projects || []).map((proj, i) => (
                    <div key={i} className="text-xs text-[#292929] bg-[#F6F2E9]/40 p-3.5 rounded-xl border border-[#E8E0D2] space-y-1">
                      <div className="font-semibold text-[#243247]">{proj.title}</div>
                      <p className="text-[#5E5B54] leading-relaxed">{proj.description}</p>
                    </div>
                  ))}
                  {(!profile.projects || profile.projects.length === 0) && (
                    <p className="text-xs text-[#5E5B54] italic py-1">No projects listed yet.</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ======================================================== */}
          {/* TAB 5: CV AUDIT & CRITERIA BENCHMARKING                  */}
          {/* ======================================================== */}
          {activeTab === "my-cv" && (
            <div className="space-y-6">
              {/* Header Banner */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E8E0D2] pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#783B46]" />
                    <h2 className="font-serif text-lg sm:text-xl font-bold text-[#243247]">
                      CV Audit & Criteria Benchmarking
                    </h2>
                  </div>
                  <p className="text-xs text-[#5E5B54] mt-0.5">
                    Upload your CV (PDF, DOC/DOCX, TXT, or scanned image), provide your evaluation criteria, and evaluate alignment with Gemini AI.
                  </p>
                </div>

                {profile.uploadedFileName && (
                  <div className="flex items-center gap-2 self-start sm:self-auto bg-[#F6F2E9] px-3 py-1.5 rounded-xl border border-[#E8E0D2] shadow-2xs">
                    <FileText className="w-3.5 h-3.5 text-[#783B46]" />
                    <span className="text-[11px] font-mono font-medium text-[#243247] truncate max-w-[200px]">
                      {profile.uploadedFileName}
                    </span>
                  </div>
                )}
              </div>

              {/* Status notifications */}
              {uploadErrorMessage && (
                <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-start gap-2 shadow-sm animate-in fade-in">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <div className="flex-1 leading-relaxed">
                    <span className="font-semibold block">Notice:</span>
                    {uploadErrorMessage}
                  </div>
                  <button
                    type="button"
                    onClick={() => setUploadErrorMessage(null)}
                    className="text-rose-500 hover:text-rose-700 cursor-pointer p-0.5"
                    aria-label="Dismiss error"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
              {uploadSuccessMessage && (
                <div className="p-3.5 bg-emerald-50 border border-emerald-300 rounded-xl text-xs text-emerald-900 flex items-start gap-2 font-medium shadow-sm animate-in fade-in">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div className="flex-1 leading-relaxed">{uploadSuccessMessage}</div>
                  <button
                    type="button"
                    onClick={() => setUploadSuccessMessage(null)}
                    className="text-emerald-600 hover:text-emerald-800 cursor-pointer p-0.5"
                    aria-label="Dismiss success message"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Two-Column Interactive Audit Form: 1. CV Upload/Paste | 2. Criteria & Trigger */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Column 1: CV Source (Upload or Paste) */}
                <div className="lg:col-span-5 bg-white border border-[#E8E0D2] rounded-[18px] p-5 space-y-4 shadow-[0_8px_24px_rgba(36,50,71,0.06)] flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between border-b border-[#E8E0D2] pb-3 mb-3">
                      <div className="flex items-center gap-2">
                        <span className="w-6 h-6 rounded-md bg-[#243247] text-[#F6F2E9] flex items-center justify-center text-xs font-serif font-bold">
                          1
                        </span>
                        <span className="font-serif font-bold text-sm text-[#243247]">
                          CV / Resume Document
                        </span>
                      </div>

                      {/* Mode Toggle: File vs Text */}
                      <div className="inline-flex rounded-lg border border-[#E8E0D2] p-0.5 bg-[#F6F2E9]/60 text-[11px]">
                        <button
                          type="button"
                          onClick={() => setActiveUploadMode("file")}
                          className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                            activeUploadMode === "file" ? "bg-white text-[#243247] shadow-2xs font-semibold" : "text-[#5E5B54] hover:text-[#243247]"
                          }`}
                        >
                          Upload File
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveUploadMode("text")}
                          className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                            activeUploadMode === "text" ? "bg-white text-[#243247] shadow-2xs font-semibold" : "text-[#5E5B54] hover:text-[#243247]"
                          }`}
                        >
                          Paste Text
                        </button>
                      </div>
                    </div>

                    {activeUploadMode === "file" ? (
                      /* Drag & Drop File Area */
                      <div className="space-y-3">
                        <div
                          onDragOver={(e) => e.preventDefault()}
                          onDragEnter={(e) => e.preventDefault()}
                          onDrop={handleFileDrop}
                          className={`border-2 border-dashed rounded-[14px] p-6 text-center transition-all ${
                            isParsing ? "border-[#783B46] bg-[#783B46]/5" : "border-[#D4CAB8] bg-[#F6F2E9]/50 hover:bg-[#F6F2E9] hover:border-[#B59A63]"
                          }`}
                        >
                          {isParsing ? (
                            <div className="space-y-2 py-4">
                              <Loader2 className="w-7 h-7 text-[#783B46] animate-spin mx-auto" />
                              <div className="text-xs font-semibold text-[#243247]">
                                Extracting text & running OCR analysis...
                              </div>
                              <p className="text-[11px] text-[#5E5B54]">
                                Parsing document structure with multi-format engine
                              </p>
                            </div>
                          ) : (
                            <div className="space-y-2.5">
                              <UploadCloud className="w-8 h-8 text-[#B59A63] mx-auto" />
                              <div>
                                <span className="text-xs font-bold text-[#243247] block font-serif">
                                  Upload CV (PDF, DOC/DOCX, TXT, PNG/JPG)
                                </span>
                                <span className="text-[11px] text-[#5E5B54] block mt-0.5">
                                  Supports scanned PDFs & smartphone CV photos via AI OCR
                                </span>
                              </div>

                              <label className="inline-flex items-center gap-2 px-4 py-2 bg-[#783B46] hover:bg-[#622e37] text-white rounded-xl text-xs font-semibold cursor-pointer transition-all shadow-[0_4px_12px_rgba(120,59,70,0.25)] hover:shadow-[0_6px_16px_rgba(120,59,70,0.35)]">
                                <FileText className="w-3.5 h-3.5" />
                                <span>Choose Document</span>
                                <input
                                  type="file"
                                  accept=".pdf,.docx,.doc,.txt,.png,.jpg,.jpeg,.webp"
                                  onChange={handleFileUpload}
                                  className="hidden"
                                />
                              </label>
                            </div>
                          )}
                        </div>

                        {/* Active File Card */}
                        {profile.uploadedFileName && (
                          <div className="bg-[#F6F2E9]/60 border border-[#E8E0D2] rounded-xl p-3 flex items-center justify-between text-xs">
                            <div className="flex items-center gap-2 min-w-0">
                              <div className="w-7 h-7 rounded-lg bg-[#243247] text-[#F6F2E9] flex items-center justify-center shrink-0">
                                <FileCheck2 className="w-3.5 h-3.5" />
                              </div>
                              <div className="min-w-0">
                                <div className="font-semibold text-[#243247] truncate">
                                  {profile.uploadedFileName}
                                </div>
                                <div className="text-[10px] text-[#5E5B54]">
                                  {(profile.skills || []).length} skills · {(profile.education || []).length} credentials · {(profile.experience || []).length} roles
                                </div>
                              </div>
                            </div>
                            <span className="text-[10px] font-mono uppercase font-bold text-emerald-700 bg-emerald-100/80 px-2 py-0.5 rounded-md border border-emerald-200 shrink-0">
                              Ready
                            </span>
                          </div>
                        )}
                      </div>
                    ) : (
                      /* Plaintext Resume Option */
                      <div className="space-y-2.5">
                        <textarea
                          rows={6}
                          value={rawCVText}
                          onChange={(e) => setRawCVText(e.target.value)}
                          placeholder="Paste resume or CV text directly here (including education, technical competencies, work history, or academic projects)..."
                          className="w-full p-3 text-xs bg-[#F6F2E9]/40 border border-[#E8E0D2] rounded-xl focus:border-[#783B46] focus:bg-white focus:outline-hidden font-mono text-[#292929] leading-relaxed"
                        />
                        <div className="flex justify-between items-center text-[11px] text-[#5E5B54]">
                          <span>{rawCVText.length} characters</span>
                          <button
                            type="button"
                            disabled={isParsing || !rawCVText.trim()}
                            onClick={() => executeCVParsing("Pasted_CV.txt", rawCVText)}
                            className="px-3.5 py-1.5 bg-[#243247] hover:bg-[#192434] text-white text-xs font-semibold rounded-xl disabled:opacity-50 cursor-pointer transition-colors shadow-2xs"
                          >
                            {isParsing ? "Parsing..." : "Extract CV Data"}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="pt-3 border-t border-[#E8E0D2] flex items-center justify-between text-[11px] text-[#5E5B54]">
                    <span>Format: PDF, Word, TXT, OCR</span>
                    <span>Safe Server-Side Extraction</span>
                  </div>
                </div>

                {/* Column 2: Criteria Textarea & Action Controls (Requirement 2 & 3) */}
                <div className="lg:col-span-7 bg-white border border-[#E8E0D2] rounded-[18px] p-5 space-y-4 shadow-[0_8px_24px_rgba(36,50,71,0.06)] flex flex-col justify-between">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between border-b border-[#E8E0D2] pb-3">
                      <div className="flex items-center gap-2">
                        <span className="w-6 h-6 rounded-md bg-[#783B46] text-white flex items-center justify-center text-xs font-serif font-bold">
                          2
                        </span>
                        <div>
                          <span className="font-serif font-bold text-sm text-[#243247] block">
                            Evaluation Criteria & Job Requirements
                          </span>
                          <span className="text-[11px] text-[#5E5B54] block">
                            Paste the target job description or specific evaluation rubrics
                          </span>
                        </div>
                      </div>

                      {auditCriteria && (
                        <button
                          type="button"
                          onClick={() => setAuditCriteria("")}
                          className="text-[11px] text-[#783B46] hover:underline cursor-pointer"
                        >
                          Clear
                        </button>
                      )}
                    </div>

                    {/* Quick Preset Criteria Chips */}
                    <div className="space-y-1.5">
                      <span className="text-[10px] font-bold text-[#5E5B54] uppercase tracking-wider block">
                        Quick Preset Benchmarks:
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          {
                            title: "Full-Stack Engineer",
                            criteria: "Seeking a Senior Full-Stack Engineer with 3+ years experience. Requirements: React, TypeScript, Node.js, REST/GraphQL APIs, PostgreSQL or MongoDB, Docker, Git, CI/CD pipelines, and writing clean, tested, production-ready code."
                          },
                          {
                            title: "Cloud & DevOps",
                            criteria: "Requirements: 4+ years managing cloud infrastructure. Proficiency in Docker, Kubernetes container orchestration, Terraform/IaC, AWS or GCP, Linux administration, CI/CD pipelines, monitoring, and security best practices."
                          },
                          {
                            title: "Frontend Specialist",
                            criteria: "Looking for a Frontend Specialist experienced in React 18/19, Next.js, TypeScript, Tailwind CSS, component architecture, responsive design, web performance optimization, and accessibility standards."
                          },
                          {
                            title: "Data & AI Solutions",
                            criteria: "Requirements: Python, SQL, REST APIs, machine learning pipelines, experience with modern LLMs and generative AI APIs (e.g., Gemini), Vector DBs, data extraction, and deploying intelligent features."
                          }
                        ].map((preset, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setAuditCriteria(preset.criteria)}
                            className="px-2.5 py-1 rounded-lg text-[11px] font-medium bg-[#F6F2E9] hover:bg-[#E8E0D2] text-[#243247] border border-[#E8E0D2] transition-colors cursor-pointer flex items-center gap-1"
                          >
                            <span>+</span>
                            <span>{preset.title}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Textarea for Criteria */}
                    <div className="space-y-1">
                      <textarea
                        rows={5}
                        value={auditCriteria}
                        onChange={(e) => setAuditCriteria(e.target.value)}
                        placeholder="Paste target job requirements, criteria, or competencies here...&#10;Example: 'Looking for a Senior React Engineer with 4+ years experience in TypeScript, Node.js, GraphQL, AWS, and unit testing. Must have strong system architecture skills and agile team experience.'"
                        className="w-full p-3 text-xs bg-[#F6F2E9]/40 border border-[#E8E0D2] rounded-xl focus:border-[#783B46] focus:bg-white focus:outline-hidden text-[#292929] leading-relaxed resize-y font-sans"
                      />
                      <div className="flex justify-between items-center text-[10px] text-[#5E5B54]">
                        <span>Be specific with required skills, years of experience, and degrees.</span>
                        <span>{auditCriteria.length} characters</span>
                      </div>
                    </div>
                  </div>

                  {/* Primary "Analyze CV" Button (Requirement 3 & 4) */}
                  <div className="pt-3 border-t border-[#E8E0D2] flex flex-col sm:flex-row items-center justify-between gap-3">
                    <span className="text-[11px] text-[#5E5B54]">
                      Powered by server-side Gemini AI
                    </span>

                    <button
                      type="button"
                      disabled={isAnalyzing}
                      onClick={() => handleRunFullAnalysis()}
                      className="w-full sm:w-auto px-6 py-2.5 bg-[#783B46] hover:bg-[#622e37] disabled:opacity-50 text-white rounded-xl text-xs font-semibold cursor-pointer transition-all flex items-center justify-center gap-2 shadow-[0_4px_14px_rgba(120,59,70,0.3)] hover:shadow-[0_6px_18px_rgba(120,59,70,0.4)]"
                    >
                      {isAnalyzing ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Auditing with Gemini AI...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-4 h-4 text-[#B59A63]" />
                          <span>Analyze CV</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>

              {/* In-Flight Analysis Progress Card */}
              {isAnalyzing && (
                <div className="bg-white border-2 border-[#783B46]/30 rounded-[18px] p-6 space-y-3 shadow-md text-center">
                  <Loader2 className="w-8 h-8 text-[#783B46] animate-spin mx-auto" />
                  <div>
                    <h3 className="font-serif font-bold text-sm text-[#243247]">
                      Analyzing CV Against Target Criteria...
                    </h3>
                    <p className="text-xs text-[#5E5B54] mt-0.5">
                      Cross-referencing technical skills, qualifications, project experience, and calculating ATS alignment score.
                    </p>
                  </div>
                  <div className="max-w-md mx-auto grid grid-cols-3 gap-2 text-[10px] text-[#5E5B54] pt-2">
                    <div className="bg-[#F6F2E9] p-2 rounded-lg border border-[#E8E0D2] font-medium text-[#243247]">
                      ✓ Parsing Credentials
                    </div>
                    <div className="bg-[#783B46]/10 p-2 rounded-lg border border-[#783B46]/30 font-semibold text-[#783B46] animate-pulse">
                      ⟳ Auditing Criteria
                    </div>
                    <div className="bg-[#F6F2E9] p-2 rounded-lg border border-[#E8E0D2]">
                      Synthesizing Advice
                    </div>
                  </div>
                </div>
              )}

              {/* Complete Analysis Results on the Same Page (Requirement 5 & 6) */}
              {profile.cvAnalysis && !isAnalyzing && (
                <div
                  id="cv-audit-results"
                  className="bg-white border border-[#E8E0D2] rounded-[18px] p-5 sm:p-7 space-y-6 shadow-[0_8px_24px_rgba(36,50,71,0.06)]"
                >
                  {/* Results Header: Score & Executive Rating */}
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#E8E0D2] pb-5">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Award className="w-5 h-5 text-[#B59A63]" />
                        <h3 className="font-serif font-bold text-lg text-[#243247]">
                          CV Audit & Criteria Evaluation Results
                        </h3>
                      </div>
                      <p className="text-xs text-[#5E5B54]">
                        Objective match score and comprehensive gap breakdown based on verified credentials.
                      </p>
                    </div>

                    {/* Match Score Display */}
                    <div className="flex items-center gap-4 bg-[#F6F2E9] p-3 rounded-2xl border border-[#E8E0D2] self-start md:self-auto">
                      <div className="text-right">
                        <div className="text-2xl font-bold font-mono text-[#783B46] leading-none">
                          {profile.cvAnalysis.atsScore}/100
                        </div>
                        <span className="text-[10px] text-[#5E5B54] font-medium uppercase tracking-wider block mt-0.5">
                          ATS Match Score
                        </span>
                      </div>
                      <div className="h-8 w-px bg-[#E8E0D2]" />
                      <div>
                        <span className="inline-block px-2.5 py-1 rounded-full text-xs font-semibold bg-[#243247] text-white">
                          {profile.cvAnalysis.matchRating || (profile.cvAnalysis.atsScore >= 75 ? "Strong Match" : "Moderate Match")}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Summary Callout Card */}
                  <div className="bg-[#F6F2E9]/60 border border-[#E8E0D2] rounded-2xl p-4.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold font-serif text-[#243247] flex items-center gap-1.5">
                        <Info className="w-3.5 h-3.5 text-[#B59A63]" />
                        <span>Executive Match Assessment</span>
                      </span>
                      {profile.cvAnalysis.criteriaUsed && (
                        <span className="text-[10px] font-mono text-[#5E5B54] bg-white px-2 py-0.5 rounded-md border border-[#E8E0D2] max-w-[250px] truncate">
                          Benchmark: {profile.cvAnalysis.criteriaUsed}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#292929] leading-relaxed">
                      {profile.cvAnalysis.summary}
                    </p>
                  </div>

                  {/* 2-Column Grid: Skills & Technology Analysis */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {/* Card 1: Relevant Skills (Present in CV and Matching Criteria) */}
                    <div className="border border-emerald-200 bg-emerald-50/40 rounded-2xl p-4.5 space-y-3 shadow-2xs">
                      <div className="flex items-center justify-between border-b border-emerald-200/70 pb-2.5">
                        <span className="text-xs font-bold text-emerald-950 flex items-center gap-1.5 font-serif">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          <span>Relevant Matching Skills</span>
                        </span>
                        <span className="text-[10px] font-semibold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-full border border-emerald-200">
                          {(profile.cvAnalysis.relevantSkills || []).length} Verified
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {(profile.cvAnalysis.relevantSkills || []).length > 0 ? (
                          profile.cvAnalysis.relevantSkills.map((skill, i) => (
                            <span
                              key={i}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-emerald-100/90 text-emerald-900 border border-emerald-300"
                            >
                              <Check className="w-3 h-3 text-emerald-700" />
                              <span>{skill}</span>
                            </span>
                          ))
                        ) : (
                          <p className="text-xs text-emerald-800 italic">No direct keyword overlap detected with criteria.</p>
                        )}
                      </div>
                    </div>

                    {/* Card 2: Missing Skills & Technology Gaps */}
                    <div className="border border-amber-200 bg-amber-50/40 rounded-2xl p-4.5 space-y-3 shadow-2xs">
                      <div className="flex items-center justify-between border-b border-amber-200/70 pb-2.5">
                        <span className="text-xs font-bold text-amber-950 flex items-center gap-1.5 font-serif">
                          <AlertCircle className="w-4 h-4 text-amber-600" />
                          <span>Missing Skills & Keyword Gaps</span>
                        </span>
                        <span className="text-[10px] font-semibold text-amber-900 bg-amber-100 px-2 py-0.5 rounded-full border border-amber-300">
                          {(profile.cvAnalysis.missingSkills || []).length} Gaps
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {(profile.cvAnalysis.missingSkills || []).length > 0 ? (
                          profile.cvAnalysis.missingSkills.map((skill, i) => (
                            <span
                              key={i}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-amber-100 text-amber-950 border border-amber-300"
                            >
                              <span className="text-amber-700 font-bold">•</span>
                              <span>{skill}</span>
                            </span>
                          ))
                        ) : (
                          <p className="text-xs text-emerald-800">No critical missing skill gaps identified against criteria!</p>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* 2-Column Grid: Qualifications & Experience Assessments */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {/* Card 3: Qualifications & Academic Credentials */}
                    <div className="border border-[#E8E0D2] bg-white rounded-2xl p-4.5 space-y-3 shadow-2xs">
                      <div className="flex items-center justify-between border-b border-[#E8E0D2] pb-2.5">
                        <span className="text-xs font-bold text-[#243247] flex items-center gap-1.5 font-serif">
                          <GraduationCap className="w-4 h-4 text-[#783B46]" />
                          <span>Qualifications & Credentials</span>
                        </span>
                        <span className="text-[10px] text-[#5E5B54]">Academic Verification</span>
                      </div>

                      <ul className="space-y-2 text-xs text-[#292929]">
                        {(profile.cvAnalysis.qualifications || []).length > 0 ? (
                          profile.cvAnalysis.qualifications.map((q, i) => (
                            <li key={i} className="flex items-start gap-2 bg-[#F6F2E9]/40 p-2.5 rounded-xl border border-[#E8E0D2]">
                              <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                              <span>{q}</span>
                            </li>
                          ))
                        ) : (
                          <li className="text-[#5E5B54] italic">No formal qualifications documented in CV profile.</li>
                        )}
                      </ul>
                    </div>

                    {/* Card 4: Experience Assessment */}
                    <div className="border border-[#E8E0D2] bg-white rounded-2xl p-4.5 space-y-3 shadow-2xs">
                      <div className="flex items-center justify-between border-b border-[#E8E0D2] pb-2.5">
                        <span className="text-xs font-bold text-[#243247] flex items-center gap-1.5 font-serif">
                          <Briefcase className="w-4 h-4 text-[#243247]" />
                          <span>Experience & Seniority Evaluation</span>
                        </span>
                        <span className="text-[10px] text-[#5E5B54]">Role Alignment</span>
                      </div>

                      <p className="text-xs text-[#292929] leading-relaxed bg-[#F6F2E9]/40 p-3 rounded-xl border border-[#E8E0D2]">
                        {profile.cvAnalysis.experienceAssessment || "Candidate credentials analyzed for commercial and academic experience."}
                      </p>
                    </div>
                  </div>

                  {/* Card 5: Matching Requirements Checklist */}
                  {(profile.cvAnalysis.matchingRequirements || []).length > 0 && (
                    <div className="border border-[#E8E0D2] bg-white rounded-2xl p-4.5 space-y-3 shadow-2xs">
                      <div className="flex items-center justify-between border-b border-[#E8E0D2] pb-2.5">
                        <span className="text-xs font-bold text-[#243247] flex items-center gap-1.5 font-serif">
                          <ListChecks className="w-4 h-4 text-[#783B46]" />
                          <span>Criteria Requirements Satisfied</span>
                        </span>
                        <span className="text-[10px] text-emerald-700 font-semibold bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                          {profile.cvAnalysis.matchingRequirements.length} Criteria Met
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {profile.cvAnalysis.matchingRequirements.map((req, i) => (
                          <div
                            key={i}
                            className="flex items-start gap-2 p-2.5 rounded-xl bg-emerald-50/30 border border-emerald-100 text-xs text-[#292929]"
                          >
                            <span className="text-emerald-700 font-bold shrink-0">✓</span>
                            <span className="leading-snug">{req}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Card 6: Actionable Improvement Suggestions */}
                  {(profile.cvAnalysis.improvementSuggestions || []).length > 0 && (
                    <div className="border border-[#B59A63]/40 bg-[#F6F2E9]/40 rounded-2xl p-5 space-y-3 shadow-2xs">
                      <div className="flex items-center justify-between border-b border-[#E8E0D2] pb-2.5">
                        <span className="text-xs font-bold text-[#243247] flex items-center gap-1.5 font-serif">
                          <TrendingUp className="w-4 h-4 text-[#B59A63]" />
                          <span>Actionable Suggestions to Boost Alignment</span>
                        </span>
                        <span className="text-[10px] text-[#783B46] font-semibold">ATS Optimization</span>
                      </div>

                      <div className="space-y-2">
                        {profile.cvAnalysis.improvementSuggestions.map((tip, i) => (
                          <div
                            key={i}
                            className="flex items-start gap-3 p-3 bg-white rounded-xl border border-[#E8E0D2] text-xs text-[#292929]"
                          >
                            <span className="w-5 h-5 rounded-full bg-[#783B46] text-white flex items-center justify-center font-bold text-[10px] shrink-0 mt-0.5">
                              {i + 1}
                            </span>
                            <span className="leading-relaxed">{tip}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Card 7: Strengths & Weaknesses Detailed Comparison */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {/* Strengths */}
                    <div className="space-y-2 border border-[#E8E0D2] p-4 rounded-xl bg-white shadow-2xs">
                      <span className="font-semibold text-xs text-[#243247] flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Candidate Standout Strengths:</span>
                      </span>
                      <ul className="space-y-1.5 text-xs text-[#292929]">
                        {(profile.cvAnalysis.strengths || []).map((s, i) => (
                          <li key={i} className="flex items-start gap-1.5">
                            <span className="text-emerald-700 font-bold">✓</span>
                            <span>{s}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Weaknesses / Gaps */}
                    <div className="space-y-2 border border-[#E8E0D2] p-4 rounded-xl bg-white shadow-2xs">
                      <span className="font-semibold text-xs text-[#783B46] flex items-center gap-1.5">
                        <AlertCircle className="w-3.5 h-3.5 text-[#783B46]" />
                        <span>Potential Interview Gaps / Weaknesses:</span>
                      </span>
                      <ul className="space-y-1.5 text-xs text-[#292929]">
                        {(profile.cvAnalysis.weaknesses || []).map((w, i) => (
                          <li key={i} className="flex items-start gap-1.5">
                            <span className="text-[#783B46] font-bold">•</span>
                            <span>{w}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {/* Action Bar at bottom */}
                  <div className="pt-4 border-t border-[#E8E0D2] flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        const summaryText = `CareerMatch AI CV Audit Results:
Score: ${profile.cvAnalysis.atsScore}/100 (${profile.cvAnalysis.matchRating || "Evaluated"})
Summary: ${profile.cvAnalysis.summary}
Relevant Skills: ${(profile.cvAnalysis.relevantSkills || []).join(", ")}
Missing Skills: ${(profile.cvAnalysis.missingSkills || []).join(", ")}
Suggestions: ${(profile.cvAnalysis.improvementSuggestions || []).join(" | ")}`;
                        navigator.clipboard?.writeText(summaryText);
                        setCopiedAudit(true);
                        setTimeout(() => setCopiedAudit(false), 2000);
                      }}
                      className="px-4 py-2 rounded-xl border border-[#E8E0D2] bg-[#F6F2E9] hover:bg-[#E8E0D2] text-[#243247] text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      {copiedAudit ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Copied to Clipboard!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5 text-[#5E5B54]" />
                          <span>Copy Audit Summary</span>
                        </>
                      )}
                    </button>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const el = document.querySelector("textarea");
                          if (el) el.focus();
                        }}
                        className="px-4 py-2 rounded-xl border border-[#E8E0D2] bg-white hover:bg-[#F6F2E9] text-[#243247] text-xs font-semibold cursor-pointer transition-colors"
                      >
                        Adjust Criteria
                      </button>

                      <button
                        type="button"
                        onClick={() => setActiveTab("jobs")}
                        className="px-4 py-2 rounded-xl bg-[#243247] hover:bg-[#192434] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors shadow-2xs"
                      >
                        <span>Find Matching Jobs</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ======================================================== */}
          {/* TAB 6: SETTINGS                                          */}
          {/* ======================================================== */}
          {activeTab === "settings" && (
            <div className="space-y-5">
              <div className="border-b border-[#E8E0D2] pb-2">
                <h2 className="font-serif text-base sm:text-lg font-bold text-[#243247]">
                  Account Settings & Preferences
                </h2>
                <p className="text-xs text-[#5E5B54] mt-0.5">
                  Manage notifications, career preferences, and security.
                </p>
              </div>

              {settingsSaved && (
                <div className="p-3.5 bg-emerald-50 border border-emerald-300 rounded-xl text-xs text-emerald-900 flex items-center gap-2 font-medium shadow-sm">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Preferences saved successfully.</span>
                </div>
              )}

              <div className="bg-white border border-[#E8E0D2] rounded-[18px] p-5 sm:p-6 space-y-4 shadow-[0_8px_24px_rgba(36,50,71,0.06)] text-xs">
                <div className="space-y-1.5">
                  <label className="font-semibold text-[#243247] block text-[11px] uppercase tracking-wider">
                    Target Compensation Band
                  </label>
                  <input
                    type="text"
                    value={targetSalary}
                    onChange={(e) => setTargetSalary(e.target.value)}
                    className="w-full p-2.5 bg-[#F6F2E9]/40 border border-[#E8E0D2] rounded-xl text-xs font-mono text-[#292929] focus:border-[#783B46] focus:bg-white focus:outline-hidden"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="font-semibold text-[#243247] block text-[11px] uppercase tracking-wider">
                    Preferred Workplace Model
                  </label>
                  <select
                    value={preferredArrangement}
                    onChange={(e) => setPreferredArrangement(e.target.value)}
                    className="w-full p-2.5 bg-[#F6F2E9]/40 border border-[#E8E0D2] rounded-xl text-xs text-[#292929] focus:border-[#783B46] focus:bg-white focus:outline-hidden"
                  >
                    <option value="Hybrid / Remote">Hybrid / Remote</option>
                    <option value="Fully Remote">Fully Remote</option>
                    <option value="Onsite">Onsite</option>
                  </select>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-[#E8E0D2]">
                  <div>
                    <span className="font-semibold text-[#243247] block">Email Match Alerts</span>
                    <span className="text-[#5E5B54] text-[11px]">
                      Notify me when new jobs match my verified core stack above 80%.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={notifyJobMatches}
                    onChange={(e) => setNotifyJobMatches(e.target.checked)}
                    className="h-4 w-4 text-[#783B46] accent-[#783B46] cursor-pointer"
                  />
                </div>

                <div className="pt-3 border-t border-[#E8E0D2] flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setSettingsSaved(true);
                      setTimeout(() => setSettingsSaved(false), 3000);
                    }}
                    className="px-5 py-2.5 bg-[#243247] hover:bg-[#192434] text-white rounded-xl text-xs font-semibold cursor-pointer shadow-2xs transition-colors"
                  >
                    Save Preferences
                  </button>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Application Detail Inspection Modal */}
      {selectedAppModal && (
        <ApplicationDetailModal
          application={selectedAppModal}
          job={jobs.find((j) => j.id === selectedAppModal.jobId)}
          onClose={() => setSelectedAppModal(null)}
          onViewJob={(job) => {
            setSelectedAppModal(null);
            onSelectJob(job);
          }}
        />
      )}
    </div>
  );
};
