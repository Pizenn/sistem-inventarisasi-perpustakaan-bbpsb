/**
 * Menyelesaikan URL gambar buku untuk ditampilkan di UI.
 * URL absolut (http/https, termasuk Cloudinary) dikembalikan apa adanya.
 * Path relatif lama (contoh: /uploads/books/foto.jpg) digabung dengan base URL backend.
 */
export const getFullImageUrl = (imagePath) => {
  if (!imagePath || typeof imagePath !== 'string') return null;

  const trimmed = imagePath.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('data:')) {
    return trimmed;
  }

  const rawApiUrl = import.meta.env.VITE_API_URL || '';
  const baseUrl = rawApiUrl.replace(/\/api\/?$/, '');
  const cleanPath = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;

  if (!baseUrl) {
    return cleanPath;
  }

  return `${baseUrl}${cleanPath}`;
};
