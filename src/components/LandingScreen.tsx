import React, { useEffect, useState } from 'react';
import { ArrowRight, Download, GraduationCap, Moon, Smartphone, Sun, X } from 'lucide-react';
import dashboardDesktopImg from '../assets/screenshots/dashboard-desktop.png';
import stundenplanDesktopImg from '../assets/screenshots/stundenplan-desktop.png';
import notenDesktopImg from '../assets/screenshots/noten-desktop.png';
import notenMobilImg from '../assets/screenshots/noten-mobil.png';
import aufgabenDesktopImg from '../assets/screenshots/aufgaben-desktop.png';
import mensaDarkDesktopImg from '../assets/screenshots/mensa-dark-desktop.png';
import { useApp } from '../context/AppContext';
import { AuthModal, AuthPanel } from './AuthModal';
import { LandingShowcase } from './LandingShowcase';

interface AppScreenshotFrameProps {
  src: string;
  alt: string;
  caption?: string;
}

function AppScreenshotFrame({ src, alt, caption }: AppScreenshotFrameProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div className="aspect-[16/10] w-full rounded-2xl border border-[var(--outline-variant)] bg-[var(--surface-variant)]/60 flex items-center justify-center p-6 text-center">
        <div className="space-y-2 max-w-xs">
          <GraduationCap className="w-8 h-8 text-[var(--primary)] mx-auto" />
          <p className="text-xs text-[var(--on-surface-variant)]">{alt}</p>
        </div>
      </div>
    );
  }

  return (
    <figure className="space-y-2">
      <div className="w-full rounded-2xl border border-[var(--outline-variant)] overflow-hidden bg-[var(--surface)] shadow-sm">
        <img
          src={src}
          alt={alt}
          onError={() => setFailed(true)}
          className="w-full h-auto block"
        />
      </div>
      {caption && (
        <figcaption className="text-xs text-[var(--on-surface-variant)]">{caption}</figcaption>
      )}
    </figure>
  );
}

const CAPABILITIES = [
  {
    num: '01',
    title: 'Übersicht nach dem Start',
    desc: 'Heutiger Stundenplan, vier Tages-Kennzahlen, offene Aufgaben, nächste Prüfungen und aktuelles Mensamenü auf einer Seite.',
  },
  {
    num: '02',
    title: 'Stundenplan mit Vertretungen',
    desc: 'Tag, Woche oder Monat im direkten Überblick. Entfälle, Raumwechsel und geänderte Lehrkräfte sind farblich hervorgehoben.',
  },
  {
    num: '03',
    title: 'Notenregister & Ziel-Rechner',
    desc: 'Realwert-Durchschnitt pro Fach, Halbjahresvergleich, Was-wäre-wenn-Simulator und direkte Berechnung der nächsten Zielnote.',
  },
  {
    num: '04',
    title: 'Aufgaben & Prüfungen',
    desc: 'Suchbare Hausaufgaben mit Zeitfiltern („Heute“, „Morgen“, „Woche“) sowie chronologische Prüfungstermine mit Raumangaben.',
  },
  {
    num: '05',
    title: 'Klassenbuch, Fehlstunden & Brett',
    desc: 'Unterrichtsinhalte nachlesen, Fehlzeitquote pro Fach kontrollieren und Klassenmitteilungen direkt abrufen.',
  },
  {
    num: '06',
    title: 'Mensa, Fächerfarben & Dark Mode',
    desc: 'Wochenmenü inklusive Allergen-Legende, eigene Fächerfarben und nahtlose Umschaltung zwischen hellem und dunklem Design.',
  },
];

export function LandingScreen() {
  const {
    darkMode,
    toggleDarkMode,
    loginDemo,
    authDialogRequested,
    clearAuthDialogRequest,
  } = useApp();

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [apkModalOpen, setApkModalOpen] = useState(false);
  const [apkChecking, setApkChecking] = useState(false);

  useEffect(() => {
    if (authDialogRequested) {
      setAuthModalOpen(true);
      clearAuthDialogRequest();
    }
  }, [authDialogRequested, clearAuthDialogRequest]);

  useEffect(() => {
    if (!apkModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setApkModalOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [apkModalOpen]);

  const handleDownloadApk = async () => {
    if (apkChecking) return;
    setApkChecking(true);
    try {
      const res = await fetch('/api/apk-status');
      const data = res.ok ? await res.json() : null;
      if (data?.available && data?.downloadUrl) {
        const a = document.createElement('a');
        a.href = data.downloadUrl;
        a.download = 'MyUntis.apk';
        document.body.appendChild(a);
        a.click();
        a.remove();
        return;
      }
    } catch {
      // fall back to info dialog
    } finally {
      setApkChecking(false);
    }
    setApkModalOpen(true);
  };

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="min-h-screen w-full bg-[var(--bg)] text-[var(--on-bg)] flex flex-col">
      {/* Strictly 3-Zone Top Header Bar */}
      <header className="sticky top-0 z-40 h-16 border-b border-[var(--outline-variant)] bg-[var(--surface)]/92 backdrop-blur-md">
        <div className="max-w-6xl mx-auto h-full px-5 sm:px-8 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="text-lg font-extrabold tracking-tight text-[var(--on-surface)] whitespace-nowrap shrink-0"
          >
            MyUntis
          </a>

          <nav
            aria-label="Startseiten-Navigation"
            className="hidden md:flex items-center gap-6 lg:gap-8 text-sm font-medium text-[var(--on-surface-variant)]"
          >
            <a
              href="#vorschau"
              className="hover:text-[var(--on-surface)] whitespace-nowrap shrink-0 transition"
            >
              Ansichten
            </a>
            <a
              href="#funktionen"
              className="hover:text-[var(--on-surface)] whitespace-nowrap shrink-0 transition"
            >
              Rundgang
            </a>
            <a
              href="#bereiche"
              className="hover:text-[var(--on-surface)] whitespace-nowrap shrink-0 transition"
            >
              Funktionen
            </a>
            <a
              href="#anmelden"
              className="hover:text-[var(--on-surface)] whitespace-nowrap shrink-0 transition"
            >
              Anmelden
            </a>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label={darkMode ? 'Zu hellem Design wechseln' : 'Zu dunklem Design wechseln'}
              title={darkMode ? 'Dunkles Design aktiv' : 'Helles Design aktiv'}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--outline-variant)] bg-[var(--bg)]/70 text-xs sm:text-sm font-medium text-[var(--on-surface)] hover:bg-[var(--surface-variant)]/50 transition whitespace-nowrap shrink-0 cursor-pointer"
            >
              {darkMode ? <Moon className="w-4 h-4 shrink-0" /> : <Sun className="w-4 h-4 shrink-0" />}
              <span className="hidden sm:inline">{darkMode ? 'Dunkel' : 'Hell'}</span>
            </button>

            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="px-4 py-2 rounded-lg bg-[var(--primary)] text-[var(--on-primary)] text-sm font-semibold whitespace-nowrap shrink-0 hover:opacity-95 transition cursor-pointer"
            >
              Anmelden
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Hero Section featuring the real Dashboard Screenshot */}
        <section className="max-w-6xl mx-auto px-5 sm:px-8 pt-10 pb-14 sm:pt-14 sm:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-5 space-y-6">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--primary)]">
                Schulportal für WebUntis · Desktop & Smartphone
              </p>

              <h1
                className="font-extrabold tracking-tight text-[var(--on-surface)] leading-[1.06]"
                style={{ fontSize: 'clamp(2.2rem, 3.8vw, 3.35rem)' }}
              >
                Dein Schulalltag. Klar im Blick.
              </h1>

              <p className="text-base text-[var(--on-surface-variant)] leading-relaxed">
                MyUntis bündelt Stundenplan, Notenregister mit Ziel-Rechner, Aufgaben, Prüfungen,
                Klassenbuch und Mensaplan in einer übersichtlichen Web-App – optimiert für große
                Bildschirme am Schreibtisch und unterwegs am Smartphone.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => scrollToSection('vorschau')}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[var(--primary)] text-[var(--on-primary)] text-sm font-bold whitespace-nowrap hover:opacity-95 transition cursor-pointer"
                >
                  <span>Alle Ansichten erkunden</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={handleDownloadApk}
                  disabled={apkChecking}
                  className="inline-flex items-center gap-2 px-4 py-3 rounded-xl border border-[var(--outline)] bg-[var(--surface)] text-sm font-semibold text-[var(--on-surface)] whitespace-nowrap hover:border-[var(--primary)] hover:text-[var(--primary)] transition disabled:opacity-60 cursor-pointer"
                >
                  <Download className="w-4 h-4 shrink-0" />
                  <span>{apkChecking ? 'Wird geprüft…' : 'Download APK'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setAuthModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl border border-[var(--outline)] text-sm font-semibold text-[var(--on-surface)] whitespace-nowrap hover:bg-[var(--surface)] transition cursor-pointer"
                >
                  <span>Anmelden & testen</span>
                </button>
              </div>

              <p className="text-xs text-[var(--on-surface-variant)] pt-1">
                Echte Web-Oberfläche · Direkte Erklärung aller Bereiche · Keine Registrierung
              </p>
            </div>

            <div className="lg:col-span-7">
              <AppScreenshotFrame
                src={dashboardDesktopImg}
                alt="MyUntis Desktop-Übersicht mit Stundenplan, Kennzahlen, offenen Aufgaben und Mensa"
                caption="Startbildschirm der Web-App am Desktop (Übersicht)"
              />
            </div>
          </div>
        </section>

        {/* Interactive Screenshot Switcher (All real views inspectable without login) */}
        <section
          id="vorschau"
          className="border-y border-[var(--outline-variant)] bg-[var(--surface)]/55 py-14 sm:py-20"
        >
          <div className="max-w-6xl mx-auto px-5 sm:px-8 space-y-8">
            <div className="max-w-2xl space-y-2.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--primary)]">
                Echte App-Ansichten im Überblick
              </p>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--on-surface)]">
                Jeden Bereich direkt an den echten Screenshots kennenlernen
              </h2>
              <p className="text-sm sm:text-base text-[var(--on-surface-variant)] leading-relaxed">
                Wähle eine Ansicht aus, um den tatsächlichen Aufbau der Website und die wichtigsten
                Elemente ohne Anmeldung durchzugehen.
              </p>
            </div>

            <LandingShowcase />
          </div>
        </section>

        {/* Detailed Walkthrough Using the Actual App Screenshots */}
        <section
          id="funktionen"
          className="max-w-6xl mx-auto px-5 sm:px-8 py-14 sm:py-20 space-y-16 sm:space-y-20"
        >
          {/* Chapter 1: Stundenplan */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-7">
              <AppScreenshotFrame
                src={stundenplanDesktopImg}
                alt="MyUntis Wochenstundenplan am Desktop mit Fächerfarben und Raumangaben"
                caption="Wochenansicht im Stundenplan (Desktop)"
              />
            </div>
            <div className="lg:col-span-5 space-y-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--primary)]">
                01 · Stundenplan
              </p>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--on-surface)]">
                Tages-, Wochen- und Monatsraster mit Live-Änderungen
              </h2>
              <p className="text-sm sm:text-base text-[var(--on-surface-variant)] leading-relaxed">
                Im Wochenraster stehen links die Uhrzeiten, in den Spalten die einzelnen Tage mit
                Fachkürzel, Uhrzeit, Raum und Lehrkraft. Entfallene Stunden werden rot
                durchgestrichen dargestellt, Raumwechsel oder Vertretungen farbig hervorgehoben.
                Über die Leiste oben wechselst du nahtlos zwischen Tag, Woche und Monat.
              </p>
            </div>
          </div>

          {/* Chapter 2: Noten Desktop + Mobile */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-7 lg:order-2 space-y-4">
              <AppScreenshotFrame
                src={notenDesktopImg}
                alt="Desktop Master-Detail-Ansicht im Notenregister mit Fächerliste, Einzelnoten, Simulator und Ziel-Rechner"
                caption="Desktop Master-Detail-Ansicht für Noten & Fehlstunden"
              />
            </div>
            <div className="lg:col-span-5 lg:order-1 space-y-5">
              <div className="space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--primary)]">
                  02 · Noten & Fehlstunden
                </p>
                <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--on-surface)]">
                  Geteilte Desktop-Analyse und kompakte Handy-Ansicht
                </h2>
                <p className="text-sm sm:text-base text-[var(--on-surface-variant)] leading-relaxed">
                  Am Desktop zeigt die linke Liste alle Fächer samt aktuellem Schnitt und
                  Zeugnisvorschlag. Rechts erscheinen alle Einzelnoten nach Datum sortiert – direkt
                  darunter rechnen der <strong>Testnoten Simulator</strong> und der{' '}
                  <strong>Ziel-Rechner</strong> aus, welche Note für dein Wunschergebnis nötig ist.
                </p>
              </div>

              {/* Paired Smartphone Screenshot */}
              <div className="rounded-2xl border border-[var(--outline-variant)] bg-[var(--surface)] p-4 flex flex-col sm:flex-row items-center gap-4">
                <img
                  src={notenMobilImg}
                  alt="Mobile Ansicht des Notenregisters auf dem Smartphone"
                  className="w-36 shrink-0 rounded-xl border border-[var(--outline-variant)] shadow-xs"
                />
                <div className="space-y-1.5 text-xs leading-relaxed text-[var(--on-surface-variant)]">
                  <div className="font-bold text-sm text-[var(--on-surface)]">
                    Automatisch mobil angepasst
                  </div>
                  <p>
                    Auf dem Smartphone ordnet sich dieselbe Seite in vier kompakte Kennzahlen-Karten,
                    eine aufklappbare Fächerliste und eine untere App-Leiste um.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Chapter 3: Aufgaben */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-7">
              <AppScreenshotFrame
                src={aufgabenDesktopImg}
                alt="MyUntis Aufgaben-Tabelle am Desktop mit Status, Suchfeld, Zeitfiltern und Frist-Hinweisen"
                caption="Aufgabenverwaltung mit Zeitfilter und direktem Abhaken"
              />
            </div>
            <div className="lg:col-span-5 space-y-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--primary)]">
                03 · Hausaufgaben
              </p>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--on-surface)]">
                Aufgaben suchen, filtern und direkt im Browser abhaken
              </h2>
              <p className="text-sm sm:text-base text-[var(--on-surface-variant)] leading-relaxed">
                Die Aufgabenansicht listet jede Hausaufgabe übersichtlich nach Status, Fach,
                Aufgabentext, Lehrperson, Fälligkeitsdatum und Dringlichkeit auf. Über die Leiste
                oben filterst du auf „Heute“, „Morgen“, „Woche“ oder blendest bereits erledigte
                Einträge mit einem Klick aus.
              </p>
            </div>
          </div>

          {/* Chapter 4: Mensa & Dark Mode */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-7 lg:order-2">
              <AppScreenshotFrame
                src={mensaDarkDesktopImg}
                alt="MyUntis Mensaplan im dunklen Design mit Wochenübersicht und Allergen-Legende"
                caption="Mensaplan für die ganze Woche im dunklen Design"
              />
            </div>
            <div className="lg:col-span-5 lg:order-1 space-y-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--primary)]">
                04 · Mensa & Dunkles Design
              </p>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--on-surface)]">
                Speiseplan mit Allergenen und echtes Dark Theme
              </h2>
              <p className="text-sm sm:text-base text-[var(--on-surface-variant)] leading-relaxed">
                Für unterstützte Schulen zeigt der Bereich „Mensa“ die komplette Arbeitswoche im
                Überblick – umschaltbar zwischen Standard- und vegetarischem Menü inklusive
                aufklappbarer Allergen-Legende. Die gesamte Anwendung lässt sich jederzeit auf
                dunkle Farben umstellen.
              </p>
            </div>
          </div>
        </section>

        {/* All Modules Summary Grid */}
        <section
          id="bereiche"
          className="border-t border-[var(--outline-variant)] bg-[var(--surface)]/55 py-14 sm:py-20"
        >
          <div className="max-w-6xl mx-auto px-5 sm:px-8 space-y-10">
            <div className="max-w-2xl space-y-2.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--primary)]">
                Zusammenfassung
              </p>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--on-surface)]">
                Alle Module der Anwendung im kurzen Überblick
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {CAPABILITIES.map((cap, idx) => (
                <div
                  key={cap.num}
                  className={`rounded-2xl border border-[var(--outline-variant)] bg-[var(--surface)] p-6 space-y-2.5 ${
                    idx === 0 || idx === 3 ? 'lg:bg-[var(--bg)]/50' : ''
                  }`}
                >
                  <div className="text-xs font-mono-tabular font-bold text-[var(--primary)]">
                    {cap.num}
                  </div>
                  <h3 className="text-base font-bold text-[var(--on-surface)]">{cap.title}</h3>
                  <p className="text-sm text-[var(--on-surface-variant)] leading-relaxed">
                    {cap.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Subordinate Access & Testing Section */}
        <section id="anmelden" className="border-t border-[var(--outline-variant)] py-14 sm:py-20">
          <div className="max-w-6xl mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-5 space-y-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--on-surface-variant)]">
                Zugang & Ausprobieren
              </p>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--on-surface)]">
                Eigenes Schulkonto verbinden oder Demo öffnen
              </h2>
              <p className="text-sm sm:text-base text-[var(--on-surface-variant)] leading-relaxed">
                Zum Testen oder für den täglichen Einsatz kannst du deine Schule suchen und dich
                mit deinem WebUntis-Konto anmelden – oder die gezeigte Oberfläche direkt mit
                Beispieldaten live öffnen.
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={loginDemo}
                  className="text-left text-sm font-semibold text-[var(--primary)] hover:underline cursor-pointer"
                >
                  Direkt zum interaktiven Demo-Konto (BBZ Brixen · Max Mustermann) →
                </button>
              </div>
            </div>

            <div className="lg:col-span-7 rounded-2xl border border-[var(--outline-variant)] bg-[var(--surface)] p-6">
              <AuthPanel />
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-[var(--outline-variant)] bg-[var(--surface)] py-8">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[var(--on-surface-variant)]">
          <div className="space-y-1">
            <div className="font-bold text-sm text-[var(--on-surface)]">MyUntis</div>
            <div>Inoffizielle Web-App für WebUntis · Nicht von Untis GmbH</div>
          </div>

          <div className="flex flex-wrap items-center gap-6">
            <a href="#vorschau" className="hover:text-[var(--on-surface)] transition">
              Ansichten
            </a>
            <a href="#funktionen" className="hover:text-[var(--on-surface)] transition">
              Rundgang
            </a>
            <a href="#bereiche" className="hover:text-[var(--on-surface)] transition">
              Funktionen
            </a>
            <a href="#anmelden" className="hover:text-[var(--on-surface)] transition">
              Anmelden
            </a>
          </div>
        </div>
      </footer>

      <AuthModal open={authModalOpen} onClose={() => setAuthModalOpen(false)} />

      {apkModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setApkModalOpen(false);
          }}
          role="dialog"
          aria-modal="true"
          aria-label="Android APK herunterladen"
        >
          <div className="w-full max-w-md rounded-2xl bg-[var(--surface)] border border-[var(--outline-variant)] p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[var(--primary-container)] text-[var(--on-primary-container)] flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[var(--on-surface)]">
                    MyUntis für Android (APK)
                  </h3>
                  <p className="text-xs text-[var(--on-surface-variant)]">
                    Direkte Installation oder Nutzung im mobilen Browser
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setApkModalOpen(false)}
                aria-label="Schließen"
                className="p-1.5 rounded-lg text-[var(--on-surface-variant)] hover:bg-[var(--surface-variant)] hover:text-[var(--on-surface)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-xl border border-[var(--outline-variant)] bg-[var(--bg)] p-4 space-y-2 text-xs text-[var(--on-surface-variant)] leading-relaxed">
              <p className="font-semibold text-[var(--on-surface)]">
                Aktuell ist keine APK-Datei auf dem Server hinterlegt.
              </p>
              <p>
                Sobald die kompilierte Android-Installationsdatei bereitgestellt ist, startet über
                diesen Button direkt der APK-Download.
              </p>
              <p>
                Bis dahin kannst du MyUntis auf Android im Browser über das Menü{' '}
                <strong className="text-[var(--on-surface)]">„Zum Startbildschirm hinzufügen“</strong>{' '}
                wie eine App nutzen.
              </p>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setApkModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-[var(--outline)] text-xs font-semibold text-[var(--on-surface)] hover:bg-[var(--surface-variant)]/50 transition cursor-pointer"
              >
                Schließen
              </button>
              <button
                type="button"
                onClick={() => {
                  setApkModalOpen(false);
                  setAuthModalOpen(true);
                }}
                className="px-4 py-2 rounded-xl bg-[var(--primary)] text-[var(--on-primary)] text-xs font-semibold hover:opacity-95 transition cursor-pointer"
              >
                Im Browser anmelden
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
