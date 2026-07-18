import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Wand2, AlertTriangle, Play, CheckCircle, BarChart3, RotateCcw, ShieldCheck } from 'lucide-react';

const Cleaning = () => {
  const [activeFileId, setActiveFileId] = useState(null);
  const [activeFile, setActiveFile] = useState(null);
  const [imputeMethod, setImputeMethod] = useState('mean');
  const [removeDuplicates, setRemoveDuplicates] = useState(true);
  const [removeOutliers, setRemoveOutliers] = useState(true);
  const [detectTypes, setDetectTypes] = useState(true);
  
  const [cleaning, setCleaning] = useState(false);
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');
  const [revertSuccess, setRevertSuccess] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const storedActive = localStorage.getItem('activeFileId');
    if (storedActive) {
      setActiveFileId(storedActive);
      fetchFileDetails(storedActive);
    }
  }, []);

  const fetchFileDetails = async (id) => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`http://localhost:8000/api/v1/data/files/${id}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setActiveFile(data);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleRevert = async () => {
    if (!window.confirm("Revert to original? All cleaning changes will be discarded and the raw file will become active.")) return;
    
    setCleaning(true);
    setError('');
    setReport(null);
    setRevertSuccess(false);

    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`http://localhost:8000/api/v1/data/files/${activeFileId}/revert`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.detail || 'Reverting failed.');
      }

      // Refresh file metadata and show success banner
      await fetchFileDetails(activeFileId);
      setRevertSuccess(true);
      // Auto-dismiss success banner after 5s
      setTimeout(() => setRevertSuccess(false), 5000);
    } catch (err) {
      setError(err.message);
    } finally {
      setCleaning(false);
    }
  };

  const handleClean = async (e) => {
    e.preventDefault();
    setCleaning(true);
    setError('');
    setReport(null);

    try {
      const token = localStorage.getItem('token');
      const res = await fetch('http://localhost:8000/api/v1/data/clean', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          file_id: activeFileId,
          impute_method: imputeMethod,
          remove_duplicates: removeDuplicates,
          remove_outliers: removeOutliers,
          detect_types: detectTypes
        })
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.detail || 'Data cleaning failed.');
      }

      const data = await res.json();
      setReport(data);
      
      // Update local file metadata cache
      fetchFileDetails(activeFileId);
    } catch (err) {
      setError(err.message);
    } finally {
      setCleaning(false);
    }
  };

  if (!activeFileId) {
    return (
      <div className="text-center py-16 border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/20 max-w-4xl mx-auto rounded-3xl p-8 space-y-4 transition-colors duration-200">
        <AlertTriangle className="mx-auto text-yellow-500" size={48} />
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">No Active Dataset Selected</h2>
        <p className="text-slate-650 dark:text-slate-400 text-sm max-w-md mx-auto">
          Please upload and activate a tabular dataset (CSV, Excel, or JSON) in the Data Upload module before accessing the cleaning console.
        </p>
        <button
          onClick={() => navigate('/upload')}
          className="px-6 py-2.5 bg-blue-600 hover:bg-blue-500 rounded-xl text-white font-medium transition-all"
        >
          Go to Upload Module
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Title */}
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold text-slate-900 dark:text-white">Data Cleaning Console</h1>
        <p className="text-slate-600 dark:text-slate-400 text-sm">
          Run automated missing value imputation, duplicate filtering, and outlier capping algorithms on <strong className="text-blue-650 dark:text-blue-400">{activeFile?.filename}</strong>.
        </p>
      </div>

      {error && (
        <div className="p-4 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/50 text-red-650 dark:text-red-400 text-sm rounded-xl flex items-center gap-2">
          <AlertTriangle size={15} className="shrink-0" />
          {error}
        </div>
      )}

      {revertSuccess && (
        <div className="flex items-center gap-3 p-4 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/50 text-emerald-700 dark:text-emerald-400 text-sm rounded-xl animate-pulse-once">
          <ShieldCheck size={18} className="shrink-0 text-emerald-500" />
          <div>
            <p className="font-semibold">Dataset successfully reverted to original form.</p>
            <p className="text-xs opacity-70 mt-0.5">The raw, unmodified file is now active. You can run the cleaner again with new settings.</p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Cleaning Options Panel */}
        <div className="lg:col-span-1 p-6 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-2xl h-fit space-y-6 transition-colors duration-200">
          <h3 className="text-lg font-semibold text-slate-900 dark:text-white">Configure Algorithms</h3>
          
          <form onSubmit={handleClean} className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-700 dark:text-slate-300">Missing Values Imputation</label>
              <select
                value={imputeMethod}
                onChange={(e) => setImputeMethod(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:border-blue-500 text-slate-900 dark:text-white transition-all"
              >
                <option value="mean" className="bg-white dark:bg-slate-950 text-slate-900 dark:text-white">Mean (Numerical Only)</option>
                <option value="median" className="bg-white dark:bg-slate-950 text-slate-900 dark:text-white">Median (Numerical Only)</option>
                <option value="mode" className="bg-white dark:bg-slate-950 text-slate-900 dark:text-white">Mode (Highly Recommended)</option>
                <option value="drop" className="bg-white dark:bg-slate-950 text-slate-900 dark:text-white">Drop Rows with Missing Values</option>
              </select>
            </div>

            <div className="space-y-3 pt-2">
              <label className="flex items-center gap-3 text-sm font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={removeDuplicates}
                  onChange={(e) => setRemoveDuplicates(e.target.checked)}
                  className="h-4 w-4 rounded bg-slate-50 dark:bg-slate-950 border-slate-300 dark:border-slate-800 text-blue-600 focus:ring-0"
                />
                <span>Remove Duplicate Rows</span>
              </label>

              <label className="flex items-center gap-3 text-sm font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={removeOutliers}
                  onChange={(e) => setRemoveOutliers(e.target.checked)}
                  className="h-4 w-4 rounded bg-slate-50 dark:bg-slate-950 border-slate-300 dark:border-slate-800 text-blue-600 focus:ring-0"
                />
                <span>Cap Numerical Outliers (IQR)</span>
              </label>

              <label className="flex items-center gap-3 text-sm font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={detectTypes}
                  onChange={(e) => setDetectTypes(e.target.checked)}
                  className="h-4 w-4 rounded bg-slate-50 dark:bg-slate-950 border-slate-300 dark:border-slate-800 text-blue-600 focus:ring-0"
                />
                <span>Auto-Parse Dates & Types</span>
              </label>
            </div>

            <button
              type="submit"
              disabled={cleaning}
              className="flex items-center justify-center gap-2 w-full mt-4 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-medium rounded-xl transition-all shadow-md shadow-blue-500/25 disabled:opacity-50"
            >
              {cleaning ? (
                <>
                  <div className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full"></div>
                  <span>Running Cleaner...</span>
                </>
              ) : (
                <>
                  <Play size={16} />
                  <span>Clean Dataset</span>
                </>
              )}
            </button>
            {activeFile?.clean_filepath ? (
              <button
                type="button"
                onClick={handleRevert}
                disabled={cleaning}
                className="flex items-center justify-center gap-2 w-full mt-2.5 py-3 bg-amber-50 hover:bg-amber-100 dark:bg-amber-900/20 dark:hover:bg-amber-900/30 border border-amber-200 dark:border-amber-800/50 text-amber-700 dark:text-amber-400 font-medium rounded-xl transition-all disabled:opacity-50"
              >
                <RotateCcw size={15} className={cleaning ? 'animate-spin' : ''} />
                <span>Revert to Original</span>
              </button>
            ) : revertSuccess ? (
              <div className="flex items-center justify-center gap-2 w-full mt-2.5 py-2.5 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800/40 text-emerald-600 dark:text-emerald-400 text-sm font-medium rounded-xl">
                <ShieldCheck size={14} />
                <span>Original file is active</span>
              </div>
            ) : null}
          </form>
        </div>

        {/* Cleaning Report / Output Panel */}
        <div className="lg:col-span-2 space-y-6">
          {!report ? (
            <div className="p-6 border border-slate-200 dark:border-slate-800 rounded-2xl bg-slate-50 dark:bg-slate-900/25 h-full flex flex-col items-center justify-center text-center py-16 transition-colors duration-200">
              <Wand2 className="text-slate-400 dark:text-slate-650 mb-4" size={40} />
              <p className="text-slate-700 dark:text-slate-400 font-medium">Console is ready.</p>
              <p className="text-xs text-slate-550 dark:text-slate-500 max-w-sm mt-1">Configure options on the left and run the data cleaner to inspect structural shifts.</p>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Stats Card comparison */}
              <div className="p-6 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-2xl transition-colors duration-200">
                <div className="flex items-center gap-2 mb-4">
                  <CheckCircle className="text-emerald-500 dark:text-emerald-400" size={20} />
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">Cleaning Summary Report</h3>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
                  <div className="p-4 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl">
                    <div className="text-xs text-slate-500">Rows Before/After</div>
                    <div className="text-lg font-bold text-slate-900 dark:text-white mt-1">
                      {report.stats_before.rows} &rarr; {report.stats_after.rows}
                    </div>
                  </div>
                  <div className="p-4 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl">
                    <div className="text-xs text-slate-500">Missing Cells</div>
                    <div className="text-lg font-bold text-slate-900 dark:text-white mt-1">
                      {report.stats_before.missing_cells} &rarr; {report.stats_after.missing_cells}
                    </div>
                  </div>
                  <div className="p-4 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl">
                    <div className="text-xs text-slate-500">Duplicates Removed</div>
                    <div className="text-lg font-bold text-slate-900 dark:text-white mt-1">
                      {report.stats_before.duplicate_rows - report.stats_after.duplicate_rows}
                    </div>
                  </div>
                  <div className="p-4 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl">
                    <div className="text-xs text-slate-500">Outliers Capped</div>
                    <div className="text-lg font-bold text-slate-900 dark:text-white mt-1">
                      {Object.values(report.outlier_stats).reduce((a, b) => a + b, 0)}
                    </div>
                  </div>
                </div>
              </div>

              {/* Cleaning Logs list */}
              <div className="p-6 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-2xl transition-colors duration-200">
                <h3 className="text-base font-semibold text-slate-900 dark:text-white mb-4">Operations Log</h3>
                <ul className="space-y-2 max-h-56 overflow-y-auto pr-2">
                  {report.cleaning_logs.map((log, idx) => (
                    <li key={idx} className="flex gap-2.5 text-sm text-slate-700 dark:text-slate-300 font-mono">
                      <span className="text-blue-500 shrink-0">&gt;</span>
                      <span>{log}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Next Steps Card */}
              <div className="p-5 bg-gradient-to-r from-blue-500/10 via-indigo-500/5 to-purple-500/10 border border-slate-200/80 dark:from-blue-900/10 dark:to-indigo-900/10 dark:border-blue-900/30 rounded-2xl flex items-center justify-between transition-colors duration-200">
                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">Ready for Insights?</h4>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">Your clean dataset is active. Proceed to the Analytics page to view distributions and recommended charts.</p>
                </div>
                <button
                  onClick={() => navigate('/analysis')}
                  className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-500 rounded-xl text-white text-xs font-semibold transition-all shrink-0"
                >
                  <BarChart3 size={14} />
                  <span>Run Analytics</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Cleaning;
