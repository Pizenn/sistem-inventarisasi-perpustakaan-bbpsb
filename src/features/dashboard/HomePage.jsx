import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  QrCode,
  BookOpen,
  CheckCircle2,
  Clock,
  CalendarClock,
  ArrowRight,
  ScanLine,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useScanSession } from '@/context/SessionContext';
import api from '@/services/api';

export default function HomePage() {
  const { user } = useAuth();
  const { activeSession } = useScanSession();
  const navigate = useNavigate();

  const [stats, setStats] = useState({
    totalBooks: 0,
    verifiedBooks: 0,
    unverifiedBooks: 0,
    myScansToday: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    const fetchDashboardStats = async () => {
      try {
        const res = await api.get('/books/stats');
        if (isMounted) {
          setStats(res.data || { totalBooks: 0, verifiedBooks: 0, unverifiedBooks: 0, myScansToday: 0 });
        }
      } catch {
        // Fallback jika backend belum terhubung saat tahap UI testing
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };
    fetchDashboardStats();
    return () => {
      isMounted = false;
    };
  }, []);

  const statCards = [
    {
      label: 'Total Buku Terdata',
      value: stats.totalBooks ?? 0,
      icon: BookOpen,
      color: 'bg-blue-50 text-blue-600',
    },
    {
      label: 'Sudah Terverifikasi',
      value: stats.verifiedBooks ?? 0,
      icon: CheckCircle2,
      color: 'bg-emerald-50 text-emerald-600',
    },
    {
      label: 'Belum Dicek',
      value: stats.unverifiedBooks ?? 0,
      icon: Clock,
      color: 'bg-amber-50 text-amber-600',
    },
    {
      label: 'Scan Saya Hari Ini',
      value: stats.myScansToday ?? 0,
      icon: ScanLine,
      color: 'bg-purple-50 text-purple-600',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header Sapaan */}
      <div>
        <p className="text-sm text-slate-500">Selamat bertugas,</p>
        <h1 className="text-2xl font-bold text-slate-900">{user?.name}</h1>
      </div>

      {/* Banner Status Sesi Aktif */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className={`p-4 rounded-2xl border flex items-center justify-between gap-3 shadow-xs ${
          activeSession
            ? 'bg-emerald-50/80 border-emerald-200 text-emerald-900'
            : 'bg-amber-50/80 border-amber-200 text-amber-900'
        }`}
      >
        <div className="flex items-center gap-3">
          <div
            className={`p-2.5 rounded-xl ${
              activeSession ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
            }`}
          >
            <CalendarClock className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-medium opacity-80">Status Sesi Pendataan</p>
            <p className="text-sm font-semibold">
              {activeSession
                ? `${activeSession.title} (${activeSession.sessionCode})`
                : 'Belum bergabung ke sesi aktif'}
            </p>
          </div>
        </div>
        <button
          onClick={() => navigate('/scan')}
          className="text-xs font-semibold underline shrink-0 cursor-pointer"
        >
          {activeSession ? 'Buka Scan' : 'Pilih Sesi'}
        </button>
      </motion.div>

      {/* Tombol Aksi Utama (CTA Besar untuk Pemula) */}
      <motion.button
        whileHover={{ scale: 1.01 }}
        whileTap={{ scale: 0.98 }}
        onClick={() => navigate('/scan')}
        className="w-full p-6 rounded-2xl bg-primary-600 hover:bg-primary-700 text-white shadow-xs flex items-center justify-between transition-colors text-left cursor-pointer"
      >
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-white/15 flex items-center justify-center shrink-0">
            <QrCode className="w-8 h-8 text-white" />
          </div>
          <div>
            <h2 className="text-lg sm:text-xl font-bold">Mulai Scan Buku</h2>
            <p className="text-sm text-blue-100 mt-0.5">
              Arahkan kamera ke label QR pada buku untuk mendata
            </p>
          </div>
        </div>
        <ArrowRight className="w-6 h-6 shrink-0 opacity-80" />
      </motion.button>

      {/* Kartu Statistik */}
      <div>
        <h3 className="text-sm font-semibold text-slate-700 mb-3">Ringkasan Inventaris</h3>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {statCards.map((item, idx) => (
            <motion.div
              key={item.label}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.06 }}
              className="bg-white p-5 rounded-2xl border border-slate-200 flex flex-col justify-between gap-3 shadow-xs"
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-slate-500">{item.label}</p>
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${item.color}`}>
                  <item.icon className="w-5 h-5" />
                </div>
              </div>
              <div>
                {loading ? (
                  <div className="h-7 w-16 bg-slate-100 animate-pulse rounded mt-1" />
                ) : (
                  <p className="text-2xl font-bold text-slate-900">
                    {item.value.toLocaleString('id-ID')}
                  </p>
                )}
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}
