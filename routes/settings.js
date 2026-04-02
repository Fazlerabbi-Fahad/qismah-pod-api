const express  = require('express');
const axios    = require('axios');
const Settings = require('../models/Settings');
const { protect } = require('../middleware/auth');

const router = express.Router();

const maskToken = (v) => v ? `${v.slice(0,6)}•••••${v.slice(-4)}` : '';

router.get('/', protect, async (req, res) => {
  try {
    let s = await Settings.findOne({ user: req.user._id });
    if (!s) s = await Settings.create({ user: req.user._id });
    const obj = s.toObject();
    // Mask tokens
    if (obj.printify?.apiToken)    obj.printify.apiToken    = maskToken(obj.printify.apiToken);
    if (obj.pinterest?.accessToken) obj.pinterest.accessToken = maskToken(obj.pinterest.accessToken);
    if (obj.youtube?.accessToken)   obj.youtube.accessToken   = maskToken(obj.youtube.accessToken);
    if (obj.tiktok?.accessToken)    obj.tiktok.accessToken    = maskToken(obj.tiktok.accessToken);
    res.json(obj);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

router.put('/', protect, async (req, res) => {
  try {
    const s = await Settings.findOneAndUpdate({ user: req.user._id }, { $set: req.body }, { new: true, upsert: true });
    res.json({ message: 'Saved', settings: s });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// Test Pinterest
router.post('/test/pinterest', protect, async (req, res) => {
  try {
    const s = await Settings.findOne({ user: req.user._id });
    const r = await axios.get('https://api.pinterest.com/v5/user_account', {
      headers: { Authorization: `Bearer ${s?.pinterest?.accessToken}` }
    });
    await Settings.findOneAndUpdate({ user: req.user._id }, { 'pinterest.connected': true });
    res.json({ ok: true, username: r.data.username });
  } catch { await Settings.findOneAndUpdate({ user: req.user._id }, { 'pinterest.connected': false }); res.json({ ok: false }); }
});

// Test Printify
router.post('/test/printify', protect, async (req, res) => {
  try {
    const s = await Settings.findOne({ user: req.user._id });
    const r = await axios.get('https://api.printify.com/v1/shops.json', {
      headers: { Authorization: `Bearer ${s?.printify?.apiToken}` }
    });
    await Settings.findOneAndUpdate({ user: req.user._id }, { 'printify.connected': true });
    res.json({ ok: true, shops: r.data });
  } catch { await Settings.findOneAndUpdate({ user: req.user._id }, { 'printify.connected': false }); res.json({ ok: false }); }
});

module.exports = router;
