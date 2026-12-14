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

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Static file serving untuk folder uploads agar foto buku dapat diakses secara online
app.use('/uploads', express.static(path.resolve('uploads')));

// Cek status server
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', message: 'Server Inventaris Perpustakaan berjalan normal.' });
});

// Daftarkan seluruh modul rute
app.use('/api/auth', authRoutes);
app.use('/api/sessions', sessionRoutes);
app.use('/api/books', bookRoutes);
app.use('/api/users', userRoutes);
app.use('/api/export', exportRoutes);

app.listen(PORT, () => {
  console.log(`Server backend berjalan di http://localhost:${PORT}`);
});