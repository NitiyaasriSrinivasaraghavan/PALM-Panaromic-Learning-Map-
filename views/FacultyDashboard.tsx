
import React, { useState, useMemo, useRef, useEffect } from 'react';
import { api } from '../api';
import { Subject, MarkRecord, User } from '../types';
import { GoogleGenAI } from '@google/genai';
import { 
  FileUp, Sparkles, Loader2, CheckCircle2, 
  Save, Plus, BookOpen, Trash2, 
  AlertCircle, Users, BrainCircuit, Lightbulb, 
  X, UserMinus, Building2, TrendingDown,
  Pencil, Info
} from 'lucide-react';
import { AttainmentBarChart, ShapContributionChart } from '../components/Charts';
import ArticulationMatrix from '../components/ArticulationMatrix';

interface FacultyDashboardProps {
  activeTab: string;
  user: User;
}

const FacultyDashboard: React.FC<FacultyDashboardProps> = ({ activeTab, user }) => {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [marks, setMarks] = useState<MarkRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(null);
  
  const [filterYear, setFilterYear] = useState('1st Year');
  const [filterSem, setFilterSem] = useState('1st Sem');
  
  const [aiInsight, setAiInsight] = useState<string | null>(null);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [showAiPanel, setShowAiPanel] = useState(false);

  const [showSubjectForm, setShowSubjectForm] = useState(false);
  const [artMatrix, setArtMatrix] = useState<number[][] | null>(null);
  const [selectedPO, setSelectedPO] = useState<number>(0);
  const saveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const loadMatrix = async () => {
      if (!selectedSubjectId) {
        setArtMatrix(null);
        return;
      }
      try {
        const doc = await api.getArticulationMatrix(selectedSubjectId);
        if (doc && doc.matrix) setArtMatrix(doc.matrix);
        else setArtMatrix(null);
      } catch (err) {
        console.error('Failed to load articulation matrix', err);
        setArtMatrix(null);
      }
    };
    loadMatrix();
  }, [selectedSubjectId]);

  // Auto-save articulation matrix with debounce so it's persisted across reloads
  useEffect(() => {
    if (!selectedSubjectId || !artMatrix) return;
    // clear previous timer
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(async () => {
      try {
        await api.saveArticulationMatrix({ subjectId: selectedSubjectId, matrix: artMatrix, facultyId: user.id, updatedAt: new Date().toISOString() });
        setUploadStatus({ type: 'success', msg: 'Articulation matrix auto-saved.' });
      } catch (err: any) {
        setUploadStatus({ type: 'error', msg: `Auto-save failed: ${err?.message || err}` });
      }
    }, 1200) as unknown as number;

    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, [artMatrix, selectedSubjectId, user.id]);
  const [editSubjectId, setEditSubjectId] = useState<string | null>(null);
  const [subjectFormData, setSubjectFormData] = useState({
    code: '', name: '', className: '', coCount: 5, 
    coDescriptions: { CO1: '', CO2: '', CO3: '', CO4: '', CO5: '' }
  });

  const [uploadStatus, setUploadStatus] = useState<{ type: 'success' | 'error', msg: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetchData();
  }, [user.id, activeTab]);

  const fetchData = async () => {
    setIsLoading(true);
    const [subj_res, marks_res] = await Promise.all([
      api.getSubjects(),
      api.getMarks()
    ]);
    const mySubjs = subj_res.filter(s => s.facultyId === user.id);
    setSubjects(mySubjs);
    setMarks(marks_res);
    setIsLoading(false);
  };

  const filteredSubjects = useMemo(() => {
    return subjects.filter(s => 
      s.department === user.department && 
      s.year === filterYear && 
      s.semester === filterSem
    );
  }, [subjects, user.department, filterYear, filterSem]);

  // Performance optimization: memoize marks by subject
  const marksBySubject = useMemo(() => {
    const map: Record<string, MarkRecord[]> = {};
    marks.forEach(m => {
      if (!map[m.subjectId]) map[m.subjectId] = [];
      map[m.subjectId].push(m);
    });
    return map;
  }, [marks]);

  // compute simple overall attainment for every subject card to show at a glance
  const subjectAttainments = useMemo(() => {
    const map: Record<string, number> = {};
    subjects.forEach(subj => {
      const subMarks = marksBySubject[subj.id] || [];
      if (subMarks.length === 0) {
        map[subj.id] = 0;
      } else {
        // average total against maximum possible (20 * coCount)
        const totalObt = subMarks.reduce((a, m) => a + m.total, 0);
        const maxPerStudent = (subj.coCount || 5) * 20;
        map[subj.id] = Math.min(100, Math.round((totalObt / (subMarks.length * maxPerStudent)) * 100));
      }
    });
    return map;
  }, [subjects, marksBySubject]);

  const analytics = useMemo(() => {
    if (!selectedSubjectId) return null;
    const subject = subjects.find(s => s.id === selectedSubjectId);
    const subMarks = marksBySubject[selectedSubjectId] || [];
    if (!subject) return null;

    const threshold = 12; // 60% of 20
    const remediationList: Record<string, { student: string, roll: string, score: number }[]> = {};

    const coCount = subject.coCount || 5;
    const coAttainment = Array.from({ length: coCount }, (_, i) => i + 1).map(i => {
      const coKey = `CO${i}`;
      remediationList[coKey] = [];
      
      const totalScore = subMarks.reduce((acc, curr) => {
        const score = (curr[`co${i}_2m` as keyof MarkRecord] as number) + (curr[`co${i}_16m` as keyof MarkRecord] as number);
        if (score < threshold) {
          remediationList[coKey].push({ student: curr.studentName, roll: curr.rollNo, score });
        }
        return acc + score;
      }, 0);

      const avg = subMarks.length > 0 ? totalScore / subMarks.length : 0;
      return {
        name: `CO${i}`,
        topic: subject.coDescriptions?.[`CO${i}`] || 'Module Unmapped',
        value: Math.min(100, Math.round((avg / 20) * 100))
      };
    });

    // overall subject attainment as average of CO percentages
    const overall = coAttainment.length > 0 ?
      Math.min(100, Math.round(coAttainment.reduce((s, c) => s + c.value, 0) / coAttainment.length)) : 0;

    return { coAttainment, marks: subMarks, subject, remediationList, overallAttainment: overall };
  }, [selectedSubjectId, marks, subjects]);

  const generateAIStrategy = async () => {
    if (!analytics) return;
    setIsAiLoading(true);
    setShowAiPanel(true);
    setAiInsight(null);
    
    try {
      const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
      if (!apiKey) {
        throw new Error("Neural Hub Authentication Fault: API Key is not detected in the current sector.");
      }

      // Initialize precisely as per Google GenAI SDK guidelines
      const ai = new GoogleGenAI({ apiKey: apiKey });
      const prompt = `
TASK: Remediation snapshot for "${analytics.subject.name}".

DATA:
CO attainment: ${JSON.stringify(analytics.coAttainment)}
CO descriptions: ${JSON.stringify(analytics.subject.coDescriptions)}
Deficiency count: ${Object.values(analytics.remediationList).flat().length}

FORMAT (STRICT — keep each line ≤12 words):

### Analysis
- Critical CO: <CO + issue>
- Best CO: <CO>

### Actions
- <Action 1>
- <Action 2>

### Staff Suggestions
- <Suggestion 1>
- <Suggestion 2>

No extra text. Markdown only.
`;
      // Use only authorized model: gemini-3-flash-preview
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: prompt
      });

      // Extract text using .text property (not a method)
      const generatedText = response.text;
      if (!generatedText) throw new Error("Cloud synchronization failure: Empty response from Neural Hub.");
      setAiInsight(generatedText);
    } catch (err: any) {
      console.error("Neural Hub Handshake Failed:", err);
      setAiInsight(`Cloud Protocol Error: XAI Engine failed to initialize. Details: ${err.message || 'Check terminal/console for status.'}`);
    } finally {
      setIsAiLoading(false);
    }
  };

  const openAddSubject = () => {
    setEditSubjectId(null);
    setSubjectFormData({
      code: '', name: '', className: 'Section A', coCount: 5,
      coDescriptions: { CO1: '', CO2: '', CO3: '', CO4: '', CO5: '' }
    });
    setShowSubjectForm(true);
  };

  const openEditSubject = (subj: Subject) => {
    setEditSubjectId(subj.id);
    setSubjectFormData({
      code: subj.code,
      name: subj.name,
      className: subj.className,
      coCount: subj.coCount,
      coDescriptions: {
        CO1: subj.coDescriptions?.CO1 || '',
        CO2: subj.coDescriptions?.CO2 || '',
        CO3: subj.coDescriptions?.CO3 || '',
        CO4: subj.coDescriptions?.CO4 || '',
        CO5: subj.coDescriptions?.CO5 || ''
      }
    });
    setShowSubjectForm(true);
  };

  const handleSaveSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    const sessions = await api.getSessions().catch(() => []);
    const activeSession = sessions.find(s => s.isActive);
    
    const subjectData: Subject = {
      id: editSubjectId || Math.random().toString(36).substr(2, 9),
      code: subjectFormData.code.toUpperCase(),
      name: subjectFormData.name,
      facultyId: user.id,
      department: user.department || 'General',
      year: filterYear,
      semester: filterSem,
      className: subjectFormData.className,
      sessionId: activeSession?.id || 's1',
      coCount: subjectFormData.coCount,
      coDescriptions: subjectFormData.coDescriptions
    };

    if (editSubjectId) {
      await api.updateSubject(subjectData);
    } else {
      await api.saveSubject(subjectData);
    }
    
    await fetchData();
    setShowSubjectForm(false);
    setIsLoading(false);
  };

  const downloadTemplate = () => {
    const headers = ['Roll No', 'Student Name', 'CO1_2m', 'CO1_16m', 'CO2_2m', 'CO2_16m', 'CO3_2m', 'CO3_16m', 'CO4_2m', 'CO4_16m', 'CO5_2m', 'CO5_16m', 'Assignment1', 'Assignment2', 'Assignment3', 'Assignment4', 'Assignment5'];
    const sampleData = ['12345', 'John Doe', '8', '12', '7', '13', '9', '11', '6', '14', '8', '12', '4', '5', '3', '5', '4'];
    const csv = [headers.join(','), sampleData.join(',')].join('\n');
    
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'marks-upload-template.csv';
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedSubjectId) return;

    setUploadStatus(null);
    setIsLoading(true);
    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const text = event.target?.result as string;
        const lines = text.split(/\r?\n/).filter(line => line.trim() !== '');
        
        if (lines.length < 2) throw new Error("The CSV file is empty or lacks data rows.");

        const importedMarks: MarkRecord[] = [];
        for (let i = 1; i < lines.length; i++) {
          const cols = lines[i].split(',').map(c => c.replace(/"/g, '').trim());
          
          if (cols.length < 17) {
            throw new Error(`Data Mismatch on Line ${i+1}: Expected at least 17 columns (Roll No, Name, CO marks, Assignment1..Assignment5).`);
          }

          const rollNo = cols[0];
          const existingMark = marks.find(m => m.rollNo === rollNo && m.subjectId === selectedSubjectId);

          const m: MarkRecord = {
            id: existingMark ? existingMark.id : Math.random().toString(36).substr(2, 9),
            rollNo: rollNo, 
            studentName: cols[1]?.trim() || 'Unknown',
            subjectId: selectedSubjectId, sessionId: 's2',
            co1_2m: Number(cols[2] || 0), co1_16m: Number(cols[3] || 0),
            co2_2m: Number(cols[4] || 0), co2_16m: Number(cols[5] || 0),
            co3_2m: Number(cols[6] || 0), co3_16m: Number(cols[7] || 0),
            co4_2m: Number(cols[8] || 0), co4_16m: Number(cols[9] || 0),
            co5_2m: Number(cols[10] || 0), co5_16m: Number(cols[11] || 0),
            assignment1: Number(cols[12] || 0),
            assignment2: Number(cols[13] || 0),
            assignment3: Number(cols[14] || 0),
            assignment4: Number(cols[15] || 0),
            assignment5: Number(cols[16] || 0),
            total: 0
          };
          
          if (
            isNaN(m.co1_2m) || isNaN(m.co1_16m) ||
            isNaN(m.co2_2m) || isNaN(m.co2_16m) ||
            isNaN(m.co3_2m) || isNaN(m.co3_16m) ||
            isNaN(m.co4_2m) || isNaN(m.co4_16m) ||
            isNaN(m.co5_2m) || isNaN(m.co5_16m) ||
            isNaN(m.assignment1) || isNaN(m.assignment2) ||
            isNaN(m.assignment3) || isNaN(m.assignment4) || isNaN(m.assignment5)
          ) {
            throw new Error(`Line ${i+1}: Non-numeric mark detected. Please verify your scores.`);
          }

          const limit = subjects.find(s => s.id === selectedSubjectId)?.coCount || 5;
          let total = 0;
          for(let n=1; n<=limit; n++) {
            total += (m[`co${n}_2m` as keyof MarkRecord] as number) + (m[`co${n}_16m` as keyof MarkRecord] as number);
          }
          total += m.assignment1 + m.assignment2 + m.assignment3 + m.assignment4 + m.assignment5;
          m.total = total;
          importedMarks.push(m);
        }

        await api.saveMarksBulk(importedMarks);
        await fetchData();
        setUploadStatus({ type: 'success', msg: `Cloud Sync Success: ${importedMarks.length} records updated.` });
      } catch (err: any) {
        setUploadStatus({ type: 'error', msg: `Upload Rejected: ${err.message}` });
      } finally {
        setIsLoading(false);
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="h-full flex overflow-hidden">
      <div className={`flex-1 overflow-y-auto p-10 space-y-10 transition-all duration-500 bg-slate-50 ${showAiPanel ? 'pr-5' : ''}`}>
        <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 p-8 bg-white rounded-[3rem] border border-slate-200 shadow-xl">
          <div className="space-y-4">
             <div className="flex items-center gap-3">
               <div className="bg-blue-600/10 p-2 rounded-xl text-blue-600"><Building2 size={20}/></div>
               <h1 className="text-2xl font-black text-slate-900 italic tracking-tight">{user.department} Portal</h1>
             </div>
             <div className="flex gap-4">
                <select value={filterYear} onChange={e => setFilterYear(e.target.value)} className="bg-slate-50 border-slate-200 rounded-xl px-4 py-2 text-xs font-black text-slate-500 uppercase cursor-pointer">
                  <option>1st Year</option><option>2nd Year</option><option>3rd Year</option><option>4th Year</option>
                </select>
                <select value={filterSem} onChange={e => setFilterSem(e.target.value)} className="bg-slate-50 border-slate-200 rounded-xl px-4 py-2 text-xs font-black text-slate-500 uppercase cursor-pointer">
                  <option>1st Sem</option><option>2nd Sem</option><option>3rd Sem</option><option>4th Sem</option>
                  <option>5th Sem</option><option>6th Sem</option><option>7th Sem</option><option>8th Sem</option>
                </select>
             </div>
          </div>
          <div className="flex gap-3">
            <button onClick={openAddSubject} className="px-6 py-4 bg-blue-600 text-white rounded-2xl font-black text-sm flex items-center gap-2 shadow-xl shadow-blue-100"><Plus size={18} /> Course Segment</button>
            {selectedSubjectId && (
              <button onClick={generateAIStrategy} className="px-6 py-4 bg-slate-900 text-white rounded-2xl font-black text-sm flex items-center gap-2 shadow-2xl hover:bg-slate-800 transition-all"><BrainCircuit size={18} className="text-blue-400" /> Neural Insights</button>
            )}
          </div>
        </header>

        {uploadStatus && (
          <div className={`p-6 rounded-[2.5rem] border animate-in slide-in-from-top-6 flex items-center gap-4 ${uploadStatus.type === 'error' ? 'bg-rose-50 border-rose-100 text-rose-800' : 'bg-emerald-50 border-emerald-100 text-emerald-800 shadow-lg shadow-emerald-50'}`}>
            {uploadStatus.type === 'error' ? <AlertCircle size={28} /> : <CheckCircle2 size={28} />}
            <div className="flex-1">
              <p className="font-black text-sm uppercase tracking-widest leading-none mb-1">{uploadStatus.type === 'error' ? 'Validation Failure' : 'Database Committed'}</p>
              <p className="text-xs font-bold opacity-80">{uploadStatus.msg}</p>
            </div>
            <button onClick={() => setUploadStatus(null)} className="p-3 hover:bg-black/5 rounded-full transition-colors"><X size={20} /></button>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredSubjects.map((subj) => (
            <div key={subj.id} onClick={() => setSelectedSubjectId(subj.id)} className={`group p-8 rounded-[2.5rem] border-2 transition-all cursor-pointer relative ${selectedSubjectId === subj.id ? 'bg-blue-600 border-blue-600 text-white shadow-2xl scale-[1.02]' : 'bg-white border-slate-100 hover:border-blue-200 shadow-sm'}`}>
              <div className="flex items-center justify-between mb-4">
                <span className={`text-[10px] font-black px-3 py-1 rounded-lg ${selectedSubjectId === subj.id ? 'bg-white/20 text-white' : 'bg-blue-50 text-blue-600'}`}>{subj.code}</span>
                <span className="text-[10px] font-black px-2 py-1 rounded-lg bg-green-100 text-green-700">{subjectAttainments[subj.id] || 0}%</span>
                <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-all">
                  <button onClick={(e) => {e.stopPropagation(); openEditSubject(subj);}} className={`p-2 rounded-lg ${selectedSubjectId === subj.id ? 'hover:bg-white/20 text-white' : 'hover:bg-slate-50 text-slate-400'}`} title="Edit Taxonomy Mapping"><Pencil size={14} /></button>
                  <button onClick={(e) => {e.stopPropagation(); if(confirm('Erase this knowledge node and its marks?')) api.deleteSubject(subj.id).then(() => { setSelectedSubjectId(null); fetchData(); });}} className={`p-2 rounded-lg ${selectedSubjectId === subj.id ? 'hover:bg-white/20 text-white' : 'hover:bg-rose-50 text-rose-400'}`}><Trash2 size={14} /></button>
                </div>
              </div>
              <h3 className="font-black text-xl mb-1 tracking-tight leading-none">{subj.name}</h3>
              <p className={`text-[10px] font-black uppercase tracking-[0.2em] mt-3 ${selectedSubjectId === subj.id ? 'text-blue-100' : 'text-slate-400'}`}>{subj.className} • {subj.coCount} Modules</p>
            </div>
          ))}
          {filteredSubjects.length === 0 && !isLoading && (
            <div className="col-span-full py-20 flex flex-col items-center justify-center bg-white border-2 border-dashed border-slate-100 rounded-[3rem]">
               <BookOpen size={64} className="text-slate-100 mb-4" />
               <p className="text-slate-300 font-black text-xs uppercase tracking-widest italic">No subjects registered in this semester sector</p>
            </div>
          )}
        </div>

        {selectedSubjectId && analytics && (
          <div className="space-y-10 animate-in slide-in-from-bottom-8 duration-700 pb-20">
             <div className="flex items-center justify-between">
               <h2 className="font-black text-lg">{analytics.subject.name} ({analytics.subject.code})</h2>
               <div className="text-sm font-black text-slate-700">Overall class attainment: <span className="text-blue-600">{analytics.overallAttainment}%</span></div>
             </div>
             <div className="bg-white p-4 rounded-[4rem] shadow-sm border border-slate-100">
                <AttainmentBarChart data={analytics.coAttainment} title={`${analytics.subject.code} Multi-Module Attainment Index`} />
             </div>

             {/* SHAP-like breakdown of COs contributing to the subject-level attainment */}
             <div className="bg-white p-4 rounded-[4rem] shadow-sm border border-slate-100">
                <ShapContributionChart
                  coNames={analytics.coAttainment.map(c => c.name)}
                  coValues={analytics.coAttainment.map(c => c.value)}
                  levels={analytics.coAttainment.map(() => 1)}
                  poName="Subject Attainment"
                />
             </div>
             
             <div className="grid grid-cols-1 xl:grid-cols-2 gap-10">
                <div className="bg-white rounded-[3rem] border border-slate-200 overflow-hidden shadow-sm flex flex-col h-[550px]">
                   <div className="p-8 bg-slate-50 border-b border-slate-200 flex items-center justify-between sticky top-0 z-10">
                      <div>
                        <h3 className="font-black text-slate-800 text-sm uppercase tracking-widest flex items-center gap-2 italic"><Users size={18} className="text-blue-600" /> Mastery Roster</h3>
                        <p className="text-[10px] font-bold text-slate-400">ROLL NO BASED DB MAPPING</p>
                      </div>
                      <div className="flex gap-4">
                        <button onClick={downloadTemplate} className="text-emerald-600 text-xs font-black flex items-center gap-2 uppercase tracking-widest hover:underline decoration-2 transition-all"><FileUp size={16}/> Download Template</button>
                        <button onClick={() => fileInputRef.current?.click()} className="text-blue-600 text-xs font-black flex items-center gap-2 uppercase tracking-widest hover:underline decoration-2 transition-all"><FileUp size={16}/> Sync CSV</button>
                      </div>
                      <input type="file" ref={fileInputRef} className="hidden" accept=".csv" onChange={handleFileUpload} />
                   </div>
                   <div className="overflow-y-auto flex-1 custom-scrollbar">
                      <table className="w-full text-left">
                        <thead className="bg-slate-50/50 text-[10px] font-black uppercase text-slate-400 tracking-widest sticky top-0 z-10">
                            <tr>
                              <th className="px-8 py-4">Identity</th>
                              {(Array.from({ length: analytics.subject.coCount }) as any[]).map((_, i) => (
                                <th key={i} className="px-4 py-4 text-center">CO{i+1}</th>
                              ))}
                              <th className="px-8 py-4 text-right">Agg.</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {analytics.marks.map(m => (
                              <tr key={m.id} className="hover:bg-blue-50/30 transition-colors">
                                <td className="px-8 py-5"><p className="font-black text-sm text-slate-800">{m.studentName}</p><p className="text-[10px] font-bold text-slate-400 tracking-wider">{m.rollNo}</p></td>
                                {(Array.from({ length: analytics.subject.coCount }) as any[]).map((_, i) => {
                                  const score = (m[`co${i+1}_2m` as keyof MarkRecord] as number) + (m[`co${i+1}_16m` as keyof MarkRecord] as number);
                                  return (
                                    <td key={i} className={`px-4 py-5 text-center font-black text-sm ${score < 12 ? 'text-rose-500' : 'text-slate-500'}`}>
                                      {score}
                                    </td>
                                  );
                                })}
                                <td className="px-8 py-5 text-right font-black text-blue-600 italic text-base">{m.total}</td>
                              </tr>
                            ))}
                            {analytics.marks.length === 0 && (
                              <tr>
                                <td colSpan={analytics.subject.coCount + 2} className="p-20 text-center">
                                  <Info size={40} className="mx-auto text-slate-100 mb-4" />
                                  <p className="text-slate-300 font-bold text-sm uppercase italic tracking-widest">Awaiting Identity-Mark Pairings</p>
                                </td>
                              </tr>
                            )}
                        </tbody>
                      </table>
                   </div>
                </div>

                <div className="bg-white rounded-[3rem] border border-slate-200 shadow-sm overflow-hidden flex flex-col h-[550px]">
                   <div className="p-8 bg-rose-50 border-b border-rose-100 sticky top-0 z-10">
                      <h3 className="font-black text-rose-800 text-sm uppercase tracking-widest flex items-center gap-2 italic"><AlertCircle size={18} /> Remediation Queue</h3>
                      <p className="text-[10px] font-bold text-rose-400 uppercase tracking-widest">Below 60% threshold</p>
                   </div>
                   <div className="p-8 overflow-y-auto flex-1 space-y-8 custom-scrollbar">
                      {(Object.entries(analytics.remediationList) as [string, any[]][]).map(([co, students]) => (
                        <div key={co} className="space-y-4">
                           <div className="flex items-center gap-3">
                             <div className="px-3 py-1 bg-slate-100 rounded-lg text-[10px] font-black text-slate-500 uppercase tracking-widest">{co}</div>
                             <p className="text-xs font-black text-slate-800 truncate italic">{analytics.subject.coDescriptions?.[co] || 'Unmapped Domain'}</p>
                           </div>
                           <div className="grid grid-cols-1 gap-3">
                             {students.length > 0 ? students.map((s, idx) => (
                               <div key={idx} className="flex items-center justify-between p-5 bg-white border border-slate-100 rounded-[1.8rem] hover:border-rose-200 transition-all hover:shadow-md group">
                                  <div className="flex items-center gap-4">
                                    <div className="w-10 h-10 rounded-2xl bg-slate-50 flex items-center justify-center text-slate-400 group-hover:bg-rose-50 group-hover:text-rose-500 transition-colors"><UserMinus size={16} /></div>
                                    <div>
                                      <p className="text-sm font-black text-slate-800">{s.student}</p>
                                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter">{s.roll}</p>
                                    </div>
                                  </div>
                                  <div className="text-right">
                                    <span className="text-xs font-black text-rose-600">{s.score}/20</span>
                                    <p className="text-[9px] font-black text-rose-400 uppercase tracking-tighter">Gap Detected</p>
                                  </div>
                               </div>
                             )) : (
                               <div className="flex items-center gap-3 text-emerald-500 p-5 bg-emerald-50/50 rounded-[1.8rem] border border-emerald-100">
                                 <CheckCircle2 size={20} />
                                 <span className="text-[10px] font-black uppercase tracking-widest">Mastery threshold satisfied for this domain</span>
                               </div>
                             )}
                           </div>
                        </div>
                      ))}
                   </div>
                </div>
             </div>

            {/* Articulation matrix + SHAP contributions */}
            <div className="space-y-8">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <ArticulationMatrix
                  coCount={analytics.subject.coCount}
                  initialMatrix={artMatrix ?? undefined}
                  poCount={artMatrix ? artMatrix.length : undefined}
                  onChange={(m) => { setArtMatrix(m); if(!m[selectedPO]) setSelectedPO(0); }}
                />

                <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider">PO Contribution Viewer</h3>
                    <div className="flex items-center gap-3">
                      <label className="text-xs font-black text-slate-400 uppercase">Select PO</label>
                      <select value={selectedPO} onChange={e => setSelectedPO(Number(e.target.value))} className="bg-slate-50 border rounded-md px-3 py-2 text-sm font-black">
                        {Array.from({ length: (artMatrix ? artMatrix.length : 12) }).map((_, i) => (
                          <option key={i} value={i}>PO{i+1}</option>
                        ))}
                      </select>
                      <button onClick={async () => {
                        if (!selectedSubjectId) return;
                        const matrixToSave = artMatrix ?? Array.from({ length: 12 }, () => Array.from({ length: analytics.subject.coCount }, () => 0));
                        try {
                          await api.saveArticulationMatrix({ subjectId: selectedSubjectId, matrix: matrixToSave, facultyId: user.id, updatedAt: new Date().toISOString() });
                          setUploadStatus({ type: 'success', msg: 'Articulation matrix saved.' });
                        } catch (err: any) {
                          setUploadStatus({ type: 'error', msg: `Failed to save: ${err.message || err}` });
                        }
                      }} className="ml-3 px-3 py-2 bg-blue-600 text-white rounded-md text-xs font-black">Save Matrix</button>
                    </div>
                  </div>

                  {/* compute co arrays */}
                  {(() => {
                    const coNames = analytics.coAttainment.map(c => c.name);
                    const coValues = analytics.coAttainment.map(c => c.value);
                    const levels = artMatrix && artMatrix[selectedPO] ? artMatrix[selectedPO] : Array.from({ length: analytics.subject.coCount }, () => 0);
                    return (
                      <ShapContributionChart coNames={coNames} coValues={coValues} levels={levels} poName={`PO${selectedPO+1}`} />
                    );
                  })()}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {showAiPanel && (
        <div className="w-[500px] bg-white shadow-3xl shrink-0 flex flex-col animate-in slide-in-from-right-full duration-700 border-l border-slate-200 relative overflow-hidden">
          <div className="absolute -top-32 -right-32 w-80 h-80 bg-blue-50 rounded-full opacity-40 blur-3xl"></div>
          <button onClick={() => setShowAiPanel(false)} className="absolute top-10 right-10 text-slate-300 hover:text-slate-600 transition-all z-20"><X size={28} /></button>
          
          <div className="p-12 space-y-12 flex-1 overflow-y-auto relative z-10 custom-scrollbar">
             <div className="space-y-6">
                <div className="w-16 h-16 bg-blue-600 rounded-[1.8rem] flex items-center justify-center text-white shadow-2xl shadow-blue-200 animate-pulse"><Sparkles size={32} /></div>
                <div>
                  <h2 className="text-3xl font-black text-slate-900 italic tracking-tight mb-2">Neural Hub</h2>
                  <div className="flex items-center gap-3">
                    <div className="w-2 h-2 bg-emerald-500 rounded-full animate-ping"></div>
                    <p className="text-[10px] font-black text-blue-600 uppercase tracking-[0.4em]">XAI Synthesis Engine Active</p>
                  </div>
                </div>
             </div>

             <div className="space-y-10">
                {isAiLoading ? (
                  <div className="py-32 flex flex-col items-center justify-center text-center space-y-10">
                     <div className="relative">
                        <div className="w-28 h-28 border-4 border-slate-50 border-t-blue-600 rounded-full animate-spin"></div>
                        <BrainCircuit size={40} className="absolute inset-0 m-auto text-blue-600 animate-pulse" />
                     </div>
                     <p className="text-slate-900 font-black text-sm uppercase tracking-[0.3em] animate-pulse italic">Aggregating Outcome Vectors...</p>
                  </div>
                ) : aiInsight ? (
                  <div className="space-y-10 animate-in fade-in slide-in-from-bottom-8 duration-700">
                    <div className="bg-blue-50/40 border border-blue-100 rounded-[3rem] p-10 backdrop-blur-xl shadow-sm">
                       <div className="mb-12 flex items-center gap-4 text-blue-600">
                          <Lightbulb size={28} className="animate-bounce" />
                          <span className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-800 italic">Pedagogical Remediation Plan</span>
                       </div>
                       
                       <div className="space-y-8 prose prose-slate prose-sm max-w-none shadow-sm">
                          {(aiInsight || "").split('\n\n').map((block, i) => {
                             if (block.startsWith('#') || block.startsWith('**')) {
                               return <h3 key={i} className="text-lg font-black text-slate-900 italic border-b-2 border-blue-100 pb-3 mt-10 first:mt-0 tracking-tight">{block.replace(/[#*]/g, '').trim()}</h3>;
                             }
                             return (
                               <div key={i} className="flex gap-5 group">
                                  <div className="mt-2 shrink-0"><div className="w-2.5 h-2.5 rounded-full bg-blue-600 group-hover:scale-125 transition-transform"></div></div>
                                  <p className="text-slate-700 font-bold leading-relaxed text-sm tracking-wide">{block.replace(/[*-]/g, '').trim()}</p>
                               </div>
                             );
                          })}
                       </div>
                    </div>
                    <div className="p-10 bg-slate-900 rounded-[2.5rem] flex items-start gap-5 shadow-2xl">
                       <Sparkles size={24} className="text-blue-400 shrink-0" />
                       <p className="text-[11px] font-black text-blue-100 uppercase leading-relaxed tracking-widest italic">
                         Strategic Directive: Prioritize identified deficient segments immediately to stabilize longitudinal academic attainment.
                       </p>
                    </div>
                  </div>
                ) : (
                  <div className="py-24 text-center space-y-8">
                    <TrendingDown className="mx-auto text-slate-100" size={80} />
                    <p className="text-slate-400 text-sm font-black italic uppercase tracking-[0.3em]">Initialize a knowledge sector analysis</p>
                  </div>
                )}
             </div>
          </div>

          <div className="p-10 border-t border-slate-50 bg-white/80 backdrop-blur-md">
             <button onClick={generateAIStrategy} disabled={isAiLoading} className="w-full py-6 bg-blue-600 text-white rounded-[2.5rem] font-black flex items-center justify-center gap-3 shadow-2xl shadow-blue-100 hover:bg-blue-700 transition-all disabled:opacity-50">
                {isAiLoading ? <Loader2 className="animate-spin" size={24}/> : <Sparkles size={24} />}
                {isAiLoading ? 'Synthesizing...' : 'Regenerate Interventions'}
             </button>
          </div>
        </div>
      )}

      {showSubjectForm && (
        <div className="fixed inset-0 bg-slate-900/90 backdrop-blur-2xl flex items-center justify-center z-50 p-6 overflow-y-auto">
          <div className="bg-white w-full max-w-2xl rounded-[4rem] p-12 shadow-3xl my-auto animate-in zoom-in-95 duration-400">
             <div className="flex justify-between items-start mb-10">
               <div>
                  <h2 className="text-3xl font-black text-slate-900 italic tracking-tight">{editSubjectId ? 'Update Taxonomy' : 'Configure Knowledge Node'}</h2>
                  <p className="text-slate-400 text-[10px] font-black uppercase tracking-[0.4em] mt-3 flex items-center gap-2">
                    <Building2 size={12}/> {user.department} • {filterYear} • {filterSem}
                  </p>
               </div>
               <button onClick={() => setShowSubjectForm(false)} className="p-4 bg-slate-50 rounded-[2rem] text-slate-300 hover:text-slate-600 transition-all"><X size={24} /></button>
             </div>
             
             <form onSubmit={handleSaveSubject} className="space-y-8">
               <div className="grid grid-cols-2 gap-8">
                  <div className="space-y-2">
                     <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Registry Code</label>
                     <input required className="w-full bg-slate-50 border-2 border-slate-100 rounded-[1.8rem] px-7 py-5 text-sm font-black uppercase placeholder-slate-200 outline-none focus:border-blue-500 transition-all" placeholder="e.g. CS8401" value={subjectFormData.code} onChange={e => setSubjectFormData({...subjectFormData, code: e.target.value})} />
                  </div>
                  <div className="space-y-2">
                     <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Knowledge Title</label>
                     <input required className="w-full bg-slate-50 border-2 border-slate-100 rounded-[1.8rem] px-7 py-5 text-sm font-black placeholder-slate-200 outline-none focus:border-blue-500 transition-all" placeholder="e.g. Operating Systems" value={subjectFormData.name} onChange={e => setSubjectFormData({...subjectFormData, name: e.target.value})} />
                  </div>
               </div>

               <div className="grid grid-cols-2 gap-8">
                  <div className="space-y-2">
                     <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Knowledge Modules</label>
                     <select className="w-full bg-slate-50 border-2 border-slate-100 rounded-[1.8rem] px-7 py-5 text-sm font-black outline-none focus:border-blue-500 transition-all cursor-pointer" value={subjectFormData.coCount} onChange={e => setSubjectFormData({...subjectFormData, coCount: Number(e.target.value)})}>
                        {[1,2,3,4,5].map(v => <option key={v} value={v}>{v} Module{v>1?'s':''} Active</option>)}
                     </select>
                  </div>
                  <div className="space-y-2">
                     <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Class Segment</label>
                     <input required className="w-full bg-slate-50 border-2 border-slate-100 rounded-[1.8rem] px-7 py-5 text-sm font-black placeholder-slate-200 outline-none focus:border-blue-500 transition-all" placeholder="e.g. Section A" value={subjectFormData.className} onChange={e => setSubjectFormData({...subjectFormData, className: e.target.value})} />
                  </div>
               </div>

               <div className="space-y-6 pt-10 border-t border-slate-50">
                  <h4 className="text-[11px] font-black text-slate-400 uppercase tracking-[0.5em] mb-4 italic">Outcome Taxonomy Definitions</h4>
                  <div className="grid grid-cols-1 gap-5 max-h-[300px] overflow-y-auto pr-4 custom-scrollbar">
                     {[1,2,3,4,5].map(i => (
                        <div key={i} className={`flex items-center gap-5 transition-all duration-300 ${i > subjectFormData.coCount ? 'opacity-10 grayscale pointer-events-none' : ''}`}>
                           <div className="w-14 h-14 bg-slate-50 rounded-[1.5rem] flex items-center justify-center text-[10px] font-black text-slate-400 border border-slate-100 shrink-0">CO{i}</div>
                           <input 
                             className="flex-1 bg-slate-50 border-2 border-slate-100 rounded-[1.8rem] px-6 py-5 text-xs font-black outline-none focus:border-blue-500 placeholder-slate-200 transition-all"
                             placeholder={`Core domain for module ${i}...`}
                             value={subjectFormData.coDescriptions[`CO${i}` as keyof typeof subjectFormData.coDescriptions]}
                             onChange={e => setSubjectFormData({
                               ...subjectFormData, 
                               coDescriptions: {...subjectFormData.coDescriptions, [`CO${i}`]: e.target.value}
                             })}
                           />
                        </div>
                     ))}
                  </div>
               </div>

               <button type="submit" className="w-full py-6 bg-blue-600 text-white rounded-[2.5rem] font-black flex items-center justify-center gap-3 shadow-2xl shadow-blue-100 mt-10 group transition-all hover:bg-blue-700">
                  <Save size={24} className="group-hover:scale-110 transition-transform" /> {editSubjectId ? 'Commit Taxonomy Update' : 'Initialize Knowledge Segment'}
               </button>
             </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default FacultyDashboard;
