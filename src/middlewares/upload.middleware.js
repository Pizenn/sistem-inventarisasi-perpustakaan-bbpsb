import dotenv from 'dotenv';
import multer from 'multer';
import { v2 as cloudinary } from 'cloudinary';
import { CloudinaryStorage } from 'multer-storage-cloudinary';

dotenv.config();

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const storage = new CloudinaryStorage({
  cloudinary,
  params: async () => ({
    folder: 'inventaris-perpus',
    allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
    resource_type: 'image',
  }),
});

const fileFilter = (req, file, cb) => {
  const allowedMimeTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
  if (allowedMimeTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(
      new Error('Format file tidak didukung! Hanya file gambar (JPG, JPEG, PNG, WEBP) yang diperbolehkan.'),
      false
    );
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 3 * 1024 * 1024,
  },
});

export const resolveUploadedImageUrl = (file) => {
  if (!file) return null;
  return file.path || file.secure_url || null;
};

/**
 * Mengambil public_id Cloudinary dari URL aman.
 * Contoh: https://res.cloudinary.com/<cloud>/image/upload/v123/inventaris-perpus/file.jpg
 */
export const extractCloudinaryPublicId = (imageUrl) => {
  if (!imageUrl || typeof imageUrl !== 'string') return null;
  if (!/^https?:\/\//i.test(imageUrl)) return null;

  try {
    const clean = imageUrl.split('?')[0].split('#')[0];
    const hostname = new URL(clean).hostname;
    if (!hostname.endsWith('cloudinary.com') && !hostname.endsWith('cloudinary.net')) {
      return null;
    }

    const marker = '/upload/';
    const index = clean.indexOf(marker);
    if (index === -1) return null;

    const segments = clean
      .slice(index + marker.length)
      .split('/')
      .filter(Boolean);
    const versionIndex = segments.findIndex((segment) => /^v\d+$/.test(segment));
    const idSegments = versionIndex >= 0 ? segments.slice(versionIndex + 1) : segments;
    if (idSegments.length === 0) return null;

    const publicId = idSegments.join('/').replace(/\.[a-zA-Z0-9]+$/, '');
    return publicId || null;
  } catch {
    return null;
  }
};

export const deleteCloudinaryImage = (imageUrl) => {
  try {
    const publicId = extractCloudinaryPublicId(imageUrl);
    if (!publicId) return;

    cloudinary.uploader.destroy(publicId, { resource_type: 'image', invalidate: true }, (error) => {
      if (error) {
        console.error('Gagal menghapus foto lama di Cloudinary:', error.message || error);
      }
    });
  } catch (error) {
    console.error('Gagal menghapus foto lama di Cloudinary:', error.message);
  }
};

export const uploadSingleImage = (fieldName = 'image') => {
  return (req, res, next) => {
    const uploadMiddleware = upload.single(fieldName);

    uploadMiddleware(req, res, (err) => {
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return res.status(400).json({
            message: 'Ukuran file terlalu besar! Maksimal ukuran gambar adalah 3 MB.',
          });
        }
        return res.status(400).json({
          message: `Gagal mengunggah foto: ${err.message}`,
        });
      } else if (err) {
        return res.status(400).json({
          message: err.message || 'Terjadi kesalahan saat mengunggah gambar.',
        });
      }
      next();
    });
  };
};

export default upload;
