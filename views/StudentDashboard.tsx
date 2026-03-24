
import React, { useState, useMemo, useEffect } from 'react';
import { api } from '../api';
import { User, MarkRecord, Subject, AcademicSession } from '../types';
import { GoogleGenAI } from '@google/genai';
import { 
  GraduationCap, Award, BrainCircuit, Target, Sparkles, 
  ArrowRight, TrendingUp, History, Loader2, 
  Lightbulb, Calendar, BookOpen, Layers, Zap, CheckCircle2, ChevronRight,
  Database
} from 'lucide-react';
import { LineChart, Line, Tooltip, ResponsiveContainer, XAxis } from 'recharts';
import { ShapContributionChart } from '../components/Charts';

interface StudentDashboardProps {
  student: User;
}

const StudentDashboard: React.FC<StudentDashboardProps> = ({ student }) => {
  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(null);
  const [filterYear, setFilterYear] = useState('1st Year');
  const [filterSem, setFilterSem] = useState('1st Sem');
  
  const [allSubjects, setAllSubjects] = useState<Subject[]>([]);
  const [allMarks, setAllMarks] = useState<MarkRecord[]>([]);
  const [sessions, setSessions] = useState<AcademicSession[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // AI Insights States
  const [aiInsight, setAiInsight] = useState<string | null>(null);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [artMatrix, setArtMatrix] = useState<number[][] | null>(null);
  const [selectedPO, setSelectedPO] = useState<number>(0);
  const [showWhatIf, setShowWhatIf] = useState<boolean>(false);
  const [simulatedCoValues, setSimulatedCoValues] = useState<number[] | null>(null);

  useEffect(() => {
    fetchInitialData();
  }, []);

  const fetchInitialData = async () => {
    setIsLoading(true);
    try {
      const [subj_res, marks_res, sess_res] = await Promise.all([
        api.getSubjects(),
        api.getMarks({ rollNo: student.rollNo }),
        api.getSessions()
      ]);
      setAllSubjects(subj_res);
      setAllMarks(marks_res);
      setSessions(sess_res);
    } catch (err) {
      console.error("Cloud Fetch Error:", err);
    } finally {
      setIsLoading(false);
    }
  };

  const studentMarks = useMemo(() => allMarks, [allMarks]);

  const filteredSubjects = useMemo(() => {
    return studentMarks
      .map(m => allSubjects.find(s => s.id === m.subjectId))
      .filter((s): s is Subject => 
        !!s && s.year === filterYear && s.semester === filterSem
      );
  }, [studentMarks, allSubjects, filterYear, filterSem]);

  const historyTrend = useMemo(() => {
    return sessions.map(s => {
      const sessionMarks = studentMarks.filter(m => m.sessionId === s.id);
      const avg = sessionMarks.length > 0 ? sessionMarks.reduce((acc, curr) => acc + curr.total, 0) / sessionMarks.length : 0;
      return { name: s.name, value: Math.round(avg) };
    }).filter(h => h.value > 0);
  }, [sessions, studentMarks]);

  const analysis = useMemo(() => {
    if (!selectedSubjectId) return null;
    const subject = filteredSubjects.find(s => s.id === selectedSubjectId);
    const marks = studentMarks.find(m => m.subjectId === selectedSubjectId);
    if (!marks || !subject) return null;

    const insights = [];
    const coCount = subject.coCount || 5;

    for (let i = 1; i <= coCount; i++) {
      const current = (marks[`co${i}_2m` as keyof MarkRecord] as number) + (marks[`co${i}_16m` as keyof MarkRecord] as number);
      const threshold = 12; // 60% of 20
      const isMastered = current >= threshold;

      insights.push({
        co: `CO${i}`,
        topic: subject.coDescriptions?.[`CO${i}`] || 'Unmapped Module',
        score: current,
        attainment: Math.round((current / 20) * 100),
        isMastered
      });
    }

    return { insights, total: marks.total, subject };
  }, [selectedSubjectId, studentMarks, filteredSubjects]);

  // load articulation matrix for selected subject so we can compute SHAP-like student contributions
  useEffect(() => {
    const load = async () => {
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
    load();
  }, [selectedSubjectId]);

  // helpers: compute PO attainment percent and projected aggregate total from CO % values
  const computePOAttainment = (levels: number[], coVals: number[]) => {
    if (!levels || levels.length === 0) return 0;
    const contributions = coVals.map((v, i) => (levels[i] || 0) * (v || 0));
    const total = contributions.reduce((s, c) => s + c, 0);
    const maxPossible = levels.reduce((s, l) => s + (l * 100), 0) || 1;
    return Math.round((total / maxPossible) * 100);
  };

  const computeProjectedTotal = (coVals: number[]) => {
    // convert CO percent -> score out of 20 and sum
    return coVals.reduce((s, v) => s + Math.round((v || 0) / 100 * 20), 0);
  };

  const generateGrowthStrategy = async () => {
    if (!analysis) return;
    setIsAiLoading(true);
    setAiInsight(null);

    try {
      const apiKey = process.env.API_KEY;
      if (!apiKey || apiKey === "PLACEHOLDER_API_KEY" || apiKey === "") {
        throw new Error("API_KEY environment variable is missing or invalid. Check your .env setup.");
      }

      const ai = new GoogleGenAI({ apiKey });
      const prompt = `
TASK: Mastery roadmap for ${student.name} (${student.rollNo}) — ${analysis.subject.name}.

DATA:
${analysis.insights.map(i => `- ${i.co}: ${i.score}/20 (${i.attainment}%)`).join('\n')}

FORMAT (STRICT, concise):

### NEURAL ANALYSIS
- <Key gaps>

### ACTION PLAN
- <Step 1>
- <Step 2>
- <Step 3>
- <Step 4>

Rules: ≤10 words per bullet. No intro or extra text. Markdown only.
`;

      // FIXED: Using string 'contents' and 'gemini-3-flash-preview' model
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: prompt
      });
      
      const generatedText = response.text;
      if (!generatedText) throw new Error("Empty AI response content.");
      setAiInsight(generatedText);
    } catch (err: any) {
      console.error("Growth Strategy AI Error:", err);
      setAiInsight(`Neural Synchronization Error: Could not connect to the cloud engine. Details: ${err.message || 'Check connection.'}`);
    } finally {
      setIsAiLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="h-screen w-full flex flex-col items-center justify-center bg-slate-50">
        <Loader2 className="animate-spin text-blue-600 mb-6" size={56} />
        <div className="text-center space-y-2">
           <p className="text-slate-900 font-black text-sm uppercase tracking-[0.4em] italic">Syncing Performance Cloud</p>
           <p className="text-slate-400 font-bold text-[10px] uppercase">Retrieving Identity Vectors...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="sticky top-0 z-40 w-full bg-white/80 backdrop-blur-xl border-b border-slate-200 p-6 px-10">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-6">
            <div className="w-16 h-16 bg-gradient-to-br from-blue-600 to-indigo-700 rounded-3xl flex items-center justify-center text-white shadow-xl shadow-blue-200">
              <GraduationCap size={32} />
            </div>
            <div>
              <h1 className="text-2xl font-black text-slate-900 tracking-tight italic leading-tight">{student.name}</h1>
              <div className="flex items-center gap-3 text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1">
                <span className="bg-slate-100 px-2 py-0.5 rounded-lg text-slate-600">{student.rollNo}</span>
                <span className={`flex items-center gap-1 ${api.isCloudMode() ? 'text-emerald-500' : 'text-amber-500'}`}>
                  <Database size={10} /> {api.isCloudMode() ? 'Live MongoDB' : 'Sandbox Mode'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4 bg-slate-50 p-2 rounded-3xl border border-slate-200 shadow-inner">
            <div className="flex items-center gap-2 px-4 py-2 bg-white rounded-2xl shadow-sm border border-slate-100">
              <Calendar size={14} className="text-blue-600" />
              <select value={filterYear} onChange={e => {setFilterYear(e.target.value); setSelectedSubjectId(null); setAiInsight(null);}} className="bg-transparent text-xs font-black text-slate-700 uppercase outline-none cursor-pointer">
                <option>1st Year</option><option>2nd Year</option><option>3rd Year</option><option>4th Year</option>
              </select>
            </div>
            <div className="flex items-center gap-2 px-4 py-2 bg-white rounded-2xl shadow-sm border border-slate-100">
              <Layers size={14} className="text-blue-600" />
              <select value={filterSem} onChange={e => {setFilterSem(e.target.value); setSelectedSubjectId(null); setAiInsight(null);}} className="bg-transparent text-xs font-black text-slate-700 uppercase outline-none cursor-pointer">
                {['1st Sem', '2nd Sem', '3rd Sem', '4th Sem', '5th Sem', '6th Sem', '7th Sem', '8th Sem'].map(sem => <option key={sem}>{sem}</option>)}
              </select>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl mx-auto w-full p-10 grid grid-cols-1 lg:grid-cols-12 gap-10">
        <aside className="lg:col-span-4 space-y-8">
          <div className="bg-white rounded-[3rem] p-8 border border-slate-200 shadow-sm">
            <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.4em] mb-8 px-4 italic">Registry Map</h3>
            <div className="space-y-4">
              {filteredSubjects.map((s) => (
                <button 
                  key={s.id} 
                  onClick={() => {setSelectedSubjectId(s.id); setAiInsight(null);}} 
                  className={`w-full p-6 rounded-[2rem] border-2 transition-all duration-300 text-left flex items-center justify-between group ${selectedSubjectId === s.id ? 'bg-slate-900 border-slate-900 text-white shadow-2xl scale-[1.03]' : 'bg-slate-50 border-transparent hover:border-blue-200 text-slate-600'}`}
                >
                  <div className="overflow-hidden">
                    <p className={`text-[9px] font-black uppercase mb-1 tracking-widest ${selectedSubjectId === s.id ? 'text-blue-400' : 'text-slate-400'}`}>{s.code}</p>
                    <p className="font-black text-base truncate leading-tight">{s.name}</p>
                  </div>
                  <ChevronRight size={16} className={`${selectedSubjectId === s.id ? 'text-blue-400' : 'text-slate-300'}`} />
                </button>
              ))}
              {filteredSubjects.length === 0 && (
                <div className="py-20 text-center space-y-4 bg-slate-50 rounded-[2.5rem] border border-dashed border-slate-200">
                  <BookOpen size={40} className="mx-auto text-slate-200" />
                  <p className="text-xs font-black text-slate-300 uppercase italic tracking-widest px-10 leading-relaxed">No Cloud Records Found</p>
                </div>
              )}
            </div>
          </div>
        </aside>

        <div className="lg:col-span-8 space-y-10">
          {selectedSubjectId && analysis ? (
            <div className="space-y-10 animate-in slide-in-from-bottom-10 duration-700">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                <div className="md:col-span-2 bg-white rounded-[3.5rem] p-12 border border-slate-200 shadow-sm relative">
                  <h3 className="text-[11px] font-black text-slate-400 uppercase tracking-[0.4em] mb-12 italic">Module Mastery index</h3>
                  <div className="space-y-10">
                    {analysis.insights.map(item => (
                      <div key={item.co}>
                        <div className="flex justify-between items-end mb-4">
                          <h4 className="font-black text-slate-800 text-lg flex items-center gap-3">
                             <span className={`w-2 h-2 rounded-full ${item.isMastered ? 'bg-emerald-500' : 'bg-rose-500'}`}></span>
                             {item.co} <span className="text-[10px] text-slate-400 font-bold uppercase">{item.topic}</span>
                          </h4>
                          <p className="text-2xl font-black text-slate-900 italic">{item.attainment}%</p>
                        </div>
                        <div className="h-2 bg-slate-50 rounded-full overflow-hidden border border-slate-100">
                           <div className={`h-full transition-all duration-1000 ${item.isMastered ? 'bg-emerald-500' : 'bg-rose-500'}`} style={{ width: `${item.attainment}%` }}></div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-slate-900 rounded-[3.5rem] p-12 flex flex-col items-center justify-center text-center text-white shadow-2xl relative border border-slate-800">
                   <Target size={48} className="text-blue-500 mb-8" />
                   <h2 className="text-8xl font-black italic tracking-tighter mb-4">{analysis.total}</h2>
                   <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest">Aggregate Achievement</p>
                </div>
              </div>

              {/* SHAP contributions for student: uses subject's articulation mapping to explain which COs drive the selected PO for this student */}
              <div className="bg-white rounded-[3.5rem] p-12 border border-slate-200 shadow-sm">
                <div className="flex items-center justify-between mb-8">
                  <h4 className="text-2xl font-black text-slate-900 italic tracking-tight flex items-center gap-4"><Sparkles size={20} /> Personalized SHAP — PO view</h4>
                  <div className="flex items-center gap-3">
                    <label className="text-xs font-black text-slate-400 uppercase">PO</label>
                    <select value={selectedPO} onChange={e => setSelectedPO(Number(e.target.value))} className="bg-slate-50 border rounded-md px-3 py-2 text-sm font-black">
                      {Array.from({ length: (artMatrix ? artMatrix.length : 12) }).map((_, i) => (
                        <option key={i} value={i}>PO{i+1}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {analysis ? (
                  <div>
                    <div className="flex items-center justify-between mb-6">
                      <div className="flex items-center gap-3">
                        <button onClick={() => setShowWhatIf(s => !s)} className={`px-4 py-2 rounded-lg font-black text-xs ${showWhatIf ? 'bg-blue-600 text-white' : 'bg-slate-50 text-slate-600'}`}>{showWhatIf ? 'Exit What‑If' : 'What‑If Simulator'}</button>
                        <button onClick={() => setSimulatedCoValues(null)} className="px-3 py-2 rounded-lg bg-slate-50 text-slate-600 text-xs font-black">Reset</button>
                      </div>
                      <div className="text-sm text-slate-500 font-black">Simulate CO improvements and preview projected PO attainment</div>
                    </div>

                    {showWhatIf && (
                      <div className="mb-6 grid grid-cols-1 gap-4">
                        {(analysis.insights || []).map((ins, idx) => (
                          <div key={ins.co} className="flex items-center gap-4">
                            <div className="w-20 text-xs font-black text-slate-600">{ins.co}</div>
                            <input type="range" min={0} max={100} step={1} value={simulatedCoValues ? simulatedCoValues[idx] ?? ins.attainment : ins.attainment} onChange={e => {
                              const next = (simulatedCoValues ? [...simulatedCoValues] : analysis.insights.map(i => i.attainment));
                              next[idx] = Number(e.target.value);
                              setSimulatedCoValues(next);
                            }} className="flex-1" />
                            <div className="w-14 text-right font-black text-sm">{simulatedCoValues ? simulatedCoValues[idx] ?? ins.attainment : ins.attainment}%</div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* summary: show old vs simulated (not saved) */}
                    {(() => {
                      const currentCoVals = analysis.insights.map(i => i.attainment);
                      const simVals = simulatedCoValues ?? currentCoVals;
                      const levels = artMatrix ? (artMatrix[selectedPO] ?? Array.from({ length: analysis.insights.length }, () => 0)) : Array.from({ length: analysis.insights.length }, () => 0);
                      const currentPO = computePOAttainment(levels, currentCoVals);
                      const newPO = computePOAttainment(levels, simVals);
                      const currentTotal = analysis.total;
                      const newTotal = computeProjectedTotal(simVals);
                      const poDelta = newPO - currentPO;
                      const totalDelta = newTotal - currentTotal;
                      return (
                        <div className="mb-6 flex gap-4 items-center">
                          <div className="p-4 bg-slate-50 rounded-lg border w-1/2">
                            <div className="text-[10px] font-black text-slate-400 uppercase">PO Attainment</div>
                            <div className="mt-2 font-black text-lg flex items-baseline justify-between">
                              <div>{currentPO}%</div>
                              <div className="text-blue-600">{newPO}%</div>
                              <div className={`${poDelta > 0 ? 'text-emerald-600' : 'text-rose-500'} text-sm font-black`}>{poDelta > 0 ? `+${poDelta}%` : `${poDelta}%`}</div>
                            </div>
                          </div>

                          <div className="p-4 bg-slate-50 rounded-lg border w-1/2">
                            <div className="text-[10px] font-black text-slate-400 uppercase">Aggregate Total</div>
                            <div className="mt-2 font-black text-lg flex items-baseline justify-between">
                              <div>{currentTotal}</div>
                              <div className="text-blue-600">{newTotal}</div>
                              <div className={`${totalDelta > 0 ? 'text-emerald-600' : 'text-rose-500'} text-sm font-black`}>{totalDelta > 0 ? `+${totalDelta}` : `${totalDelta}`}</div>
                            </div>
                          </div>
                        </div>
                      );
                    })()}

                    {artMatrix ? (
                      <ShapContributionChart
                        coNames={analysis.insights.map(i => i.co)}
                        coValues={simulatedCoValues ?? analysis.insights.map(i => i.attainment)}
                        levels={artMatrix[selectedPO] ?? Array.from({ length: analysis.insights.length }, () => 0)}
                        poName={`PO${selectedPO+1}`}
                      />
                    ) : (
                      <div className="py-12 text-center text-slate-400">No articulation mapping found for this subject. Ask your faculty to map CO→PO.</div>
                    )}
                  </div>
                ) : (
                  <div className="py-12 text-center text-slate-300">Select a subject to view personalized SHAP contributions.</div>
                )}
              </div>

              <div className="bg-white rounded-[3.5rem] p-12 border border-slate-200 shadow-sm">
                <div className="flex justify-between items-center mb-12">
                   <h4 className="text-2xl font-black text-slate-900 italic tracking-tight flex items-center gap-4">
                     <span className="w-12 h-12 bg-blue-600 rounded-2xl flex items-center justify-center text-white shadow-xl"><Sparkles size={24} /></span> Neural Growth Roadmap
                   </h4>
                   {!aiInsight && !isAiLoading && (
                     <button onClick={generateGrowthStrategy} className="px-8 py-4 bg-blue-600 text-white rounded-2xl font-black text-sm uppercase tracking-widest shadow-xl shadow-blue-100 hover:scale-105 transition-all">Synthesize Path</button>
                   )}
                </div>

                {isAiLoading ? (
                  <div className="py-20 flex flex-col items-center justify-center animate-pulse">
                    <Loader2 className="animate-spin text-blue-600 mb-6" size={48} />
                    <p className="text-slate-400 text-xs font-black uppercase tracking-widest">Generating Insight Vectors...</p>
                  </div>
                ) : aiInsight ? (
                  <div className="bg-blue-50/30 border border-blue-100 rounded-[2.5rem] p-10 prose prose-slate prose-sm max-w-none shadow-sm">
                    {(aiInsight || "").split('\n').map((line, i) => (
                      <p key={i} className="text-slate-700 font-bold mb-4 last:mb-0 leading-relaxed italic">{line.replace(/^[*#-]\s*/, '')}</p>
                    ))}
                  </div>
                ) : (
                  <div className="py-24 text-center border-2 border-dashed border-slate-100 rounded-[3rem]">
                    <p className="text-slate-300 text-sm font-black italic uppercase tracking-[0.3em]">Initialize a sector for suggestions</p>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="h-full min-h-[500px] bg-white border border-slate-100 rounded-[5rem] flex flex-col items-center justify-center text-center p-24 shadow-sm relative overflow-hidden">
               <div className="absolute -top-40 -left-40 w-96 h-96 bg-blue-50/20 rounded-full blur-3xl"></div>
               <BrainCircuit size={80} className="text-slate-100 mb-8" />
               <h2 className="text-4xl font-black text-slate-900 mb-6 tracking-tighter italic">Panoramic Standby</h2>
               <p className="text-slate-400 font-bold text-xl leading-relaxed italic">Select a knowledge sector to begin performance synthesis from MongoDB cluster.</p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

export default StudentDashboard;
