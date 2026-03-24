
import React, { useState } from 'react';
import { User, UserRole } from '../types';
import { api } from '../api';
import { LogIn, UserPlus, Key, Mail, User as UserIcon, ShieldCheck, GraduationCap, Briefcase, Building2, Loader2, MapPin, Hash } from 'lucide-react';

interface AuthProps {
  onLogin: (user: User) => void;
}

const DEPARTMENTS = [
  'Computer Science & Engineering',
  'Information Technology',
  'Electronics & Communication',
  'Electrical & Electronics',
  'Mechanical Engineering',
  'Civil Engineering',
  'AI & Data Science'
];

const Auth: React.FC<AuthProps> = ({ onLogin }) => {
  const [isLogin, setIsLogin] = useState(true);
  const [role, setRole] = useState<UserRole>(UserRole.STUDENT);
  const [isLoading, setIsLoading] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    rollNo: '',
    department: DEPARTMENTS[0],
    year: '1st Year',
  });
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      if (isLogin) {
        const user = await api.login(formData.email, formData.password, role);
        if (user) {
          onLogin(user);
        } else {
          setError('Invalid credentials for selected role');
        }
      } else {
        const users = await api.getUsersByRole(role);
        if (users.find(u => u.email === formData.email)) {
          setError('User identity already exists in database');
          setIsLoading(false);
          return;
        }

        // Validate Roll No for students
        if (role === UserRole.STUDENT && !formData.rollNo) {
          setError('Roll Number is mandatory for student registration');
          setIsLoading(false);
          return;
        }

        const newUser: User = {
          id: Math.random().toString(36).substr(2, 9),
          name: formData.name,
          email: formData.email,
          password: formData.password,
          role: role,
          rollNo: role === UserRole.STUDENT ? formData.rollNo.toUpperCase() : undefined,
          department: formData.department,
          year: role === UserRole.STUDENT ? formData.year : undefined,
        };

        await api.register(newUser);
        setIsLogin(true);
        alert('Account established in cloud database! Please login.');
      }
    } catch (err) {
      setError('Database connection error. Try again later.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center items-center p-4">
      <div className="mb-8 flex flex-col items-center">
        <div className="bg-blue-600 p-3 rounded-2xl shadow-lg shadow-blue-200 mb-4 animate-bounce">
          <ShieldCheck className="text-white w-10 h-10" />
        </div>
        <h1 className="text-3xl font-extrabold text-slate-800 tracking-tight italic">PALM AI</h1>
        <p className="text-slate-500 mt-2 font-bold text-xs uppercase tracking-[0.3em]">Panoramic Cloud Ledger</p>
      </div>

      <div className="bg-white w-full max-w-md rounded-[3rem] shadow-2xl border border-slate-200 overflow-hidden p-10">
        <div className="flex bg-slate-100 p-1 mb-8 rounded-2xl">
          {[UserRole.ADMIN, UserRole.FACULTY, UserRole.STUDENT].map((r) => (
            <button
              key={r}
              disabled={isLoading}
              onClick={() => setRole(r)}
              className={`flex-1 flex flex-col items-center py-3 rounded-xl text-[10px] font-black tracking-tighter transition-all ${
                role === r ? 'bg-white text-blue-600 shadow-md' : 'text-slate-400 hover:text-slate-600'
              }`}
            >
              {r === UserRole.ADMIN ? <ShieldCheck size={14} /> : r === UserRole.FACULTY ? <Briefcase size={14} /> : <GraduationCap size={14} />}
              <span className="mt-1">{r}</span>
            </button>
          ))}
        </div>

        <h2 className="text-2xl font-black text-slate-800 mb-8 tracking-tight italic">
          {isLogin ? `Authorize Session` : `Register Entity`}
        </h2>

        {error && (
          <div className="mb-8 p-4 bg-rose-50 text-rose-700 rounded-2xl text-[10px] font-black border border-rose-100 flex items-center gap-3 uppercase tracking-wider">
            <Loader2 className="animate-spin" size={16} />
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          {!isLogin && (
            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Full Name</label>
              <div className="relative">
                <UserIcon className="absolute left-4 top-4 text-slate-300" size={18} />
                <input
                  required
                  className="w-full pl-12 pr-6 py-4 rounded-2xl border border-slate-200 focus:ring-4 focus:ring-blue-50 transition-all outline-none font-bold text-sm bg-slate-50/50"
                  placeholder="John Doe"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                />
              </div>
            </div>
          )}

          {role === UserRole.STUDENT && (
            <div className="space-y-1.5 animate-in slide-in-from-top-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Identity Roll No</label>
              <div className="relative">
                <Hash className="absolute left-4 top-4 text-slate-300" size={18} />
                <input
                  required
                  className="w-full pl-12 pr-6 py-4 rounded-2xl border border-slate-200 focus:ring-4 focus:ring-blue-50 transition-all outline-none font-bold text-sm bg-slate-50/50"
                  placeholder="e.g. 20CSE001"
                  value={formData.rollNo}
                  onChange={(e) => setFormData({ ...formData, rollNo: e.target.value })}
                />
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Cloud ID (Email)</label>
            <div className="relative">
              <Mail className="absolute left-4 top-4 text-slate-300" size={18} />
              <input
                type="email"
                required
                className="w-full pl-12 pr-6 py-4 rounded-2xl border border-slate-200 focus:ring-4 focus:ring-blue-50 transition-all outline-none font-bold text-sm bg-slate-50/50"
                placeholder="name@university.edu"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Access Key</label>
            <div className="relative">
              <Key className="absolute left-4 top-4 text-slate-300" size={18} />
              <input
                type="password"
                required
                className="w-full pl-12 pr-6 py-4 rounded-2xl border border-slate-200 focus:ring-4 focus:ring-blue-50 transition-all outline-none font-bold text-sm bg-slate-50/50"
                placeholder="••••••••"
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              />
            </div>
          </div>

          {!isLogin && (
            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Department Registry</label>
              <div className="relative">
                <Building2 className="absolute left-4 top-4 text-slate-300" size={18} />
                <select
                  required
                  className="w-full pl-12 pr-6 py-4 rounded-2xl border border-slate-200 focus:ring-4 focus:ring-blue-50 transition-all outline-none font-bold text-sm bg-slate-50/50 appearance-none"
                  value={formData.department}
                  onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                >
                  {DEPARTMENTS.map(d => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={isLoading}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-black py-5 rounded-[2rem] shadow-xl shadow-blue-100 transition-all flex items-center justify-center gap-3 disabled:opacity-50"
          >
            {isLoading ? <Loader2 className="animate-spin" size={20} /> : isLogin ? <LogIn size={20} /> : <UserPlus size={20} />}
            {isLogin ? 'Establish Handshake' : 'Commit to Database'}
          </button>
        </form>

        <div className="mt-10 text-center border-t border-slate-50 pt-8">
          <button
            disabled={isLoading}
            onClick={() => setIsLogin(!isLogin)}
            className="text-[10px] font-black text-slate-400 hover:text-blue-600 uppercase tracking-widest transition-colors"
          >
            {isLogin ? "New entity? Apply for access" : "Existing entity? Sign in"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default Auth;
