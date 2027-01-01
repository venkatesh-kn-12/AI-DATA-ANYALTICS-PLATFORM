import { apiFetch } from '../lib/api';
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { GraduationCap, Award, FileText, CheckCircle, AlertTriangle, Sparkles, Upload } from 'lucide-react';

const StudentMode = () => {
  // Placement Predictor States
  const [gpa, setGpa] = useState(3.4);
  const [projects, setProjects] = useState(2);
  const [internships, setInternships] = useState(1);
  const [backlogs, setBacklogs] = useState(0);
  const [aptitude, setAptitude] = useState(75);
  const [communication, setCommunication] = useState(80);
  const [predicting, setPredicting] = useState(false);
  const [prediction, setPrediction] = useState(null);

  // Resume Analyzer States
  const [resumeFile, setResumeFile] = useState(null);
  const [targetRole, setTargetRole] = useState('Software Engineer');
  const [analyzing, setAnalyzing] = useState(false);
  const [resumeAnalysis, setResumeAnalysis] = useState(null);
  const [error, setError] = useState('');
  const [keyStatus, setKeyStatus] = useState(null);
  const navigate = useNavigate();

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
        setKeyStatus(data);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handlePredictPlacement = async (e) => {
    e.preventDefault();
    setPredicting(true);
    setPrediction(null);
    setError('');

    try {
      const token = sessionStorage.getItem('token');
      const formData = new URLSearchParams();
      formData.append('gpa', gpa);
      formData.append('projects', projects);
      formData.append('internships', internships);
      formData.append('backlogs', backlogs);
      formData.append('aptitude', aptitude);
      formData.append('communication', communication);

      const res = await apiFetch('/api/v1/ml/student/placement', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Authorization': `Bearer ${token}`
        },
        body: formData
      });

      if (!res.ok) {
        throw new Error('Likelihood computation failed.');
      }

      const data = await res.json();
      setPrediction(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setPredicting(false);
    }
  };

  const handleResumeUpload = async (e) => {
    e.preventDefault();
    if (!resumeFile) return;

    setAnalyzing(true);
    setResumeAnalysis(null);
    setError('');

    const formData = new FormData();
    formData.append('file', resumeFile);
    formData.append('target_role', targetRole);

    try {
      const token = sessionStorage.getItem('token');
      const res = await apiFetch('/api/v1/ml/student/resume', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
        body: formData
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || 'Resume analysis failed. Check if file is PDF.');
      }

      const data = await res.json();
      setResumeAnalysis(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Title */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-slate-200 dark:border-slate-900 pb-5 transition-colors duration-200">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <GraduationCap className="text-blue-600 dark:text-blue-400" size={32} />
            Student Workspace
          </h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
            Optimize your profile for tier-1 recruitments with predictive ML placement models and structural resume parsing.
          </p>
        </div>
        
        {/* API Status Badge */}
        {keyStatus && (
          <div className="shrink-0 flex items-center">
            {keyStatus.gemini_active ? (
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs font-bold select-none">
                <Sparkles size={13} className="text-emerald-500" />
                <span>AI Resume Auditor Active</span>
              </div>
            ) : (
              <div 
                onClick={() => navigate('/settings')}
                className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 text-xs font-bold cursor-pointer hover:bg-amber-500/15 transition-all select-none animate-pulse"
              >
                <AlertTriangle size={13} className="text-amber-500" />
                <span>AI Auditor Inactive — Click to Configure</span>
              </div>
            )}
          </div>
        )}
      </div>

      {error && (
        <div className="p-4 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/50 text-red-650 dark:text-red-400 text-sm rounded-xl">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Placement Predictor Column */}
        <div className="p-6 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-2xl space-y-6 h-fit transition-colors duration-200">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
            <Award className="text-blue-600 dark:text-blue-400" size={20} />
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Illustrative readiness score Evaluator</h2>
          </div>

          <form onSubmit={handlePredictPlacement} className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-605 dark:text-slate-400">Cumulative GPA (4.0 Scale)</label>
              <input
                type="number"
                step="0.05"
                min="1.0"
                max="4.0"
                value={gpa}
                onChange={(e) => setGpa(parseFloat(e.target.value) || 0.0)}
                className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:border-blue-500 text-xs text-slate-900 dark:text-white transition-all"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-605 dark:text-slate-400">Personal Projects</label>
              <input
                type="number"
                min="0"
                max="10"
                value={projects}
                onChange={(e) => setProjects(parseInt(e.target.value) || 0)}
                className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-955/60 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:border-blue-500 text-xs text-slate-900 dark:text-white transition-all"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-605 dark:text-slate-400">Internships Completed</label>
              <input
                type="number"
                min="0"
                max="5"
                value={internships}
                onChange={(e) => setInternships(parseInt(e.target.value) || 0)}
                className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-955/60 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:border-blue-500 text-xs text-slate-900 dark:text-white transition-all"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-605 dark:text-slate-400">Active Backlogs</label>
              <input
                type="number"
                min="0"
                max="5"
                value={backlogs}
                onChange={(e) => setBacklogs(parseInt(e.target.value) || 0)}
                className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-955/60 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:border-blue-500 text-xs text-slate-900 dark:text-white transition-all"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-605 dark:text-slate-400">Technical Aptitude (0-100)</label>
              <input
                type="number"
                min="0"
                max="100"
                value={aptitude}
                onChange={(e) => setAptitude(parseFloat(e.target.value) || 0)}
                className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-955/60 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:border-blue-500 text-xs text-slate-900 dark:text-white transition-all"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-605 dark:text-slate-400">Communication Skills (0-100)</label>
              <input
                type="number"
                min="0"
                max="100"
                value={communication}
                onChange={(e) => setCommunication(parseFloat(e.target.value) || 0)}
                className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-955/60 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:border-blue-500 text-xs text-slate-900 dark:text-white transition-all"
              />
            </div>

            <button
              type="submit"
              disabled={predicting}
              className="col-span-2 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-semibold rounded-xl transition-all shadow-md shadow-blue-500/25 disabled:opacity-50"
            >
              {predicting ? 'Evaluating metrics...' : 'Calculate Readiness Score'}
            </button>
          </form>

          {/* Predict Result Gauge */}
          {prediction && (
            <div className="p-5 bg-slate-50 dark:bg-slate-955/60 border border-slate-200 dark:border-slate-800 rounded-xl space-y-4 transition-colors duration-200">
              <div className="flex justify-between items-center">
                <span className="text-xs text-slate-500 font-bold uppercase">Illustrative readiness score</span>
                <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase ${
                  prediction.status === 'High Likelihood' ? 'bg-emerald-50 border border-emerald-200 text-emerald-600 dark:bg-emerald-950 dark:border-emerald-800/50 dark:text-emerald-400' : 'bg-yellow-50 border border-yellow-250 text-yellow-600 dark:bg-yellow-950 dark:border-yellow-800/50 dark:text-yellow-500'
                }`}>
                  Heuristic · not a probability
                </span>
              </div>
              <div className="flex gap-4 items-center justify-around py-2">
                <div className="text-3xl font-extrabold text-slate-900 dark:text-white">{prediction.placement_chance} / 100</div>
                <div className="h-4 w-px bg-slate-200 dark:bg-slate-850"></div>
                <ul className="text-[11px] text-slate-600 dark:text-slate-400 font-medium space-y-1.5 grow max-w-xs pl-2 list-disc">
                  {prediction.recommendations.slice(0, 3).map((rec, i) => (
                    <li key={i}>{rec}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>

        {/* Resume Analyzer Column */}
        <div className="p-6 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-2xl space-y-6 transition-colors duration-200">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
            <FileText className="text-purple-650 dark:text-purple-400" size={20} />
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Smart Resume Scanner (PDF)</h2>
          </div>

          <form onSubmit={handleResumeUpload} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-550 dark:text-slate-450">Target Role Title</label>
              <select
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:border-blue-500 text-slate-900 dark:text-white transition-all"
              >
                <option value="Software Engineer" className="bg-white dark:bg-slate-950 text-slate-900 dark:text-white">Software Engineer</option>
                <option value="Data Scientist" className="bg-white dark:bg-slate-950 text-slate-900 dark:text-white">Data Scientist</option>
                <option value="Data Analyst" className="bg-white dark:bg-slate-950 text-slate-900 dark:text-white">Data Analyst</option>
                <option value="Web Developer" className="bg-white dark:bg-slate-950 text-slate-900 dark:text-white">Web Developer</option>
              </select>
            </div>

            <div className="border-2 border-dashed border-slate-250 dark:border-slate-800 hover:border-purple-500/50 rounded-xl p-6 text-center transition-all cursor-pointer relative bg-slate-55 dark:bg-slate-950/15">
              <input
                type="file"
                required
                onChange={(e) => setResumeFile(e.target.files[0])}
                className="absolute inset-0 opacity-0 cursor-pointer"
                accept=".pdf"
              />
              <Upload className="mx-auto text-slate-400 dark:text-slate-500 mb-2" size={30} />
              <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                {resumeFile ? `Selected: ${resumeFile.name}` : 'Select PDF resume file'}
              </p>
            </div>

            <button
              type="submit"
              disabled={analyzing || !resumeFile}
              className="w-full py-3 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white font-semibold rounded-xl transition-all shadow-md shadow-purple-500/25 disabled:opacity-50"
            >
              {analyzing ? 'Scanning structures...' : 'Analyze Resume PDF'}
            </button>
          </form>

          {/* Resume Analysis Display */}
          {resumeAnalysis && (
            <div className="space-y-4 pt-2">
              <div className="p-4 bg-slate-50 dark:bg-slate-955/60 border border-slate-200 dark:border-slate-800 rounded-xl flex items-center justify-between transition-colors duration-200">
                <div>
                  <div className="text-xs text-slate-500 font-bold uppercase tracking-wider">ATS Alignment Score</div>
                  <div className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1">{resumeAnalysis.score} / 100</div>
                </div>
                <div className="text-right">
                  <div className="text-xs text-slate-500 font-bold uppercase tracking-wider">Role Keyword Match</div>
                  <div className="text-sm font-extrabold text-purple-650 dark:text-purple-400 mt-1">{resumeAnalysis.role_match_percentage}%</div>
                </div>
              </div>

              {/* Skills and Recommendations */}
              <div className="space-y-3">
                {resumeAnalysis.skills_detected?.length > 0 && (
                  <div className="space-y-1">
                    <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Skills Found:</div>
                    <div className="flex flex-wrap gap-1">
                      {resumeAnalysis.skills_detected.slice(0, 8).map((sk, idx) => (
                        <span key={idx} className="px-2 py-0.5 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-850 text-slate-700 dark:text-slate-300 font-mono text-[10px] rounded">
                          {sk}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {resumeAnalysis.missing_skills?.length > 0 && (
                  <div className="space-y-1">
                    <div className="text-[10px] font-bold text-rose-500/80 uppercase tracking-wider">Missing Required Skills:</div>
                    <div className="flex flex-wrap gap-1">
                      {resumeAnalysis.missing_skills.map((sk, idx) => (
                        <span key={idx} className="px-2 py-0.5 bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/30 text-rose-600 dark:text-rose-400 font-mono text-[10px] rounded">
                          {sk}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-1.5 pt-1">
                  <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1">
                    <Sparkles size={11} className="text-yellow-500 dark:text-yellow-400" />
                    Recommended Adjustments:
                  </div>
                  <ul className="text-xs text-slate-650 dark:text-slate-300 leading-relaxed font-medium space-y-1 list-disc pl-4">
                    {resumeAnalysis.recommendations.map((rec, i) => (
                      <li key={i}>{rec}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default StudentMode;
