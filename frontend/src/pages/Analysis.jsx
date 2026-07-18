import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell, 
  ScatterChart, Scatter, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer 
} from 'recharts';
import { 
  BarChart3, AlertTriangle, FileText, Sparkles, Table as TableIcon, 
  TrendingUp, Compass, ArrowRight, Download 
} from 'lucide-react';

const COLORS = ['#3b82f6', '#8b5cf6', '#ec4899', '#f59e0b', '#10b981', '#64748b'];

const Analysis = () => {
  const [activeFileId, setActiveFileId] = useState(null);
  const [activeFile, setActiveFile] = useState(null);
  const [analysisData, setAnalysisData] = useState(null);
  const [charts, setCharts] = useState([]);
  const [insights, setInsights] = useState([]);
  const [loading, setLoading] = useState(true);
  const [reportTitle, setReportTitle] = useState('Workspace Analytics Report');
  const [exporting, setExporting] = useState(false);
  const [activeTab, setActiveTab] = useState('visuals'); // visuals, stats, insights
  const navigate = useNavigate();

  useEffect(() => {
    const storedActive = localStorage.getItem('activeFileId');
    if (storedActive) {
      setActiveFileId(storedActive);
      fetchFileDetails(storedActive);
      fetchAnalysis(storedActive);
    } else {
      setLoading(false);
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

  const fetchAnalysis = async (id) => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      
      // Fetch analysis metadata
      const resAnalysis = await fetch(`http://localhost:8000/api/v1/data/files/${id}/analyze`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (resAnalysis.ok) {
        const data = await resAnalysis.json();
        setAnalysisData(data);
      }

      // Fetch recommended charts
      const resCharts = await fetch(`http://localhost:8000/api/v1/data/files/${id}/charts`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (resCharts.ok) {
        const data = await resCharts.json();
        setCharts(data);
      }

      // Fetch AI Insights
      const resInsights = await fetch(`http://localhost:8000/api/v1/data/files/${id}/insights`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (resInsights.ok) {
        const data = await resInsights.json();
        setInsights(data.insights);
      }

    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleExportReport = async (e) => {
    e.preventDefault();
    setExporting(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`http://localhost:8000/api/v1/data/files/${activeFileId}/report`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          title: reportTitle,
          insights_summary: insights.slice(0, 3).join('. ')
        })
      });

      if (res.ok) {
        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${reportTitle.toLowerCase().replace(/\s+/g, '_')}.pdf`;
        document.body.appendChild(a);
        a.click();
        a.remove();
      } else {
        alert('Failed to generate report.');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setExporting(false);
    }
  };

  const renderChart = (chart) => {
    switch (chart.type) {
      case 'line':
        return (
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={chart.data} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--grid-stroke)" />
              <XAxis dataKey="x" stroke="var(--axis-stroke)" />
              <YAxis stroke="var(--axis-stroke)" />
              <Tooltip contentStyle={{ backgroundColor: 'var(--tooltip-bg)', borderColor: 'var(--tooltip-border)', color: 'var(--tooltip-text)' }} labelStyle={{ color: 'var(--tooltip-text)' }} />
              <Line type="monotone" dataKey="y" stroke="#3b82f6" strokeWidth={3} dot={{ fill: '#3b82f6', r: 4 }} activeDot={{ r: 6 }} />
            </LineChart>
          </ResponsiveContainer>
        );
      case 'bar':
        return (
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={chart.data} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--grid-stroke)" />
              <XAxis dataKey="x" stroke="var(--axis-stroke)" />
              <YAxis stroke="var(--axis-stroke)" />
              <Tooltip contentStyle={{ backgroundColor: 'var(--tooltip-bg)', borderColor: 'var(--tooltip-border)', color: 'var(--tooltip-text)' }} labelStyle={{ color: 'var(--tooltip-text)' }} />
              <Bar dataKey="y" fill="#8b5cf6" radius={[6, 6, 0, 0]}>
                {chart.data.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        );
      case 'pie':
        return (
          <div className="flex flex-col md:flex-row items-center justify-around gap-4 h-[300px]">
            <ResponsiveContainer width="60%" height="100%">
              <PieChart>
                <Pie
                  data={chart.data}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={90}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {chart.data.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ backgroundColor: 'var(--tooltip-bg)', borderColor: 'var(--tooltip-border)', color: 'var(--tooltip-text)' }} />
              </PieChart>
            </ResponsiveContainer>
            <div className="flex flex-col gap-2 shrink-0">
              {chart.data.map((entry, index) => (
                <div key={index} className="flex items-center gap-2 text-xs">
                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: COLORS[index % COLORS.length] }}></div>
                  <span className="text-slate-500 dark:text-slate-400 truncate max-w-[150px]">{entry.name}:</span>
                  <span className="font-semibold text-slate-900 dark:text-white">{entry.value}</span>
                </div>
              ))}
            </div>
          </div>
        );
      case 'scatter':
        return (
          <ResponsiveContainer width="100%" height={300}>
            <ScatterChart margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
              <CartesianGrid stroke="var(--grid-stroke)" />
              <XAxis type="number" dataKey="x" name={chart.xAxisLabel} stroke="var(--axis-stroke)" />
              <YAxis type="number" dataKey="y" name={chart.yAxisLabel} stroke="var(--axis-stroke)" />
              <Tooltip cursor={{ strokeDasharray: '3 3' }} contentStyle={{ backgroundColor: 'var(--tooltip-bg)', borderColor: 'var(--tooltip-border)', color: 'var(--tooltip-text)' }} labelStyle={{ color: 'var(--tooltip-text)' }} />
              <Scatter name="Data Point" data={chart.data} fill="#ec4899" shape="circle" />
            </ScatterChart>
          </ResponsiveContainer>
        );
      case 'heatmap':
        // Grid matrix correlation
        return (
          <div className="overflow-x-auto pt-4">
            <div className="min-w-[400px] flex flex-col">
              {/* Columns labels */}
              <div className="flex pl-24">
                {chart.data.slice(0, Math.sqrt(chart.data.length)).map((c, idx) => (
                  <div key={idx} className="w-20 text-center text-[10px] font-semibold text-slate-500 dark:text-slate-400 font-mono rotate-12 truncate">{c.x}</div>
                ))}
              </div>
              {/* Rows */}
              {Array.from({ length: Math.sqrt(chart.data.length) }).map((_, rIdx) => {
                const rowLabel = chart.data[rIdx * Math.sqrt(chart.data.length)].y;
                return (
                  <div key={rIdx} className="flex items-center mt-1">
                    <div className="w-24 text-right pr-3 text-[10px] font-bold text-slate-550 dark:text-slate-400 font-mono truncate">{rowLabel}</div>
                    {chart.data.slice(rIdx * Math.sqrt(chart.data.length), (rIdx + 1) * Math.sqrt(chart.data.length)).map((cell, cIdx) => {
                      const val = cell.value;
                      // Color severity based on correlation strength
                      const colorClass = val > 0.7 
                        ? 'bg-blue-600 text-white' 
                        : val > 0.4 
                          ? 'bg-blue-800/80 text-blue-100' 
                          : val < -0.7 
                            ? 'bg-rose-600 text-white' 
                            : val < -0.4 
                              ? 'bg-rose-800/80 text-rose-100'
                              : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-500';
                      return (
                        <div 
                          key={cIdx} 
                          className={`w-20 h-10 flex items-center justify-center border border-slate-200 dark:border-slate-800/60 font-mono text-xs font-bold transition-all hover:scale-105 ${colorClass}`}
                          title={`Correlation of ${cell.x} and ${cell.y}: ${val}`}
                        >
                          {val}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        );
      default:
        return <p className="text-slate-500 dark:text-slate-400 text-sm">Unsupported chart rendering layout.</p>;
    }
  };

  if (!activeFileId) {
    return (
      <div className="text-center py-16 border border-slate-250 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/20 max-w-4xl mx-auto rounded-3xl p-8 space-y-4 transition-colors duration-200">
        <AlertTriangle className="mx-auto text-yellow-500" size={48} />
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">No Active Dataset Selected</h2>
        <p className="text-slate-650 dark:text-slate-400 text-sm max-w-md mx-auto">
          Please upload and activate a tabular dataset (CSV, Excel, or JSON) in the Data Upload module before accessing analytics.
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

  if (loading) {
    return (
      <div className="text-center py-24">
        <div className="animate-spin h-8 w-8 border-4 border-blue-500 border-t-transparent rounded-full mx-auto"></div>
        <p className="text-slate-500 dark:text-slate-400 text-sm mt-3 font-semibold">Running statistical regressions and recommendations...</p>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Title */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-200 dark:border-slate-900 pb-5 transition-colors duration-200">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-white">Analytics Studio</h1>
          <p className="text-slate-550 dark:text-slate-400 text-sm">
            Active Dataset: <strong className="text-blue-600 dark:text-blue-400">{activeFile?.filename}</strong>
          </p>
        </div>
        
        {/* PDF Export form */}
        <form onSubmit={handleExportReport} className="flex gap-2 w-full md:w-auto">
          <input
            type="text"
            required
            value={reportTitle}
            onChange={(e) => setReportTitle(e.target.value)}
            className="px-4 py-2 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:border-blue-500 text-xs text-slate-900 dark:text-white"
          />
          <button
            type="submit"
            disabled={exporting}
            className="flex items-center justify-center gap-1.5 px-4 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-50 hover:to-indigo-500 rounded-xl text-xs font-semibold text-white transition-all shrink-0"
          >
            {exporting ? (
              <div className="animate-spin h-3.5 w-3.5 border-2 border-white border-t-transparent rounded-full"></div>
            ) : (
              <Download size={14} />
            )}
            <span>Export PDF</span>
          </button>
        </form>
      </div>

      {/* Tabs selectors */}
      <div className="flex border-b border-slate-200 dark:border-slate-800 gap-6 transition-colors duration-200">
        <button
          onClick={() => setActiveTab('visuals')}
          className={`pb-3 font-semibold text-sm transition-all border-b-2 flex items-center gap-2 ${
            activeTab === 'visuals' ? 'border-blue-500 text-blue-600 dark:text-blue-400' : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Compass size={16} />
          Smart Visuals ({charts.length})
        </button>
        <button
          onClick={() => setActiveTab('stats')}
          className={`pb-3 font-semibold text-sm transition-all border-b-2 flex items-center gap-2 ${
            activeTab === 'stats' ? 'border-blue-500 text-blue-600 dark:text-blue-400' : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <TableIcon size={16} />
          Descriptive Metrics
        </button>
        <button
          onClick={() => setActiveTab('insights')}
          className={`pb-3 font-semibold text-sm transition-all border-b-2 flex items-center gap-2 ${
            activeTab === 'insights' ? 'border-blue-500 text-blue-600 dark:text-blue-400' : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Sparkles size={16} />
           Observations
        </button>
      </div>

      {/* Tab Contents */}
      {activeTab === 'visuals' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {charts.map((chart) => (
            <div key={chart.id} className="p-6 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-2xl flex flex-col justify-between transition-colors duration-200">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white mb-1">{chart.title}</h3>
                <p className="text-[11px] text-slate-500 font-mono mb-4">{chart.type.toUpperCase()} PLOT | X: {chart.xAxisLabel || 'Index'} | Y: {chart.yAxisLabel || 'Value'}</p>
              </div>
              <div className="pt-2">
                {renderChart(chart)}
              </div>
            </div>
          ))}
        </div>
      )}

      {activeTab === 'stats' && analysisData && (
        <div className="space-y-6">
          {/* Summary Stats Table */}
          <div className="p-6 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-2xl transition-colors duration-200">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white mb-4">Numerical Columns Distribution</h3>
            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800/80 rounded-xl">
              <table className="w-full text-left border-collapse text-xs font-mono">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                    <th className="p-3.5 pl-4">Column</th>
                    <th className="p-3.5 text-right">Count</th>
                    <th className="p-3.5 text-right">Mean</th>
                    <th className="p-3.5 text-right">Std Dev</th>
                    <th className="p-3.5 text-right">Min</th>
                    <th className="p-3.5 text-right">Median</th>
                    <th className="p-3.5 text-right">Max</th>
                    <th className="p-3.5 text-right pr-4">Nulls</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/40 text-slate-700 dark:text-slate-350">
                  {Object.entries(analysisData.summary_stats).map(([col, st]) => {
                    if (st.type !== 'numeric') return null;
                    return (
                      <tr key={col} className="hover:bg-slate-50 dark:hover:bg-slate-950/20">
                        <td className="p-3.5 pl-4 font-bold text-slate-900 dark:text-white truncate max-w-[150px]">{col}</td>
                        <td className="p-3.5 text-right">{st.count}</td>
                        <td className="p-3.5 text-right">{st.mean?.toFixed(2)}</td>
                        <td className="p-3.5 text-right">{st.std?.toFixed(2)}</td>
                        <td className="p-3.5 text-right">{st.min?.toFixed(2)}</td>
                        <td className="p-3.5 text-right">{st.p50?.toFixed(2)}</td>
                        <td className="p-3.5 text-right">{st.max?.toFixed(2)}</td>
                        <td className="p-3.5 text-right pr-4 text-slate-500 font-bold">{st.null_count}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Categorical column stats */}
          <div className="p-6 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-2xl transition-colors duration-200">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white mb-4">Categorical Columns Summary</h3>
            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800/80 rounded-xl">
              <table className="w-full text-left border-collapse text-xs font-mono">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                    <th className="p-3.5 pl-4">Column</th>
                    <th className="p-3.5 text-right">Count</th>
                    <th className="p-3.5 text-right">Unique Items</th>
                    <th className="p-3.5 text-right">Most Frequent</th>
                    <th className="p-3.5 text-right pr-4">Freq Count</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/40 text-slate-700 dark:text-slate-350">
                  {Object.entries(analysisData.summary_stats).map(([col, st]) => {
                    if (st.type !== 'categorical') return null;
                    return (
                      <tr key={col} className="hover:bg-slate-50 dark:hover:bg-slate-950/20">
                        <td className="p-3.5 pl-4 font-bold text-slate-900 dark:text-white truncate max-w-[150px]">{col}</td>
                        <td className="p-3.5 text-right">{st.count}</td>
                        <td className="p-3.5 text-right">{st.unique}</td>
                        <td className="p-3.5 text-right text-blue-600 dark:text-indigo-400 truncate max-w-[180px]">{st.top}</td>
                        <td className="p-3.5 text-right pr-4">{st.freq}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'insights' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Insights List */}
          <div className="md:col-span-2 p-6 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-2xl space-y-4 h-fit transition-colors duration-200">
            <div className="flex items-center gap-2 mb-2 pb-3 border-b border-slate-100 dark:border-slate-800">
              <Sparkles className="text-yellow-500" size={18} />
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">Extracted Insights & Anomalies</h3>
            </div>
            
            {insights.length === 0 ? (
              <p className="text-slate-500 dark:text-slate-400 text-sm">No insights generated yet.</p>
            ) : (
              <ul className="space-y-4">
                {insights.map((ins, idx) => (
                  <li key={idx} className="p-4 bg-slate-50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800/60 rounded-xl flex gap-3 items-start">
                    <span className="h-5 w-5 rounded-full bg-blue-100 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">{idx + 1}</span>
                    <p className="text-slate-700 dark:text-slate-200 text-sm leading-relaxed">{ins}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Feature Importance Column */}
          {analysisData?.feature_importance?.length > 0 && (
            <div className="md:col-span-1 p-6 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-2xl space-y-4 transition-colors duration-200">
              <div className="flex items-center gap-2 mb-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                <TrendingUp className="text-blue-500 dark:text-blue-400" size={18} />
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">Feature Importance</h3>
              </div>
              <p className="text-xs text-slate-550 dark:text-slate-400">
                Ranked importance of features in predicting the target column: <strong className="text-blue-650 dark:text-blue-400 font-bold">{analysisData.target_column}</strong>.
              </p>

              <div className="space-y-3.5 pt-2">
                {analysisData.feature_importance.slice(0, 7).map((f, idx) => (
                  <div key={idx} className="space-y-1.5">
                    <div className="flex justify-between text-xs font-semibold">
                      <span className="text-slate-700 dark:text-slate-300 truncate max-w-[150px]">{f.feature}</span>
                      <span className="text-slate-500">{(f.importance * 100).toFixed(1)}%</span>
                    </div>
                    <div className="h-2 w-full bg-slate-100 dark:bg-slate-950 rounded-full overflow-hidden border border-slate-250 dark:border-slate-800">
                      <div className="h-full bg-blue-500 rounded-full" style={{ width: `${f.importance * 100}%` }}></div>
                    </div>
                  </div>
                ))}
              </div>

              {/* AutoML direct link footer */}
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex justify-end">
                <button
                  onClick={() => navigate('/automl')}
                  className="flex items-center gap-1.5 text-xs text-blue-600 dark:text-blue-400 hover:text-blue-500 dark:hover:text-blue-300 font-semibold hover:underline"
                >
                  <span>Train Models in AutoML Studio</span>
                  <ArrowRight size={14} />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default Analysis;
