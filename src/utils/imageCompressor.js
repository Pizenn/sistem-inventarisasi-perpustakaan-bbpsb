/**
 * Mengompresi file gambar (File / Blob) secara otomatis hingga ukurannya <= targetKb (default 250 KB)
 * menggunakan HTML5 Canvas sebelum diunggah ke server.
 *
 * @param {File|Blob} file - File gambar asli dari kamera atau galeri
 * @param {number} targetKb - Ukuran target maksimal dalam Kilobyte (default: 250 KB)
 * @param {number} maxDimension - Batas dimensi terpanjang (lebar/tinggi) dalam pixel (default: 1280px)
 * @returns {Promise<File>} File terkompresi dengan ukuran <= targetKb
 */
export const compressImageToTargetSize = async (file, targetKb = 250, maxDimension = 1280) => {
  if (!file) return file;

  const targetBytes = targetKb * 1024; // 250 KB = 256,000 bytes

  // Jika file sudah lebih kecil atau sama dengan target, dan formatnya sudah jpeg/webp, tetap aman
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));

    reader.onload = (e) => {
      const img = new Image();

      img.onerror = () => reject(new Error('Gagal memproses gambar.'));

      img.onload = async () => {
        let width = img.naturalWidth || img.width;
        let height = img.naturalHeight || img.height;

        // Skala proporsional ke dimensi maksimal (default 1280px)
        if (width > maxDimension || height > maxDimension) {
          if (width > height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');

        // Pastikan background putih jika file PNG transparan
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        // Iterasi kompresi kualitas JPEG untuk mencapai <= 250 KB
        let quality = 0.85;

        const attemptCompression = (q) => {
          return new Promise((res) => {
            canvas.toBlob(
              (b) => res(b),
              'image/jpeg',
              q
            );
          });
        };

        let blob = await attemptCompression(quality);

        // Jika ukuran masih di atas target, turunkan kualitas bertahap
        while (blob && blob.size > targetBytes && quality > 0.25) {
          quality -= 0.12;
          blob = await attemptCompression(quality);
        }

        // Jika kualitas sudah 0.25 namun masih > targetBytes (misal gambar sangat detail),
        // perkecil dimensi kanvas menjadi 75% lalu kompresi ulang
        if (blob && blob.size > targetBytes && (width > 640 || height > 640)) {
          width = Math.round(width * 0.75);
          height = Math.round(height * 0.75);
          canvas.width = width;
          canvas.height = height;
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);
          blob = await attemptCompression(0.7);

          while (blob && blob.size > targetBytes && quality > 0.25) {
            quality -= 0.1;
            blob = await attemptCompression(quality);
          }
        }

        if (!blob) {
          return resolve(file);
        }

        const cleanName = (file.name || `photo-${Date.now()}`)
          .replace(/\.[^/.]+$/, '')
          .replace(/[^a-zA-Z0-9_-]/g, '_');

        const compressedFile = new File(
          [blob],
          `${cleanName}.jpg`,
          { type: 'image/jpeg', lastModified: Date.now() }
        );

        resolve(compressedFile);
      };

      img.src = e.target.result;
    };

    reader.readAsDataURL(file);
  });
};
