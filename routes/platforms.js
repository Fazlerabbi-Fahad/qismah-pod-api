const express  = require('express');
const axios    = require('axios');
const Settings = require('../models/Settings');
const { protect } = require('../middleware/auth');

const router = express.Router();

// GET /api/platforms/stats  — fetch live follower/subscriber counts
router.get('/stats', protect, async (req, res) => {
  try {
    const settings = await Settings.findOne({ user: req.user._id });
    const stats    = { pinterest: null, youtube: null, tiktok: null };

    // Pinterest followers
    if (settings?.pinterest?.accessToken && settings?.pinterest?.connected) {
      try {
        const r = await axios.get('https://api.pinterest.com/v5/user_account', {
          headers: { Authorization: `Bearer ${settings.pinterest.accessToken}` },
        });
        stats.pinterest = {
          username:  r.data.username,
          followers: r.data.follower_count || 0,
          pins:      r.data.pin_count      || 0,
        };
      } catch { stats.pinterest = { error: 'Failed to fetch' }; }
    }

    // YouTube subscribers (requires OAuth token)
    if (settings?.youtube?.accessToken && settings?.youtube?.connected) {
      try {
        const r = await axios.get('https://www.googleapis.com/youtube/v3/channels', {
          params: { part: 'statistics', mine: true },
          headers: { Authorization: `Bearer ${settings.youtube.accessToken}` },
        });
        const ch = r.data.items?.[0]?.statistics;
        stats.youtube = {
          subscribers: parseInt(ch?.subscriberCount || 0),
          views:       parseInt(ch?.viewCount       || 0),
          videos:      parseInt(ch?.videoCount      || 0),
        };
      } catch { stats.youtube = { error: 'Failed to fetch' }; }
    }

    // TikTok (requires business API)
    if (settings?.tiktok?.accessToken && settings?.tiktok?.connected && settings?.tiktok?.businessApproved) {
      try {
        const r = await axios.get('https://open.tiktokapis.com/v2/user/info/', {
          params:  { fields: 'follower_count,following_count,video_count,likes_count' },
          headers: { Authorization: `Bearer ${settings.tiktok.accessToken}` },
        });
        stats.tiktok = {
          followers: r.data?.data?.user?.follower_count  || 0,
          likes:     r.data?.data?.user?.likes_count     || 0,
          videos:    r.data?.data?.user?.video_count     || 0,
        };
      } catch { stats.tiktok = { error: 'Failed to fetch' }; }
    }

    res.json(stats);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// GET /api/platforms/boards  — list Pinterest boards
router.get('/boards', protect, async (req, res) => {
  try {
    const settings = await Settings.findOne({ user: req.user._id });
    const token    = settings?.pinterest?.accessToken;
    if (!token) return res.status(400).json({ message: 'Pinterest not connected' });
    const r = await axios.get('https://api.pinterest.com/v5/boards', {
      params: { page_size: 25 },
      headers: { Authorization: `Bearer ${token}` },
    });
    res.json(r.data.items || []);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

module.exports = router;
