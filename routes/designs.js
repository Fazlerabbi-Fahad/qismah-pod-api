const express = require('express');
const Design  = require('../models/Design');
const { protect }    = require('../middleware/auth');
const { uploadDesign } = require('../middleware/upload');

const router = express.Router();

router.get('/', protect, async (req, res) => {
  try {
    const { status, niche, backendMissing, page = 1, limit = 24 } = req.query;
    const q = { user: req.user._id };
    if (status) q.status = status;
    if (niche)  q.niche  = niche;
    if (backendMissing === 'true') q['listing.backendAdded'] = false;
    const [designs, total] = await Promise.all([
      Design.find(q).sort({ createdAt: -1 }).skip((page-1)*limit).limit(+limit),
      Design.countDocuments(q),
    ]);
    res.json({ designs, total, page: +page, pages: Math.ceil(total/limit) });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

router.post('/', protect, uploadDesign.single('image'), async (req, res) => {
  try {
    const data = { user: req.user._id, ...req.body };
    if (req.body.listing) data.listing = JSON.parse(req.body.listing);
    if (req.body.tags)    data.tags    = req.body.tags.split(',').map(t=>t.trim()).filter(Boolean);
    if (req.file) { data.imageUrl = req.file.path; data.imageId = req.file.filename; }
    res.status(201).json(await Design.create(data));
  } catch (err) { res.status(500).json({ message: err.message }); }
});

router.put('/:id', protect, uploadDesign.single('image'), async (req, res) => {
  try {
    const up = { ...req.body };
    if (req.body.listing) up.listing = JSON.parse(req.body.listing);
    if (req.body.tags)    up.tags    = req.body.tags.split(',').map(t=>t.trim()).filter(Boolean);
    if (req.file) { up.imageUrl = req.file.path; up.imageId = req.file.filename; }
    const d = await Design.findOneAndUpdate({ _id: req.params.id, user: req.user._id }, up, { new: true });
    if (!d) return res.status(404).json({ message: 'Not found' });
    res.json(d);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

router.patch('/:id/backend-done', protect, async (req, res) => {
  try {
    const d = await Design.findOneAndUpdate({ _id: req.params.id, user: req.user._id }, { 'listing.backendAdded': true }, { new: true });
    res.json(d);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

router.delete('/:id', protect, async (req, res) => {
  try { await Design.findOneAndDelete({ _id: req.params.id, user: req.user._id }); res.json({ ok: true }); }
  catch (err) { res.status(500).json({ message: err.message }); }
});

module.exports = router;
