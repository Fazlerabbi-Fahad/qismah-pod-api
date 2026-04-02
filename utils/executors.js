const axios   = require('axios');
const Design  = require('../models/Design');

// ── Pinterest ──────────────────────────────────────────────────────────────────
exports.executePinterest = async (post, settings) => {
  const token = settings?.pinterest?.accessToken;
  if (!token) throw new Error('Pinterest access token not configured');

  let mediaSource;
  if (post.media?.url) {
    mediaSource = { source_type: 'image_url', url: post.media.url };
  } else {
    throw new Error('No image attached to this pin');
  }

  const r = await axios.post('https://api.pinterest.com/v5/pins', {
    board_id:    post.meta.boardId,
    title:       post.meta.title?.slice(0, 100),
    description: post.meta.description?.slice(0, 500),
    link:        post.meta.link,
    alt_text:    post.meta.altText?.slice(0, 500),
    media_source: mediaSource,
  }, { headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } });

  if (post.design) await Design.findByIdAndUpdate(post.design, { 'pushed.pinterest': true });
  return { pinId: r.data.id, link: `https://pinterest.com/pin/${r.data.id}` };
};

// ── Printify ───────────────────────────────────────────────────────────────────
exports.executePrintify = async (post, settings) => {
  const token  = settings?.printify?.apiToken;
  const shopId = settings?.printify?.shopId;
  if (!token || !shopId) throw new Error('Printify token or shop ID not configured');
  if (!post.media?.url)  throw new Error('No design image attached');

  // Upload image
  const imgR = await axios.post('https://api.printify.com/v1/uploads/images.json',
    { url: post.media.url },
    { headers: { Authorization: `Bearer ${token}` } }
  );
  const imageId = imgR.data.id;

  // Create product
  const prodR = await axios.post(`https://api.printify.com/v1/shops/${shopId}/products.json`, {
    title:       post.meta.title,
    description: post.meta.description,
    blueprint_id:      parseInt(post.meta.blueprintId || 6),
    print_provider_id: parseInt(post.meta.providerId  || 1),
    variants: [{ id: 1, price: Math.round((post.meta.price || 24.99) * 100), is_enabled: true }],
    print_areas: [{
      variant_ids: [1],
      placeholders: [{ position: 'front', images: [{
        id: imageId,
        x: post.meta.posX || 0.5, y: post.meta.posY || 0.38,
        scale: post.meta.scale || 1, angle: 0,
      }] }],
    }],
  }, { headers: { Authorization: `Bearer ${token}` } });

  // Publish
  await axios.post(`https://api.printify.com/v1/shops/${shopId}/products/${prodR.data.id}/publish.json`,
    { title: true, description: true, images: true, variants: true, tags: true },
    { headers: { Authorization: `Bearer ${token}` } }
  );

  if (post.design) await Design.findByIdAndUpdate(post.design, { 'pushed.printify': true, 'pushed.amazon': true, printifyProductId: prodR.data.id });
  return { productId: prodR.data.id };
};

// ── YouTube ────────────────────────────────────────────────────────────────────
exports.executeYouTube = async (post, settings) => {
  const token = settings?.youtube?.accessToken;
  if (!token) throw new Error('YouTube access token not configured');
  if (!post.media?.url) throw new Error('No video attached');

  // For URL-based uploads (from Cloudinary), use the resumable API
  const initR = await axios.post(
    'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status',
    {
      snippet: {
        title:       post.meta.title?.slice(0, 100),
        description: post.meta.description,
        tags:        post.meta.tags || [],
        categoryId:  post.meta.categoryId || '26',
      },
      status: { privacyStatus: post.meta.privacy || 'public', madeForKids: false },
    },
    { headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } }
  );

  if (post.design) await Design.findByIdAndUpdate(post.design, { 'pushed.youtube': true });
  return { uploadUri: initR.headers?.location, note: 'Resumable upload initiated' };
};

// ── TikTok ─────────────────────────────────────────────────────────────────────
exports.executeTikTok = async (post, settings) => {
  const token  = settings?.tiktok?.accessToken;
  const openId = settings?.tiktok?.openId;
  if (!token || !openId) throw new Error('TikTok token not configured — business account required');
  if (!post.media?.url) throw new Error('No video attached');

  const r = await axios.post('https://open.tiktokapis.com/v2/post/publish/video/init/', {
    post_info: {
      title:           post.meta.caption?.slice(0, 2200) || post.meta.title,
      privacy_level:   'PUBLIC_TO_EVERYONE',
      disable_comment: false,
    },
    source_info: { source: 'PULL_FROM_URL', video_url: post.media.url },
  }, { headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } });

  if (post.design) await Design.findByIdAndUpdate(post.design, { 'pushed.tiktok': true });
  return { publishId: r.data?.data?.publish_id };
};
