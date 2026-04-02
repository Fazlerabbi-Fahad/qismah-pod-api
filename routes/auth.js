const express  = require('express');
const jwt      = require('jsonwebtoken');
const User     = require('../models/User');
const Settings = require('../models/Settings');
const { protect }     = require('../middleware/auth');
const { uploadAvatar } = require('../middleware/upload');

const router = express.Router();
const sign = (id) => jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRE || '7d' });

// POST /api/auth/register
router.post('/register', uploadAvatar.single('avatar'), async (req, res) => {
  try {
    const { name, email, phone, password, bio, timezone } = req.body;
    if (!name || !email || !password) return res.status(400).json({ message: 'Name, email, password required' });
    if (await User.findOne({ email })) return res.status(400).json({ message: 'Email already registered' });

    const data = { name, email, password };
    if (phone)    data.phone    = phone;
    if (bio)      data.bio      = bio;
    if (timezone) data.timezone = timezone;
    if (req.file) { data.avatar = req.file.path; data.avatarId = req.file.filename; }

    const user = await User.create(data);
    await Settings.create({ user: user._id, notifications: { email } });

    res.status(201).json({ token: sign(user._id), user });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email }).select('+password');
    if (!user || !(await user.matchPassword(password))) return res.status(401).json({ message: 'Invalid credentials' });
    res.json({ token: sign(user._id), user: { ...user.toObject(), password: undefined } });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// GET /api/auth/me
router.get('/me', protect, (req, res) => res.json({ user: req.user }));

module.exports = router;
