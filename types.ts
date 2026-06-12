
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
  assignment1: number; // CO1 assignment out of 5
  assignment2: number; // CO2 assignment out of 5
  assignment3: number; // CO3 assignment out of 5
  assignment4: number; // CO4 assignment out of 5
  assignment5: number; // CO5 assignment out of 5
  total: number; // Calculated as sum of CO marks + all assignments
}

export interface AIInsight {
  id: string;
  targetId: string;
  type: 'REMEDIATION' | 'PREDICTION' | 'SUMMARY';
  content: string;
  createdAt: string;
}
