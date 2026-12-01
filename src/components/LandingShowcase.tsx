import React, { useState } from 'react';
import {
  CalendarDays,
  ClipboardList,
  LayoutDashboard,
  Moon,
  Smartphone,
  Star,
} from 'lucide-react';
import dashboardDesktopImg from '../assets/screenshots/dashboard-desktop.png';
import stundenplanDesktopImg from '../assets/screenshots/stundenplan-desktop.png';
import notenDesktopImg from '../assets/screenshots/noten-desktop.png';
import aufgabenDesktopImg from '../assets/screenshots/aufgaben-desktop.png';
import mensaDarkDesktopImg from '../assets/screenshots/mensa-dark-desktop.png';
import notenMobilImg from '../assets/screenshots/noten-mobil.png';

type PreviewKey =
  | 'dashboard'
  | 'timetable'
  | 'grades'
  | 'homework'
  | 'mensa'
  | 'mobile';

interface PreviewScreenSpec {
  id: PreviewKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  subtitle: string;
  image: string;
  alt: string;
  isPortrait?: boolean;
  highlights: { label: string; detail: string }[];
}

const PREVIEW_SCREENS: PreviewScreenSpec[] = [
  {
    id: 'dashboard',
    label: 'Übersicht',
    icon: LayoutDashboard,
    title: 'Desktop-Übersicht: Der gesamte Schultag auf einen Blick',
    subtitle: 'Echte Ansicht des Startbildschirms nach der Anmeldung (dashboard-desktop)',
    image: dashboardDesktopImg,
    alt: 'Screenshot der MyUntis Desktop-Übersicht mit Stundenplan, offenen Aufgaben, Noten-Realwert, Prüfungen und Mensa',
    highlights: [
      {
        label: 'Vier Kennzahlen oben',
        detail: 'Heutige Stundenzahl, offene bzw. überfällige Aufgaben, aktueller Noten-Realwert und das nächste Prüfungsdatum.',
      },
      {
        label: 'Heutiger Stundenplan & Prüfungen',
        detail: 'Alle heutigen Stunden mit Fachkürzel, Lehrperson und Raumnummer sowie anstehende Schularbeiten darunter.',
      },
      {
        label: 'Aufgaben & Mensa rechts',
        detail: 'Fällige Hausaufgaben mit Abgabedatum und das tagesaktuelle Standard- sowie vegetarische Mensamenü.',
      },
    ],
  },
  {
    id: 'timetable',
    label: 'Stundenplan',
    icon: CalendarDays,
    title: 'Wochen-, Tages- und Monatsstundenplan mit Statusmarkierung',
    subtitle: 'Echte Wochenansicht mit Fächerfarben und Änderungen (stundenplan-desktop)',
    image: stundenplanDesktopImg,
    alt: 'Screenshot des MyUntis Wochenstundenplans mit farblich kodierten Fächern, Uhrzeiten und Raumnummern',
    highlights: [
      {
        label: 'Tag · Woche · Monat',
        detail: 'Direkte Umschaltung zwischen kompakter Tagesliste, Wochenraster (KW-Navigation) und Monatsübersicht.',
      },
      {
        label: 'Erkennbare Änderungen',
        detail: 'Entfallene Stunden werden durchgestrichen markiert, Raumwechsel und Vertretungen direkt in der Stunde hervorgehoben.',
      },
      {
        label: 'Eigene Fächerfarben',
        detail: 'Jedes Fach behält konsistente Farben über Stundenplan, Übersicht, Aufgaben und Noten hinweg.',
      },
    ],
  },
  {
    id: 'grades',
    label: 'Noten & Rechner',
    icon: Star,
    title: 'Master-Detail Notenregister, Simulator und Ziel-Rechner',
    subtitle: 'Echte Desktop-Notenansicht mit Fächerliste links und Auswertung rechts (noten-desktop)',
    image: notenDesktopImg,
    alt: 'Screenshot des MyUntis Notenregisters mit Realwert-Durchschnitt, Fächerliste links sowie Detailnoten, Testnoten-Simulator und Ziel-Rechner rechts',
    highlights: [
      {
        label: 'Realwert Ø & Zeugnis Ø',
        detail: 'Halbjahre (z. B. 2026/27 & 2025/26) getrennt wählbar mit exakt berechnetem Durchschnitt.',
      },
      {
        label: 'Einzelnoten nach Datum',
        detail: 'Rechts stehen alle Bewertungen des gewählten Fachs inklusive Bewertungstyp (Projekt, Schularbeit, Mündlich).',
      },
      {
        label: 'Testnoten Simulator & Ziel-Rechner',
        detail: 'Fiktive Noten (z. B. 8+, 7/8 oder +9) testen und sofort ablesen, welche Note für das gewünschte Ziel nötig ist.',
      },
    ],
  },
  {
    id: 'homework',
    label: 'Aufgaben',
    icon: ClipboardList,
    title: 'Aufgabenliste mit Suche, Zeitfiltern und Abhakstatus',
    subtitle: 'Echte Tabellenansicht am Desktop mit Frist-Status (aufgaben-desktop)',
    image: aufgabenDesktopImg,
    alt: 'Screenshot der MyUntis Aufgabenansicht mit Filterleiste, Suchfeld, Fächern, Lehrpersonen und Frist-Anzeigen',
    highlights: [
      {
        label: 'Zeitfilter & Suche',
        detail: 'Schnelles Filtern nach Heute, Morgen, Woche, Alle oder „Nur offene“ sowie Volltextsuche nach Fach oder Text.',
      },
      {
        label: 'Klare Frist-Hinweise',
        detail: 'Farbliche Kennzeichnung für „Heute fällig“, „Morgen“, „Überfällig“ oder bereits erledigte Aufgaben.',
      },
      {
        label: 'Direkt abhaken',
        detail: 'Hausaufgaben lassen sich mit einem Klick als erledigt markieren und werden lokal im Browser gespeichert.',
      },
    ],
  },
  {
    id: 'mensa',
    label: 'Mensa & Dark Mode',
    icon: Moon,
    title: 'Mensaplan mit Allergenen im nativen dunklen Design',
    subtitle: 'Echte Ansicht der Mensa-Wochenplanung im Dark Mode (mensa-dark-desktop)',
    image: mensaDarkDesktopImg,
    alt: 'Screenshot der MyUntis Mensaansicht im dunklen Design mit Wochenkarte und aufklappbarer Allergen-Legende',
    highlights: [
      {
        label: 'Standard & Vegetarisch',
        detail: 'Wöchentlicher Speiseplan von Montag bis Freitag mit Hervorhebung des heutigen Tages.',
      },
      {
        label: 'Allergen-Legende inklusive',
        detail: 'Buchstabencodes unter jedem Gericht lassen sich über die aufklappbare Legende direkt nachschlagen.',
      },
      {
        label: 'Durchgehendes Dunkel-Design',
        detail: 'Alle Ansichten passen Kontrast, Karten und Seitenleiste nahtlos auf helles oder dunkles Design an.',
      },
    ],
  },
  {
    id: 'mobile',
    label: 'Mobil-Ansicht',
    icon: Smartphone,
    title: 'Optimierte Smartphone-Ansicht für unterwegs',
    subtitle: 'Echte mobile Ansicht des Notenregisters mit unterer Navigationsleiste (noten-mobil)',
    image: notenMobilImg,
    alt: 'Screenshot der mobilen MyUntis Notenansicht mit kompakten Kennzahlen, Fächer-Akkordeon und unterer Navigationsleiste',
    isPortrait: true,
    highlights: [
      {
        label: 'Untere App-Navigation',
        detail: 'Auf schmalen Bildschirmen wechselt die Seitenleiste automatisch in eine kompakte 5-Tab-Leiste unten.',
      },
      {
        label: 'Fächerliste ohne Überlappung',
        detail: 'Kompakte Kennzahlen-Karten und aufklappbare Fächerzeilen bleiben auch bei langen Fachnamen sauber lesbar.',
      },
      {
        label: 'Vollständiger Funktionsumfang',
        detail: 'Alle Bereiche – inklusive Fehlstundenquote, Prüfungen und Einstellungen – funktionieren identisch am Handy.',
      },
    ],
  },
];

export function LandingShowcase() {
  const [selected, setSelected] = useState<PreviewKey>('dashboard');
  const current = PREVIEW_SCREENS.find((s) => s.id === selected) ?? PREVIEW_SCREENS[0];

  return (
    <div className="space-y-6">
      {/* Screen Switcher Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[var(--outline-variant)] pb-3">
        {PREVIEW_SCREENS.map((item) => {
          const Icon = item.icon;
          const active = item.id === selected;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelected(item.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold whitespace-nowrap transition cursor-pointer ${
                active
                  ? 'bg-[var(--primary)] text-[var(--on-primary)]'
                  : 'text-[var(--on-surface-variant)] hover:text-[var(--on-surface)] hover:bg-[var(--surface-variant)]/60'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Real Screenshot + Explanation Split */}
      <div className="rounded-2xl border border-[var(--outline-variant)] bg-[var(--surface)] p-5 sm:p-7 grid grid-cols-1 lg:grid-cols-12 gap-7 items-center">
        <div className="lg:col-span-8">
          {current.isPortrait ? (
            <div className="rounded-xl bg-[var(--bg)] border border-[var(--outline-variant)] py-6 px-4 flex justify-center">
              <img
                src={current.image}
                alt={current.alt}
                className="w-full max-w-[280px] rounded-xl border border-[var(--outline-variant)] shadow-md object-contain"
              />
            </div>
          ) : (
            <div className="rounded-xl border border-[var(--outline-variant)] overflow-hidden bg-[var(--bg)] shadow-sm">
              <img
                src={current.image}
                alt={current.alt}
                className="w-full h-auto block"
              />
            </div>
          )}
        </div>

        <div className="lg:col-span-4 space-y-5">
          <div className="space-y-1.5">
            <h3 className="text-lg font-extrabold tracking-tight text-[var(--on-surface)]">
              {current.title}
            </h3>
            <p className="text-xs text-[var(--on-surface-variant)]">{current.subtitle}</p>
          </div>

          <div className="space-y-4 pt-1 border-t border-[var(--outline-variant)]">
            {current.highlights.map((h, i) => (
              <div key={h.label} className="space-y-1">
                <div className="text-xs font-bold text-[var(--on-surface)]">
                  0{i + 1} · {h.label}
                </div>
                <p className="text-xs sm:text-sm text-[var(--on-surface-variant)] leading-relaxed">
                  {h.detail}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
