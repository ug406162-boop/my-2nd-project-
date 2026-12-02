'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  User as UserIcon,
  Building2,
  ArrowRight,
  ShieldCheck,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { saveRegisteredAccount } from '../services/storage-service';
import { loginUserAPI, registerUserAPI } from '../services/ai-service';
import { BackButton } from './BackButton';
import { User, UserRole, CandidateProfile, EmployerProfile } from '../types';

export interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialMode?: 'signin' | 'register';
  initialRole?: UserRole;
  onSuccess: (
    user: User,
    candidateProfile?: CandidateProfile | null,
    employerProfile?: EmployerProfile | null
  ) => void;
  onNavigateHome?: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  initialMode = 'signin',
  initialRole = 'candidate',
  onSuccess,
  onNavigateHome,
}) => {
  const [mode, setMode] = useState<'signin' | 'register'>('signin');
  // For registration: 'choose-role' -> 'form'
  const [registerStep, setRegisterStep] = useState<'choose-role' | 'form'>('choose-role');
  const [role, setRole] = useState<UserRole>('candidate');

  // Form Fields
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [gender, setGender] = useState('');
  const [company, setCompany] = useState('');

  // Error & Status Messages
  const [errorMessage, setErrorMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Only reset on initial modal opening
  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setRole(initialRole || 'candidate');
      setRegisterStep(initialMode === 'register' ? (initialRole ? 'form' : 'choose-role') : 'form');
      setName('');
      setEmail('');
      setPassword('');
      setConfirmPassword('');
      setGender('');
      setCompany('');
      setErrorMessage('');
      setIsSubmitting(false);
    }
  }, [isOpen, initialMode, initialRole]);

  if (!isOpen) return null;

  const handleBackToHome = () => {
    onClose();
    if (onNavigateHome) {
      onNavigateHome();
    }
  };

  const handleSelectRegistrationRole = (selectedRole: UserRole) => {
    setRole(selectedRole);
    setRegisterStep('form');
    setErrorMessage('');
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    const cleanEmail = (email || '').trim().toLowerCase();
    if (!cleanEmail || !password) {
      setErrorMessage('Please provide both email and password.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await loginUserAPI({ email: cleanEmail, password, role });
      if (!res.success || !res.user) {
        setErrorMessage(res.message || res.error || 'Invalid email or password');
        setIsSubmitting(false);
        return;
      }
      onSuccess(res.user, res.candidateProfile, res.employerProfile);
      onClose();
    } catch (err: any) {
      setErrorMessage('Invalid email or password');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    const cleanName = (name || '').trim();
    const cleanEmail = (email || '').trim().toLowerCase();
    const cleanCompany = (company || '').trim();

    if (!cleanName) {
      setErrorMessage('Full name is required.');
      return;
    }

    if (!cleanEmail || !cleanEmail.includes('@')) {
      setErrorMessage('A valid email address is required.');
      return;
    }

    if (!password) {
      setErrorMessage('Password is required.');
      return;
    }

    if (password.length < 4) {
      setErrorMessage('Password must be at least 4 characters long.');
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match.');
      return;
    }

    if (role === 'candidate' && !gender) {
      setErrorMessage('Please select your gender (Male / Female).');
      return;
    }

    if (role === 'employer' && !cleanCompany) {
      setErrorMessage('Company Name is required for employer registration.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await registerUserAPI({
        name: cleanName,
        email: cleanEmail,
        password,
        role,
        gender: gender || '',
        company: cleanCompany,
      });

      if (!res.success || !res.user) {
        setErrorMessage(res.error || 'Registration failed.');
        setIsSubmitting(false);
        return;
      }

      // Save locally as backup cache
      saveRegisteredAccount({
        id: res.user.id,
        name: res.user.name,
        email: res.user.email,
        password,
        role,
        gender,
        company: cleanCompany,
        candidateProfile: res.candidateProfile,
        employerProfile: res.employerProfile,
      });

      onSuccess(res.user, res.candidateProfile, res.employerProfile);
      onClose();
    } catch (err: any) {
      setErrorMessage(err?.message || 'Registration failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#243247]/60 backdrop-blur-2xs overflow-y-auto animate-in fade-in duration-100">
      <div className="bg-[#F6F2E9] rounded-2xl max-w-md w-full max-h-[92vh] flex flex-col border border-[#E8E0D2] shadow-[0_24px_60px_rgba(36,50,71,0.18)] overflow-hidden my-auto text-[#292929]">
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-[#E8E0D2] flex items-center justify-between bg-white shrink-0">
          <div>
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#243247] uppercase tracking-wider">
              <ShieldCheck className="w-3.5 h-3.5 text-[#B59A63]" />
              <span>J. Security Gateway</span>
            </div>
            <h3 className="text-base font-serif font-bold text-[#243247] mt-0.5">
              {mode === 'signin'
                ? 'Sign In to Your Account'
                : registerStep === 'choose-role'
                ? 'Create an Account'
                : role === 'candidate'
                ? 'Register as Candidate'
                : 'Register as Employer'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-[#5E5B54] hover:text-[#292929] p-1.5 rounded-xs hover:bg-[#E8E0D2] transition-colors cursor-pointer shrink-0"
            aria-label="Close dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Global Error Banner */}
        {errorMessage && (
          <div className="mx-5 mt-3 p-2.5 bg-rose-50 border border-rose-200 rounded-xs text-xs text-rose-800 flex items-center gap-2 shrink-0">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        <div className="overflow-y-auto flex-1">
          {/* STEP 1 OF REGISTER: Ask Register as Candidate OR Register as Employer */}
          {mode === 'register' && registerStep === 'choose-role' && (
            <div className="p-5 space-y-4">
              <div className="text-xs text-[#5E5B54]">
                Please choose your account profile type:
              </div>

              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => handleSelectRegistrationRole('candidate')}
                  className="w-full p-4 text-left border border-[#E8E0D2] hover:border-[#243247] rounded-xs bg-white hover:bg-[#E8E0D2]/50 transition-all cursor-pointer group flex items-start justify-between"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-xs bg-[#E8E0D2] border border-[#E8E0D2] flex items-center justify-center text-[#243247] group-hover:bg-[#243247] group-hover:text-white transition-colors shrink-0">
                      <UserIcon className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="font-semibold text-xs text-[#292929] group-hover:text-[#243247]">
                        Register as Candidate
                      </div>
                      <div className="text-[11px] text-[#5E5B54] mt-0.5 leading-relaxed">
                        Upload and analyze your CV, view real match percentages against specific jobs, and submit applications.
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#5E5B54] group-hover:text-[#783B46] shrink-0 mt-1 ml-1" />
                </button>

                <button
                  type="button"
                  onClick={() => handleSelectRegistrationRole('employer')}
                  className="w-full p-4 text-left border border-[#E8E0D2] hover:border-[#243247] rounded-xs bg-white hover:bg-[#E8E0D2]/50 transition-all cursor-pointer group flex items-start justify-between"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-xs bg-[#E8E0D2] border border-[#E8E0D2] flex items-center justify-center text-[#243247] group-hover:bg-[#243247] group-hover:text-white transition-colors shrink-0">
                      <Building2 className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="font-semibold text-xs text-[#292929] group-hover:text-[#243247]">
                        Register as Employer
                      </div>
                      <div className="text-[11px] text-[#5E5B54] mt-0.5 leading-relaxed">
                        Publish requisitions with requirements analysis, inspect candidate CVs, and screen applicants.
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#5E5B54] group-hover:text-[#783B46] shrink-0 mt-1 ml-1" />
                </button>
              </div>

              {/* Navigation Options: Back to Home & Switch to Sign In */}
              <div className="pt-3 border-t border-[#E8E0D2] flex items-center justify-between text-xs">
                <BackButton onClick={handleBackToHome} className="!py-2 !px-3.5 !text-xs">
                  Back to Home
                </BackButton>

                <button
                  type="button"
                  onClick={() => {
                    setMode('signin');
                    setErrorMessage('');
                  }}
                  className="text-[11px] text-[#783B46] hover:underline transition-colors cursor-pointer font-semibold"
                >
                  Already have an account? Sign in
                </button>
              </div>
            </div>
          )}

          {/* SIGN IN VIEW */}
          {mode === 'signin' && (
            <div>
              {/* Role Tabs for Sign In */}
              <div className="px-5 pt-4 pb-1">
                <div className="grid grid-cols-2 gap-1 p-0.5 bg-[#E8E0D2] rounded-xs border border-[#E8E0D2] text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setRole('candidate');
                      setErrorMessage('');
                    }}
                    className={`py-1.5 px-2 rounded-2xs font-medium transition-colors cursor-pointer text-center ${
                      role === 'candidate'
                        ? 'bg-white text-[#243247] font-bold shadow-2xs'
                        : 'text-[#5E5B54] hover:text-[#292929]'
                    }`}
                  >
                    Candidate Sign In
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setRole('employer');
                      setErrorMessage('');
                    }}
                    className={`py-1.5 px-2 rounded-2xs font-medium transition-colors cursor-pointer text-center ${
                      role === 'employer'
                        ? 'bg-white text-[#243247] font-bold shadow-2xs'
                        : 'text-[#5E5B54] hover:text-[#292929]'
                    }`}
                  >
                    Employer Sign In
                  </button>
                </div>
              </div>

              <form onSubmit={handleSignIn} className="p-5 pt-3 space-y-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[#5E5B54] uppercase tracking-wider mb-1">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setErrorMessage('');
                    }}
                    placeholder={role === 'candidate' ? 'name@example.com' : 'recruiter@company.com'}
                    className="w-full px-3 py-2 text-xs bg-white border border-[#E8E0D2] text-[#292929] rounded-xs focus:border-[#243247] focus:outline-hidden font-mono"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#5E5B54] uppercase tracking-wider mb-1">
                    Password *
                  </label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setErrorMessage('');
                    }}
                    placeholder="••••••••••••"
                    autoComplete="current-password"
                    className="w-full px-3 py-2 text-xs bg-white border border-[#E8E0D2] text-[#292929] rounded-xs focus:border-[#243247] focus:outline-hidden font-mono"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className={`w-full mt-3 py-2.5 px-3 bg-[#243247] hover:bg-[#192434] text-white font-medium text-xs rounded-xs transition-colors flex items-center justify-center gap-1.5 shadow-xs border border-[#243247] ${
                    isSubmitting ? 'opacity-70 cursor-not-allowed' : 'cursor-pointer'
                  }`}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Signing in...</span>
                    </>
                  ) : (
                    <>
                      <span>Sign In as {role === 'candidate' ? 'Candidate' : 'Employer'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>

                {/* Navigation Options: Back to Home & Register */}
                <div className="pt-3 border-t border-[#E8E0D2] flex items-center justify-between text-xs">
                  <BackButton onClick={handleBackToHome} className="!py-2 !px-3.5 !text-xs">
                    Back to Home
                  </BackButton>

                  <button
                    type="button"
                    onClick={() => {
                      setMode('register');
                      setRegisterStep('choose-role');
                      setErrorMessage('');
                    }}
                    className="text-[11px] text-[#783B46] hover:underline transition-colors cursor-pointer font-semibold"
                  >
                    Don't have an account? Register
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* STEP 2 OF REGISTER: Fill Form for Selected Role */}
          {mode === 'register' && registerStep === 'form' && (
            <form onSubmit={handleRegister} className="p-5 pt-3 space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-[#E8E0D2]">
                <span className="text-[11px] font-semibold text-[#243247] uppercase tracking-wider">
                  {role === 'candidate' ? 'Candidate Profile Setup' : 'Employer Account Setup'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setRegisterStep('choose-role');
                    setErrorMessage('');
                  }}
                  className="text-[11px] text-[#5E5B54] hover:text-[#292929] underline cursor-pointer"
                >
                  Change Role
                </button>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#5E5B54] uppercase tracking-wider mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setErrorMessage('');
                  }}
                  placeholder="e.g. Alex Rivera"
                  className="w-full px-3 py-2 text-xs bg-white border border-[#E8E0D2] text-[#292929] rounded-xs focus:border-[#243247] focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#5E5B54] uppercase tracking-wider mb-1">
                  Email Address *
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setErrorMessage('');
                  }}
                  placeholder="name@example.com"
                  className="w-full px-3 py-2 text-xs bg-white border border-[#E8E0D2] text-[#292929] rounded-xs focus:border-[#243247] focus:outline-hidden font-mono"
                />
              </div>

              {/* Specific fields by Role */}
              {role === 'candidate' ? (
                <div>
                  <label className="block text-[11px] font-semibold text-[#5E5B54] uppercase tracking-wider mb-1">
                    Gender *
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {['Male', 'Female'].map((g) => (
                      <button
                        type="button"
                        key={g}
                        onClick={() => {
                          setGender(g);
                          setErrorMessage('');
                        }}
                        className={`py-1.5 px-3 border rounded-xs text-xs font-medium cursor-pointer transition-colors ${
                          gender === g
                            ? 'border-[#243247] bg-[#E8E0D2] text-[#243247] font-bold'
                            : 'border-[#E8E0D2] bg-white text-[#5E5B54] hover:bg-[#E8E0D2]/50'
                        }`}
                      >
                        {g}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-[11px] font-semibold text-[#5E5B54] uppercase tracking-wider mb-1">
                    Company Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={company}
                    onChange={(e) => {
                      setCompany(e.target.value);
                      setErrorMessage('');
                    }}
                    placeholder="e.g. Apex Cloud Corp"
                    className="w-full px-3 py-2 text-xs bg-white border border-[#E8E0D2] text-[#292929] rounded-xs focus:border-[#243247] focus:outline-hidden"
                  />
                </div>
              )}

              <div>
                <label className="block text-[11px] font-semibold text-[#5E5B54] uppercase tracking-wider mb-1">
                  Password (min. 4 characters) *
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setErrorMessage('');
                  }}
                  placeholder="••••••••••••"
                  autoComplete="new-password"
                  className="w-full px-3 py-2 text-xs bg-white border border-[#E8E0D2] text-[#292929] rounded-xs focus:border-[#243247] focus:outline-hidden font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#5E5B54] uppercase tracking-wider mb-1">
                  Confirm Password *
                </label>
                <input
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    setErrorMessage('');
                  }}
                  placeholder="••••••••••••"
                  autoComplete="new-password"
                  className="w-full px-3 py-2 text-xs bg-white border border-[#E8E0D2] text-[#292929] rounded-xs focus:border-[#243247] focus:outline-hidden font-mono"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className={`w-full mt-3 py-2.5 px-3 bg-[#243247] hover:bg-[#192434] text-white font-medium text-xs rounded-xs transition-colors flex items-center justify-center gap-1.5 shadow-xs border border-[#243247] ${
                  isSubmitting ? 'opacity-70 cursor-not-allowed' : 'cursor-pointer'
                }`}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Creating account...</span>
                  </>
                ) : (
                  <>
                    <span>Complete {role === 'candidate' ? 'Candidate' : 'Employer'} Registration</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </>
                )}
              </button>

              {/* Navigation Options: Back to Role Selection / Home */}
              <div className="pt-3 border-t border-[#E8E0D2] flex items-center justify-between text-xs">
                <BackButton onClick={() => setRegisterStep('choose-role')} className="!py-2 !px-3.5 !text-xs">
                  Back
                </BackButton>

                <BackButton onClick={handleBackToHome} className="!py-2 !px-3.5 !text-xs">
                  Back to Home
                </BackButton>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export default AuthModal;
