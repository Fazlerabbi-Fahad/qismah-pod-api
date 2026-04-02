const express = require('express');
const Post    = require('../models/Post');
const { protect }    = require('../middleware/auth');
const { uploadMedia, uploadVideo } = require('../middleware/upload');
const multer  = require('multer');

const router = express.Router();

// GET /api/posts
router.get('/', protect, async (req, res) => {
  try {
    const { status, platform, page = 1, limit = 30, batchId } = req.query;
    const q = { user: req.user._id };
    if (status)   q.status   = status;
    if (platform) q.platform = platform;
    if (batchId)  q.batchId  = batchId;
    const [posts, total] = await Promise.all([
      Post.find(q).sort({ scheduledFor: 1 }).skip((page-1)*limit).limit(+limit).populate('design','title imageUrl'),
      Post.countDocuments(q),
    ]);
    res.json({ posts, total, page: +page, pages: Math.ceil(total/limit) });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// GET /api/posts/counts  — quick summary for sidebar badges
router.get('/counts', protect, async (req, res) => {
  try {
    const uid = req.user._id;
    const [mediaPending, scheduled, failed] = await Promise.all([
      Post.countDocuments({ user: uid, status: 'media_pending' }),
      Post.countDocuments({ user: uid, status: 'scheduled' }),
      Post.countDocuments({ user: uid, status: 'failed' }),
    ]);
    res.json({ mediaPending, scheduled, failed });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// POST /api/posts  — create single post
router.post('/', protect, async (req, res) => {
  try {
    const post = await Post.create({ user: req.user._id, ...req.body });
    res.status(201).json(post);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// PUT /api/posts/:id  — edit metadata
router.put('/:id', protect, async (req, res) => {
  try {
    const post = await Post.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      req.body,
      { new: true }
    );
    if (!post) return res.status(404).json({ message: 'Not found' });
    res.json(post);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// PATCH /api/posts/:id/media  — attach image or video (the key workflow step)
const mediaUpload = multer({
  storage: require('../middleware/upload').uploadMedia.storage,
}).single('file');

router.patch('/:id/media', protect, (req, res, next) => {
  // Use video uploader if content-type hints video, else image
  const isVideo = (req.headers['x-media-type'] || '') === 'video';
  const uploader = isVideo
    ? uploadVideo.single('file')
    : uploadMedia.single('file');

  uploader(req, res, async (err) => {
    if (err) return res.status(400).json({ message: err.message });
    try {
      if (!req.file) return res.status(400).json({ message: 'No file uploaded' });
      const mediaType = req.file.mimetype?.startsWith('video') ? 'video' : 'image';
      const post = await Post.findOneAndUpdate(
        { _id: req.params.id, user: req.user._id },
        {
          'media.url':      req.file.path,
          'media.publicId': req.file.filename,
          'media.type':     mediaType,
          'media.filename': req.file.originalname,
          status: 'scheduled',   // auto-promote
        },
        { new: true }
      );
      if (!post) return res.status(404).json({ message: 'Post not found' });
      res.json(post);
    } catch (e) { res.status(500).json({ message: e.message }); }
  });
});

// DELETE /api/posts/:id
router.delete('/:id', protect, async (req, res) => {
  try {
    await Post.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    res.json({ ok: true });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// DELETE /api/posts/batch/:batchId  — cancel whole batch
router.delete('/batch/:batchId', protect, async (req, res) => {
  try {
    const result = await Post.deleteMany({
      user: req.user._id,
      batchId: req.params.batchId,
      status: { $in: ['media_pending', 'scheduled'] },
    });
    res.json({ deleted: result.deletedCount });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

module.exports = router;
