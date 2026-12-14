import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { CalendarClock, KeyRound, ArrowRight, Loader2, RefreshCw, Info } from 'lucide-react';
import { useScanSession } from '@/context/SessionContext';
import api from '@/services/api';

export default function SessionGate() {
  const { joinSession } = useScanSession();
  const [openSessions, setOpenSessions] = useState([]);
  const [sessionCode, setSessionCode] = useState('');
  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState('');
  const [refreshIndex, setRefreshIndex] = useState(0);

  useEffect(() => {
    let isMounted = true;
    const fetchActiveSessions = async () => {
      try {
        const res = await api.get('/sessions/active');
        if (isMounted) {
          setOpenSessions(Array.isArray(res.data) ? res.data : res.data?.data || []);
        }
      } catch {
        if (isMounted) {
          setError('Gagal memuat daftar sesi aktif dari server.');
          setOpenSessions([]);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchActiveSessions();
    return () => {
      isMounted = false;
    };
  }, [refreshIndex]);

  const handleJoinByCode = async (e) => {
    e.preventDefault();
    if (!sessionCode.trim()) return;
    await processJoin(sessionCode.trim().toUpperCase());
  };

  const processJoin = async (code) => {
    setJoining(true);
    setError('');
    try {
      const res = await api.post('/sessions/join', { sessionCode: code });
      joinSession(res.data.session);
    } catch (err) {
      setError(err.response?.data?.message || 'Kode sesi tidak valid atau sesi sudah ditutup.');
    } finally {
      setJoining(false);
    }
  };

  const handleRefresh = () => {
    setLoading(true);
    setError('');
    setRefreshIndex((prev) => prev + 1);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-lg mx-auto space-y-6"
    >
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm text-center">
        <div className="w-14 h-14 rounded-2xl bg-primary-50 text-primary-600 flex items-center justify-center mx-auto mb-4">
          <CalendarClock className="w-7 h-7" />
        </div>
        <h2 className="text-xl font-bold text-slate-900">Pilih Sesi Pendataan</h2>
        <p className="text-sm text-slate-500 mt-1">
          Anda harus masuk ke sesi aktif terlebih dahulu sebelum dapat memindai QR buku.
        </p>

        {/* Form Input Kode Sesi Cepat */}
        <form onSubmit={handleJoinByCode} className="mt-6 flex gap-2">
          <div className="relative flex-1">
            <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={sessionCode}
              onChange={(e) => setSessionCode(e.target.value.toUpperCase())}
              placeholder="Kode Sesi (cth: INV-01)"
              className="w-full pl-10 pr-3 py-2.5 rounded-xl border border-slate-300 text-sm uppercase font-medium focus:outline-none focus:ring-2 focus:ring-primary-600"
            />
          </div>
          <button
            type="submit"
            disabled={joining || !sessionCode.trim()}
            className="px-4 py-2.5 bg-primary-600 hover:bg-primary-700 disabled:bg-slate-300 text-white text-sm font-semibold rounded-xl transition-colors flex items-center gap-1.5"
          >
            {joining ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Gabung'}
          </button>
        </form>

        {error && (
          <p className="mt-3 text-xs text-red-600 bg-red-50 py-2 px-3 rounded-lg border border-red-100">
            {error}
          </p>
        )}
      </div>

      {/* Daftar Sesi yang Sedang Dibuka oleh Admin */}
      <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-sm font-semibold text-slate-700">Sesi Aktif Tersedia</h3>
          <button
            onClick={handleRefresh}
            className="text-xs text-primary-600 font-medium flex items-center gap-1 hover:underline"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Segarkan
          </button>
        </div>

        {loading ? (
          <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center text-sm text-slate-400">
            Memeriksa sesi aktif...
          </div>
        ) : openSessions.length === 0 ? (
          <div className="bg-white p-6 rounded-2xl border border-slate-200 text-center space-y-2">
            <Info className="w-6 h-6 text-amber-500 mx-auto" />
            <p className="text-sm font-medium text-slate-700">Belum ada sesi yang dibuka</p>
            <p className="text-xs text-slate-500">
              Silakan hubungi Admin perpustakaan untuk membuka sesi stock opname baru.
            </p>
          </div>
        ) : (
          openSessions.map((session) => (
            <motion.button
              key={session.id}
              whileTap={{ scale: 0.99 }}
              onClick={() => processJoin(session.sessionCode)}
              disabled={joining}
              className="w-full bg-white hover:bg-slate-50 p-4 rounded-2xl border border-slate-200 flex items-center justify-between text-left transition-all shadow-xs"
            >
              <div>
                <span className="inline-block text-[11px] font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 mb-1">
                  {session.sessionCode}
                </span>
                <h4 className="font-semibold text-slate-900">{session.title}</h4>
                {session.description && (
                  <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">{session.description}</p>
                )}
              </div>
              <div className="w-9 h-9 rounded-xl bg-primary-50 text-primary-600 flex items-center justify-center shrink-0">
                <ArrowRight className="w-5 h-5" />
              </div>
            </motion.button>
          ))
        )}
      </div>
    </motion.div>
  );
}
