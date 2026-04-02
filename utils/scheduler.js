const Post     = require('../models/Post');
const Settings = require('../models/Settings');
const { executePinterest, executePrintify, executeYouTube, executeTikTok } = require('./executors');
const { sendUploadSuccess, sendUploadFail } = require('./mailer');

const executors = { pinterest: executePinterest, printify: executePrintify, youtube: executeYouTube, tiktok: executeTikTok };

exports.runScheduler = async () => {
  try {
    const now   = new Date();
    const posts = await Post.find({ status: 'scheduled', scheduledFor: { $lte: now } })
      .populate('user', 'email name')
      .limit(10);

    for (const post of posts) {
      await Post.findByIdAndUpdate(post._id, { status: 'processing' });
      try {
        const settings = await Settings.findOne({ user: post.user._id });
        const exec     = executors[post.platform];
        if (!exec) throw new Error(`No executor for platform: ${post.platform}`);

        const result = await exec(post, settings);

        await Post.findByIdAndUpdate(post._id, { status: 'done', executedAt: now, resultData: result });

        // Email
        const notifEmail = settings?.notifications?.email || post.user.email;
        if (settings?.notifications?.onSuccess !== false) {
          await sendUploadSuccess(notifEmail, post.platform, {
            title: post.meta.title, link: result.link || '', postId: result.pinId || result.productId || result.publishId,
          });
        }
      } catch (err) {
        await Post.findByIdAndUpdate(post._id, { status: 'failed', errorMessage: err.message, executedAt: now });
        const settings    = await Settings.findOne({ user: post.user._id }).catch(() => null);
        const notifEmail  = settings?.notifications?.email || post.user.email;
        if (settings?.notifications?.onFail !== false) {
          await sendUploadFail(notifEmail, post.platform, err.message);
        }
        console.error(`[Scheduler] Post ${post._id} failed:`, err.message);
      }
    }
  } catch (err) {
    console.error('[Scheduler] Fatal:', err.message);
  }
};
