const mongoose = require('mongoose');

const ProductSchema = new mongoose.Schema({
  user:     { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  design:   { type: mongoose.Schema.Types.ObjectId, ref: 'Design' },
  title:    { type: String, required: true },
  asin:     { type: String, default: '' },
  niche:    { type: String, default: '' },
  imageUrl: { type: String, default: '' },

  pricing: {
    listPrice:  { type: Number, default: 0 },
    baseCost:   { type: Number, default: 0 },
    amazonFee:  { type: Number, default: 0 },
    profit:     { type: Number, default: 0 },
  },

  stats: {
    sales:    { type: Number, default: 0 },
    revenue:  { type: Number, default: 0 },
    profit:   { type: Number, default: 0 },
    views:    { type: Number, default: 0 },
    clicks:   { type: Number, default: 0 },
  },

  monthlySales: [{
    month:   String,
    sales:   Number,
    revenue: Number,
    profit:  Number,
    views:   Number,
  }],

  visitorsByCountry: [{
    country: String,
    code:    String,
    visits:  Number,
    clicks:  Number,
  }],

  social: {
    pinterestClicks: { type: Number, default: 0 },
    youtubeViews:    { type: Number, default: 0 },
    tiktokViews:     { type: Number, default: 0 },
    pinterestFollowers: { type: Number, default: 0 },
    youtubeSubscribers: { type: Number, default: 0 },
    tiktokFollowers:    { type: Number, default: 0 },
  },

  backendAdded: { type: Boolean, default: false },
  status:  { type: String, enum: ['active','paused','archived'], default: 'active' },
  listedAt:  { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});

ProductSchema.pre('save', function (n) {
  if (this.pricing.listPrice) {
    this.pricing.profit = +(this.pricing.listPrice - this.pricing.baseCost - this.pricing.amazonFee).toFixed(2);
  }
  this.updatedAt = Date.now();
  n();
});

module.exports = mongoose.model('Product', ProductSchema);
