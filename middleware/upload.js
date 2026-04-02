const cloudinary = require('cloudinary').v2;
const multer     = require('multer');
const { CloudinaryStorage } = require('multer-storage-cloudinary');

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key:    process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const makeStorage = (folder, resource_type = 'image') =>
  new CloudinaryStorage({
    cloudinary,
    params: { folder: `qismah/${folder}`, resource_type, allowed_formats: resource_type === 'video' ? ['mp4','mov'] : ['jpg','jpeg','png','webp'] },
  });

const uploadAvatar  = multer({ storage: makeStorage('avatars') });
const uploadDesign  = multer({ storage: makeStorage('designs') });
const uploadVideo   = multer({ storage: makeStorage('videos', 'video') });
const uploadMedia   = multer({ storage: makeStorage('media') });           // images for pins/thumbnails
const uploadExcel   = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

module.exports = { cloudinary, uploadAvatar, uploadDesign, uploadVideo, uploadMedia, uploadExcel };
