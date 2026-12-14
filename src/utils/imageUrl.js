/**
 * Mengubah path relatif gambar dari database (contoh: /uploads/books/foto.jpg)
 * menjadi URL lengkap mengarah ke backend server.
 */
export const getFullImageUrl = (imagePath) => {
  if (!imagePath) return null;

  // Jika sudah URL lengkap (http/https/data:image)
  if (imagePath.startsWith('http://') || imagePath.startsWith('https://') || imagePath.startsWith('data:')) {
    return imagePath;
  }

  const rawApiUrl = import.meta.env.VITE_API_URL || '';
  // Hilangkan akhiran /api atau /api/ dari VITE_API_URL
  const baseUrl = rawApiUrl.replace(/\/api\/?$/, '');

  // Pastikan format path memiliki slash di awal
  const cleanPath = imagePath.startsWith('/') ? imagePath : `/${imagePath}`;

  // Jika baseUrl kosong atau hanya berisi relative path
  if (!baseUrl) {
    return cleanPath;
  }

  return `${baseUrl}${cleanPath}`;
};
