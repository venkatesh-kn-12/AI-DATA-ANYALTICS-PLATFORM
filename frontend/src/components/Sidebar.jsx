import React from 'react';
import { NavLink } from 'react-router-dom';
import { 
  Home, UploadCloud, Wand2, BarChart3, Brain, 
  FileText, GraduationCap, Cpu, MessageSquare, Image, Settings
} from 'lucide-react';

const Sidebar = () => {
  const username = sessionStorage.getItem('username') || 'Analyst';
  const role = sessionStorage.getItem('role') || 'Regular';

  const navItems = [
    { to: '/', label: 'Dashboard', icon: Home, roles: ['Regular', 'Student', 'Admin'] },
    { to: '/upload', label: 'Data Upload', icon: UploadCloud, roles: ['Regular', 'Student', 'Admin'] },
    { to: '/cleaning', label: 'Auto Cleaning', icon: Wand2, roles: ['Regular', 'Student', 'Admin'] },
    { to: '/analysis', label: 'Analytics Engine', icon: BarChart3, roles: ['Regular', 'Student', 'Admin'] },
    { to: '/automl', label: 'AutoML Studio', icon: Brain, roles: ['Regular', 'Student', 'Admin'] },
    { to: '/document-analytics', label: 'Document Summary', icon: FileText, roles: ['Regular', 'Student', 'Admin'] },
    { to: '/chat', label: 'Dataset Queries', icon: MessageSquare, roles: ['Regular', 'Student', 'Admin'] },
    { to: '/image-analytics', label: 'Image Analytics', icon: Image, roles: ['Regular', 'Student', 'Admin'] },
    { to: '/settings', label: 'Provider Settings', icon: Settings, roles: ['Regular', 'Student', 'Admin'] },
    { to: '/student-mode', label: 'Student Mode', icon: GraduationCap, roles: ['Student', 'Admin'] },
  ];

  return (
    <aside className="w-64 bg-white dark:bg-slate-950/80 border-r border-slate-200 dark:border-slate-900 flex flex-col justify-between h-screen sticky top-0 shrink-0 z-30 transition-colors duration-200">
      <div className="flex flex-col overflow-y-auto grow">
        {/* Brand Header */}
        <div className="p-6 border-b border-slate-100 dark:border-slate-900/60 flex items-center gap-2">
          <div className="p-2 bg-blue-500/10 text-blue-500 dark:text-blue-400 rounded-lg">
            <Cpu size={22} className="animate-spin-slow" />
          </div>
          <span className="font-bold text-lg text-slate-800 dark:text-white bg-gradient-to-r from-blue-500 to-indigo-500 dark:from-blue-400 dark:to-indigo-400 bg-clip-text text-transparent">Data Analytics Engine</span>
        </div>

        {/* Navigation list */}
        <nav className="p-4 space-y-1.5 grow">
          {navItems.map((item) => {
            // Role restriction check
            if (!item.roles.includes(role)) return null;

            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-4 py-2.5 rounded-xl font-medium text-sm transition-all ${
                    isActive
                      ? 'bg-blue-50 dark:bg-blue-600/15 text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-500/25'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-900/50 border border-transparent'
                  }`
                }
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* User Footer Profile */}
      <div className="p-4 border-t border-slate-100 dark:border-slate-900/60 bg-slate-50/50 dark:bg-slate-950/40">
        <div className="flex items-center gap-3 px-2">
          <div className="h-9 w-9 rounded-full bg-gradient-to-tr from-blue-500 to-purple-500 flex items-center justify-center font-bold text-white text-sm shadow-md">
            {username[0].toUpperCase()}
          </div>
          <div className="truncate">
            <div className="text-sm font-semibold text-slate-800 dark:text-white truncate">{username}</div>
            <div className="text-xs text-slate-500 font-medium capitalize">{role} Account</div>
          </div>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;
