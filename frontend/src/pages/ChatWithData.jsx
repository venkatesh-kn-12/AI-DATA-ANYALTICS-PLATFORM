import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Send, MessageSquare, AlertTriangle, Sparkles,
  Database, ChevronRight, Trash2, Bot, User,
  RotateCcw, TableIcon, Code2
} from 'lucide-react';

// ─── Markdown-lite renderer (bold, inline-code, line breaks) ─────────────────
const MarkdownText = ({ text }) => {
  if (!text) return null;
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return (
    <span>
      {parts.map((part, i) => {
        if (part.startsWith('**') && part.endsWith('**'))
          return <strong key={i} className="font-semibold text-slate-900 dark:text-white">{part.slice(2, -2)}</strong>;
        if (part.startsWith('`') && part.endsWith('`'))
          return <code key={i} className="px-1.5 py-0.5 bg-slate-200 dark:bg-slate-700/80 rounded text-emerald-600 dark:text-emerald-400 text-[11px] font-mono">{part.slice(1, -1)}</code>;
        return <span key={i}>{part}</span>;
      })}
    </span>
  );
};

const MessageBubble = ({ msg }) => {
  const isUser = msg.role === 'user';
  const hasTable = msg.type === 'table' && Array.isArray(msg.data) && msg.data.length > 0;

  return (
    <div className={`flex gap-3 ${isUser ? 'flex-row-reverse' : 'flex-row'} group`}>
      {/* Avatar */}
      <div className={`shrink-0 w-8 h-8 rounded-xl flex items-center justify-center shadow-lg ${
        isUser
          ? 'bg-gradient-to-br from-blue-500 to-indigo-600'
          : 'bg-gradient-to-br from-violet-600 to-purple-700'
      }`}>
        {isUser ? <User size={14} className="text-white" /> : <Bot size={14} className="text-white" />}
      </div>

      {/* Bubble */}
      <div className={`${hasTable ? 'max-w-[94%] md:max-w-[90%]' : 'max-w-[78%]'} space-y-2.5 ${isUser ? 'items-end' : 'items-start'} flex flex-col w-full`}>
        <div className={`px-4 py-3 rounded-2xl text-sm leading-relaxed shadow-sm ${
          isUser
            ? 'bg-gradient-to-br from-blue-600 to-indigo-600 text-white rounded-tr-none'
            : 'bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60 text-slate-800 dark:text-slate-200 rounded-tl-none'
        }`}>
          {msg.text.split('\n').map((line, i) => (
            <p key={i} className={i > 0 ? 'mt-1.5' : ''}>
              <MarkdownText text={line} />
            </p>
          ))}

          {/* Code expression badge */}
          {msg.code && (
            <div className="mt-3 flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-200/50 dark:bg-slate-900/60 rounded-lg border border-slate-350 dark:border-slate-700/50">
              <Code2 size={10} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
              <code className="text-[10px] font-mono text-emerald-700 dark:text-emerald-300 truncate">{msg.code}</code>
            </div>
          )}
        </div>

        {/* Table result */}
        {hasTable && (
          <div className="w-full overflow-x-auto border border-slate-200 dark:border-slate-700/50 rounded-xl bg-slate-50 dark:bg-slate-900/75 shadow-lg max-h-80 transition-colors duration-200">
            <table className="w-full text-left border-collapse text-xs font-mono">
              <thead>
                <tr className="bg-slate-100 dark:bg-slate-850/90 border-b border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-350 sticky top-0 select-none">
                  {Object.keys(msg.data[0]).map((k, i) => (
                    <th key={i} className="px-4 py-3 whitespace-nowrap font-bold uppercase tracking-wider text-[10px] text-slate-700 dark:text-slate-300">{k}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800/40">
                {msg.data.map((row, rIdx) => (
                  <tr key={rIdx} className="hover:bg-slate-100 dark:hover:bg-slate-800/30 even:bg-slate-50 dark:even:bg-slate-900/20 transition-colors">
                    {Object.values(row).map((val, cIdx) => (
                      <td key={cIdx} className="px-4 py-2.5 whitespace-nowrap text-slate-800 dark:text-slate-200 border-r border-slate-200 dark:border-slate-800/20 last:border-r-0">
                        {val === null ? <span className="text-slate-500 italic">null</span> : String(val)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Model badge */}
        {!isUser && msg.model && (
          <div className={`flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider ${
            msg.model === 'gemini'
              ? 'bg-violet-500/10 dark:bg-violet-900/40 text-violet-600 dark:text-violet-400 border border-violet-200 dark:border-violet-800/40'
              : msg.model === 'openai'
              ? 'bg-emerald-500/10 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 border border-emerald-250 dark:border-emerald-800/40'
              : 'bg-slate-100 dark:bg-slate-800/60 text-slate-650 dark:text-slate-500 border border-slate-200 dark:border-slate-700/40'
          }`}>
            {msg.model === 'gemini' && <Sparkles size={8} />}
            {msg.model === 'gemini' ? 'Gemini AI' : msg.model === 'openai' ? 'GPT-4o' : 'Local Engine'}
          </div>
        )}
      </div>
    </div>
  );
};

const TypingIndicator = () => (
  <div className="flex gap-3">
    <div className="shrink-0 w-8 h-8 rounded-xl bg-gradient-to-br from-violet-600 to-purple-700 flex items-center justify-center shadow-lg">
      <Bot size={14} className="text-white" />
    </div>
    <div className="px-4 py-3 bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60 rounded-2xl rounded-tl-none flex items-center gap-1.5 animate-pulse">
      <span className="w-1.5 h-1.5 rounded-full bg-violet-400 animate-bounce" style={{ animationDelay: '0ms' }} />
      <span className="w-1.5 h-1.5 rounded-full bg-violet-400 animate-bounce" style={{ animationDelay: '150ms' }} />
      <span className="w-1.5 h-1.5 rounded-full bg-violet-400 animate-bounce" style={{ animationDelay: '300ms' }} />
      <span className="ml-1 text-xs text-slate-500 dark:text-slate-400 font-medium">Gemini is thinking...</span>
    </div>
  </div>
);

// ─── Suggested prompts ────────────────────────────────────────────────────────
const PRESET_QUERIES = [
  { label: '📊 Row count', query: 'How many rows are in this dataset?' },
  { label: '📈 Averages', query: 'What is the average value of all numerical columns?' },
  { label: '🔍 Column info', query: 'Describe the columns and their data types' },
  { label: '🏆 Top values', query: 'What are the top 5 most frequent values in each categorical column?' },
  { label: '📉 Missing data', query: 'Are there any missing or null values in the dataset?' },
  { label: '💡 Insights', query: 'Give me 3 interesting insights from this dataset' },
];

// ─── Main Component ───────────────────────────────────────────────────────────
const ChatWithData = () => {
  const [activeFileId, setActiveFileId] = useState(null);
  const [activeFile, setActiveFile]     = useState(null);
  const [query, setQuery]               = useState('');
  const [messages, setMessages]         = useState([]);
  const [loading, setLoading]           = useState(false);
  const chatEndRef = useRef(null);
  const inputRef   = useRef(null);
  const navigate   = useNavigate();

  useEffect(() => {
    const storedActive = localStorage.getItem('activeFileId');
    if (storedActive) {
      setActiveFileId(storedActive);
      fetchFileDetails(storedActive);
      setMessages([{
        role: 'bot',
        text: "👋 Hello! I'm your **Gemini AI Data Assistant**. I can answer questions about your dataset — from simple statistics to deep insights.\n\nTry one of the suggestions below, or ask me anything about your data.",
        type: 'text',
        model: 'gemini'
      }]);
    }
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const fetchFileDetails = async (id) => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`http://localhost:8000/api/v1/data/files/${id}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) setActiveFile(await res.json());
    } catch (err) {
      console.error(err);
    }
  };

  // Build Gemini-format conversation history from messages
  const buildHistory = (msgs) => {
    return msgs
      .filter(m => m.role !== 'bot' || m.model) // skip system messages without model info
      .map(m => ({
        role: m.role === 'user' ? 'user' : 'model',
        parts: [{ text: m.text }]
      }));
  };

  const handleSend = async (textToSend) => {
    const qText = (textToSend || query).trim();
    if (!qText) return;
    if (!textToSend) setQuery('');

    const userMsg = { role: 'user', text: qText, type: 'text' };
    setMessages(prev => [...prev, userMsg]);
    setLoading(true);

    // Build history up to (not including) the new user message
    const currentHistory = buildHistory(messages);

    try {
      const token = localStorage.getItem('token');
      const res = await fetch('http://localhost:8000/api/v1/data/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({
          file_id: activeFileId,
          query: qText,
          history: currentHistory
        })
      });

      if (res.ok) {
        const data = await res.json();
        setMessages(prev => [...prev, {
          role: 'bot',
          text: data.answer,
          type: data.type,
          data: data.result,
          model: data.model,
          code: data.code || null,
          success: data.success
        }]);
      } else {
        setMessages(prev => [...prev, {
          role: 'bot',
          text: '⚠️ Sorry, I failed to process that request. Please check the backend connection.',
          type: 'text',
          model: null
        }]);
      }
    } catch {
      setMessages(prev => [...prev, {
        role: 'bot',
        text: '⚠️ Connection error. Please make sure the backend server is running.',
        type: 'text',
        model: null
      }]);
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  };

  const handleClearChat = () => {
    setMessages([{
      role: 'bot',
      text: "Chat cleared. Ask me anything about your dataset!",
      type: 'text',
      model: 'gemini'
    }]);
  };

  if (!activeFileId) {
    return (
      <div className="text-center py-16 border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/30 max-w-3xl mx-auto rounded-3xl p-8 space-y-4 transition-colors duration-200">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-violet-600 to-purple-700 flex items-center justify-center shadow-lg">
          <AlertTriangle size={28} className="text-white" />
        </div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">No Active Dataset</h2>
        <p className="text-slate-550 dark:text-slate-400 text-sm max-w-md mx-auto">
          Please upload and activate a dataset (CSV, Excel, or JSON) in the Data Upload module before starting the AI chat session.
        </p>
        <button
          onClick={() => navigate('/upload')}
          className="inline-flex items-center gap-2 px-6 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 rounded-xl text-white font-medium transition-all shadow-lg shadow-blue-500/25"
        >
          Go to Upload Module <ChevronRight size={16} />
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto flex flex-col h-[calc(100vh-7.5rem)]">
      {/* ── Header ── */}
      <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800 mb-2 transition-colors duration-200">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-600 to-purple-700 flex items-center justify-center shadow-lg">
            <Sparkles size={18} className="text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
              Chat with Data
              <span className="px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider bg-violet-500/10 border border-violet-500/20 text-violet-600 dark:text-violet-305 rounded-full">Gemini AI</span>
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1.5">
              <Database size={10} className="text-blue-500 dark:text-blue-400" />
              <span className="text-blue-500 dark:text-blue-400 font-medium">{activeFile?.filename}</span>
              {activeFile?.clean_filepath && (
                <span className="ml-1 px-1.5 py-0.5 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 rounded-full text-[9px] font-bold">CLEANED</span>
              )}
            </p>
          </div>
        </div>

        <button
          onClick={handleClearChat}
          title="Clear chat"
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white bg-slate-100 dark:bg-slate-800/60 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700/50 rounded-xl transition-all"
        >
          <Trash2 size={12} />
          Clear
        </button>
      </div>

      {/* ── Messages ── */}
      <div className="flex-1 overflow-y-auto py-4 space-y-5 pr-1 scroll-smooth">
        {messages.map((msg, idx) => (
          <MessageBubble key={idx} msg={msg} />
        ))}
        {loading && <TypingIndicator />}
        <div ref={chatEndRef} />
      </div>

      {/* ── Preset chips ── */}
      <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3 transition-colors duration-200">
        <div className="flex flex-wrap gap-2">
          {PRESET_QUERIES.map((chip, idx) => (
            <button
              key={idx}
              onClick={() => handleSend(chip.query)}
              disabled={loading}
              className="px-3.5 py-2 bg-slate-50 dark:bg-slate-900/50 hover:bg-violet-500/5 hover:dark:bg-violet-650/15 border border-slate-200 dark:border-slate-800 hover:border-violet-500/40 text-xs font-semibold text-slate-550 dark:text-slate-400 hover:text-slate-900 hover:dark:text-white rounded-xl transition-all disabled:opacity-40 disabled:cursor-not-allowed select-none"
            >
              {chip.label}
            </button>
          ))}
        </div>

        {/* ── Input bar ── */}
        <form
          onSubmit={(e) => { e.preventDefault(); handleSend(); }}
          className="flex gap-2"
        >
          <div className="flex-1 relative">
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ask anything about your dataset..."
              disabled={loading}
              className="w-full px-4 py-3 pr-10 bg-white dark:bg-slate-900/80 border border-slate-250 dark:border-slate-700 focus:border-violet-500 rounded-xl text-sm text-slate-900 dark:text-white placeholder-slate-405 dark:placeholder-slate-600 focus:outline-none transition-colors duration-200 shadow-sm"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-350 transition-colors"
              >
                <RotateCcw size={13} />
              </button>
            )}
          </div>

          <button
            type="submit"
            disabled={loading || !query.trim()}
            className="px-5 py-3 bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-500 hover:to-purple-500 text-white font-medium rounded-xl transition-all shadow-lg shadow-purple-500/25 disabled:opacity-40 disabled:cursor-not-allowed shrink-0 flex items-center gap-2"
          >
            <Send size={15} />
            <span className="hidden sm:inline text-sm">Send</span>
          </button>
        </form>
        <p className="text-center text-[10px] text-slate-450 dark:text-slate-600">
          Powered by Gemini 2.5 Flash · Responses are AI-generated based on your dataset
        </p>
      </div>
    </div>
  );
};

export default ChatWithData;
