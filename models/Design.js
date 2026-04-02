const mongoose = require('mongoose');

const DesignSchema = new mongoose.Schema({
  user:     { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  title:    { type: String, required: true, trim: true },
  niche:    { type: String, enum: ['dog-breed','disc-golf','golf','pickleball','coffee','marriage','other'], default: 'other' },
  imageUrl: { type: String, default: '' },
  imageId:  { type: String, default: '' },
  tags:     [String],
  notes:    { type: String, default: '' },

  listing: {
    title:              { type: String, default: '' },
    bullets:            [String],
    description:        { type: String, default: '' },
    backendSearchTerms: { type: String, default: '' },
    backendAdded:       { type: Boolean, default: false },
    asin:               { type: String, default: '' },
  },

  pushed: {
    printify:  { type: Boolean, default: false },
    amazon:    { type: Boolean, default: false },
    pinterest: { type: Boolean, default: false },
    youtube:   { type: Boolean, default: false },
    tiktok:    { type: Boolean, default: false },
  },

  printifyProductId: { type: String, default: '' },
  status: { type: String, enum: ['draft','pushed','live','archived'], default: 'draft' },

  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});
DesignSchema.pre('save', function (n) { this.updatedAt = Date.now(); n(); });
module.exports = mongoose.model('Design', DesignSchema);
