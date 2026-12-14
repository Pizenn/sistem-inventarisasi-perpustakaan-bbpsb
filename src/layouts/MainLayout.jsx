import { useState } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Home, QrCode, BookOpen, CalendarClock, Users, LogOut, BookOpenCheck, AlertTriangle, X } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

export default function MainLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  const confirmLogout = () => setShowLogoutConfirm(true);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navItems = [
    { to: '/', label: 'Home', icon: Home, roles: ['SUPER_ADMIN', 'ADMIN', 'USER'] },
    { to: '/scan', label: 'Scan', icon: QrCode, roles: ['SUPER_ADMIN', 'ADMIN', 'USER'] },
    { to: '/books', label: 'Buku', icon: BookOpen, roles: ['SUPER_ADMIN', 'ADMIN', 'USER'] },
    { to: '/sessions', label: 'Sesi', icon: CalendarClock, roles: ['SUPER_ADMIN', 'ADMIN'] },
    { to: '/users', label: 'User', icon: Users, roles: ['SUPER_ADMIN', 'ADMIN'] },
  ];

  const allowedNav = navItems.filter((item) => item.roles.includes(user?.role));

  // Pisahkan item non-scan untuk sisi kiri dan kanan (seperti tata letak m-banking)
  const nonScanItems = allowedNav.filter((item) => item.to !== '/scan');
  const midIndex = Math.ceil(nonScanItems.length / 2);
  const leftItems = nonScanItems.slice(0, midIndex);
  const rightItems = nonScanItems.slice(midIndex);

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-slate-50">
      {/* Top Header Mobile */}
      <header className="md:hidden sticky top-0 z-30 bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between shadow-xs">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-primary-600 text-white flex items-center justify-center">
            <BookOpenCheck className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-sm font-bold text-slate-900 leading-tight">PerpusScan</h1>
            <p className="text-[11px] text-slate-500">{user?.name} ({user?.role})</p>
          </div>
        </div>
        <button
          onClick={confirmLogout}
          className="p-2 rounded-xl text-red-600 hover:bg-red-50 border border-slate-200 transition-colors cursor-pointer"
          title="Keluar"
          aria-label="Keluar dari akun"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </header>

      {/* Sidebar Desktop */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-white border-r border-slate-200">
        <div className="p-6 border-b border-slate-100 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary-600 text-white flex items-center justify-center shrink-0">
            <BookOpenCheck className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900 tracking-tight leading-tight">PerpusScan</h1>
            <p className="text-xs text-slate-500">Stock Opname &amp; Inventaris</p>
          </div>
        </div>

        <nav className="flex-1 px-4 py-6 space-y-1.5">
          {allowedNav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-primary-600 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100'
                }`
              }
            >
              <item.icon className="w-5 h-5" />
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="p-4 border-t border-slate-100">
          <div className="px-3 py-2 mb-2">
            <p className="text-sm font-semibold text-slate-800 truncate">{user?.name}</p>
            <span className="inline-block text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
              {user?.role}
            </span>
          </div>
          <button
            onClick={confirmLogout}
            className="w-full flex items-center gap-3 px-4 py-2.5 text-sm font-medium text-red-600 hover:bg-red-50 rounded-xl transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Keluar
          </button>
        </div>
      </aside>

      {/* Konten Utama */}
      <main className="flex-1 md:pl-64 pb-[calc(7rem+env(safe-area-inset-bottom))] md:pb-8">
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="max-w-5xl mx-auto p-4 sm:p-6 lg:p-8"
        >
          <Outlet />
        </motion.div>
      </main>

      {/* Bottom Navigation Mobile (Gaya QRIS M-Banking) */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 bg-white border-t border-slate-200/90 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-1 flex items-end justify-between z-40 shadow-lg">
        {/* Navigasi Kiri */}
        <div className="flex-1 flex justify-around items-center">
          {leftItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center py-1 px-2 rounded-xl text-xs font-medium transition-colors ${
                  isActive ? 'text-primary-600 font-semibold' : 'text-slate-500 hover:text-slate-800'
                }`
              }
            >
              <item.icon className="w-5 h-5 mb-0.5" />
              <span className="text-[11px]">{item.label}</span>
            </NavLink>
          ))}
        </div>

        {/* Tombol QRIS Scan Menonjol di Tengah */}
        <div className="flex-none px-2 flex justify-center">
          <NavLink
            to="/scan"
            className="relative -top-5 flex flex-col items-center group cursor-pointer"
          >
            {({ isActive }) => (
              <>
                <motion.div
                  whileTap={{ scale: 0.92 }}
                  className={`w-14 h-14 rounded-full flex items-center justify-center shadow-lg transition-all border-4 border-white ${
                    isActive
                      ? 'bg-primary-600 text-white shadow-primary-500/40 ring-3 ring-primary-500/30'
                      : 'bg-gradient-to-tr from-primary-600 to-primary-500 text-white shadow-primary-600/30 hover:shadow-primary-600/45'
                  }`}
                >
                  <QrCode className="w-7 h-7" />
                </motion.div>
                <span
                  className={`text-[11px] font-bold mt-0.5 tracking-tight transition-colors ${
                    isActive ? 'text-primary-600' : 'text-slate-700'
                  }`}
                >
                  Scan QR
                </span>
              </>
            )}
          </NavLink>
        </div>

        {/* Navigasi Kanan */}
        <div className="flex-1 flex justify-around items-center">
          {rightItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center py-1 px-2 rounded-xl text-xs font-medium transition-colors ${
                  isActive ? 'text-primary-600 font-semibold' : 'text-slate-500 hover:text-slate-800'
                }`
              }
            >
              <item.icon className="w-5 h-5 mb-0.5" />
              <span className="text-[11px]">{item.label}</span>
            </NavLink>
          ))}
        </div>
      </nav>

      {/* ============================================================ */}
      {/* MODAL KONFIRMASI LOGOUT — Style konsisten dengan sistem */}
      {/* ============================================================ */}
      <AnimatePresence>
        {showLogoutConfirm && (
          <div className="fixed inset-0 z-[60] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              className="w-full max-w-sm bg-white rounded-3xl shadow-2xl overflow-hidden"
            >
              {/* Header Modal */}
              <div className="flex items-center justify-between px-6 pt-5 pb-4 border-b border-slate-100">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-red-50 flex items-center justify-center">
                    <LogOut className="w-4 h-4 text-red-600" />
                  </div>
                  <h3 className="text-base font-bold text-slate-900">Konfirmasi Keluar</h3>
                </div>
                <button
                  onClick={() => setShowLogoutConfirm(false)}
                  className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Body */}
              <div className="px-6 py-5">
                <div className="flex items-start gap-3 p-3.5 bg-amber-50 border border-amber-200 rounded-2xl mb-5">
                  <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-semibold text-amber-900">Yakin ingin keluar?</p>
                    <p className="text-xs text-amber-700 mt-0.5 leading-relaxed">
                      Pastikan semua data scan sudah tersimpan sebelum keluar dari akun.
                    </p>
                  </div>
                </div>

                <div className="flex gap-2.5">
                  <button
                    onClick={() => setShowLogoutConfirm(false)}
                    className="flex-1 py-2.5 px-4 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    onClick={handleLogout}
                    className="flex-1 py-2.5 px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold transition-colors cursor-pointer flex items-center justify-center gap-2"
                  >
                    <LogOut className="w-4 h-4" />
                    Ya, Keluar
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
