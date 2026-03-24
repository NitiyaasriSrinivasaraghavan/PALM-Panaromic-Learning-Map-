
export enum UserRole {
  ADMIN = 'ADMIN',
  FACULTY = 'FACULTY',
  STUDENT = 'STUDENT'
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  password?: string;
  rollNo?: string;
  department?: string;
  year?: string;
  class?: string;
}

export interface AcademicSession {
  id: string;
  name: string; // e.g., "Fall 2023", "Spring 2024"
  isActive: boolean;
}

export interface Subject {
  id: string;
  code: string; 
  name: string;
  facultyId: string;
  department: string;
  year: string;
  semester: string; // New field
  className: string;
  sessionId: string;
  coCount: number;
  coDescriptions?: Record<string, string>;
  coThresholds?: Record<string, number>;
}

export interface MarkRecord {
  id: string;
  rollNo: string;
  studentName: string;
  subjectId: string;
  sessionId: string;
  co1_2m: number; co1_16m: number;
  co2_2m: number; co2_16m: number;
  co3_2m: number; co3_16m: number;
  co4_2m: number; co4_16m: number;
  co5_2m: number; co5_16m: number;
  assignment1: number; // e.g., 10 marks
  assignment2: number; // e.g., 10 marks
  quiz: number; // e.g., 10 marks
  total: number; // Calculated as sum of CO marks + assignments + quiz
}

export interface AIInsight {
  id: string;
  targetId: string;
  type: 'REMEDIATION' | 'PREDICTION' | 'SUMMARY';
  content: string;
  createdAt: string;
}
