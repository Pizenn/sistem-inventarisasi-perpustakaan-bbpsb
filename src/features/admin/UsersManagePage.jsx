import { useState, useEffect } from 'react';
import { UserPlus, Trash2, Shield, User, Loader2, Info } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import api from '@/services/api';

export default function UsersManagePage() {
  const { user: currentUser } = useAuth();
  const isSuperAdmin = currentUser?.role === 'SUPER_ADMIN';

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [refreshIndex, setRefreshIndex] = useState(0);

  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('USER');

  useEffect(() => {
    let isMounted = true;
    const fetchUsers = async () => {
      try {
        const res = await api.get('/users');
        if (isMounted) {
          setUsers(Array.isArray(res.data) ? res.data : res.data?.data || []);
        }
      } catch {
        if (isMounted) {
          setUsers([]);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchUsers();
    return () => {
      isMounted = false;
    };
  }, [refreshIndex]);

  const handleAddUser = async (e) => {
    e.preventDefault();
    if (!name.trim() || !username.trim() || !password) return;
    setSubmitting(true);
    try {
      await api.post('/users', {
        name: name.trim(),
        username: username.trim(),
        password,
        role: isSuperAdmin ? role : 'USER',
      });
      setName('');
      setUsername('');
      setPassword('');
      setRole('USER');
      setLoading(true);
      setRefreshIndex((prev) => prev + 1);
    } catch (err) {
      alert(err.response?.data?.message || 'Gagal menambahkan pengguna.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteUser = async (id, targetName) => {
    if (!window.confirm(`Hapus akun "${targetName}"?`)) return;
    try {
      await api.delete(`/users/${id}`);
      setLoading(true);
      setRefreshIndex((prev) => prev + 1);
    } catch (err) {
      alert(err.response?.data?.message || 'Gagal menghapus pengguna.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Kelola Pengguna</h1>
        <p className="text-sm text-slate-500">
          {isSuperAdmin
            ? 'Tambah dan atur hak akses Admin serta Petugas Scan'
            : 'Tambah dan kelola akun Petugas Scan perpustakaan'}
        </p>
      </div>

      {/* Form Tambah Akun */}
      <form
        onSubmit={handleAddUser}
        className="bg-white p-5 rounded-2xl border border-slate-200 space-y-4 shadow-xs"
      >
        <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2">
          <UserPlus className="w-4 h-4 text-primary-600" />
          Tambah Akun Baru
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Lengkap *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Siti Aminah"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-primary-600"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Username *</label>
            <input
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Tanpa spasi (cth: siti.perpus)"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-primary-600"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Kata Sandi *</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimal 6 karakter"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-primary-600"
            />
          </div>

          {isSuperAdmin && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Peran / Role</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary-600"
              >
                <option value="USER">User Biasa (Petugas Scan)</option>
                <option value="ADMIN">Admin (Kelola Sesi, Anggota & Export)</option>
              </select>
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={submitting || !name.trim() || !username.trim() || !password}
          className="px-5 py-2.5 bg-primary-600 hover:bg-primary-700 disabled:bg-slate-300 text-white text-sm font-semibold rounded-xl flex items-center gap-2 transition-colors"
        >
          {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
          <span>Simpan Akun</span>
        </button>
      </form>

      {/* Daftar Pengguna */}
      <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100 shadow-xs overflow-hidden">
        {loading ? (
          <p className="p-6 text-sm text-slate-400 text-center">Memuat daftar pengguna...</p>
        ) : users.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <Info className="w-6 h-6 text-slate-400 mx-auto" />
            <p className="text-sm font-semibold text-slate-700">Belum ada pengguna lain terdaftar</p>
            <p className="text-xs text-slate-500">Gunakan formulir di atas untuk menambahkan akun baru.</p>
          </div>
        ) : (
          users.map((u) => {
            const canDelete =
              u.id !== currentUser?.id &&
              (isSuperAdmin || (currentUser?.role === 'ADMIN' && u.role === 'USER'));

            return (
              <div key={u.id} className="p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      u.role === 'USER'
                        ? 'bg-slate-100 text-slate-600'
                        : 'bg-primary-50 text-primary-600'
                    }`}
                  >
                    {u.role === 'USER' ? (
                      <User className="w-5 h-5" />
                    ) : (
                      <Shield className="w-5 h-5" />
                    )}
                  </div>
                  <div>
                    <p className="font-semibold text-slate-900 text-sm">{u.name}</p>
                    <p className="text-xs text-slate-500">
                      @{u.username} • <span className="font-medium text-slate-700">{u.role}</span>
                    </p>
                  </div>
                </div>

                {canDelete && (
                  <button
                    onClick={() => handleDeleteUser(u.id, u.name)}
                    className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-colors"
                    title="Hapus akun"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
