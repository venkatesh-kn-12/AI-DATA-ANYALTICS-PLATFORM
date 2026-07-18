import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell, 
  ScatterChart, Scatter, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer 
} from 'recharts';
import { 
  Play, Settings, CheckCircle, AlertTriangle, Cpu, Brain, TrendingUp, Sparkles 
} from 'lucide-react';

const getLogicalBounds = (min, max) => {
  // Floor min to nearest clean number below the actual min
  const roundMin = (v) => {
    if (v >= 0) return 0;
    if (v >= -10) return Math.floor(v / 5) * 5;
    const mag = Math.pow(10, Math.floor(Math.log10(Math.abs(v))));
    return Math.floor(v / mag) * mag;
  };

  // Ceil max to the nearest "clean" step above the actual max.
  // These known-scale breakpoints prevent Linear Regression's extrapolation
  // from being accepted as a valid output (e.g. GPA cannot exceed 5.0 or 10.0).
  const roundMax = (v) => {
    if (v <= 1)   return 1;   // proportion / binary (0 or 1)
    if (v <= 4.2) return 4;   // GPA on US 4.0 scale
    if (v <= 5)   return 5;   // GPA on Indian 5-point scale OR 5-star rating
    if (v <= 10)  return 10;  // GPA on Indian 10-point scale OR 10-point score
    // For larger values: round up to nearest clean step that isn't > 50% above actual max
    const steps = [5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000];
    for (const step of steps) {
      const rounded = Math.ceil(v / step) * step;
      if (rounded <= v * 1.5) return rounded;
    }
    // Fallback: round up to nearest order-of-magnitude
    const magnitude = Math.pow(10, Math.floor(Math.log10(v)));
    return Math.ceil(v / magnitude) * magnitude;
  };

  return { min: roundMin(min), max: roundMax(max) };
};


const MachineLearning = () => {
  const [activeFileId, setActiveFileId] = useState(null);
  const [activeFile, setActiveFile] = useState(null);
  const [columns, setColumns] = useState([]);
  const [taskType, setTaskType] = useState('classification');
  const [targetColumn, setTargetColumn] = useState('');
  const [features, setFeatures] = useState([]);
  const [splitRatio, setSplitRatio] = useState(0.2);
  const [dateColumn, setDateColumn] = useState('');
  const [forecastPeriods, setForecastPeriods] = useState(12);

  const [training, setTraining] = useState(false);
  const [forecasting, setForecasting] = useState(false);
  const [results, setResults] = useState(null);
  const [forecastResults, setForecastResults] = useState(null);
  const [error, setError] = useState('');
  
  const [explaining, setExplaining] = useState(false);
  const [explanation, setExplanation] = useState('');
  const [keyStatus, setKeyStatus] = useState(null);

  const fetchKeysStatus = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('http://localhost:8000/api/v1/auth/keys-status', {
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

  const handleExplainModel = async () => {
    if (!results?.model_id) return;
    setExplaining(true);
    setError('');
    setExplanation('');
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('http://localhost:8000/api/v1/ml/explain-model', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}` 
        },
        body: JSON.stringify({
          model_id: results.model_id
        })
      });
      if (res.ok) {
        const data = await res.json();
        setExplanation(data.explanation);
      } else {
        const err = await res.json();
        throw new Error(err.detail || 'Model explanation failed.');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setExplaining(false);
    }
  };

  // Playground prediction states
  const [playgroundInputs, setPlaygroundInputs] = useState({});
  const [predictionResult, setPredictionResult] = useState(null);
  const [predicting, setPredicting] = useState(false);
  const [predictionError, setPredictionError] = useState('');
  const [analysisStats, setAnalysisStats] = useState(null);

  const navigate = useNavigate();

  useEffect(() => {
    const storedActive = localStorage.getItem('activeFileId');
    if (storedActive) {
      setActiveFileId(storedActive);
      fetchFileDetails(storedActive);
    }
    fetchKeysStatus();
  }, []);

  useEffect(() => {
    // Reset selections on task change
    setTargetColumn('');
    setFeatures([]);
    setDateColumn('');
    setResults(null);
    setForecastResults(null);
    setPredictionResult(null);
    setExplanation('');
  }, [taskType]);

  const fetchFileDetails = async (id) => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`http://localhost:8000/api/v1/data/files/${id}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setActiveFile(data);
        if (data.metadata_json) {
          const meta = JSON.parse(data.metadata_json);
          setColumns(meta.columns || []);
        }
        
        // Fetch stats for min/max placeholders
        try {
          const statRes = await fetch(`http://localhost:8000/api/v1/data/files/${id}/analyze`, {
            headers: { 'Authorization': `Bearer ${token}` }
          });
          if (statRes.ok) {
            const statData = await statRes.json();
            setAnalysisStats(statData.summary_stats);
          }
        } catch (e) {
          console.error("Could not fetch stats", e);
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleFeatureToggle = (col) => {
    setFeatures(prev => 
      prev.includes(col) ? prev.filter(f => f !== col) : [...prev, col]
    );
  };

  const handleTrain = async (e) => {
    e.preventDefault();
    setTraining(true);
    setError('');
    setResults(null);
    setPredictionResult(null);

    try {
      const token = localStorage.getItem('token');
      const res = await fetch('http://localhost:8000/api/v1/ml/train', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          file_id: activeFileId,
          task_type: taskType,
          target_column: targetColumn,
          features: features,
          split_ratio: splitRatio
        })
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.detail || 'Model training failed.');
      }

      const data = await res.json();
      setResults(data);
      setExplanation('');
      
      // Initialize playground inputs with default empty values
      const initInputs = {};
      features.forEach(f => {
        initInputs[f] = '';
      });
      setPlaygroundInputs(initInputs);

    } catch (err) {
      setError(err.message);
    } finally {
      setTraining(false);
    }
  };

  const handleForecast = async (e) => {
    e.preventDefault();
    setForecasting(true);
    setError('');
    setForecastResults(null);

    try {
      const token = localStorage.getItem('token');
      const res = await fetch('http://localhost:8000/api/v1/ml/forecast', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          file_id: activeFileId,
          date_column: dateColumn,
          value_column: targetColumn,
          periods: forecastPeriods
        })
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.detail || 'Time-series forecasting failed.');
      }

      const data = await res.json();
      setForecastResults(data);

    } catch (err) {
      setError(err.message);
    } finally {
      setForecasting(false);
    }
  };

  const handlePlaygroundChange = (feat, val) => {
    setPlaygroundInputs(prev => ({
      ...prev,
      [feat]: val
    }));
  };

  const handlePredict = async (e) => {
    e.preventDefault();
    setPredicting(true);
    setPredictionResult(null);
    setPredictionError('');

    // Pre-submit range validation
    if (analysisStats) {
      for (const feat of features) {
        const stat = analysisStats[feat];
        if (stat && stat.type === 'numeric') {
          const bounds = getLogicalBounds(stat.min, stat.max);
          const val = parseFloat(playgroundInputs[feat]);
          if (isNaN(val)) {
            setPredictionError(`"${feat}" requires a numeric value.`);
            setPredicting(false);
            return;
          }
          if (val < bounds.min || val > bounds.max) {
            setPredictionError(`"${feat}" must be between ${bounds.min} and ${bounds.max}. You entered: ${val}`);
            setPredicting(false);
            return;
          }
        }
      }
    }

    try {
      const token = localStorage.getItem('token');
      const res = await fetch('http://localhost:8000/api/v1/ml/predict', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          file_id: activeFileId,
          model_id: results.model_id,
          input_data: playgroundInputs
        })
      });

      if (!res.ok) {
        const errData = await res.json();
        let errorMsg = 'Prediction inference failed.';
        if (errData.detail) {
          if (Array.isArray(errData.detail)) {
            // Map FastAPI validation errors
            errorMsg = errData.detail.map(e => {
              const field = e.loc[e.loc.length - 1];
              return `${field}: ${e.msg}`;
            }).join(' | ');
          } else if (typeof errData.detail === 'string') {
            errorMsg = errData.detail;
          } else {
            errorMsg = JSON.stringify(errData.detail);
          }
        }
        throw new Error(errorMsg);
      }

      const data = await res.json();
      setPredictionResult(data.prediction);
    } catch (err) {
      setPredictionError(err.message);
    } finally {
      setPredicting(false);
    }
  };

  if (!activeFileId) {
    return (
      <div className="text-center py-16 border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/20 max-w-4xl mx-auto rounded-3xl p-8 space-y-4 transition-colors duration-200">
        <AlertTriangle className="mx-auto text-yellow-500" size={48} />
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">No Active Dataset Selected</h2>
        <p className="text-slate-650 dark:text-slate-400 text-sm max-w-md mx-auto">
          Please upload and activate a dataset in the Data Upload module before accessing AutoML.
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
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Title */}
      <div className="flex flex-col gap-2 border-b border-slate-200 dark:border-slate-900 pb-5 transition-colors duration-200">
        <h1 className="text-3xl font-bold text-slate-900 dark:text-white">AutoML Studio</h1>
        <p className="text-slate-600 dark:text-slate-400 text-sm">
          Run automated model comparison, training, predictions, and time-series forecasts on <strong className="text-blue-650 dark:text-blue-400">{activeFile?.filename}</strong>.
        </p>
      </div>

      {error && (
        <div className="p-4 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/50 text-red-650 dark:text-red-400 text-sm rounded-xl">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* ML Configuration Panel */}
        <div className="lg:col-span-1 p-6 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-2xl space-y-6 h-fit transition-colors duration-200">
          <div className="flex items-center gap-2 mb-2">
            <Settings className="text-blue-600 dark:text-blue-400" size={20} />
            <h3 className="text-lg font-semibold text-slate-900 dark:text-white">Pipeline Settings</h3>
          </div>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Analysis Task</label>
              <select
                value={taskType}
                onChange={(e) => setTaskType(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:border-blue-500 text-slate-905 dark:text-white transition-all"
              >
                <option value="classification" className="bg-white dark:bg-slate-950 text-slate-900 dark:text-white">Classification (Predict Category)</option>
                <option value="regression" className="bg-white dark:bg-slate-950 text-slate-900 dark:text-white">Regression (Predict Number)</option>
                <option value="clustering" className="bg-white dark:bg-slate-950 text-slate-900 dark:text-white">Clustering (Group Records)</option>
                <option value="forecasting" className="bg-white dark:bg-slate-950 text-slate-900 dark:text-white">Forecasting (Time Series)</option>
              </select>
            </div>

            {taskType !== 'clustering' && (
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Target Variable (Y)</label>
                <select
                  value={targetColumn}
                  onChange={(e) => setTargetColumn(e.target.value)}
                  className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:border-blue-500 text-slate-905 dark:text-white transition-all"
                >
                  <option value="" className="bg-white dark:bg-slate-950 text-slate-900 dark:text-white">Select target...</option>
                  {columns.map(col => (
                    <option key={col} value={col} className="bg-white dark:bg-slate-950 text-slate-900 dark:text-white">{col}</option>
                  ))}
                </select>
              </div>
            )}

            {taskType === 'forecasting' && (
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Date/Time Column</label>
                <select
                  value={dateColumn}
                  onChange={(e) => setDateColumn(e.target.value)}
                  className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:border-blue-500 text-slate-905 dark:text-white transition-all"
                >
                  <option value="" className="bg-white dark:bg-slate-950 text-slate-900 dark:text-white">Select date column...</option>
                  {columns.map(col => (
                    <option key={col} value={col} className="bg-white dark:bg-slate-950 text-slate-900 dark:text-white">{col}</option>
                  ))}
                </select>
              </div>
            )}

            {taskType !== 'forecasting' && (
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Predictor Features (X)</label>
                <div className="max-h-48 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-xl p-3 bg-slate-50 dark:bg-slate-950/30 space-y-2 transition-all">
                  {columns.map(col => {
                    if (col === targetColumn) return null;
                    return (
                      <label key={col} className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer hover:text-slate-950 dark:hover:text-white">
                        <input
                          type="checkbox"
                          checked={features.includes(col)}
                          onChange={() => handleFeatureToggle(col)}
                          className="h-3.5 w-3.5 rounded bg-slate-50 dark:bg-slate-950 border-slate-300 dark:border-slate-800 text-blue-600 focus:ring-0"
                        />
                        <span className="truncate">{col}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            {taskType === 'forecasting' ? (
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Forecast Horizon (Periods)</label>
                <input
                  type="number"
                  min="1"
                  max="48"
                  value={forecastPeriods}
                  onChange={(e) => setForecastPeriods(parseInt(e.target.value) || 12)}
                  className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:border-blue-500 text-slate-905 dark:text-white transition-all"
                />
              </div>
            ) : taskType === 'clustering' ? (
              <div className="p-3 bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-900/40 rounded-xl text-xs text-blue-700 dark:text-blue-400">
                <span className="font-semibold">No validation split needed.</span> Clustering uses the full dataset — there is no target to predict, so train/test splitting is not applicable.
              </div>
            ) : (
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  <span>Validation Split</span>
                  <span className="text-slate-800 dark:text-slate-300">{(splitRatio * 100).toFixed(0)}%</span>
                </div>
                <input
                  type="range"
                  min="0.1"
                  max="0.4"
                  step="0.05"
                  value={splitRatio}
                  onChange={(e) => setSplitRatio(parseFloat(e.target.value))}
                  className="w-full h-1 bg-slate-200 dark:bg-slate-800 rounded-lg appearance-none cursor-pointer"
                />
              </div>
            )}

            {taskType === 'forecasting' ? (
              <button
                onClick={handleForecast}
                disabled={forecasting || !dateColumn || !targetColumn}
                className="flex items-center justify-center gap-2 w-full mt-4 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-medium rounded-xl transition-all shadow-md shadow-blue-500/25 disabled:opacity-50"
              >
                {forecasting ? (
                  <>
                    <div className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full"></div>
                    <span>Computing Forecast...</span>
                  </>
                ) : (
                  <>
                    <TrendingUp size={16} />
                    <span>Run Forecasting</span>
                  </>
                )}
              </button>
            ) : (
              <button
                onClick={handleTrain}
                disabled={training || features.length === 0 || (!targetColumn && taskType !== 'clustering')}
                className="flex items-center justify-center gap-2 w-full mt-4 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-medium rounded-xl transition-all shadow-md shadow-blue-500/25 disabled:opacity-50"
              >
                {training ? (
                  <>
                    <div className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full"></div>
                    <span>Training AutoML...</span>
                  </>
                ) : (
                  <>
                    <Play size={16} />
                    <span>Train AutoML Model</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* AutoML Results / Forecast / Playground Column */}
        <div className="lg:col-span-2 space-y-6">
          {/* Default State */}
          {!results && !forecastResults && (
            <div className="p-6 border border-slate-200 dark:border-slate-800 rounded-2xl bg-slate-50 dark:bg-slate-900/25 h-full flex flex-col items-center justify-center text-center py-20 transition-colors duration-200">
              <Brain className="text-slate-400 dark:text-slate-650 mb-4" size={40} />
              <p className="text-slate-700 dark:text-slate-400 font-medium">Model trainer is ready.</p>
              <p className="text-xs text-slate-500 max-w-sm mt-1">Select the target, select your predictor variables, and click Train to inspect evaluations and prediction playground.</p>
            </div>
          )}

          {/* Forecasting Results Visuals */}
          {taskType === 'forecasting' && forecastResults && (
            <div className="p-6 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-2xl space-y-6 transition-colors duration-200">
              <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                <CheckCircle className="text-emerald-500 dark:text-emerald-400" size={18} />
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">Forecasting Projections</h3>
              </div>

              <div className="h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={forecastResults.data} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--grid-stroke)" />
                    <XAxis dataKey="date" stroke="var(--axis-stroke)" />
                    <YAxis stroke="var(--axis-stroke)" />
                    <Tooltip contentStyle={{ backgroundColor: 'var(--tooltip-bg)', borderColor: 'var(--tooltip-border)', color: 'var(--tooltip-text)' }} labelStyle={{ color: 'var(--tooltip-text)' }} />
                    <Line type="monotone" dataKey="value" stroke="#3b82f6" strokeWidth={3} dot={{ fill: '#3b82f6', r: 3 }} activeDot={{ r: 5 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>

              <div className="p-4 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl text-xs space-y-2">
                <div className="text-slate-500 font-semibold uppercase tracking-wider text-[10px]">Forecast Summary</div>
                <p className="text-slate-600 dark:text-slate-300">
                  Model fitted historical data of <strong className="text-slate-900 dark:text-white">{forecastResults.historical_count}</strong> periods and successfully projected future values for <strong className="text-blue-600 dark:text-blue-400">{forecastResults.forecast_count}</strong> future periods.
                </p>
              </div>
            </div>
          )}

          {/* Training Model Results */}
          {taskType !== 'forecasting' && results && (
            <div className="space-y-6">
              {/* Leaderboard and Metrics comparison */}
              <div className="p-6 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-2xl transition-colors duration-200">
                <div className="flex items-center gap-2 mb-4 pb-3 border-b border-slate-100 dark:border-slate-800">
                  <Cpu className="text-blue-500 dark:text-blue-400" size={18} />
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">AutoML Leaderboard</h3>
                </div>

                <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl mb-4">
                  <table className="w-full text-left border-collapse text-xs font-mono">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                        <th className="p-3 pl-4">Model Name</th>
                        {taskType === 'classification' && (
                          <>
                            <th className="p-3 text-right">Accuracy</th>
                            <th className="p-3 text-right">F1-Score</th>
                            <th className="p-3 text-right">Precision</th>
                            <th className="p-3 text-right pr-4">Recall</th>
                          </>
                        )}
                        {taskType === 'regression' && (
                          <>
                            <th className="p-3 text-right">R² Score</th>
                            <th className="p-3 text-right">MSE</th>
                            <th className="p-3 text-right pr-4">MAE</th>
                          </>
                        )}
                        {taskType === 'clustering' && (
                          <th className="p-3 text-right pr-4">Inertia Score</th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/40 text-slate-700 dark:text-slate-300">
                      {results.metrics.map((m, idx) => (
                        <tr 
                          key={idx} 
                          className={`hover:bg-slate-50 dark:hover:bg-slate-950/20 ${
                            m.model_name === results.best_model ? 'bg-blue-50/50 dark:bg-blue-600/5 font-semibold' : ''
                          }`}
                        >
                          <td className="p-3 pl-4 font-bold text-slate-900 dark:text-white truncate max-w-[150px] flex items-center gap-2">
                            <span>{m.model_name.replace('_', ' ').toUpperCase()}</span>
                            {m.model_name === results.best_model && (
                              <span className="inline-flex px-1.5 py-0.5 rounded text-[9px] font-bold uppercase bg-blue-100 dark:bg-blue-900 border border-blue-200 dark:border-blue-700/50 text-blue-700 dark:text-blue-400 font-sans">Best</span>
                            )}
                          </td>
                          {taskType === 'classification' && (
                            <>
                              <td className="p-3 text-right">{(m.accuracy * 100).toFixed(1)}%</td>
                              <td className="p-3 text-right">{(m.f1_score * 100).toFixed(1)}%</td>
                              <td className="p-3 text-right">{(m.precision * 100).toFixed(1)}%</td>
                              <td className="p-3 text-right pr-4">{(m.recall * 100).toFixed(1)}%</td>
                            </>
                          )}
                          {taskType === 'regression' && (
                            <>
                              <td className="p-3 text-right">{m.r2_score.toFixed(3)}</td>
                              <td className="p-3 text-right">{m.mse.toFixed(3)}</td>
                              <td className="p-3 text-right pr-4">{m.mae.toFixed(3)}</td>
                            </>
                          )}
                          {taskType === 'clustering' && (
                            <td className="p-3 text-right pr-4">{m.inertia.toLocaleString()}</td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>


              {/* Prediction Playground Form */}
              {taskType !== 'clustering' && (
                <div className="p-6 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-2xl transition-colors duration-200">
                  <div className="flex items-center gap-2 mb-4 pb-3 border-b border-slate-100 dark:border-slate-800">
                    <Brain className="text-yellow-500" size={18} />
                    <h3 className="text-base font-semibold text-slate-900 dark:text-white">Prediction Playground</h3>
                  </div>
                  <p className="text-xs text-slate-550 dark:text-slate-400 mb-4">
                    Enter feature values below to run live inference using the AutoML-selected best model for your{' '}
                    <strong className="text-blue-650 dark:text-blue-400 capitalize">{taskType}</strong>{' '}
                    task. Best performing algorithm:{' '}
                    <span className="font-mono text-[11px] px-1.5 py-0.5 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded text-slate-700 dark:text-slate-300 capitalize">
                      {results.best_model.replace(/_/g, ' ')}
                    </span>
                  </p>

                  <form onSubmit={handlePredict} className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {features.map(feat => {
                      const stat = analysisStats && analysisStats[feat];
                      const isNumeric = stat && stat.type === 'numeric';
                      const bounds = isNumeric ? getLogicalBounds(stat.min, stat.max) : null;
                      return (
                        <div key={feat} className="space-y-1.5">
                          <div className="flex items-center justify-between">
                            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">{feat}</label>
                            {bounds && (
                              <span className="text-[10px] text-slate-400 dark:text-slate-500 font-mono">
                                {bounds.min} – {bounds.max}
                              </span>
                            )}
                          </div>
                          <input
                            type={isNumeric ? 'number' : 'text'}
                            required
                            min={bounds ? bounds.min : undefined}
                            max={bounds ? bounds.max : undefined}
                            step={bounds && bounds.max <= 10 ? 0.01 : bounds ? 1 : undefined}
                            value={playgroundInputs[feat] || ''}
                            onChange={(e) => handlePlaygroundChange(feat, e.target.value)}
                            placeholder={bounds ? `e.g. ${bounds.min} – ${bounds.max}` : 'value...'}
                            className="w-full px-4 py-2 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:border-blue-500 text-xs text-slate-900 dark:text-white transition-all"
                          />
                        </div>
                      );
                    })}

                    {predictionError && (
                      <div className="md:col-span-2 p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/50 text-red-650 dark:text-red-400 text-xs rounded-xl">
                        {predictionError}
                      </div>
                    )}

                    <div className="md:col-span-2 pt-4 flex flex-col md:flex-row gap-4 items-center">
                      <button
                        type="submit"
                        disabled={predicting}
                        className="w-full md:flex-1 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-50 hover:to-indigo-500 text-white font-medium rounded-xl transition-all shadow-md shadow-blue-500/25 disabled:opacity-50 shrink-0"
                      >
                        {predicting ? 'Running model inference...' : 'Calculate Prediction'}
                      </button>

                      {predictionResult !== null && (() => {
                        // Determine if we need to clamp the output (regression only)
                        const targetStat = analysisStats && analysisStats[targetColumn];
                        const targetBounds = (taskType === 'regression' && targetStat && targetStat.type === 'numeric')
                          ? getLogicalBounds(targetStat.min, targetStat.max)
                          : null;

                        const rawVal = typeof predictionResult === 'number' ? predictionResult : parseFloat(predictionResult);
                        const isNumericPred = !isNaN(rawVal);

                        let displayVal = predictionResult;
                        let clamped = false;
                        let clampedTo = null;

                        if (isNumericPred && targetBounds) {
                          if (rawVal < targetBounds.min) {
                            displayVal = targetBounds.min;
                            clamped = true;
                            clampedTo = 'min';
                          } else if (rawVal > targetBounds.max) {
                            displayVal = targetBounds.max;
                            clamped = true;
                            clampedTo = 'max';
                          }
                        }

                        const formattedVal = typeof displayVal === 'number'
                          ? displayVal.toFixed(targetBounds && targetBounds.max <= 10 ? 2 : 1)
                          : String(displayVal);

                        return (
                          <div className="w-full md:flex-1 p-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl transition-colors duration-200 space-y-1.5">
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] text-slate-400 dark:text-slate-500 font-bold uppercase tracking-wider">
                                Predicted: <span className="text-slate-600 dark:text-slate-300 font-mono normal-case">{targetColumn}</span>
                              </span>
                              {targetBounds && (
                                <span className="text-[10px] text-slate-400 dark:text-slate-500 font-mono">
                                  valid range: {targetBounds.min} – {targetBounds.max}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-xl font-extrabold text-blue-700 dark:text-white bg-blue-100 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/20 px-3 py-1 rounded-lg">
                                {formattedVal}
                              </span>
                              {clamped && (
                                <span className="text-[10px] text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/40 px-2 py-1 rounded-lg font-semibold">
                                  ⚠ model raw output ({typeof predictionResult === 'number' ? predictionResult.toFixed(2) : predictionResult}) exceeded valid {clampedTo} — clamped
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  </form>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default MachineLearning;
