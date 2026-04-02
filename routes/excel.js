const express  = require('express');
const XLSX     = require('xlsx');
const moment   = require('moment-timezone');
const { v4: uuid } = require('uuid');
const Post     = require('../models/Post');
const { protect }    = require('../middleware/auth');
const { uploadExcel } = require('../middleware/upload');
const { sendBatchSummary } = require('../utils/mailer');
const Settings = require('../models/Settings');

const router = express.Router();

// POST /api/excel/import
router.post('/import', protect, uploadExcel.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: 'No file uploaded' });
    const { platform, timezone = 'America/New_York' } = req.body;
    if (!platform) return res.status(400).json({ message: 'platform is required' });

    const wb   = XLSX.read(req.file.buffer, { type: 'buffer', cellDates: true });
    const ws   = wb.Sheets[wb.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json(ws, { defval: '' });

    if (!rows.length) return res.status(400).json({ message: 'Excel file is empty' });

    const batchId = uuid();
    const posts   = [];

    for (let i = 0; i < Math.min(rows.length, 90); i++) {
      const row = rows[i];
      const rawTime = row.scheduled_time || row['Scheduled Time'] || row['Date Time'] || row['date'];
      if (!rawTime) continue;

      let scheduledFor;
      if (rawTime instanceof Date) {
        scheduledFor = rawTime;
      } else {
        const cleaned = String(rawTime).replace(/ ET$| PT$| CT$| BST$/i, '').trim();
        scheduledFor = moment.tz(cleaned, [
          'YYYY-MM-DD HH:mm', 'MM/DD/YYYY HH:mm', 'DD/MM/YYYY HH:mm',
          'YYYY-MM-DD', 'MM/DD/YYYY',
        ], timezone).toDate();
      }
      if (!scheduledFor || isNaN(scheduledFor)) continue;

      const meta = buildMeta(platform, row);
      posts.push({
        user:       req.user._id,
        platform,
        meta,
        scheduledFor,
        timezone,
        batchId,
        batchIndex: i,
        status:     'media_pending',   // always starts here — no images in Excel
      });
    }

    if (!posts.length) return res.status(400).json({ message: 'No valid rows with scheduled_time found' });

    const created = await Post.insertMany(posts);

    // Email batch confirmation
    const settings    = await Settings.findOne({ user: req.user._id });
    const notifEmail  = settings?.notifications?.email || req.user.email;
    await sendBatchSummary(notifEmail, platform, created.length, batchId);

    res.json({ ok: true, count: created.length, batchId, message: `${created.length} posts created. Add images/videos to each post to activate them.` });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: err.message });
  }
});

// GET /api/excel/template/:platform  — download sample Excel
router.get('/template/:platform', protect, (req, res) => {
  const { platform } = req.params;
  const columns = templateColumns[platform];
  if (!columns) return res.status(404).json({ message: 'Unknown platform' });

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(sampleRows(platform));
  XLSX.utils.book_append_sheet(wb, ws, platform);
  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

  res.setHeader('Content-Disposition', `attachment; filename=qismah_${platform}_template.xlsx`);
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.send(buf);
});

// ── Helpers ────────────────────────────────────────────────────────────────────
function buildMeta(platform, row) {
  const g = (k, ...aliases) => row[k] || aliases.reduce((v, a) => v || row[a], '');
  if (platform === 'pinterest') return {
    boardId:     g('board_id',    'Board ID'),
    title:       g('title',       'Title'),
    description: g('description', 'Description'),
    link:        g('link',        'Link', 'Amazon Link'),
    altText:     g('alt_text',    'Alt Text'),
    tags:        (g('tags','Tags') || '').split(',').map(t=>t.trim()).filter(Boolean),
  };
  if (platform === 'printify') return {
    title:       g('title',       'Title'),
    description: g('description', 'Description'),
    blueprintId: g('blueprint_id','Blueprint ID') || '6',
    providerId:  g('provider_id', 'Provider ID')  || '1',
    posX:        parseFloat(g('pos_x','X') || 0.5),
    posY:        parseFloat(g('pos_y','Y') || 0.38),
    scale:       parseFloat(g('scale','Scale') || 1),
    price:       parseFloat(g('price','Price') || 24.99),
    tags:        (g('tags','Tags') || '').split(',').map(t=>t.trim()).filter(Boolean),
  };
  if (platform === 'youtube') return {
    title:       g('title',       'Title'),
    description: g('description', 'Description'),
    tags:        (g('tags','Tags') || '').split(',').map(t=>t.trim()).filter(Boolean),
    categoryId:  g('category_id', 'Category ID') || '26',
    privacy:     g('privacy',     'Privacy') || 'public',
    link:        g('link',        'Amazon Link'),
  };
  if (platform === 'tiktok') return {
    caption:     g('caption', 'Caption', 'title', 'Title'),
    tags:        (g('tags','Tags') || '').split(',').map(t=>t.trim()).filter(Boolean),
    link:        g('link', 'Amazon Link'),
  };
  return {};
}

const templateColumns = {
  pinterest: ['board_id','title','description','link','alt_text','tags','scheduled_time'],
  printify:  ['title','description','blueprint_id','provider_id','pos_x','pos_y','scale','price','tags','scheduled_time'],
  youtube:   ['title','description','tags','category_id','privacy','link','scheduled_time'],
  tiktok:    ['caption','tags','link','scheduled_time'],
};

function sampleRows(platform) {
  const base = { scheduled_time: '2024-04-01 14:00' };
  if (platform === 'pinterest') return [{ board_id:'YOUR_BOARD_ID', title:'Funny Pitbull Mom Shirt — Dog Lover Gift', description:'Perfect gift for dog moms! #PitbullMom #DogMom', link:'https://amazon.com/dp/B0XXXX', alt_text:'Pitbull mom shirt', tags:'PitbullMom,DogMom,DogShirt', ...base }];
  if (platform === 'printify')  return [{ title:'Funny Pitbull Mom Shirt', description:'Soft unisex tee...', blueprint_id:6, provider_id:1, pos_x:0.5, pos_y:0.38, scale:1, price:24.99, tags:'pitbull,dog mom', ...base }];
  if (platform === 'youtube')   return [{ title:'Funny Pitbull Mom Shirt 🐾 #Shorts', description:'🛒 Get it: https://amazon.com/dp/...\n\n#PitbullMom #Shorts', tags:'PitbullMom,DogMom,Shorts', category_id:26, privacy:'public', link:'https://amazon.com/dp/B0XXXX', ...base }];
  if (platform === 'tiktok')    return [{ caption:'This Pitbull mom shirt is everything 🐾 #PitbullMom #DogMom #Fyp', tags:'PitbullMom,Fyp', link:'https://amazon.com/dp/B0XXXX', ...base }];
  return [base];
}

module.exports = router;
