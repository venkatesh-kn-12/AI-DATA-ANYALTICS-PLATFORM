import { apiFetch } from '../lib/api';
import React, { useState, useEffect } from 'react';
import { Key, Save, Server, Shield, Sparkles, CheckCircle, HelpCircle, Eye, EyeOff } from 'lucide-react';

const Settings = () => {
  const [status, setStatus] = useState(null);
  const [geminiInput, setGeminiInput] = useState('');
  const [openaiInput, setOpenaiInput] = useState('');
  const [showGemini, setShowGemini] = useState(false);
  const [showOpenai, setShowOpenai] = useState(false);
  
  const [loading, setLoading] = useState(true);
  const [savingGemini, setSavingGemini] = useState(false);
  const [savingOpenai, setSavingOpenai] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  useEffect(() => {
    fetchKeysStatus();
  }, []);

  const fetchKeysStatus = async () => {
    try {
      const token = sessionStorage.getItem('token');
      const res = await apiFetch('/api/v1/auth/keys-status', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setStatus(data);
      }
    } catch (err) {
      console.error('Failed to fetch keys status', err);
    } finally {
      setLoading(false);
    }
  };

  const showNotification = (type, text) => {
    setMessage({ type, text });
    setTimeout(() => setMessage({ type: '', text: '' }), 5000);
  };

  const handleSaveSetting = async (key, value, setSaving) => {
    setSaving(true);
    try {
      const token = sessionStorage.getItem('token');
      const res = await apiFetch('/api/v1/auth/settings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ key, value })
      });
      
      if (res.ok) {
        showNotification('success', `Successfully updated configuration for ${key === 'gemini_api_key' ? 'Gemini AI' : 'OpenAI'}.`);
        if (key === 'gemini_api_key') setGeminiInput('');
        else setOpenaiInput('');
        await fetchKeysStatus();
      } else {
        const err = await res.json();
        showNotification('error', err.detail || 'Failed to save configuration.');
      }
    } catch (err) {
      showNotification('error', 'Network error. Could not reach server.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-slate-500">
        <Server className="animate-spin mb-4 text-blue-500" size={32} />
        <span className="text-sm font-semibold">Loading system settings...</span>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-1.5 border-b border-slate-200 dark:border-slate-900 pb-5 transition-colors duration-200">
        <h1 className="text-3xl font-bold text-slate-900 dark:text-white">Platform Settings</h1>
        <p className="text-slate-500 dark:text-slate-400 text-sm">
          Optional provider requests can send dataset summaries or document text to the selected provider. Configure only keys you own, or leave them unset for local analysis.
        </p>
      </div>

      {/* Alert Notifications */}
      {message.text && (
        <div className={`p-4 rounded-xl border text-sm flex gap-3 items-start transition-all duration-300 ${
          message.type === 'success' 
            ? 'bg-emerald-50 dark:bg-emerald-950/20 border-emerald-250 dark:border-emerald-900/30 text-emerald-600 dark:text-emerald-400'
            : 'bg-rose-50 dark:bg-rose-955/20 border-rose-250 dark:border-rose-900/30 text-rose-600 dark:text-rose-400'
        }`}>
          <Shield size={18} className="shrink-0 mt-0.5" />
          <span className="font-medium">{message.text}</span>
        </div>
      )}

      {/* Two-Column Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        
        {/* Left Column: API Configuration */}
        <div className="md:col-span-2 space-y-6">
          
          {/* Gemini API Key configuration card */}
          <div className="p-6 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-2xl space-y-6 transition-colors duration-200">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-violet-500/10 text-violet-500 rounded-xl">
                  <Sparkles size={20} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">Gemini AI Model Credentials</h3>
                  <p className="text-slate-405 dark:text-slate-400 text-xs mt-0.5">Powers Conversational Chat, Document summaries, Vision OCR and Resume Reviews.</p>
                </div>
              </div>
              
              {/* Badge showing current status */}
              {status?.gemini_active ? (
                <span className={`px-3 py-1 text-[10px] font-bold uppercase rounded-full tracking-wider flex items-center gap-1.5 ${
                  status.gemini_source === 'database'
                    ? 'bg-purple-100 dark:bg-purple-900/30 border border-purple-200 dark:border-purple-855 text-purple-600 dark:text-purple-400'
                    : 'bg-emerald-100 dark:bg-emerald-900/30 border border-emerald-250 dark:border-emerald-800 text-emerald-600 dark:text-emerald-400'
                }`}>
                  <CheckCircle size={10} />
                  Active {status.gemini_source === 'database' ? '(Override)' : '(System Env)'}
                </span>
              ) : (
                <span className="px-3 py-1 bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700 text-[10px] font-bold uppercase rounded-full tracking-wider">
                  Not Configured
                </span>
              )}
            </div>

            {/* Current Loaded Information */}
            {status?.gemini_active && (
              <div className="p-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-900 rounded-xl space-y-1">
                <div className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Active Masked Key</div>
                <div className="text-xs font-mono text-slate-700 dark:text-slate-350">{status.gemini_masked}</div>
              </div>
            )}

            {/* Input Form */}
            <form 
              onSubmit={(e) => {
                e.preventDefault();
                handleSaveSetting('gemini_api_key', geminiInput, setSavingGemini);
              }}
              className="space-y-4"
            >
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Update / Override API Key</label>
                <div className="relative">
                  <Key className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                  <input
                    type={showGemini ? 'text' : 'password'}
                    value={geminiInput}
                    onChange={(e) => setGeminiInput(e.target.value)}
                    placeholder={status?.gemini_active ? "Leave empty to keep existing key, or input value to override" : "Enter Gemini API Key (starts with AIzaSy...)"}
                    className="w-full pl-10 pr-10 py-3 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-850 rounded-xl focus:outline-none focus:border-blue-500 text-sm placeholder-slate-400 text-slate-900 dark:text-white transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowGemini(!showGemini)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-white"
                  >
                    {showGemini ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                <p className="text-[10px] text-slate-450 dark:text-slate-550 leading-normal flex items-start gap-1">
                  <HelpCircle size={12} className="shrink-0 mt-0.5" />
                  <span>
                    A valid server encryption key is required. Credentials are stored encrypted for your account and never returned by the API. Shared server keys are disabled unless the operator explicitly enables them.
                  </span>
                </p>
              </div>

              <div className="flex gap-3 justify-end">
                {status?.gemini_source === 'database' && (
                  <button
                    type="button"
                    onClick={() => handleSaveSetting('gemini_api_key', '', setSavingGemini)}
                    className="px-4 py-2 bg-rose-50 dark:bg-rose-955/15 hover:bg-rose-100 text-rose-600 dark:text-rose-455 text-xs font-semibold rounded-xl transition-all border border-rose-200 dark:border-rose-900/30"
                  >
                    Clear Override
                  </button>
                )}
                <button
                  type="submit"
                  disabled={savingGemini || !geminiInput.trim()}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-bold rounded-xl transition-all flex items-center gap-1.5"
                >
                  <Save size={14} />
                  {savingGemini ? 'Saving...' : 'Save Configuration'}
                </button>
              </div>
            </form>
          </div>

          {/* OpenAI API Key configuration card */}
          <div className="p-6 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-2xl space-y-6 transition-colors duration-200">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-blue-500/10 text-blue-500 rounded-xl">
                  <Shield size={20} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">OpenAI API Credentials (Optional)</h3>
                  <p className="text-slate-405 dark:text-slate-400 text-xs mt-0.5">Powers fallback quantitative model execution and document evaluations.</p>
                </div>
              </div>
              
              {/* Badge showing current status */}
              {status?.openai_active ? (
                <span className={`px-3 py-1 text-[10px] font-bold uppercase rounded-full tracking-wider flex items-center gap-1.5 ${
                  status.openai_source === 'database'
                    ? 'bg-purple-100 dark:bg-purple-900/30 border border-purple-200 dark:border-purple-855 text-purple-600 dark:text-purple-400'
                    : 'bg-emerald-100 dark:bg-emerald-900/30 border border-emerald-250 dark:border-emerald-800 text-emerald-600 dark:text-emerald-400'
                }`}>
                  <CheckCircle size={10} />
                  Active {status.openai_source === 'database' ? '(Override)' : '(System Env)'}
                </span>
              ) : (
                <span className="px-3 py-1 bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700 text-[10px] font-bold uppercase rounded-full tracking-wider">
                  Not Configured
                </span>
              )}
            </div>

            {/* Current Loaded Information */}
            {status?.openai_active && (
              <div className="p-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-900 rounded-xl space-y-1">
                <div className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Active Masked Key</div>
                <div className="text-xs font-mono text-slate-700 dark:text-slate-350">{status.openai_masked}</div>
              </div>
            )}

            {/* Input Form */}
            <form 
              onSubmit={(e) => {
                e.preventDefault();
                handleSaveSetting('openai_api_key', openaiInput, setSavingOpenai);
              }}
              className="space-y-4"
            >
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Update / Override API Key</label>
                <div className="relative">
                  <Key className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                  <input
                    type={showOpenai ? 'text' : 'password'}
                    value={openaiInput}
                    onChange={(e) => setOpenaiInput(e.target.value)}
                    placeholder={status?.openai_active ? "Leave empty to keep existing key, or input value to override" : "Enter OpenAI API Key (starts with sk-...)"}
                    className="w-full pl-10 pr-10 py-3 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-855 rounded-xl focus:outline-none focus:border-blue-500 text-sm placeholder-slate-400 text-slate-900 dark:text-white transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowOpenai(!showOpenai)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-white"
                  >
                    {showOpenai ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <div className="flex gap-3 justify-end">
                {status?.openai_source === 'database' && (
                  <button
                    type="button"
                    onClick={() => handleSaveSetting('openai_api_key', '', setSavingOpenai)}
                    className="px-4 py-2 bg-rose-50 dark:bg-rose-955/15 hover:bg-rose-100 text-rose-600 dark:text-rose-455 text-xs font-semibold rounded-xl transition-all border border-rose-200 dark:border-rose-900/30"
                  >
                    Clear Override
                  </button>
                )}
                <button
                  type="submit"
                  disabled={savingOpenai || !openaiInput.trim()}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-bold rounded-xl transition-all flex items-center gap-1.5"
                >
                  <Save size={14} />
                  {savingOpenai ? 'Saving...' : 'Save Configuration'}
                </button>
              </div>
            </form>
          </div>

        </div>

        {/* Right Column: Key Diagnostic & Info */}
        <div className="md:col-span-1 space-y-6">
          <div className="p-6 bg-gradient-to-b from-blue-500/10 to-indigo-500/5 dark:from-slate-900/80 dark:to-slate-950/50 border border-slate-200 dark:border-slate-850 rounded-2xl space-y-4 text-left transition-colors duration-200">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
              <Server className="text-blue-500" size={16} />
              AI Service Status
            </h3>
            
            <div className="space-y-3 pt-2 text-xs">
              <div className="flex justify-between items-center pb-2.5 border-b border-slate-100 dark:border-slate-855">
                <span className="text-slate-500 font-medium">Gemini 1.5 Flash</span>
                <span className={`font-bold ${status?.gemini_active ? 'text-emerald-500' : 'text-slate-400'}`}>
                  {status?.gemini_active ? 'Active' : 'Missing Key'}
                </span>
              </div>
              
              <div className="flex justify-between items-center pb-2.5 border-b border-slate-100 dark:border-slate-855">
                <span className="text-slate-500 font-medium">GPT-4o Mini</span>
                <span className={`font-bold ${status?.openai_active ? 'text-emerald-500' : 'text-slate-400'}`}>
                  {status?.openai_active ? 'Active' : 'Missing Key'}
                </span>
              </div>

              <div className="flex justify-between items-center pb-2.5 border-b border-slate-100 dark:border-slate-855">
                <span className="text-slate-500 font-medium">Local Analytics Engine</span>
                <span className="text-emerald-500 font-bold">Online</span>
              </div>

              <div className="flex justify-between items-center pb-1">
                <span className="text-slate-500 font-medium">Database System</span>
                <span className="text-blue-500 font-mono font-bold">SQLite v3</span>
              </div>
            </div>
            
            <div className="pt-2 text-[10px] text-slate-450 dark:text-slate-550 leading-relaxed bg-white/40 dark:bg-slate-950/40 border border-slate-200/50 dark:border-slate-900 p-3.5 rounded-xl">
              💡 **Aesthetics Note:** When an API key status is **Active**, the platform activates fully premium, semantic, and vision-based analysis modules in place of basic regex or rule-based heuristics.
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};

export default Settings;
