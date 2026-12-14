import multer from 'multer';
import path from 'path';
import fs from 'fs';

// Pastikan folder penyimpanan uploads/books selalu tersedia secara otomatis
const uploadDir = path.resolve('uploads', 'books');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Konfigurasi disk storage dengan penamaan unik
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const timestamp = Date.now();
    const random = Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
    cb(null, `book-${timestamp}-${random}${ext}`);
  },
});

// Filter jenis file (hanya jpeg, jpg, png, webp)
const fileFilter = (req, file, cb) => {
  const allowedMimeTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
  if (allowedMimeTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Format file tidak didukung! Hanya file gambar (JPG, JPEG, PNG, WEBP) yang diperbolehkan.'), false);
  }
};

// Batas ukuran file 3 MB
const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 3 * 1024 * 1024, // 3 MB
  },
});

// Middleware wrapper untuk menangani error multer dengan respons bahasa Indonesia yang rapi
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
