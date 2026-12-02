import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { motion } from 'framer-motion';
import { MapPin, Link2, Calendar, Briefcase, GraduationCap, UserPlus, UserMinus, MessageCircle, Edit3, Loader2, Plus } from 'lucide-react';
import api from '../services/api.js';
import PostCard from '../components/Feed/PostCard.jsx';
import EditProfileModal from '../components/Profile/EditProfileModal.jsx';
import { format } from 'date-fns';

const TABS = ['Posts', 'Reels', 'Experience'];

export default function Profile() {
  const { username } = useParams();
  const { user: currentUser } = useSelector((s) => s.auth);
  const [profile, setProfile] = useState(null);
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isFollowing, setIsFollowing] = useState(false);
  const [activeTab, setActiveTab] = useState('Posts');
  const [editOpen, setEditOpen] = useState(false);
  const isOwn = currentUser?.username === username;

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const [profileRes, postsRes] = await Promise.all([
          api.get(`/users/${username}`),
          api.get(`/posts/feed`),
        ]);
        setProfile(profileRes.data.user);
        setIsFollowing(profileRes.data.isFollowing);
        setPosts(postsRes.data.posts.filter((p) => p.author?.username === username));
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [username]);

  const handleFollow = async () => {
    try {
      const res = await api.post(`/users/${profile._id}/follow`);
      setIsFollowing(res.data.following);
      setProfile((prev) => ({
        ...prev,
        followers: res.data.following
          ? [...prev.followers, { _id: currentUser._id }]
          : prev.followers.filter((f) => f._id !== currentUser._id),
      }));
    } catch (err) {
      console.error(err);
    }
  };

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-primary-500" /></div>;
  if (!profile) return <div className="text-center py-20 text-gray-500">User not found</div>;

  return (
    <div className="max-w-2xl mx-auto">
      {/* Cover Photo */}
      <div className="relative h-48 rounded-2xl overflow-hidden bg-gradient-to-r from-primary-400 to-purple-500 mb-4">
        {profile.coverPhoto && <img src={profile.coverPhoto} alt="cover" className="w-full h-full object-cover" />}
      </div>

      {/* Profile Card */}
      <div className="card p-6 mb-4 -mt-16 pt-0">
        <div className="flex items-end justify-between mb-4">
          <div className="relative -mt-12">
            <div className="w-24 h-24 rounded-2xl border-4 border-white dark:border-gray-800 overflow-hidden bg-gray-200">
              {profile.avatar ? (
                <img src={profile.avatar} alt={profile.displayName} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-3xl font-bold text-gray-400">
                  {profile.displayName[0].toUpperCase()}
                </div>
              )}
            </div>
          </div>

          <div className="flex gap-2 pb-1">
            {isOwn ? (
              <button onClick={() => setEditOpen(true)} className="btn-secondary flex items-center gap-1.5 text-sm">
                <Edit3 className="w-4 h-4" /> Edit Profile
              </button>
            ) : (
              <>
                <button onClick={handleFollow} className={`flex items-center gap-1.5 text-sm px-4 py-2 rounded-full font-semibold transition-all ${isFollowing ? 'btn-secondary' : 'btn-primary'}`}>
                  {isFollowing ? <><UserMinus className="w-4 h-4" /> Unfollow</> : <><UserPlus className="w-4 h-4" /> Follow</>}
                </button>
                <button className="btn-secondary flex items-center gap-1.5 text-sm">
                  <MessageCircle className="w-4 h-4" /> Message
                </button>
              </>
            )}
          </div>
        </div>

        <h1 className="text-xl font-bold">{profile.displayName}</h1>
        <p className="text-gray-500 text-sm mb-2">@{profile.username}</p>
        {profile.headline && <p className="text-sm font-medium text-primary-600 mb-2">{profile.headline}</p>}
        {profile.bio && <p className="text-sm text-gray-700 dark:text-gray-300 mb-3">{profile.bio}</p>}

        <div className="flex flex-wrap gap-3 text-sm text-gray-500 mb-3">
          {profile.location?.city && <span className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5" />{profile.location.city}</span>}
          {profile.website && <a href={profile.website} className="flex items-center gap-1 text-primary-500 hover:underline"><Link2 className="w-3.5 h-3.5" />{profile.website}</a>}
          {profile.createdAt && <span className="flex items-center gap-1"><Calendar className="w-3.5 h-3.5" />Joined {format(new Date(profile.createdAt), 'MMM yyyy')}</span>}
        </div>

        <div className="flex gap-6 text-sm">
          <span><strong className="font-bold">{profile.following?.length || 0}</strong> <span className="text-gray-500">Following</span></span>
          <span><strong className="font-bold">{profile.followers?.length || 0}</strong> <span className="text-gray-500">Followers</span></span>
          <span><strong className="font-bold">{posts.length}</strong> <span className="text-gray-500">Posts</span></span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-gray-200 dark:border-gray-700 mb-4">
        {TABS.map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`flex-1 py-3 text-sm font-semibold transition-all border-b-2 ${activeTab === tab ? 'border-primary-500 text-primary-600' : 'border-transparent text-gray-500'}`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Content */}
      {activeTab === 'Posts' && (
        <div className="space-y-4">
          {posts.length === 0 ? (
            <div className="text-center py-12 text-gray-500">
              {isOwn ? 'Share your first post!' : 'No posts yet.'}
            </div>
          ) : (
            posts.map((post) => <PostCard key={post._id} post={post} />)
          )}
        </div>
      )}

      {activeTab === 'Experience' && (
        <div className="space-y-4 pb-6">
          {/* Work Experience */}
          <div className="card p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold flex items-center gap-2"><Briefcase className="w-4 h-4 text-primary-500" /> Experience</h3>
              {isOwn && <button onClick={() => setEditOpen(true)} className="text-xs text-primary-500 font-semibold hover:underline">+ Add</button>}
            </div>
            {profile.workExperience?.length > 0 ? (
              <div className="space-y-5">
                {profile.workExperience.map((exp, i) => (
                  <div key={i} className="flex gap-3">
                    {/* Company logo placeholder */}
                    <div className="w-11 h-11 rounded-lg bg-gradient-to-br from-primary-100 to-primary-200 dark:from-primary-900/40 dark:to-primary-800/40 flex items-center justify-center flex-shrink-0 font-bold text-primary-600 dark:text-primary-300 text-sm border border-primary-100 dark:border-primary-800">
                      {exp.company?.[0]?.toUpperCase() || '?'}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-sm">{exp.title}</p>
                      <p className="text-sm text-gray-600 dark:text-gray-400">{exp.company}{exp.location ? ` · ${exp.location}` : ''}</p>
                      <p className="text-xs text-gray-400 mt-0.5">
                        {exp.startDate && format(new Date(exp.startDate), 'MMM yyyy')}
                        {' – '}
                        {exp.current ? 'Present' : exp.endDate ? format(new Date(exp.endDate), 'MMM yyyy') : ''}
                        {exp.current && exp.startDate && (
                          <span className="text-gray-400"> · {Math.max(1, Math.round((Date.now() - new Date(exp.startDate)) / (1000 * 60 * 60 * 24 * 30)))} mo</span>
                        )}
                      </p>
                      {exp.description && <p className="text-sm text-gray-500 dark:text-gray-400 mt-1.5 leading-relaxed">{exp.description}</p>}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-gray-400 text-center py-4">
                {isOwn ? 'Add your work experience to stand out' : 'No experience listed yet'}
              </p>
            )}
          </div>

          {/* Education */}
          <div className="card p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold flex items-center gap-2"><GraduationCap className="w-4 h-4 text-primary-500" /> Education</h3>
              {isOwn && <button onClick={() => setEditOpen(true)} className="text-xs text-primary-500 font-semibold hover:underline">+ Add</button>}
            </div>
            {profile.education?.length > 0 ? (
              <div className="space-y-5">
                {profile.education.map((edu, i) => (
                  <div key={i} className="flex gap-3">
                    <div className="w-11 h-11 rounded-lg bg-gradient-to-br from-blue-100 to-indigo-200 dark:from-blue-900/40 dark:to-indigo-800/40 flex items-center justify-center flex-shrink-0 font-bold text-blue-600 dark:text-blue-300 text-sm border border-blue-100 dark:border-blue-800">
                      {edu.school?.[0]?.toUpperCase() || '🎓'}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-sm">{edu.school}</p>
                      {(edu.degree || edu.field) && <p className="text-sm text-gray-600 dark:text-gray-400">{[edu.degree, edu.field].filter(Boolean).join(' in ')}</p>}
                      <p className="text-xs text-gray-400 mt-0.5">{edu.startYear}{edu.endYear || edu.current ? ` – ${edu.current ? 'Present' : edu.endYear}` : ''}</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-gray-400 text-center py-4">
                {isOwn ? 'Add your education history' : 'No education listed yet'}
              </p>
            )}
          </div>

          {/* Skills */}
          <div className="card p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold">Skills</h3>
              {isOwn && <button onClick={() => setEditOpen(true)} className="text-xs text-primary-500 font-semibold hover:underline">+ Add</button>}
            </div>
            {profile.skills?.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {profile.skills.map((skill, i) => (
                  <span key={i} className="bg-primary-50 dark:bg-primary-900/20 text-primary-700 dark:text-primary-300 text-sm px-3 py-1.5 rounded-full border border-primary-100 dark:border-primary-800 font-medium">
                    {skill}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-sm text-gray-400 text-center py-4">
                {isOwn ? 'Add skills to showcase your expertise' : 'No skills listed yet'}
              </p>
            )}
          </div>

          {/* Professional headline/company */}
          {(profile.headline || profile.company || profile.industry) && (
            <div className="card p-5">
              <h3 className="font-bold mb-3 flex items-center gap-2"><Briefcase className="w-4 h-4 text-primary-500" /> Professional Info</h3>
              <div className="space-y-2">
                {profile.headline && <div className="flex items-center gap-2 text-sm"><span className="text-gray-400 w-20 flex-shrink-0">Role</span><span className="font-medium">{profile.headline}</span></div>}
                {profile.company && <div className="flex items-center gap-2 text-sm"><span className="text-gray-400 w-20 flex-shrink-0">Company</span><span className="font-medium">{profile.company}</span></div>}
                {profile.industry && <div className="flex items-center gap-2 text-sm"><span className="text-gray-400 w-20 flex-shrink-0">Industry</span><span className="font-medium">{profile.industry}</span></div>}
              </div>
            </div>
          )}
        </div>
      )}

      {editOpen && <EditProfileModal onClose={() => setEditOpen(false)} profile={profile} onUpdate={setProfile} />}
    </div>
  );
}
