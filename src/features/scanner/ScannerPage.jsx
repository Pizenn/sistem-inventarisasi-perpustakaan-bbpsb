import { useState, useEffect, useMemo, useRef } from 'react';
import { Scanner } from '@yudiel/react-qr-scanner';
import { motion, AnimatePresence } from 'framer-motion';
import {
  CheckCircle2,
  AlertTriangle,
  Keyboard,
  LogOut,
  BookPlus,
  Loader2,
  X,
  Zap,
  ZapOff,
  Camera,
  Image as ImageIcon,
  Copy,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useScanSession } from '@/context/SessionContext';
import SessionGate from './SessionGate';
import api from '@/services/api';
import { getFullImageUrl } from '@/utils/imageUrl';
import { compressImageToTargetSize } from '@/utils/imageCompressor';
import CameraCaptureModal from '@/components/CameraCaptureModal';

// AudioContext singleton untuk mencegah limit instance audio browser
let sharedAudioCtx = null;
const playBeep = () => {
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
      sharedAudioCtx = new AudioContextClass();
    }
    if (sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume();
    }
    const osc = sharedAudioCtx.createOscillator();
    const gain = sharedAudioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, sharedAudioCtx.currentTime);
    gain.gain.setValueAtTime(0.15, sharedAudioCtx.currentTime);
    osc.connect(gain);
    gain.connect(sharedAudioCtx.destination);
    osc.start();
    osc.stop(sharedAudioCtx.currentTime + 0.12);
  } catch {
    // Abaikan jika browser memblokir audio otomatis
  }
};

export default function ScannerPage() {
  const { activeSession, leaveSession } = useScanSession();

  const [paused, setPaused] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const [showManual, setShowManual] = useState(false);
  const [processing, setProcessing] = useState(false);

  // State Flash Kamera & Zoom untuk memudahkan scan QR berukuran kecil
  const [isTorchOn, setIsTorchOn] = useState(false);
  const [zoomLevel, setZoomLevel] = useState(1);

  // State hasil scan
  const [scanResult, setScanResult] = useState(null); // { status: 'FOUND' | 'NEW' | 'DUPLICATE' | 'ERROR', data, qrCode, message }
  const [condition, setCondition] = useState('BAIK');
  const [notes, setNotes] = useState('');

  // State upload foto verifikasi buku lama (FOUND)
  const [existingImageFile, setExistingImageFile] = useState(null);
  const [existingImagePreview, setExistingImagePreview] = useState('');
  const existingFileInputRef = useRef(null);

  // State pendaftaran buku baru (Judul, Pengarang, Rak, Kondisi, Catatan, dan Foto)
  const [newBookForm, setNewBookForm] = useState({
    title: '',
    author: '',
    shelfCode: '',
    condition: 'BAIK',
    notes: '',
  });
  const [newImageFile, setNewImageFile] = useState(null);
  const [newImagePreview, setNewImagePreview] = useState('');
  const [isTitleDropdownOpen, setIsTitleDropdownOpen] = useState(false);
  const [selectedExistingTitle, setSelectedExistingTitle] = useState(null);
  const [isNewConfirmed, setIsNewConfirmed] = useState(false);

  // State Modal Kamera Langsung
  const [cameraModalTarget, setCameraModalTarget] = useState(null); // 'NEW' | 'EXISTING' | null

  // Cache data buku dari server untuk auto-complete eksemplar
  const [catalogBooks, setCatalogBooks] = useState([]);
  const fileInputRef = useRef(null);

  // Muat data buku untuk katalog eksemplar
  useEffect(() => {
    const loadCatalog = async () => {
      try {
        const res = await api.get('/books');
        const list = Array.isArray(res.data) ? res.data : res.data?.data || [];
        setCatalogBooks(list);
      } catch {
        // Fallback jika backend offline
      }
    };
    loadCatalog();
  }, []);

  // Hitung judul unik beserta jumlah eksemplar yang sudah terdaftar
  const uniqueTitles = useMemo(() => {
    const map = new Map();
    catalogBooks.forEach((b) => {
      const key = (b.title || '').trim().toLowerCase();
      if (!key) return;
      const photoUrl = b.imageUrl || b.photo || '';
      if (!map.has(key)) {
        map.set(key, {
          title: b.title,
          author: b.author || '',
          shelfCode: b.shelfCode || '',
          photo: photoUrl,
          imageUrl: b.imageUrl || '',
          count: 1,
        });
      } else {
        const item = map.get(key);
        item.count += 1;
        if (!item.photo && photoUrl) item.photo = photoUrl;
        if (!item.imageUrl && b.imageUrl) item.imageUrl = b.imageUrl;
        if (!item.shelfCode && b.shelfCode) item.shelfCode = b.shelfCode;
        if (!item.author && b.author) item.author = b.author;
      }
    });
    return Array.from(map.values());
  }, [catalogBooks]);

  // Filter pencarian judul otomatis saat mengetik judul buku
  const searchMatches = useMemo(() => {
    const query = (newBookForm.title || '').trim().toLowerCase();
    if (!query) return [];
    return uniqueTitles.filter((item) =>
      item.title.toLowerCase().includes(query) ||
      (item.shelfCode && item.shelfCode.toLowerCase().includes(query))
    );
  }, [uniqueTitles, newBookForm.title]);

  // Hitung jumlah eksemplar terdaftar untuk buku yang ditemukan
  const foundBookCopies = useMemo(() => {
    if (!scanResult?.data?.title) return 1;
    const titleKey = scanResult.data.title.trim().toLowerCase();
    const match = uniqueTitles.find((item) => item.title.toLowerCase() === titleKey);
    return match ? match.count : 1;
  }, [scanResult, uniqueTitles]);

  // Kontrol lampu senter / flash HP
  const toggleTorch = async () => {
    const nextState = !isTorchOn;
    try {
      const video = document.querySelector('video');
      const track = video?.srcObject?.getVideoTracks?.()[0];
      if (track) {
        const caps = track.getCapabilities ? track.getCapabilities() : {};
        if (caps.torch) {
          await track.applyConstraints({
            advanced: [{ torch: nextState }],
          });
          setIsTorchOn(nextState);
          return;
        }
      }
      // Jika browser belum expose getCapabilities tapi torch didukung
      setIsTorchOn(nextState);
    } catch {
      alert('Lampu flash kamera tidak didukung atau dibatasi oleh browser ini.');
    }
  };

  // Kontrol Zoom Kamera
  const changeZoom = async (level) => {
    setZoomLevel(level);
    try {
      const video = document.querySelector('video');
      const track = video?.srcObject?.getVideoTracks?.()[0];
      if (track) {
        const caps = track.getCapabilities ? track.getCapabilities() : {};
        if (caps.zoom) {
          await track.applyConstraints({
            advanced: [{ zoom: level }],
          });
        }
      }
    } catch {
      // Abaikan jika tidak didukung
    }
  };

  // Handler upload foto buku baru (NEW) - auto-kompresi ke <= 250 KB
  const handleNewPhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const compressed = await compressImageToTargetSize(file, 250);
      setNewImageFile(compressed);
      const previewUrl = URL.createObjectURL(compressed);
      setNewImagePreview(previewUrl);
    } catch {
      alert('Gagal memproses dan mengompresi gambar.');
    }
  };

  // Handler upload foto verifikasi buku lama (FOUND) - auto-kompresi ke <= 250 KB
  const handleExistingPhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const compressed = await compressImageToTargetSize(file, 250);
      setExistingImageFile(compressed);
      const previewUrl = URL.createObjectURL(compressed);
      setExistingImagePreview(previewUrl);
    } catch {
      alert('Gagal memproses dan mengompresi gambar.');
    }
  };

  // Pilih judul dari koleksi yang sudah ada (Eksemplar baru)
  const handleSelectExistingTitle = (item) => {
    setNewBookForm((prev) => ({
      ...prev,
      title: item.title,
      author: item.author || prev.author,
      shelfCode: item.shelfCode || prev.shelfCode,
    }));
    setSelectedExistingTitle(item);
    setIsNewConfirmed(false);
    setIsTitleDropdownOpen(false);
  };

  const handleDetectedCode = async (rawCode) => {
    if (!rawCode || paused || processing) return;
    const cleanCode = String(rawCode).trim();
    if (!cleanCode) return;

    playBeep();
    setPaused(true);
    setProcessing(true);

    try {
      const res = await api.post('/books/check-qr', {
        qrCode: cleanCode,
        sessionId: activeSession.id,
      });

      if (res.data.alreadyScannedInSession) {
        setScanResult({
          status: 'DUPLICATE',
          qrCode: cleanCode,
          data: res.data.book,
          message: res.data.message || 'Buku ini sudah di-scan dalam sesi yang sedang berlangsung.',
        });
      } else if (res.data.exists) {
        const bookData = res.data.book;
        const prevNote = bookData?.scanLogs?.[0]?.notes || '';
        setCondition(bookData?.condition || 'BAIK');
        setNotes(prevNote);
        setExistingImageFile(null);
        setExistingImagePreview('');
        setScanResult({
          status: 'FOUND',
          qrCode: cleanCode,
          data: bookData,
        });
      } else {
        // Reset form pendaftaran
        setNewBookForm({
          title: '',
          author: '',
          shelfCode: '',
          condition: 'BAIK',
          notes: '',
        });
        setNewImageFile(null);
        setNewImagePreview('');
        setSelectedExistingTitle(null);
        setIsNewConfirmed(false);
        setIsTitleDropdownOpen(false);

        setScanResult({
          status: 'NEW',
          qrCode: cleanCode,
        });
      }
    } catch (err) {
      if (err.response?.data?.sessionClosed) {
        alert('Sesi ini telah ditutup oleh Admin.');
        leaveSession();
        return;
      }
      setScanResult({
        status: 'ERROR',
        qrCode: cleanCode,
        message: err.response?.data?.message || 'Terjadi kesalahan saat memeriksa QR.',
      });
    } finally {
      setProcessing(false);
    }
  };

  const handleConfirmExistingBook = async () => {
    if (!scanResult?.data?.id) return;
    setProcessing(true);
    try {
      const formData = new FormData();
      formData.append('sessionId', activeSession.id);
      formData.append('bookId', scanResult.data.id);
      formData.append('condition', condition);
      if (notes.trim()) {
        formData.append('notes', notes.trim());
      }
      if (existingImageFile) {
        formData.append('image', existingImageFile);
      }

      await api.post('/books/scan-verify', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
      closeModalAndResume();
    } catch (err) {
      alert(err.response?.data?.message || 'Gagal menyimpan verifikasi.');
    } finally {
      setProcessing(false);
    }
  };

  const handleCreateAndVerifyBook = async (e) => {
    e.preventDefault();
    if (!newBookForm.title.trim()) return;
    setProcessing(true);
    try {
      const formData = new FormData();
      formData.append('sessionId', activeSession.id);
      formData.append('qrCode', scanResult.qrCode);
      formData.append('title', newBookForm.title.trim());
      if (newBookForm.author.trim()) {
        formData.append('author', newBookForm.author.trim());
      }
      if (newBookForm.shelfCode.trim()) {
        formData.append('shelfCode', newBookForm.shelfCode.trim());
      }
      formData.append('condition', newBookForm.condition);
      if (newBookForm.notes.trim()) {
        formData.append('notes', newBookForm.notes.trim());
      }
      if (newImageFile) {
        formData.append('image', newImageFile);
      }

      const res = await api.post('/books/scan-register', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      // Tambahkan ke cache lokal katalog buku agar eksemplar berikutnya langsung mengenali
      const createdBook = res.data?.newBook || res.data?.book || {
        id: res.data?.newBook?.id || res.data?.bookId || res.data?.id || scanResult.qrCode,
        title: newBookForm.title.trim(),
        author: newBookForm.author.trim(),
        shelfCode: newBookForm.shelfCode.trim(),
        condition: newBookForm.condition,
        imageUrl: res.data?.newBook?.imageUrl || '',
      };
      setCatalogBooks((prev) => [...prev, createdBook]);

      closeModalAndResume();
    } catch (err) {
      alert(err.response?.data?.message || 'Gagal menyimpan buku baru.');
    } finally {
      setProcessing(false);
    }
  };

  const closeModalAndResume = () => {
    setScanResult(null);
    setManualCode('');
    setExistingImageFile(null);
    setExistingImagePreview('');
    setNewImageFile(null);
    setNewImagePreview('');
    // Beri jeda 600ms sebelum kamera aktif kembali agar tidak langsung re-scan buku yang sama
    setTimeout(() => {
      setPaused(false);
    }, 600);
  };

  // Jika belum gabung sesi, tampilkan SessionGate
  if (!activeSession) {
    return <SessionGate />;
  }

  return (
    <div className="max-w-lg mx-auto space-y-4">
      {/* Bar Info Sesi Aktif */}
      <div className="bg-emerald-50 border border-emerald-200 px-4 py-3 rounded-2xl flex items-center justify-between gap-2 shadow-xs">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold text-emerald-700 uppercase tracking-wider">
            Sesi Aktif • {activeSession.sessionCode}
          </p>
          <p className="text-sm font-bold text-emerald-950 truncate">{activeSession.title}</p>
        </div>
        <button
          onClick={leaveSession}
          className="px-3 py-1.5 rounded-xl bg-white border border-emerald-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5 text-red-500" />
          Ganti Sesi
        </button>
      </div>

      {/* Area Kamera Pemindai QR + Tombol Flash & Zoom */}
      <div className="relative rounded-3xl overflow-hidden bg-slate-950 aspect-square shadow-sm border border-slate-200">
        {!paused && (
          <Scanner
            onScan={(detectedCodes) => {
              if (detectedCodes && detectedCodes.length > 0) {
                handleDetectedCode(detectedCodes[0].rawValue);
              }
            }}
            onError={() => {}}
            constraints={{
              facingMode: 'environment',
              advanced: [
                { focusMode: 'continuous' },
                ...(isTorchOn ? [{ torch: true }] : []),
                ...(zoomLevel > 1 ? [{ zoom: zoomLevel }] : []),
              ],
            }}
            components={{
              audio: false,
              finder: true,
              torch: true,
              zoom: true,
            }}
            styles={{ container: { width: '100%', height: '100%' } }}
          />
        )}

        {/* Toolbar Flashlight & Zoom Cepat (Sangat membantu untuk stiker QR kecil) */}
        <div className="absolute top-3 inset-x-3 flex items-center justify-between z-20 pointer-events-auto">
          {/* Tombol Flashlight / Senter HP */}
          <button
            type="button"
            onClick={toggleTorch}
            className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-md backdrop-blur-md transition-all cursor-pointer ${
              isTorchOn
                ? 'bg-amber-400 text-slate-950 ring-2 ring-amber-300 shadow-amber-400/40'
                : 'bg-slate-900/80 text-white hover:bg-slate-850 border border-white/20'
            }`}
            title="Nyalakan Lampu Flash untuk QR kecil"
          >
            {isTorchOn ? (
              <>
                <Zap className="w-4 h-4 fill-current text-slate-950" />
                <span>Flash ON</span>
              </>
            ) : (
              <>
                <ZapOff className="w-4 h-4 text-slate-300" />
                <span>Flash OFF</span>
              </>
            )}
          </button>

          {/* Pengatur Zoom Cepat (1x, 2x, 3x) untuk QR kecil */}
          <div className="flex items-center gap-1 bg-slate-900/80 backdrop-blur-md p-1 rounded-xl border border-white/20 shadow-md">
            {[1, 2, 3].map((level) => (
              <button
                key={level}
                type="button"
                onClick={() => changeZoom(level)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  zoomLevel === level
                    ? 'bg-primary-600 text-white shadow-xs'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {level}x
              </button>
            ))}
          </div>
        </div>

        {/* Petunjuk QR Kecil di Bagian Bawah Kamera */}
        <div className="absolute bottom-3 inset-x-4 z-20 text-center">
          <p className="inline-block text-[11px] font-medium bg-slate-900/85 backdrop-blur-md text-slate-200 px-3 py-1 rounded-full border border-white/10 shadow-xs">
            💡 QR kecil? Gunakan <strong>Flash</strong> &amp; <strong>Zoom 2x</strong> agar tajam
          </p>
        </div>

        {processing && (
          <div className="absolute inset-0 bg-slate-900/80 z-30 flex flex-col items-center justify-center text-white gap-2">
            <Loader2 className="w-8 h-8 animate-spin text-primary-400" />
            <p className="text-sm font-medium">Memeriksa data buku...</p>
          </div>
        )}
      </div>

      {/* Tombol Toggle Input Manual */}
      <div className="flex justify-center">
        <button
          type="button"
          onClick={() => setShowManual(!showManual)}
          className="text-sm font-medium text-slate-600 hover:text-primary-600 flex items-center gap-2 py-2 px-4 rounded-xl bg-white border border-slate-200 shadow-xs transition-colors cursor-pointer"
        >
          <Keyboard className="w-4 h-4" />
          {showManual ? 'Sembunyikan Input Manual' : 'QR Rusak / Tidak Terbaca? Ketik Manual'}
        </button>
      </div>

      {showManual && (
        <motion.form
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          onSubmit={(e) => {
            e.preventDefault();
            if (!manualCode.trim()) return;
            handleDetectedCode(manualCode.trim());
          }}
          className="flex gap-2 bg-white p-3 rounded-2xl border border-slate-200 shadow-xs"
        >
          <input
            type="text"
            value={manualCode}
            onChange={(e) => setManualCode(e.target.value)}
            placeholder="Ketik kode pada stiker QR..."
            className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-primary-600"
          />
          <button
            type="submit"
            disabled={!manualCode.trim()}
            className="px-4 py-2.5 bg-primary-600 hover:bg-primary-700 disabled:bg-slate-300 text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer"
          >
            Cek
          </button>
        </motion.form>
      )}

      {/* Bottom-Sheet Modal Hasil Scan */}
      <AnimatePresence>
        {scanResult && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-end sm:items-center justify-center p-0 sm:p-4">
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-6 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <span className="text-xs font-mono bg-slate-100 text-slate-700 px-2.5 py-1 rounded-lg font-bold">
                  QR: {scanResult.qrCode}
                </span>
                <button
                  onClick={closeModalAndResume}
                  className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* ========================================================= */}
              {/* KASUS 1: BUKU SUDAH DITEMUKAN DI DATABASE */}
              {/* ========================================================= */}
              {scanResult.status === 'FOUND' && (
                <div className="space-y-4">
                  {/* Foto Buku & Info Utama (Judul, Eksemplar, Rak) */}
                  <div className="flex items-start gap-3 bg-slate-50 p-3.5 rounded-2xl border border-slate-200">
                    {scanResult.data.imageUrl || scanResult.data.photo ? (
                      <img
                        src={getFullImageUrl(scanResult.data.imageUrl || scanResult.data.photo)}
                        alt={scanResult.data.title}
                        className="w-16 h-20 object-cover rounded-xl border border-slate-200 shadow-xs shrink-0"
                      />
                    ) : (
                      <div className="w-16 h-20 bg-white rounded-xl border border-slate-200 flex items-center justify-center text-slate-400 shrink-0">
                        <ImageIcon className="w-6 h-6" />
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 text-emerald-700 text-xs font-semibold mb-1">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Buku Terdaftar</span>
                      </div>
                      <h3 className="font-bold text-slate-900 text-base leading-snug">
                        {scanResult.data.title}
                      </h3>
                      {scanResult.data.author && (
                        <p className="text-xs text-slate-500 mt-0.5">
                          Pengarang: <span className="font-semibold text-slate-700">{scanResult.data.author}</span>
                        </p>
                      )}
                      <p className="text-xs text-slate-600 mt-1 font-medium">
                        Lokasi Rak:{' '}
                        <span className="font-bold text-slate-900">
                          {scanResult.data.shelfCode || '-'}
                        </span>
                      </p>
                      <div className="mt-2">
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                          <Copy className="w-3 h-3" />
                          Total {foundBookCopies} Eksemplar Terdaftar
                        </span>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Kondisi Fisik Buku Saat Ini
                    </label>
                    <select
                      value={condition}
                      onChange={(e) => setCondition(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary-600 font-medium"
                    >
                      <option value="BAIK">Baik / Layak</option>
                      <option value="RUSAK_RINGAN">Rusak Ringan (Sampul / Halaman)</option>
                      <option value="RUSAK_BERAT">Rusak Berat (Perlu Perbaikan)</option>
                    </select>
                  </div>

                  {/* Catatan Kerusakan — Muncul jika buku rusak */}
                  {(condition === 'RUSAK_RINGAN' || condition === 'RUSAK_BERAT') && (
                    <div className="animate-in fade-in slide-in-from-top-2 duration-200">
                      <label className="block text-xs font-semibold mb-1">
                        <span className={condition === 'RUSAK_BERAT' ? 'text-red-700' : 'text-amber-700'}>
                          ⚠️ Keterangan Kerusakan{condition === 'RUSAK_BERAT' ? ' *' : ' (Opsional)'}
                        </span>
                      </label>
                      <textarea
                        rows={2}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder={
                          condition === 'RUSAK_BERAT'
                            ? 'Contoh: Halaman robek, sampul rusak parah...'
                            : 'Contoh: Sampul sedikit kusam, halaman 5 sobek...'
                        }
                        className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 resize-none ${
                          condition === 'RUSAK_BERAT'
                            ? 'border-red-300 focus:ring-red-500 bg-red-50/30'
                            : 'border-amber-300 focus:ring-amber-500 bg-amber-50/30'
                        }`}
                      />
                    </div>
                  )}

                  {/* Catatan Tambahan — Hanya tampil jika kondisi BAIK */}
                  {condition === 'BAIK' && (
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Catatan Tambahan (Opsional)
                      </label>
                      <input
                        type="text"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Contoh: Pindah ke rak B2"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-primary-600"
                      />
                    </div>
                  )}

                  {/* Field Upload / Pembaruan Foto Buku untuk Verifikasi Buku Lama */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Foto Buku / Bukti Kondisi (Opsional)
                    </label>
                    <input
                      type="file"
                      accept="image/*"
                      ref={existingFileInputRef}
                      onChange={handleExistingPhotoUpload}
                      className="hidden"
                    />

                    {existingImagePreview ? (
                      <div className="flex items-center gap-3 p-2.5 bg-slate-50 border border-slate-200 rounded-xl">
                        <img
                          src={existingImagePreview}
                          alt="Pratinjau Foto"
                          className="w-14 h-16 object-cover rounded-lg border border-slate-300 shadow-xs"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold text-slate-800">Foto Baru Terpilih</p>
                          <p className="text-[11px] text-slate-500">Akan memperbarui foto buku</p>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setCameraModalTarget('EXISTING')}
                            className="p-2 text-slate-600 hover:text-primary-600 hover:bg-white rounded-lg transition-colors cursor-pointer"
                            title="Buka Kamera Ulang"
                          >
                            <Camera className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => existingFileInputRef.current?.click()}
                            className="p-2 text-slate-600 hover:text-primary-600 hover:bg-white rounded-lg transition-colors cursor-pointer"
                            title="Ganti dari Galeri"
                          >
                            <ImageIcon className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setExistingImageFile(null);
                              setExistingImagePreview('');
                            }}
                            className="p-2 text-red-500 hover:text-red-700 hover:bg-white rounded-lg transition-colors cursor-pointer"
                            title="Hapus Pilihan Foto"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setCameraModalTarget('EXISTING')}
                          className="py-2.5 px-3 border border-primary-500 bg-primary-50/70 hover:bg-primary-100/70 text-primary-700 rounded-xl flex items-center justify-center gap-2 text-xs font-bold transition-all cursor-pointer shadow-2xs"
                        >
                          <Camera className="w-4 h-4" />
                          <span>Buka Kamera</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => existingFileInputRef.current?.click()}
                          className="py-2.5 px-3 border border-slate-300 hover:border-slate-400 bg-white hover:bg-slate-50 text-slate-700 rounded-xl flex items-center justify-center gap-2 text-xs font-semibold transition-all cursor-pointer"
                        >
                          <ImageIcon className="w-4 h-4 text-slate-500" />
                          <span>Pilih Galeri</span>
                        </button>
                      </div>
                    )}
                  </div>

                  <button
                    onClick={handleConfirmExistingBook}
                    disabled={processing}
                    className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white font-semibold rounded-xl shadow-sm transition-colors cursor-pointer"
                  >
                    {processing ? 'Menyimpan...' : 'Konfirmasi & Simpan Verifikasi'}
                  </button>
                </div>
              )}

              {/* ========================================================= */}
              {/* KASUS 2: QR BARU -> AUTO SEARCH JUDUL BUKU */}
              {/* ========================================================= */}
              {scanResult.status === 'NEW' && (
                <form onSubmit={handleCreateAndVerifyBook} className="space-y-4">
                  <div className="flex items-center gap-2.5 text-primary-700 bg-primary-50 p-3 rounded-xl border border-primary-100">
                    <BookPlus className="w-5 h-5 shrink-0" />
                    <p className="text-xs font-medium leading-relaxed">
                      QR baru terdeteksi. Ketik judul buku di bawah untuk mencari di koleksi katalog atau daftarkan sebagai judul baru.
                    </p>
                  </div>

                  {/* Input Judul Buku Tunggal dengan Auto Searching & Opsi Judul Baru */}
                  <div className="relative space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-700">
                      Judul Buku *
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        required
                        value={newBookForm.title}
                        onChange={(e) => {
                          const val = e.target.value;
                          setNewBookForm((prev) => ({ ...prev, title: val }));
                          setSelectedExistingTitle(null);
                          setIsNewConfirmed(false);
                          setIsTitleDropdownOpen(val.trim().length > 0);
                        }}
                        onFocus={() => {
                          if (newBookForm.title.trim().length > 0 && !selectedExistingTitle && !isNewConfirmed) {
                            setIsTitleDropdownOpen(true);
                          }
                        }}
                        placeholder="Ketik judul buku..."
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-primary-600 font-medium pr-9"
                      />
                      {newBookForm.title && (
                        <button
                          type="button"
                          onClick={() => {
                            setNewBookForm((prev) => ({ ...prev, title: '' }));
                            setSelectedExistingTitle(null);
                            setIsNewConfirmed(false);
                            setIsTitleDropdownOpen(false);
                          }}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    {/* Indikator Konfirmasi Eksemplar Tambahan */}
                    {selectedExistingTitle && (
                      <div className="flex items-center justify-between p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs">
                        <div className="flex items-center gap-1.5 text-emerald-800 font-semibold min-w-0">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                          <span className="truncate">
                            Terhubung: <strong>Eksemplar ke-{selectedExistingTitle.count + 1}</strong>
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedExistingTitle(null);
                            setIsTitleDropdownOpen(true);
                          }}
                          className="text-[11px] text-emerald-700 hover:text-emerald-900 underline font-bold cursor-pointer shrink-0 ml-2"
                        >
                          Ganti
                        </button>
                      </div>
                    )}

                    {/* Indikator Konfirmasi Judul Baru */}
                    {isNewConfirmed && (
                      <div className="flex items-center justify-between p-2.5 bg-indigo-50 border border-indigo-200 rounded-xl text-xs">
                        <div className="flex items-center gap-1.5 text-indigo-800 font-semibold min-w-0">
                          <Sparkles className="w-4 h-4 text-indigo-600 shrink-0" />
                          <span className="truncate">
                            Didaftarkan sebagai <strong>Judul Baru</strong> (Eksemplar ke-1)
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setIsNewConfirmed(false);
                            setIsTitleDropdownOpen(true);
                          }}
                          className="text-[11px] text-indigo-700 hover:text-indigo-900 underline font-bold cursor-pointer shrink-0 ml-2"
                        >
                          Ubah
                        </button>
                      </div>
                    )}

                    {/* Autocomplete Dropdown List */}
                    {isTitleDropdownOpen && newBookForm.title.trim().length > 0 && (
                      <div className="absolute top-full left-0 right-0 z-30 mt-1 bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden max-h-56 overflow-y-auto">
                        {searchMatches.length > 0 ? (
                          <div className="p-1.5 space-y-1">
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-2.5 py-1">
                              Buku Sudah Ada ({searchMatches.length}) - Klik untuk tambah eksemplar:
                            </p>
                            {searchMatches.map((item) => (
                              <button
                                key={item.title}
                                type="button"
                                onClick={() => handleSelectExistingTitle(item)}
                                className="w-full text-left p-2.5 rounded-xl hover:bg-primary-50 transition-colors flex items-center justify-between gap-2 border border-transparent hover:border-primary-200 cursor-pointer"
                              >
                                <div className="min-w-0 flex-1">
                                  <p className="text-xs font-bold text-slate-800 truncate">
                                    {item.title}
                                  </p>
                                  <p className="text-[11px] text-slate-500">
                                    Lokasi Rak: <span className="font-semibold text-slate-700">{item.shelfCode || '-'}</span>
                                  </p>
                                </div>
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 shrink-0">
                                  <Copy className="w-3 h-3" />
                                  {item.count} Eksemplar
                                </span>
                              </button>
                            ))}
                          </div>
                        ) : (
                          <div className="p-3 text-center text-xs text-slate-500">
                            Tidak ditemukan buku dengan judul &quot;{newBookForm.title.trim()}&quot; di katalog.
                          </div>
                        )}

                        {/* Opsi Daftarkan sebagai Judul Baru */}
                        <div className="p-1.5 border-t border-slate-100 bg-slate-50/70">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedExistingTitle(null);
                              setIsNewConfirmed(true);
                              setIsTitleDropdownOpen(false);
                            }}
                            className="w-full text-left p-2.5 rounded-xl bg-white hover:bg-indigo-50 border border-slate-200 hover:border-indigo-300 text-xs font-bold text-indigo-700 transition-colors flex items-center gap-2 cursor-pointer shadow-2xs"
                          >
                            <Sparkles className="w-4 h-4 text-indigo-600 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="truncate">
                                ➕ Daftarkan sebagai Judul Baru: &quot;{newBookForm.title.trim()}&quot;
                              </p>
                              <p className="text-[10px] font-normal text-slate-500">
                                Klik di sini jika ini judul baru yang belum pernah ada
                              </p>
                            </div>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Field Kode Rak */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Pengarang / Penulis
                    </label>
                    <input
                      type="text"
                      value={newBookForm.author}
                      onChange={(e) =>
                        setNewBookForm({ ...newBookForm, author: e.target.value })
                      }
                      placeholder="Nama pengarang buku (opsional)"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-primary-600"
                    />
                  </div>

                  {/* Field Kode Rak */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Kode Rak Buku
                    </label>
                    <input
                      type="text"
                      value={newBookForm.shelfCode}
                      onChange={(e) =>
                        setNewBookForm({ ...newBookForm, shelfCode: e.target.value })
                      }
                      placeholder="Cth: R-04"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-primary-600"
                    />
                  </div>

                  {/* Field Kondisi Fisik Buku */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Kondisi Fisik Eksemplar Ini
                    </label>
                    <select
                      value={newBookForm.condition}
                      onChange={(e) =>
                        setNewBookForm({ ...newBookForm, condition: e.target.value })
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary-600 font-medium"
                    >
                      <option value="BAIK">Baik / Layak</option>
                      <option value="RUSAK_RINGAN">Rusak Ringan</option>
                      <option value="RUSAK_BERAT">Rusak Berat</option>
                    </select>
                  </div>

                  {/* Catatan Kerusakan — Muncul jika buku rusak */}
                  {(newBookForm.condition === 'RUSAK_RINGAN' || newBookForm.condition === 'RUSAK_BERAT') && (
                    <div className="animate-in fade-in slide-in-from-top-2 duration-200">
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        <span className={newBookForm.condition === 'RUSAK_BERAT' ? 'text-red-700' : 'text-amber-700'}>
                          ⚠️ Keterangan Kerusakan{newBookForm.condition === 'RUSAK_BERAT' ? ' *' : ' (Opsional)'}
                        </span>
                      </label>
                      <textarea
                        rows={2}
                        value={newBookForm.notes}
                        onChange={(e) => setNewBookForm({ ...newBookForm, notes: e.target.value })}
                        placeholder={
                          newBookForm.condition === 'RUSAK_BERAT'
                            ? 'Contoh: Halaman robek, sampul rusak parah...'
                            : 'Contoh: Sampul sedikit kusam, halaman 5 sobek...'
                        }
                        className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 resize-none ${
                          newBookForm.condition === 'RUSAK_BERAT'
                            ? 'border-red-300 focus:ring-red-500 bg-red-50/30'
                            : 'border-amber-300 focus:ring-amber-500 bg-amber-50/30'
                        }`}
                      />
                    </div>
                  )}

                  {/* Field Foto Buku (Ambil Foto Kamera HP atau Unggah) */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Foto Buku / Bukti Kondisi (Opsional)
                    </label>
                    <input
                      type="file"
                      accept="image/*"
                      ref={fileInputRef}
                      onChange={handleNewPhotoUpload}
                      className="hidden"
                    />

                    {newImagePreview ? (
                      <div className="flex items-center gap-3 p-2.5 bg-slate-50 border border-slate-200 rounded-xl">
                        <img
                          src={newImagePreview}
                          alt="Pratinjau Buku"
                          className="w-14 h-16 object-cover rounded-lg border border-slate-300 shadow-xs"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold text-slate-800">Foto Siap Disimpan</p>
                          <p className="text-[11px] text-slate-500">Akan diunggah ke server lokal</p>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setCameraModalTarget('NEW')}
                            className="p-2 text-slate-600 hover:text-primary-600 hover:bg-white rounded-lg transition-colors cursor-pointer"
                            title="Buka Kamera Ulang"
                          >
                            <Camera className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="p-2 text-slate-600 hover:text-primary-600 hover:bg-white rounded-lg transition-colors cursor-pointer"
                            title="Ganti dari Galeri"
                          >
                            <ImageIcon className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setNewImageFile(null);
                              setNewImagePreview('');
                            }}
                            className="p-2 text-red-500 hover:text-red-700 hover:bg-white rounded-lg transition-colors cursor-pointer"
                            title="Hapus Foto"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setCameraModalTarget('NEW')}
                          className="py-3 px-3 border border-primary-500 bg-primary-50/70 hover:bg-primary-100/70 text-primary-700 rounded-xl flex items-center justify-center gap-2 text-xs font-bold transition-all cursor-pointer shadow-2xs"
                        >
                          <Camera className="w-4 h-4" />
                          <span>Buka Kamera</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="py-3 px-3 border border-slate-300 hover:border-slate-400 bg-white hover:bg-slate-50 text-slate-700 rounded-xl flex items-center justify-center gap-2 text-xs font-semibold transition-all cursor-pointer"
                        >
                          <ImageIcon className="w-4 h-4 text-slate-500" />
                          <span>Pilih Galeri</span>
                        </button>
                      </div>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={processing || !newBookForm.title.trim()}
                    className="w-full py-3.5 bg-primary-600 hover:bg-primary-700 disabled:bg-slate-300 text-white font-semibold rounded-xl shadow-sm transition-colors cursor-pointer mt-2"
                  >
                    {processing ? 'Menyimpan...' : 'Simpan & Verifikasi Eksemplar'}
                  </button>
                </form>
              )}

              {/* ========================================================= */}
              {/* KASUS 3: BUKU SUDAH DI-SCAN DI SESI INI */}
              {/* ========================================================= */}
              {scanResult.status === 'DUPLICATE' && (
                <div className="space-y-4 text-center py-2">
                  <div className="w-12 h-12 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center mx-auto">
                    <AlertTriangle className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900">Buku Sudah Terdata di Sesi Ini</h3>
                    <p className="text-sm text-slate-600 mt-1">{scanResult.message}</p>
                  </div>
                  <button
                    onClick={closeModalAndResume}
                    className="w-full py-3 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-xl transition-colors cursor-pointer"
                  >
                    Lanjut Scan Buku Berikutnya
                  </button>
                </div>
              )}

              {/* ========================================================= */}
              {/* KASUS 4: ERROR */}
              {/* ========================================================= */}
              {scanResult.status === 'ERROR' && (
                <div className="space-y-4 text-center py-2">
                  <p className="text-sm text-red-600 font-medium">{scanResult.message}</p>
                  <button
                    onClick={closeModalAndResume}
                    className="w-full py-3 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-xl transition-colors cursor-pointer"
                  >
                    Coba Lagi
                  </button>
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal Kamera Langsung untuk Mengambil Foto Realtime */}
      <CameraCaptureModal
        isOpen={Boolean(cameraModalTarget)}
        onClose={() => setCameraModalTarget(null)}
        onCapture={(file, previewUrl) => {
          if (cameraModalTarget === 'NEW') {
            setNewImageFile(file);
            setNewImagePreview(previewUrl);
          } else if (cameraModalTarget === 'EXISTING') {
            setExistingImageFile(file);
            setExistingImagePreview(previewUrl);
          }
          setCameraModalTarget(null);
        }}
      />
    </div>
  );
}
