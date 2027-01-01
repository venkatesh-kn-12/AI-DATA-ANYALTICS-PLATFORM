import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, Outlet, useNavigate } from 'react-router-dom';
import Sidebar from './components/Sidebar';
import Navbar from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';
import { apiFetch, clearSession } from './lib/api';
import Dashboard from './pages/Dashboard';
import DataUpload from './pages/DataUpload';
import Cleaning from './pages/Cleaning';
import Analysis from './pages/Analysis';
import MachineLearning from './pages/MachineLearning';
import DocAnalytics from './pages/DocAnalytics';
import StudentMode from './pages/StudentMode';
import ChatWithData from './pages/ChatWithData';
import ImageAnalytics from './pages/ImageAnalytics';
import Settings from './pages/Settings';
import Login from './pages/Login';
import Register from './pages/Register';

const Layout = () => {
  const navigate = useNavigate();
  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <Navbar />
        <div className="flex justify-end px-8 pt-2">
          <button className="text-sm text-blue-600 dark:text-blue-400" onClick={() => { clearSession(); navigate('/login', { replace: true }); }}>Sign out</button>
        </div>
        <main className="p-8 overflow-y-auto grow bg-slate-50 dark:bg-slate-950">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

function WorkspaceDashboard() {
  const [stats, setStats] = useState(null);
  useEffect(() => {
    let active = true;
    const poll = () => apiFetch('/api/v1/auth/workspace-stats').then(async res => {
      if (res.ok && active) setStats(await res.json());
    }).catch(() => {});
    poll();
    const timer = setInterval(poll, 15000);
    return () => { active = false; clearInterval(timer); };
  }, []);
  return <Dashboard wsData={stats} />;
}

const StudentRoute = () => ['Student', 'Admin'].includes(sessionStorage.getItem('role'))
  ? <StudentMode /> : <Navigate to="/" replace />;

const App = () => {
  useEffect(() => {
    document.documentElement.classList.toggle('dark', (localStorage.getItem('theme') || 'dark') === 'dark');
  }, []);
  return (
    <Router>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route element={<ProtectedRoute><Layout /></ProtectedRoute>}>
          <Route index element={<WorkspaceDashboard />} />
          <Route path="upload" element={<DataUpload />} />
          <Route path="cleaning" element={<Cleaning />} />
          <Route path="analysis" element={<Analysis />} />
          <Route path="automl" element={<MachineLearning />} />
          <Route path="document-analytics" element={<DocAnalytics />} />
          <Route path="image-analytics" element={<ImageAnalytics />} />
          <Route path="chat" element={<ChatWithData />} />
          <Route path="settings" element={<Settings />} />
          <Route path="student-mode" element={<StudentRoute />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </Router>
  );
};
export default App;
