import React, { useState } from 'react';
import { useDispatch } from 'react-redux';
import { X, Plus, Trash2, Loader2 } from 'lucide-react';
import api from '../../services/api.js';
import { updateUser } from '../../store/slices/authSlice.js';
import { toast } from 'react-toastify';

export default function EditProfileModal({ profile, onClose, onUpdate }) {
  const dispatch = useDispatch();
  const [form, setForm] = useState({
    displayName: profile.displayName || '',
    bio: profile.bio || '',
    headline: profile.headline || '',
    website: profile.website || '',
    company: profile.company || '',
    industry: profile.industry || '',
    skills: profile.skills || [],
    workExperience: profile.workExperience || [],
    education: profile.education || [],
  });
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState(profile.avatar);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState('basic');

  const addWorkExp = () => setForm((f) => ({ ...f, workExperience: [...f.workExperience, { company: '', title: '', startDate: '', current: false, description: '' }] }));
  const removeWorkExp = (i) => setForm((f) => ({ ...f, workExperience: f.workExperience.filter((_, idx) => idx !== i) }));
  const updateWorkExp = (i, field, value) => setForm((f) => { const we = [...f.workExperience]; we[i] = { ...we[i], [field]: value }; return { ...f, workExperience: we }; });

  const addSkill = (skill) => { if (skill && !form.skills.includes(skill)) setForm((f) => ({ ...f, skills: [...f.skills, skill] })); };
  const removeSkill = (skill) => setForm((f) => ({ ...f, skills: f.skills.filter((s) => s !== skill) }));

  const handleAvatarChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setAvatarFile(file);
      const reader = new FileReader();
      reader.onload = (ev) => setAvatarPreview(ev.target.result);
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async () => {
    setLoading(true);
    try {
      const formData = new FormData();
      Object.entries(form).forEach(([key, val]) => {
        if (Array.isArray(val)) formData.append(key, JSON.stringify(val));
        else if (val !== undefined) formData.append(key, val);
      });
      if (avatarFile) formData.append('avatar', avatarFile);

      const res = await api.put('/users/profile', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
      dispatch(updateUser(res.data.user));
      onUpdate(res.data.user);
      toast.success('Profile updated!');
      onClose();
    } catch { toast.error('Failed to update profile'); }
    setLoading(false);
  };

  return (
    <div className="fixed inset-0 bg-black/60 flex items-end sm:items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-gray-800 rounded-3xl w-full max-w-lg max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-700">
          <h3 className="font-bold text-lg">Edit Profile</h3>
          <button onClick={onClose}><X className="w-5 h-5" /></button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-gray-100 dark:border-gray-700 px-4">
          {['basic', 'professional', 'skills'].map((t) => (
            <button key={t} onClick={() => setTab(t)} className={`py-3 px-4 text-sm font-semibold capitalize border-b-2 transition-all -mb-px ${tab === t ? 'border-primary-500 text-primary-600' : 'border-transparent text-gray-400'}`}>{t}</button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {tab === 'basic' && (
            <>
              {/* Avatar */}
              <div className="flex items-center gap-4">
                <div className="w-20 h-20 rounded-2xl overflow-hidden bg-gray-200 relative">
                  {avatarPreview && <img src={avatarPreview} className="w-full h-full object-cover" alt="" />}
                  <label className="absolute inset-0 bg-black/30 flex items-center justify-center cursor-pointer opacity-0 hover:opacity-100 transition-opacity">
                    <Plus className="w-6 h-6 text-white" />
                    <input type="file" className="hidden" accept="image/*" onChange={handleAvatarChange} />
                  </label>
                </div>
                <p className="text-sm text-gray-500">Click on photo to change</p>
              </div>

              <div>
                <label className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-1 block">Display Name</label>
                <input className="input" value={form.displayName} onChange={(e) => setForm({ ...form, displayName: e.target.value })} />
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-1 block">Bio <span className="text-gray-400">({form.bio.length}/500)</span></label>
                <textarea className="input" rows={3} maxLength={500} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} placeholder="Tell the world about yourself..." />
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-1 block">Website</label>
                <input className="input" type="url" placeholder="https://..." value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} />
              </div>
            </>
          )}

          {tab === 'professional' && (
            <>
              <div>
                <label className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-1 block">Headline</label>
                <input className="input" placeholder="e.g. Senior Engineer at Acme Corp" value={form.headline} onChange={(e) => setForm({ ...form, headline: e.target.value })} maxLength={120} />
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-1 block">Company</label>
                <input className="input" value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} />
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Work Experience</label>
                  <button onClick={addWorkExp} className="text-primary-500 text-sm font-medium flex items-center gap-1"><Plus className="w-3.5 h-3.5" />Add</button>
                </div>
                {form.workExperience.map((exp, i) => (
                  <div key={i} className="bg-gray-50 dark:bg-gray-700 rounded-xl p-3 mb-2 space-y-2">
                    <input className="input text-sm" placeholder="Job Title" value={exp.title} onChange={(e) => updateWorkExp(i, 'title', e.target.value)} />
                    <input className="input text-sm" placeholder="Company" value={exp.company} onChange={(e) => updateWorkExp(i, 'company', e.target.value)} />
                    <div className="flex gap-2">
                      <input className="input text-sm flex-1" type="date" value={exp.startDate?.slice(0, 10) || ''} onChange={(e) => updateWorkExp(i, 'startDate', e.target.value)} />
                      <input className="input text-sm flex-1" type="date" value={exp.endDate?.slice(0, 10) || ''} onChange={(e) => updateWorkExp(i, 'endDate', e.target.value)} disabled={exp.current} />
                    </div>
                    <div className="flex items-center justify-between">
                      <label className="flex items-center gap-2 text-sm text-gray-600">
                        <input type="checkbox" checked={exp.current} onChange={(e) => updateWorkExp(i, 'current', e.target.checked)} className="rounded" />
                        Current role
                      </label>
                      <button onClick={() => removeWorkExp(i)} className="text-red-400"><Trash2 className="w-4 h-4" /></button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {tab === 'skills' && (
            <div>
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2 block">Skills</label>
              <div className="flex flex-wrap gap-2 mb-3">
                {form.skills.map((skill) => (
                  <span key={skill} className="flex items-center gap-1 bg-primary-100 text-primary-700 rounded-full px-3 py-1 text-sm">
                    {skill}
                    <button onClick={() => removeSkill(skill)}><X className="w-3 h-3" /></button>
                  </span>
                ))}
              </div>
              <input
                className="input text-sm"
                placeholder="Add a skill (press Enter)"
                onKeyDown={(e) => { if (e.key === 'Enter') { addSkill(e.target.value.trim()); e.target.value = ''; } }}
              />
            </div>
          )}
        </div>

        <div className="p-4 border-t border-gray-100 dark:border-gray-700">
          <button onClick={handleSubmit} disabled={loading} className="btn-primary w-full py-3">
            {loading ? <Loader2 className="w-5 h-5 animate-spin mx-auto" /> : 'Save Changes'}
          </button>
        </div>
      </div>
    </div>
  );
}
