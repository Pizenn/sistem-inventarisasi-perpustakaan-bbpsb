import ExcelJS from 'exceljs';
import prisma from '../../config/prisma.js';

export const exportBooksToExcel = async (req, res) => {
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
      orderBy: [{ shelfCode: 'asc' }, { title: 'asc' }],
      include: {
        scanLogs: {
          orderBy: { scannedAt: 'desc' },
          take: 1,
          include: {
            user: { select: { name: true } },
            session: { select: { title: true, sessionCode: true } },
          },
        },
      },
    });

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Inventaris Buku');

    worksheet.columns = [
      { header: 'No', key: 'no', width: 6 },
      { header: 'Kode QR', key: 'qrCode', width: 20 },
      { header: 'Judul Buku', key: 'title', width: 38 },
      { header: 'Pengarang', key: 'author', width: 25 },
      { header: 'Kode Rak', key: 'shelfCode', width: 14 },
      { header: 'Kondisi Fisik', key: 'condition', width: 16 },
      { header: 'Status Cek', key: 'status', width: 16 },
      { header: 'Sesi Pendataan', key: 'session', width: 26 },
      { header: 'Petugas Pemindai', key: 'scanner', width: 22 },
      { header: 'Waktu Scan Terakhir', key: 'scannedAt', width: 22 },
      { header: 'Catatan', key: 'notes', width: 25 },
    ];

    // Styling Header Tabel Excel
    const headerRow = worksheet.getRow(1);
    headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    headerRow.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF1E293B' },
    };

    books.forEach((book, index) => {
      const latestLog = book.scanLogs?.[0];
      worksheet.addRow({
        no: index + 1,
        qrCode: book.qrCode,
        title: book.title,
        author: book.author || '-',
        shelfCode: book.shelfCode || '-',
        condition: book.condition,
        status: book.isVerified ? 'Terverifikasi' : 'Belum Dicek',
        session: latestLog?.session
          ? `${latestLog.session.title} (${latestLog.session.sessionCode})`
          : '-',
        scanner: latestLog?.user?.name || '-',
        scannedAt: latestLog?.scannedAt
          ? new Date(latestLog.scannedAt).toLocaleString('id-ID')
          : '-',
        notes: latestLog?.notes || '-',
      });
    });

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      'attachment; filename=Laporan-Inventaris-Perpustakaan.xlsx'
    );

    await workbook.xlsx.write(res);
    res.end();
  } catch (error) {
    res.status(500).json({ message: 'Gagal membuat file Excel.', error: error.message });
  }
};