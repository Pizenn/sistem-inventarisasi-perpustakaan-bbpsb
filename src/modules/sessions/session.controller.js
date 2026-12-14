import prisma from '../../config/prisma.js';

export const getAllSessions = async (req, res) => {
  try {
    const sessions = await prisma.auditSession.findMany({
      orderBy: { startedAt: 'desc' },
      include: {
        createdBy: { select: { name: true } },
        _count: { select: { scanLogs: true } },
      },
    });
    res.json(sessions);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getActiveSessions = async (req, res) => {
  try {
    const sessions = await prisma.auditSession.findMany({
      where: { status: 'OPEN' },
      orderBy: { startedAt: 'desc' },
    });
    res.json(sessions);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const createSession = async (req, res) => {
  try {
    const { title, sessionCode, description } = req.body;
    const existing = await prisma.auditSession.findUnique({ where: { sessionCode } });

    if (existing) {
      return res.status(400).json({ message: 'Kode sesi sudah digunakan. Gunakan kode lain.' });
    }

    const session = await prisma.auditSession.create({
      data: {
        title,
        sessionCode,
        description,
        createdById: req.user.id,
      },
    });

    res.status(201).json(session);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const joinSession = async (req, res) => {
  try {
    const { sessionCode } = req.body;
    const session = await prisma.auditSession.findUnique({ where: { sessionCode } });

    if (!session || session.status !== 'OPEN') {
      return res.status(404).json({ message: 'Sesi tidak ditemukan atau sudah ditutup.' });
    }

    res.json({ session });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const closeSession = async (req, res) => {
  try {
    const { id } = req.params;
    const session = await prisma.auditSession.update({
      where: { id },
      data: { status: 'CLOSED', endedAt: new Date() },
    });
    res.json(session);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};