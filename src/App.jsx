import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from '@/context/AuthContext';
import { SessionProvider } from '@/context/SessionContext';
import ProtectedRoute from '@/routes/ProtectedRoute';
import MainLayout from '@/layouts/MainLayout';

import LoginPage from '@/features/auth/LoginPage';
import HomePage from '@/features/dashboard/HomePage';
import ScannerPage from '@/features/scanner/ScannerPage';
import BooksPage from '@/features/books/BooksPage';
import SessionsManagePage from '@/features/admin/SessionsManagePage';
import UsersManagePage from '@/features/admin/UsersManagePage';
import InstallPrompt from '@/components/InstallPrompt';

export default function App() {
  return (
    <AuthProvider>
      <SessionProvider>
        <BrowserRouter>
          <InstallPrompt />
          <Routes>
            <Route path="/login" element={<LoginPage />} />

            {/* Rute untuk Semua Role yang Sudah Login */}
            <Route element={<ProtectedRoute allowedRoles={['SUPER_ADMIN', 'ADMIN', 'USER']} />}>
              <Route element={<MainLayout />}>
                <Route path="/" element={<HomePage />} />
                <Route path="/scan" element={<ScannerPage />} />
                <Route path="/books" element={<BooksPage />} />

                {/* Rute Khusus Admin & Super Admin */}
                <Route element={<ProtectedRoute allowedRoles={['SUPER_ADMIN', 'ADMIN']} />}>
                  <Route path="/sessions" element={<SessionsManagePage />} />
                  <Route path="/users" element={<UsersManagePage />} />
                </Route>
              </Route>
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </SessionProvider>
    </AuthProvider>
  );
}