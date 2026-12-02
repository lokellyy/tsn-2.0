import React, { useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { Bell, Lock, Eye, LogOut, Moon, Sun, ChevronRight, Loader2, Key, BellOff, Shield, Trash2, UserX, Download } from 'lucide-react';
import { logout, updateUser } from '../store/slices/authSlice.js';
import api from '../services/api.js';
import { toast } from 'react-toastify';

function Toggle({ checked, onChange }) {
  return (
    <button onClick={() => onChange(!checked)} className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${checked ? 'bg-primary-500' : 'bg-gray-300'}`}>
      <span className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-6' : 'translate-x-1'}`} />
    </button>
  );
}

function Section({ title, children }) {
  return (
    <div className="card p-4 mb-4">
      <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">{title}</h3>
      <div className="space-y-0.5">{children}</div>
    </div>
  );
}

function SettingRow({ icon: Icon, label, right, onClick, danger }) {
  return (
    <button onClick={onClick} className={`w-full flex items-center gap-3 p-3 rounded-xl transition-colors ${danger ? 'hover:bg-red-50 dark:hover:bg-red-900/20' : 'hover:bg-gray-50 dark:hover:bg-gray-700'}`}>
      <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${danger ? 'bg-red-100 text-red-500' : 'bg-primary-100 text-primary-600'}`}>
        <Icon className="w-4 h-4" />
      </div>
      <span className={`flex-1 text-left text-sm font-medium ${danger ? 'text-red-500' : ''}`}>{label}</span>
      {right || <ChevronRight className="w-4 h-4 text-gray-400" />}
    </button>
  );
}

export default function Settings() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user } = useSelector((s) => s.auth);
  const [notifPrefs, setNotifPrefs] = useState(user?.notificationPreferences || {
    likes: true, comments: true, follows: true, messages: true,
    friendRequests: true, matches: true, events: true, push: true, email: true,
  });
  const [privacy, setPrivacy] = useState(user?.privacy || {
    profileVisibility: 'public', onlineStatus: true,
  });
  const [locationSettings, setLocationSettings] = useState({
    visibility: user?.privacy?.location?.visibility || 'off',
    precision: user?.privacy?.location?.precision || 'approximate',
  });
  const [saving, setSaving] = useState(false);
  const [darkMode, setDarkMode] = useState(document.documentElement.classList.contains('dark'));
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [passwordForm, setPasswordForm] = useState({ current: '', newPass: '', confirm: '' });
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [dnd, setDnd] = useState({ enabled: false, from: '22:00', to: '08:00' });

  const handleNotifChange = async (key, value) => {
    const updated = { ...notifPrefs, [key]: value };
    setNotifPrefs(updated);
    try {
      await api.put('/users/settings/notifications', updated);
      dispatch(updateUser({ notificationPreferences: updated }));
      toast.success('Notification preferences saved');
    } catch { toast.error('Failed to save'); }
  };

  const handlePrivacyChange = async (key, value) => {
    const updated = { ...privacy, [key]: value };
    setPrivacy(updated);
    try {
      await api.put('/users/settings/privacy', updated);
      dispatch(updateUser({ privacy: updated }));
      toast.success('Privacy settings saved');
    } catch { toast.error('Failed to save'); }
  };

  useEffect(() => {
    api.get('/users/me/location')
      .then((res) => setLocationSettings({ visibility: res.data.location.visibility, precision: res.data.location.precision }))
      .catch(() => {});
  }, []);

  const handleLocationChange = async (key, value) => {
    const previous = locationSettings;
    setLocationSettings({ ...locationSettings, [key]: value });
    try {
      const res = await api.put('/users/settings/location', { [key]: value });
      const { visibility, precision } = res.data.location;
      setLocationSettings({ visibility, precision });
      dispatch(updateUser({ privacy: { ...privacy, location: { visibility, precision } } }));
      toast.success('Location settings saved');
    } catch {
      setLocationSettings(previous);
      toast.error('Failed to save');
    }
  };

  const toggleDarkMode = () => {
    document.documentElement.classList.toggle('dark');
    setDarkMode(!darkMode);
  };

  const handleLogout = async () => {
    await dispatch(logout());
    navigate('/auth');
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (passwordForm.newPass !== passwordForm.confirm) return toast.error('Passwords do not match');
    if (passwordForm.newPass.length < 6) return toast.error('Password must be at least 6 characters');
    setPasswordLoading(true);
    try {
      await api.post('/auth/change-password', {
        currentPassword: passwordForm.current,
        newPassword: passwordForm.newPass,
      });
      toast.success('Password changed successfully!');
      setShowChangePassword(false);
      setPasswordForm({ current: '', newPass: '', confirm: '' });
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to change password');
    } finally {
      setPasswordLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto">
      <h1 className="text-2xl font-bold mb-6">Settings</h1>

      {/* Appearance */}
      <Section title="Appearance">
        <SettingRow
          icon={darkMode ? Moon : Sun}
          label={darkMode ? 'Dark Mode' : 'Light Mode'}
          onClick={toggleDarkMode}
          right={<Toggle checked={darkMode} onChange={toggleDarkMode} />}
        />
      </Section>

      {/* Notifications */}
      <Section title="Notifications">
        {Object.entries({
          likes: 'Likes on your posts',
          comments: 'Comments on your posts',
          follows: 'New followers',
          messages: 'New messages',
          friendRequests: 'Friend requests',
          matches: 'New matches',
          events: 'Event updates',
          push: 'Push notifications',
          email: 'Email notifications',
        }).map(([key, label]) => (
          <div key={key} className="flex items-center justify-between p-3 rounded-xl">
            <span className="text-sm font-medium">{label}</span>
            <Toggle checked={notifPrefs[key] ?? true} onChange={(v) => handleNotifChange(key, v)} />
          </div>
        ))}
      </Section>

      {/* Privacy */}
      <Section title="Privacy & Safety">
        <div className="p-3">
          <span className="text-sm font-medium block">Who can see my location</span>
          <span className="text-xs text-gray-400 block mb-2">Shown on the map for 4 hours after you last open it. Off forgets your location.</span>
          <div className="flex gap-2">
            {[['off', 'Off'], ['friends', 'Friends'], ['everyone', 'Everyone']].map(([opt, label]) => (
              <button key={opt} onClick={() => handleLocationChange('visibility', opt)}
                className={`flex-1 py-2 rounded-xl text-sm font-medium transition-all ${locationSettings.visibility === opt ? 'bg-primary-500 text-white' : 'bg-gray-100 dark:bg-gray-700 text-gray-600'}`}>
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="p-3">
          <span className="text-sm font-medium block mb-2">Location precision</span>
          <div className="flex gap-2">
            {[['approximate', 'Approximate (~500 m)'], ['exact', 'Exact']].map(([opt, label]) => (
              <button key={opt} onClick={() => handleLocationChange('precision', opt)}
                className={`flex-1 py-2 rounded-xl text-sm font-medium transition-all ${locationSettings.precision === opt ? 'bg-primary-500 text-white' : 'bg-gray-100 dark:bg-gray-700 text-gray-600'}`}>
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center justify-between p-3 rounded-xl">
          <div>
            <span className="text-sm font-medium block">Show Online Status</span>
            <span className="text-xs text-gray-400">Let others see when you're online</span>
          </div>
          <Toggle checked={privacy.onlineStatus} onChange={(v) => handlePrivacyChange('onlineStatus', v)} />
        </div>
        <div className="p-3">
          <span className="text-sm font-medium block mb-2">Profile Visibility</span>
          <div className="flex gap-2">
            {['public', 'friends', 'private'].map((opt) => (
              <button key={opt} onClick={() => handlePrivacyChange('profileVisibility', opt)}
                className={`flex-1 py-2 rounded-xl text-sm font-medium transition-all capitalize ${privacy.profileVisibility === opt ? 'bg-primary-500 text-white' : 'bg-gray-100 dark:bg-gray-700 text-gray-600'}`}>
                {opt}
              </button>
            ))}
          </div>
        </div>
      </Section>

      {/* Security */}
      <Section title="Security">
        <SettingRow
          icon={Key}
          label="Change Password"
          onClick={() => setShowChangePassword(!showChangePassword)}
        />
        {showChangePassword && (
          <form onSubmit={handleChangePassword} className="px-3 pb-3 space-y-2">
            <input
              type="password"
              className="input text-sm"
              placeholder="Current password"
              value={passwordForm.current}
              onChange={(e) => setPasswordForm({ ...passwordForm, current: e.target.value })}
              required
            />
            <input
              type="password"
              className="input text-sm"
              placeholder="New password (min 6 chars)"
              value={passwordForm.newPass}
              onChange={(e) => setPasswordForm({ ...passwordForm, newPass: e.target.value })}
              required
            />
            <input
              type="password"
              className="input text-sm"
              placeholder="Confirm new password"
              value={passwordForm.confirm}
              onChange={(e) => setPasswordForm({ ...passwordForm, confirm: e.target.value })}
              required
            />
            <button
              type="submit"
              disabled={passwordLoading}
              className="btn-primary w-full py-2.5 flex items-center justify-center gap-2 text-sm"
            >
              {passwordLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Key className="w-4 h-4" />}
              {passwordLoading ? 'Changing...' : 'Change Password'}
            </button>
          </form>
        )}
      </Section>

      {/* Do Not Disturb */}
      <Section title="Do Not Disturb">
        <div className="flex items-center justify-between p-3 rounded-xl">
          <div>
            <span className="text-sm font-medium block">Do Not Disturb</span>
            <span className="text-xs text-gray-400">Silence all notifications during set hours</span>
          </div>
          <Toggle checked={dnd.enabled} onChange={(v) => setDnd({ ...dnd, enabled: v })} />
        </div>
        {dnd.enabled && (
          <div className="px-3 pb-3 grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide block mb-1">From</label>
              <input
                type="time"
                className="input text-sm"
                value={dnd.from}
                onChange={(e) => setDnd({ ...dnd, from: e.target.value })}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide block mb-1">Until</label>
              <input
                type="time"
                className="input text-sm"
                value={dnd.to}
                onChange={(e) => setDnd({ ...dnd, to: e.target.value })}
              />
            </div>
          </div>
        )}
      </Section>

      {/* Account */}
      <Section title="Account">
        <SettingRow icon={Download} label="Download Your Data" onClick={() => toast.info('Data export coming soon')} />
        <SettingRow icon={UserX} label="Deactivate Account" onClick={() => toast.info('Account deactivation coming soon')} danger />
        <SettingRow icon={Trash2} label="Delete Account" onClick={() => toast.info('Please contact support to delete your account')} danger />
        <SettingRow icon={LogOut} label="Sign Out" onClick={handleLogout} danger />
      </Section>

      <p className="text-center text-xs text-gray-400 mt-6 mb-8">The Social Network 2.0 · v1.0.0</p>
    </div>
  );
}
