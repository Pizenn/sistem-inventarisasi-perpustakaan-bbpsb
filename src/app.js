import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import path from 'path';

import authRoutes from './modules/auth/auth.routes.js';
import sessionRoutes from './modules/sessions/session.routes.js';
import bookRoutes from './modules/books/book.routes.js';
import userRoutes from './modules/users/user.routes.js';
import exportRoutes from './modules/export/export.routes.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

const allowedOrigins = ['http://localhost:5173'];
if (process.env.CLIENT_URL) {
  for (const origin of process.env.CLIENT_URL.split(',')) {
    const normalized = origin.trim().replace(/\/$/, '');
    if (normalized && !allowedOrigins.includes(normalized)) {
      allowedOrigins.push(normalized);
    }
  }
}

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);
app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  })
);
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Tetap sediakan file lokal lama saat pengembangan. Deploy Vercel memakai URL Cloudinary.
app.use('/uploads', express.static(path.resolve('uploads')));

const healthPayload = {
  status: 'ok',
  message: 'API Inventaris Perpustakaan berjalan',
};

app.get('/', (req, res) => {
  res.json(healthPayload);
});

app.get('/api/health', (req, res) => {
  res.json(healthPayload);
});

app.use('/api/auth', authRoutes);
app.use('/api/sessions', sessionRoutes);
app.use('/api/books', bookRoutes);
app.use('/api/users', userRoutes);
app.use('/api/export', exportRoutes);

if (process.env.NODE_ENV !== 'production') {
  app.listen(PORT, () => {
    console.log(`Server backend berjalan di http://localhost:${PORT}`);
  });
}

export default app;
