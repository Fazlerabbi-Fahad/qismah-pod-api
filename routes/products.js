const express = require('express');
const Product = require('../models/Product');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.get('/', protect, async (req, res) => {
  try {
    const { status, page = 1, limit = 20 } = req.query;
    const q = { user: req.user._id };
    if (status) q.status = status;
    const [products, total] = await Promise.all([
      Product.find(q).sort({ listedAt: -1 }).skip((page-1)*limit).limit(+limit).populate('design','title imageUrl'),
      Product.countDocuments(q),
    ]);
    res.json({ products, total });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

router.post('/', protect, async (req, res) => {
  try {
    const p = await Product.create({ user: req.user._id, ...req.body });
    res.status(201).json(p);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

router.put('/:id', protect, async (req, res) => {
  try {
    const p = await Product.findOneAndUpdate({ _id: req.params.id, user: req.user._id }, req.body, { new: true });
    if (!p) return res.status(404).json({ message: 'Not found' });
    res.json(p);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

router.patch('/:id/stats', protect, async (req, res) => {
  try {
    const updates = {};
    if (req.body.stats) updates.stats = req.body.stats;
    if (req.body.social) updates.social = req.body.social;
    if (req.body.monthEntry) {
      const p = await Product.findById(req.params.id);
      const existing = p.monthlySales.findIndex(m => m.month === req.body.monthEntry.month);
      if (existing >= 0) p.monthlySales[existing] = req.body.monthEntry;
      else p.monthlySales.push(req.body.monthEntry);
      await p.save();
      return res.json(p);
    }
    const p = await Product.findOneAndUpdate({ _id: req.params.id, user: req.user._id }, { $set: updates }, { new: true });
    res.json(p);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

router.delete('/:id', protect, async (req, res) => {
  try {
    await Product.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    res.json({ ok: true });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

module.exports = router;
