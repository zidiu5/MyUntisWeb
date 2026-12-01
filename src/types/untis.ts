export interface SchoolResult {
  schoolId: number;
  loginName: string;
  displayName: string;
  address: string;
  server: string;
}

export interface SavedAccount {
  id: string;
  displayName: string;
  className: string;
  schoolName: string;
  username: string;
  password?: string;
  school: string;
  server: string;
  isDemo?: boolean;
}

export interface UserSession {
  accountId: string;
  sessionId: string;
  cookies?: string;
  bearerToken?: string;
  personId: number;
  personType: number; // 5 = student, 12 = parent
  klasseId: number;
  fullName: string;
  className: string;
  schoolName: string;
  school: string;
  server: string;
  username: string;
  isDemo: boolean;
}

export type LessonType = 'REGULAR' | 'EXAM';
export type LessonCode = 'NONE' | 'CANCELLED' | 'IRREGULAR' | 'ADDITIONAL';

export interface Lesson {
  id: number;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  subject: {
    id: number;
    shortName: string;
    longName: string;
  };
  teachers: string[];
  rooms: string[];
  lessonType: LessonType;
  code: LessonCode;
  infoText?: string;
}

export interface LessonDetail {
  subjectLongName?: string;
  subjectShortName?: string;
  lessonText?: string;
  substText?: string;
  teachingContent?: string;
  examName?: string;
  examDescription?: string;
  homeworkText?: string;
  teachers: string[];
  rooms: string[];
}

export interface Homework {
  id: number;
  subjectName: string;
  subjectShortName: string;
  text: string;
  dueDate: string; // YYYY-MM-DD
  assignedDate: string; // YYYY-MM-DD
  teacherName: string;
  isCompleted: boolean;
}

export interface GradeEntry {
  id: number;
  markName: string;
  markValue: number;
  description: string;
  examType: string;
  date: string; // YYYY-MM-DD
}

export interface SubjectWithGrades {
  lessonId: number;
  subjectShort: string;
  subjectLong: string;
  teachers: string;
  entries: GradeEntry[];
  finalMarkName: string;
}

export interface SchoolYearOption {
  id: number;
  name: string;
}

export interface Absence {
  id: number;
  date: string; // YYYY-MM-DD
  startTime: string;
  endTime: string;
  subjectName: string;
  reason: string;
  detail: string;
  isExcused: boolean;
}

export interface Exam {
  id: number;
  name: string;
  date: string; // YYYY-MM-DD
  startTime: string;
  endTime: string;
  subject: string;
  teachers: string[];
  rooms: string[];
  description: string;
  grade: string;
  isPast: boolean;
}

export interface ClassRegEntry {
  id: number;
  date: string; // YYYY-MM-DD
  time: string;
  subjectName: string;
  teacherName: string;
  text: string;
  category: string;
  reason: string;
  isPersonal: boolean;
}

export interface MensaDay {
  name: string;
  dish: string;
  allergens: string[];
}

export interface MensaWeek {
  name: string;
  days: MensaDay[];
}

export interface MensaPlan {
  key: string;
  title: string;
  weeks: MensaWeek[];
}

export interface MensaData {
  plans: MensaPlan[];
  legend: Record<string, string>;
  fromCache: boolean;
}

export type BoardPostType = 'HOMEWORK' | 'EXAM' | 'INFO' | 'FILE';

export interface BoardAttachment {
  id: string;
  name: string;
  mime: string;
  size: number;
  url?: string;
  downloadUrl?: string;
  previewUrl?: string;
}

export interface BoardContext {
  token: string;
  schoolId: string | number;
  classId: string | number;
}

export interface BoardPost {
  id: string;
  type: BoardPostType;
  subject?: string;
  title: string;
  body?: string;
  dueDate?: string;
  openEdit: boolean;
  canEdit: boolean;
  hidden?: boolean;
  deleted?: boolean;
  createdAt: string;
  updatedAt: string;
  lastEditedBy?: string;
  author?: {
    nickname: string;
    mine: boolean;
  };
  attachments: BoardAttachment[];
  deleteVotes?: {
    count: number;
    needed: number;
    mine: boolean;
  };
}

export interface BoardStats {
  usedBytes: number;
  quotaBytes: number;
  activeMembers: number;
}

export type NotifKey =
  | 'TIMETABLE_CHANGES'
  | 'NEW_GRADES'
  | 'NEW_HOMEWORK'
  | 'HOMEWORK_REMINDER'
  | 'BOARD_POSTS';

export interface NotificationSettings {
  enabled: Record<NotifKey, boolean>;
  reminderMinutes: number;
}

export type MainTab = 'dashboard' | 'timetable' | 'homework' | 'grades' | 'settings';
export type SubRoute = 'exams' | 'classreg' | 'mensa' | 'board';
export type AppRoute = MainTab | SubRoute;
