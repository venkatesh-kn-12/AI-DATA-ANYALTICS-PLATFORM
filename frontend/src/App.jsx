import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Sidebar from './components/Sidebar';
import Navbar from './components/Navbar';

// Pages
import Dashboard from './pages/Dashboard';
import DataUpload from './pages/DataUpload';
import Cleaning from './pages/Cleaning';
import Analysis from './pages/Analysis';
import MachineLearning from './pages/MachineLearning';
import DocAnalytics from './pages/DocAnalytics';
import StudentMode from './pages/StudentMode';

const Layout = ({ children, wsData, wsStatus }) => {
  return (
    <div className="flex bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 min-h-screen transition-colors duration-200">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <Navbar wsStatus={wsStatus} />
        <main className="p-8 overflow-y-auto grow bg-slate-50 dark:bg-slate-950 transition-colors duration-200">
          {children}
        </main>
      </div>
    </div>
  );
};

const App = () => {
  // Ensure default guest session is populated so pages load correctly without login
  if (!localStorage.getItem('token')) {
    localStorage.setItem('token', 'guest_token');
    localStorage.setItem('username', 'Guest Analyst');
    localStorage.setItem('role', 'Admin');
  }

  const [wsData, setWsData] = useState(null);
  const [wsStatus, setWsStatus] = useState('disconnected');

  useEffect(() => {
    // Read theme from localStorage or default to dark
    const storedTheme = localStorage.getItem('theme') || 'dark';
    if (storedTheme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }

    // Connect to WebSocket telemetry
    let ws;
    const connectWS = () => {
      const token = localStorage.getItem('token');
      if (!token) {
        setWsStatus('disconnected');
        return;
      }

      ws = new WebSocket('ws://localhost:8000/ws/live');
      
      ws.onopen = () => {
        setWsStatus('connected');
      };
      
      ws.onmessage = (event) => {
        try {
          const parsed = JSON.parse(event.data);
          setWsData(parsed);
        } catch (e) {
          console.error(e);
        }
      };

      ws.onclose = () => {
        setWsStatus('disconnected');
        // Reconnect after 5 seconds
        setTimeout(connectWS, 5000);
      };

      ws.onerror = () => {
        setWsStatus('disconnected');
        ws.close();
      };
    };

    connectWS();

    return () => {
      if (ws) ws.close();
    };
  }, []);

  return (
    <Router>
      <Layout wsData={wsData} wsStatus={wsStatus}>
        <Routes>
          {/* Main workspace routes */}
          <Route path="/" element={<Dashboard wsData={wsData} wsStatus={wsStatus} />} />
          <Route path="/upload" element={<DataUpload />} />
          <Route path="/cleaning" element={<Cleaning />} />
          <Route path="/analysis" element={<Analysis />} />
          <Route path="/automl" element={<MachineLearning />} />
          <Route path="/document-analytics" element={<DocAnalytics />} />
          <Route path="/student-mode" element={<StudentMode />} />

          {/* Catch all */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Layout>
    </Router>
  );
};

export default App;
