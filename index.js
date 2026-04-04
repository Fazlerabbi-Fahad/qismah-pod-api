require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');
const rateLimit = require('express-rate-limit');
const cron = require('node-cron');

const app = express();

app.get('/', (_, res) => {
    res.status(200).json({ ok: true, service: 'qismah-pod-server' });
});

// ── Middleware ─────────────────────────────────────────────────
app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:3000', credentials: true }));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));
app.use('/api/', rateLimit({ windowMs: 15 * 60 * 1000, max: 300 }));

// ── API Routes ─────────────────────────────────────────────────
app.use('/api/auth', require('./routes/auth'));
app.use('/api/user', require('./routes/user'));
app.use('/api/settings', require('./routes/settings'));
app.use('/api/designs', require('./routes/designs'));
app.use('/api/posts', require('./routes/posts'));
app.use('/api/products', require('./routes/products'));
app.use('/api/dashboard', require('./routes/dashboard'));
app.use('/api/excel', require('./routes/excel'));
app.use('/api/platforms', require('./routes/platforms'));

// ── Cron: run scheduled posts every minute ─────────────────────
const { runScheduler } = require('./utils/scheduler');
cron.schedule('* * * * *', runScheduler);

// ── MongoDB ────────────────────────────────────────────────────
mongoose.connect(process.env.MONGO_URI)
    .then(() => console.log('✅  MongoDB connected'))
    .catch(err => console.error('❌  MongoDB:', err.message));

// ── Serve React in production ──────────────────────────────────
if (process.env.NODE_ENV === 'production') {
    app.use(express.static(path.join(__dirname, '../client/build')));
    app.get('*', (_, res) => res.sendFile(path.join(__dirname, '../client/build/index.html')));
}

if (!process.env.VERCEL) {
    const PORT = process.env.PORT || 5000;
    app.listen(PORT, () => console.log(`🚀  Server → http://localhost:${PORT}`));
}

module.exports = app;