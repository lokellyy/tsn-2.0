import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Heart, X, Star, MessageCircle, Loader2, MapPin, Briefcase, UserPlus, Building2, GraduationCap, Globe } from 'lucide-react';
import api from '../services/api.js';
import { toast } from 'react-toastify';
import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';

const MATCH_TYPES = [
  { key: 'romantic', label: 'Dating', emoji: '❤️' },
  { key: 'friendship', label: 'Friends', emoji: '👥' },
  { key: 'professional', label: 'Network', emoji: '💼' },
];

function QuestionnaireStep({ onComplete }) {
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [step, setStep] = useState(0);
  const [interests, setInterests] = useState([]);
  const [lookingFor, setLookingFor] = useState('all');
  const INTERESTS = ['Music', 'Sports', 'Travel', 'Food', 'Gaming', 'Art', 'Reading', 'Fitness', 'Movies', 'Nature', 'Tech', 'Fashion'];

  useEffect(() => {
    api.get('/matches/questionnaire').then((res) => setQuestions(res.data.questions)).catch(() => {});
  }, []);

  const currentQ = questions[step];

  const handleAnswer = (answer) => {
    const newAnswers = { ...answers, [currentQ.id]: answer };
    setAnswers(newAnswers);
    setStep(step + 1);
  };

  const handleSubmit = async () => {
    try {
      await api.post('/matches/questionnaire', { answers, lookingFor, interests });
    } catch {
      // non-critical — proceed anyway
    }
    onComplete();
  };

  if (questions.length === 0) return <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-primary-500" /></div>;

  if (step >= questions.length) {
    return (
      <div className="max-w-md mx-auto px-4 py-12">
        <h2 className="text-xl font-bold text-center mb-6">Almost there! What are you into?</h2>
        <div className="flex flex-wrap gap-2 mb-8 justify-center">
          {INTERESTS.map((i) => (
            <button key={i} onClick={() => setInterests((prev) => prev.includes(i) ? prev.filter((x) => x !== i) : [...prev, i])}
              className={`px-4 py-2 rounded-full text-sm font-medium transition-all border ${interests.includes(i) ? 'bg-primary-500 text-white border-primary-500' : 'border-gray-300 text-gray-600'}`}>
              {i}
            </button>
          ))}
        </div>
        <div className="mb-6">
          <p className="text-sm font-semibold mb-2 text-center text-gray-500">I'm looking for...</p>
          <div className="flex gap-2">
            {[['all', 'Everything'], ['dating', 'Dating'], ['friends', 'Friends'], ['professional', 'Networking']].map(([val, label]) => (
              <button key={val} onClick={() => setLookingFor(val)}
                className={`flex-1 py-2 rounded-xl text-sm font-semibold border transition-all ${lookingFor === val ? 'bg-primary-500 text-white border-primary-500' : 'border-gray-300 text-gray-600'}`}>
                {label}
              </button>
            ))}
          </div>
        </div>
        <button onClick={handleSubmit} className="btn-primary w-full py-3">Find My Matches ✨</button>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto px-4 py-8">
      <div className="flex justify-between items-center mb-6">
        <span className="text-sm text-gray-400">{step + 1} / {questions.length}</span>
        <div className="flex-1 mx-4 h-1.5 bg-gray-200 rounded-full overflow-hidden">
          <div className="h-full bg-primary-500 rounded-full transition-all" style={{ width: `${((step + 1) / questions.length) * 100}%` }} />
        </div>
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={step} initial={{ opacity: 0, x: 50 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -50 }}>
          <h2 className="text-xl font-bold mb-6 text-center">{currentQ.question}</h2>
          <div className="space-y-3">
            {currentQ.options.map((opt) => (
              <motion.button key={opt} whileTap={{ scale: 0.97 }} onClick={() => handleAnswer(opt)}
                className={`w-full text-left p-4 rounded-2xl border-2 font-medium transition-all ${answers[currentQ.id] === opt ? 'border-primary-500 bg-primary-50 text-primary-700' : 'border-gray-200 hover:border-primary-300'}`}>
                {opt}
              </motion.button>
            ))}
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

function ScoreBadge({ score }) {
  const color = score >= 70 ? 'bg-green-500' : score >= 40 ? 'bg-yellow-400' : 'bg-gray-400';
  return (
    <div className={`${color} text-white text-xs font-black px-2.5 py-1 rounded-full flex items-center gap-1`}>
      <Star className="w-3 h-3 fill-white" /> {score}%
    </div>
  );
}

// Score bar. When a breakdown is given, tapping it shows the points per signal.
function CompatibilityBar({ score, breakdown }) {
  const [open, setOpen] = useState(false);
  const color = score >= 70 ? 'bg-green-500' : score >= 40 ? 'bg-yellow-400' : 'bg-gray-400';
  const label = score >= 70 ? 'Great match' : score >= 40 ? 'Good match' : 'Some overlap';
  const canOpen = breakdown?.length > 0;
  return (
    <div className="mt-3 mb-1">
      <button
        type="button"
        onClick={() => canOpen && setOpen(!open)}
        className={`w-full text-left ${canOpen ? 'cursor-pointer' : 'cursor-default'}`}
        aria-expanded={canOpen ? open : undefined}
        aria-label={canOpen ? `${score}% compatible, show why` : undefined}
      >
        <div className="flex justify-between items-center mb-1">
          <span className="text-xs text-gray-500 font-medium">{label}{canOpen ? (open ? ' · hide' : ' · why?') : ''}</span>
          <span className="text-xs font-black text-gray-700 dark:text-gray-200">{score}% compatible</span>
        </div>
        <div className="h-1.5 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
          <div className={`h-full ${color} rounded-full transition-all duration-700`} style={{ width: `${score}%` }} />
        </div>
      </button>
      {open && (
        <ul className="mt-2 space-y-1" data-testid="score-breakdown">
          {breakdown.map((b) => (
            <li key={b.key} className="flex items-center justify-between text-xs">
              <span className="text-gray-500 truncate">
                <span className="font-semibold text-gray-700 dark:text-gray-200">{b.label}</span> · {b.detail}
              </span>
              <span className="font-semibold text-gray-700 dark:text-gray-200 flex-shrink-0 ml-2">{Math.round(b.points)}/{Math.round(b.max)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function CandidateCard({ candidate, onSwipe, swiped }) {
  const age = candidate.dateOfBirth
    ? Math.floor((Date.now() - new Date(candidate.dateOfBirth)) / (365.25 * 24 * 3600 * 1000))
    : null;

  if (swiped) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.9 }}
      className="card overflow-hidden hover:shadow-lg transition-shadow"
    >
      {/* Photo */}
      <div className="relative h-52 bg-gradient-to-br from-primary-300 to-purple-400">
        {candidate.avatar ? (
          <img src={candidate.avatar} className="w-full h-full object-cover" alt="" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-6xl font-black text-white">
            {candidate.displayName[0]}
          </div>
        )}
        {candidate.compatibilityScore > 0 && (
          <div className="absolute top-3 right-3">
            <ScoreBadge score={candidate.compatibilityScore} />
          </div>
        )}
        {candidate.location?.city && (
          <div className="absolute bottom-3 left-3 flex items-center gap-1 bg-black/50 backdrop-blur-sm text-white text-xs px-2.5 py-1 rounded-full">
            <MapPin className="w-3 h-3" /> {candidate.location.city}
          </div>
        )}
      </div>

      {/* Info */}
      <div className="p-4">
        <div className="flex items-start justify-between gap-2 mb-1">
          <h3 className="font-bold text-base leading-tight">
            {candidate.displayName}{age ? `, ${age}` : ''}
          </h3>
        </div>
        {candidate.headline && (
          <p className="text-xs text-primary-600 dark:text-primary-400 font-medium mb-2">{candidate.headline}</p>
        )}
        {candidate.bio && (
          <p className="text-xs text-gray-500 dark:text-gray-400 line-clamp-2 leading-relaxed mb-3">{candidate.bio}</p>
        )}

        {candidate.compatibilityScore > 0 && <CompatibilityBar score={candidate.compatibilityScore} breakdown={candidate.breakdown} />}

        {candidate.sharedEvents?.length > 0 && (
          <p className="text-xs font-medium text-green-600 dark:text-green-400 mt-2 truncate" data-testid="shared-events">
            🎉 You're both going to {candidate.sharedEvents[0].title}
            {candidate.sharedEvents.length > 1 ? ` and ${candidate.sharedEvents.length - 1} more` : ''}
          </p>
        )}

        {/* Why you matched (the shared event already has its own line above) */}
        {(() => {
          const chips = (candidate.reasons || []).filter((r) => !r.startsWith('Both going to'));
          return chips.length > 0 ? (
            <div className="flex flex-wrap gap-1.5 mb-3 mt-2" data-testid="match-reasons">
              {chips.map((r) => (
                <span key={r} className="bg-primary-50 dark:bg-primary-900/20 text-primary-600 dark:text-primary-400 text-xs px-2 py-0.5 rounded-full font-medium">
                  {r}
                </span>
              ))}
            </div>
          ) : (
            <div className="mb-3" />
          );
        })()}

        <div className="flex gap-2">
          <motion.button
            whileTap={{ scale: 0.95 }}
            onClick={() => onSwipe('pass', candidate)}
            className="flex-1 py-2 rounded-xl text-sm font-semibold border border-gray-200 dark:border-gray-600 text-gray-500 hover:bg-red-50 hover:border-red-200 hover:text-red-500 transition-all flex items-center justify-center gap-1.5"
          >
            <X className="w-4 h-4" /> Pass
          </motion.button>
          <motion.button
            whileTap={{ scale: 0.95 }}
            onClick={() => onSwipe('like', candidate)}
            className="flex-1 py-2 rounded-xl text-sm font-semibold bg-gradient-to-r from-primary-500 to-pink-500 text-white flex items-center justify-center gap-1.5"
          >
            <Heart className="w-4 h-4" fill="white" /> Like
          </motion.button>
        </div>
      </div>
    </motion.div>
  );
}

function ProfessionalNetwork() {
  const { user } = useSelector((s) => s.auth);
  const [connections, setConnections] = useState([]);
  const [suggestions, setSuggestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState(null);

  useEffect(() => {
    const load = async () => {
      try {
        const [connRes, sugRes] = await Promise.allSettled([
          api.get('/matches?type=professional'),
          api.get(`/users/${user?._id}/suggestions`),
        ]);
        if (connRes.status === 'fulfilled') {
          setConnections(connRes.value.data.matches?.map((m) => ({
            ...m.users?.find((u2) => u2._id !== user?._id),
            compatibilityScore: m.compatibilityScore,
            matchId: m._id,
          })).filter(Boolean) || []);
        }
        if (sugRes.status === 'fulfilled') setSuggestions(sugRes.value.data.suggestions?.slice(0, 10) || []);
      } catch {} finally {
        setLoading(false);
      }
    };
    load();
  }, [user]);

  const handleConnect = async (targetId) => {
    setProcessingId(targetId);
    try {
      await api.post('/matches/swipe', { targetId, action: 'like', type: 'professional' });
      setSuggestions((prev) => prev.filter((u) => u._id !== targetId));
      toast.success('Connection request sent!');
    } catch {} finally {
      setProcessingId(null);
    }
  };

  if (loading) return <div className="flex justify-center py-16"><Loader2 className="w-8 h-8 animate-spin text-primary-500" /></div>;

  return (
    <div className="space-y-5 mt-2">
      {/* Stats */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: 'Connections', value: connections.length, icon: '🤝' },
          { label: 'Profile Views', value: '—', icon: '👁️' },
          { label: 'Industry', value: user?.industry ? user.industry.slice(0, 8) : '—', icon: '🏢' },
        ].map(({ label, value, icon }) => (
          <div key={label} className="card p-3 text-center">
            <div className="text-xl mb-1">{icon}</div>
            <div className="font-black text-lg text-primary-500">{value}</div>
            <div className="text-xs text-gray-500">{label}</div>
          </div>
        ))}
      </div>

      {/* Your professional info */}
      <div className="card p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-bold text-sm text-gray-600 uppercase tracking-wide">Your Profile</h3>
          <Link to={`/${user?.username}`} className="text-xs text-primary-500 font-semibold">Edit</Link>
        </div>
        <div className="space-y-2">
          {user?.headline && (
            <div className="flex items-center gap-2 text-sm">
              <Briefcase className="w-4 h-4 text-gray-400 flex-shrink-0" />
              <span>{user.headline}</span>
            </div>
          )}
          {user?.company && (
            <div className="flex items-center gap-2 text-sm">
              <Building2 className="w-4 h-4 text-gray-400 flex-shrink-0" />
              <span>{user.company}</span>
            </div>
          )}
          {user?.industry && (
            <div className="flex items-center gap-2 text-sm">
              <Globe className="w-4 h-4 text-gray-400 flex-shrink-0" />
              <span>{user.industry}</span>
            </div>
          )}
          {(!user?.headline && !user?.company) && (
            <p className="text-sm text-gray-400">Add your professional details to get better connection suggestions</p>
          )}
        </div>
        {user?.skills?.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {user.skills.slice(0, 6).map((skill) => (
              <span key={skill} className="px-2 py-1 bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 text-xs rounded-full font-medium">
                {skill}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Connections */}
      {connections.length > 0 && (
        <div>
          <h3 className="font-bold text-sm mb-3">Your Connections ({connections.length})</h3>
          <div className="space-y-2">
            {connections.map((conn) => (
              <div key={conn._id || conn.matchId} className="card p-3 flex items-center gap-3">
                <div className="w-10 h-10 rounded-full overflow-hidden bg-gray-200 flex-shrink-0">
                  {conn.avatar && <img src={conn.avatar} className="w-full h-full object-cover" alt="" />}
                </div>
                <div className="flex-1 min-w-0">
                  <Link to={`/${conn.username}`} className="font-semibold text-sm hover:text-primary-500 truncate block">
                    {conn.displayName}
                  </Link>
                  {conn.headline && <p className="text-xs text-gray-500 truncate">{conn.headline}</p>}
                </div>
                <Link to="/messages" state={{ startChat: conn._id }} className="btn-secondary text-xs px-3 py-1.5">
                  Message
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Suggestions */}
      {suggestions.length > 0 && (
        <div>
          <h3 className="font-bold text-sm mb-3">People You May Know</h3>
          <div className="space-y-2">
            {suggestions.map((u) => (
              <div key={u._id} className="card p-3 flex items-center gap-3">
                <Link to={`/${u.username}`}>
                  <div className="w-10 h-10 rounded-full overflow-hidden bg-gray-200 flex-shrink-0">
                    {u.avatar ? (
                      <img src={u.avatar} className="w-full h-full object-cover" alt="" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center font-bold text-gray-500">{u.displayName?.[0]}</div>
                    )}
                  </div>
                </Link>
                <div className="flex-1 min-w-0">
                  <Link to={`/${u.username}`} className="font-semibold text-sm hover:text-primary-500 truncate block">{u.displayName}</Link>
                  {u.headline && <p className="text-xs text-gray-500 truncate">{u.headline}</p>}
                </div>
                <button
                  onClick={() => handleConnect(u._id)}
                  disabled={processingId === u._id}
                  className="flex items-center gap-1 btn-primary text-xs px-3 py-1.5"
                >
                  {processingId === u._id ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <><UserPlus className="w-3 h-3" /> Connect</>
                  )}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {connections.length === 0 && suggestions.length === 0 && (
        <div className="card p-10 text-center text-gray-400">
          <Briefcase className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p className="font-semibold">Build your network</p>
          <p className="text-sm">Complete your professional profile to find connections</p>
          <Link to={`/${user?.username}`} className="btn-primary mt-4 inline-block">
            Update Profile
          </Link>
        </div>
      )}
    </div>
  );
}

export default function Match() {
  const { user } = useSelector((s) => s.auth);
  const [questionnaireDone, setQuestionnaireDone] = useState(user?.matchingProfile?.questionnaireDone || false);
  const [matchType, setMatchType] = useState('romantic');
  const [candidates, setCandidates] = useState([]);
  const [swiped, setSwiped] = useState({});
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState('discover');
  const [lastMatch, setLastMatch] = useState(null);

  useEffect(() => {
    if (questionnaireDone) { loadCandidates(); loadMatches(); }
  }, [questionnaireDone, matchType]);

  const loadCandidates = async () => {
    setLoading(true);
    try {
      const res = await api.get(`/matches/candidates?type=${matchType}`);
      setCandidates(res.data.candidates);
      setSwiped({});
    } catch {} finally { setLoading(false); }
  };

  const loadMatches = async () => {
    try {
      const res = await api.get(`/matches?type=${matchType}`);
      setMatches(res.data.matches);
    } catch {}
  };

  const handleSwipe = async (action, candidate) => {
    setSwiped((prev) => ({ ...prev, [candidate._id]: true }));
    try {
      const res = await api.post('/matches/swipe', { targetId: candidate._id, action, type: matchType });
      if (res.data.isMatch) {
        setLastMatch(candidate);
        setTimeout(() => { setLastMatch(null); loadMatches(); }, 3500);
      }
    } catch {}
  };

  const visible = candidates.filter((c) => !swiped[c._id]);

  if (!questionnaireDone) return <QuestionnaireStep onComplete={() => setQuestionnaireDone(true)} />;

  return (
    <div className="max-w-2xl mx-auto">
      {/* Type selector */}
      <div className="flex gap-2 mb-4">
        {MATCH_TYPES.map(({ key, label, emoji }) => (
          <button key={key} onClick={() => setMatchType(key)}
            className={`flex-1 py-2 rounded-xl text-sm font-semibold transition-all ${matchType === key ? 'bg-primary-500 text-white' : 'bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-600'}`}>
            {emoji} {label}
          </button>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex bg-white dark:bg-gray-800 rounded-2xl p-1 mb-4 border border-gray-200 dark:border-gray-700">
        {[['discover', 'Discover'], ['matches', `Matches (${matches.length})`], ['network', 'Network']].map(([key, label]) => (
          <button key={key} onClick={() => setTab(key)}
            className={`flex-1 py-2 rounded-xl text-sm font-semibold transition-all ${tab === key ? 'bg-primary-500 text-white shadow' : 'text-gray-500'}`}>
            {label}
          </button>
        ))}
      </div>

      {tab === 'discover' && (
        <>
          <div className="flex items-center justify-between mb-3">
            <p className="text-sm text-gray-500">{visible.length} people to explore</p>
            <button
              onClick={async () => {
                await api.delete('/matches/questionnaire').catch(() => {});
                setQuestionnaireDone(false);
              }}
              className="text-xs text-gray-400 hover:text-primary-500 transition-colors"
            >
              Retake quiz ↩
            </button>
          </div>

          {loading ? (
            <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-primary-500" /></div>
          ) : visible.length === 0 ? (
            <div className="card p-12 text-center">
              <p className="text-3xl mb-3">🎉</p>
              <p className="font-bold text-gray-700 dark:text-gray-200">You've seen everyone!</p>
              <p className="text-sm text-gray-400 mt-1 mb-4">Check back later for new people</p>
              <button onClick={loadCandidates} className="btn-primary">Refresh</button>
            </div>
          ) : (
            <AnimatePresence>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {candidates.map((c) => (
                  <CandidateCard key={c._id} candidate={c} onSwipe={handleSwipe} swiped={!!swiped[c._id]} />
                ))}
              </div>
            </AnimatePresence>
          )}
        </>
      )}

      {tab === 'matches' && (
        <div className="space-y-3 mt-4">
          {matches.length === 0 ? (
            <div className="text-center py-12 text-gray-500">
              <Heart className="w-12 h-12 mx-auto mb-3 opacity-20" />
              <p className="font-semibold">No matches yet</p>
              <p className="text-sm">Keep swiping to find your match!</p>
            </div>
          ) : matches.map((match) => {
            const other = match.users?.find((u) => u._id !== user?._id);
            if (!other) return null;
            return (
              <div key={match._id} className="card p-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full overflow-hidden bg-gray-200 flex-shrink-0">
                    {other.avatar && <img src={other.avatar} className="w-full h-full object-cover" alt="" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold truncate">{other.displayName}</p>
                    <p className="text-sm text-gray-500 truncate">@{other.username}</p>
                  </div>
                  <Link to={`/messages`} state={{ startChat: other._id }} className="btn-primary text-sm px-3 py-1.5 flex-shrink-0">
                    <MessageCircle className="w-4 h-4" />
                  </Link>
                </div>
                {match.compatibilityScore > 0 && <CompatibilityBar score={match.compatibilityScore} />}
              </div>
            );
          })}
        </div>
      )}

      {/* Professional Network Tab */}
      {tab === 'network' && <ProfessionalNetwork />}

      {/* Match popup */}
      <AnimatePresence>
        {lastMatch && (
          <motion.div initial={{ opacity: 0, scale: 0.5 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.5 }}
            className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 px-8">
            <div className="text-center text-white">
              <div className="text-6xl mb-4">🎉</div>
              <h2 className="text-4xl font-black mb-2">It's a Match!</h2>
              <p className="text-lg opacity-80">You and {lastMatch.displayName} liked each other</p>
              <div className="flex justify-center gap-4 mt-8 text-5xl">
                <div className="w-20 h-20 rounded-full overflow-hidden border-4 border-primary-400">
                  {lastMatch.avatar && <img src={lastMatch.avatar} className="w-full h-full object-cover" alt="" />}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
