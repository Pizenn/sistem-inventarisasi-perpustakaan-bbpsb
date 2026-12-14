import fs from 'fs';
import path from 'path';
import prisma from '../../config/prisma.js';

// Helper untuk menghapus file gambar lama dari disk jika diganti
const deleteOldImageFile = (imageUrl) => {
  if (!imageUrl) return;
  try {
    // imageUrl formatnya misalnya: /uploads/books/book-12345.jpg
    const relativePath = imageUrl.startsWith('/') ? imageUrl.slice(1) : imageUrl;
    const fullPath = path.resolve(relativePath);
    if (fs.existsSync(fullPath)) {
      fs.unlinkSync(fullPath);
    }
  } catch (err) {
    console.error('Gagal menghapus file foto lama:', err.message);
  }
};

// 1. Statistik Ringkas Halaman Home
export const getStats = async (req, res) => {
  try {
    const [totalBooks, verifiedBooks] = await Promise.all([
      prisma.book.count(),
      prisma.book.count({ where: { isVerified: true } }),
    ]);

    res.json({
      totalBooks,
      verifiedBooks,
      unverifiedBooks: totalBooks - verifiedBooks,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// 2. Ambil Daftar Buku + Pencarian & Filter Multi-Kriteria
export const getBooks = async (req, res) => {
  try {
    const { search, status, condition, sessionId } = req.query;

    const where = {};

    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { author: { contains: search, mode: 'insensitive' } },
        { qrCode: { contains: search, mode: 'insensitive' } },
        { shelfCode: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (status === 'VERIFIED') where.isVerified = true;
    if (status === 'UNVERIFIED') where.isVerified = false;
    if (condition) where.condition = condition;
    if (sessionId) {
      where.scanLogs = { some: { sessionId } };
    }

    const books = await prisma.book.findMany({
      where,
      orderBy: [{ lastScanAt: 'desc' }, { createdAt: 'desc' }],
      include: {
        scanLogs: {
          orderBy: { scannedAt: 'desc' },
          take: 1,
          include: {
            user: { select: { name: true, username: true } },
            session: { select: { title: true, sessionCode: true } },
          },
        },
      },
    });

    res.json(books);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// 3. Cek QR Code Saat Kamera Memindai
export const checkQrCode = async (req, res) => {
  try {
    const { qrCode, sessionId } = req.body;

    // Validasi apakah sesi masih terbuka
    const session = await prisma.auditSession.findUnique({ where: { id: sessionId } });
    if (!session || session.status !== 'OPEN') {
      return res.status(400).json({
        sessionClosed: true,
        message: 'Sesi pendataan sudah ditutup oleh Admin.',
      });
    }

    const book = await prisma.book.findUnique({
      where: { qrCode },
      include: {
        scanLogs: {
          orderBy: { scannedAt: 'desc' },
          take: 1,
          include: {
            user: { select: { name: true } },
          },
        },
      },
    });

    if (!book) {
      return res.json({ exists: false, alreadyScannedInSession: false });
    }

    // Cek apakah buku ini sudah di-scan pada sesi yang sedang berjalan
    const existingLog = await prisma.scanLog.findUnique({
      where: {
        sessionId_bookId: {
          sessionId,
          bookId: book.id,
        },
      },
      include: {
        user: { select: { name: true } },
      },
    });

    if (existingLog) {
      const scanTime = new Date(existingLog.scannedAt).toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
      });
      return res.json({
        exists: true,
        alreadyScannedInSession: true,
        book,
        message: `Buku "${book.title}" sudah di-scan oleh ${existingLog.user.name} pukul ${scanTime}.`,
      });
    }

    res.json({
      exists: true,
      alreadyScannedInSession: false,
      book,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// 4. Konfirmasi Verifikasi Buku yang Sudah Ada
export const verifyExistingBook = async (req, res) => {
  try {
    const { sessionId, bookId, condition, notes, photo } = req.body;

    const session = await prisma.auditSession.findUnique({ where: { id: sessionId } });
    if (!session || session.status !== 'OPEN') {
      return res.status(400).json({ message: 'Sesi sudah ditutup.' });
    }

    // Ambil data buku lama untuk cek apakah ada foto lama yang perlu dihapus
    const currentBook = await prisma.book.findUnique({ where: { id: bookId } });

    // Tentukan URL foto baru (jika ada file diunggah via multer)
    let newImageUrl = undefined;
    if (req.file) {
      newImageUrl = `/uploads/books/${req.file.filename}`;
    }

    const result = await prisma.$transaction(async (tx) => {
      const updateData = {
        condition: condition || 'BAIK',
        isVerified: true,
        lastScanAt: new Date(),
      };

      if (newImageUrl) {
        updateData.imageUrl = newImageUrl;
      } else if (photo) {
        // Fallback backward compatibility
        updateData.imageUrl = photo;
      }

      const updatedBook = await tx.book.update({
        where: { id: bookId },
        data: updateData,
      });

      const log = await tx.scanLog.create({
        data: {
          sessionId,
          bookId,
          userId: req.user.id,
          action: 'VERIFIKASI_ADA',
          notes: notes || null,
        },
      });

      return { updatedBook, log };
    });

    // Jika berhasil update dan ada file foto baru, hapus foto lama dari disk
    if (newImageUrl && currentBook?.imageUrl && currentBook.imageUrl !== newImageUrl) {
      deleteOldImageFile(currentBook.imageUrl);
    }

    res.json(result);
  } catch (error) {
    if (error.code === 'P2002') {
      return res.status(400).json({ message: 'Buku ini baru saja di-scan oleh petugas lain.' });
    }
    res.status(500).json({ message: error.message });
  }
};

// 5. Daftarkan Buku Baru + Catat Log Scan Sekaligus
export const registerAndScanBook = async (req, res) => {
  try {
    const { sessionId, qrCode, title, author, category, shelfCode, condition, notes, photo } = req.body;

    const session = await prisma.auditSession.findUnique({ where: { id: sessionId } });
    if (!session || session.status !== 'OPEN') {
      return res.status(400).json({ message: 'Sesi sudah ditutup.' });
    }

    // Tentukan URL foto baru dari upload multer (atau fallback photo string)
    let finalImageUrl = null;
    if (req.file) {
      finalImageUrl = `/uploads/books/${req.file.filename}`;
    } else if (photo) {
      finalImageUrl = photo;
    }

    const result = await prisma.$transaction(async (tx) => {
      const newBook = await tx.book.create({
        data: {
          qrCode,
          title,
          author: author || null,
          category: category || null,
          shelfCode: shelfCode || null,
          condition: condition || 'BAIK',
          imageUrl: finalImageUrl,
          isVerified: true,
          lastScanAt: new Date(),
        },
      });

      const log = await tx.scanLog.create({
        data: {
          sessionId,
          bookId: newBook.id,
          userId: req.user.id,
          action: 'INPUT_BARU',
          notes: notes || null,
        },
      });

      return { newBook, log };
    });

    res.status(201).json(result);
  } catch (error) {
    if (error.code === 'P2002') {
      return res.status(400).json({ message: 'Kode QR ini sudah terdaftar.' });
    }
    res.status(500).json({ message: error.message });
  }
};

// 6. Ambil Daftar Judul Buku Unik (Untuk Fitur Salin Data Eksemplar Baru)
export const getBookTemplates = async (req, res) => {
  try {
    const { q } = req.query;

    const books = await prisma.book.findMany({
      where: q
        ? {
            OR: [
              { title: { contains: q, mode: 'insensitive' } },
              { author: { contains: q, mode: 'insensitive' } },
            ],
          }
        : {},
      distinct: ['title'], // Hanya ambil 1 perwakilan per judul unik
      select: {
        id: true,
        title: true,
        author: true,
        category: true,
        shelfCode: true,
        imageUrl: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 15,
    });

    res.json(books);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// 7. Perbarui Data Buku / Eksemplar (Foto, Kondisi, Rak, dll)
export const updateBook = async (req, res) => {
  try {
    const { id } = req.params;
    const { title, author, category, shelfCode, condition, photo } = req.body;

    const currentBook = await prisma.book.findUnique({ where: { id } });

    const data = {};
    if (title !== undefined) data.title = title;
    if (author !== undefined) data.author = author;
    if (category !== undefined) data.category = category;
    if (shelfCode !== undefined) data.shelfCode = shelfCode;
    if (condition !== undefined) data.condition = condition;

    let newImageUrl = undefined;
    if (req.file) {
      newImageUrl = `/uploads/books/${req.file.filename}`;
      data.imageUrl = newImageUrl;
    } else if (photo !== undefined) {
      data.imageUrl = photo;
    }

    const updated = await prisma.book.update({
      where: { id },
      data,
    });

    // Jika ganti foto baru dari upload, hapus foto lama dari disk
    if (newImageUrl && currentBook?.imageUrl && currentBook.imageUrl !== newImageUrl) {
      deleteOldImageFile(currentBook.imageUrl);
    }

    res.json(updated);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};