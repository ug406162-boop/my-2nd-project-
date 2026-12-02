'use client';
import React, { useState, useEffect } from 'react';
import {
  MessageSquare,
  LogOut,
  Menu,
  X,
  Briefcase,
  ChevronRight,
  User,
  Building2,
  FileText,
  Clock,
  Layers
} from 'lucide-react';

export const Navbar = ({
  currentUser,
  currentView,
  setCurrentView,
  onSelectRole,
  onOpenSignIn,
  onOpenRegister,
  onSignOut,
  onToggleChat,
  onOpenProfileTab,
  onSelectCandidateTab,
  onSelectEmployerTab,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 10);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 768) {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const navigateToHome = () => {
    setMobileMenuOpen(false);
    setCurrentView('home');
    window.history.pushState({ view: 'home' }, '', '/');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToJobs = () => {
    setMobileMenuOpen(false);
    setCurrentView('jobs');
    window.history.pushState({ view: 'jobs' }, '', '/#jobs');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToCVAudit = () => {
    setMobileMenuOpen(false);
    if (onSelectCandidateTab) onSelectCandidateTab('my-cv');
    if (onSelectRole) onSelectRole('candidate');
    setCurrentView('candidate-dashboard');
    window.history.pushState({ view: 'candidate-dashboard' }, '', '/#cv-audit');
    setTimeout(() => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }, 50);
  };

  const navigateToDashboard = () => {
    setMobileMenuOpen(false);
    if (!currentUser) {
      onOpenSignIn('candidate');
      return;
    }
    if (currentUser.role === 'candidate') {
      if (onSelectRole) onSelectRole('candidate');
      setCurrentView('candidate-dashboard');
      window.history.pushState({ view: 'candidate-dashboard' }, '', '/#candidate-dashboard');
    } else {
      if (onSelectRole) onSelectRole('employer');
      setCurrentView('employer-dashboard');
      window.history.pushState({ view: 'employer-dashboard' }, '', '/#employer-dashboard');
    }
  };

  return (
    <header
      className={`sticky top-0 z-40 transition-colors duration-150 ${
        scrolled
          ? 'bg-[#F6F2E9]/95 backdrop-blur-md shadow-xs border-b border-[#E8E0D2]'
          : 'bg-[#F6F2E9] border-b border-[#E8E0D2]'
      }`}
    >
      <div className="max-w-[1250px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Left Side: Brand Logo and Beside it, Navigation Links */}
        <div className="flex items-center gap-6 lg:gap-8">
          {/* Brand Wordmark: J. */}
          <button
            type="button"
            onClick={navigateToHome}
            className="flex items-center gap-2 text-left group cursor-pointer shrink-0 transition-opacity hover:opacity-90"
            aria-label="J. Home"
          >
            <div className="w-8 h-8 rounded-sm bg-[#243247] flex items-center justify-center text-white font-serif font-bold text-lg shadow-2xs group-hover:scale-102 transition-transform border border-[#B59A63]/30">
              <span>J</span>
            </div>
            <div className="flex items-baseline gap-0.5">
              <span className="text-xl font-serif font-bold tracking-tight text-[#243247]">
                J<span className="text-[#B59A63]">.</span>
              </span>
            </div>
          </button>

          {/* Desktop Navigation Links placed beside J. logo */}
          <nav className="hidden md:flex items-center gap-1">
            {/* Home */}
            <button
              type="button"
              onClick={navigateToHome}
              className={`px-3 py-1.5 text-xs font-medium rounded-xs transition-colors cursor-pointer ${
                currentView === 'home'
                  ? 'text-[#243247] bg-[#E8E0D2] font-semibold'
                  : 'text-[#292929] hover:text-[#243247] hover:bg-[#E8E0D2]/60'
              }`}
            >
              Home
            </button>

            {/* Jobs */}
            <button
              type="button"
              onClick={navigateToJobs}
              className={`px-3 py-1.5 text-xs font-medium rounded-xs transition-colors cursor-pointer ${
                currentView === 'jobs'
                  ? 'text-[#243247] bg-[#E8E0D2] font-semibold'
                  : 'text-[#292929] hover:text-[#243247] hover:bg-[#E8E0D2]/60'
              }`}
            >
              Jobs
            </button>

            {/* CV Audit */}
            <button
              type="button"
              onClick={navigateToCVAudit}
              className={`px-3 py-1.5 text-xs font-medium rounded-xs transition-colors cursor-pointer flex items-center gap-1.5 ${
                currentView === 'candidate-dashboard'
                  ? 'text-[#783B46] bg-[#783B46]/10 font-semibold border border-[#783B46]/20'
                  : 'text-[#292929] hover:text-[#783B46] hover:bg-[#E8E0D2]/60'
              }`}
            >
              <span>CV Audit</span>
            </button>

            {currentUser && (
              /* Role-based Dashboard link */
              <button
                type="button"
                onClick={navigateToDashboard}
                className={`px-3 py-1.5 text-xs font-medium rounded-xs transition-colors cursor-pointer ${
                  currentView === 'candidate-dashboard' || currentView === 'employer-dashboard'
                    ? 'text-[#243247] bg-[#E8E0D2] font-semibold'
                    : 'text-[#292929] hover:text-[#243247] hover:bg-[#E8E0D2]/60'
                }`}
              >
                {currentUser.role === 'candidate' ? 'Dashboard' : 'Employer Hub'}
              </button>
            )}
          </nav>
        </div>

        {/* Desktop Auth / User Session Controls */}
        <div className="hidden md:flex items-center gap-3 shrink-0">
          {!currentUser ? (
            /* Unauthenticated Header: Sign In | burgundy Get Started button */
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => onOpenSignIn()}
                className="px-3 py-1.5 text-xs font-medium text-[#292929] hover:text-[#243247] hover:bg-[#E8E0D2] rounded-xs transition-colors cursor-pointer"
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => onOpenRegister()}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#783B46] hover:bg-[#622e37] rounded-xs transition-colors cursor-pointer shadow-xs border border-[#783B46]"
              >
                Get Started
              </button>
            </div>
          ) : (
            /* Authenticated Header: User Badge & Separate Logout */
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 pl-2 py-1 pr-3 rounded-xs bg-[#E8E0D2] border border-[#E8E0D2]">
                <div className="w-6 h-6 rounded-xs bg-[#243247] text-white flex items-center justify-center text-xs font-bold">
                  {currentUser.name ? currentUser.name.charAt(0).toUpperCase() : 'U'}
                </div>
                <div className="text-left max-w-[130px] leading-tight">
                  <div className="text-xs font-semibold text-[#292929] truncate">
                    {currentUser.name}
                  </div>
                  <div className="text-[10px] text-[#5E5B54] capitalize truncate">
                    {currentUser.role === 'candidate' ? 'Candidate' : currentUser.company || 'Employer'}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={onSignOut}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#5E5B54] hover:text-[#783B46] hover:bg-[#E8E0D2] border border-[#E8E0D2] rounded-xs transition-colors cursor-pointer"
                title="Sign out of your account"
              >
                <LogOut className="w-3.5 h-3.5 text-[#5E5B54]" />
                <span>Logout</span>
              </button>
            </div>
          )}
        </div>

        {/* Mobile Header Menu Button (< md) */}
        <div className="flex md:hidden items-center gap-2">
          {!currentUser ? (
            <button
              type="button"
              onClick={() => onOpenRegister()}
              className="px-3 py-1.5 text-xs font-semibold text-white bg-[#783B46] hover:bg-[#622e37] rounded-xs transition-colors cursor-pointer shadow-xs border border-[#783B46]"
            >
              Get Started
            </button>
          ) : (
            <div className="w-7 h-7 rounded-xs bg-[#243247] text-white flex items-center justify-center text-xs font-bold">
              {currentUser.name ? currentUser.name.charAt(0).toUpperCase() : 'U'}
            </div>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-1.5 rounded-xs border border-[#E8E0D2] text-[#292929] bg-white hover:bg-[#E8E0D2] transition-colors cursor-pointer"
            aria-label="Toggle Navigation Menu"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-[#E8E0D2] bg-[#F6F2E9] px-4 py-4 space-y-3 shadow-md animate-in fade-in duration-100">
          {currentUser ? (
            <div className="p-3 bg-[#E8E0D2] border border-[#E8E0D2] rounded-xs flex items-center justify-between">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-7 h-7 rounded-xs bg-[#243247] text-white flex items-center justify-center text-xs font-bold shrink-0">
                  {currentUser.name ? currentUser.name.charAt(0).toUpperCase() : 'U'}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#292929] truncate">
                    {currentUser.name}
                  </div>
                  <div className="text-[10px] text-[#5E5B54] truncate capitalize">
                    {currentUser.role === 'candidate' ? 'Candidate Account' : currentUser.company || 'Employer'}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onSignOut();
                }}
                className="flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#5E5B54] hover:text-[#783B46] bg-white border border-[#E8E0D2] rounded-xs shrink-0 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Logout</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2 pb-1">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenSignIn();
                }}
                className="w-full py-2 text-center text-xs font-semibold text-[#292929] bg-white hover:bg-[#E8E0D2] border border-[#E8E0D2] rounded-xs cursor-pointer"
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenRegister();
                }}
                className="w-full py-2 text-center text-xs font-semibold text-white bg-[#243247] hover:bg-[#192434] rounded-xs cursor-pointer shadow-2xs"
              >
                Register
              </button>
            </div>
          )}

          {/* Navigation Links */}
          <div className="space-y-1 pt-1 border-t border-[#E8E0D2]">
            <button
              type="button"
              onClick={navigateToHome}
              className="w-full text-left px-3 py-2 text-xs font-semibold text-[#292929] hover:bg-[#E8E0D2] rounded-xs transition-colors cursor-pointer"
            >
              Home
            </button>
            <button
              type="button"
              onClick={navigateToJobs}
              className={`w-full text-left px-3 py-2 text-xs font-semibold rounded-xs transition-colors cursor-pointer ${
                currentView === 'jobs'
                  ? 'bg-[#E8E0D2] text-[#243247]'
                  : 'text-[#292929] hover:bg-[#E8E0D2]'
              }`}
            >
              Jobs Directory
            </button>
            <button
              type="button"
              onClick={navigateToCVAudit}
              className="w-full text-left px-3 py-2 text-xs font-semibold text-[#783B46] hover:bg-[#E8E0D2] rounded-xs transition-colors cursor-pointer flex items-center justify-between"
            >
              <span>CV Audit</span>
              <span className="text-[10px] font-mono uppercase bg-[#783B46]/10 px-1.5 py-0.5 rounded-sm">AI</span>
            </button>

            {currentUser && (
              <>
                <button
                  type="button"
                  onClick={navigateToDashboard}
                  className="w-full text-left px-3 py-2 text-xs font-semibold text-[#292929] hover:bg-[#E8E0D2] rounded-xs transition-colors cursor-pointer"
                >
                  {currentUser.role === 'candidate' ? 'Candidate Dashboard' : 'Employer Hub'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onToggleChat();
                  }}
                  className="w-full text-left px-3 py-2 text-xs font-semibold text-[#243247] hover:bg-[#E8E0D2] rounded-xs transition-colors cursor-pointer flex items-center justify-between"
                >
                  <span className="flex items-center gap-1.5">
                    <MessageSquare className="w-3.5 h-3.5 text-[#B59A63]" />
                    <span>Career Assistant</span>
                  </span>
                  <ChevronRight className="w-3.5 h-3.5 text-[#243247]" />
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
