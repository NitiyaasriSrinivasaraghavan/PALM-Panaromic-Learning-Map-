
import { User, Subject, MarkRecord, UserRole, AcademicSession, AIInsight } from './types';

const KEYS = {
  USERS_ADMIN: 'palm_db_users_admin',
  USERS_FACULTY: 'palm_db_users_faculty',
  USERS_STUDENTS: 'palm_db_users_students',
  SUBJECTS: 'palm_db_subjects',
  MARKS: 'palm_db_marks',
  CURRENT_USER: 'palm_db_current_user',
  SESSIONS: 'palm_db_sessions',
  AI_INSIGHTS: 'palm_db_ai_insights'
};

// Initial setup for the "Database"
const initializeDB = () => {
  if (!localStorage.getItem(KEYS.SESSIONS)) {
    const defaultSessions: AcademicSession[] = [
      { id: 's1', name: 'Year 1 - Sem 1', isActive: false },
      { id: 's2', name: 'Year 1 - Sem 2', isActive: true },
      { id: 's3', name: 'Year 2 - Sem 3', isActive: false }
    ];
    localStorage.setItem(KEYS.SESSIONS, JSON.stringify(defaultSessions));
  }
};

initializeDB();

export const storage = {
  getSessions: (): AcademicSession[] => JSON.parse(localStorage.getItem(KEYS.SESSIONS) || '[]'),
  
  getActiveSession: (): AcademicSession | undefined => 
    storage.getSessions().find(s => s.isActive),

  getUsers: (role: UserRole): User[] => {
    const key = role === UserRole.ADMIN ? KEYS.USERS_ADMIN : 
                role === UserRole.FACULTY ? KEYS.USERS_FACULTY : KEYS.USERS_STUDENTS;
    return JSON.parse(localStorage.getItem(key) || '[]');
  },
  
  saveUser: (user: User) => {
    const users = storage.getUsers(user.role);
    users.push(user);
    const key = user.role === UserRole.ADMIN ? KEYS.USERS_ADMIN : 
                user.role === UserRole.FACULTY ? KEYS.USERS_FACULTY : KEYS.USERS_STUDENTS;
    localStorage.setItem(key, JSON.stringify(users));
  },

  getCurrentUser: (): User | null => JSON.parse(localStorage.getItem(KEYS.CURRENT_USER) || 'null'),
  setCurrentUser: (user: User | null) => localStorage.setItem(KEYS.CURRENT_USER, JSON.stringify(user)),

  getSubjects: (): Subject[] => JSON.parse(localStorage.getItem(KEYS.SUBJECTS) || '[]'),
  saveSubject: (subject: Subject) => {
    const subjects = storage.getSubjects();
    subjects.push(subject);
    localStorage.setItem(KEYS.SUBJECTS, JSON.stringify(subjects));
  },

  getMarks: (): MarkRecord[] => JSON.parse(localStorage.getItem(KEYS.MARKS) || '[]'),
  saveMarks: (marks: MarkRecord[]) => {
    const existing = storage.getMarks();
    const incomingKeys = new Set(marks.map(m => `${m.rollNo}-${m.subjectId}-${m.sessionId}`));
    const filtered = existing.filter(e => !incomingKeys.has(`${e.rollNo}-${e.subjectId}-${e.sessionId}`));
    localStorage.setItem(KEYS.MARKS, JSON.stringify([...filtered, ...marks]));
  },

  // AI Persistence
  getAIInsights: (targetId: string): AIInsight[] => {
    const all = JSON.parse(localStorage.getItem(KEYS.AI_INSIGHTS) || '[]');
    return all.filter((i: AIInsight) => i.targetId === targetId);
  },
  saveAIInsight: (insight: AIInsight) => {
    const all = JSON.parse(localStorage.getItem(KEYS.AI_INSIGHTS) || '[]');
    all.push(insight);
    localStorage.setItem(KEYS.AI_INSIGHTS, JSON.stringify(all));
  }
};
