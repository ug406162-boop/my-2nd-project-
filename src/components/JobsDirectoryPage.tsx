'use client';

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  Briefcase,
  Building2,
  MapPin,
  Search,
  X,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  Loader2,
  AlertCircle,
  RefreshCw,
  ArrowDownCircle,
  ListOrdered,
  ArrowLeftRight
} from 'lucide-react';
import { ViewDetailsButton } from './ViewDetailsButton';
import { BackButton } from './BackButton';
import { fetchPaginatedJobsAPI } from '../services/ai-service';
import { Job, CandidateProfile, User } from '../types';

type PaginationMode = 'prev-next' | 'numbered' | 'infinite';

const PAGE_LIMIT_OPTIONS = [3, 6, 9, 12];

function buildPageNumbers(currentPage: number, totalPages: number): (number | string)[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages: (number | string)[] = [1];
  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);

  if (start > 2) pages.push('ellipsis-left');
  for (let p = start; p <= end; p++) {
    pages.push(p);
  }
  if (end < totalPages - 1) pages.push('ellipsis-right');
  pages.push(totalPages);
  return pages;
}

interface JobsDirectoryPageProps {
  jobs: Job[];
  candidateProfile?: CandidateProfile;
  currentUser?: User | null;
  onSelectJob: (job: Job) => void;
  onNavigateToApply?: (jobId: string, job?: Job) => void;
  onNavigateHome: () => void;
  onOpenChatWithPrompt?: (prompt: string) => void;
  onOpenSignIn?: (role?: 'candidate' | 'employer') => void;
}

export const JobsDirectoryPage: React.FC<JobsDirectoryPageProps> = ({
  jobs: initialJobsProp = [],
  candidateProfile,
  currentUser,
  onSelectJob,
  onNavigateToApply,
  onNavigateHome,
  onOpenChatWithPrompt,
  onOpenSignIn
}) => {
  // Search, Filters & Sort State
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedDepartment, setSelectedDepartment] = useState('All');
  const [selectedWorkplace, setSelectedWorkplace] = useState('All');
  const [selectedExperience, setSelectedExperience] = useState('All');
  const [sortBy, setSortBy] = useState<'latest' | 'salary' | 'match'>('latest');

  // Pagination Mode & Controls State
  const [paginationMode, setPaginationMode] = useState<PaginationMode>('prev-next');
  const [pageSize, setPageSize] = useState<number>(6);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(0);
  const [totalJobs, setTotalJobs] = useState<number>(0);
  const [hasNextPage, setHasNextPage] = useState<boolean>(false);
  const [hasPreviousPage, setHasPreviousPage] = useState<boolean>(false);

  // Server-backed Jobs & Facets State
  const [jobsList, setJobsList] = useState<Job[]>([]);
  const [availableDepartments, setAvailableDepartments] = useState<string[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);
  const [apiError, setApiError] = useState<string | null>(null);

  // Refs for preventing duplicate concurrent requests & infinite scroll observer
  const listTopRef = useRef<HTMLDivElement | null>(null);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const isFetchingRef = useRef<boolean>(false);
  const requestedPagesRef = useRef<Set<number>>(new Set());
  const abortControllerRef = useRef<AbortController | null>(null);

  const candidateSkillsKey = useMemo(
    () => (candidateProfile?.skills || []).join(','),
    [candidateProfile?.skills]
  );

  // Debounce search input before firing REST API request
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchTerm);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  const resetPaginationEpoch = useCallback(() => {
    requestedPagesRef.current = new Set();
    setCurrentPage(1);
  }, []);

  const handleModeChange = (nextMode: PaginationMode) => {
    if (nextMode === paginationMode) return;
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    isFetchingRef.current = false;
    requestedPagesRef.current = new Set();
    setLoadingMore(false);
    setJobsList([]);
    setCurrentPage(1);
    setPaginationMode(nextMode);
  };

  // Core REST API page loader
  const fetchJobsPage = useCallback(
    async ({ pageToLoad, append = false }: { pageToLoad: number; append?: boolean }) => {
      if (append) {
        if (isFetchingRef.current || requestedPagesRef.current.has(pageToLoad)) {
          return;
        }
        requestedPagesRef.current.add(pageToLoad);
        isFetchingRef.current = true;
        setLoadingMore(true);
      } else {
        if (abortControllerRef.current) {
          abortControllerRef.current.abort();
        }
        const controller = new AbortController();
        abortControllerRef.current = controller;
        requestedPagesRef.current = new Set([pageToLoad]);
        isFetchingRef.current = true;
        setLoading(true);
      }

      setApiError(null);

      try {
        const result = await fetchPaginatedJobsAPI({
          page: pageToLoad,
          limit: pageSize,
          status: 'active',
          search: debouncedSearch,
          department: selectedDepartment,
          workplaceType: selectedWorkplace,
          experienceLevel: selectedExperience,
          sort: sortBy,
          skills: candidateSkillsKey ? candidateSkillsKey.split(',').filter(Boolean) : [],
          signal: append ? undefined : abortControllerRef.current?.signal,
        });

        if (append) {
          setJobsList((prev) => {
            const seen = new Set(prev.map((item) => item.id));
            const uniqueIncoming = (result.jobs || []).filter((item) => !seen.has(item.id));
            return [...prev, ...uniqueIncoming];
          });
        } else {
          setJobsList(result.jobs || []);
        }

        setCurrentPage(result.currentPage || pageToLoad);
        setTotalPages(result.totalPages || 0);
        setTotalJobs(result.totalJobs || 0);
        setHasNextPage(Boolean(result.hasNextPage));
        setHasPreviousPage(Boolean(result.hasPreviousPage));

        if (result.facets?.departments) {
          setAvailableDepartments(result.facets.departments);
        }
      } catch (err: any) {
        if (err?.name === 'AbortError') {
          return;
        }
        if (append) {
          requestedPagesRef.current.delete(pageToLoad);
        }
        setApiError(err?.message || 'Unable to load job positions from the database.');
      } finally {
        isFetchingRef.current = false;
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [
      pageSize,
      debouncedSearch,
      selectedDepartment,
      selectedWorkplace,
      selectedExperience,
      sortBy,
      candidateSkillsKey,
    ]
  );

  // Initial load & reload on filter/mode/pageSize change (always loads page 1)
  useEffect(() => {
    setCurrentPage(1);
    fetchJobsPage({ pageToLoad: 1, append: false });

    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, [
    paginationMode,
    pageSize,
    debouncedSearch,
    selectedDepartment,
    selectedWorkplace,
    selectedExperience,
    sortBy,
    candidateSkillsKey,
    fetchJobsPage,
  ]);

  // Trigger page-based navigation for Previous/Next and Numbered modes
  const goToPage = (targetPage: number) => {
    if (loading || targetPage === currentPage || targetPage < 1) return;
    if (totalPages > 0 && targetPage > totalPages) return;
    fetchJobsPage({ pageToLoad: targetPage, append: false });
    if (listTopRef.current) {
      listTopRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  // Trigger next page append for Infinite Scroll mode (guarded against duplicates)
  const loadNextInfinitePage = useCallback(() => {
    if (paginationMode !== 'infinite') return;
    if (!hasNextPage || loading || loadingMore || isFetchingRef.current || apiError) return;
    const nextPage = currentPage + 1;
    if (totalPages > 0 && nextPage > totalPages) return;
    fetchJobsPage({ pageToLoad: nextPage, append: true });
  }, [paginationMode, hasNextPage, loading, loadingMore, apiError, currentPage, totalPages, fetchJobsPage]);

  // IntersectionObserver for Infinite Scroll
  useEffect(() => {
    if (paginationMode !== 'infinite') return undefined;
    const sentinel = sentinelRef.current;
    if (!sentinel || typeof IntersectionObserver === 'undefined') return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        const firstEntry = entries[0];
        if (firstEntry && firstEntry.isIntersecting) {
          loadNextInfinitePage();
        }
      },
      {
        root: null,
        rootMargin: '180px',
        threshold: 0.1,
      }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [paginationMode, loadNextInfinitePage]);

  const departments = useMemo(() => {
    if (availableDepartments.length > 0) {
      return ['All', ...availableDepartments];
    }
    const set = new Set<string>();
    (jobsList.length > 0 ? jobsList : initialJobsProp).forEach((j) => {
      if (j.department) set.add(j.department);
    });
    return ['All', ...Array.from(set)];
  }, [availableDepartments, jobsList, initialJobsProp]);

  const getJobMatch = (job: Job) => {
    if (!candidateProfile || !candidateProfile.skills || candidateProfile.skills.length === 0) {
      return null;
    }
    const req = (job.requiredSkills || []).map((s) => s.toLowerCase().trim());
    if (req.length === 0) return null;
    const mySkills = candidateProfile.skills.map((s) => s.toLowerCase().trim());
    const matched = req.filter((s) => mySkills.includes(s));
    return Math.round((matched.length / req.length) * 100);
  };

  const hasActiveFilters =
    searchTerm.trim() !== '' ||
    selectedDepartment !== 'All' ||
    selectedWorkplace !== 'All' ||
    selectedExperience !== 'All' ||
    sortBy !== 'latest';

  const resetFilters = () => {
    setSearchTerm('');
    setDebouncedSearch('');
    setSelectedDepartment('All');
    setSelectedWorkplace('All');
    setSelectedExperience('All');
    setSortBy('latest');
    resetPaginationEpoch();
  };

  const pageNumbers = useMemo(
    () => buildPageNumbers(currentPage, totalPages),
    [currentPage, totalPages]
  );

  const rangeStart = totalJobs === 0
    ? 0
    : paginationMode === 'infinite'
      ? 1
      : (currentPage - 1) * pageSize + 1;

  const rangeEnd = paginationMode === 'infinite'
    ? jobsList.length
    : Math.min(currentPage * pageSize, totalJobs);

  return (
    <div className="min-h-screen bg-[#F6F2E9] text-[#292929] pb-16">
      {/* Top Banner & Breadcrumb Header */}
      <div className="bg-[#EFE9DD] border-b border-[#E8E0D2] pt-6 pb-8">
        <div className="max-w-[1250px] mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <BackButton onClick={onNavigateHome}>Back to Home</BackButton>

            <div className="flex items-center gap-2 text-xs font-mono text-[#5E5B54]">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>
                {totalJobs} Active {totalJobs === 1 ? 'Requisition' : 'Requisitions'} Open
              </span>
            </div>
          </div>

          <div className="space-y-2 pt-2">
            <span className="text-[11px] sm:text-xs font-semibold tracking-wider text-[#B59A63] uppercase block font-mono">
              CAREER DIRECTORY & POSITION ARCHITECTURE
            </span>
            <h1 className="text-3xl sm:text-4xl font-serif font-bold text-[#243247] tracking-tight">
              All Available Positions<span className="text-[#B59A63]">.</span>
            </h1>
            <p className="text-xs sm:text-sm text-[#5E5B54] max-w-2xl leading-relaxed">
              Explore open requisitions from verified employers. Review competencies, calculate algorithmic AI fit against your verified CV, and submit applications directly.
            </p>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div ref={listTopRef} className="max-w-[1250px] mx-auto px-4 sm:px-6 lg:px-8 pt-8 space-y-6">
        {/* Search, Filter & Pagination Mode Toolbar */}
        <div className="bg-white border border-[#E8E0D2] rounded-[20px] p-5 shadow-[0_4px_16px_rgba(36,50,71,0.04)] space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
            {/* Search Input */}
            <div className="lg:col-span-5 relative">
              <Search className="w-4 h-4 text-[#5E5B54] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search by role title, company, skills (e.g. Go, AWS, Docker)..."
                className="w-full pl-9 pr-8 py-2.5 text-xs bg-[#F6F2E9]/60 border border-[#E8E0D2] rounded-xl text-[#292929] placeholder:text-[#8C887B] focus:outline-hidden focus:bg-white focus:border-[#243247] transition-all shadow-2xs"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchTerm('');
                    setDebouncedSearch('');
                  }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#5E5B54] hover:text-[#243247] cursor-pointer"
                  title="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Department Filter */}
            <div className="lg:col-span-3">
              <select
                value={selectedDepartment}
                onChange={(e) => {
                  setSelectedDepartment(e.target.value);
                  resetPaginationEpoch();
                }}
                aria-label="Filter by department"
                className="w-full px-3 py-2.5 text-xs bg-[#F6F2E9]/60 border border-[#E8E0D2] rounded-xl text-[#292929] focus:outline-hidden focus:bg-white focus:border-[#243247] transition-all cursor-pointer shadow-2xs font-medium"
              >
                <option value="All">All Departments</option>
                {departments
                  .filter((d) => d !== 'All')
                  .map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
              </select>
            </div>

            {/* Workplace Filter */}
            <div className="lg:col-span-2">
              <select
                value={selectedWorkplace}
                onChange={(e) => {
                  setSelectedWorkplace(e.target.value);
                  resetPaginationEpoch();
                }}
                aria-label="Filter by workplace type"
                className="w-full px-3 py-2.5 text-xs bg-[#F6F2E9]/60 border border-[#E8E0D2] rounded-xl text-[#292929] focus:outline-hidden focus:bg-white focus:border-[#243247] transition-all cursor-pointer shadow-2xs font-medium"
              >
                <option value="All">All Workplaces</option>
                <option value="Remote">Remote</option>
                <option value="Hybrid">Hybrid</option>
                <option value="On-site">On-site</option>
              </select>
            </div>

            {/* Sort Order */}
            <div className="lg:col-span-2">
              <select
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value as 'latest' | 'salary' | 'match');
                  resetPaginationEpoch();
                }}
                aria-label="Sort jobs"
                className="w-full px-3 py-2.5 text-xs bg-[#F6F2E9]/60 border border-[#E8E0D2] rounded-xl text-[#292929] focus:outline-hidden focus:bg-white focus:border-[#243247] transition-all cursor-pointer shadow-2xs font-medium"
              >
                <option value="latest">Sort: Newest First</option>
                <option value="salary">Sort: Compensation</option>
                {candidateProfile?.skills && candidateProfile.skills.length > 0 && (
                  <option value="match">Sort: AI Match Fit</option>
                )}
              </select>
            </div>
          </div>

          {/* Pagination Mode Switcher & Results Metadata */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-3 border-t border-[#E8E0D2] text-xs">
            <div className="flex flex-wrap items-center gap-2 text-[#5E5B54]">
              <span className="font-semibold text-[#243247]">
                {totalJobs > 0
                  ? `Showing ${rangeStart}–${rangeEnd} of ${totalJobs} open ${totalJobs === 1 ? 'position' : 'positions'}`
                  : 'Showing 0 positions'}
              </span>
              {paginationMode !== 'infinite' && totalPages > 0 && (
                <>
                  <span className="text-[#D4CAB8]">·</span>
                  <span className="font-mono text-[11px] text-[#5E5B54]">
                    Page {currentPage} of {totalPages}
                  </span>
                </>
              )}
              {hasActiveFilters && (
                <>
                  <span className="text-[#D4CAB8]">·</span>
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="text-xs font-semibold text-[#783B46] hover:text-[#622e37] underline cursor-pointer inline-flex items-center gap-1"
                  >
                    <X className="w-3 h-3" />
                    <span>Reset filters</span>
                  </button>
                </>
              )}
            </div>

            {/* Pagination Technique Switcher + Page Size */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div
                role="group"
                aria-label="Pagination mode"
                className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#F6F2E9] border border-[#E8E0D2] rounded-xl"
              >
                <button
                  type="button"
                  onClick={() => handleModeChange('prev-next')}
                  aria-pressed={paginationMode === 'prev-next'}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                    paginationMode === 'prev-next'
                      ? 'bg-[#243247] text-white shadow-2xs'
                      : 'text-[#5E5B54] hover:text-[#243247]'
                  }`}
                >
                  <ArrowLeftRight className="w-3 h-3" />
                  <span>Previous / Next</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleModeChange('numbered')}
                  aria-pressed={paginationMode === 'numbered'}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                    paginationMode === 'numbered'
                      ? 'bg-[#243247] text-white shadow-2xs'
                      : 'text-[#5E5B54] hover:text-[#243247]'
                  }`}
                >
                  <ListOrdered className="w-3 h-3" />
                  <span>Numbered</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleModeChange('infinite')}
                  aria-pressed={paginationMode === 'infinite'}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                    paginationMode === 'infinite'
                      ? 'bg-[#243247] text-white shadow-2xs'
                      : 'text-[#5E5B54] hover:text-[#243247]'
                  }`}
                >
                  <ArrowDownCircle className="w-3 h-3" />
                  <span>Infinite Scroll</span>
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <label htmlFor="jobs-page-size-ts" className="text-[11px] text-[#5E5B54] font-medium">
                  Per page:
                </label>
                <select
                  id="jobs-page-size-ts"
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    resetPaginationEpoch();
                  }}
                  className="px-2 py-1.5 text-[11px] font-mono bg-[#F6F2E9]/70 border border-[#E8E0D2] rounded-lg text-[#243247] font-semibold focus:outline-hidden focus:border-[#243247] cursor-pointer"
                >
                  {PAGE_LIMIT_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* API Error State */}
        {apiError && !loading && (
          <div className="bg-rose-50 border border-rose-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-rose-900 shadow-2xs">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Unable to fetch job listings</p>
                <p className="text-rose-700 mt-0.5">{apiError}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                fetchJobsPage({
                  pageToLoad: paginationMode === 'infinite' && jobsList.length > 0 ? currentPage + 1 : currentPage,
                  append: paginationMode === 'infinite' && jobsList.length > 0,
                })
              }
              className="px-3.5 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 self-start sm:self-center"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Retry</span>
            </button>
          </div>
        )}

        {/* Loading Skeleton State (Initial / Page Change) */}
        {loading ? (
          <div className="space-y-6">
            <div className="flex items-center justify-center gap-2 text-xs text-[#5E5B54] font-mono py-1">
              <Loader2 className="w-4 h-4 animate-spin text-[#243247]" />
              <span>Loading positions from database...</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {Array.from({ length: Math.min(pageSize, 6) }).map((_, idx) => (
                <div
                  key={idx}
                  className="bg-white border border-[#E8E0D2] rounded-[20px] p-6 space-y-4 animate-pulse shadow-[0_8px_24px_rgba(36,50,71,0.04)]"
                >
                  <div className="flex items-start gap-3.5">
                    <div className="w-11 h-11 rounded-xl bg-[#EFE9DD] shrink-0" />
                    <div className="flex-1 space-y-2">
                      <div className="h-4 bg-[#EFE9DD] rounded w-3/4" />
                      <div className="h-3 bg-[#F6F2E9] rounded w-1/2" />
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <div className="h-5 bg-[#F6F2E9] rounded-lg w-20" />
                    <div className="h-5 bg-[#F6F2E9] rounded-lg w-16" />
                  </div>
                  <div className="space-y-2">
                    <div className="h-3 bg-[#F6F2E9] rounded w-full" />
                    <div className="h-3 bg-[#F6F2E9] rounded w-5/6" />
                  </div>
                  <div className="pt-4 border-t border-[#E8E0D2] flex justify-between items-center">
                    <div className="h-4 bg-[#EFE9DD] rounded w-24" />
                    <div className="h-8 bg-[#EFE9DD] rounded-xl w-24" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : jobsList.length > 0 ? (
          <>
            {/* Jobs Directory Cards Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {jobsList.map((job) => {
                const matchScore = getJobMatch(job);
                return (
                  <div
                    key={job.id}
                    className="bg-white border border-[#E8E0D2] rounded-[20px] p-6 shadow-[0_8px_24px_rgba(36,50,71,0.06)] hover:shadow-[0_16px_36px_rgba(36,50,71,0.12)] hover:-translate-y-1 transition-all duration-200 flex flex-col justify-between group"
                  >
                    <div className="space-y-4">
                      {/* Header: Rounded navy icon tile + Title & Company */}
                      <div className="flex items-start gap-3.5">
                        <div className="w-11 h-11 rounded-xl bg-[#243247] text-white flex items-center justify-center shrink-0 shadow-xs group-hover:bg-[#783B46] transition-colors">
                          <Briefcase className="w-5 h-5 text-white" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <h2 className="font-serif font-bold text-[#243247] text-base group-hover:text-[#783B46] transition-colors truncate">
                            {job.title}
                          </h2>
                          <p className="text-xs font-medium text-[#5E5B54] mt-0.5 truncate flex items-center gap-1">
                            <Building2 className="w-3 h-3 text-[#B59A63] shrink-0" />
                            <span>{job.company}</span>
                          </p>
                        </div>
                      </div>

                      {/* Metadata Badges */}
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="flex items-center gap-1 text-[#5E5B54]">
                          <MapPin className="w-3.5 h-3.5 text-[#B59A63] shrink-0" />
                          <span className="truncate max-w-[130px]">{job.location}</span>
                        </span>
                        <span aria-hidden="true" className="text-[#D4CAB8]">·</span>
                        <span className="text-[11px] font-medium text-[#243247] bg-[#F6F2E9] px-2.5 py-0.5 rounded-lg border border-[#E8E0D2]">
                          {job.type || 'Full-time'}
                        </span>
                        {job.workplaceType && (
                          <span className="text-[11px] font-medium text-[#5E5B54] bg-[#F6F2E9] px-2 py-0.5 rounded-lg border border-[#E8E0D2]">
                            {job.workplaceType}
                          </span>
                        )}
                        {matchScore !== null && (
                          <span className="text-[11px] font-mono font-bold text-[#783B46] bg-[#783B46]/10 px-2.5 py-0.5 rounded-lg border border-[#783B46]/20 flex items-center gap-1">
                            <Sparkles className="w-3 h-3 text-[#783B46]" />
                            <span>{matchScore}% Fit</span>
                          </span>
                        )}
                      </div>

                      {/* Department tag if available */}
                      {job.department && (
                        <div className="text-[11px] text-[#5E5B54] flex items-center gap-1 font-mono">
                          <span className="text-[#B59A63]">Department:</span>
                          <span className="font-medium text-[#243247]">{job.department}</span>
                        </div>
                      )}

                      {/* Description snippet */}
                      <p className="text-xs text-[#5E5B54] line-clamp-3 leading-relaxed font-normal">
                        {job.description}
                      </p>

                      {/* Required Skills */}
                      {(job.requiredSkills || []).length > 0 && (
                        <div className="space-y-1.5 pt-1">
                          <span className="text-[10px] font-mono uppercase tracking-wider text-[#8C887B] block">
                            Required Competencies
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {job.requiredSkills.slice(0, 4).map((skill) => (
                              <span
                                key={skill}
                                className="text-[11px] px-2.5 py-0.5 rounded-md bg-[#F6F2E9] text-[#243247] border border-[#E8E0D2] font-medium"
                              >
                                {skill}
                              </span>
                            ))}
                            {job.requiredSkills.length > 4 && (
                              <span className="text-[11px] px-1.5 text-[#5E5B54] self-center">
                                +{job.requiredSkills.length - 4} more
                              </span>
                            )}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Card Footer: Salary Band & View Details CTA */}
                    <div className="pt-4 mt-5 border-t border-[#E8E0D2] flex flex-wrap items-center justify-between gap-3 text-xs">
                      <div>
                        <span className="text-[10px] font-mono uppercase text-[#8C887B] block">Compensation</span>
                        <span className="font-mono text-xs text-[#243247] font-semibold">
                          {job.salaryRange || 'Competitive'}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        {onNavigateToApply && (
                          <button
                            type="button"
                            onClick={() => onNavigateToApply(job.id, job)}
                            className="px-3 py-1.5 text-xs font-semibold text-[#783B46] hover:text-white bg-white hover:bg-[#783B46] border border-[#783B46]/30 hover:border-[#783B46] rounded-xl transition-all cursor-pointer shadow-2xs"
                          >
                            Apply
                          </button>
                        )}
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

            {/* ===================================================== */}
            {/* Compact Pagination Controls                           */}
            {/* ===================================================== */}

            {/* 1. Previous / Next Pagination */}
            {paginationMode === 'prev-next' && (
              <nav
                aria-label="Previous and Next Pagination"
                className="flex flex-wrap items-center justify-center gap-1.5 pt-1 text-xs"
              >
                <button
                  type="button"
                  onClick={() => goToPage(currentPage - 1)}
                  disabled={!hasPreviousPage || loading}
                  className={`h-7 px-2.5 rounded-md text-xs font-medium border transition-colors inline-flex items-center gap-1 ${
                    !hasPreviousPage || loading
                      ? 'bg-transparent text-[#A29C90] border-[#E8E0D2] cursor-not-allowed opacity-60'
                      : 'bg-white text-[#243247] border-[#E8E0D2] hover:border-[#243247] hover:bg-[#EFE9DD]/60 cursor-pointer'
                  }`}
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Previous</span>
                </button>

                <span aria-hidden="true" className="text-[#D4CAB8] select-none px-0.5">|</span>

                <span className="px-1.5 py-0.5 text-xs font-mono text-[#5E5B54] whitespace-nowrap select-none">
                  <span className="font-semibold text-[#243247]">{currentPage}</span>
                  {' / '}
                  <span>{Math.max(1, totalPages)}</span>
                </span>

                <span aria-hidden="true" className="text-[#D4CAB8] select-none px-0.5">|</span>

                <button
                  type="button"
                  onClick={() => goToPage(currentPage + 1)}
                  disabled={!hasNextPage || loading}
                  className={`h-7 px-2.5 rounded-md text-xs font-medium border transition-colors inline-flex items-center gap-1 ${
                    !hasNextPage || loading
                      ? 'bg-transparent text-[#A29C90] border-[#E8E0D2] cursor-not-allowed opacity-60'
                      : 'bg-white text-[#243247] border-[#E8E0D2] hover:border-[#243247] hover:bg-[#EFE9DD]/60 cursor-pointer'
                  }`}
                >
                  <span>Next</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </nav>
            )}

            {/* 2. Numbered Pagination (1, 2, 3, 4...) */}
            {paginationMode === 'numbered' && (
              <nav
                aria-label="Numbered Page Navigation"
                className="flex flex-wrap items-center justify-center gap-1 pt-1 text-xs"
              >
                <button
                  type="button"
                  onClick={() => goToPage(currentPage - 1)}
                  disabled={!hasPreviousPage || loading}
                  aria-label="Previous page"
                  className={`h-7 px-2 rounded-md text-xs font-medium border transition-colors inline-flex items-center gap-1 ${
                    !hasPreviousPage || loading
                      ? 'bg-transparent text-[#A29C90] border-[#E8E0D2] cursor-not-allowed opacity-60'
                      : 'bg-white text-[#243247] border-[#E8E0D2] hover:border-[#243247] hover:bg-[#EFE9DD]/60 cursor-pointer'
                  }`}
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Previous</span>
                </button>

                <div className="flex flex-wrap items-center justify-center gap-1 px-1">
                  {pageNumbers.map((item) =>
                    typeof item === 'string' ? (
                      <span
                        key={item}
                        className="px-1.5 text-xs font-mono text-[#8C887B] select-none"
                      >
                        ...
                      </span>
                    ) : (
                      <button
                        key={item}
                        type="button"
                        onClick={() => goToPage(item)}
                        disabled={loading}
                        aria-current={item === currentPage ? 'page' : undefined}
                        className={`min-w-[28px] h-7 px-2 rounded-md text-xs font-mono font-medium border transition-colors cursor-pointer ${
                          item === currentPage
                            ? 'bg-[#243247] text-white border-[#243247]'
                            : 'bg-white text-[#243247] border-[#E8E0D2] hover:border-[#243247] hover:bg-[#EFE9DD]/60'
                        }`}
                      >
                        {item}
                      </button>
                    )
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => goToPage(currentPage + 1)}
                  disabled={!hasNextPage || loading}
                  aria-label="Next page"
                  className={`h-7 px-2 rounded-md text-xs font-medium border transition-colors inline-flex items-center gap-1 ${
                    !hasNextPage || loading
                      ? 'bg-transparent text-[#A29C90] border-[#E8E0D2] cursor-not-allowed opacity-60'
                      : 'bg-white text-[#243247] border-[#E8E0D2] hover:border-[#243247] hover:bg-[#EFE9DD]/60 cursor-pointer'
                  }`}
                >
                  <span className="hidden sm:inline">Next</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </nav>
            )}

            {/* 3. Infinite Scroll Sentinel & Compact Status */}
            {paginationMode === 'infinite' && (
              <div className="pt-1">
                <div ref={sentinelRef} className="h-2 w-full" aria-hidden="true" />
                <div className="flex flex-wrap items-center justify-center gap-2.5 text-xs text-[#5E5B54]">
                  <span className="font-mono text-[11px]">
                    <span className="font-semibold text-[#243247]">{jobsList.length}</span> / {totalJobs}
                  </span>

                  <span aria-hidden="true" className="text-[#D4CAB8] select-none">|</span>

                  {loadingMore ? (
                    <span className="inline-flex items-center gap-1.5 text-[#243247] font-medium">
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#783B46]" />
                      <span>Loading...</span>
                    </span>
                  ) : hasNextPage ? (
                    <button
                      type="button"
                      onClick={loadNextInfinitePage}
                      className="h-7 px-2.5 rounded-md bg-white border border-[#E8E0D2] hover:border-[#243247] hover:bg-[#EFE9DD]/60 text-[#243247] font-medium text-xs transition-colors inline-flex items-center gap-1 cursor-pointer"
                    >
                      <ArrowDownCircle className="w-3.5 h-3.5" />
                      <span>Load more</span>
                    </button>
                  ) : (
                    <span className="text-[11px] font-mono text-[#8C887B]">
                      All loaded
                    </span>
                  )}
                </div>
              </div>
            )}
          </>
        ) : !apiError ? (
          /* Empty Search State */
          <div className="text-center py-16 bg-white border border-[#E8E0D2] rounded-2xl px-6 space-y-4 shadow-sm max-w-xl mx-auto">
            <div className="w-12 h-12 rounded-2xl bg-[#F6F2E9] border border-[#E8E0D2] flex items-center justify-center mx-auto text-[#B59A63]">
              <Briefcase className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-serif font-bold text-[#243247]">No matching requisitions found</h2>
              <p className="text-xs text-[#5E5B54] leading-relaxed">
                {searchTerm || selectedDepartment !== 'All' || selectedWorkplace !== 'All'
                  ? 'No open roles match your current filter parameters. Try expanding your search or clearing your filters.'
                  : 'There are currently no active job openings listed in the database.'}
              </p>
            </div>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#783B46] hover:bg-[#622e37] rounded-xl transition-colors cursor-pointer shadow-xs"
              >
                Clear all filters
              </button>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
};

export default JobsDirectoryPage;
