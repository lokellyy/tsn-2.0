import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const workExperienceSchema = new mongoose.Schema({
  company: String,
  title: String,
  location: String,
  startDate: Date,
  endDate: Date,
  current: { type: Boolean, default: false },
  description: String,
});

const educationSchema = new mongoose.Schema({
  school: String,
  degree: String,
  field: String,
  startYear: Number,
  endYear: Number,
  current: { type: Boolean, default: false },
});

const matchingProfileSchema = new mongoose.Schema({
  lookingFor: { type: String, enum: ['friends', 'dating', 'professional', 'all'], default: 'all' },
  ageRange: { min: { type: Number, default: 18 }, max: { type: Number, default: 99 } },
  interests: [String],
  values: [String],
  personality: [String],
  questionnaireAnswers: { type: Map, of: String },
  questionnaireDone: { type: Boolean, default: false },
});

const userSchema = new mongoose.Schema(
  {
    username: { type: String, required: true, unique: true, trim: true, lowercase: true, minlength: 3, maxlength: 30 },
    email: { type: String, required: true, unique: true, trim: true, lowercase: true },
    password: { type: String, required: true, minlength: 6 },
    displayName: { type: String, required: true, trim: true, maxlength: 60 },
    avatar: { type: String, default: '' },
    coverPhoto: { type: String, default: '' },
    bio: { type: String, maxlength: 500, default: '' },
    website: { type: String, default: '' },
    phone: { type: String, default: '' },
    dateOfBirth: Date,
    gender: { type: String, enum: ['male', 'female', 'non-binary', 'other', 'prefer_not'] },

    // Professional
    headline: { type: String, maxlength: 120, default: '' },
    currentPosition: String,
    company: String,
    industry: String,
    skills: [String],
    workExperience: [workExperienceSchema],
    education: [educationSchema],

    // Location
    location: {
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: { type: [Number], default: [0, 0] }, // [lng, lat]
      city: String,
      country: String,
      shareLocation: { type: Boolean, default: false },
      lastSeen: Date,
    },

    // Social
    followers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    following: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    friends: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    friendRequests: {
      sent: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
      received: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    },
    blocked: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],

    // Matching
    matchingProfile: { type: matchingProfileSchema, default: () => ({}) },

    // Settings
    notificationPreferences: {
      likes: { type: Boolean, default: true },
      comments: { type: Boolean, default: true },
      follows: { type: Boolean, default: true },
      messages: { type: Boolean, default: true },
      friendRequests: { type: Boolean, default: true },
      matches: { type: Boolean, default: true },
      events: { type: Boolean, default: true },
      push: { type: Boolean, default: true },
      email: { type: Boolean, default: true },
    },
    privacy: {
      profileVisibility: { type: String, enum: ['public', 'friends', 'private'], default: 'public' },
      locationSharing: { type: Boolean, default: false },
      onlineStatus: { type: Boolean, default: true },
    },

    isVerified: { type: Boolean, default: false },
    isOnline: { type: Boolean, default: false },
    lastActive: { type: Date, default: Date.now },
    refreshTokens: [String],
  },
  { timestamps: true }
);

// Indexes
userSchema.index({ location: '2dsphere' });
userSchema.index({ username: 1 });
userSchema.index({ email: 1 });

// Hash password before saving
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

userSchema.methods.toPublicProfile = function () {
  const obj = this.toObject();
  delete obj.password;
  delete obj.refreshTokens;
  delete obj.email;
  delete obj.phone;
  return obj;
};

export default mongoose.model('User', userSchema);
