
import React from 'react';
import { User, UserRole } from '../types';
import { LayoutDashboard, Users, BookOpen, LogOut, School, TrendingUp, Award } from 'lucide-react';

interface LayoutProps {
  user: User;
  onLogout: () => void;
  children: React.ReactNode;
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

const Layout: React.FC<LayoutProps> = ({ user, onLogout, children, activeTab, setActiveTab }) => {
  const menuItems = {
    [UserRole.ADMIN]: [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { id: 'analytics', label: 'Subject Analytics', icon: TrendingUp },
      { id: 'faculty', label: 'Faculty Performance', icon: Users },
      { id: 'reports', label: 'Accreditation Reports', icon: Award },
    ],
    [UserRole.FACULTY]: [
      { id: 'dashboard', label: 'Faculty Hub', icon: LayoutDashboard },
    ],
    [UserRole.STUDENT]: [
      { id: 'dashboard', label: 'Performance', icon: LayoutDashboard },
    ]
  };

  const currentMenu = menuItems[user.role] || [];

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden">
      {/* Sidebar */}
      <aside className="w-64 bg-white border-r border-slate-200 flex flex-col shrink-0">
        <div className="p-6 flex items-center gap-3 border-b border-slate-100">
          <div className="bg-blue-600 p-2 rounded-xl shadow-lg shadow-blue-100">
            <School className="text-white w-6 h-6" />
          </div>
          <span className="text-xl font-black tracking-tighter text-slate-800 italic">PALM AI</span>
        </div>
        <nav className="flex-1 p-4 space-y-1">
          {currentMenu.map((item) => (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-black transition-all ${
                activeTab === item.id 
                  ? 'bg-blue-600 text-white shadow-lg shadow-blue-200 scale-[1.02]' 
                  : 'text-slate-400 hover:text-slate-600 hover:bg-slate-50'
              }`}
            >
              <item.icon size={18} />
              {item.label}
            </button>
          ))}
        </nav>
        <div className="p-6 border-t border-slate-100 bg-slate-50/50">
          <div className="mb-4">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Active Operator</p>
            <p className="text-sm font-black text-slate-800 truncate">{user.name}</p>
          </div>
          <button
            onClick={onLogout}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-black text-rose-500 hover:bg-rose-100 hover:text-rose-600 transition-all border border-transparent hover:border-rose-200"
          >
            <LogOut size={18} />
            Logout Session
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto">
        {children}
      </main>
    </div>
  );
};

export default Layout;
