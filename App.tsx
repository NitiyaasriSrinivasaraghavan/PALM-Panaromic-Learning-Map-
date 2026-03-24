import React, { useState, useEffect } from 'react';
import { User } from './types';
import { api } from './api';
import Layout from './components/Layout';
import Auth from './views/Auth';
import AdminDashboard from './views/AdminDashboard';
import FacultyDashboard from './views/FacultyDashboard';
import StudentDashboard from './views/StudentDashboard';

const App: React.FC = () => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    const checkSession = async () => {
      const saved = localStorage.getItem('palm_db_current_user');
      if (saved) {
        setCurrentUser(JSON.parse(saved));
      }
      setIsLoaded(true);
    };
    checkSession();
  }, []);

  const handleLogin = (user: User) => {
    localStorage.setItem('palm_db_current_user', JSON.stringify(user));
    setCurrentUser(user);
    setActiveTab('dashboard');
  };

  const handleLogout = () => {
    localStorage.removeItem('palm_db_current_user');
    setCurrentUser(null);
  };

  if (!isLoaded) {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center bg-slate-50">
        <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mb-4"></div>
        <p className="text-slate-400 font-black text-xs uppercase tracking-[0.3em]">Syncing Cloud Ledger...</p>
      </div>
    );
  }

  if (!currentUser) {
    return <Auth onLogin={handleLogin} />;
  }

  return (
    <Layout 
      user={currentUser} 
      onLogout={handleLogout} 
      activeTab={activeTab} 
      setActiveTab={setActiveTab}
    >
      {currentUser.role === 'ADMIN' && (
        <AdminDashboard activeTab={activeTab} />
      )}
      {currentUser.role === 'FACULTY' && (
        <FacultyDashboard activeTab={activeTab} user={currentUser} />
      )}
      {currentUser.role === 'STUDENT' && (
        <StudentDashboard student={currentUser} />
      )}
    </Layout>
  );
};

export default App;