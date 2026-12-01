import React, { useState } from 'react';
import {
  Bell,
  ChevronDown,
  ChevronUp,
  LogOut,
  Moon,
  Palette,
  RotateCcw,
  Sun,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { localPrefs } from '../services/untisApi';
import { NotifKey, NotificationSettings } from '../types/untis';
import { getSubjectColor } from '../utils/colors';

const PRESET_SWATCHES = [
  '#1565C0',
  '#5C6BC0',
  '#00ACC1',
  '#2E7D32',
  '#6A1B9A',
  '#00695C',
  '#E65100',
  '#AD1457',
  '#D32F2F',
  '#4E342E',
  '#0277BD',
  '#37474F',
];

const NOTIF_ITEMS: { key: NotifKey; label: string; desc: string }[] = [
  {
    key: 'TIMETABLE_CHANGES',
    label: 'Stundenplan-Änderungen',
    desc: 'Entfall, Vertretung oder Raumwechsel',
  },
  {
    key: 'NEW_GRADES',
    label: 'Neue Noten',
    desc: 'Hinweis bei neu eingetragenen Bewertungen',
  },
  {
    key: 'NEW_HOMEWORK',
    label: 'Neue Aufgaben',
    desc: 'Benachrichtigung bei neuen Hausaufgaben',
  },
  {
    key: 'HOMEWORK_REMINDER',
    label: 'Aufgaben-Erinnerung',
    desc: 'Tägliche Erinnerung am Nachmittag',
  },
  {
    key: 'BOARD_POSTS',
    label: 'Schwarzes Brett',
    desc: 'Neue Beiträge aus deiner Klasse',
  },
];

export function SettingsScreen() {
  const {
    session,
    accounts,
    darkMode,
    toggleDarkMode,
    subjectColors,
    knownSubjects,
    setSubjectColor,
    resetSubjectColor,
    openAccountPicker,
    openAddAccount,
    logout,
    showToast,
  } = useApp();

  const [colorsOpen, setColorsOpen] = useState(true);
  const [notifOpen, setNotifOpen] = useState(true);
  const [notifSettings, setNotifSettings] = useState<NotificationSettings>(() =>
    localPrefs.getNotifSettings(),
  );
  const [pickerSubject, setPickerSubject] = useState<string | null>(null);
  const [pickerHex, setPickerHex] = useState<string>('#1565C0');
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);

  const openColorPicker = (shortName: string) => {
    setPickerSubject(shortName);
    setPickerHex(getSubjectColor(shortName, subjectColors));
  };

  const toggleNotif = (key: NotifKey) => {
    setNotifSettings((prev) => {
      const next: NotificationSettings = {
        ...prev,
        enabled: { ...prev.enabled, [key]: !prev.enabled[key] },
      };
      localPrefs.setNotifSettings(next);
      return next;
    });
  };

  const sendTestNotification = () => {
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification('MyUntis Testbenachrichtigung', {
        body: 'Benachrichtigungen sind aktiv.',
      });
    } else if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission().then((perm) => {
        if (perm === 'granted') {
          new Notification('MyUntis Testbenachrichtigung', {
            body: 'Benachrichtigungen sind aktiv.',
          });
        } else {
          showToast('Testbenachrichtigung (Browser-Hinweis)');
        }
      });
    } else {
      showToast('Testbenachrichtigung gesendet');
    }
  };

  return (
    <div className="flex flex-col h-full">
      <div className="bg-[var(--surface)] border-b border-[var(--outline-variant)]/50 px-4 md:px-6 py-3 sticky top-0 z-20">
        <div className="max-w-6xl mx-auto">
          <h1 className="text-lg md:text-xl font-bold text-[var(--on-surface)]">Einstellungen</h1>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 md:px-6 py-4 pb-8">
        <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          <div className="space-y-4">
            {/* Darstellung / Dark Mode */}
            <div className="bg-[var(--surface)] rounded-2xl border border-[var(--outline-variant)]/50 p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[var(--primary-container)] text-[var(--on-primary-container)] flex items-center justify-center">
                  {darkMode ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
                </div>
                <div>
                  <div className="text-sm font-bold text-[var(--on-surface)]">Dark Mode</div>
                  <div className="text-xs text-[var(--on-surface-variant)]">
                    {darkMode ? 'Dunkles Erscheinungsbild aktiv' : 'Helles Erscheinungsbild aktiv'}
                  </div>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={darkMode}
                onClick={toggleDarkMode}
                className={`w-12 h-7 rounded-full transition p-1 cursor-pointer ${
                  darkMode ? 'bg-[var(--primary)]' : 'bg-[var(--surface-variant)]'
                }`}
              >
                <div
                  className={`w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                    darkMode ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* Konten */}
            <div className="bg-[var(--surface)] rounded-2xl border border-[var(--outline-variant)]/50 p-4 space-y-3">
              <div>
                <div className="text-xs font-bold uppercase tracking-wide text-[var(--on-surface-variant)]">
                  Aktives Konto
                </div>
                <div className="text-sm font-bold text-[var(--on-surface)] mt-1">
                  {session?.fullName}
                  {session?.isDemo ? ' (Demo)' : ''}
                </div>
                <div className="text-xs text-[var(--on-surface-variant)]">
                  {session?.schoolName}
                  {session?.className ? ` · ${session.className}` : ''}
                </div>
              </div>

              <div className="space-y-1.5 pt-1">
                {accounts.length > 0 && (
                  <button
                    onClick={openAccountPicker}
                    className="w-full py-2.5 px-3 rounded-xl bg-[var(--surface-variant)]/50 hover:bg-[var(--surface-variant)] text-xs font-semibold text-[var(--on-surface)] flex items-center gap-2 cursor-pointer"
                  >
                    <Users className="w-4 h-4 text-[var(--primary)]" />
                    Konto wechseln ({accounts.length})
                  </button>
                )}
                <button
                  onClick={openAddAccount}
                  className="w-full py-2.5 px-3 rounded-xl bg-[var(--surface-variant)]/50 hover:bg-[var(--surface-variant)] text-xs font-semibold text-[var(--on-surface)] flex items-center gap-2 cursor-pointer"
                >
                  <UserPlus className="w-4 h-4 text-[var(--primary)]" />
                  Konto hinzufügen
                </button>
                <button
                  onClick={() => setLogoutConfirmOpen(true)}
                  className="w-full py-2.5 px-3 rounded-xl bg-[var(--error-container)]/70 hover:bg-[var(--error-container)] text-xs font-semibold text-[var(--on-error-container)] flex items-center gap-2 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  Abmelden
                </button>
              </div>
            </div>

            {/* Benachrichtigungen */}
            <div className="bg-[var(--surface)] rounded-2xl border border-[var(--outline-variant)]/50 overflow-hidden">
              <button
                onClick={() => setNotifOpen((o) => !o)}
                className="w-full p-4 flex items-center justify-between text-left cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#00ACC1]/15 text-[#00ACC1] flex items-center justify-center">
                    <Bell className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-[var(--on-surface)]">
                      Benachrichtigungen
                    </div>
                    <div className="text-xs text-[var(--on-surface-variant)]">
                      Hinweise & Erinnerungen
                    </div>
                  </div>
                </div>
                {notifOpen ? (
                  <ChevronUp className="w-4 h-4 text-[var(--on-surface-variant)]" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-[var(--on-surface-variant)]" />
                )}
              </button>

              {notifOpen && (
                <div className="px-4 pb-4 pt-1 border-t border-[var(--outline-variant)]/35 space-y-2.5">
                  {NOTIF_ITEMS.map((item) => {
                    const enabled = notifSettings.enabled[item.key];
                    return (
                      <div
                        key={item.key}
                        onClick={() => toggleNotif(item.key)}
                        className="flex items-center justify-between gap-2 py-1 cursor-pointer"
                      >
                        <div>
                          <div className="text-xs font-bold text-[var(--on-surface)]">
                            {item.label}
                          </div>
                          <div className="text-[11px] text-[var(--on-surface-variant)]">
                            {item.desc}
                          </div>
                        </div>
                        <input
                          type="checkbox"
                          checked={enabled}
                          onChange={() => {}}
                          className="w-4 h-4 accent-[var(--primary)] cursor-pointer"
                        />
                      </div>
                    );
                  })}
                  <button
                    onClick={sendTestNotification}
                    className="w-full py-2 rounded-xl bg-[var(--primary-container)] text-[var(--on-primary-container)] text-xs font-semibold cursor-pointer"
                  >
                    Testbenachrichtigung senden
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Fachfarben Column */}
          <div className="bg-[var(--surface)] rounded-2xl border border-[var(--outline-variant)]/50 overflow-hidden">
            <button
              onClick={() => setColorsOpen((o) => !o)}
              className="w-full p-4 flex items-center justify-between text-left cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#5C6BC0]/15 text-[#5C6BC0] flex items-center justify-center">
                  <Palette className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-sm font-bold text-[var(--on-surface)]">Fachfarben</div>
                  <div className="text-xs text-[var(--on-surface-variant)]">
                    {knownSubjects.length} Fächer bekannt
                  </div>
                </div>
              </div>
              {colorsOpen ? (
                <ChevronUp className="w-4 h-4 text-[var(--on-surface-variant)]" />
              ) : (
                <ChevronDown className="w-4 h-4 text-[var(--on-surface-variant)]" />
              )}
            </button>

            {colorsOpen && (
              <div className="px-4 pb-4 pt-1 border-t border-[var(--outline-variant)]/35 space-y-2">
                {knownSubjects.length === 0 ? (
                  <p className="text-xs text-[var(--on-surface-variant)] py-2">
                    Öffne zuerst den Stundenplan oder Noten, um Fächer zu erfassen.
                  </p>
                ) : (
                  knownSubjects.map((subj) => {
                    const col = getSubjectColor(subj, subjectColors);
                    const isCustom = Boolean(subjectColors[subj]);
                    return (
                      <div
                        key={subj}
                        className="flex items-center justify-between py-1.5 border-b border-[var(--outline-variant)]/25 last:border-b-0"
                      >
                        <button
                          onClick={() => openColorPicker(subj)}
                          className="flex items-center gap-3 flex-1 text-left cursor-pointer"
                        >
                          <span
                            className="w-6 h-6 rounded-lg shrink-0 border border-black/10"
                            style={{ backgroundColor: col }}
                          />
                          <span className="text-sm font-semibold text-[var(--on-surface)]">
                            {subj}
                          </span>
                          {isCustom && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--primary-container)] text-[var(--on-primary-container)] font-semibold">
                              Eigen
                            </span>
                          )}
                        </button>

                        {isCustom && (
                          <button
                            onClick={() => resetSubjectColor(subj)}
                            aria-label="Farbe zurücksetzen"
                            className="p-1.5 rounded-lg hover:bg-[var(--surface-variant)]/60 text-[var(--on-surface-variant)] cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {pickerSubject && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPickerSubject(null)}
        >
          <div
            className="bg-[var(--surface)] w-full max-w-xs rounded-3xl p-5 shadow-2xl border border-[var(--outline-variant)]/50 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[var(--on-surface)]">
                Farbe für {pickerSubject}
              </h2>
              <button
                onClick={() => setPickerSubject(null)}
                className="p-1 rounded-xl hover:bg-[var(--surface-variant)]/60 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-3">
              <input
                type="color"
                value={pickerHex}
                onChange={(e) => setPickerHex(e.target.value)}
                className="w-14 h-12 rounded-xl border border-[var(--outline)] cursor-pointer bg-transparent"
              />
              <input
                type="text"
                value={pickerHex.toUpperCase()}
                onChange={(e) => setPickerHex(e.target.value)}
                className="flex-1 bg-[var(--surface-variant)]/40 border border-[var(--outline)]/50 rounded-xl px-3 py-2 text-sm font-mono text-[var(--on-surface)]"
              />
            </div>

            <div className="grid grid-cols-6 gap-2">
              {PRESET_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setPickerHex(hex)}
                  className={`w-9 h-9 rounded-xl border-2 cursor-pointer ${
                    pickerHex.toLowerCase() === hex.toLowerCase()
                      ? 'border-[var(--on-surface)] scale-105'
                      : 'border-transparent'
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => {
                  resetSubjectColor(pickerSubject);
                  setPickerSubject(null);
                }}
                className="flex-1 py-2 rounded-xl bg-[var(--surface-variant)] text-xs font-semibold text-[var(--on-surface)] cursor-pointer"
              >
                Standard
              </button>
              <button
                onClick={() => {
                  if (/^#[0-9A-Fa-f]{6}$/.test(pickerHex)) {
                    setSubjectColor(pickerSubject, pickerHex);
                  }
                  setPickerSubject(null);
                }}
                className="flex-1 py-2 rounded-xl bg-[var(--primary)] text-white text-xs font-semibold cursor-pointer"
              >
                Übernehmen
              </button>
            </div>
          </div>
        </div>
      )}

      {logoutConfirmOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setLogoutConfirmOpen(false)}
        >
          <div
            className="bg-[var(--surface)] w-full max-w-xs rounded-3xl p-5 shadow-2xl border border-[var(--outline-variant)]/50 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-base font-bold text-[var(--on-surface)]">Abmelden?</h2>
            <p className="text-xs text-[var(--on-surface-variant)]">
              Möchtest du das Konto „{session?.fullName}“ wirklich abmelden?
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setLogoutConfirmOpen(false)}
                className="flex-1 py-2 rounded-xl bg-[var(--surface-variant)] text-xs font-semibold text-[var(--on-surface)] cursor-pointer"
              >
                Abbrechen
              </button>
              <button
                onClick={() => {
                  setLogoutConfirmOpen(false);
                  logout();
                }}
                className="flex-1 py-2 rounded-xl bg-[var(--error)] text-white text-xs font-semibold cursor-pointer"
              >
                Abmelden
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
