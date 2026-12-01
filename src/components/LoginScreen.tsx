import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CalendarDays,
  ChevronRight,
  ClipboardList,
  Eye,
  EyeOff,
  GraduationCap,
  Lock,
  LogIn,
  MessageSquare,
  Plus,
  Search,
  Sparkles,
  Star,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { searchSchools } from '../services/untisApi';
import { SavedAccount, SchoolResult } from '../types/untis';

export function LoginScreen() {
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
    <div
      className="min-h-screen w-full flex items-center justify-center px-5 py-10"
      style={{
        background: 'linear-gradient(135deg, #0D1B4B 0%, #1565C0 55%, #1E88E5 100%)',
      }}
    >
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
        {/* Desktop Branding Column */}
        <div className="hidden lg:flex lg:col-span-6 flex-col text-white space-y-6 pr-4">
          <div className="flex items-center gap-3.5">
            <div className="w-14 h-14 rounded-2xl bg-white/15 backdrop-blur-md flex items-center justify-center shadow-lg">
              <GraduationCap className="w-8 h-8 text-white" />
            </div>
            <div>
              <h1 className="text-3xl font-black tracking-tight">MyUntis Web</h1>
              <p className="text-sm text-white/75">WebUntis für deinen Schulalltag</p>
            </div>
          </div>

          <p className="text-lg text-white/90 font-medium leading-relaxed">
            Stundenplan, Hausaufgaben, Notenberechnung, Prüfungen, Mensa und Klassenbrett
            übersichtlich im Browser – am Desktop und Smartphone.
          </p>

          <div className="grid grid-cols-2 gap-3 pt-2">
            {[
              { icon: CalendarDays, title: 'Stundenplan', desc: 'Tag, Woche & Monat mit Vertretungen' },
              { icon: Star, title: 'Noten & Analyse', desc: 'Realwert, Simulator & Ziel-Rechner' },
              { icon: ClipboardList, title: 'Aufgaben', desc: 'Fälligkeiten immer im Blick' },
              { icon: MessageSquare, title: 'Schwarzes Brett', desc: 'Termine & Dateien in der Klasse' },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-2xl bg-white/10 backdrop-blur-sm border border-white/15 p-3.5 space-y-1.5"
                >
                  <Icon className="w-5 h-5 text-white" />
                  <div className="text-sm font-bold">{item.title}</div>
                  <div className="text-xs text-white/75 leading-snug">{item.desc}</div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Login / Account Picker Column */}
        <div className="lg:col-span-6 w-full max-w-md mx-auto flex flex-col items-center">
          {loginMode === 'form' && accounts.length > 0 && (
            <div className="w-full mb-3 flex justify-start">
              <button
                onClick={openAccountPicker}
                className="inline-flex items-center gap-1.5 text-white/90 hover:text-white text-sm font-medium px-2 py-1 rounded-lg hover:bg-white/10 transition cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                Kontoauswahl
              </button>
            </div>
          )}

          {/* Mobile Logo Header */}
          <div className="flex flex-col items-center lg:hidden mb-7">
            <div className="w-16 h-16 rounded-[20px] bg-white/15 backdrop-blur-md flex items-center justify-center shadow-lg">
              <GraduationCap className="w-9 h-9 text-white" />
            </div>
            <h1 className="mt-3 text-3xl font-black text-white tracking-tight">MyUntis</h1>
            <p className="text-sm text-white/75 mt-1">WebUntis für deinen Schulalltag</p>
          </div>

          {loginMode === 'picker' && accounts.length > 0 ? (
            <div className="w-full space-y-4">
              <p className="text-center text-white/90 text-sm font-medium">
                Welches Konto möchtest du öffnen?
              </p>
              <div className="bg-[var(--surface)] text-[var(--on-surface)] rounded-3xl shadow-2xl overflow-hidden divide-y divide-[var(--outline-variant)]/40">
                {accounts.map((acc) => {
                  const sub = [acc.className, acc.schoolName].filter(Boolean).join(' · ');
                  return (
                    <div
                      key={acc.id}
                      className="flex items-center gap-3 px-4 py-3.5 hover:bg-[var(--surface-variant)]/40 transition"
                    >
                      <button
                        onClick={() => handleSelectAccount(acc)}
                        disabled={isLoggingIn}
                        className="flex-1 flex items-center gap-3 text-left min-w-0 cursor-pointer"
                      >
                        <div className="w-11 h-11 rounded-full bg-[var(--primary-container)] text-[var(--on-primary-container)] flex items-center justify-center font-bold text-base shrink-0">
                          {acc.displayName.slice(0, 1).toUpperCase()}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="font-semibold text-sm truncate flex items-center gap-1.5">
                            {acc.displayName}
                            {acc.isDemo && (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[var(--primary-container)] text-[var(--on-primary-container)]">
                                DEMO
                              </span>
                            )}
                          </div>
                          {sub && (
                            <div className="text-xs text-[var(--on-surface-variant)] truncate">
                              {sub}
                            </div>
                          )}
                          <div className="text-[11px] text-[var(--on-surface-variant)] truncate">
                            {acc.username}
                          </div>
                        </div>
                      </button>
                      <button
                        onClick={() => setToRemove(acc)}
                        title="Entfernen"
                        className="p-2 rounded-full text-[var(--on-surface-variant)] hover:bg-[var(--error-container)] hover:text-[var(--error)] transition cursor-pointer"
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
                onClick={openAddAccount}
                className="w-full h-12 rounded-2xl border border-white/60 text-white font-semibold text-sm flex items-center justify-center gap-2 hover:bg-white/10 transition cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Weiteres Konto hinzufügen
              </button>
            </div>
          ) : (
            <form
              onSubmit={handleLogin}
              className="w-full bg-[var(--surface)] text-[var(--on-surface)] rounded-3xl p-6 shadow-2xl space-y-4"
            >
              <h2 className="text-xl font-bold">Anmelden</h2>

              {!selectedSchool ? (
                <div className="space-y-2">
                  <label className="block text-xs font-medium text-[var(--on-surface-variant)]">
                    Schule suchen…
                  </label>
                  <div className="relative flex items-center">
                    <Search className="w-4 h-4 text-[var(--on-surface-variant)] absolute left-3.5 pointer-events-none" />
                    <input
                      type="text"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="z.B. Brixen, München, Tschugg…"
                      className="w-full pl-10 pr-9 py-3 rounded-xl border border-[var(--outline)] bg-transparent text-sm focus:outline-none focus:border-[var(--primary)]"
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
                    <div className="rounded-xl border border-[var(--outline-variant)] max-h-56 overflow-y-auto divide-y divide-[var(--outline-variant)]/40 shadow-md">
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
                          <div className="w-9 h-9 rounded-full bg-[var(--primary-container)] text-[var(--on-primary-container)] flex items-center justify-center font-bold text-sm shrink-0">
                            {school.displayName.slice(0, 1).toUpperCase()}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="text-sm font-semibold truncate">{school.displayName}</div>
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
                      Tippe mindestens 2 Buchstaben um zu suchen
                    </p>
                  )}
                  {query.trim().length >= 2 && results.length === 0 && !isSearching && (
                    <p className="text-xs text-[var(--on-surface-variant)] pl-1">
                      Keine Schulen gefunden
                    </p>
                  )}
                </div>
              ) : (
                <div className="space-y-3.5">
                  <div className="flex items-center gap-2.5 p-3 rounded-xl bg-[var(--primary-container)]/50">
                    <div className="w-9 h-9 rounded-full bg-[var(--primary)]/15 text-[var(--primary)] flex items-center justify-center shrink-0">
                      <GraduationCap className="w-5 h-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-semibold truncate">
                        {selectedSchool.displayName}
                      </div>
                      <div className="text-xs text-[var(--on-surface-variant)] truncate">
                        {selectedSchool.address || selectedSchool.server}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedSchool(null)}
                      className="p-1.5 rounded-full hover:bg-black/10 text-[var(--on-surface-variant)] cursor-pointer"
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
                      className="w-full pl-10 pr-4 py-3 rounded-xl border border-[var(--outline)] bg-transparent text-sm focus:outline-none focus:border-[var(--primary)]"
                    />
                  </div>

                  <div className="relative flex items-center">
                    <Lock className="w-4 h-4 text-[var(--on-surface-variant)] absolute left-3.5 pointer-events-none" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Passwort"
                      className="w-full pl-10 pr-10 py-3 rounded-xl border border-[var(--outline)] bg-transparent text-sm focus:outline-none focus:border-[var(--primary)]"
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
                    className="w-full h-12 rounded-xl bg-[var(--primary)] text-[var(--on-primary)] font-bold text-sm flex items-center justify-center gap-2 shadow-sm hover:opacity-95 transition disabled:opacity-60 cursor-pointer"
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

              <div className="pt-2 border-t border-[var(--outline-variant)]/40">
                <button
                  type="button"
                  onClick={loginDemo}
                  className="w-full py-2.5 rounded-xl bg-[var(--primary-container)]/60 text-[var(--on-primary-container)] font-semibold text-xs flex items-center justify-center gap-2 hover:bg-[var(--primary-container)] transition cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  Demo-Konto testen (BBZ Brixen · Max Mustermann)
                </button>
              </div>
            </form>
          )}

          <p className="mt-5 text-[11px] text-white/55 text-center">
            Inoffizielle Web-App · Nicht von Untis GmbH
          </p>
        </div>
      </div>

      {toRemove && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-[var(--surface)] text-[var(--on-surface)] rounded-2xl max-w-sm w-full p-5 shadow-2xl space-y-4">
            <h3 className="text-lg font-bold">Konto entfernen?</h3>
            <p className="text-sm text-[var(--on-surface-variant)]">
              {toRemove.displayName} wird von diesem Gerät entfernt. Du kannst das Konto jederzeit
              wieder hinzufügen.
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setToRemove(null)}
                className="px-4 py-2 rounded-xl border border-[var(--outline)] text-sm font-medium cursor-pointer"
              >
                Abbrechen
              </button>
              <button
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
