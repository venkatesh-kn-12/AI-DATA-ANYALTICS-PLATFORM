import React, { useState, useEffect } from 'react';
import { Upload, FileText, Trash2, CheckCircle, AlertCircle, FileSpreadsheet, FileJson, File, Image } from 'lucide-react';

const DataUpload = () => {
  const [files, setFiles] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [activeFile, setActiveFile] = useState(null);
  const [previewData, setPreviewData] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  useEffect(() => {
    fetchFiles();
    const storedActive = localStorage.getItem('activeFileId');
    if (storedActive) {
      fetchActiveFileDetails(storedActive);
    }
  }, []);

  const fetchFiles = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('http://localhost:8000/api/v1/data/files', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setFiles(data);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const fetchActiveFileDetails = async (id) => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`http://localhost:8000/api/v1/data/files/${id}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setActiveFile(data);
        if (data.file_type !== 'pdf' && data.file_type !== 'image') {
          fetchFilePreview(id);
        } else {
          setPreviewData(null);
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  const fetchFilePreview = async (id) => {
    setPreviewLoading(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`http://localhost:8000/api/v1/data/files/${id}/preview`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setPreviewData(data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setError('');
    setSuccess('');
    setUploading(true);
    setProgress(15);

    const formData = new FormData();
    formData.append('file', file);

    try {
      const token = localStorage.getItem('token');
      setProgress(40);
      const res = await fetch('http://localhost:8000/api/v1/data/upload', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
        body: formData
      });

      setProgress(80);
      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.detail || 'File upload failed.');
      }

      const newFile = await res.json();
      setProgress(100);
      setSuccess(`File "${file.name}" uploaded successfully!`);
      
      // Auto-activate the newly uploaded file
      localStorage.setItem('activeFileId', newFile.id);
      setActiveFile(newFile);
      
      if (newFile.file_type !== 'pdf' && newFile.file_type !== 'image') {
        fetchFilePreview(newFile.id);
      } else {
        setPreviewData(null);
      }

      fetchFiles();
      setTimeout(() => {
        setUploading(false);
        setSuccess('');
      }, 1500);
    } catch (err) {
      setError(err.message);
      setUploading(false);
    }
  };

  const handleActivate = (file) => {
    localStorage.setItem('activeFileId', file.id);
    setActiveFile(file);
    if (file.file_type !== 'pdf' && file.file_type !== 'image') {
      fetchFilePreview(file.id);
    } else {
      setPreviewData(null);
    }
  };

  const handleDelete = async (id, e) => {
    e.stopPropagation();
    if (!window.confirm('Delete this file from your workspace?')) return;

    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`http://localhost:8000/api/v1/data/files/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        if (activeFile?.id === id) {
          localStorage.removeItem('activeFileId');
          setActiveFile(null);
          setPreviewData(null);
        }
        fetchFiles();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const getFileIcon = (type) => {
    switch (type) {
      case 'csv': return <FileSpreadsheet className="text-emerald-600 dark:text-emerald-400" size={20} />;
      case 'xlsx': return <FileSpreadsheet className="text-green-600 dark:text-green-500" size={20} />;
      case 'json': return <FileJson className="text-amber-600 dark:text-amber-400" size={20} />;
      case 'pdf': return <FileText className="text-rose-600 dark:text-rose-450" size={20} />;
      case 'image': return <Image className="text-blue-600 dark:text-blue-400" size={20} />;
      default: return <File className="text-slate-500 dark:text-slate-400" size={20} />;
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Messages */}
      {error && (
        <div className="flex items-center gap-2 p-4 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/50 text-red-650 dark:text-red-400 text-sm rounded-xl">
          <AlertCircle size={18} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {success && (
        <div className="flex items-center gap-2 p-4 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/50 text-emerald-650 dark:text-emerald-400 text-sm rounded-xl">
          <CheckCircle size={18} className="shrink-0" />
          <span>{success}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Upload Column */}
        <div className="lg:col-span-1 space-y-6">
          <div className="p-6 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-2xl transition-colors duration-200">
            <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">Upload Dataset</h3>
            
            <div className="border-2 border-dashed border-slate-250 dark:border-slate-800 hover:border-blue-500/50 rounded-xl p-8 text-center transition-all cursor-pointer relative bg-slate-50 dark:bg-slate-950/20">
              <input
                type="file"
                onChange={handleFileUpload}
                disabled={uploading}
                className="absolute inset-0 opacity-0 cursor-pointer"
                accept=".csv,.xlsx,.json,.pdf,.png,.jpg,.jpeg,.webp"
              />
              <Upload className="mx-auto text-slate-400 dark:text-slate-500 hover:text-blue-500 dark:hover:text-blue-400 transition-all mb-4" size={40} />
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">Drag & Drop or Click to browse</p>
              <p className="text-xs text-slate-500 mt-2">Supports CSV, Excel, JSON, PDF, Images (Max 50MB)</p>
            </div>

            {uploading && (
              <div className="mt-4 space-y-2">
                <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>Uploading file...</span>
                  <span>{progress}%</span>
                </div>
                <div className="h-1.5 w-full bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div className="h-full bg-blue-500 transition-all duration-300" style={{ width: `${progress}%` }}></div>
                </div>
              </div>
            )}
          </div>

          {/* Active File Metadata */}
          {activeFile && (
            <div className="p-6 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-2xl space-y-4 transition-colors duration-200">
              <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                <CheckCircle className="text-blue-500 dark:text-blue-400" size={18} />
                <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Active Dataset</h3>
              </div>
              <div>
                <h4 className="text-base font-semibold text-slate-900 dark:text-white truncate">{activeFile.filename}</h4>
                <p className="text-xs text-slate-500 font-mono mt-1">ID: {activeFile.id} | {activeFile.file_type.toUpperCase()}</p>
              </div>

              {activeFile.metadata_json && (
                <div className="grid grid-cols-2 gap-3 text-center pt-2">
                  <div className="p-3 bg-slate-50 dark:bg-slate-950/60 rounded-xl border border-slate-200 dark:border-slate-800">
                    <div className="text-xs text-slate-500 font-medium">Rows</div>
                    <div className="text-lg font-bold text-slate-900 dark:text-white mt-1">
                      {JSON.parse(activeFile.metadata_json).row_count?.toLocaleString() || 'N/A'}
                    </div>
                  </div>
                  <div className="p-3 bg-slate-50 dark:bg-slate-950/60 rounded-xl border border-slate-200 dark:border-slate-800">
                    <div className="text-xs text-slate-500 font-medium">Columns</div>
                    <div className="text-lg font-bold text-slate-900 dark:text-white mt-1">
                      {JSON.parse(activeFile.metadata_json).col_count || 'N/A'}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Files List Column */}
        <div className="lg:col-span-2 space-y-6">
          <div className="p-6 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-2xl transition-colors duration-200">
            <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">Workspace Files</h3>

            {files.length === 0 ? (
              <div className="text-center py-12 border border-slate-250 dark:border-slate-800/60 rounded-xl bg-slate-50 dark:bg-slate-950/10">
                <p className="text-slate-500 dark:text-slate-400 font-medium">No files uploaded yet.</p>
                <p className="text-xs text-slate-500 mt-1">Upload a dataset to start analysis.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      <th className="pb-3 pl-4">Filename</th>
                      <th className="pb-3">Type</th>
                      <th className="pb-3">Clean Status</th>
                      <th className="pb-3 text-right pr-4">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/40 text-sm">
                    {files.map((file) => (
                      <tr 
                        key={file.id} 
                        onClick={() => handleActivate(file)}
                        className={`cursor-pointer transition-all hover:bg-slate-50 dark:hover:bg-slate-900/40 ${
                          activeFile?.id === file.id ? 'bg-blue-50/40 dark:bg-slate-900/20' : ''
                        }`}
                      >
                        <td className="py-3.5 pl-4 font-medium text-slate-900 dark:text-white truncate max-w-xs flex items-center gap-2">
                          {getFileIcon(file.file_type)}
                          <span className="truncate">{file.filename}</span>
                        </td>
                        <td className="py-3.5 text-slate-500 dark:text-slate-400 capitalize">{file.file_type}</td>
                        <td className="py-3.5">
                          {file.clean_filepath ? (
                            <span className="inline-flex px-2 py-0.5 rounded text-xs font-medium bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/50 text-emerald-600 dark:text-emerald-400">Cleaned</span>
                          ) : (
                            <span className="inline-flex px-2 py-0.5 rounded text-xs font-medium bg-yellow-50 dark:bg-yellow-950/60 border border-yellow-200 dark:border-yellow-800/50 text-yellow-600 dark:text-yellow-550">Raw</span>
                          )}
                        </td>
                        <td className="py-3.5 text-right pr-4">
                          <button
                            onClick={(e) => handleDelete(file.id, e)}
                            className="p-2 text-slate-400 dark:text-slate-500 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/10 border border-transparent hover:border-red-200 dark:hover:border-red-900/20 rounded-lg transition-all"
                          >
                            <Trash2 size={16} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Dataset Preview Grid */}
          {previewData && (
            <div className="p-6 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-2xl transition-colors duration-200">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white">Dataset Preview (First 30 rows)</h3>
                <span className="text-xs text-slate-500 dark:text-slate-400">Showing {previewData.data.length} of {previewData.total_rows} total rows</span>
              </div>

              {previewLoading ? (
                <div className="text-center py-12">
                  <div className="animate-spin h-6 w-6 border-2 border-blue-500 border-t-transparent rounded-full mx-auto"></div>
                  <span className="text-xs text-slate-500 mt-2 block">Loading preview...</span>
                </div>
              ) : (
                <div className="overflow-x-auto max-h-96 border border-slate-200 dark:border-slate-800 rounded-xl">
                  <table className="w-full text-left border-collapse text-xs font-mono">
                    <thead>
                      <tr className="bg-slate-100 dark:bg-slate-950 border-b border-slate-250 dark:border-slate-800 text-slate-700 dark:text-slate-400 sticky top-0">
                        {previewData.columns.map((col, idx) => (
                          <th key={idx} className="p-3 whitespace-nowrap">{col}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-slate-800 dark:text-slate-300">
                      {previewData.data.map((row, rIdx) => (
                        <tr key={rIdx} className="hover:bg-slate-50 dark:hover:bg-slate-950/40">
                          {previewData.columns.map((col, cIdx) => (
                            <td key={cIdx} className="p-3 whitespace-nowrap">{row[col] === null ? <span className="text-slate-400 dark:text-slate-650 font-bold">null</span> : String(row[col])}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default DataUpload;
