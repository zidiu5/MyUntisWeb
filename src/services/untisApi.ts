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
  MensaDay,
  MensaPlan,
  MensaWeek,
  NotificationSettings,
  SavedAccount,
  SchoolResult,
  SchoolYearOption,
  SubjectWithGrades,
  UserSession,
} from '../types/untis';
import {
  addDays,
  isoToUntisInt,
  todayIso,
  untisIntToIsoDate,
  untisIntToTime,
} from '../utils/dates';
import {
  DEMO_ACCOUNT,
  DEMO_SESSION,
  generateDemoLessons,
  getDemoAbsences,
  getDemoBoardPosts,
  getDemoClassReg,
  getDemoExams,
  getDemoGrades,
  getDemoHomework,
  getDemoLessonDetail,
  getDemoMensa,
  DEMO_SCHOOL_YEARS,
} from './demoData';

const STORAGE_KEYS = {
  ACCOUNTS: 'myuntis_accounts_v1',
  ACTIVE_ACCOUNT_ID: 'myuntis_active_account_v1',
  DARK_MODE: 'myuntis_dark_mode_v1',
  SUBJECT_COLORS: 'myuntis_subject_colors_v1',
  KNOWN_SUBJECTS: 'myuntis_known_subjects_v1',
  COMPLETED_HOMEWORK: 'myuntis_completed_hw_v1',
  BOARD_DONE_IDS: 'myuntis_board_done_v1',
  NOTIF_SETTINGS: 'myuntis_notif_settings_v1',
  MENSA_VEG: 'myuntis_mensa_veg_v1',
};

export const DEFAULT_NOTIF_SETTINGS: NotificationSettings = {
  enabled: {
    TIMETABLE_CHANGES: true,
    NEW_GRADES: true,
    NEW_HOMEWORK: true,
    HOMEWORK_REMINDER: false,
    BOARD_POSTS: true,
  },
  reminderMinutes: 18 * 60,
};

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function saveJson(key: string, val: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // ignore storage quota errors
  }
}

export const localPrefs = {
  getAccounts: (): SavedAccount[] => loadJson(STORAGE_KEYS.ACCOUNTS, []),
  saveAccounts: (accounts: SavedAccount[]) => saveJson(STORAGE_KEYS.ACCOUNTS, accounts),
  getActiveAccountId: (): string | null => loadJson(STORAGE_KEYS.ACTIVE_ACCOUNT_ID, null),
  setActiveAccountId: (id: string | null) => saveJson(STORAGE_KEYS.ACTIVE_ACCOUNT_ID, id),
  getDarkMode: (): boolean => loadJson(STORAGE_KEYS.DARK_MODE, false),
  setDarkMode: (dark: boolean) => saveJson(STORAGE_KEYS.DARK_MODE, dark),
  getSubjectColors: (): Record<string, string> => loadJson(STORAGE_KEYS.SUBJECT_COLORS, {}),
  setSubjectColors: (map: Record<string, string>) => saveJson(STORAGE_KEYS.SUBJECT_COLORS, map),
  getKnownSubjects: (): string[] => loadJson(STORAGE_KEYS.KNOWN_SUBJECTS, []),
  setKnownSubjects: (subjects: string[]) => saveJson(STORAGE_KEYS.KNOWN_SUBJECTS, subjects),
  getCompletedHomeworkIds: (): number[] => loadJson(STORAGE_KEYS.COMPLETED_HOMEWORK, []),
  setCompletedHomeworkIds: (ids: number[]) => saveJson(STORAGE_KEYS.COMPLETED_HOMEWORK, ids),
  getBoardDoneIds: (accountId: string): string[] => {
    const all = loadJson<Record<string, string[]>>(STORAGE_KEYS.BOARD_DONE_IDS, {});
    return all[accountId] || [];
  },
  setBoardDoneIds: (accountId: string, ids: string[]) => {
    const all = loadJson<Record<string, string[]>>(STORAGE_KEYS.BOARD_DONE_IDS, {});
    all[accountId] = ids;
    saveJson(STORAGE_KEYS.BOARD_DONE_IDS, all);
  },
  getNotifSettings: (): NotificationSettings =>
    loadJson(STORAGE_KEYS.NOTIF_SETTINGS, DEFAULT_NOTIF_SETTINGS),
  setNotifSettings: (s: NotificationSettings) => saveJson(STORAGE_KEYS.NOTIF_SETTINGS, s),
  getMensaVeg: (): boolean => loadJson(STORAGE_KEYS.MENSA_VEG, false),
  setMensaVeg: (v: boolean) => saveJson(STORAGE_KEYS.MENSA_VEG, v),
};

// ── School Search ────────────────────────────────────────────
export async function searchSchools(term: string): Promise<SchoolResult[]> {
  if (term.trim().length < 2) return [];
  const res = await fetch('/api/untis/school-search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ search: term }),
  });
  if (!res.ok) throw new Error('Schulsuche fehlgeschlagen');
  const json = await res.json();
  const list = json?.result?.schools;
  if (!Array.isArray(list)) return [];
  return list.map((s: any) => ({
    schoolId: s.schoolId || 0,
    loginName: s.loginName || '',
    displayName: s.displayName || s.loginName || '',
    address: s.address || '',
    server: s.server || '',
  }));
}

// ── Real Untis API helpers ───────────────────────────────────
async function rpcCall(server: string, school: string, method: string, params: unknown, sessionId?: string) {
  const res = await fetch('/api/untis/rpc', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      server,
      school,
      sessionId,
      payload: {
        id: String(Date.now()),
        method,
        params,
        jsonrpc: '2.0',
      },
    }),
  });
  const json = await res.json();
  if (json?.error) {
    throw new Error(json.error.message || 'Untis API Fehler');
  }
  return json?.result;
}

async function untisRest(
  server: string,
  path: string,
  sessionId: string,
  bearerToken?: string,
  rawText = false,
): Promise<{ ok: boolean; status: number; data: any }> {
  const res = await fetch('/api/untis/rest', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ server, path, sessionId, bearerToken, rawText }),
  });
  const text = await res.text();
  if (rawText) {
    return { ok: res.ok, status: res.status, data: text };
  }
  try {
    return { ok: res.ok, status: res.status, data: JSON.parse(text) };
  } catch {
    return { ok: false, status: res.status, data: null };
  }
}

async function fetchBearerToken(server: string, sessionId: string): Promise<string | undefined> {
  const res = await untisRest(server, '/WebUntis/api/token/new', sessionId, undefined, true);
  if (res.ok && typeof res.data === 'string') {
    const cleaned = res.data.trim().replace(/^"|"$/g, '');
    if (cleaned.startsWith('ey')) return cleaned;
  }
  return undefined;
}

export async function loginUntis(params: {
  username: string;
  password: string;
  school: string;
  server: string;
  schoolDisplayName?: string;
}): Promise<UserSession> {
  const result = await rpcCall(params.server, params.school, 'authenticate', {
    user: params.username,
    password: params.password,
    client: 'MyUntis',
  });
  if (!result?.sessionId) {
    throw new Error('Keine Session erhalten. Zugangsdaten prüfen.');
  }

  const sessionId: string = result.sessionId;
  const personType: number = result.personType ?? 5;
  let personId: number = result.personId ?? 0;
  let className = '';
  const bearerToken = await fetchBearerToken(params.server, sessionId);

  // Resolve studentId (for parents) & className via timetable/filter
  const start = todayIso();
  const end = addDays(start, 7);
  const filterPath = `/WebUntis/api/rest/view/v1/timetable/filter?resourceType=STUDENT&timetableType=MY_TIMETABLE&start=${start}&end=${end}`;
  let filterRes = await untisRest(params.server, filterPath, sessionId);
  if (!filterRes.ok && bearerToken) {
    filterRes = await untisRest(params.server, filterPath, sessionId, bearerToken);
  }
  if (filterRes.ok && filterRes.data) {
    const d = filterRes.data;
    if (personType === 12) {
      personId = d.preSelected?.id || d.students?.[0]?.student?.id || personId;
      className = d.preSelected?.displayName || '';
    } else {
      const found = d.students?.find((s: any) => s.student?.id === personId);
      className = found?.student?.displayName || '';
    }
  }

  const accountId = `${params.server}|${params.username}`;
  const session: UserSession = {
    accountId,
    sessionId,
    bearerToken,
    personId,
    personType,
    klasseId: result.klasseId ?? 0,
    fullName: result.personName || params.username,
    className,
    schoolName: params.schoolDisplayName || params.school,
    school: params.school,
    server: params.server,
    username: params.username,
    isDemo: false,
  };

  return session;
}

export function createDemoSession(): UserSession {
  return { ...DEMO_SESSION };
}

export function getDemoAccountEntry(): SavedAccount {
  return { ...DEMO_ACCOUNT };
}

// ── Timetable ────────────────────────────────────────────────
export async function fetchLessons(
  session: UserSession,
  startIso: string,
  endIso: string,
): Promise<Lesson[]> {
  if (session.isDemo) {
    return generateDemoLessons(startIso, endIso);
  }

  const bearer = session.bearerToken || (await fetchBearerToken(session.server, session.sessionId));
  const path =
    `/WebUntis/api/rest/view/v1/timetable/entries?start=${startIso}&end=${endIso}` +
    `&format=1&resourceType=STUDENT&resources=${session.personId}&periodTypes=&timetableType=MY_TIMETABLE&layout=START_TIME`;

  const res = await untisRest(session.server, path, session.sessionId, bearer);
  if (!res.ok || !res.data?.days) {
    throw new Error(`Stundenplan konnte nicht geladen werden (HTTP ${res.status})`);
  }

  const lessons: Lesson[] = [];
  for (const day of res.data.days) {
    const date = day.date;
    for (const entry of day.gridEntries || []) {
      const startTime = String(entry.duration?.start || '').split('T')[1]?.slice(0, 5);
      const endTime = String(entry.duration?.end || '').split('T')[1]?.slice(0, 5);
      if (!startTime || !endTime || endTime <= startTime) continue;

      const teachers: string[] = Array.from(
        new Set(
          (entry.position1 || [])
            .map((p: any) => p?.current?.shortName?.trim())
            .filter((x: string | undefined): x is string => Boolean(x && x.toLowerCase() !== 'null')),
        ),
      );
      const typeUpper = String(entry.type || '').toUpperCase();
      const statusUpper = String(entry.status || '').toUpperCase();
      const isNormal = ['NORMAL_TEACHING_PERIOD', 'EXAM', 'ADDITIONAL_PERIOD'].includes(typeUpper);

      let shortName = 'EVT';
      let longName = 'Veranstaltung';
      let rooms: string[] = [];

      if (isNormal) {
        const subjEntity = (entry.position2 || []).find((p: any) => p?.current?.type === 'SUBJECT')?.current;
        shortName = subjEntity?.shortName?.trim() || '-';
        longName = subjEntity?.longName?.trim() || shortName;
        rooms = (entry.position3 || [])
          .map((p: any) => p?.current?.shortName?.trim())
          .filter((x: string | undefined): x is string => Boolean(x && x.toLowerCase() !== 'null'));
      } else {
        const evt = entry.position2?.[0]?.current?.shortName;
        if (evt && evt.length < 40) longName = evt;
      }

      lessons.push({
        id: entry.ids?.[0] || Math.floor(Math.random() * 1_000_000),
        date,
        startTime,
        endTime,
        subject: { id: entry.ids?.[0] || 0, shortName, longName },
        teachers,
        rooms,
        lessonType: typeUpper === 'EXAM' ? 'EXAM' : 'REGULAR',
        code:
          statusUpper === 'CANCELLED'
            ? 'CANCELLED'
            : typeUpper === 'ADDITIONAL_PERIOD'
              ? 'ADDITIONAL'
              : statusUpper === 'CHANGED'
                ? 'IRREGULAR'
                : 'NONE',
      });
    }
  }

  return lessons.sort((a, b) => (a.date === b.date ? a.startTime.localeCompare(b.startTime) : a.date.localeCompare(b.date)));
}

export async function fetchLessonDetail(
  session: UserSession,
  lesson: Lesson,
): Promise<LessonDetail> {
  if (session.isDemo) {
    return getDemoLessonDetail(lesson);
  }
  const startDt = `${lesson.date}T${lesson.startTime}:00`;
  const endDt = `${lesson.date}T${lesson.endTime}:00`;
  const path =
    `/WebUntis/api/rest/view/v2/calendar-entry/detail?elementId=${session.personId}&elementType=5` +
    `&endDateTime=${encodeURIComponent(endDt)}&homeworkOption=DUE&startDateTime=${encodeURIComponent(startDt)}`;

  const bearer = session.bearerToken || (await fetchBearerToken(session.server, session.sessionId));
  let res = await untisRest(session.server, path, session.sessionId, bearer);
  if (!res.ok) {
    res = await untisRest(session.server, path, session.sessionId);
  }
  const entry =
    res.data?.calendarEntries?.find((e: any) => e.subject?.shortName === lesson.subject.shortName) ||
    res.data?.calendarEntries?.[0];
  if (!entry) throw new Error('Keine weiteren Details vorhanden.');

  return {
    subjectLongName: entry.subject?.longName,
    subjectShortName: entry.subject?.shortName,
    lessonText: entry.lessonText || entry.lessonInfo,
    substText: entry.substText,
    teachingContent: entry.teachingContent,
    examName: entry.exam?.name,
    examDescription: entry.exam?.description,
    homeworkText: entry.homeworks?.[0]?.text,
    teachers: (entry.teachers || []).map((t: any) => t.longName || t.shortName).filter(Boolean),
    rooms: (entry.rooms || []).map((r: any) => r.shortName || r.longName).filter(Boolean),
  };
}

// ── Homework ─────────────────────────────────────────────────
export async function fetchHomework(session: UserSession): Promise<Homework[]> {
  const completed = new Set(localPrefs.getCompletedHomeworkIds());
  if (session.isDemo) {
    return getDemoHomework().map((h) => ({ ...h, isCompleted: completed.has(h.id) || h.isCompleted }));
  }

  const start = isoToUntisInt(addDays(todayIso(), -14));
  const end = isoToUntisInt(addDays(todayIso(), 42));
  const path = `/WebUntis/api/homeworks/lessons?startDate=${start}&endDate=${end}`;
  const bearer = session.bearerToken || (await fetchBearerToken(session.server, session.sessionId));
  let res = await untisRest(session.server, path, session.sessionId);
  if (!res.ok && bearer) {
    res = await untisRest(session.server, path, session.sessionId, bearer);
  }
  const data = res.data?.data;
  if (!data?.homeworks) return [];

  const lessonMap = new Map<number, any>();
  for (const l of data.lessons || []) lessonMap.set(l.id, l);

  return data.homeworks
    .map((hw: any) => {
      const lesson = lessonMap.get(hw.lessonId);
      const rawSubj: string = lesson?.subject || '-';
      const pStart = rawSubj.lastIndexOf('(');
      const pEnd = rawSubj.lastIndexOf(')');
      const shortName = pStart > 0 && pEnd > pStart ? rawSubj.slice(0, pStart).trim() : rawSubj.trim();
      const longName = pStart > 0 && pEnd > pStart ? rawSubj.slice(pStart + 1, pEnd).trim() : rawSubj.trim();

      return {
        id: hw.id,
        subjectName: longName || shortName || '-',
        subjectShortName: shortName || '-',
        text: (hw.text || hw.remark || 'Keine Details').trim(),
        dueDate: untisIntToIsoDate(hw.dueDate),
        assignedDate: untisIntToIsoDate(hw.date),
        teacherName: '',
        isCompleted: completed.has(hw.id) || Boolean(hw.completed),
      } satisfies Homework;
    })
    .sort((a: Homework, b: Homework) => a.dueDate.localeCompare(b.dueDate));
}

// ── Grades & Absences ────────────────────────────────────────
export async function fetchGradesAndYears(
  session: UserSession,
  yearId: number | null,
): Promise<{ subjects: SubjectWithGrades[]; years: SchoolYearOption[] }> {
  if (session.isDemo) {
    return {
      subjects: getDemoGrades(yearId),
      years: DEMO_SCHOOL_YEARS,
    };
  }

  const bearer = session.bearerToken || (await fetchBearerToken(session.server, session.sessionId));
  let targetYearId = yearId;
  if (!targetYearId) {
    try {
      const sy = await rpcCall(session.server, session.school, 'getCurrentSchoolYear', {}, session.sessionId);
      targetYearId = sy?.id || 0;
    } catch {
      targetYearId = 0;
    }
  }

  const listPath = `/WebUntis/api/classreg/grade/grading/list?studentId=${session.personId}${
    targetYearId ? `&schoolyearId=${targetYearId}` : ''
  }`;
  let listRes = await untisRest(session.server, listPath, session.sessionId);
  if (!listRes.ok && bearer) {
    listRes = await untisRest(session.server, listPath, session.sessionId, bearer);
  }

  const lessons: any[] = listRes.data?.data?.lessons || [];
  const finalMarks: Record<string, any> = listRes.data?.data?.finalMarkByLessonId || {};

  const subjects: SubjectWithGrades[] = [];
  await Promise.all(
    lessons.map(async (lesson) => {
      const lPath = `/WebUntis/api/classreg/grade/grading/lesson?studentId=${session.personId}&lessonId=${lesson.id}`;
      let lRes = await untisRest(session.server, lPath, session.sessionId);
      if (!lRes.ok && bearer) {
        lRes = await untisRest(session.server, lPath, session.sessionId, bearer);
      }
      const grades = lRes.data?.data?.grades || [];
      const entries = grades
        .filter((g: any) => g.mark && g.mark.markDisplayValue > 0)
        .map((g: any) => ({
          id: g.id,
          markName: g.mark.name || String(g.mark.markDisplayValue),
          markValue: Number(g.mark.markDisplayValue),
          description: (g.text || '').trim(),
          examType: g.examType?.name || '',
          date: untisIntToIsoDate(g.date),
        }))
        .sort((a: any, b: any) => b.date.localeCompare(a.date));

      if (entries.length > 0) {
        subjects.push({
          lessonId: lesson.id,
          subjectShort: lesson.subjects || '?',
          subjectLong: lesson.subjects || '?',
          teachers: lesson.teachers || '',
          entries,
          finalMarkName: finalMarks[String(lesson.id)]?.assignedMark?.name || '',
        });
      }
    }),
  );

  subjects.sort((a, b) => a.subjectShort.localeCompare(b.subjectShort));
  return { subjects, years: targetYearId ? [{ id: targetYearId, name: 'Aktuelles Jahr' }] : [] };
}

export async function fetchAbsences(session: UserSession): Promise<Absence[]> {
  if (session.isDemo) return getDemoAbsences();

  const now = new Date();
  const year = now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1;
  const start = isoToUntisInt(`${year}-09-01`);
  const end = isoToUntisInt(`${year + 1}-07-01`);
  const path = `/WebUntis/api/classreg/absences/students?startDate=${start}&endDate=${end}&studentId=${session.personId}&excuseStatusId=-1`;

  const bearer = session.bearerToken || (await fetchBearerToken(session.server, session.sessionId));
  let res = await untisRest(session.server, path, session.sessionId);
  if (!res.ok && bearer) {
    res = await untisRest(session.server, path, session.sessionId, bearer);
  }
  const list = res.data?.data?.absences || [];
  return list
    .map((item: any) => ({
      id: item.id,
      date: untisIntToIsoDate(item.startDate),
      startTime: untisIntToTime(item.startTime),
      endTime: untisIntToTime(item.endTime),
      subjectName: '',
      reason: (item.reason || '').trim(),
      detail: (item.text || '').trim(),
      isExcused: Boolean(item.isExcused),
    }))
    .sort((a: Absence, b: Absence) => b.date.localeCompare(a.date));
}

// ── Exams ────────────────────────────────────────────────────
export async function fetchExams(session: UserSession): Promise<Exam[]> {
  if (session.isDemo) return getDemoExams();

  const now = new Date();
  const year = now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1;
  const start = isoToUntisInt(`${year}-09-01`);
  const end = isoToUntisInt(`${year + 1}-07-01`);
  const path = `/WebUntis/api/exams?startDate=${start}&endDate=${end}&studentId=${session.personId}&withGrades=true&klasseId=-1`;

  const res = await untisRest(session.server, path, session.sessionId);
  const items = res.data?.data?.exams || [];
  const today = todayIso();

  return items
    .map((item: any) => {
      const date = untisIntToIsoDate(item.examDate);
      return {
        id: item.id,
        name: (item.name || '').trim(),
        date,
        startTime: untisIntToTime(item.startTime),
        endTime: untisIntToTime(item.endTime),
        subject: (item.subject || '').trim(),
        teachers: item.teachers || [],
        rooms: item.rooms || [],
        description: (item.text || '').trim(),
        grade: (item.grade || '').trim(),
        isPast: date < today,
      } satisfies Exam;
    })
    .sort((a: Exam, b: Exam) => a.date.localeCompare(b.date));
}

// ── ClassReg ─────────────────────────────────────────────────
export async function fetchClassReg(session: UserSession): Promise<ClassRegEntry[]> {
  if (session.isDemo) return getDemoClassReg();

  const now = new Date();
  const year = now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1;
  const start = isoToUntisInt(`${year}-09-01`);
  const end = isoToUntisInt(`${year + 1}-07-01`);
  const path = `/WebUntis/api/classreg/classregevents?startDate=${start}&endDate=${end}&studentId=${session.personId}`;

  const bearer = session.bearerToken || (await fetchBearerToken(session.server, session.sessionId));
  let res = await untisRest(session.server, path, session.sessionId);
  if (!res.ok && bearer) {
    res = await untisRest(session.server, path, session.sessionId, bearer);
  }
  const rows = res.data?.data?.rows || [];
  return rows
    .map((row: any) => ({
      id: row.id,
      date: untisIntToIsoDate(row.createDate),
      time: untisIntToTime(row.createTime),
      subjectName: row.subjectName || '-',
      teacherName: String(row.creatorName || '').split(',')[0].trim(),
      text: (row.text || '').trim(),
      category: (row.categoryName || '').trim(),
      reason: (row.eventReasonName || '').trim(),
      isPersonal: row.elemType === 'STUDENT',
    }))
    .sort((a: ClassRegEntry, b: ClassRegEntry) => b.date.localeCompare(a.date));
}

// ── Mensa ────────────────────────────────────────────────────
export function isMensaSupported(school: string, schoolName: string): boolean {
  const s = school.trim().toLowerCase();
  const n = schoolName.trim().toLowerCase();
  return (
    s === 'lbs-brixen' ||
    s.includes('tschuggmall') ||
    s.includes('hellenstainer') ||
    n.includes('tschuggmall') ||
    n.includes('hellenstainer')
  );
}

export async function fetchMensa(session: UserSession): Promise<MensaData> {
  if (session.isDemo) return getDemoMensa();
  const res = await fetch('/api/mensa');
  if (!res.ok) throw new Error('Mensaplan konnte nicht geladen werden');
  const root = await res.json();

  const legend: Record<string, string> = {};
  if (root._Legende_Allergene && typeof root._Legende_Allergene === 'object') {
    for (const [k, v] of Object.entries(root._Legende_Allergene)) {
      legend[k] = String(v || '');
    }
  }

  const weekdays = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag'];
  const plans: MensaPlan[] = [];
  for (const [key, value] of Object.entries(root)) {
    if (key.startsWith('_') || typeof value !== 'object' || !value || !(value as any).Wochen) continue;
    const obj = value as any;
    const weeks: MensaWeek[] = [];
    for (const [wName, wVal] of Object.entries(obj.Wochen)) {
      if (typeof wVal !== 'object' || !wVal) continue;
      const wObj = wVal as any;
      const names = [...weekdays, ...Object.keys(wObj).filter((k) => !weekdays.includes(k))];
      const days: MensaDay[] = [];
      for (const dName of names) {
        const entry = wObj[dName];
        if (!entry || typeof entry !== 'object') {
          if (weekdays.includes(dName)) days.push({ name: dName, dish: '', allergens: [] });
          continue;
        }
        const a = entry.Allergene;
        const allergens = Array.isArray(a)
          ? a.map((x: any) => String(x).trim()).filter(Boolean)
          : a && typeof a === 'object'
            ? Object.keys(a)
            : [];
        days.push({ name: dName, dish: String(entry.Gericht || '').trim(), allergens });
      }
      weeks.push({ name: wName, days });
    }
    if (weeks.length > 0) {
      plans.push({ key, title: String(obj.Titel || key), weeks });
    }
  }
  return { plans, legend, fromCache: false };
}

// ── Schwarzes Brett ──────────────────────────────────────────
export async function fetchBoard(
  session: UserSession,
): Promise<{ posts: BoardPost[]; stats: BoardStats | null }> {
  if (session.isDemo) {
    return getDemoBoardPosts();
  }
  const bearer = session.bearerToken || (await fetchBearerToken(session.server, session.sessionId));
  if (!bearer) throw new Error('Untis-Token für Schwarzes Brett fehlt.');

  const host = `${session.server.replace(/\.webuntis\.com$/, '')}.webuntis.com`;
  const authRes = await fetch('/api/board/proxy', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      method: 'POST',
      path: '/api/v1/auth/untis',
      authorization: `Bearer ${bearer}`,
      untisHost: host,
    }),
  });
  const authData = await authRes.json();
  const board = authData?.boards?.[0];
  if (!authRes.ok || !authData?.token || !board) {
    throw new Error('Schwarzes Brett für dieses Konto nicht verfügbar.');
  }

  const postsRes = await fetch('/api/board/proxy', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      method: 'GET',
      path: `/api/v1/schools/${board.schoolId}/classes/${board.classId}/posts`,
      authorization: `Bearer ${authData.token}`,
    }),
  });
  const postsData = await postsRes.json();
  return {
    posts: (postsData?.posts || []).filter((p: BoardPost) => !p.deleted),
    stats: postsData?.board || null,
  };
}
