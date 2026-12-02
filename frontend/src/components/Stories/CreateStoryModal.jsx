import React, { useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { X, Upload, Loader2 } from 'lucide-react';
import api from '../../services/api.js';
import { toast } from 'react-toastify';

export default function CreateStoryModal({ onClose, onCreated }) {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [text, setText] = useState('');
  const [bgColor, setBgColor] = useState('#6366f1');
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState('media'); // 'media' | 'text'

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept: { 'image/*': [], 'video/*': [] },
    maxFiles: 1,
    onDrop: ([f]) => {
      setFile(f);
      const reader = new FileReader();
      reader.onload = (e) => setPreview({ url: e.target.result, type: f.type.startsWith('video/') ? 'video' : 'image' });
      reader.readAsDataURL(f);
    },
  });

  const handleSubmit = async () => {
    if (mode === 'media' && !file) return;
    if (mode === 'text' && !text.trim()) return;

    setLoading(true);
    try {
      const formData = new FormData();
      if (file) formData.append('media', file);
      if (text) formData.append('text', text);
      if (mode === 'text') formData.append('bgColor', bgColor);

      const res = await api.post('/stories', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
      onCreated(res.data.story);
      toast.success('Story posted!');
    } catch { toast.error('Failed to post story'); }
    setLoading(false);
  };

  const BG_COLORS = ['#6366f1', '#ec4899', '#ef4444', '#f97316', '#eab308', '#22c55e', '#06b6d4', '#8b5cf6'];

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-gray-800 rounded-3xl w-full max-w-sm overflow-hidden">
        <div className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-700">
          <h3 className="font-bold">Create Story</h3>
          <button onClick={onClose}><X className="w-5 h-5 text-gray-400" /></button>
        </div>

        {/* Mode toggle */}
        <div className="flex p-3 gap-2">
          {['media', 'text'].map((m) => (
            <button key={m} onClick={() => setMode(m)} className={`flex-1 py-2 rounded-xl text-sm font-semibold capitalize transition-all ${mode === m ? 'bg-primary-500 text-white' : 'bg-gray-100 dark:bg-gray-700 text-gray-600'}`}>{m}</button>
          ))}
        </div>

        <div className="p-4">
          {mode === 'media' && !preview && (
            <div {...getRootProps()} className={`border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-colors ${isDragActive ? 'border-primary-500 bg-primary-50' : 'border-gray-300'}`}>
              <input {...getInputProps()} />
              <Upload className="w-8 h-8 mx-auto mb-2 text-gray-400" />
              <p className="text-sm text-gray-500">Drop photo or video here</p>
            </div>
          )}

          {preview && (
            <div className="relative rounded-2xl overflow-hidden h-64 bg-black">
              {preview.type === 'video' ? <video src={preview.url} className="w-full h-full object-cover" /> : <img src={preview.url} className="w-full h-full object-cover" alt="" />}
              <button onClick={() => { setFile(null); setPreview(null); }} className="absolute top-2 right-2 w-7 h-7 bg-black/60 rounded-full flex items-center justify-center text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {mode === 'text' && (
            <div className="rounded-2xl h-48 flex items-center justify-center p-4 mb-3" style={{ background: bgColor }}>
              <textarea
                className="bg-transparent text-white text-center text-xl font-bold placeholder-white/60 focus:outline-none resize-none w-full text-shadow"
                placeholder="Type something..."
                value={text}
                onChange={(e) => setText(e.target.value)}
                rows={3}
              />
            </div>
          )}

          {(mode === 'text' || preview) && (
            <div className="mt-3">
              <p className="text-xs text-gray-400 mb-2">Background color</p>
              <div className="flex gap-2">
                {BG_COLORS.map((c) => (
                  <button key={c} onClick={() => setBgColor(c)} className={`w-7 h-7 rounded-full border-2 transition-all ${bgColor === c ? 'border-gray-700 scale-110' : 'border-transparent'}`} style={{ background: c }} />
                ))}
              </div>
            </div>
          )}

          {preview && (
            <input className="input mt-3" placeholder="Add text overlay..." value={text} onChange={(e) => setText(e.target.value)} />
          )}

          <button
            onClick={handleSubmit}
            disabled={loading || (mode === 'media' && !file) || (mode === 'text' && !text.trim())}
            className="btn-primary w-full py-3 mt-4"
          >
            {loading ? <Loader2 className="w-5 h-5 animate-spin mx-auto" /> : 'Share to Story'}
          </button>
        </div>
      </div>
    </div>
  );
}
