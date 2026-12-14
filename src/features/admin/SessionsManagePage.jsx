import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Plus, Lock, CheckCircle2, CalendarClock, Loader2, Info } from 'lucide-react';
import api from '@/services/api';

export default function SessionsManagePage() {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [refreshIndex, setRefreshIndex] = useState(0);

  const [title, setTitle] = useState('');
  const [sessionCode, setSessionCode] = useState('');
  const [description, setDescription] = useState('');

  useEffect(() => {
    let isMounted = true;
    const fetchSessions = async () => {
      try {
        const res = await api.get('/sessions');
        if (isMounted) {
          setSessions(Array.isArray(res.data) ? res.data : res.data?.data || []);
        }
      } catch {
        if (isMounted) {
          setSessions([]);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchSessions();
    return () => {
      isMounted = false;
    };
  }, [refreshIndex]);

  const handleCreateSession = async (e) => {
    e.preventDefault();
    if (!title.trim() || !sessionCode.trim()) return;
    setCreating(true);
    try {
      await api.post('/sessions', {
        title: title.trim(),
        sessionCode: sessionCode.trim().toUpperCase(),
        description: description.trim(),
      });
      setTitle('');
      setSessionCode('');
      setDescription('');
      setLoading(true);
      setRefreshIndex((prev) => prev + 1);
    } catch (err) {
      alert(err.response?.data?.message || 'Gagal membuat sesi baru.');
    } finally {
      setCreating(false);
    }
  };

  const handleCloseSession = async (id) => {
    if (!window.confirm('Tutup sesi ini? Petugas tidak akan bisa melakukan scan pada sesi ini lagi.'))
      return;
    try {
      await api.patch(`/sessions/${id}/close`);
      setLoading(true);
      setRefreshIndex((prev) => prev + 1);
    } catch (err) {
      alert(err.response?.data?.message || 'Gagal menutup sesi.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Kelola Sesi Pendataan</h1>
        <p className="text-sm text-slate-500">
          Buka sesi baru agar petugas dapat mulai melakukan scan buku
        </p>
      </div>

      {/* Form Buat Sesi Baru */}
      <form
        onSubmit={handleCreateSession}
        className="bg-white p-5 rounded-2xl border border-slate-200 space-y-4 shadow-xs"
      >
        <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2">
          <CalendarClock className="w-4 h-4 text-primary-600" />
          Buka Sesi Stock Opname Baru
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Sesi *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Stock Opname November 2026"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-primary-600"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Kode Sesi *</label>
            <input
              type="text"
              required
              value={sessionCode}
              onChange={(e) => setSessionCode(e.target.value.toUpperCase())}
              placeholder="Cth: NOV-26"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm uppercase font-mono focus:outline-none focus:ring-2 focus:ring-primary-600"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Keterangan / Target Rak (Opsional)
          </label>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Contoh: Khusus rak buku fiksi dan referensi lantai 1"
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-primary-600"
          />
        </div>

        <button
          type="submit"
          disabled={creating || !title.trim() || !sessionCode.trim()}
          className="px-5 py-2.5 bg-primary-600 hover:bg-primary-700 disabled:bg-slate-300 text-white text-sm font-semibold rounded-xl flex items-center gap-2 transition-colors"
        >
          {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
          <span>Mulai & Buka Sesi</span>
        </button>
      </form>

      {/* Daftar Riwayat Sesi */}
      <div className="space-y-3">
        <h3 className="text-sm font-bold text-slate-700">Daftar Sesi</h3>
        {loading ? (
          <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center text-sm text-slate-400">
            Memuat daftar sesi...
          </div>
        ) : sessions.length === 0 ? (
          <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center space-y-2">
            <Info className="w-6 h-6 text-slate-400 mx-auto" />
            <p className="text-sm font-semibold text-slate-700">Belum ada sesi pendataan</p>
            <p className="text-xs text-slate-500">
              Gunakan formulir di atas untuk membuat dan membuka sesi baru.
            </p>
          </div>
        ) : (
          sessions.map((s) => (
            <motion.div
              key={s.id}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="bg-white p-4 rounded-2xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-800">
                    {s.sessionCode}
                  </span>
                  {s.status === 'OPEN' ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Aktif
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
                      <Lock className="w-3.5 h-3.5" /> Ditutup
                    </span>
                  )}
                </div>
                <h4 className="font-bold text-slate-900 mt-1">{s.title}</h4>
                {s.description && (
                  <p className="text-xs text-slate-500 mt-0.5">{s.description}</p>
                )}
                <p className="text-xs text-slate-400 mt-1">
                  Dibuka:{' '}
                  {s.startedAt || s.createdAt
                    ? new Date(s.startedAt || s.createdAt).toLocaleString('id-ID')
                    : '-'}{' '}
                  • Total Scan: <strong>{s._count?.scanLogs || 0} buku</strong>
                </p>
              </div>

              {s.status === 'OPEN' && (
                <button
                  onClick={() => handleCloseSession(s.id)}
                  className="px-3.5 py-2 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold shrink-0 transition-colors"
                >
                  Tutup Sesi
                </button>
              )}
            </motion.div>
          ))
        )}
      </div>
    </div>
  );
}
