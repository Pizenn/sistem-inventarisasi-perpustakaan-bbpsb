// Penyimpanan Foto Buku Lokal Menggunakan IndexedDB Browser
// Ini memastikan foto tersimpan di perangkat lokal secara gratis tanpa batasan storage Supabase

const DB_NAME = 'PerpusScanPhotoDB';
const DB_VERSION = 1;
const STORE_NAME = 'book_photos';

function openDB() {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      resolve(null);
      return;
    }
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'titleKey' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(null);
  });
}

/**
 * Simpan foto buku ke IndexedDB lokal berdasarkan judul buku
 */
export async function saveLocalPhoto(title, base64Data) {
  if (!title || !base64Data) return;
  const titleKey = title.trim().toLowerCase();
  try {
    const db = await openDB();
    if (!db) {
      try {
        localStorage.setItem(`book_photo_${titleKey}`, base64Data);
      } catch {
        // Kuota localStorage penuh
      }
      return;
    }
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put({
        titleKey,
        data: base64Data,
        updatedAt: Date.now(),
      });
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    });
  } catch (err) {
    console.warn('Gagal menyimpan foto lokal:', err);
  }
}

/**
 * Ambil foto buku dari IndexedDB lokal berdasarkan judul buku
 */
export async function getLocalPhoto(title) {
  if (!title) return null;
  const titleKey = title.trim().toLowerCase();
  try {
    const db = await openDB();
    if (!db) {
      return localStorage.getItem(`book_photo_${titleKey}`) || null;
    }
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(titleKey);
      req.onsuccess = () => {
        resolve(req.result?.data || localStorage.getItem(`book_photo_${titleKey}`) || null);
      };
      req.onerror = () => {
        resolve(localStorage.getItem(`book_photo_${titleKey}`) || null);
      };
    });
  } catch {
    return null;
  }
}

/**
 * Hapus foto buku lokal
 */
export async function deleteLocalPhoto(title) {
  if (!title) return;
  const titleKey = title.trim().toLowerCase();
  try {
    const db = await openDB();
    if (db) {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.delete(titleKey);
    }
    localStorage.removeItem(`book_photo_${titleKey}`);
  } catch {
    // ignore
  }
}
