import mongoose from 'mongoose';

const matchSchema = new mongoose.Schema(
  {
    users: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }],

    // Type of match
    type: { type: String, enum: ['romantic', 'friendship', 'professional'], required: true },

    // Swipe status from each user's perspective
    status: {
      type: String,
      enum: ['pending', 'matched', 'rejected', 'unmatched'],
      default: 'pending',
    },

    // Who liked who (for swipe feature)
    likedBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    passedBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],

    // Compatibility score (0-100) based on questionnaire
    compatibilityScore: { type: Number, min: 0, max: 100 },
    sharedInterests: [String],
    sharedValues: [String],
    reasons: [String], // plain-language "why you matched" at match time

    matchedAt: Date,

    // Conversation created when matched
    conversation: { type: mongoose.Schema.Types.ObjectId, ref: 'Conversation' },
  },
  { timestamps: true }
);

matchSchema.index({ users: 1 });
matchSchema.index({ status: 1 });

export default mongoose.model('Match', matchSchema);
