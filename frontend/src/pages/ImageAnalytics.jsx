import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Image as ImageIcon, Sparkles, Copy, AlertCircle, AlertTriangle, Cpu, HelpCircle } from 'lucide-react';

const ImageAnalytics = () => {
  const [imageFiles, setImageFiles] = useState([]);
  const [selectedFileId, setSelectedFileId] = useState('');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState(null);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [keyStatus, setKeyStatus] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    fetchImageFiles();
    fetchKeysStatus();
  }, []);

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

  const fetchImageFiles = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('http://localhost:8000/api/v1/data/files', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        // Filter only images
        const imgs = data.filter(f => f.file_type === 'image');
        setImageFiles(imgs);
        
        // Auto select active image if exists
        const storedActive = localStorage.getItem('activeFileId');
        const activeFileDetails = data.find(f => f.id === parseInt(storedActive));
        if (activeFileDetails?.file_type === 'image') {
          setSelectedFileId(storedActive);
          handleAnalyze(storedActive);
        } else if (imgs.length > 0) {
          setSelectedFileId(imgs[0].id.toString());
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleAnalyze = async (id) => {
    const fileId = id || selectedFileId;
    if (!fileId) return;

    setLoading(true);
    setError('');
    setResults(null);
    setCopied(false);

    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`http://localhost:8000/api/v1/media/image/${fileId}/ocr`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.detail || 'Image analytics failed.');
      }

      const data = await res.json();
      setResults(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleCopyOCR = () => {
    if (!results?.ocr_text) return;
    navigator.clipboard.writeText(results.ocr_text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Title */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-slate-200 dark:border-slate-900 pb-5 transition-colors duration-200">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-white">Image OCR & Analytics</h1>
          <p className="text-slate-655 dark:text-slate-400 text-sm mt-1">
            Extract transcriptions, dominant color signatures, metadata, and visual AI insights from charts and diagrams.
          </p>
        </div>
        
        {/* API Status Badge */}
        {keyStatus && (
          <div className="shrink-0 flex items-center">
            {keyStatus.gemini_active ? (
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs font-bold select-none">
                <Sparkles size={13} className="text-emerald-500" />
                <span>AI OCR Mode Active (Gemini)</span>
              </div>
            ) : (
              <div 
                onClick={() => navigate('/settings')}
                className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 text-xs font-bold cursor-pointer hover:bg-amber-500/15 transition-all select-none animate-pulse"
              >
                <AlertTriangle size={13} className="text-amber-500" />
                <span>AI OCR Inactive — Click to Configure Settings</span>
              </div>
            )}
          </div>
        )}
      </div>

      {error && (
        <div className="p-4 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/50 text-red-650 dark:text-red-400 text-sm rounded-xl">
          <AlertCircle size={18} className="inline shrink-0 mr-2" />
          <span>{error}</span>
        </div>
      )}

      {imageFiles.length === 0 ? (
        <div className="text-center py-16 border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/20 rounded-3xl p-8 space-y-4 transition-colors duration-200">
          <AlertTriangle className="mx-auto text-yellow-500" size={48} />
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">No Image Files Found</h2>
          <p className="text-slate-650 dark:text-slate-400 text-sm max-w-md mx-auto">
            Please upload an image file (PNG, JPG, or WEBP) in the Data Upload module first to extract OCR transcriptions.
          </p>
          <button
            onClick={() => navigate('/upload')}
            className="px-6 py-2.5 bg-blue-600 hover:bg-blue-500 rounded-xl text-white font-medium transition-all"
          >
            Go to Upload Module
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {/* File Selector */}
          <div className="p-6 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-2xl flex flex-col md:flex-row gap-4 items-end transition-colors duration-200">
            <div className="flex-1 space-y-2">
              <label className="text-xs font-semibold text-slate-550 dark:text-slate-400 uppercase tracking-wider">Select Image File</label>
              <select
                value={selectedFileId}
                onChange={(e) => setSelectedFileId(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:border-blue-500 text-slate-900 dark:text-white transition-all"
              >
                {imageFiles.map(file => (
                  <option key={file.id} value={file.id} className="bg-white dark:bg-slate-950 text-slate-900 dark:text-white">{file.filename}</option>
                ))}
              </select>
            </div>
            <button
              onClick={() => handleAnalyze()}
              disabled={loading}
              className="w-full md:w-auto px-6 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-medium rounded-xl transition-all shadow-md shadow-blue-500/25 disabled:opacity-50 flex items-center justify-center gap-2 shrink-0"
            >
              {loading ? (
                <>
                  <div className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full"></div>
                  <span>Transcribing Image...</span>
                </>
              ) : (
                <>
                  <Sparkles size={16} />
                  <span>Transcribe & Analyze</span>
                </>
              )}
            </button>
          </div>

          {/* Results dashboard grid */}
          {results && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Technical Specifications & Color signature */}
              <div className="md:col-span-1 space-y-6">
                {/* Tech Specs */}
                <div className="p-6 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-2xl space-y-4 transition-colors duration-200">
                  <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                    <Cpu className="text-blue-500 dark:text-blue-400" size={18} />
                    <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Technical Details</h3>
                  </div>

                  <div className="space-y-3 font-mono text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Dimensions:</span>
                      <span className="text-slate-900 dark:text-white font-semibold">{results.width} x {results.height} px</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">File Format:</span>
                      <span className="text-slate-900 dark:text-white font-semibold capitalize">{results.format}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Color Profile:</span>
                      <span className="text-slate-900 dark:text-white font-semibold">{results.color_mode}</span>
                    </div>
                  </div>
                </div>

                {/* Dominant Color signature */}
                <div className="p-6 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-2xl space-y-4 transition-colors duration-200">
                  <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                    <ImageIcon className="text-purple-650 dark:text-purple-400" size={18} />
                    <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Dominant Color</h3>
                  </div>

                  <div className="flex gap-4 items-center">
                    <div 
                      className="w-16 h-16 rounded-xl border border-slate-200 dark:border-slate-800 shrink-0 shadow-md"
                      style={{ backgroundColor: results.dominant_color }}
                    ></div>
                    <div>
                      <div className="text-sm font-bold text-slate-900 dark:text-white font-mono">{results.dominant_color.toUpperCase()}</div>
                      <div className="text-xs text-slate-500 font-semibold mt-1">Calculated pixel average</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* OCR transcription and Insights panel */}
              <div className="md:col-span-2 space-y-6">
                {/* Transcription Text block */}
                <div className="p-6 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-2xl space-y-4 flex flex-col h-fit transition-colors duration-200">
                  <div className="flex justify-between items-center pb-3 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-2">
                      <ImageIcon className="text-blue-500 dark:text-blue-400" size={20} />
                      <h3 className="text-base font-semibold text-slate-900 dark:text-white">Transcribed OCR Text</h3>
                    </div>

                    <button
                      onClick={handleCopyOCR}
                      className="flex items-center gap-1.5 text-xs text-blue-600 dark:text-blue-400 hover:text-blue-500 dark:hover:text-blue-300 font-semibold transition-all animate-none"
                    >
                      <Copy size={14} />
                      <span>{copied ? 'Copied!' : 'Copy Text'}</span>
                    </button>
                  </div>

                  <div className="p-4 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-850 rounded-xl max-h-72 overflow-y-auto transition-colors duration-200">
                    <p className="text-slate-700 dark:text-slate-200 text-xs font-mono leading-relaxed whitespace-pre-wrap font-medium">
                      {results.ocr_text}
                    </p>
                  </div>
                </div>

                {/* AI Visual Insights */}
                {results.visual_insights && (
                  <div className="p-6 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-2xl space-y-4 transition-colors duration-200">
                    <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                      <HelpCircle className="text-yellow-650 dark:text-yellow-450" size={20} />
                      <h3 className="text-base font-semibold text-slate-900 dark:text-white">AI Visual Insights & Explanations</h3>
                    </div>
                    <div className="text-slate-700 dark:text-slate-200 text-sm leading-relaxed font-medium whitespace-pre-line space-y-2">
                      {results.visual_insights}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default ImageAnalytics;
