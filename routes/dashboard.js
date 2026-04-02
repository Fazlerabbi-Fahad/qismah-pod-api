const express  = require('express');
const Design   = require('../models/Design');
const Product  = require('../models/Product');
const Post     = require('../models/Post');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.get('/', protect, async (req, res) => {
  try {
    const uid = req.user._id;

    const [
      totalDesigns, pushedDesigns, draftDesigns, backendMissing,
      products, mediaPending, scheduledPosts, failedPosts,
      nicheAgg, platformAgg,
    ] = await Promise.all([
      Design.countDocuments({ user: uid }),
      Design.countDocuments({ user: uid, status: { $in: ['pushed','live'] } }),
      Design.countDocuments({ user: uid, status: 'draft' }),
      Design.countDocuments({ user: uid, 'listing.backendAdded': false, 'pushed.amazon': true }),
      Product.find({ user: uid }),
      Post.countDocuments({ user: uid, status: 'media_pending' }),
      Post.countDocuments({ user: uid, status: 'scheduled' }),
      Post.countDocuments({ user: uid, status: 'failed' }),
      Design.aggregate([{ $match: { user: uid } }, { $group: { _id: '$niche', count: { $sum: 1 } } }]),
      Design.aggregate([
        { $match: { user: uid } },
        { $group: {
          _id: null,
          printify:  { $sum: { $cond: ['$pushed.printify',  1, 0] } },
          amazon:    { $sum: { $cond: ['$pushed.amazon',    1, 0] } },
          pinterest: { $sum: { $cond: ['$pushed.pinterest', 1, 0] } },
          youtube:   { $sum: { $cond: ['$pushed.youtube',   1, 0] } },
          tiktok:    { $sum: { $cond: ['$pushed.tiktok',    1, 0] } },
        }},
      ]),
    ]);

    // Aggregate product stats
    const totalRevenue = products.reduce((s, p) => s + (p.stats?.revenue || 0), 0);
    const totalProfit  = products.reduce((s, p) => s + (p.stats?.profit  || 0), 0);
    const totalSales   = products.reduce((s, p) => s + (p.stats?.sales   || 0), 0);
    const totalViews   = products.reduce((s, p) => s + (p.stats?.views   || 0), 0);
    const totalClicks  = products.reduce((s, p) => s + (p.stats?.clicks  || 0), 0);

    // Social aggregates
    const followers = {
      pinterest: products.reduce((s, p) => s + (p.social?.pinterestFollowers || 0), 0),
      youtube:   products.reduce((s, p) => s + (p.social?.youtubeSubscribers || 0), 0),
      tiktok:    products.reduce((s, p) => s + (p.social?.tiktokFollowers    || 0), 0),
    };

    // Monthly revenue last 6 months
    const monthMap = {};
    for (let i = 5; i >= 0; i--) {
      const d   = new Date(); d.setMonth(d.getMonth() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
      monthMap[key] = { month: key, revenue: 0, profit: 0, sales: 0 };
    }
    products.forEach(p => (p.monthlySales || []).forEach(m => {
      if (monthMap[m.month]) {
        monthMap[m.month].revenue += m.revenue || 0;
        monthMap[m.month].profit  += m.profit  || 0;
        monthMap[m.month].sales   += m.sales   || 0;
      }
    }));

    // Country breakdown
    const countryMap = {};
    products.forEach(p => (p.visitorsByCountry || []).forEach(c => {
      if (!countryMap[c.country]) countryMap[c.country] = { country: c.country, code: c.code, visits: 0, clicks: 0 };
      countryMap[c.country].visits += c.visits || 0;
      countryMap[c.country].clicks += c.clicks || 0;
    }));

    // Sales probability (heuristic 0-100)
    const salesChance = Math.min(100, Math.round(
      (pushedDesigns * 1.5) +
      (platformAgg[0]?.pinterest > 0 ? 12 : 0) +
      (platformAgg[0]?.youtube   > 0 ? 10 : 0) +
      (platformAgg[0]?.tiktok    > 0 ? 8  : 0) +
      (Math.min(totalViews / 100, 20)) +
      (totalSales > 0 ? 30 : 0)
    ));

    res.json({
      overview: {
        totalDesigns, pushedDesigns, draftDesigns, backendMissing,
        mediaPending, scheduledPosts, failedPosts,
        totalSales, totalRevenue, totalProfit, totalViews, totalClicks,
        salesChance,
      },
      followers,
      nicheBreakdown:   nicheAgg.map(n => ({ niche: n._id || 'other', count: n.count })),
      platformStats:    platformAgg[0] || { printify:0, amazon:0, pinterest:0, youtube:0, tiktok:0 },
      monthlyRevenue:   Object.values(monthMap),
      topProducts:      products.sort((a,b) => b.stats.revenue - a.stats.revenue).slice(0, 5),
      countryBreakdown: Object.values(countryMap).sort((a,b) => b.visits - a.visits).slice(0, 10),
    });
  } catch (err) { console.error(err); res.status(500).json({ message: err.message }); }
});

module.exports = router;
