
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { api } from '../api';
import { UserRole, Subject, User, AcademicSession, MarkRecord } from '../types';
import { 
  Users, GraduationCap, BookOpen, Building2, LayoutGrid, 
  Target, TrendingUp, Plus, Trash2, Hash, Loader2, 
  UsersRound, UserMinus, UserCheck, Calendar, Layers,
  BarChart3, PieChart, Activity, X, Database, CheckCircle2, 
  Settings2, CloudOff, Cloud, Link2, Key, Terminal, ShieldCheck,
  AlertTriangle, Download, FileText, Award, TrendingDown
} from 'lucide-react';
import { AttainmentBarChart } from '../components/Charts';
import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';

interface AdminDashboardProps {
  activeTab: string;
}

// Utility: Detect weak subjects (below 60% average)
const detectWeakSubjects = (subjects: Subject[], marks: MarkRecord[]) => {
  return subjects.map(subject => {
    const subjectMarks = marks.filter(m => m.subjectId === subject.id);
    const maxPossible = (subject.coCount || 5) * 20;

    const avgRaw = subjectMarks.length > 0
      ? subjectMarks.reduce((acc, m) => acc + m.total, 0) / subjectMarks.length
      : 0;

    const percentage = maxPossible > 0 ? (avgRaw / maxPossible) * 100 : 0;
    const normalized = Math.min(100, Math.round(percentage));

    return {
      ...subject,
      average: normalized,
      isWeak: normalized < 60,
      studentCount: subjectMarks.length
    };
  });
};

// Utility: Calculate faculty performance metrics
const calculateFacultyMetrics = (facultyList: User[], subjects: Subject[], marks: MarkRecord[]) => {
  return facultyList.map(faculty => {
    const taughtSubjects = subjects.filter(s => s.facultyId === faculty.id);
    const taughtSubjectIds = taughtSubjects.map(s => s.id);
    const relevantMarks = marks.filter(m => taughtSubjectIds.includes(m.subjectId));
    
    const percentages = relevantMarks.map(m => {
      const subject = subjects.find(s => s.id === m.subjectId);
      const maxPossible = (subject?.coCount || 5) * 20;
      return maxPossible > 0 ? (m.total / maxPossible) * 100 : 0;
    });
    const avgMarks = percentages.length > 0
      ? Math.round(percentages.reduce((acc, p) => acc + p, 0) / percentages.length)
      : 0;
    
    const passCount = relevantMarks.filter(m => {
      const subject = subjects.find(s => s.id === m.subjectId);
      const maxPossible = (subject?.coCount || 5) * 20;
    }).length;

    const passPercentage = relevantMarks.length > 0 
      ? Math.round((passCount / relevantMarks.length) * 100)
      : 0;
    
    return {
      ...faculty,
      subjectsCount: taughtSubjects.length,
      studentsCount: relevantMarks.length,
      averageMarks: Math.min(100, avgMarks),
      passPercentage: Math.min(100, passPercentage),
      coAttainment: Math.min(100, avgMarks)
    };
  }).filter(f => f.subjectsCount > 0);
};

// Utility: Export as CSV
const exportToCSV = (data: any[], filename: string) => {
  if (!data || data.length === 0) {
    alert("No data to export");
    return;
  }
  const headers = Object.keys(data[0] || {});
  const csv = [
    headers.join(','),
    ...data.map(row => 
      headers.map(h => {
        const value = row[h];
        return typeof value === 'string' ? `"${value}"` : value;
      }).join(',')
    )
  ].join('\n');
  
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filename}.csv`;
  a.click();
  window.URL.revokeObjectURL(url);
};

const AdminDashboard: React.FC<AdminDashboardProps> = ({ activeTab }) => {
  const [sessions, setSessions] = useState<AcademicSession[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [marks, setMarks] = useState<MarkRecord[]>([]);
  const [facultyList, setFacultyList] = useState<User[]>([]);
  const [studentList, setStudentList] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showDbSettings, setShowDbSettings] = useState(false);
  const [weakSubjectsExpandId, setWeakSubjectsExpandId] = useState<string | null>(null);
  const [reportPreview, setReportPreview] = useState<{
    title: string;
    filename: string;
    columns: string[];
    rows: any[];
    isOpen: boolean;
  } | null>(null);
  const previewRef = useRef<HTMLDivElement | null>(null);

  const [filter, setFilter] = useState({ year: '1st Year', className: 'Section A', semester: '1st Sem' });

  useEffect(() => {
    if (activeTab) fetchData();
  }, [activeTab]);

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const [s_res, subj_res, marks_res, fac_res, stu_res] = await Promise.all([
        api.getSessions().catch(err => { console.error('Sessions API failed', err); return []; }),
        api.getSubjects().catch(err => { console.error('Subjects API failed', err); return []; }),
        api.getMarks().catch(err => { console.error('Marks API failed', err); return []; }),
        api.getUsersByRole(UserRole.FACULTY).catch(err => { console.error('Faculty API failed', err); return []; }),
        api.getUsersByRole(UserRole.STUDENT).catch(err => { console.error('Students API failed', err); return []; })
      ]);
      setSessions(s_res);
      setSubjects(subj_res);
      setMarks(marks_res);
      setFacultyList(fac_res);
      setStudentList(stu_res);
    } catch (error) {
      console.error("Database Connection Error:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const openReportPreview = (title: string, filename: string, columns: string[], rows: any[]) => {
    setReportPreview({ title, filename, columns, rows, isOpen: true });
  };

  const closeReportPreview = () => setReportPreview(null);

  const downloadReportCSV = () => {
    if (!reportPreview) return;
    const dataToExport = reportPreview.rows.map(row => {
      const result: Record<string, any> = {};
      reportPreview.columns.forEach(col => {
        result[col] = row[col];
      });
      return result;
    });
    exportToCSV(dataToExport, reportPreview.filename);
  };

  const downloadReportPDF = async () => {
    if (!reportPreview || !previewRef.current) return;

    const element = previewRef.current;
    const originalMaxHeight = element.style.maxHeight;
    const originalOverflow = element.style.overflow;

    // Temporarily remove height restrictions to capture full content
    element.style.maxHeight = 'none';
    element.style.overflow = 'visible';

    try {
      const canvas = await html2canvas(element, { 
        scale: 3,
        useCORS: true,
        allowTaint: true,
        scrollY: -window.scrollY,
        windowWidth: document.documentElement.scrollWidth,
        windowHeight: document.documentElement.scrollHeight
      });
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('p', 'mm', 'a4');

      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
      const pageHeight = pdf.internal.pageSize.getHeight();

      let heightLeft = pdfHeight;
      let position = 0;

      // Add first page
      pdf.addImage(imgData, 'PNG', 0, position, pdfWidth, pdfHeight);
      heightLeft -= pageHeight;

      // Add additional pages if content is taller than one page
      while (heightLeft >= 0) {
        position = heightLeft - pdfHeight;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, position, pdfWidth, pdfHeight);
        heightLeft -= pageHeight;
      }

      pdf.save(`${reportPreview.filename}.pdf`);
    } finally {
      // Restore original styles
      element.style.maxHeight = originalMaxHeight;
      element.style.overflow = originalOverflow;
    }
  };

  const currentSubjects = useMemo(() => subjects.filter(s => 
    s.year === filter.year && 
    s.className === filter.className &&
    s.semester === filter.semester
  ), [subjects, filter]);

  // Debug filter mismatch
  console.log('Subjects:', subjects.slice(0, 3), 'Filter:', filter);

  const weakSubjects = useMemo(() => 
    detectWeakSubjects(currentSubjects, marks),
    [currentSubjects, marks]
  );

  const facultyMetrics = useMemo(() =>
    calculateFacultyMetrics(facultyList, subjects, marks),
    [facultyList, subjects, marks]
  );

  const classStats = useMemo(() => {
    const filteredStudents = studentList.filter(s => 
      s.year === filter.year && (s.class === filter.className || (!s.class && filter.className === 'Section A'))
    );
    const classSubjectIds = currentSubjects.map(s => s.id);
    const relevantMarks = marks.filter(m => classSubjectIds.includes(m.subjectId));
    const percentages = relevantMarks.map(m => {
      const subject = subjects.find(s => s.id === m.subjectId);
      const maxPossible = (subject?.coCount || 5) * 20;
      return (m.total / maxPossible) * 100;
    });
    const overallAvg = percentages.length > 0 ? percentages.reduce((acc, p) => acc + p, 0) / percentages.length : 0;
    const subjectAnalysis = currentSubjects.map(s => {
      const sMarks = marks.filter(m => m.subjectId === s.id);
      const sPercentages = sMarks.map(m => {
        const maxPossible = (s.coCount || 5) * 20;
        return (m.total / maxPossible) * 100;
      });
      const avg = sPercentages.length > 0 ? sPercentages.reduce((acc, p) => acc + p, 0) / sPercentages.length : 0;
      return { name: s.code, value: Math.min(100, Math.round(avg)) };
    });

    return { studentCount: filteredStudents.length, overallAvg: Math.min(100, Math.round(overallAvg)), subjectAnalysis };
  }, [studentList, filter, currentSubjects, marks, subjects]);

  if (isLoading && activeTab === 'dashboard') {
    return (
      <div className="flex flex-col items-center justify-center h-screen bg-slate-50">
        <Loader2 className="animate-spin text-blue-600 mb-6" size={56} />
        <div className="text-center space-y-2">
           <p className="text-slate-900 font-black text-sm uppercase tracking-[0.4em] italic">Initializing Handshake</p>
           <p className="text-slate-400 font-bold text-[10px] uppercase tracking-widest">Connecting to Node.js Bridge...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-10 space-y-10 animate-in fade-in duration-700 pb-24">
      <header className="flex flex-col xl:flex-row xl:items-end justify-between gap-8 p-10 bg-white rounded-[3.5rem] border border-slate-200 shadow-xl relative overflow-hidden">
        <div className="absolute -top-20 -right-20 w-80 h-80 bg-blue-50/50 rounded-full blur-3xl -z-10"></div>
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-indigo-600 shadow-indigo-100 rounded-xl flex items-center justify-center text-white shadow-lg">
              <Terminal size={20} />
            </div>
            <h1 className="text-3xl font-black text-slate-900 tracking-tight italic">Admin Hub</h1>
          </div>
          <button onClick={() => setShowDbSettings(true)} className="flex items-center gap-2 group text-left">
            <span className="w-2 h-2 bg-emerald-500 animate-pulse rounded-full"></span>
            <p className="text-slate-500 font-bold text-[10px] uppercase tracking-widest flex flex-col gap-0.5">
              <span>Node.js Bridge Active</span>
              <span className="group-hover:text-blue-600 transition-colors">Internal Connection Configured</span>
            </p>
          </button>
        </div>

        {(activeTab === 'dashboard' || activeTab === 'analytics' || activeTab === 'faculty' || activeTab === 'reports') && (
          <div className="flex flex-wrap gap-2 bg-slate-50 p-2 rounded-3xl border border-slate-100 shadow-inner">
             {activeTab === 'dashboard' && (
               <>
                 <div className="flex items-center gap-2 px-4 py-2 bg-white rounded-2xl shadow-sm border border-slate-100">
                   <Calendar size={14} className="text-blue-600" />
                   <select className="bg-transparent text-xs font-black text-slate-700 uppercase outline-none cursor-pointer" value={filter.year} onChange={e => setFilter({...filter, year: e.target.value})}>
                     <option>1st Year</option><option>2nd Year</option><option>3rd Year</option><option>4th Year</option>
                   </select>
                 </div>
                 <div className="flex items-center gap-2 px-4 py-2 bg-white rounded-2xl shadow-sm border border-slate-100">
                   <Layers size={14} className="text-blue-600" />
                   <select className="bg-transparent text-xs font-black text-slate-700 uppercase outline-none cursor-pointer" value={filter.semester} onChange={e => setFilter({...filter, semester: e.target.value})}>
                      {['1st Sem', '2nd Sem', '3rd Sem', '4th Sem', '5th Sem', '6th Sem', '7th Sem', '8th Sem'].map(sem => <option key={sem}>{sem}</option>)}
                   </select>
                 </div>
               </>
             )}
          </div>
        )}
      </header>

      {/* Dashboard Tab */}
      {activeTab === 'dashboard' && (
        <div className="space-y-10">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
             {[
               { label: 'Class Census', value: classStats.studentCount, icon: Users, color: 'blue', desc: `Mapped to ${filter.className}` },
               { label: 'Knowledge Nodes', value: currentSubjects.length, icon: BookOpen, color: 'indigo', desc: `Segments in ${filter.semester}` },
               { label: 'Outcome Mean', value: `${classStats.overallAvg}%`, icon: Target, color: 'emerald', desc: 'Class-wide Attainment' },
               { label: 'Global Registry', value: studentList.length, icon: GraduationCap, color: 'slate', desc: 'Total Student Identities' }
             ].map((stat, i) => (
               <div key={i} className="bg-white p-10 rounded-[3rem] border border-slate-200 shadow-sm transition-all hover:scale-[1.03]">
                 <div className="w-12 h-12 bg-slate-50 text-slate-800 rounded-2xl flex items-center justify-center mb-6 border border-slate-100 shadow-sm">
                   <stat.icon size={24} />
                 </div>
                 <p className="text-slate-400 text-[10px] font-black uppercase tracking-[0.2em] mb-1">{stat.label}</p>
                 <h2 className={`text-4xl font-black text-slate-900 tracking-tighter`}>{stat.value}</h2>
                 <p className="text-[9px] font-bold text-slate-400 uppercase mt-2">{stat.desc}</p>
               </div>
             ))}
          </div>
        </div>
      )}

      {/* Analytics Tab - Subject Performance */}
      {activeTab === 'analytics' && (
        <div className="space-y-10">
          <div className="bg-gradient-to-r from-blue-50 to-cyan-50 p-8 rounded-[2.5rem] border border-blue-200">
            <div className="flex items-center gap-3 mb-4">
              <TrendingUp className="text-blue-600" size={28} />
              <h2 className="text-2xl font-black text-slate-900 italic">Subject Performance Analytics</h2>
            </div>
            <p className="text-sm text-slate-600">Monitor individual subject performance and identify areas needing improvement</p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div className="flex flex-col gap-8">
              {classStats.subjectAnalysis.length > 0 ? (
                <AttainmentBarChart data={classStats.subjectAnalysis} title="Subject Performance Metrics" />
              ) : (
                <div className="bg-white p-8 rounded-[2.5rem] border border-slate-200 text-center">
                  <p className="text-slate-600 font-bold">No subject data available</p>
                </div>
              )}
            </div>

            {/* Detailed Subject Breakdown */}
            <div className="bg-white p-8 rounded-[2.5rem] border border-slate-200 shadow-sm">
              <h3 className="text-sm font-semibold text-slate-900 uppercase tracking-wider mb-6">Detailed Subject Breakdown</h3>
              <div className="space-y-4 max-h-96 overflow-y-auto">
                {currentSubjects.length > 0 ? (
                  currentSubjects.map(subject => {
                    const subjectMarks = marks.filter(m => m.subjectId === subject.id);
                    const maxPossible = (subject.coCount || 5) * 20;
                    const percentages = subjectMarks.map(m => (m.total / maxPossible) * 100);
                    const avg = percentages.length > 0
                      ? Math.round(percentages.reduce((acc, p) => acc + p, 0) / percentages.length)
                      : 0;
                    const color = avg >= 70 ? 'emerald' : avg >= 60 ? 'blue' : 'amber';
                    return (
                      <div key={subject.id} className={`p-4 rounded-xl border border-${color}-100 bg-${color}-50`}>
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <p className={`text-sm font-bold text-${color}-900`}>{subject.code}</p>
                            <p className={`text-xs text-${color}-700 mt-1`}>{subject.name}</p>
                          </div>
                          <div className="text-right">
                            <p className={`text-2xl font-black text-${color}-600`}>{Math.min(100, avg)}%</p>
                            <p className={`text-xs font-bold text-${color}-600 mt-1`}>{subjectMarks.length} students</p>
                          </div>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <p className="text-slate-600 text-sm">No subjects found for selected filters</p>
                )}
              </div>
            </div>
          </div>

          {/* Weak Subjects Alert */}
          <div className="bg-white p-8 rounded-[2.5rem] border border-slate-200 shadow-sm">
            <div className="flex items-center gap-3 mb-6">
              <AlertTriangle className="text-amber-600" size={24} />
              <h3 className="text-sm font-semibold text-slate-900 uppercase tracking-wider">Smart Weak Subject Detection</h3>
            </div>
            <div className="space-y-3">
              {weakSubjects.filter(s => s.isWeak).length > 0 ? (
                weakSubjects.filter(s => s.isWeak).map(subject => (
                  <button
                    key={subject.id}
                    onClick={() => setWeakSubjectsExpandId(weakSubjectsExpandId === subject.id ? null : subject.id)}
                    className="w-full text-left p-4 bg-amber-50 border border-amber-200 rounded-2xl hover:bg-amber-100 transition-colors"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-bold text-amber-900">{subject.code} - {subject.name}</p>
                        <p className="text-xs text-amber-700 mt-1">Average: {subject.average}% | Students: {subject.studentCount}</p>
                      </div>
                      <TrendingDown className="text-amber-600" size={20} />
                    </div>
                    {weakSubjectsExpandId === subject.id && (
                      <div className="mt-4 pt-4 border-t border-amber-200 text-xs text-amber-700 space-y-2">
                        <p><strong>Issue:</strong> Subject performance below 60% threshold</p>
                        <p><strong>Recovery Plan:</strong> Implement remedial classes, extra tutoring sessions, and peer learning groups</p>
                        <p><strong>Action Items:</strong> Review teaching methodology, increase practice problems, conduct one-on-one sessions with struggling students</p>
                      </div>
                    )}
                  </button>
                ))
              ) : (
                <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-center">
                  <p className="text-sm font-bold text-emerald-900">✓ All subjects performing well (≥60%)</p>
                </div>
              )}
            </div>
            <button 
              onClick={() => {
                const data = weakSubjects.filter(s => s.isWeak).map(({ id, code, name, average, studentCount }) => ({
                  Subject: code,
                  Name: name,
                  Average: `${average}%`,
                  Students: studentCount
                }));
                openReportPreview('Weak Subjects Report', 'weak-subjects-report', ['Subject', 'Name', 'Average', 'Students'], data);
              }}
              className="mt-6 w-full py-3 bg-amber-600 text-white rounded-xl font-bold text-xs uppercase flex items-center justify-center gap-2 hover:bg-amber-700 transition-colors"
            >
              <Download size={16} /> Export Weak Subjects Report
            </button>
          </div>
        </div>
      )}

      {/* Faculty Performance Dashboard Tab */}
      {activeTab === 'faculty' && (
        <div className="space-y-10">
          <div className="bg-gradient-to-r from-blue-50 to-indigo-50 p-8 rounded-[2.5rem] border border-blue-200">
            <div className="flex items-center gap-3 mb-4">
              <Users className="text-blue-600" size={28} />
              <h2 className="text-2xl font-black text-slate-900 italic">Faculty Performance Dashboard</h2>
            </div>
            <p className="text-sm text-slate-600">Evaluate faculty effectiveness based on student outcomes and engagement metrics</p>
          </div>

          <div className="grid grid-cols-1 gap-6">
            {facultyMetrics.length > 0 ? (
              facultyMetrics.map((faculty) => (
                <div key={faculty.id} className="bg-white p-8 rounded-[2.5rem] border border-slate-200 shadow-sm hover:shadow-md transition-all">
                  <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6">
                    <div className="flex-1">
                      <h3 className="text-lg font-black text-slate-900 mb-2">{faculty.name}</h3>
                      <p className="text-xs text-slate-500 uppercase tracking-wider mb-4">{faculty.email}</p>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Subjects Taught</p>
                          <p className="text-2xl font-black text-blue-600 mt-1">{faculty.subjectsCount}</p>
                        </div>
                        <div>
                          <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Students Impacted</p>
                          <p className="text-2xl font-black text-indigo-600 mt-1">{faculty.studentsCount}</p>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-4 lg:border-l lg:pl-8 lg:border-slate-200">
                      <div className="text-center">
                        <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Avg Marks</p>
                        <p className={`text-3xl font-black mt-2 ${faculty.averageMarks >= 70 ? 'text-emerald-600' : faculty.averageMarks >= 60 ? 'text-blue-600' : 'text-amber-600'}`}>
                          {faculty.averageMarks}%
                        </p>
                      </div>
                      <div className="text-center">
                        <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Pass %</p>
                        <p className={`text-3xl font-black mt-2 ${faculty.passPercentage >= 80 ? 'text-emerald-600' : 'text-blue-600'}`}>
                          {faculty.passPercentage}%
                        </p>
                      </div>
                      <div className="text-center">
                        <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">CO Attainment</p>
                        <p className="text-3xl font-black text-purple-600 mt-2">{faculty.coAttainment}%</p>
                      </div>
                    </div>
                  </div>
                  
                  <div className="mt-6 pt-6 border-t border-slate-200 flex flex-wrap gap-2">
                    <span className={`px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wider ${faculty.averageMarks >= 70 ? 'bg-emerald-50 text-emerald-700' : 'bg-blue-50 text-blue-700'}`}>
                      {faculty.averageMarks >= 70 ? '⭐ High Performer' : faculty.averageMarks >= 60 ? '✓ Good Performance' : '⚠ Needs Support'}
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <div className="bg-slate-50 p-12 rounded-[2.5rem] border border-slate-200 text-center">
                <p className="text-slate-600 font-bold">No faculty data available</p>
              </div>
            )}
          </div>

          <button 
            onClick={() => {
              const data = facultyMetrics.map(f => ({
                'Faculty Name': f.name,
                'Email': f.email,
                'Subjects Count': f.subjectsCount,
                'Students Count': f.studentsCount,
                'Average Marks': `${f.averageMarks}%`,
                'Pass Percentage': `${f.passPercentage}%`,
                'CO Attainment': `${f.coAttainment}%`
              }));
              openReportPreview(
                'Faculty Performance Report',
                'faculty-performance-report',
                ['Faculty Name', 'Email', 'Subjects Count', 'Students Count', 'Average Marks', 'Pass Percentage', 'CO Attainment'],
                data
              );
            }}
            className="w-full py-4 bg-blue-600 text-white rounded-2xl font-bold text-sm uppercase flex items-center justify-center gap-2 hover:bg-blue-700 transition-colors"
          >
            <Download size={18} /> Download Faculty Performance Report
          </button>
        </div>
      )}

      {/* Reports & Accreditation Tab */}
      {activeTab === 'reports' && (
        <div className="space-y-10">
          <div className="bg-gradient-to-r from-purple-50 to-pink-50 p-8 rounded-[2.5rem] border border-purple-200">
            <div className="flex items-center gap-3 mb-4">
              <Award className="text-purple-600" size={28} />
              <h2 className="text-2xl font-black text-slate-900 italic">Accreditation Report Generator</h2>
            </div>
            <p className="text-sm text-slate-600">Auto-generate comprehensive reports for NBA/NAAC accreditation</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <button
              onClick={() => {
                const coAttainmentData = subjects.map(subject => {
                  const subjectMarks = marks.filter(m => m.subjectId === subject.id);
                  const maxPossible = (subject.coCount || 5) * 20;
                  const percentages = subjectMarks.map(m => (m.total / maxPossible) * 100);
                  const avg = percentages.length > 0
                    ? Math.round(percentages.reduce((acc, p) => acc + p, 0) / percentages.length)
                    : 0;
                  return {
                    'Subject Code': subject.code,
                    'Subject Name': subject.name,
                    'Faculty': facultyList.find(f => f.id === subject.facultyId)?.name || 'N/A',
                    'CO Attainment %': Math.min(100, avg) >= 60 ? 'Yes' : 'No',
                    'Average Score': `${Math.min(100, avg)}%`,
                    'Students Count': subjectMarks.length
                  };
                });
                openReportPreview(
                  'CO Attainment Report',
                  'co-attainment-report',
                  ['Subject Code', 'Subject Name', 'Faculty', 'CO Attainment %', 'Average Score', 'Students Count'],
                  coAttainmentData
                );
              }}
              className="p-8 bg-white border border-slate-200 rounded-[2rem] hover:shadow-lg transition-all text-left group"
            >
              <div className="w-12 h-12 bg-blue-50 rounded-xl flex items-center justify-center mb-4 group-hover:bg-blue-100 transition-colors">
                <CheckCircle2 className="text-blue-600" size={24} />
              </div>
              <h3 className="text-lg font-black text-slate-900 mb-2">CO Attainment Report</h3>
              <p className="text-sm text-slate-600 mb-4">Course Outcome achievement across all subjects</p>
              <div className="text-xs font-bold text-blue-600 flex items-center gap-2">
                <Download size={14} /> Generate & Export
              </div>
            </button>

            <button
              onClick={() => {
                const deptAnalysis = [{
                  'Department': 'Engineering',
                  'Total Subjects': subjects.length,
                  'Total Students': studentList.length,
                  'Total Faculty': facultyList.length,
                  'Average Performance': `${classStats.overallAvg}%`,
                  'Weak Subjects Count': weakSubjects.filter(s => s.isWeak).length,
                  'Strong Subjects Count': weakSubjects.filter(s => !s.isWeak).length
                }];
                openReportPreview(
                  'Department Analysis Report',
                  'department-analysis-report',
                  ['Department', 'Total Subjects', 'Total Students', 'Total Faculty', 'Average Performance', 'Weak Subjects Count', 'Strong Subjects Count'],
                  deptAnalysis
                );
              }}
              className="p-8 bg-white border border-slate-200 rounded-[2rem] hover:shadow-lg transition-all text-left group"
            >
              <div className="w-12 h-12 bg-emerald-50 rounded-xl flex items-center justify-center mb-4 group-hover:bg-emerald-100 transition-colors">
                <BarChart3 className="text-emerald-600" size={24} />
              </div>
              <h3 className="text-lg font-black text-slate-900 mb-2">Department Result Analysis</h3>
              <p className="text-sm text-slate-600 mb-4">Overall departmental performance metrics</p>
              <div className="text-xs font-bold text-emerald-600 flex items-center gap-2">
                <Download size={14} /> Generate & Export
              </div>
            </button>

            <button
              onClick={() => {
                const facultyContribution = facultyMetrics.map(f => ({
                  'Faculty Name': f.name,
                  'Subjects Taught': f.subjectsCount,
                  'Total Students': f.studentsCount,
                  'Performance Rating': f.averageMarks >= 70 ? 'Excellent' : f.averageMarks >= 60 ? 'Good' : 'Needs Improvement',
                  'Student Pass Rate': `${f.passPercentage}%`,
                  'Contribution Level': Math.round((f.studentsCount / studentList.length) * 100) + '%'
                }));
                openReportPreview(
                  'Faculty Contribution Report',
                  'faculty-contribution-report',
                  ['Faculty Name', 'Subjects Taught', 'Total Students', 'Performance Rating', 'Student Pass Rate', 'Contribution Level'],
                  facultyContribution
                );
              }}
              className="p-8 bg-white border border-slate-200 rounded-[2rem] hover:shadow-lg transition-all text-left group"
            >
              <div className="w-12 h-12 bg-purple-50 rounded-xl flex items-center justify-center mb-4 group-hover:bg-purple-100 transition-colors">
                <Users className="text-purple-600" size={24} />
              </div>
              <h3 className="text-lg font-black text-slate-900 mb-2">Faculty Contribution</h3>
              <p className="text-sm text-slate-600 mb-4">Individual faculty effectiveness & impact</p>
              <div className="text-xs font-bold text-purple-600 flex items-center gap-2">
                <Download size={14} /> Generate & Export
              </div>
            </button>

            <button
              onClick={() => {
                const studentPerf = marks.map(m => ({
                  'Roll No': m.rollNo,
                  'Student Name': m.studentName,
                  'Subject': subjects.find(s => s.id === m.subjectId)?.code || 'N/A',
                  'Total Marks': m.total,
                  'Performance': m.total >= 40 ? 'Pass' : 'Fail',
                  'CO1': (m.co1_2m || 0) + (m.co1_16m || 0) + (m.assignment1 || 0),
                  'CO2': (m.co2_2m || 0) + (m.co2_16m || 0) + (m.assignment2 || 0),
                  'CO3': (m.co3_2m || 0) + (m.co3_16m || 0) + (m.assignment3 || 0),
                  'CO4': (m.co4_2m || 0) + (m.co4_16m || 0) + (m.assignment4 || 0),
                  'CO5': (m.co5_2m || 0) + (m.co5_16m || 0) + (m.assignment5 || 0),
                  'Assignment1': m.assignment1 || 0,
                  'Assignment2': m.assignment2 || 0,
                  'Assignment3': m.assignment3 || 0,
                  'Assignment4': m.assignment4 || 0,
                  'Assignment5': m.assignment5 || 0
                }));
                openReportPreview(
                  'Student Performance Report',
                  'student-performance-report',
                  ['Roll No', 'Student Name', 'Subject', 'Total Marks', 'Performance', 'CO1', 'CO2', 'CO3', 'CO4', 'CO5', 'Assignment1', 'Assignment2', 'Assignment3', 'Assignment4', 'Assignment5'],
                  studentPerf
                );
              }}
              className="p-8 bg-white border border-slate-200 rounded-[2rem] hover:shadow-lg transition-all text-left group"
            >
              <div className="w-12 h-12 bg-indigo-50 rounded-xl flex items-center justify-center mb-4 group-hover:bg-indigo-100 transition-colors">
                <GraduationCap className="text-indigo-600" size={24} />
              </div>
              <h3 className="text-lg font-black text-slate-900 mb-2">Student Performance</h3>
              <p className="text-sm text-slate-600 mb-4">Detailed student-wise CO attainment analysis</p>
              <div className="text-xs font-bold text-indigo-600 flex items-center gap-2">
                <Download size={14} /> Generate & Export
              </div>
            </button>
          </div>

          <div className="bg-blue-50 border border-blue-200 p-8 rounded-[2.5rem]">
            <h3 className="text-sm font-black text-blue-900 uppercase tracking-wider mb-4">Export Formats Available</h3>
            <div className="grid grid-cols-3 gap-4">
              <div className="flex items-center gap-3">
                <FileText className="text-blue-600" size={20} />
                <span className="text-sm font-bold text-blue-900">CSV (Excel)</span>
              </div>
              <div className="flex items-center gap-3">
                <FileText className="text-blue-600" size={20} />
                <span className="text-sm font-bold text-blue-900">PDF</span>
              </div>
              <div className="flex items-center gap-3 opacity-60">
                <FileText className="text-slate-400" size={20} />
                <span className="text-sm font-bold text-slate-500">Word (DOCX)</span>
              </div>
            </div>
            <p className="text-xs text-blue-700 mt-4">CSV and PDF exports are available through the preview modal. Word exports can be generated using external tools.</p>
          </div>
        </div>
      )}

      {/* Report Preview Modal */}
      {reportPreview?.isOpen && reportPreview && (
        <div className="fixed inset-0 bg-slate-900/90 backdrop-blur-2xl flex items-center justify-center z-[100] p-6">
          <div className="bg-white w-full max-w-4xl rounded-[4rem] p-10 shadow-3xl animate-in zoom-in-95 duration-400">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-8">
              <div>
                <h2 className="text-2xl font-black text-slate-900 italic tracking-tight">{reportPreview.title}</h2>
                <p className="text-xs text-slate-500 mt-2">Preview the data and choose an export format.</p>
              </div>
              <div className="flex items-center gap-3">
                <button
                  onClick={downloadReportCSV}
                  className="px-4 py-3 bg-slate-900 text-white rounded-2xl font-semibold text-xs uppercase tracking-widest hover:bg-black transition"
                >
                  Download CSV
                </button>
                <button
                  onClick={downloadReportPDF}
                  className="px-4 py-3 bg-blue-600 text-white rounded-2xl font-semibold text-xs uppercase tracking-widest hover:bg-blue-700 transition"
                >
                  Download PDF
                </button>
                <button
                  onClick={closeReportPreview}
                  className="px-4 py-3 bg-slate-100 text-slate-700 rounded-2xl font-semibold text-xs uppercase tracking-widest hover:bg-slate-200 transition"
                >
                  Close
                </button>
              </div>
            </div>

            <div ref={previewRef} className="max-h-[60vh] overflow-y-auto border border-slate-200 rounded-3xl p-6 bg-slate-50">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr>
                    {reportPreview.columns.map(col => (
                      <th key={col} className="px-3 py-2 text-xs font-semibold text-slate-600 uppercase tracking-wider border-b border-slate-200">{col}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {reportPreview.rows.map((row, idx) => (
                    <tr key={idx} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-100'}>
                      {reportPreview.columns.map(col => (
                        <td key={col} className="px-3 py-2 text-xs text-slate-700 border-b border-slate-200">
                          {String(row[col] ?? '')}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Connection Settings Modal */}
      {showDbSettings && (
        <div className="fixed inset-0 bg-slate-900/90 backdrop-blur-2xl flex items-center justify-center z-[100] p-6">
          <div className="bg-white w-full max-w-lg rounded-[4rem] p-12 shadow-3xl animate-in zoom-in-95 duration-400">
            <div className="flex justify-between items-center mb-10">
              <h2 className="text-2xl font-black text-slate-900 italic tracking-tight">System Configuration</h2>
              <button onClick={() => setShowDbSettings(false)}><X size={24} className="text-slate-300" /></button>
            </div>
            
            <div className="space-y-8">
              <div className="p-8 bg-emerald-50 border border-emerald-100 rounded-[2.5rem] flex flex-col items-center text-center gap-4">
                <ShieldCheck className="text-emerald-600" size={48} />
                <div>
                  <h3 className="text-lg font-black text-emerald-900 italic">Secure Driver Active</h3>
                  <p className="text-xs font-bold text-emerald-700 leading-relaxed mt-2">
                    The MongoDB Connection URI is hardcoded in <strong>server.js</strong>. 
                    No frontend configuration is required.
                  </p>
                </div>
              </div>

              <div className="p-6 bg-slate-50 rounded-3xl border border-slate-100 flex items-start gap-4">
                <Terminal className="text-slate-400 shrink-0" size={20} />
                <div className="space-y-1">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Active Server</p>
                  <p className="text-xs font-bold text-slate-600">http://localhost:3000</p>
                </div>
              </div>

              <button 
                onClick={() => setShowDbSettings(false)}
                className="w-full py-6 bg-slate-900 text-white rounded-[2.2rem] font-black text-xs uppercase tracking-[0.2em] shadow-xl hover:bg-black transition-all"
              >
                Close Settings
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;
