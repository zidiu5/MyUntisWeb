import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AppRoute, SavedAccount, UserSession } from '../types/untis';
import {
  createDemoSession,
  getDemoAccountEntry,
  localPrefs,
  loginUntis,
} from '../services/untisApi';

interface AppContextValue {
  session: UserSession | null;
  accounts: SavedAccount[];
  loginMode: 'picker' | 'form';
  route: AppRoute;
  darkMode: boolean;
  subjectColors: Record<string, string>;
  knownSubjects: string[];
  toast: string | null;
  setRoute: (r: AppRoute) => void;
  toggleDarkMode: () => void;
  setSubjectColor: (shortName: string, hex: string) => void;
  resetSubjectColor: (shortName: string) => void;
  registerKnownSubjects: (subjects: string[]) => void;
  loginDemo: () => void;
  loginReal: (params: {
    username: string;
    password: string;
    school: string;
    server: string;
    schoolDisplayName: string;
  }) => Promise<void>;
  selectAccount: (acc: SavedAccount) => Promise<void>;
  removeAccount: (accountId: string) => void;
  openAddAccount: () => void;
  openAccountPicker: () => void;
  authDialogRequested: boolean;
  clearAuthDialogRequest: () => void;
  logout: () => void;
  showToast: (msg: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [accounts, setAccounts] = useState<SavedAccount[]>(() => localPrefs.getAccounts());
  const [session, setSession] = useState<UserSession | null>(() => {
    const savedAccounts = localPrefs.getAccounts();
    const activeId = localPrefs.getActiveAccountId();
    const active = savedAccounts.find((a) => a.id === activeId);
    if (active?.isDemo) {
      return createDemoSession();
    }
    return null;
  });
  const [loginMode, setLoginMode] = useState<'picker' | 'form'>(() =>
    localPrefs.getAccounts().length > 0 ? 'picker' : 'form',
  );
  const [authDialogRequested, setAuthDialogRequested] = useState(false);
  const [route, setRoute] = useState<AppRoute>('dashboard');
  const [darkMode, setDarkMode] = useState<boolean>(() => localPrefs.getDarkMode());
  const [subjectColors, setSubjectColors] = useState<Record<string, string>>(() =>
    localPrefs.getSubjectColors(),
  );
  const [knownSubjects, setKnownSubjects] = useState<string[]>(() =>
    localPrefs.getKnownSubjects(),
  );
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localPrefs.setDarkMode(darkMode);
  }, [darkMode]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const toggleDarkMode = useCallback(() => {
    setDarkMode((d) => !d);
  }, []);

  const setSubjectColor = useCallback((shortName: string, hex: string) => {
    setSubjectColors((prev) => {
      const next = { ...prev, [shortName]: hex };
      localPrefs.setSubjectColors(next);
      return next;
    });
  }, []);

  const resetSubjectColor = useCallback((shortName: string) => {
    setSubjectColors((prev) => {
      const next = { ...prev };
      delete next[shortName];
      localPrefs.setSubjectColors(next);
      return next;
    });
  }, []);

  const registerKnownSubjects = useCallback((subjects: string[]) => {
    setKnownSubjects((prev) => {
      const merged = Array.from(
        new Set([...prev, ...subjects.filter((s) => s && s !== '-')]),
      ).sort();
      if (merged.length !== prev.length || merged.some((s, i) => s !== prev[i])) {
        localPrefs.setKnownSubjects(merged);
        return merged;
      }
      return prev;
    });
  }, []);

  const upsertAccount = useCallback((acc: SavedAccount) => {
    setAccounts((prev) => {
      const next = [...prev.filter((a) => a.id !== acc.id), acc];
      localPrefs.saveAccounts(next);
      return next;
    });
    localPrefs.setActiveAccountId(acc.id);
  }, []);

  const loginDemo = useCallback(() => {
    const demoAcc = getDemoAccountEntry();
    upsertAccount(demoAcc);
    setSession(createDemoSession());
    setRoute('dashboard');
    registerKnownSubjects(['MAT', 'INF', 'DEU', 'ENG', 'ITA', 'PHY', 'SYS', 'GES', 'SPO', 'DB', 'REL', 'BWL']);
  }, [upsertAccount, registerKnownSubjects]);

  const loginReal = useCallback(
    async (params: {
      username: string;
      password: string;
      school: string;
      server: string;
      schoolDisplayName: string;
    }) => {
      const sess = await loginUntis(params);
      upsertAccount({
        id: sess.accountId,
        displayName: sess.fullName,
        className: sess.className,
        schoolName: sess.schoolName,
        username: sess.username,
        password: params.password,
        school: sess.school,
        server: sess.server,
        isDemo: false,
      });
      setSession(sess);
      setRoute('dashboard');
    },
    [upsertAccount],
  );

  const selectAccount = useCallback(
    async (acc: SavedAccount) => {
      if (acc.isDemo) {
        loginDemo();
        return;
      }
      if (!acc.password) {
        throw new Error('Bitte melde dich erneut mit deinem Passwort an.');
      }
      await loginReal({
        username: acc.username,
        password: acc.password,
        school: acc.school,
        server: acc.server,
        schoolDisplayName: acc.schoolName,
      });
    },
    [loginDemo, loginReal],
  );

  const removeAccount = useCallback((accountId: string) => {
    setAccounts((prev) => {
      const next = prev.filter((a) => a.id !== accountId);
      localPrefs.saveAccounts(next);
      if (next.length === 0) setLoginMode('form');
      return next;
    });
    if (localPrefs.getActiveAccountId() === accountId) {
      localPrefs.setActiveAccountId(null);
    }
  }, []);

  const clearAuthDialogRequest = useCallback(() => {
    setAuthDialogRequested(false);
  }, []);

  const openAddAccount = useCallback(() => {
    setSession(null);
    setLoginMode('form');
    setAuthDialogRequested(true);
  }, []);

  const openAccountPicker = useCallback(() => {
    setSession(null);
    setLoginMode(accounts.length > 0 ? 'picker' : 'form');
    setAuthDialogRequested(true);
  }, [accounts.length]);

  const logout = useCallback(() => {
    const activeId = session?.accountId || localPrefs.getActiveAccountId();
    if (activeId) {
      removeAccount(activeId);
    }
    setSession(null);
    setAuthDialogRequested(false);
    setRoute('dashboard');
  }, [session, removeAccount]);

  return (
    <AppContext.Provider
      value={{
        session,
        accounts,
        loginMode,
        route,
        darkMode,
        subjectColors,
        knownSubjects,
        toast,
        setRoute,
        toggleDarkMode,
        setSubjectColor,
        resetSubjectColor,
        registerKnownSubjects,
        loginDemo,
        loginReal,
        selectAccount,
        removeAccount,
        openAddAccount,
        openAccountPicker,
        authDialogRequested,
        clearAuthDialogRequest,
        logout,
        showToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
