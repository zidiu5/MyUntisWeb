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
  '#1D4ED8',
  '#4F46E5',
  '#0D9488',
  '#16A34A',
  '#7C3AED',
  '#0F766E',
  '#D97706',
  '#BE185D',
  '#DC2626',
  '#78350F',
  '#0284C7',
  '#334155',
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
  const [pickerHex, setPickerHex] = useState<string>('#1D4ED8');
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
    <div className="max-w-7xl mx-auto px-4 md:px-6 py-4 md:py-6 space-y-4">
      <div>
        <h1 className="text-lg md:text-xl font-bold text-[var(--on-surface)]">Einstellungen</h1>
        <p className="text-xs text-[var(--on-surface-variant)]">
          Darstellung, verknüpfte Konten, Benachrichtigungen und Fachfarben
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        <div className="space-y-4">
          {/* Dark Mode */}
          <div className="bg-[var(--surface)] rounded-xl border border-[var(--outline-variant)] p-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-[var(--primary-container)] text-[var(--on-primary-container)] flex items-center justify-center">
                {darkMode ? <Moon className="w-4.5 h-4.5" /> : <Sun className="w-4.5 h-4.5" />}
              </div>
              <div>
                <div className="text-sm font-bold text-[var(--on-surface)]">Erscheinungsbild</div>
                <div className="text-xs text-[var(--on-surface-variant)]">
                  {darkMode ? 'Dunkles Design aktiv' : 'Helles Design aktiv'}
                </div>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={darkMode}
              aria-label="Dark Mode umschalten"
              onClick={toggleDarkMode}
              className={`w-11 h-6 rounded-full transition p-0.5 cursor-pointer ${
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
          <div className="bg-[var(--surface)] rounded-xl border border-[var(--outline-variant)] p-4 space-y-3">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--on-surface-variant)]">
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

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
              {accounts.length > 0 && (
                <button
                  onClick={openAccountPicker}
                  className="py-2 px-3 rounded-lg border border-[var(--outline-variant)] bg-[var(--bg)] hover:bg-[var(--surface-variant)]/50 text-xs font-semibold text-[var(--on-surface)] flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Users className="w-3.5 h-3.5 text-[var(--primary)]" />
                  Wechseln ({accounts.length})
                </button>
              )}
              <button
                onClick={openAddAccount}
                className="py-2 px-3 rounded-lg border border-[var(--outline-variant)] bg-[var(--bg)] hover:bg-[var(--surface-variant)]/50 text-xs font-semibold text-[var(--on-surface)] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5 text-[var(--primary)]" />
                Hinzufügen
              </button>
              <button
                onClick={() => setLogoutConfirmOpen(true)}
                className="py-2 px-3 rounded-lg border border-[var(--error)]/30 bg-[var(--error-container)]/70 hover:bg-[var(--error-container)] text-xs font-semibold text-[var(--on-error-container)] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Abmelden
              </button>
            </div>
          </div>

          {/* Benachrichtigungen */}
          <div className="bg-[var(--surface)] rounded-xl border border-[var(--outline-variant)] overflow-hidden">
            <button
              onClick={() => setNotifOpen((o) => !o)}
              className="w-full p-4 flex items-center justify-between text-left cursor-pointer hover:bg-[var(--surface-variant)]/30"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-[#0D9488]/15 text-[#0D9488] flex items-center justify-center">
                  <Bell className="w-4.5 h-4.5" />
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
              <div className="px-4 pb-4 pt-2 border-t border-[var(--outline-variant)] space-y-2.5">
                {NOTIF_ITEMS.map((item) => {
                  const enabled = notifSettings.enabled[item.key];
                  return (
                    <label
                      key={item.key}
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
                        onChange={() => toggleNotif(item.key)}
                        className="w-4 h-4 accent-[var(--primary)] cursor-pointer"
                      />
                    </label>
                  );
                })}
                <button
                  onClick={sendTestNotification}
                  className="w-full py-2 rounded-lg bg-[var(--primary-container)] text-[var(--on-primary-container)] text-xs font-semibold cursor-pointer"
                >
                  Testbenachrichtigung senden
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Fachfarben */}
        <div className="bg-[var(--surface)] rounded-xl border border-[var(--outline-variant)] overflow-hidden">
          <button
            onClick={() => setColorsOpen((o) => !o)}
            className="w-full p-4 flex items-center justify-between text-left cursor-pointer hover:bg-[var(--surface-variant)]/30"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-[#4F46E5]/15 text-[#4F46E5] flex items-center justify-center">
                <Palette className="w-4.5 h-4.5" />
              </div>
              <div>
                <div className="text-sm font-bold text-[var(--on-surface)]">Fachfarben</div>
                <div className="text-xs text-[var(--on-surface-variant)] tabular-nums">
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
            <div className="px-4 pb-4 pt-2 border-t border-[var(--outline-variant)] divide-y divide-[var(--outline-variant)]">
              {knownSubjects.length === 0 ? (
                <p className="text-xs text-[var(--on-surface-variant)] py-3">
                  Öffne zuerst den Stundenplan oder Noten, um Fächer zu erfassen.
                </p>
              ) : (
                knownSubjects.map((subj) => {
                  const col = getSubjectColor(subj, subjectColors);
                  const isCustom = Boolean(subjectColors[subj]);
                  return (
                    <div key={subj} className="flex items-center justify-between py-2">
                      <button
                        onClick={() => openColorPicker(subj)}
                        className="flex items-center gap-3 flex-1 text-left cursor-pointer"
                      >
                        <span
                          className="w-5 h-5 rounded-md shrink-0 border border-black/10"
                          style={{ backgroundColor: col }}
                        />
                        <span className="text-sm font-semibold text-[var(--on-surface)]">
                          {subj}
                        </span>
                        {isCustom && (
                          <span className="text-[11px] font-semibold text-[var(--primary)]">
                            · Benutzerdefiniert
                          </span>
                        )}
                      </button>

                      {isCustom && (
                        <button
                          onClick={() => resetSubjectColor(subj)}
                          aria-label="Farbe zurücksetzen"
                          className="p-1.5 rounded-md hover:bg-[var(--surface-variant)]/60 text-[var(--on-surface-variant)] cursor-pointer"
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

      {pickerSubject && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPickerSubject(null)}
        >
          <div
            className="bg-[var(--surface)] w-full max-w-xs rounded-2xl p-5 shadow-2xl border border-[var(--outline-variant)] space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[var(--on-surface)]">
                Farbe für {pickerSubject}
              </h2>
              <button
                onClick={() => setPickerSubject(null)}
                className="p-1 rounded-lg hover:bg-[var(--surface-variant)]/60 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-3">
              <input
                type="color"
                value={pickerHex}
                onChange={(e) => setPickerHex(e.target.value)}
                className="w-12 h-10 rounded-lg border border-[var(--outline-variant)] cursor-pointer bg-transparent"
              />
              <input
                type="text"
                value={pickerHex.toUpperCase()}
                onChange={(e) => setPickerHex(e.target.value)}
                className="flex-1 bg-[var(--bg)] border border-[var(--outline-variant)] rounded-lg px-3 py-2 text-sm font-mono-tabular text-[var(--on-surface)]"
              />
            </div>

            <div className="grid grid-cols-6 gap-2">
              {PRESET_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setPickerHex(hex)}
                  className={`w-9 h-9 rounded-lg border-2 cursor-pointer ${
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
                className="flex-1 py-2 rounded-lg border border-[var(--outline-variant)] bg-[var(--bg)] text-xs font-semibold text-[var(--on-surface)] cursor-pointer"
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
                className="flex-1 py-2 rounded-lg bg-[var(--primary)] text-[var(--on-primary)] text-xs font-semibold cursor-pointer"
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
            className="bg-[var(--surface)] w-full max-w-xs rounded-2xl p-5 shadow-2xl border border-[var(--outline-variant)] space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-base font-bold text-[var(--on-surface)]">Abmelden?</h2>
            <p className="text-xs text-[var(--on-surface-variant)]">
              Möchtest du das Konto „{session?.fullName}“ wirklich abmelden?
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setLogoutConfirmOpen(false)}
                className="flex-1 py-2 rounded-lg border border-[var(--outline-variant)] bg-[var(--bg)] text-xs font-semibold text-[var(--on-surface)] cursor-pointer"
              >
                Abbrechen
              </button>
              <button
                onClick={() => {
                  setLogoutConfirmOpen(false);
                  logout();
                }}
                className="flex-1 py-2 rounded-lg bg-[var(--error)] text-white text-xs font-semibold cursor-pointer"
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
