const mongoose = require('mongoose');

/*
  Workflow:
  1. User uploads Excel → posts created with status='media_pending'
  2. User adds image/video one by one → status becomes 'scheduled'
  3. Cron fires when scheduledFor <= now → status becomes 'processing' → 'done' | 'failed'
*/

const PostSchema = new mongoose.Schema({
  user:      { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  platform:  { type: String, enum: ['printify','pinterest','youtube','tiktok'], required: true },
  design:    { type: mongoose.Schema.Types.ObjectId, ref: 'Design' },
  batchId:   { type: String, default: '' },
  batchIndex:{ type: Number, default: 0 },

  // Core metadata (from Excel or form)
  meta: {
    // Shared
    title:       { type: String, default: '' },
    description: { type: String, default: '' },
    tags:        [String],
    link:        { type: String, default: '' },
    // Pinterest
    boardId:     { type: String, default: '' },
    altText:     { type: String, default: '' },
    // YouTube
    categoryId:  { type: String, default: '26' },
    privacy:     { type: String, default: 'public' },
    // Printify
    blueprintId: { type: String, default: '6' },
    providerId:  { type: String, default: '1' },
    posX:        { type: Number, default: 0.5 },
    posY:        { type: Number, default: 0.38 },
    scale:       { type: Number, default: 1.0 },
    price:       { type: Number, default: 24.99 },
    // TikTok
    caption:     { type: String, default: '' },
  },

  // Media (added separately after Excel import)
  media: {
    url:       { type: String, default: '' },
    publicId:  { type: String, default: '' },
    type:      { type: String, enum: ['image','video','none'], default: 'none' },
    filename:  { type: String, default: '' },
  },

  scheduledFor: { type: Date, required: true },
  timezone:     { type: String, default: 'America/New_York' },

  // status flow: media_pending → scheduled → processing → done | failed
  status: {
    type: String,
    enum: ['media_pending','scheduled','processing','done','failed','cancelled'],
    default: 'media_pending',
  },

  errorMessage: { type: String, default: '' },
  resultData:   { type: mongoose.Schema.Types.Mixed },
  emailSent:    { type: Boolean, default: false },
  executedAt:   Date,

  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});

PostSchema.pre('save', function (n) { this.updatedAt = Date.now(); n(); });

// Auto-set status to 'scheduled' when media is added
PostSchema.pre('save', function (n) {
  if (this.isModified('media.url') && this.media.url && this.status === 'media_pending') {
    this.status = 'scheduled';
  }
  n();
});

module.exports = mongoose.model('Post', PostSchema);
