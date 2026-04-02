// ── user.js ───────────────────────────────────────────────────────────────────
const express  = require('express');
const User     = require('../models/User');
const { protect }     = require('../middleware/auth');
const { uploadAvatar, cloudinary } = require('../middleware/upload');
const bcrypt   = require('bcryptjs');

const router = express.Router();

router.put('/profile', protect, uploadAvatar.single('avatar'), async (req, res) => {
  try {
    const up = {};
    ['name','phone','bio','timezone'].forEach(k => { if (req.body[k] !== undefined) up[k] = req.body[k]; });
    if (req.file) {
      if (req.user.avatarId) await cloudinary.uploader.destroy(req.user.avatarId).catch(() => {});
      up.avatar = req.file.path; up.avatarId = req.file.filename;
    }
    if (req.body.password?.length >= 6) up.password = await bcrypt.hash(req.body.password, 12);
    const user = await User.findByIdAndUpdate(req.user._id, up, { new: true });
    res.json({ user });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

module.exports = router;
