import {
  Absence,
  BoardAttachment,
  BoardContext,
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
function parseNumericGrade(raw: string): number {
  const s = raw.trim().replace(',', '.');
  if (!s) return 0;
  if (s.includes('/')) {
    const [a, b] = s.split('/').map(Number);
    if (!Number.isNaN(a) && !Number.isNaN(b) && a > 0 && b > 0) return (a + b) / 2;
  }
  if (s.endsWith('+')) {
    const base = Number(s.slice(0, -1));
    if (!Number.isNaN(base) && base > 0) return base + 0.25;
  }
  if (s.endsWith('-')) {
    const base = Number(s.slice(0, -1));
    if (!Number.isNaN(base) && base > 0) return base - 0.25;
  }
  const n = Number(s);
  return !Number.isNaN(n) && n > 0 ? n : 0;
}

function stableUniqueId(rawId: unknown, seed: string, seen: Set<number>): number {
  let id = Number(rawId);
  if (!Number.isFinite(id) || id <= 0 || seen.has(id)) {
    let hash = 2166136261;
    for (let i = 0; i < seed.length; i++) {
      hash ^= seed.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    id = (hash >>> 0) || 1;
    while (seen.has(id)) {
      id = id + 1;
    }
  }
  seen.add(id);
  return id;
}

async function rpcCallWithMeta(
  server: string,
  school: string,
  method: string,
  params: unknown,
  sessionId?: string,
  cookies?: string,
): Promise<{ result: any; cookies?: string }> {
  const res = await fetch('/api/untis/rpc', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      server,
      school,
      sessionId,
      cookies,
      payload: {
        id: String(Date.now()),
        method,
        params,
        jsonrpc: '2.0',
      },
    }),
  });
  const nextCookies = res.headers.get('X-Untis-Cookies') || cookies;
  const json = await res.json();
  if (json?.error) {
    throw new Error(json.error.message || 'Untis API Fehler');
  }
  return { result: json?.result, cookies: nextCookies };
}

async function rpcCall(
  server: string,
  school: string,
  method: string,
  params: unknown,
  sessionId?: string,
  cookies?: string,
) {
  const { result } = await rpcCallWithMeta(server, school, method, params, sessionId, cookies);
  return result;
}

async function untisRest(
  server: string,
  path: string,
  sessionId: string,
  bearerToken?: string,
  rawText = false,
  sessionOrMeta?: { cookies?: string; school?: string; onCookies?: (c: string) => void },
): Promise<{ ok: boolean; status: number; data: any }> {
  const res = await fetch('/api/untis/rest', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      server,
      path,
      sessionId,
      cookies: sessionOrMeta?.cookies,
      school: sessionOrMeta?.school,
      bearerToken,
      rawText,
    }),
  });
  const updatedCookies = res.headers.get('X-Untis-Cookies');
  if (updatedCookies && sessionOrMeta?.onCookies) {
    sessionOrMeta.onCookies(updatedCookies);
  }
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

function cookieMeta(session: UserSession) {
  return {
    cookies: session.cookies,
    school: session.school,
    onCookies: (c: string) => {
      session.cookies = c;
    },
  };
}

async function fetchBearerToken(
  server: string,
  sessionId: string,
  meta?: { cookies?: string; school?: string; onCookies?: (c: string) => void },
): Promise<string | undefined> {
  const res = await untisRest(server, '/WebUntis/api/token/new', sessionId, undefined, true, meta);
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
  const auth = await rpcCallWithMeta(params.server, params.school, 'authenticate', {
    user: params.username,
    password: params.password,
    client: 'MyUntis',
  });
  const result = auth.result;
  if (!result?.sessionId) {
    throw new Error('Keine Session erhalten. Zugangsdaten prüfen.');
  }

  const sessionId: string = result.sessionId;
  const personType: number = result.personType ?? 5;
  let personId: number = result.personId ?? 0;
  let className = '';
  let cookies = auth.cookies;
  const meta = {
    get cookies() {
      return cookies;
    },
    school: params.school,
    onCookies: (c: string) => {
      cookies = c;
    },
  };

  const bearerToken = await fetchBearerToken(params.server, sessionId, meta);

  // Resolve studentId (for parents) & className via timetable/filter
  const start = todayIso();
  const end = addDays(start, 7);
  const filterPath = `/WebUntis/api/rest/view/v1/timetable/filter?resourceType=STUDENT&timetableType=MY_TIMETABLE&start=${start}&end=${end}`;
  let filterRes = await untisRest(params.server, filterPath, sessionId, undefined, false, meta);
  if (!filterRes.ok && bearerToken) {
    filterRes = await untisRest(params.server, filterPath, sessionId, bearerToken, false, meta);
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
    cookies,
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

  const meta = cookieMeta(session);
  const bearer =
    session.bearerToken || (await fetchBearerToken(session.server, session.sessionId, meta));
  if (bearer) session.bearerToken = bearer;

  const path =
    `/WebUntis/api/rest/view/v1/timetable/entries?start=${startIso}&end=${endIso}` +
    `&format=1&resourceType=STUDENT&resources=${session.personId}&periodTypes=&timetableType=MY_TIMETABLE&layout=START_TIME`;

  const res = await untisRest(session.server, path, session.sessionId, bearer, false, meta);
  if (!res.ok || !res.data?.days) {
    throw new Error(`Stundenplan konnte nicht geladen werden (HTTP ${res.status})`);
  }

  const lessons: Lesson[] = [];
  const seenLessonIds = new Set<number>();
  for (const day of res.data.days) {
    const date = day.date;
    let entryIdx = 0;
    for (const entry of day.gridEntries || []) {
      const idx = entryIdx++;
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

      const id = stableUniqueId(
        entry.ids?.[0],
        `${date}|${startTime}|${endTime}|${shortName}|${idx}`,
        seenLessonIds,
      );

      lessons.push({
        id,
        date,
        startTime,
        endTime,
        subject: { id: Number(entry.ids?.[0]) || 0, shortName, longName },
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
  const meta = cookieMeta(session);
  const startDt = `${lesson.date}T${lesson.startTime}:00`;
  const endDt = `${lesson.date}T${lesson.endTime}:00`;
  const path =
    `/WebUntis/api/rest/view/v2/calendar-entry/detail?elementId=${session.personId}&elementType=5` +
    `&endDateTime=${encodeURIComponent(endDt)}&homeworkOption=DUE&startDateTime=${encodeURIComponent(startDt)}`;

  const bearer =
    session.bearerToken || (await fetchBearerToken(session.server, session.sessionId, meta));
  if (bearer) session.bearerToken = bearer;
  let res = await untisRest(session.server, path, session.sessionId, bearer, false, meta);
  if (!res.ok) {
    res = await untisRest(session.server, path, session.sessionId, undefined, false, meta);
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

  const meta = cookieMeta(session);
  const start = isoToUntisInt(addDays(todayIso(), -14));
  const end = isoToUntisInt(addDays(todayIso(), 42));
  const path = `/WebUntis/api/homeworks/lessons?startDate=${start}&endDate=${end}`;
  const bearer =
    session.bearerToken || (await fetchBearerToken(session.server, session.sessionId, meta));
  if (bearer) session.bearerToken = bearer;
  let res = await untisRest(session.server, path, session.sessionId, undefined, false, meta);
  if (!res.ok && bearer) {
    res = await untisRest(session.server, path, session.sessionId, bearer, false, meta);
  }
  const data = res.data?.data;
  if (!data?.homeworks) return [];

  const lessonMap = new Map<number, any>();
  for (const l of data.lessons || []) lessonMap.set(l.id, l);

  const seenHwIds = new Set<number>();
  return data.homeworks
    .map((hw: any, idx: number) => {
      const lesson = lessonMap.get(hw.lessonId);
      const rawSubj: string = lesson?.subject || '-';
      const pStart = rawSubj.lastIndexOf('(');
      const pEnd = rawSubj.lastIndexOf(')');
      const shortName = pStart > 0 && pEnd > pStart ? rawSubj.slice(0, pStart).trim() : rawSubj.trim();
      const longName = pStart > 0 && pEnd > pStart ? rawSubj.slice(pStart + 1, pEnd).trim() : rawSubj.trim();
      const text = (hw.text || hw.remark || 'Keine Details').trim();
      const dueDate = untisIntToIsoDate(hw.dueDate);
      const assignedDate = untisIntToIsoDate(hw.date);
      const id = stableUniqueId(
        hw.id,
        `${hw.lessonId || 0}|${dueDate}|${assignedDate}|${shortName}|${text}|${idx}`,
        seenHwIds,
      );

      return {
        id,
        subjectName: longName || shortName || '-',
        subjectShortName: shortName || '-',
        text,
        dueDate,
        assignedDate,
        teacherName: '',
        isCompleted: completed.has(id) || Boolean(hw.completed),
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

  const meta = cookieMeta(session);
  const bearer =
    session.bearerToken || (await fetchBearerToken(session.server, session.sessionId, meta));
  if (bearer) session.bearerToken = bearer;

  // Fetch all available school years + current school year
  let years: SchoolYearOption[] = [];
  let currentYearId = 0;
  try {
    const [allYears, currYear] = await Promise.all([
      rpcCall(session.server, session.school, 'getSchoolyears', {}, session.sessionId, session.cookies).catch(() => null),
      rpcCall(session.server, session.school, 'getCurrentSchoolYear', {}, session.sessionId, session.cookies).catch(() => null),
    ]);
    if (currYear?.id) currentYearId = Number(currYear.id);
    if (Array.isArray(allYears) && allYears.length > 0) {
      years = [...allYears]
        .sort((a: any, b: any) => Number(b.startDate || b.id) - Number(a.startDate || a.id))
        .map((y: any) => ({ id: Number(y.id), name: String(y.name || y.id) }));
    } else if (currYear?.id) {
      years = [{ id: Number(currYear.id), name: String(currYear.name || 'Aktuelles Jahr') }];
    }
  } catch {
    // ignore schoolyear lookup failure
  }

  const targetYearId = yearId || currentYearId || years[0]?.id || 0;

  const listPathWithYear = `/WebUntis/api/classreg/grade/grading/list?studentId=${session.personId}${
    targetYearId ? `&schoolyearId=${targetYearId}` : ''
  }`;
  const listPathNoYear = `/WebUntis/api/classreg/grade/grading/list?studentId=${session.personId}`;

  let listRes = await untisRest(session.server, listPathWithYear, session.sessionId, undefined, false, meta);
  if (!listRes.ok && bearer) {
    listRes = await untisRest(session.server, listPathWithYear, session.sessionId, bearer, false, meta);
  }
  if (!listRes.ok && targetYearId) {
    listRes = await untisRest(session.server, listPathNoYear, session.sessionId, undefined, false, meta);
    if (!listRes.ok && bearer) {
      listRes = await untisRest(session.server, listPathNoYear, session.sessionId, bearer, false, meta);
    }
  }

  if (!listRes.ok || !listRes.data) {
    throw new Error(`Noten konnten nicht geladen werden (HTTP ${listRes.status})`);
  }

  const listPayload = listRes.data?.data || listRes.data;
  const lessons: any[] = listPayload?.lessons || [];
  const finalMarks: Record<string, any> = listPayload?.finalMarkByLessonId || {};

  const subjects: SubjectWithGrades[] = [];
  await Promise.all(
    lessons.map(async (lesson) => {
      const lessonId = Number(lesson.id ?? lesson.lessonId);
      if (!lessonId) return;

      const lPathWithYear = `/WebUntis/api/classreg/grade/grading/lesson?studentId=${session.personId}&lessonId=${lessonId}${
        targetYearId ? `&schoolyearId=${targetYearId}` : ''
      }`;
      const lPathPlain = `/WebUntis/api/classreg/grade/grading/lesson?studentId=${session.personId}&lessonId=${lessonId}`;

      let lRes = await untisRest(session.server, lPathWithYear, session.sessionId, undefined, false, meta);
      if (!lRes.ok && bearer) {
        lRes = await untisRest(session.server, lPathWithYear, session.sessionId, bearer, false, meta);
      }
      if ((!lRes.ok || !(lRes.data?.data?.grades || lRes.data?.grades)) && targetYearId) {
        let lResFallback = await untisRest(session.server, lPathPlain, session.sessionId, undefined, false, meta);
        if (!lResFallback.ok && bearer) {
          lResFallback = await untisRest(session.server, lPathPlain, session.sessionId, bearer, false, meta);
        }
        if (lResFallback.ok) lRes = lResFallback;
      }

      const lessonPayload = lRes.data?.data || lRes.data;
      const grades: any[] = lessonPayload?.grades || lessonPayload?.gradeList || [];
      const seenGradeIds = new Set<number>();
      const entries = grades
        .filter((g: any) => {
          const m = g?.mark;
          if (!m) return Number(g?.markDisplayValue) > 0;
          return Number(m.markDisplayValue) > 0 || Boolean(String(m.name || '').trim());
        })
        .map((g: any, idx: number) => {
          const m = g.mark || {};
          const markName = String(m.name || m.markDisplayValue || g.markDisplayValue || '').trim();
          const rawVal = Number(m.markDisplayValue ?? g.markDisplayValue ?? 0);
          const markValue = rawVal > 0 ? rawVal : parseNumericGrade(markName);
          const date = g.date ? untisIntToIsoDate(Number(g.date)) : todayIso();
          const description = String(g.text || '').trim();
          return {
            id: stableUniqueId(g.id, `${lessonId}|${date}|${markName}|${description}|${idx}`, seenGradeIds),
            markName: markName || String(markValue),
            markValue,
            description,
            examType: String(g.examType?.name || g.examType || '').trim(),
            date,
          };
        })
        .filter((e: any) => e.markValue > 0)
        .sort((a: any, b: any) => b.date.localeCompare(a.date));

      const finalMarkName = String(
        finalMarks[String(lessonId)]?.assignedMark?.name ||
          finalMarks[String(lessonId)]?.mark?.name ||
          '',
      ).trim();

      if (entries.length > 0 || finalMarkName) {
        const subjStr = Array.isArray(lesson.subjects)
          ? lesson.subjects.map((s: any) => s?.shortName || s?.name || s).join(', ')
          : String(lesson.subjects || lesson.subject || '?');
        const teachersStr = Array.isArray(lesson.teachers)
          ? lesson.teachers.map((t: any) => t?.shortName || t?.name || t).join(', ')
          : String(lesson.teachers || '');

        subjects.push({
          lessonId,
          subjectShort: subjStr || '?',
          subjectLong: subjStr || '?',
          teachers: teachersStr,
          entries,
          finalMarkName,
        });
      }
    }),
  );

  subjects.sort((a, b) => a.subjectShort.localeCompare(b.subjectShort));
  return { subjects, years };
}

export async function fetchAbsences(session: UserSession): Promise<Absence[]> {
  if (session.isDemo) return getDemoAbsences();

  const meta = cookieMeta(session);
  const now = new Date();
  const year = now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1;
  const start = isoToUntisInt(`${year}-09-01`);
  const end = isoToUntisInt(`${year + 1}-07-01`);
  const path = `/WebUntis/api/classreg/absences/students?startDate=${start}&endDate=${end}&studentId=${session.personId}&excuseStatusId=-1`;

  const bearer =
    session.bearerToken || (await fetchBearerToken(session.server, session.sessionId, meta));
  if (bearer) session.bearerToken = bearer;
  let res = await untisRest(session.server, path, session.sessionId, undefined, false, meta);
  if (!res.ok && bearer) {
    res = await untisRest(session.server, path, session.sessionId, bearer, false, meta);
  }
  const list = res.data?.data?.absences || [];
  const seenAbsIds = new Set<number>();
  return list
    .map((item: any, idx: number) => {
      const date = untisIntToIsoDate(item.startDate);
      const startTime = untisIntToTime(item.startTime);
      const endTime = untisIntToTime(item.endTime);
      return {
        id: stableUniqueId(item.id, `${date}|${startTime}|${endTime}|${idx}`, seenAbsIds),
        date,
        startTime,
        endTime,
        subjectName: '',
        reason: (item.reason || '').trim(),
        detail: (item.text || '').trim(),
        isExcused: Boolean(item.isExcused),
      };
    })
    .sort((a: Absence, b: Absence) => b.date.localeCompare(a.date));
}

// ── Exams ────────────────────────────────────────────────────
export async function fetchExams(session: UserSession): Promise<Exam[]> {
  if (session.isDemo) return getDemoExams();

  const meta = cookieMeta(session);
  const now = new Date();
  const year = now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1;
  const start = isoToUntisInt(`${year}-09-01`);
  const end = isoToUntisInt(`${year + 1}-07-01`);
  const path = `/WebUntis/api/exams?startDate=${start}&endDate=${end}&studentId=${session.personId}&withGrades=true&klasseId=-1`;

  const bearer =
    session.bearerToken || (await fetchBearerToken(session.server, session.sessionId, meta));
  if (bearer) session.bearerToken = bearer;
  let res = await untisRest(session.server, path, session.sessionId, undefined, false, meta);
  if (!res.ok && bearer) {
    res = await untisRest(session.server, path, session.sessionId, bearer, false, meta);
  }
  const items = res.data?.data?.exams || [];
  const today = todayIso();
  const seenExamIds = new Set<number>();

  return items
    .map((item: any, idx: number) => {
      const date = untisIntToIsoDate(item.examDate);
      const name = (item.name || '').trim();
      const startTime = untisIntToTime(item.startTime);
      return {
        id: stableUniqueId(item.id, `${date}|${startTime}|${name}|${idx}`, seenExamIds),
        name,
        date,
        startTime,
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

  const meta = cookieMeta(session);
  const now = new Date();
  const year = now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1;
  const start = isoToUntisInt(`${year}-09-01`);
  const end = isoToUntisInt(`${year + 1}-07-01`);
  const path = `/WebUntis/api/classreg/classregevents?startDate=${start}&endDate=${end}&studentId=${session.personId}`;

  const bearer =
    session.bearerToken || (await fetchBearerToken(session.server, session.sessionId, meta));
  if (bearer) session.bearerToken = bearer;
  let res = await untisRest(session.server, path, session.sessionId, undefined, false, meta);
  if (!res.ok && bearer) {
    res = await untisRest(session.server, path, session.sessionId, bearer, false, meta);
  }
  const rows = res.data?.data?.rows || [];
  const seenRegIds = new Set<number>();
  return rows
    .map((row: any, idx: number) => {
      const date = untisIntToIsoDate(row.createDate);
      const time = untisIntToTime(row.createTime);
      const text = (row.text || '').trim();
      return {
        id: stableUniqueId(row.id, `${date}|${time}|${text}|${idx}`, seenRegIds),
        date,
        time,
        subjectName: row.subjectName || '-',
        teacherName: String(row.creatorName || '').split(',')[0].trim(),
        text,
        category: (row.categoryName || '').trim(),
        reason: (row.eventReasonName || '').trim(),
        isPersonal: row.elemType === 'STUDENT',
      };
    })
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
const IMAGE_EXT_MIME: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  bmp: 'image/bmp',
  svg: 'image/svg+xml',
  avif: 'image/avif',
};

function inferImageMimeFromName(name?: string): string | undefined {
  if (!name) return undefined;
  const match = name.trim().toLowerCase().match(/\.([a-z0-9]+)$/);
  return match ? IMAGE_EXT_MIME[match[1]] : undefined;
}

export function isImageAttachment(att: BoardAttachment): boolean {
  const mime = (att.mime || '').toLowerCase();
  if (mime.startsWith('image/')) return true;
  return Boolean(inferImageMimeFromName(att.name));
}

function normalizeBoardApiPath(raw?: string): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const cleaned = raw.trim().replace(/^https?:\/\/board\.zidiu1\.com/i, '');
  if (cleaned.startsWith('/api/v1/')) return cleaned;
  if (
    cleaned.startsWith('/schools/') ||
    cleaned.startsWith('/attachments/') ||
    cleaned.startsWith('/files/')
  ) {
    return `/api/v1${cleaned}`;
  }
  return null;
}

function isDirectExternalImageUrl(raw?: string): boolean {
  if (!raw || typeof raw !== 'string') return false;
  const s = raw.trim();
  if (s.startsWith('data:image/') || s.startsWith('blob:') || s.startsWith('/assets/')) return true;
  if (/^https?:\/\//i.test(s) && !/^https?:\/\/board\.zidiu1\.com/i.test(s)) return true;
  return false;
}

export interface ResolvedBoardAttachment {
  src: string;
  isObjectUrl: boolean;
}

export async function resolveBoardAttachmentSrc(
  context: BoardContext,
  postId: string,
  att: BoardAttachment,
): Promise<ResolvedBoardAttachment | null> {
  const externalDirect = [att.previewUrl, att.url, att.downloadUrl].find(isDirectExternalImageUrl);
  if (externalDirect) {
    return { src: externalDirect, isObjectUrl: false };
  }

  const candidates = Array.from(
    new Set(
      [
        normalizeBoardApiPath(att.previewUrl),
        normalizeBoardApiPath(att.url),
        normalizeBoardApiPath(att.downloadUrl),
        `/api/v1/schools/${context.schoolId}/classes/${context.classId}/attachments/${att.id}`,
        `/api/v1/schools/${context.schoolId}/classes/${context.classId}/attachments/${att.id}/download`,
        `/api/v1/schools/${context.schoolId}/classes/${context.classId}/posts/${postId}/attachments/${att.id}`,
        `/api/v1/schools/${context.schoolId}/classes/${context.classId}/posts/${postId}/attachments/${att.id}/download`,
        `/api/v1/schools/${context.schoolId}/classes/${context.classId}/files/${att.id}`,
        `/api/v1/files/${att.id}`,
      ].filter((x): x is string => Boolean(x)),
    ),
  );

  for (const boardPath of candidates) {
    try {
      const res = await fetch('/api/board/proxy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          method: 'GET',
          path: boardPath,
          authorization: `Bearer ${context.token}`,
        }),
      });
      if (!res.ok) continue;
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      if (ct.includes('application/json')) {
        try {
          const json = await res.json();
          const signedUrl =
            json?.url ||
            json?.downloadUrl ||
            json?.signedUrl ||
            json?.data?.url ||
            json?.data?.downloadUrl ||
            json?.data?.signedUrl;
          if (typeof signedUrl === 'string' && signedUrl.startsWith('http')) {
            try {
              const directRes = await fetch(signedUrl);
              if (directRes.ok) {
                const directBlob = await directRes.blob();
                if (directBlob.size > 0) {
                  return { src: URL.createObjectURL(directBlob), isObjectUrl: true };
                }
              }
            } catch {
              // S3/R2 signed URL may disallow fetch() CORS while working cleanly in <img src>
              return { src: signedUrl, isObjectUrl: false };
            }
          }
        } catch {
          // ignore malformed JSON
        }
        continue;
      }
      const rawBlob = await res.blob();
      if (rawBlob.size > 0) {
        const desiredMime =
          rawBlob.type && rawBlob.type !== 'application/octet-stream'
            ? rawBlob.type
            : att.mime || inferImageMimeFromName(att.name) || 'application/octet-stream';
        const typedBlob =
          rawBlob.type === desiredMime ? rawBlob : new Blob([rawBlob], { type: desiredMime });
        return { src: URL.createObjectURL(typedBlob), isObjectUrl: true };
      }
    } catch {
      // try next endpoint variant
    }
  }
  return null;
}

export async function fetchBoardAttachmentBlob(
  context: BoardContext,
  postId: string,
  att: BoardAttachment,
): Promise<Blob | null> {
  const resolved = await resolveBoardAttachmentSrc(context, postId, att);
  if (!resolved) return null;
  try {
    const r = await fetch(resolved.src);
    const blob = r.ok ? await r.blob() : null;
    if (resolved.isObjectUrl) URL.revokeObjectURL(resolved.src);
    return blob;
  } catch {
    if (resolved.isObjectUrl) URL.revokeObjectURL(resolved.src);
    return null;
  }
}

function normalizeBoardAttachment(raw: any): BoardAttachment {
  return {
    id: String(raw?.id ?? ''),
    name: String(raw?.name || raw?.filename || raw?.originalName || 'Anhang'),
    mime: String(raw?.mime || raw?.mimeType || raw?.contentType || ''),
    size: Number(raw?.size ?? raw?.bytes ?? 0),
    url: typeof raw?.url === 'string' ? raw.url : undefined,
    downloadUrl: typeof raw?.downloadUrl === 'string' ? raw.downloadUrl : undefined,
    previewUrl: typeof raw?.previewUrl === 'string' ? raw.previewUrl : undefined,
  };
}

export async function fetchBoard(
  session: UserSession,
): Promise<{ posts: BoardPost[]; stats: BoardStats | null; context: BoardContext | null }> {
  if (session.isDemo) {
    return { ...getDemoBoardPosts(), context: null };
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

  const context: BoardContext = {
    token: authData.token,
    schoolId: board.schoolId,
    classId: board.classId,
  };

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
  const normalizedPosts: BoardPost[] = (postsData?.posts || [])
    .filter((p: any) => !p.deleted)
    .map((p: any) => ({
      ...p,
      attachments: Array.isArray(p.attachments)
        ? p.attachments.map(normalizeBoardAttachment)
        : [],
    }));

  return {
    posts: normalizedPosts,
    stats: postsData?.board || null,
    context,
  };
}
