import React from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Sparkles, UploadCloud, Wand2, Brain, 
  FileText, Users
} from 'lucide-react';

const Dashboard = ({ wsData, wsStatus }) => {
  const navigate = useNavigate();
  const username = localStorage.getItem('username') || 'Analyst';
  const role = localStorage.getItem('role') || 'Regular';

  const shortcuts = [
    { label: 'Upload Data', desc: 'Accepts CSV, XLSX, JSON, PDF & Images', icon: UploadCloud, path: '/upload', color: 'text-blue-600 dark:text-blue-400' },
    { label: 'Auto Cleaning', desc: 'Missing values, duplicates & outlier caps', icon: Wand2, path: '/cleaning', color: 'text-emerald-600 dark:text-emerald-400' },
    { label: 'ML Training', desc: 'Train auto classification & regression', icon: Brain, path: '/automl', color: 'text-violet-600 dark:text-violet-400' },
    { label: 'Document Summary', desc: 'Text extracts & keyword summary maps', icon: FileText, path: '/document-analytics', color: 'text-amber-600 dark:text-amber-400' }
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Welcome Banner */}
      <div className="relative p-8 rounded-3xl overflow-hidden bg-gradient-to-r from-blue-500/10 via-indigo-500/5 to-purple-500/10 dark:from-slate-900 dark:via-slate-900 dark:to-slate-950 border border-slate-200 dark:border-slate-800 flex justify-between items-center transition-colors duration-200">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-blue-500/5 via-transparent to-transparent pointer-events-none"></div>
        <div className="space-y-2 z-10">
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">Welcome back, {username}!</h1>
          <p className="text-slate-650 dark:text-slate-400 text-sm max-w-lg">
            Your intelligence analytics dashboard is online. Upload datasets or launch local ML modeling pipelines.
          </p>
        </div>
        <div className="hidden md:flex p-4 bg-blue-500/10 border border-blue-500/20 text-blue-650 dark:text-blue-400 rounded-2xl shrink-0 z-10">
          <Sparkles size={28} className="animate-pulse" />
        </div>
      </div>

      {/* Metrics Row — 3 cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Registered Users */}
        <div className="p-5 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-2xl flex items-center gap-4 text-left transition-colors duration-200">
          <div className="p-3 bg-blue-500/10 border border-blue-500/20 text-blue-600 dark:text-blue-400 rounded-xl shrink-0">
            <Users size={22} />
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-450 font-bold uppercase tracking-wider">Registered Users</div>
            <div className="text-2xl font-extrabold text-slate-900 dark:text-white mt-0.5">{wsData ? wsData.registered_users : '0'}</div>
          </div>
        </div>

        {/* Uploaded Datasets */}
        <div className="p-5 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-2xl flex items-center gap-4 text-left transition-colors duration-200">
          <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 rounded-xl shrink-0">
            <UploadCloud size={22} />
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-450 font-bold uppercase tracking-wider">Uploaded Datasets</div>
            <div className="text-2xl font-extrabold text-slate-900 dark:text-white mt-0.5">{wsData ? wsData.total_files : '0'}</div>
          </div>
        </div>

        {/* Generated Reports */}
        <div className="p-5 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-2xl flex items-center gap-4 text-left transition-colors duration-200">
          <div className="p-3 bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 rounded-xl shrink-0">
            <FileText size={22} />
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-450 font-bold uppercase tracking-wider">Reports Created</div>
            <div className="text-2xl font-extrabold text-slate-900 dark:text-white mt-0.5">{wsData ? wsData.total_reports : '0'}</div>
          </div>
        </div>
      </div>

      {/* Quick Shortcuts — full width now that chart is removed */}
      <div className="p-6 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-2xl transition-colors duration-200">
        <h3 className="text-base font-semibold text-slate-900 dark:text-white mb-4">Workspace Quick Shortcuts</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {shortcuts.map((sc, idx) => {
            if (sc.path === '/student-mode' && role !== 'Student' && role !== 'Admin') return null;
            const Icon = sc.icon;
            return (
              <button
                key={idx}
                onClick={() => navigate(sc.path)}
                className="flex items-start gap-4 p-3 bg-slate-50 dark:bg-slate-950/20 border border-slate-200 dark:border-slate-900 hover:border-slate-300 dark:hover:border-slate-700/80 rounded-2xl w-full text-left transition-all"
              >
                <div className={`p-2 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-900 rounded-xl shrink-0 mt-0.5 ${sc.color}`}>
                  <Icon size={18} />
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white leading-normal">{sc.label}</div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 font-medium mt-0.5">{sc.desc}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
