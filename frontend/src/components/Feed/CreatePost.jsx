import React, { useState, useRef } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { useDropzone } from 'react-dropzone';
import { Image, Video, X, Smile, MapPin, Loader2 } from 'lucide-react';
import { createPost } from '../../store/slices/feedSlice.js';
import { toast } from 'react-toastify';

export default function CreatePost() {
  const { user } = useSelector((s) => s.auth);
  const dispatch = useDispatch();
  const [text, setText] = useState('');
  const [files, setFiles] = useState([]);
  const [previews, setPreviews] = useState([]);
  const [loading, setLoading] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const { getRootProps, getInputProps } = useDropzone({
    accept: { 'image/*': [], 'video/*': [] },
    maxFiles: 10,
    onDrop: (accepted) => {
      setFiles((prev) => [...prev, ...accepted]);
      accepted.forEach((f) => {
        const reader = new FileReader();
        reader.onload = (e) => setPreviews((prev) => [...prev, { url: e.target.result, type: f.type.startsWith('video/') ? 'video' : 'image', name: f.name }]);
        reader.readAsDataURL(f);
      });
    },
  });

  const removeFile = (i) => {
    setFiles((prev) => prev.filter((_, idx) => idx !== i));
    setPreviews((prev) => prev.filter((_, idx) => idx !== i));
  };

  const handleSubmit = async () => {
    if (!text.trim() && files.length === 0) return;
    setLoading(true);

    const formData = new FormData();
    formData.append('caption', text);
    formData.append('type', 'post');

    // Extract hashtags
    const hashtags = text.match(/#\w+/g)?.map((h) => h.slice(1)) || [];
    formData.append('hashtags', JSON.stringify(hashtags));

    files.forEach((f) => formData.append('media', f));

    const result = await dispatch(createPost(formData));
    if (!result.error) {
      setText('');
      setFiles([]);
      setPreviews([]);
      setExpanded(false);
      toast.success('Posted!');
    } else {
      toast.error(result.payload || 'Failed to post');
    }
    setLoading(false);
  };

  return (
    <div className="card p-4 mb-4">
      <div className="flex gap-3">
        <div className="w-10 h-10 rounded-full overflow-hidden bg-gray-200 flex-shrink-0">
          {user?.avatar ? <img src={user.avatar} className="w-full h-full object-cover" alt="" /> : <div className="w-full h-full flex items-center justify-center font-bold text-gray-500">{user?.displayName?.[0]}</div>}
        </div>
        <div className="flex-1">
          <textarea
            className="w-full bg-gray-50 dark:bg-gray-700 rounded-2xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 resize-none"
            placeholder="What's on your mind?"
            rows={expanded ? 3 : 1}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onFocus={() => setExpanded(true)}
          />

          {/* Media previews */}
          {previews.length > 0 && (
            <div className="flex gap-2 mt-2 flex-wrap">
              {previews.map((p, i) => (
                <div key={i} className="relative w-20 h-20 rounded-xl overflow-hidden bg-gray-200">
                  {p.type === 'video' ? (
                    <video src={p.url} className="w-full h-full object-cover" />
                  ) : (
                    <img src={p.url} className="w-full h-full object-cover" alt="" />
                  )}
                  <button onClick={() => removeFile(i)} className="absolute top-1 right-1 w-5 h-5 bg-black/60 rounded-full flex items-center justify-center text-white">
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {expanded && (
            <div className="flex items-center justify-between mt-3">
              <div className="flex gap-2">
                <div {...getRootProps()} className="flex items-center gap-1 text-sm text-primary-500 cursor-pointer hover:bg-primary-50 dark:hover:bg-primary-900/20 rounded-full px-3 py-1.5">
                  <input {...getInputProps()} />
                  <Image className="w-4 h-4" />
                  <span>Photo/Video</span>
                </div>
              </div>
              <button onClick={handleSubmit} disabled={loading || (!text.trim() && files.length === 0)} className="btn-primary text-sm px-5 py-2">
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Post'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
