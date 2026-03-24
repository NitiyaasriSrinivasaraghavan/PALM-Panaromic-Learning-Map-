
import { User, Subject, MarkRecord, UserRole, AcademicSession, AIInsight } from './types';

/**
 * 🔗 HARDCODED NODE.JS BRIDGE 🔗
 * 
 * The MongoDB URI is now stored safely inside 'server.js'.
 * The frontend simply sends requests to the local bridge.
 */

const LOCAL_BRIDGE_URL = 'http://localhost:3000/api/query';

// Default fallback for when the bridge is not running (Development only)
const localDB = {
  getCollection: (name: string): any[] => {
    const data = localStorage.getItem(`mongodb_coll_${name}`);
    return data ? JSON.parse(data) : [];
  },
  saveCollection: (name: string, data: any[]) => {
    localStorage.setItem(`mongodb_coll_${name}`, JSON.stringify(data));
  }
};

const bridgeFetch = async (action: string, collection: string, body: any = {}) => {
  try {
    const response = await fetch(LOCAL_BRIDGE_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action,
        collection,
        body
      })
    });

    if (!response.ok) {
      const err = await response.json();
      throw new Error(err.error || `Bridge Error: ${response.statusText}`);
    }
    return response.json();
  } catch (err: any) {
    // If bridge fails, we use the localDB as a sandbox fallback to keep the UI usable
    console.warn("Bridge unreachable, using local sandbox fallback.");
    
    const coll = localDB.getCollection(collection);
    if (action === 'find') {
      const filter = body.filter || {};
      return { documents: coll.filter(item => {
        return Object.entries(filter).every(([key, value]) => item[key] === value);
      }) };
    }
    if (action === 'insertOne') {
      const doc = { ...body.document, id: body.document.id || Math.random().toString(36).substr(2, 9) };
      coll.push(doc);
      localDB.saveCollection(collection, coll);
      return { insertedId: doc.id };
    }
    if (action === 'insertMany') {
      const docs = body.documents.map((d: any) => ({ ...d, id: d.id || Math.random().toString(36).substr(2, 9) }));
      localDB.saveCollection(collection, [...coll, ...docs]);
      return { insertedIds: docs.map((d: any) => d.id) };
    }
    return { documents: [] };
  }
};

export const api = {
  getSessions: async (): Promise<AcademicSession[]> => {
    const res = await bridgeFetch('find', 'sessions');
    if (res.documents.length === 0) {
      const defaults = [
        { id: 's1', name: 'Year 1 - Sem 1', isActive: false },
        { id: 's2', name: 'Year 1 - Sem 2', isActive: true }
      ];
      return defaults;
    }
    return res.documents;
  },

  login: async (email: string, pass: string, role: UserRole): Promise<User | null> => {
    const res = await bridgeFetch('find', 'users', { filter: { email, password: pass, role } });
    return res.documents[0] || null;
  },

  register: async (user: User): Promise<void> => {
    await bridgeFetch('insertOne', 'users', { document: user });
  },

  getUsersByRole: async (role: UserRole): Promise<User[]> => {
    const res = await bridgeFetch('find', 'users', { filter: { role } });
    return res.documents;
  },

  deleteUser: async (id: string, role: UserRole): Promise<void> => {
    await bridgeFetch('deleteOne', 'users', { filter: { id } });
  },

  getSubjects: async (): Promise<Subject[]> => {
    const res = await bridgeFetch('find', 'subjects');
    return res.documents;
  },

  saveSubject: async (subject: Subject): Promise<void> => {
    await bridgeFetch('insertOne', 'subjects', { document: subject });
  },

  updateSubject: async (subject: Subject): Promise<void> => {
    await bridgeFetch('updateOne', 'subjects', { 
      filter: { id: subject.id }, 
      update: { $set: subject } 
    });
  },

  deleteSubject: async (id: string): Promise<void> => {
    await bridgeFetch('deleteOne', 'subjects', { filter: { id } });
  },

  getMarks: async (filters?: { subjectId?: string, rollNo?: string }): Promise<MarkRecord[]> => {
    const res = await bridgeFetch('find', 'marks', { filter: filters || {} });
    return res.documents;
  },

  saveMarksBulk: async (newMarks: MarkRecord[]): Promise<void> => {
    await bridgeFetch('insertMany', 'marks', { documents: newMarks });
  },

  getAIInsights: async (targetId: string): Promise<AIInsight[]> => {
    const res = await bridgeFetch('find', 'ai_insights', { filter: { targetId } });
    return res.documents;
  },

  saveAIInsight: async (insight: AIInsight): Promise<void> => {
    await bridgeFetch('insertOne', 'ai_insights', { document: insight });
  },

  // Articulation matrix persistence
  getArticulationMatrix: async (subjectId: string): Promise<any | null> => {
    const res = await bridgeFetch('find', 'articulation_matrices', { filter: { subjectId } });
    return (res.documents && res.documents[0]) || null;
  },

  saveArticulationMatrix: async (doc: { subjectId: string; matrix: number[][]; facultyId?: string; updatedAt?: string; }) => {
    // try update first
    const updateRes = await bridgeFetch('updateOne', 'articulation_matrices', { filter: { subjectId: doc.subjectId }, update: { $set: doc } }).catch(() => null);
    if (updateRes && updateRes.modifiedCount) return;
    // fallback to insert
    await bridgeFetch('insertOne', 'articulation_matrices', { document: doc });
  },

  isCloudMode: () => true, // Bridge is always considered the cloud source now
  setCloudConfig: () => {}, // No longer needed
  resetCloudConfig: () => {} // No longer needed
};
