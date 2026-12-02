import { User, CandidateProfile, EmployerProfile } from '../types';

const STORAGE_KEY = 'j_registered_accounts_v2';
const LEGACY_STORAGE_KEY = 'careermatch_registered_accounts_v2';
const SESSION_KEY = 'j_auth_session_v1';
const LEGACY_SESSION_KEY = 'careermatch_auth_session_v1';

export interface StoredAccount extends User {
  password?: string;
  candidateProfile?: CandidateProfile | null;
  employerProfile?: EmployerProfile | null;
}

export interface AuthSession {
  user: User;
  candidateProfile?: CandidateProfile | null;
  employerProfile?: EmployerProfile | null;
  timestamp?: string;
}

export function getRegisteredAccounts(): StoredAccount[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch (e) {
    console.error('Failed to read registered accounts from storage:', e);
    return [];
  }
}

export function saveRegisteredAccount(account: StoredAccount): void {
  if (typeof window === 'undefined') return;
  try {
    const accounts = getRegisteredAccounts();
    const index = accounts.findIndex(
      (a) => a.email.toLowerCase() === account.email.toLowerCase() && a.role === account.role
    );
    if (index >= 0) {
      accounts[index] = account;
    } else {
      accounts.push(account);
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(accounts));
  } catch (e) {
    console.error('Failed to save account to storage:', e);
  }
}

export function findAccountByEmail(email: string, role?: string): StoredAccount | undefined {
  const accounts = getRegisteredAccounts();
  const cleanEmail = (email || '').trim().toLowerCase();
  return accounts.find((a) => {
    const matchesEmail = (a.email || '').toLowerCase() === cleanEmail;
    if (role) {
      return matchesEmail && a.role === role;
    }
    return matchesEmail;
  });
}

export function authenticateUser(
  email: string,
  password: string,
  role: string
): { success: boolean; account?: StoredAccount; error?: string } {
  const cleanEmail = (email || '').trim().toLowerCase();
  const account = findAccountByEmail(cleanEmail, role);

  if (!account) {
    return { success: false, error: 'Invalid email or password' };
  }

  if (account.password !== password) {
    return { success: false, error: 'Invalid email or password' };
  }

  if (account.role !== role) {
    return { success: false, error: 'Invalid email or password' };
  }

  return { success: true, account };
}

// Session persistence across page reloads
export function saveAuthSession(sessionData: AuthSession): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(sessionData));
  } catch (e) {
    console.error('Failed to save auth session:', e);
  }
}

export function getAuthSession(): AuthSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(SESSION_KEY) || localStorage.getItem(LEGACY_SESSION_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (e) {
    console.error('Failed to get auth session:', e);
    return null;
  }
}

export function clearAuthSession(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(SESSION_KEY);
    localStorage.removeItem(LEGACY_SESSION_KEY);
  } catch (e) {
    console.error('Failed to clear auth session:', e);
  }
}
