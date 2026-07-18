import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FileText, Sparkles, Key, HelpCircle, AlertCircle, AlertTriangle,
  BookOpen, Brain, Layers, ChevronDown, ChevronUp, RotateCcw,
  ChevronLeft, ChevronRight, Clock, AlignLeft, BarChart2, Zap,
  Hash, Calendar, FlaskConical, TrendingUp, BookMarked, Search,
  GraduationCap, Target, Lightbulb, CheckCircle2
} from 'lucide-react';

// ─────────────────────────────────────────────────────────────────────────────
// Difficulty Badge
// ─────────────────────────────────────────────────────────────────────────────
const DifficultyBadge = ({ level }) => {
  const map = {
    'Easy': 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-700/50',
    'Moderate': 'bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-700/50',
    'Difficult': 'bg-orange-100 dark:bg-orange-900/40 text-orange-700 dark:text-orange-400 border-orange-200 dark:border-orange-700/50',
    'Very Difficult': 'bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-400 border-red-200 dark:border-red-700/50',
  };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold border ${map[level] || map['Moderate']}`}>
      {level}
    </span>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// Stat Card
// ─────────────────────────────────────────────────────────────────────────────
const StatCard = ({ icon: Icon, label, value, sub, color }) => (
  <div className="p-5 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-2xl flex items-center gap-4 transition-colors duration-200">
    <div className={`p-3 rounded-xl border shrink-0 ${color}`}>
      <Icon size={20} />
    </div>
    <div>
      <div className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider">{label}</div>
      <div className="text-xl font-extrabold text-slate-900 dark:text-white leading-tight">{value}</div>
      {sub && <div className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5">{sub}</div>}
    </div>
  </div>
);

// ─────────────────────────────────────────────────────────────────────────────
// Flashcard Deck
// ─────────────────────────────────────────────────────────────────────────────
const FlashcardDeck = ({ flashcards }) => {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  if (!flashcards || flashcards.length === 0) {
    return (
      <div className="text-center py-12 text-slate-400 dark:text-slate-500 text-sm">
        No flashcard pairs could be extracted from this document.
      </div>
    );
  }

  const card = flashcards[index];

  const next = () => { setFlipped(false); setTimeout(() => setIndex(i => (i + 1) % flashcards.length), 150); };
  const prev = () => { setFlipped(false); setTimeout(() => setIndex(i => (i - 1 + flashcards.length) % flashcards.length), 150); };

  return (
    <div className="space-y-6">
      {/* Progress */}
      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
        <span className="font-semibold">{index + 1} / {flashcards.length} cards</span>
        <div className="flex-1 mx-4 h-1 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-blue-500 to-indigo-500 rounded-full transition-all duration-300"
            style={{ width: `${((index + 1) / flashcards.length) * 100}%` }}
          />
        </div>
        <span className="text-[10px] uppercase font-bold">{flipped ? 'Definition' : 'Term'}</span>
      </div>

      {/* Card */}
      <div
        onClick={() => setFlipped(f => !f)}
        className="relative cursor-pointer select-none"
        style={{ perspective: '1000px', height: '220px' }}
      >
        <div
          className="absolute inset-0 transition-transform duration-500 rounded-2xl"
          style={{
            transformStyle: 'preserve-3d',
            transform: flipped ? 'rotateY(180deg)' : 'rotateY(0deg)'
          }}
        >
          {/* Front */}
          <div
            className="absolute inset-0 flex flex-col items-center justify-center p-8 bg-gradient-to-br from-blue-600 to-indigo-700 rounded-2xl shadow-lg shadow-blue-500/20"
            style={{ backfaceVisibility: 'hidden' }}
          >
            <div className="text-[10px] text-blue-200 font-bold uppercase tracking-widest mb-3">Term</div>
            <p className="text-2xl font-extrabold text-white text-center">{card.term}</p>
            <div className="mt-4 text-[10px] text-blue-200/70">Click to reveal definition →</div>
          </div>
          {/* Back */}
          <div
            className="absolute inset-0 flex flex-col items-center justify-center p-8 bg-gradient-to-br from-violet-600 to-purple-700 rounded-2xl shadow-lg shadow-violet-500/20"
            style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}
          >
            <div className="text-[10px] text-violet-200 font-bold uppercase tracking-widest mb-3">Definition</div>
            <p className="text-sm font-medium text-white text-center leading-relaxed">{card.definition}</p>
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="flex gap-3 justify-center">
        <button onClick={prev} className="flex items-center gap-2 px-5 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-semibold text-sm rounded-xl transition-all">
          <ChevronLeft size={16} /> Prev
        </button>
        <button onClick={() => setFlipped(f => !f)} className="flex items-center gap-2 px-5 py-2.5 bg-blue-100 dark:bg-blue-900/30 hover:bg-blue-200 dark:hover:bg-blue-800/40 text-blue-700 dark:text-blue-300 font-semibold text-sm rounded-xl transition-all border border-blue-200 dark:border-blue-700/50">
          <RotateCcw size={14} /> Flip
        </button>
        <button onClick={next} className="flex items-center gap-2 px-5 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-semibold text-sm rounded-xl transition-all">
          Next <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// Accordion Section
// ─────────────────────────────────────────────────────────────────────────────
const SectionAccordion = ({ section, idx }) => {
  const [open, setOpen] = useState(idx === 0);
  return (
    <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden transition-colors duration-200">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-950/40 hover:bg-slate-100 dark:hover:bg-slate-900/60 text-left transition-all"
      >
        <div className="flex items-center gap-3">
          <span className="h-6 w-6 flex items-center justify-center rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 text-[10px] font-extrabold border border-blue-200 dark:border-blue-700/40">
            {idx + 1}
          </span>
          <span className="font-semibold text-sm text-slate-900 dark:text-white truncate max-w-xs">{section.title}</span>
          <span className="text-[10px] text-slate-400 font-mono shrink-0">{section.word_count} words</span>
        </div>
        {open ? <ChevronUp size={16} className="text-slate-500 shrink-0" /> : <ChevronDown size={16} className="text-slate-500 shrink-0" />}
      </button>
      {open && section.summary && (
        <div className="px-5 py-4 bg-white dark:bg-slate-900/30 border-t border-slate-100 dark:border-slate-800/60">
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{section.summary}</p>
        </div>
      )}
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// Main Component
// ─────────────────────────────────────────────────────────────────────────────
const DocAnalytics = () => {
  const [pdfFiles, setPdfFiles] = useState([]);
  const [selectedFileId, setSelectedFileId] = useState('');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState(null);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('overview');
  const [vocabSearch, setVocabSearch] = useState('');
  const [keyStatus, setKeyStatus] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    fetchPdfFiles();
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

  const fetchPdfFiles = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('http://localhost:8000/api/v1/data/files', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        const pdfs = data.filter(f => f.file_type === 'pdf');
        setPdfFiles(pdfs);
        const storedActive = localStorage.getItem('activeFileId');
        const activeFileDetails = data.find(f => f.id === parseInt(storedActive));
        if (activeFileDetails?.file_type === 'pdf') {
          setSelectedFileId(storedActive);
          handleSummarize(storedActive);
        } else if (pdfs.length > 0) {
          setSelectedFileId(pdfs[0].id.toString());
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleSummarize = useCallback(async (id) => {
    const fileId = id || selectedFileId;
    if (!fileId) return;
    setLoading(true);
    setError('');
    setResults(null);
    setActiveTab('overview');
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`http://localhost:8000/api/v1/media/document/${fileId}/summarize`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.detail || 'Document analysis failed.');
      }
      const data = await res.json();
      setResults(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [selectedFileId]);

  const tabs = [
    { id: 'overview', label: 'Overview', icon: BookOpen },
    { id: 'notes', label: 'Study Notes', icon: GraduationCap },
    { id: 'flashcards', label: 'Flashcards', icon: Brain },
  ];

  const filteredVocab = results?.vocabulary?.filter(v =>
    v.term.toLowerCase().includes(vocabSearch.toLowerCase())
  ) || [];

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-slate-200 dark:border-slate-900 pb-5 transition-colors duration-200">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-white">Smart Study Assistant</h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
            Deep document analysis — flashcards, study notes, vocabulary glossary, readability scoring, and concept mapping from any PDF.
          </p>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/50 text-red-700 dark:text-red-400 text-sm rounded-xl flex gap-2 items-start">
          <AlertCircle size={16} className="shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {pdfFiles.length === 0 ? (
        <div className="text-center py-16 border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/20 rounded-3xl p-8 space-y-4 transition-colors duration-200">
          <AlertTriangle className="mx-auto text-yellow-500" size={48} />
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">No PDF Documents Found</h2>
          <p className="text-slate-500 dark:text-slate-400 text-sm max-w-md mx-auto">
            Upload a PDF (lecture notes, textbook, paper) in the Data Upload module to unlock the Smart Study Assistant.
          </p>
          <button onClick={() => navigate('/upload')} className="px-6 py-2.5 bg-blue-600 hover:bg-blue-500 rounded-xl text-white font-medium transition-all">
            Go to Upload Module
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {/* File Selector */}
          <div className="p-5 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-2xl flex flex-col md:flex-row gap-4 items-end transition-colors duration-200">
            <div className="flex-1 space-y-1.5">
              <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Select PDF Document</label>
              <select
                value={selectedFileId}
                onChange={(e) => setSelectedFileId(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:border-blue-500 text-slate-900 dark:text-white transition-all text-sm"
              >
                {pdfFiles.map(file => (
                  <option key={file.id} value={file.id} className="bg-white dark:bg-slate-950 text-slate-900 dark:text-white">{file.filename}</option>
                ))}
              </select>
            </div>
            <button
              onClick={() => handleSummarize()}
              disabled={loading}
              className="w-full md:w-auto px-6 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-semibold rounded-xl transition-all shadow-md shadow-blue-500/25 disabled:opacity-50 flex items-center justify-center gap-2 shrink-0"
            >
              {loading ? (
                <>
                  <div className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full" />
                  <span>Analyzing Document...</span>
                </>
              ) : (
                <>
                  <Sparkles size={16} />
                  <span>Run Deep Analysis</span>
                </>
              )}
            </button>
          </div>

          {/* Loading State */}
          {loading && (
            <div className="p-10 text-center bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-2xl space-y-3">
              <div className="animate-spin h-10 w-10 border-4 border-blue-500 border-t-transparent rounded-full mx-auto" />
              <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">Running deep document analysis...</p>
              <p className="text-xs text-slate-400 dark:text-slate-500">Extracting sections, flashcards, vocabulary, readability scores...</p>
            </div>
          )}

          {/* Results */}
          {results && !loading && (
            <div className="space-y-6">
              {/* Reading Stats */}
              {results.reading_stats && (
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <StatCard
                    icon={AlignLeft} label="Words"
                    value={results.reading_stats.word_count?.toLocaleString()}
                    color="bg-blue-500/10 border-blue-500/20 text-blue-600 dark:text-blue-400"
                  />
                  <StatCard
                    icon={FileText} label="Pages"
                    value={results.reading_stats.page_count || '—'}
                    color="bg-violet-500/10 border-violet-500/20 text-violet-600 dark:text-violet-400"
                  />
                  <StatCard
                    icon={Clock} label="Read Time"
                    value={`${results.reading_stats.reading_time_mins} min`}
                    color="bg-emerald-500/10 border-emerald-500/20 text-emerald-600 dark:text-emerald-400"
                  />
                  <StatCard
                    icon={BarChart2} label="Sentences"
                    value={results.reading_stats.sentence_count?.toLocaleString()}
                    sub={`avg ${results.reading_stats.avg_sentence_length} words/sent`}
                    color="bg-amber-500/10 border-amber-500/20 text-amber-600 dark:text-amber-400"
                  />
                </div>
              )}

              {/* Tab Navigation */}
              <div className="flex gap-1 border-b border-slate-200 dark:border-slate-800 overflow-x-auto">
                {tabs.map(tab => {
                  const Icon = tab.icon;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={`flex items-center gap-2 pb-3 pt-1 px-4 font-semibold text-sm transition-all border-b-2 whitespace-nowrap shrink-0 ${
                        activeTab === tab.id
                          ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                          : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <Icon size={15} />
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* ── TAB: Overview ── */}
              {activeTab === 'overview' && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  {/* Left: Summary + Takeaways */}
                  <div className="lg:col-span-2 space-y-6">
                    {/* Summary */}
                    <div className="p-6 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-2xl space-y-4 transition-colors duration-200">
                      <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                        <FileText className="text-blue-500" size={18} />
                        <h3 className="text-base font-semibold text-slate-900 dark:text-white">Document Summary</h3>
                      </div>
                      <p className="text-slate-700 dark:text-slate-200 text-sm leading-relaxed">{results.summary}</p>
                    </div>



                    {/* Section Breakdown */}
                    {results.sections?.length > 0 && (
                      <div className="p-6 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-2xl space-y-4 transition-colors duration-200">
                        <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                          <Layers className="text-indigo-500" size={18} />
                          <h3 className="text-base font-semibold text-slate-900 dark:text-white">Document Sections</h3>
                          <span className="ml-auto text-[10px] text-slate-400 font-mono">{results.sections.length} sections</span>
                        </div>
                        <div className="space-y-2">
                          {results.sections.map((sec, i) => (
                            <SectionAccordion key={i} section={sec} idx={i} />
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Right: Keywords + Concept Frequency */}
                  <div className="space-y-6">
                    {/* Topics */}
                    {results.topics?.length > 0 && (
                      <div className="p-6 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-2xl space-y-4 transition-colors duration-200">
                        <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                          <BookMarked className="text-purple-500" size={18} />
                          <h3 className="text-base font-semibold text-slate-900 dark:text-white">Subject Areas</h3>
                        </div>
                        <ul className="space-y-2 text-sm font-semibold">
                          {results.topics.map((topic, i) => (
                            <li key={i} className="flex gap-2 items-center text-slate-700 dark:text-slate-300">
                              <span className="h-2 w-2 rounded-full bg-purple-500 shrink-0" />
                              <span className="capitalize">{topic}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Keywords */}
                    {results.keywords?.length > 0 && (
                      <div className="p-6 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-2xl space-y-4 transition-colors duration-200">
                        <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                          <Key className="text-blue-500" size={18} />
                          <h3 className="text-base font-semibold text-slate-900 dark:text-white">Core Keywords</h3>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {results.keywords.map((kw, i) => (
                            <span key={i} className="px-3 py-1 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 font-mono text-xs font-bold rounded-full hover:border-blue-500/40 transition-all cursor-default">
                              {kw.toUpperCase()}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Concept Frequency */}
                    {results.concept_frequency?.length > 0 && (
                      <div className="p-6 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-2xl space-y-4 transition-colors duration-200">
                        <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                          <TrendingUp className="text-emerald-500" size={18} />
                          <h3 className="text-base font-semibold text-slate-900 dark:text-white">Concept Frequency</h3>
                        </div>
                        <div className="space-y-3">
                          {results.concept_frequency.map((item, i) => (
                            <div key={i} className="space-y-1">
                              <div className="flex justify-between text-xs font-semibold">
                                <span className="text-slate-700 dark:text-slate-300 capitalize truncate max-w-[140px]">{item.term}</span>
                                <span className="text-slate-400 font-mono">{item.count}×</span>
                              </div>
                              <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-gradient-to-r from-emerald-400 to-teal-500 rounded-full transition-all duration-500"
                                  style={{ width: `${item.weight}%` }}
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ── TAB: Study Notes ── */}
              {activeTab === 'notes' && (
                <div className="space-y-4">
                  {results.study_notes?.length > 0 ? (
                    results.study_notes.map((noteGroup, gi) => (
                      <div key={gi} className="p-6 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-2xl space-y-4 transition-colors duration-200">
                        <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                          <span className="h-6 w-6 flex items-center justify-center rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 text-[10px] font-extrabold border border-blue-200 dark:border-blue-700/40">
                            {gi + 1}
                          </span>
                          <h3 className="text-sm font-bold text-slate-900 dark:text-white">{noteGroup.section}</h3>
                        </div>
                        <ul className="space-y-3">
                          {noteGroup.points.map((pt, pi) => (
                            <li key={pi} className="flex gap-3 items-start text-sm text-slate-700 dark:text-slate-200">
                              <span className="h-5 w-5 flex items-center justify-center rounded-full bg-blue-100 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400 text-[10px] font-bold shrink-0 mt-0.5">{pi + 1}</span>
                              <span className="leading-relaxed">{pt}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-16 text-slate-400 dark:text-slate-500 text-sm">
                      Study notes could not be automatically extracted. Try using the AI mode by configuring a Gemini or OpenAI API key in Settings.
                    </div>
                  )}

                  {/* Q&A section */}
                  {results.qa?.length > 0 && (
                    <div className="p-6 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-2xl space-y-4 transition-colors duration-200">
                      <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                        <HelpCircle className="text-yellow-500" size={18} />
                        <h3 className="text-base font-semibold text-slate-900 dark:text-white">Practice Q&A</h3>
                      </div>
                      <div className="space-y-4">
                        {results.qa.map((item, i) => (
                          <div key={i} className="p-4 bg-slate-50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800/60 rounded-xl space-y-2">
                            <div className="text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider">Q: {item.question}</div>
                            <div className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">A: {item.answer}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* ── TAB: Flashcards ── */}
              {activeTab === 'flashcards' && (
                <div className="p-8 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-2xl transition-colors duration-200">
                  <div className="flex items-center gap-2 mb-6 pb-3 border-b border-slate-100 dark:border-slate-800">
                    <Brain className="text-violet-500" size={18} />
                    <h3 className="text-base font-semibold text-slate-900 dark:text-white">Interactive Flashcard Deck</h3>
                    <span className="ml-auto text-[10px] text-slate-400 font-mono">{results.flashcards?.length || 0} cards</span>
                  </div>
                  <FlashcardDeck flashcards={results.flashcards} />
                </div>
              )}

            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default DocAnalytics;
