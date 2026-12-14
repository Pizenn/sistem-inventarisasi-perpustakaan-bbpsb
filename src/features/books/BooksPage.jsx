import { useState, useEffect, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search,
  Filter,
  FileSpreadsheet,
  CheckCircle2,
  Clock,
  Loader2,
  BookOpen,
  Image as ImageIcon,
  Copy,
  ChevronRight,
  X,
  Camera,
  Layers,
  MapPin,
  AlertTriangle,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import api from '@/services/api';
import { getFullImageUrl } from '@/utils/imageUrl';
import { compressImageToTargetSize } from '@/utils/imageCompressor';
import CameraCaptureModal from '@/components/CameraCaptureModal';

export default function BooksPage() {
  const { user } = useAuth();
  const canExportAndTrack = ['SUPER_ADMIN', 'ADMIN'].includes(user?.role);

  const [books, setBooks] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  // State Modal Detail Buku & Eksemplar
  const [selectedGroup, setSelectedGroup] = useState(null);
  const [uploadingCopyId, setUploadingCopyId] = useState(null);
  const [photoChoiceCopyId, setPhotoChoiceCopyId] = useState(null);
  const [cameraCaptureCopyId, setCameraCaptureCopyId] = useState(null);
  const copyFileInputRef = useRef(null);

  // State Modal / Lightbox Pratinjau Foto Penuh
  const [previewImageModal, setPreviewImageModal] = useState(null); // { url, title, condition }

  // State Pencarian & Filter
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL'); // ALL | VERIFIED | UNVERIFIED
  const [conditionFilter, setConditionFilter] = useState('ALL'); // ALL | BAIK | RUSAK_RINGAN | RUSAK_BERAT
  const [sessionFilter, setSessionFilter] = useState('ALL');

  useEffect(() => {
    const fetchInitialData = async () => {
      try {
        if (canExportAndTrack) {
          const sessionRes = await api.get('/sessions');
          setSessions(
            Array.isArray(sessionRes.data)
              ? sessionRes.data
              : sessionRes.data?.data || []
          );
        }
      } catch {
        // Abaikan jika gagal memuat daftar sesi
      }
    };
    fetchInitialData();
  }, [canExportAndTrack]);

  useEffect(() => {
    const fetchBooks = async () => {
      setLoading(true);
      try {
        const params = {
          search: search.trim() || undefined,
          status: statusFilter !== 'ALL' ? statusFilter : undefined,
          condition: conditionFilter !== 'ALL' ? conditionFilter : undefined,
          sessionId: sessionFilter !== 'ALL' ? sessionFilter : undefined,
        };
        const res = await api.get('/books', { params });
        setBooks(Array.isArray(res.data) ? res.data : res.data?.data || []);
      } catch {
        setBooks([]);
      } finally {
        setLoading(false);
      }
    };

    const debounce = setTimeout(fetchBooks, 300);
    return () => clearTimeout(debounce);
  }, [search, statusFilter, conditionFilter, sessionFilter]);

  // Kelompokkan buku berdasarkan judul yang sama (1 Judul = 1 Card pada list utama)
  const groupedBooks = useMemo(() => {
    const map = new Map();
    books.forEach((book) => {
      const titleKey = (book.title || 'Tanpa Judul').trim().toLowerCase();
      const photoUrl = book.imageUrl || book.photo || null;
      if (!map.has(titleKey)) {
        map.set(titleKey, {
          titleKey,
          title: book.title || 'Tanpa Judul',
          author: book.author || '',
          shelfCode: book.shelfCode || '-',
          imageUrl: photoUrl,
          condition: book.condition || 'BAIK',
          copies: [book],
          totalCopies: 1,
          verifiedCount: book.isVerified ? 1 : 0,
          unverifiedCount: book.isVerified ? 0 : 1,
        });
      } else {
        const group = map.get(titleKey);
        group.copies.push(book);
        group.totalCopies += 1;
        if (book.isVerified) {
          group.verifiedCount += 1;
        } else {
          group.unverifiedCount += 1;
        }
        if (group.shelfCode === '-' && book.shelfCode) {
          group.shelfCode = book.shelfCode;
        }
        if (!group.author && book.author) {
          group.author = book.author;
        }
        if (!group.imageUrl && photoUrl) {
          group.imageUrl = photoUrl;
          group.condition = book.condition || 'BAIK';
        }
      }
    });
    return Array.from(map.values());
  }, [books]);

  // Buka modal detail untuk kelompok judul yang dipilih
  const handleOpenDetail = (group) => {
    setSelectedGroup(group);
  };

  // Upload/Ganti foto untuk spesifik salah satu eksemplar fisik - auto kompresi ke <= 250 KB
  const uploadCopyFile = async (rawFile, copyId) => {
    if (!rawFile || !copyId || !selectedGroup) return;

    try {
      // Otomatis kompresi gambar ke target <= 250 KB sebelum dikirim ke server
      const file = await compressImageToTargetSize(rawFile, 250);

      const formData = new FormData();
      formData.append('image', file);

      const res = await api.patch(`/books/${copyId}`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      const updatedImageUrl = res.data?.imageUrl || res.data?.photo || URL.createObjectURL(file);

      // Update di state lokal agar langsung tampil
      const targetCopy = selectedGroup.copies.find((c) => c.id === copyId);
      if (targetCopy) {
        targetCopy.imageUrl = updatedImageUrl;
        targetCopy.photo = updatedImageUrl;
      }

      setBooks((prevBooks) =>
        prevBooks.map((b) =>
          b.id === copyId ? { ...b, imageUrl: updatedImageUrl, photo: updatedImageUrl } : b
        )
      );
    } catch (err) {
      alert(err.response?.data?.message || 'Gagal mengunggah foto buku ke server.');
    }
  };

  const handleCopyPhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (file && uploadingCopyId) {
      await uploadCopyFile(file, uploadingCopyId);
    }
    setUploadingCopyId(null);
  };

  const handleExportExcel = async () => {
    setExporting(true);
    try {
      const params = {
        search: search.trim() || undefined,
        status: statusFilter !== 'ALL' ? statusFilter : undefined,
        condition: conditionFilter !== 'ALL' ? conditionFilter : undefined,
        sessionId: sessionFilter !== 'ALL' ? sessionFilter : undefined,
      };

      const res = await api.get('/export/excel', {
        params,
        responseType: 'blob',
      });

      const blob = new Blob([res.data], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      const dateStr = new Date().toISOString().slice(0, 10);
      link.setAttribute('download', `Laporan-Inventaris-Perpus-${dateStr}.xlsx`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => window.URL.revokeObjectURL(url), 1000);
    } catch {
      alert('Gagal mengunduh file Excel. Pastikan server backend aktif.');
    } finally {
      setExporting(false);
    }
  };

  const renderConditionBadge = (rawCond) => {
    const cond = (rawCond || 'BAIK').toUpperCase();
    const styles = {
      BAIK: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      RUSAK_RINGAN: 'bg-amber-50 text-amber-700 border-amber-200',
      RUSAK_BERAT: 'bg-red-50 text-red-700 border-red-200',
    };
    const labels = {
      BAIK: 'Baik',
      RUSAK_RINGAN: 'Rusak Ringan',
      RUSAK_BERAT: 'Rusak Berat',
    };
    return (
      <span
        className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${
          styles[cond] || 'bg-slate-100 text-slate-600'
        }`}
      >
        {labels[cond] || cond}
      </span>
    );
  };

  return (
    <div className="space-y-5">
      {/* Input File Hidden untuk Upload Foto per Eksemplar */}
      <input
        type="file"
        accept="image/*"
        capture="environment"
        ref={copyFileInputRef}
        onChange={handleCopyPhotoUpload}
        className="hidden"
      />

      {/* Header & Tombol Export Excel */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Data Inventaris Buku</h1>
          <p className="text-sm text-slate-500">
            Daftar koleksi judul buku, total eksemplar fisik, dan lokasi rak perpustakaan
          </p>
        </div>

        {canExportAndTrack && (
          <motion.button
            whileTap={{ scale: 0.98 }}
            onClick={handleExportExcel}
            disabled={exporting}
            className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white text-sm font-semibold rounded-xl shadow-xs flex items-center justify-center gap-2 shrink-0 transition-colors cursor-pointer"
          >
            {exporting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <FileSpreadsheet className="w-4 h-4" />
            )}
            <span>Export ke Excel</span>
          </motion.button>
        )}
      </div>

      {/* Panel Pencarian & Filter */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 space-y-3 shadow-xs">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari judul buku, kode QR, atau nomor rak..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-primary-600"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-slate-400 shrink-0 hidden sm:block" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-medium bg-white focus:outline-none focus:ring-2 focus:ring-primary-600"
            >
              <option value="ALL">Semua Status Cek</option>
              <option value="VERIFIED">Semua Terverifikasi</option>
              <option value="UNVERIFIED">Ada yang Belum Dicek</option>
            </select>
          </div>

          <select
            value={conditionFilter}
            onChange={(e) => setConditionFilter(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-medium bg-white focus:outline-none focus:ring-2 focus:ring-primary-600"
          >
            <option value="ALL">Semua Kondisi Fisik</option>
            <option value="BAIK">Kondisi Baik</option>
            <option value="RUSAK_RINGAN">Rusak Ringan</option>
            <option value="RUSAK_BERAT">Rusak Berat</option>
          </select>

          {canExportAndTrack && (
            <select
              value={sessionFilter}
              onChange={(e) => setSessionFilter(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-medium bg-white focus:outline-none focus:ring-2 focus:ring-primary-600"
            >
              <option value="ALL">Semua Sesi Pendataan</option>
              {sessions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title} ({s.sessionCode})
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Daftar Data Buku Berdasarkan Judul (Hanya 1 Card per Judul Buku) */}
      {loading ? (
        <div className="bg-white p-12 rounded-2xl border border-slate-200 text-center text-sm text-slate-400 shadow-xs">
          Memuat data buku...
        </div>
      ) : groupedBooks.length === 0 ? (
        <div className="bg-white p-12 rounded-2xl border border-slate-200 text-center space-y-2 shadow-xs">
          <BookOpen className="w-8 h-8 text-slate-300 mx-auto" />
          <p className="text-sm font-semibold text-slate-700">Tidak ada data buku ditemukan</p>
          <p className="text-xs text-slate-500">Coba ubah kata kunci pencarian atau filter Anda.</p>
        </div>
      ) : (
        <>
          {/* Tampilan Tabel Desktop */}
          <div className="hidden md:block bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                  <th className="py-3.5 px-4">Judul Koleksi Buku</th>
                  <th className="py-3.5 px-4">Jumlah Eksemplar</th>
                  <th className="py-3.5 px-4">Lokasi Rak</th>
                  <th className="py-3.5 px-4">Status Verifikasi</th>
                  <th className="py-3.5 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {groupedBooks.map((group) => {
                  const isAllVerified = group.verifiedCount === group.totalCopies;
                  const isNoneVerified = group.verifiedCount === 0;
                  const fullPhotoUrl = getFullImageUrl(group.imageUrl);

                  return (
                    <tr
                      key={group.titleKey}
                      onClick={() => handleOpenDetail(group)}
                      className="hover:bg-slate-50/80 transition-colors cursor-pointer group"
                    >
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          {fullPhotoUrl ? (
                            <img
                              src={fullPhotoUrl}
                              alt={group.title}
                              onClick={(e) => {
                                e.stopPropagation();
                                setPreviewImageModal({
                                  url: fullPhotoUrl,
                                  title: group.title,
                                  condition: group.condition,
                                });
                              }}
                              className="w-10 h-12 object-cover rounded-lg border border-slate-200 shadow-2xs shrink-0 hover:opacity-90 hover:ring-2 hover:ring-primary-500 transition-all cursor-zoom-in"
                              title="Klik untuk melihat foto penuh"
                            />
                          ) : (
                            <div className="w-10 h-12 bg-slate-100 rounded-lg border border-slate-200 flex items-center justify-center text-slate-400 shrink-0">
                              <BookOpen className="w-5 h-5 text-slate-400" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="font-bold text-slate-900 group-hover:text-primary-600 transition-colors line-clamp-1">
                              {group.title}
                            </p>
                            {group.author && (
                              <p className="text-xs text-slate-500 line-clamp-1">
                                {group.author}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                          <Copy className="w-3.5 h-3.5" />
                          {group.totalCopies} Eksemplar
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-slate-700">
                        {group.shelfCode || '-'}
                      </td>
                      <td className="py-3.5 px-4">
                        {isAllVerified ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Semua Terverifikasi ({group.verifiedCount}/{group.totalCopies})
                          </span>
                        ) : isNoneVerified ? (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 bg-slate-100 px-2.5 py-1 rounded-full border border-slate-200">
                            <Clock className="w-3.5 h-3.5" /> Belum Dicek (0/{group.totalCopies})
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-full border border-amber-200">
                            <Clock className="w-3.5 h-3.5" /> {group.verifiedCount}/{group.totalCopies} Terverifikasi
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          type="button"
                          className="px-3 py-1.5 bg-primary-50 text-primary-600 hover:bg-primary-600 hover:text-white rounded-xl text-xs font-semibold transition-all inline-flex items-center gap-1 cursor-pointer"
                        >
                          <span>Lihat Detail</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Tampilan Kartu Mobile (1 Card per Judul Buku, Dengan Thumbnail di Samping Judul) */}
          <div className="md:hidden space-y-3">
            {groupedBooks.map((group) => {
              const isAllVerified = group.verifiedCount === group.totalCopies;
              const isNoneVerified = group.verifiedCount === 0;
              const fullPhotoUrl = getFullImageUrl(group.imageUrl);

              return (
                <div
                  key={group.titleKey}
                  onClick={() => handleOpenDetail(group)}
                  className="bg-white p-4 rounded-2xl border border-slate-200 space-y-3 shadow-xs hover:border-primary-400 transition-all cursor-pointer active:scale-[0.99]"
                >
                  {/* Baris Atas: Badge Eksemplar & Lokasi Rak */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                      <Copy className="w-3.5 h-3.5" />
                      {group.totalCopies} Eksemplar
                    </span>

                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 bg-slate-100 px-2 py-0.5 rounded-lg border border-slate-200">
                      <MapPin className="w-3 h-3 text-slate-500" />
                      Rak: {group.shelfCode || '-'}
                    </span>
                  </div>

                  {/* Judul Buku & Thumbnail */}
                  <div className="flex items-start gap-3">
                    {fullPhotoUrl ? (
                      <img
                        src={fullPhotoUrl}
                        alt={group.title}
                        onClick={(e) => {
                          e.stopPropagation();
                          setPreviewImageModal({
                            url: fullPhotoUrl,
                            title: group.title,
                            condition: group.condition,
                          });
                        }}
                        className="w-10 h-12 object-cover rounded-lg border border-slate-200 shadow-2xs shrink-0 cursor-zoom-in hover:opacity-90 transition-opacity"
                        title="Klik untuk melihat foto penuh"
                      />
                    ) : (
                      <div className="w-10 h-12 bg-slate-100 rounded-lg border border-slate-200 flex items-center justify-center text-slate-400 shrink-0">
                        <BookOpen className="w-5 h-5 text-slate-400" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <h3 className="font-bold text-slate-900 text-base leading-snug line-clamp-2">
                        {group.title}
                      </h3>
                      {group.author && (
                        <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">
                          {group.author}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Baris Bawah: Status Verifikasi & Tombol Lihat Detail */}
                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                    {isAllVerified ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Semua Terverifikasi ({group.verifiedCount}/{group.totalCopies})
                      </span>
                    ) : isNoneVerified ? (
                      <span className="inline-flex items-center gap-1 text-slate-400">
                        <Clock className="w-3.5 h-3.5" /> Belum Dicek (0/{group.totalCopies})
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                        <Clock className="w-3.5 h-3.5" /> {group.verifiedCount}/{group.totalCopies} Terverifikasi
                      </span>
                    )}

                    <span className="text-primary-600 font-bold flex items-center gap-0.5">
                      Detail <ChevronRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* ========================================================= */}
      {/* MODAL DETAIL: FOTO TAMPIL DI SETIAP EKSEMPLAR & QR DISEMBUNYIKAN */}
      {/* ========================================================= */}
      <AnimatePresence>
        {selectedGroup && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-end sm:items-center justify-center p-0 sm:p-4">
            <motion.div
              initial={{ y: '100%', opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: '100%', opacity: 0 }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              className="w-full max-w-xl bg-white rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
            >
              {/* Header Modal */}
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <Layers className="w-5 h-5 text-primary-600" />
                  <h2 className="font-bold text-slate-900 text-lg">Detail Buku &amp; Eksemplar</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedGroup(null)}
                  className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Ringkasan Judul Buku (Foto Utama Dihapus, Dipindah ke Setiap Eksemplar) */}
              <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-1.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                    <Copy className="w-3 h-3" />
                    Total {selectedGroup.totalCopies} Eksemplar Fisik
                  </span>

                  <span className="text-xs font-semibold text-slate-700 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-slate-400" />
                    Lokasi Rak: <strong className="text-slate-900">{selectedGroup.shelfCode || '-'}</strong>
                  </span>
                </div>

                <h3 className="font-bold text-slate-900 text-lg leading-snug">
                  {selectedGroup.title}
                </h3>

                {selectedGroup.author && (
                  <p className="text-xs text-slate-500 font-medium">
                    Pengarang: <span className="text-slate-700 font-semibold">{selectedGroup.author}</span>
                  </p>
                )}
              </div>

              {/* Daftar Fisik Setiap Eksemplar Lengkap dengan Fotonya Masing-Masing */}
              <div className="space-y-3">
                <div className="flex items-center justify-between px-1">
                  <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                    Daftar Fisik Eksemplar ({selectedGroup.copies.length})
                  </h4>
                  <span className="text-[11px] text-slate-500">
                    Foto tersimpan online per eksemplar
                  </span>
                </div>

                <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
                  {selectedGroup.copies.map((copy, idx) => {
                    const latestLog = copy.scanLogs?.[0];
                    const isDamaged = copy.condition === 'RUSAK_RINGAN' || copy.condition === 'RUSAK_BERAT';
                    const damageNote = latestLog?.notes || copy.notes || '';

                    return (
                      <div
                        key={copy.id || idx}
                        className="p-3.5 bg-white border border-slate-200 rounded-2xl flex gap-3.5 items-start shadow-xs hover:border-slate-300 transition-all"
                      >
                        {/* Foto Fisik Spesifik Eksemplar Ini (Bisa Diakses Online) */}
                        <div className="relative group/photo shrink-0">
                          {copy.imageUrl || copy.photo ? (
                            <img
                              src={getFullImageUrl(copy.imageUrl || copy.photo)}
                              alt={`Eksemplar #${idx + 1}`}
                              onClick={() =>
                                setPreviewImageModal({
                                  url: getFullImageUrl(copy.imageUrl || copy.photo),
                                  title: `${selectedGroup.title} (Eksemplar #${idx + 1})`,
                                  condition: copy.condition,
                                })
                              }
                              className="w-16 h-20 sm:w-18 sm:h-24 object-cover rounded-xl border border-slate-200 shadow-2xs cursor-zoom-in hover:opacity-90 transition-opacity"
                              title="Klik untuk melihat foto penuh"
                            />
                          ) : (
                            <div className="w-16 h-20 sm:w-18 sm:h-24 bg-slate-100 rounded-xl border-2 border-dashed border-slate-300 flex flex-col items-center justify-center text-slate-400 p-1 text-center">
                              <ImageIcon className="w-5 h-5 text-slate-300 mb-0.5" />
                              <span className="text-[9px] font-semibold text-slate-400">Belum ada foto</span>
                            </div>
                          )}

                          {/* Tombol Ambil / Ganti Foto Eksemplar Ini */}
                          <button
                            type="button"
                            onClick={() => setPhotoChoiceCopyId(copy.id)}
                            className="absolute -bottom-1 -right-1 p-1.5 bg-primary-600 hover:bg-primary-700 text-white rounded-lg shadow-sm transition-colors cursor-pointer"
                            title="Ambil / Ganti Foto Eksemplar Ini"
                          >
                            <Camera className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {/* Rincian Status Eksemplar (KODE UNIK QR DISEMBUNYIKAN) */}
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <span className="text-xs font-bold text-slate-900 bg-slate-100 px-2.5 py-0.5 rounded-lg border border-slate-200">
                              Eksemplar #{idx + 1}
                            </span>
                            {renderConditionBadge(copy.condition)}
                          </div>

                          <div className="pt-0.5">
                            {copy.isVerified ? (
                              <p className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                                <CheckCircle2 className="w-3.5 h-3.5" /> Terverifikasi
                              </p>
                            ) : (
                              <p className="inline-flex items-center gap-1 text-xs font-medium text-slate-400">
                                <Clock className="w-3.5 h-3.5" /> Belum Dicek
                              </p>
                            )}
                          </div>

                          {/* Tampilkan Pesan Catatan Kerusakan Jika Buku Rusak Ringan atau Rusak Berat */}
                          {isDamaged && damageNote && (
                            <div
                              className={`p-2.5 rounded-xl border text-xs space-y-1 ${
                                copy.condition === 'RUSAK_BERAT'
                                  ? 'bg-red-50/90 border-red-200 text-red-900'
                                  : 'bg-amber-50/90 border-amber-200 text-amber-900'
                              }`}
                            >
                              <div className="flex items-center gap-1.5 font-bold">
                                <AlertTriangle
                                  className={`w-3.5 h-3.5 shrink-0 ${
                                    copy.condition === 'RUSAK_BERAT' ? 'text-red-600' : 'text-amber-600'
                                  }`}
                                />
                                <span>Catatan Kerusakan:</span>
                              </div>
                              <p className="text-[11px] leading-relaxed pl-5 whitespace-pre-wrap">
                                {damageNote}
                              </p>
                            </div>
                          )}

                          {/* Catatan Tambahan Jika Kondisi Baik */}
                          {!isDamaged && damageNote && (
                            <div className="p-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700">
                              <span className="font-semibold text-slate-900">Catatan:</span> {damageNote}
                            </div>
                          )}

                          {latestLog && (
                            <p className="text-[11px] text-slate-500 pt-1 border-t border-slate-100">
                              Di-scan: <strong className="text-slate-700">{latestLog.user?.name || 'Petugas'}</strong>{' '}
                              ({latestLog.scannedAt ? new Date(latestLog.scannedAt).toLocaleDateString('id-ID') : '-'})
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedGroup(null)}
                  className="w-full py-3 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-xl transition-colors cursor-pointer text-sm"
                >
                  Tutup Detail
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ========================================================= */}
      {/* MODAL / LIGHTBOX PRATINJAU FOTO BUKU PENUH */}
      {/* ========================================================= */}
      <AnimatePresence>
        {previewImageModal && (
          <div
            className="fixed inset-0 z-[70] bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setPreviewImageModal(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl border border-slate-200"
            >
              <div className="flex items-center justify-between p-4 border-b border-slate-100">
                <div className="min-w-0 pr-2">
                  <h3 className="font-bold text-slate-900 text-sm truncate">
                    {previewImageModal.title}
                  </h3>
                  <div className="mt-1">
                    {renderConditionBadge(previewImageModal.condition)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewImageModal(null)}
                  className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="bg-slate-900 flex items-center justify-center p-2 max-h-[70vh] overflow-hidden">
                <img
                  src={previewImageModal.url}
                  alt={previewImageModal.title}
                  className="max-h-[68vh] w-auto max-w-full object-contain rounded-xl"
                />
              </div>

              <div className="p-3 bg-slate-50 border-t border-slate-100 flex justify-end">
                <button
                  type="button"
                  onClick={() => setPreviewImageModal(null)}
                  className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer"
                >
                  Tutup Pratinjau
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal Pilihan Sumber Foto (Kamera Langsung vs File) */}
      <AnimatePresence>
        {photoChoiceCopyId && (
          <div
            className="fixed inset-0 z-[65] bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setPhotoChoiceCopyId(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-3xl max-w-xs w-full p-5 space-y-4 shadow-2xl border border-slate-200"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <h3 className="font-bold text-sm text-slate-900">Pilih Sumber Foto</h3>
                <button
                  type="button"
                  onClick={() => setPhotoChoiceCopyId(null)}
                  className="p-1 rounded-full text-slate-400 hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    const id = photoChoiceCopyId;
                    setPhotoChoiceCopyId(null);
                    setCameraCaptureCopyId(id);
                  }}
                  className="w-full py-3 px-4 bg-primary-600 hover:bg-primary-700 text-white rounded-xl flex items-center justify-center gap-2 text-xs font-bold transition-colors cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                  <span>Buka Kamera Langsung</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const id = photoChoiceCopyId;
                    setPhotoChoiceCopyId(null);
                    setUploadingCopyId(id);
                    copyFileInputRef.current?.click();
                  }}
                  className="w-full py-3 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl flex items-center justify-center gap-2 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <ImageIcon className="w-4 h-4 text-slate-500" />
                  <span>Pilih dari Galeri / File</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal Kamera Langsung */}
      <CameraCaptureModal
        isOpen={Boolean(cameraCaptureCopyId)}
        onClose={() => setCameraCaptureCopyId(null)}
        onCapture={async (file) => {
          const targetId = cameraCaptureCopyId;
          setCameraCaptureCopyId(null);
          if (targetId && file) {
            await uploadCopyFile(file, targetId);
          }
        }}
      />
    </div>
  );
}
