import {
  Absence,
  BoardPost,
  BoardStats,
  ClassRegEntry,
  Exam,
  Homework,
  Lesson,
  LessonDetail,
  MensaData,
  SavedAccount,
  SchoolYearOption,
  SubjectWithGrades,
  UserSession,
} from '../types/untis';
import { addDays, mondayOf, todayIso } from '../utils/dates';
import boardApiDiagram from '../assets/board-api-diagram.svg';
import boardVlanDiagram from '../assets/board-vlan-diagram.svg';

export const DEMO_ACCOUNT: SavedAccount = {
  id: 'demo|max.mustermann',
  displayName: 'Max Mustermann',
  className: '4A-IN',
  schoolName: 'BBZ Ch. J. Tschuggmall Brixen',
  username: 'max.mustermann',
  school: 'lbs-brixen',
  server: 'demo',
  isDemo: true,
};

export const DEMO_SESSION: UserSession = {
  accountId: DEMO_ACCOUNT.id,
  sessionId: 'demo-session',
  personId: 1001,
  personType: 5,
  klasseId: 42,
  fullName: 'Max Mustermann',
  className: '4A-IN',
  schoolName: 'BBZ Ch. J. Tschuggmall Brixen',
  school: 'lbs-brixen',
  server: 'demo',
  username: 'max.mustermann',
  isDemo: true,
};

interface TemplateSlot {
  dayOffset: number; // 0=Mon..5=Sat
  start: string;
  end: string;
  short: string;
  long: string;
  teachers: string[];
  rooms: string[];
  type?: 'REGULAR' | 'EXAM';
  code?: 'NONE' | 'CANCELLED' | 'IRREGULAR' | 'ADDITIONAL';
}

const WEEKLY_SLOTS: TemplateSlot[] = [
  // Montag
  { dayOffset: 0, start: '07:50', end: '08:40', short: 'MAT', long: 'Mathematik', teachers: ['Mair'], rooms: ['B204'] },
  { dayOffset: 0, start: '08:40', end: '09:30', short: 'MAT', long: 'Mathematik', teachers: ['Mair'], rooms: ['B204'] },
  { dayOffset: 0, start: '09:45', end: '10:35', short: 'INF', long: 'Informatik', teachers: ['Hofer'], rooms: ['EDV-3'] },
  { dayOffset: 0, start: '10:35', end: '11:25', short: 'INF', long: 'Informatik', teachers: ['Hofer'], rooms: ['EDV-3'] },
  { dayOffset: 0, start: '11:35', end: '12:25', short: 'DEU', long: 'Deutsch', teachers: ['Gruber'], rooms: ['A112'] },
  { dayOffset: 0, start: '12:25', end: '13:15', short: 'ENG', long: 'Englisch', teachers: ['Smith'], rooms: ['A112'], code: 'IRREGULAR' },

  // Dienstag
  { dayOffset: 1, start: '07:50', end: '08:40', short: 'ITA', long: 'Italienisch', teachers: ['Rossi'], rooms: ['A205'] },
  { dayOffset: 1, start: '08:40', end: '09:30', short: 'PHY', long: 'Physik', teachers: ['Bauer'], rooms: ['PHY-1'] },
  { dayOffset: 1, start: '09:45', end: '10:35', short: 'SYS', long: 'Systemtechnik', teachers: ['Klotz'], rooms: ['LAB-2'], type: 'EXAM' },
  { dayOffset: 1, start: '10:35', end: '11:25', short: 'SYS', long: 'Systemtechnik', teachers: ['Klotz'], rooms: ['LAB-2'], type: 'EXAM' },
  { dayOffset: 1, start: '11:35', end: '12:25', short: 'GES', long: 'Geschichte', teachers: ['Gruber'], rooms: ['A112'] },
  { dayOffset: 1, start: '14:00', end: '15:40', short: 'SPO', long: 'Bewegung & Sport', teachers: ['Plattner'], rooms: ['TH-1'] },

  // Mittwoch
  { dayOffset: 2, start: '07:50', end: '08:40', short: 'ENG', long: 'Englisch', teachers: ['Smith'], rooms: ['A112'] },
  { dayOffset: 2, start: '08:40', end: '09:30', short: 'DEU', long: 'Deutsch', teachers: ['Gruber'], rooms: ['A112'], code: 'CANCELLED' },
  { dayOffset: 2, start: '09:45', end: '10:35', short: 'DB', long: 'Datenbanken', teachers: ['Hofer'], rooms: ['EDV-1'] },
  { dayOffset: 2, start: '10:35', end: '11:25', short: 'DB', long: 'Datenbanken', teachers: ['Hofer'], rooms: ['EDV-1'] },
  { dayOffset: 2, start: '11:35', end: '12:25', short: 'REL', long: 'Religion', teachers: ['Egger'], rooms: ['A104'] },

  // Donnerstag
  { dayOffset: 3, start: '07:50', end: '08:40', short: 'MAT', long: 'Mathematik', teachers: ['Mair'], rooms: ['B204'] },
  { dayOffset: 3, start: '08:40', end: '09:30', short: 'ITA', long: 'Italienisch', teachers: ['Rossi'], rooms: ['A205'] },
  { dayOffset: 3, start: '09:45', end: '10:35', short: 'BWL', long: 'Betriebswirtschaft', teachers: ['Pichler'], rooms: ['B108'] },
  { dayOffset: 3, start: '10:35', end: '11:25', short: 'INF', long: 'Informatik', teachers: ['Hofer'], rooms: ['EDV-3'], code: 'ADDITIONAL' },
  { dayOffset: 3, start: '11:35', end: '12:25', short: 'PHY', long: 'Physik', teachers: ['Bauer'], rooms: ['PHY-1'] },

  // Freitag
  { dayOffset: 4, start: '07:50', end: '08:40', short: 'DEU', long: 'Deutsch', teachers: ['Gruber'], rooms: ['A112'] },
  { dayOffset: 4, start: '08:40', end: '09:30', short: 'ENG', long: 'Englisch', teachers: ['Smith'], rooms: ['A112'] },
  { dayOffset: 4, start: '09:45', end: '10:35', short: 'SYS', long: 'Systemtechnik', teachers: ['Klotz'], rooms: ['LAB-2'] },
  { dayOffset: 4, start: '10:35', end: '11:25', short: 'SYS', long: 'Systemtechnik', teachers: ['Klotz'], rooms: ['LAB-2'] },
  { dayOffset: 4, start: '11:35', end: '12:25', short: 'ITA', long: 'Italienisch', teachers: ['Rossi'], rooms: ['A205'] },
];

export function generateDemoLessons(startIso: string, endIso: string): Lesson[] {
  const result: Lesson[] = [];
  let cursor = mondayOf(startIso);
  let idSeq = 5000;

  while (cursor <= endIso) {
    for (const slot of WEEKLY_SLOTS) {
      const date = addDays(cursor, slot.dayOffset);
      if (date >= startIso && date <= endIso) {
        result.push({
          id: idSeq++,
          date,
          startTime: slot.start,
          endTime: slot.end,
          subject: {
            id: idSeq,
            shortName: slot.short,
            longName: slot.long,
          },
          teachers: slot.teachers,
          rooms: slot.rooms,
          lessonType: slot.type || 'REGULAR',
          code: slot.code || 'NONE',
        });
      }
    }
    cursor = addDays(cursor, 7);
  }
  return result;
}

export function getDemoLessonDetail(lesson: Lesson): LessonDetail {
  return {
    subjectLongName: lesson.subject.longName,
    subjectShortName: lesson.subject.shortName,
    teachers: lesson.teachers,
    rooms: lesson.rooms,
    lessonText:
      lesson.code === 'IRREGULAR'
        ? 'Vertretungsstunde: Übungen zu Grammar & Reading Comprehension'
        : lesson.code === 'CANCELLED'
          ? 'Unterricht entfällt wegen Konferenz.'
          : `${lesson.subject.longName} – Regulärer Unterricht`,
    substText:
      lesson.code === 'IRREGULAR'
        ? 'Raumwechsel & Vertretung durch Prof. Smith'
        : lesson.code === 'ADDITIONAL'
          ? 'Zusatzstunde Projektvorbereitung'
          : undefined,
    teachingContent:
      lesson.subject.shortName === 'INF'
        ? 'REST APIs, asynchrone Datenströme und Architektur-Muster'
        : lesson.subject.shortName === 'MAT'
          ? 'Differentialrechnung: Extremwertaufgaben & Kurvendiskussion'
          : undefined,
    examName: lesson.lessonType === 'EXAM' ? 'Schularbeit Netzwerktechnik & Linux' : undefined,
    examDescription:
      lesson.lessonType === 'EXAM'
        ? 'Subnetting, VLAN-Konfiguration, Routing-Tabellen und Firewall-Regeln'
        : undefined,
    homeworkText:
      lesson.subject.shortName === 'MAT'
        ? 'Übungsblatt S. 142 Nr. 3a–d bis morgen'
        : undefined,
  };
}

export function getDemoHomework(): Homework[] {
  const t = todayIso();
  return [
    {
      id: 101,
      subjectName: 'Mathematik',
      subjectShortName: 'MAT',
      text: 'Kurvendiskussion: Aufgaben 4, 5 und 7 auf Seite 142 im Heft vollständig durchrechnen.',
      dueDate: t,
      assignedDate: addDays(t, -2),
      teacherName: 'Prof. Mair',
      isCompleted: false,
    },
    {
      id: 102,
      subjectName: 'Informatik',
      subjectShortName: 'INF',
      text: 'REST-Client in TypeScript fertigstellen und Unit-Tests auf GitHub pushen.',
      dueDate: addDays(t, 1),
      assignedDate: addDays(t, -3),
      teacherName: 'Prof. Hofer',
      isCompleted: false,
    },
    {
      id: 103,
      subjectName: 'Deutsch',
      subjectShortName: 'DEU',
      text: 'Erörterung zum Thema „Künstliche Intelligenz im Schulalltag“ (ca. 450 Wörter).',
      dueDate: addDays(t, 2),
      assignedDate: addDays(t, -4),
      teacherName: 'Prof. Gruber',
      isCompleted: true,
    },
    {
      id: 104,
      subjectName: 'Englisch',
      subjectShortName: 'ENG',
      text: 'Read Chapter 6 of "The Circle" and prepare 5 discussion questions.',
      dueDate: addDays(t, 4),
      assignedDate: addDays(t, -1),
      teacherName: 'Prof. Smith',
      isCompleted: false,
    },
    {
      id: 105,
      subjectName: 'Physik',
      subjectShortName: 'PHY',
      text: 'Laborprotokoll Elektromagnetische Induktion formatieren und abgeben.',
      dueDate: addDays(t, -1),
      assignedDate: addDays(t, -5),
      teacherName: 'Prof. Bauer',
      isCompleted: false,
    },
  ];
}

export const DEMO_SCHOOL_YEARS: SchoolYearOption[] = [
  { id: 2026, name: '2026/27' },
  { id: 2025, name: '2025/26' },
];

export function getDemoGrades(yearId: number | null): SubjectWithGrades[] {
  const t = todayIso();
  if (yearId === 2025) {
    return [
      {
        lessonId: 901,
        subjectShort: 'MAT',
        subjectLong: 'Mathematik',
        teachers: 'Mair',
        finalMarkName: '8',
        entries: [
          { id: 9101, markName: '8', markValue: 8.0, description: 'Abschlussprüfung Geometrie', examType: 'Schularbeit', date: '2026-05-18' },
          { id: 9102, markName: '8+', markValue: 8.25, description: 'Trigonometrie Test', examType: 'Test', date: '2026-03-11' },
        ],
      },
      {
        lessonId: 902,
        subjectShort: 'INF',
        subjectLong: 'Informatik',
        teachers: 'Hofer',
        finalMarkName: '9',
        entries: [
          { id: 9201, markName: '9', markValue: 9.0, description: 'Datenbank-Projekt', examType: 'Projekt', date: '2026-05-22' },
          { id: 9202, markName: '9-', markValue: 8.75, description: 'Objektorientierung', examType: 'Schularbeit', date: '2026-02-19' },
        ],
      },
    ];
  }

  return [
    {
      lessonId: 1,
      subjectShort: 'INF',
      subjectLong: 'Informatik',
      teachers: 'Hofer',
      finalMarkName: '9',
      entries: [
        { id: 1001, markName: '9+', markValue: 9.25, description: 'Web-API Projektpräsentation', examType: 'Projekt', date: addDays(t, -5) },
        { id: 1002, markName: '9', markValue: 9.0, description: 'Algorithmen & Datenstrukturen', examType: 'Schularbeit', date: addDays(t, -24) },
        { id: 1003, markName: '8/9', markValue: 8.5, description: 'Mündliche Mitarbeit', examType: 'Mündlich', date: addDays(t, -42) },
      ],
    },
    {
      lessonId: 2,
      subjectShort: 'MAT',
      subjectLong: 'Mathematik',
      teachers: 'Mair',
      finalMarkName: '8',
      entries: [
        { id: 2001, markName: '8', markValue: 8.0, description: 'Differentialrechnung', examType: 'Schularbeit', date: addDays(t, -8) },
        { id: 2002, markName: '7+', markValue: 7.25, description: 'Grenzwerte Kurztest', examType: 'Test', date: addDays(t, -29) },
        { id: 2003, markName: '8+', markValue: 8.25, description: 'Tafelprüfung', examType: 'Mündlich', date: addDays(t, -48) },
      ],
    },
    {
      lessonId: 3,
      subjectShort: 'DEU',
      subjectLong: 'Deutsch',
      teachers: 'Gruber',
      finalMarkName: '',
      entries: [
        { id: 3001, markName: '8-', markValue: 7.75, description: 'Textanalyse Moderne', examType: 'Schularbeit', date: addDays(t, -12) },
        { id: 3002, markName: '8', markValue: 8.0, description: 'Referat Literaturgeschichte', examType: 'Mündlich', date: addDays(t, -35) },
      ],
    },
    {
      lessonId: 4,
      subjectShort: 'ENG',
      subjectLong: 'Englisch',
      teachers: 'Smith',
      finalMarkName: '',
      entries: [
        { id: 4001, markName: '9', markValue: 9.0, description: 'Essay & Listening Comprehension', examType: 'Schularbeit', date: addDays(t, -10) },
        { id: 4002, markName: '8/9', markValue: 8.5, description: 'Book Presentation', examType: 'Mündlich', date: addDays(t, -31) },
      ],
    },
    {
      lessonId: 5,
      subjectShort: 'SYS',
      subjectLong: 'Systemtechnik',
      teachers: 'Klotz',
      finalMarkName: '',
      entries: [
        { id: 5001, markName: '7', markValue: 7.0, description: 'TCP/IP & Routing', examType: 'Test', date: addDays(t, -14) },
        { id: 5002, markName: '8-', markValue: 7.75, description: 'Linux Shell Scripting', examType: 'Labor', date: addDays(t, -38) },
      ],
    },
    {
      lessonId: 6,
      subjectShort: 'ITA',
      subjectLong: 'Italienisch',
      teachers: 'Rossi',
      finalMarkName: '',
      entries: [
        { id: 6001, markName: '6+', markValue: 6.25, description: 'Verifica scritta', examType: 'Schularbeit', date: addDays(t, -16) },
        { id: 6002, markName: '7-', markValue: 6.75, description: 'Interrogazione orale', examType: 'Mündlich', date: addDays(t, -40) },
      ],
    },
  ];
}

export function getDemoAbsences(): Absence[] {
  const t = todayIso();
  return [
    {
      id: 701,
      date: addDays(t, -4),
      startTime: '07:50',
      endTime: '09:30',
      subjectName: 'Mathematik',
      reason: 'Arzttermin',
      detail: 'Ärztliche Bestätigung im Sekretariat abgegeben.',
      isExcused: true,
    },
    {
      id: 702,
      date: addDays(t, -11),
      startTime: '07:50',
      endTime: '08:40',
      subjectName: 'Deutsch',
      reason: 'Zugverspätung',
      detail: 'Bitte Entschuldigung nachreichen.',
      isExcused: false,
    },
    {
      id: 703,
      date: addDays(t, -19),
      startTime: '11:35',
      endTime: '13:15',
      subjectName: 'Systemtechnik',
      reason: 'Krankheit',
      detail: 'Durch Erziehungsberechtigte entschuldigt.',
      isExcused: true,
    },
  ];
}

export function getDemoExams(): Exam[] {
  const t = todayIso();
  return [
    {
      id: 801,
      name: 'Italienisch Schularbeit',
      date: addDays(t, -16),
      startTime: '08:40',
      endTime: '10:35',
      subject: 'ITA',
      teachers: ['Rossi'],
      rooms: ['A205'],
      description: 'Comprensione del testo e produzione scritta',
      grade: '6+',
      isPast: true,
    },
    {
      id: 802,
      name: 'Mathematik Schularbeit',
      date: addDays(t, -8),
      startTime: '07:50',
      endTime: '09:30',
      subject: 'MAT',
      teachers: ['Mair'],
      rooms: ['B204'],
      description: 'Differentialrechnung und Optimierungsaufgaben',
      grade: '8',
      isPast: true,
    },
    {
      id: 803,
      name: 'Systemtechnik Schularbeit',
      date: addDays(t, 1),
      startTime: '09:45',
      endTime: '11:25',
      subject: 'SYS',
      teachers: ['Klotz'],
      rooms: ['LAB-2'],
      description: 'Subnetting, VLANs, Routing & Firewall-Regeln',
      grade: '',
      isPast: false,
    },
    {
      id: 804,
      name: 'Datenbanken Test',
      date: addDays(t, 6),
      startTime: '09:45',
      endTime: '10:35',
      subject: 'DB',
      teachers: ['Hofer'],
      rooms: ['EDV-1'],
      description: 'Normalisierung (1NF–3NF), ER-Modelle und SQL Joins',
      grade: '',
      isPast: false,
    },
    {
      id: 805,
      name: 'Englisch Essay & Listening',
      date: addDays(t, 14),
      startTime: '07:50',
      endTime: '09:30',
      subject: 'ENG',
      teachers: ['Smith'],
      rooms: ['A112'],
      description: 'Argumentative Essay + Academic Listening',
      grade: '',
      isPast: false,
    },
  ];
}

export function getDemoClassReg(): ClassRegEntry[] {
  const t = todayIso();
  return [
    {
      id: 951,
      date: addDays(t, -1),
      time: '10:40',
      subjectName: 'Informatik',
      teacherName: 'Hofer',
      text: 'Sehr gute Mitarbeit beim API-Workshop.',
      category: 'Lob',
      reason: 'Positive Mitarbeit',
      isPersonal: true,
    },
    {
      id: 952,
      date: addDays(t, -3),
      time: '08:45',
      subjectName: 'Mathematik',
      teacherName: 'Mair',
      text: 'Hausaufgabe nicht vollständig abgegeben.',
      category: 'Hausaufgabe',
      reason: 'Vergessen',
      isPersonal: true,
    },
    {
      id: 953,
      date: addDays(t, -6),
      time: '11:40',
      subjectName: 'Deutsch',
      teacherName: 'Gruber',
      text: 'Lektüreliste für das zweite Halbjahr ausgeteilt.',
      category: 'Klasseninfo',
      reason: '',
      isPersonal: false,
    },
  ];
}

export function getDemoMensa(): MensaData {
  const stdWeek1 = [
    { name: 'Montag', dish: 'Spaghetti Bolognese; Gemischter Salat; Apfel', allergens: ['A', 'L'] },
    { name: 'Dienstag', dish: 'Hähnchenschnitzel mit Kartoffelpüree; Karottensalat; Joghurt', allergens: ['A', 'C', 'G'] },
    { name: 'Mittwoch', dish: 'Lachsfilet mit Reis und Brokkoli; Zitronendressing', allergens: ['D', 'G'] },
    { name: 'Donnerstag', dish: 'Südtiroler Schlutzkrapfen mit brauner Butter; Krautsalat', allergens: ['A', 'C', 'G'] },
    { name: 'Freitag', dish: 'Pizza Margherita / Prosciutto; Fruchtsalat', allergens: ['A', 'G'] },
  ];
  const stdWeek2 = [
    { name: 'Montag', dish: 'Penne all’Arrabbiata; Grüner Salat; Mandarine', allergens: ['A'] },
    { name: 'Dienstag', dish: 'Rindergulasch mit Polenta; Rote-Bete-Salat', allergens: ['L'] },
    { name: 'Mittwoch', dish: 'Knödeltris mit Krautsalat; Vanillepudding', allergens: ['A', 'C', 'G'] },
    { name: 'Donnerstag', dish: 'Putengeschnetzeltes mit Spätzle; Gurkensalat', allergens: ['A', 'C', 'G'] },
    { name: 'Freitag', dish: 'Kaiserschmarrn mit Apfelmus; Gemüsesuppe vorweg', allergens: ['A', 'C', 'G'] },
  ];
  const vegWeek1 = [
    { name: 'Montag', dish: 'Spaghetti al Pomodoro e Basilico; Gemischter Salat; Apfel', allergens: ['A'] },
    { name: 'Dienstag', dish: 'Gemüseschnitzel mit Kartoffelpüree; Karottensalat; Joghurt', allergens: ['A', 'G'] },
    { name: 'Mittwoch', dish: 'Kichererbsen-Curry mit Basmatireis und Brokkoli', allergens: ['L'] },
    { name: 'Donnerstag', dish: 'Spinat-Ricotta-Schlutzkrapfen; Krautsalat', allergens: ['A', 'C', 'G'] },
    { name: 'Freitag', dish: 'Pizza Margherita mit Rucola; Fruchtsalat', allergens: ['A', 'G'] },
  ];
  const vegWeek2 = [
    { name: 'Montag', dish: 'Vollkorn-Penne mit Grillgemüse und Pesto; Grüner Salat', allergens: ['A', 'H'] },
    { name: 'Dienstag', dish: 'Linsen-Ragout mit Polenta; Rote-Bete-Salat', allergens: ['L'] },
    { name: 'Mittwoch', dish: 'Kräuterknödel mit Käsesauce; Krautsalat; Obst', allergens: ['A', 'C', 'G'] },
    { name: 'Donnerstag', dish: 'Gemüsepfanne mit Spätzle; Gurkensalat', allergens: ['A', 'C', 'G'] },
    { name: 'Freitag', dish: 'Kaiserschmarrn mit Apfelmus; Gemüsesuppe vorweg', allergens: ['A', 'C', 'G'] },
  ];

  return {
    fromCache: false,
    legend: {
      A: 'Glutenhaltiges Getreide',
      C: 'Eier',
      D: 'Fisch',
      G: 'Milch / Laktose',
      L: 'Sellerie',
      O: 'Schwefeldioxid / Sulfite',
    },
    plans: [
      {
        key: 'Winter_Standard',
        title: 'Mensa St. Michael - Winter (Standard)',
        weeks: [1, 2, 3, 4, 5, 6].map((n) => ({
          name: `Woche_${n}`,
          days: n % 2 === 1 ? stdWeek1 : stdWeek2,
        })),
      },
      {
        key: 'Winter_Vegetarisch',
        title: 'Mensa St. Michael - Winter (Vegetarisch)',
        weeks: [1, 2, 3, 4, 5, 6].map((n) => ({
          name: `Woche_${n}`,
          days: n % 2 === 1 ? vegWeek1 : vegWeek2,
        })),
      },
    ],
  };
}

export function getDemoBoardPosts(): { posts: BoardPost[]; stats: BoardStats } {
  const t = todayIso();
  return {
    stats: {
      usedBytes: 4_457_000,
      quotaBytes: 25_000_000,
      activeMembers: 21,
    },
    posts: [
      {
        id: 'post-1',
        type: 'HOMEWORK',
        subject: 'INF',
        title: 'API-Endpunkte für Gruppenprojekt dokumentieren',
        body: 'Vergesst nicht die OpenAPI-Beispiele im Shared-Ordner hochzuladen, damit Frontend und Backend am Freitag zusammenpassen.',
        dueDate: addDays(t, 1),
        openEdit: true,
        canEdit: true,
        createdAt: new Date(Date.now() - 86400_000 * 2).toISOString(),
        updatedAt: new Date(Date.now() - 86400_000).toISOString(),
        author: { nickname: 'Max', mine: true },
        attachments: [
          {
            id: 'att-1-img',
            name: 'API_Architektur_Skizze.svg',
            mime: 'image/svg+xml',
            size: 425_000,
            previewUrl: boardApiDiagram,
          },
          { id: 'att-1', name: 'API_Checkliste.pdf', mime: 'application/pdf', size: 248_500 },
        ],
      },
      {
        id: 'post-2',
        type: 'EXAM',
        subject: 'SYS',
        title: 'Zusammenfassung Systemtechnik Schularbeit',
        body: 'Hier ist die komplette Mitschrift zu VLAN Tagging, OSPF und iptables inkl. Beispielaufgaben aus dem Labor.',
        dueDate: addDays(t, 1),
        openEdit: false,
        canEdit: false,
        createdAt: new Date(Date.now() - 86400_000 * 3).toISOString(),
        updatedAt: new Date(Date.now() - 86400_000 * 2).toISOString(),
        author: { nickname: 'Lena', mine: false },
        attachments: [
          {
            id: 'att-2-img',
            name: 'Tafelbild_VLAN_Subnetz.svg',
            mime: 'image/svg+xml',
            size: 612_000,
            previewUrl: boardVlanDiagram,
          },
          { id: 'att-2', name: 'SYS_Zusammenfassung_4A.pdf', mime: 'application/pdf', size: 1_450_000 },
        ],
        deleteVotes: { count: 0, needed: 5, mine: false },
      },
      {
        id: 'post-3',
        type: 'INFO',
        subject: 'ALLGEMEIN',
        title: 'Raumwechsel Englisch am Montag',
        body: 'Am Montag findet Englisch in Raum A112 statt B104 statt (Beamer-Wartung).',
        openEdit: false,
        canEdit: false,
        createdAt: new Date(Date.now() - 86400_000).toISOString(),
        updatedAt: new Date(Date.now() - 86400_000).toISOString(),
        author: { nickname: 'Tobias', mine: false },
        attachments: [],
        deleteVotes: { count: 0, needed: 5, mine: false },
      },
    ],
  };
}
