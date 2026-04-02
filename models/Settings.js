const mongoose = require('mongoose');

const SettingsSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },

  // Which platforms are enabled
  platforms: {
    printify:  { type: Boolean, default: false },
    pinterest: { type: Boolean, default: false },
    youtube:   { type: Boolean, default: false },
    tiktok:    { type: Boolean, default: false },
    amazon:    { type: Boolean, default: false },
  },

  printify: {
    apiToken:  { type: String, default: '' },
    shopId:    { type: String, default: '' },
    connected: { type: Boolean, default: false },
  },
  pinterest: {
    accessToken:  { type: String, default: '' },
    refreshToken: { type: String, default: '' },
    clientId:     { type: String, default: '' },
    clientSecret: { type: String, default: '' },
    defaultBoardId: { type: String, default: '' },
    connected:    { type: Boolean, default: false },
  },
  youtube: {
    accessToken:  { type: String, default: '' },
    refreshToken: { type: String, default: '' },
    clientId:     { type: String, default: '' },
    clientSecret: { type: String, default: '' },
    channelId:    { type: String, default: '' },
    connected:    { type: Boolean, default: false },
  },
  tiktok: {
    accessToken:  { type: String, default: '' },
    clientKey:    { type: String, default: '' },
    clientSecret: { type: String, default: '' },
    openId:       { type: String, default: '' },
    connected:    { type: Boolean, default: false },
    businessApproved: { type: Boolean, default: false },
  },
  amazon: {
    sellerId:      { type: String, default: '' },
    marketplaceId: { type: String, default: 'ATVPDKIKX0DER' },
    connected:     { type: Boolean, default: false },
  },

  notifications: {
    email:        { type: String, default: '' },
    onSuccess:    { type: Boolean, default: true },
    onFail:       { type: Boolean, default: true },
    onSale:       { type: Boolean, default: true },
    dailySummary: { type: Boolean, default: false },
  },

  defaultTimezone: { type: String, default: 'America/New_York' },
  updatedAt: { type: Date, default: Date.now },
});

SettingsSchema.pre('save', function (next) { this.updatedAt = Date.now(); next(); });

module.exports = mongoose.model('Settings', SettingsSchema);
