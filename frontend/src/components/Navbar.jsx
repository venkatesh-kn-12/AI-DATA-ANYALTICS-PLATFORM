import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { Sun, Moon } from 'lucide-react';

const Navbar = ({ wsStatus }) => {
  const location = useLocation();
  const [theme, setTheme] = useState('dark');

  useEffect(() => {
    const isDark = document.documentElement.classList.contains('dark');
    setTheme(isDark ? 'dark' : 'light');
  }, []);

  const toggleTheme = () => {
    const newTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(newTheme);
    if (newTheme === 'dark') {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  };

  const getPageTitle = () => {
    switch (location.pathname) {
      case '/': return 'Dashboard Studio';
      case '/upload': return 'Dataset Upload Module';
      case '/cleaning': return 'Data Cleaning Console';
      case '/analysis': return 'Analytical Insight Studio';
      case '/automl': return 'AutoML Model Trainer';
      case '/document-analytics': return 'Document Understanding';
      case '/student-mode': return 'Student Career Advisor';
      default: return 'AI-Powered Analytics Workspace';
    }
  };

  return (
    <header className="h-16 border-b border-slate-200 dark:border-slate-900 bg-white/80 dark:bg-slate-950/40 backdrop-blur-md flex items-center justify-between px-8 sticky top-0 z-20 transition-colors duration-200">
      <div>
        <h2 className="text-lg font-bold text-slate-800 dark:text-white tracking-tight">{getPageTitle()}</h2>
      </div>

      <div className="flex items-center gap-4">
        {/* Theme Toggle */}
        <button
          onClick={toggleTheme}
          className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-900/60 border border-slate-200 dark:border-slate-900 transition-all"
        >
          {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
        </button>
      </div>
    </header>
  );
};

export default Navbar;
