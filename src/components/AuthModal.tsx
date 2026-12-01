import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ChevronRight,
  Eye,
  EyeOff,
  GraduationCap,
  Lock,
  LogIn,
  Plus,
  Search,
  Sparkles,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { searchSchools } from '../services/untisApi';
import { SavedAccount, SchoolResult } from '../types/untis';

interface AuthPanelProps {
  onClose?: () => void;
}

export function AuthPanel({ onClose }: AuthPanelProps) {
  const {
    accounts,
    loginMode,
    loginDemo,
    loginReal,
    selectAccount,
    removeAccount,
    openAddAccount,
    openAccountPicker,
  } = useApp();

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SchoolResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [selectedSchool, setSelectedSchool] = useState<SchoolResult | null>(null);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toRemove, setToRemove] = useState<SavedAccount | null>(null);

  useEffect(() => {
    if (selectedSchool || query.trim().length < 2) {
      setResults([]);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const list = await searchSchools(query);
        if (!cancelled) setResults(list);
      } catch {
        if (!cancelled) setResults([]);
      } finally {
        if (!cancelled) setIsSearching(false);
      }
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, selectedSchool]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSchool) return;
    if (!username.trim() || !password) {
      setError('Bitte Benutzername und Passwort eingeben.');
      return;
    }
    setError(null);
    setIsLoggingIn(true);
    try {
      await loginReal({
        username: username.trim(),
        password,
        school: selectedSchool.loginName,
        server: selectedSchool.server,
        schoolDisplayName: selectedSchool.displayName,
      });
    } catch (err: any) {
      setError(err?.message || 'Login fehlgeschlagen. Bitte Daten prüfen.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleSelectAccount = async (acc: SavedAccount) => {
    setError(null);
    setIsLoggingIn(true);
    try {
      await selectAccount(acc);
    } catch (err: any) {
      setError(err?.message || 'Anmeldung fehlgeschlagen.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  return (
    <div className="space-y-4">
      {loginMode === 'picker' && accounts.length > 0 ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-bold text-[var(--on-surface)]">Konto auswählen</h3>
              <p className="text-xs text-[var(--on-surface-variant)]">
                Gespeicherte Zugänge auf diesem Gerät
              </p>
            </div>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Schließen"
                className="p-2 rounded-lg text-[var(--on-surface-variant)] hover:bg-[var(--surface-variant)] hover:text-[var(--on-surface)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="border border-[var(--outline-variant)] rounded-xl overflow-hidden divide-y divide-[var(--outline-variant)]">
            {accounts.map((acc) => {
              const sub = [acc.className, acc.schoolName].filter(Boolean).join(' · ');
              return (
                <div
                  key={acc.id}
                  className="flex items-center gap-3 px-4 py-3 hover:bg-[var(--surface-variant)]/40 transition"
                >
                  <button
                    type="button"
                    onClick={() => handleSelectAccount(acc)}
                    disabled={isLoggingIn}
                    className="flex-1 flex items-center gap-3 text-left min-w-0 cursor-pointer"
                  >
                    <div className="w-10 h-10 rounded-full bg-[var(--primary-container)] text-[var(--on-primary-container)] flex items-center justify-center font-bold text-sm shrink-0">
                      {acc.displayName.slice(0, 1).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-sm text-[var(--on-surface)] truncate">
                        {acc.displayName}
                        {acc.isDemo && ' · Demo'}
                      </div>
                      {sub && (
                        <div className="text-xs text-[var(--on-surface-variant)] truncate">
                          {sub}
                        </div>
                      )}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setToRemove(acc)}
                    title="Entfernen"
                    className="p-2 rounded-lg text-[var(--on-surface-variant)] hover:bg-[var(--error-container)] hover:text-[var(--error)] transition cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-xl bg-[var(--error-container)] text-[var(--on-error-container)] px-3.5 py-2.5 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="button"
            onClick={openAddAccount}
            className="w-full h-11 rounded-xl border border-[var(--outline)] text-[var(--on-surface)] font-semibold text-sm flex items-center justify-center gap-2 hover:bg-[var(--surface-variant)]/50 transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Weiteres Schulkonto verbinden
          </button>
        </div>
      ) : (
        <form onSubmit={handleLogin} className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {accounts.length > 0 && (
                <button
                  type="button"
                  onClick={openAccountPicker}
                  aria-label="Zurück zur Kontoauswahl"
                  className="p-1.5 rounded-lg text-[var(--on-surface-variant)] hover:bg-[var(--surface-variant)] hover:text-[var(--on-surface)] cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
              )}
              <div>
                <h3 className="text-lg font-bold text-[var(--on-surface)]">Mit WebUntis anmelden</h3>
                <p className="text-xs text-[var(--on-surface-variant)]">
                  Schule suchen und reguläre WebUntis-Zugangsdaten nutzen
                </p>
              </div>
            </div>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Schließen"
                className="p-2 rounded-lg text-[var(--on-surface-variant)] hover:bg-[var(--surface-variant)] hover:text-[var(--on-surface)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {!selectedSchool ? (
            <div className="space-y-2">
              <label className="block text-xs font-medium text-[var(--on-surface-variant)]">
                Schule suchen
              </label>
              <div className="relative flex items-center">
                <Search className="w-4 h-4 text-[var(--on-surface-variant)] absolute left-3.5 pointer-events-none" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="z.B. Brixen, München, Tschugg…"
                  className="w-full pl-10 pr-9 py-2.5 rounded-xl border border-[var(--outline)] bg-transparent text-sm text-[var(--on-surface)] focus:outline-none focus:border-[var(--primary)]"
                />
                {isSearching ? (
                  <div className="w-4 h-4 border-2 border-[var(--primary)] border-t-transparent rounded-full animate-spin absolute right-3.5" />
                ) : (
                  query && (
                    <button
                      type="button"
                      onClick={() => setQuery('')}
                      className="absolute right-3 text-[var(--on-surface-variant)] hover:text-[var(--on-surface)] cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )
                )}
              </div>

              {results.length > 0 && (
                <div className="rounded-xl border border-[var(--outline-variant)] max-h-52 overflow-y-auto divide-y divide-[var(--outline-variant)]">
                  {results.map((school) => (
                    <button
                      type="button"
                      key={`${school.server}_${school.loginName}`}
                      onClick={() => {
                        setSelectedSchool(school);
                        setError(null);
                      }}
                      className="w-full flex items-center gap-3 px-3.5 py-2.5 text-left hover:bg-[var(--surface-variant)]/50 transition cursor-pointer"
                    >
                      <div className="w-8 h-8 rounded-full bg-[var(--primary-container)] text-[var(--on-primary-container)] flex items-center justify-center font-bold text-xs shrink-0">
                        {school.displayName.slice(0, 1).toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-semibold text-[var(--on-surface)] truncate">
                          {school.displayName}
                        </div>
                        {school.address && (
                          <div className="text-xs text-[var(--on-surface-variant)] truncate">
                            {school.address}
                          </div>
                        )}
                      </div>
                      <ChevronRight className="w-4 h-4 text-[var(--on-surface-variant)] shrink-0" />
                    </button>
                  ))}
                </div>
              )}

              {query.trim().length < 2 && !isSearching && (
                <p className="text-xs text-[var(--on-surface-variant)] pl-1">
                  Mindestens 2 Buchstaben eingeben
                </p>
              )}
              {query.trim().length >= 2 && results.length === 0 && !isSearching && (
                <p className="text-xs text-[var(--on-surface-variant)] pl-1">
                  Keine Schulen gefunden
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center gap-2.5 p-3 rounded-xl bg-[var(--primary-container)]/50">
                <div className="w-8 h-8 rounded-full bg-[var(--primary)]/15 text-[var(--primary)] flex items-center justify-center shrink-0">
                  <GraduationCap className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold text-[var(--on-surface)] truncate">
                    {selectedSchool.displayName}
                  </div>
                  <div className="text-xs text-[var(--on-surface-variant)] truncate">
                    {selectedSchool.address || selectedSchool.server}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedSchool(null)}
                  className="p-1.5 rounded-lg hover:bg-black/10 text-[var(--on-surface-variant)] cursor-pointer"
                  title="Schule ändern"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="relative flex items-center">
                <User className="w-4 h-4 text-[var(--on-surface-variant)] absolute left-3.5 pointer-events-none" />
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Benutzername"
                  autoCapitalize="none"
                  autoCorrect="off"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[var(--outline)] bg-transparent text-sm text-[var(--on-surface)] focus:outline-none focus:border-[var(--primary)]"
                />
              </div>

              <div className="relative flex items-center">
                <Lock className="w-4 h-4 text-[var(--on-surface-variant)] absolute left-3.5 pointer-events-none" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Passwort"
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-[var(--outline)] bg-transparent text-sm text-[var(--on-surface)] focus:outline-none focus:border-[var(--primary)]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-3 text-[var(--on-surface-variant)] hover:text-[var(--on-surface)] cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              {error && (
                <div className="flex items-center gap-2 rounded-xl bg-[var(--error-container)] text-[var(--on-error-container)] px-3 py-2.5 text-xs">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isLoggingIn}
                className="w-full h-11 rounded-xl bg-[var(--primary)] text-[var(--on-primary)] font-bold text-sm flex items-center justify-center gap-2 hover:opacity-95 transition disabled:opacity-60 cursor-pointer"
              >
                {isLoggingIn ? (
                  <div className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <LogIn className="w-4 h-4" />
                    Anmelden
                  </>
                )}
              </button>
            </div>
          )}

          <div className="pt-3 border-t border-[var(--outline-variant)]">
            <button
              type="button"
              onClick={loginDemo}
              className="w-full py-2.5 px-3 rounded-xl bg-[var(--primary-container)]/60 text-[var(--on-primary-container)] font-semibold text-xs flex items-center justify-center gap-2 hover:bg-[var(--primary-container)] transition cursor-pointer"
            >
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>Demo-Konto testen (BBZ Brixen · Max Mustermann)</span>
            </button>
          </div>
        </form>
      )}

      {toRemove && (
        <div className="fixed inset-0 z-[60] bg-black/50 flex items-center justify-center p-4">
          <div className="bg-[var(--surface)] text-[var(--on-surface)] rounded-2xl max-w-sm w-full p-5 border border-[var(--outline-variant)] shadow-2xl space-y-4">
            <h4 className="text-base font-bold">Konto entfernen?</h4>
            <p className="text-sm text-[var(--on-surface-variant)]">
              {toRemove.displayName} wird von diesem Gerät entfernt. Du kannst das Konto jederzeit
              wieder hinzufügen.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setToRemove(null)}
                className="px-4 py-2 rounded-xl border border-[var(--outline)] text-sm font-medium cursor-pointer"
              >
                Abbrechen
              </button>
              <button
                type="button"
                onClick={() => {
                  removeAccount(toRemove.id);
                  setToRemove(null);
                }}
                className="px-4 py-2 rounded-xl bg-[var(--error)] text-white text-sm font-semibold cursor-pointer"
              >
                Entfernen
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
}

export function AuthModal({ open, onClose }: AuthModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Anmeldung bei MyUntis"
    >
      <div className="w-full max-w-md rounded-2xl bg-[var(--surface)] border border-[var(--outline-variant)] p-6 shadow-2xl">
        <AuthPanel onClose={onClose} />
      </div>
    </div>
  );
}
