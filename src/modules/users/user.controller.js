import bcrypt from 'bcryptjs';
import prisma from '../../config/prisma.js';

export const getUsers = async (req, res) => {
  try {
    const users = await prisma.user.findMany({
      select: { id: true, name: true, username: true, role: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
    });
    res.json(users);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const createUser = async (req, res) => {
  try {
    const { name, username, password, role } = req.body;

    // Admin hanya boleh membuat role USER
    if (req.user.role === 'ADMIN' && role !== 'USER') {
      return res.status(403).json({ message: 'Admin hanya dapat menambahkan Petugas (USER).' });
    }

    const existing = await prisma.user.findUnique({ where: { username } });
    if (existing) {
      return res.status(400).json({ message: 'Username sudah terdaftar.' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const newUser = await prisma.user.create({
      data: {
        name,
        username,
        password: hashedPassword,
        role: req.user.role === 'SUPER_ADMIN' ? role || 'USER' : 'USER',
      },
      select: { id: true, name: true, username: true, role: true },
    });

    res.status(201).json(newUser);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const deleteUser = async (req, res) => {
  try {
    const { id } = req.params;
    const targetUser = await prisma.user.findUnique({ where: { id } });

    if (!targetUser) {
      return res.status(404).json({ message: 'Pengguna tidak ditemukan.' });
    }

    if (req.user.role === 'ADMIN' && targetUser.role !== 'USER') {
      return res.status(403).json({ message: 'Admin tidak diizinkan menghapus akun Admin lain.' });
    }

    await prisma.user.delete({ where: { id } });
    res.json({ message: 'Pengguna berhasil dihapus.' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};