import { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Camera, X, RefreshCw, Zap, ZapOff, AlertCircle } from 'lucide-react';
import { compressImageToTargetSize } from '@/utils/imageCompressor';

export default function CameraCaptureModal({ isOpen, onClose, onCapture }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const [facingMode, setFacingMode] = useState('environment'); // 'environment' (belakang) | 'user' (depan)
  const [isTorchOn, setIsTorchOn] = useState(false);
  const [hasTorch, setHasTorch] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [loading, setLoading] = useState(true);
  const [isCapturing, setIsCapturing] = useState(false);
  const [retryTrigger, setRetryTrigger] = useState(0);

  // Fungsi stop stream kamera
  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setIsTorchOn(false);
  }, []);

  // Mulai stream kamera saat modal dibuka atau kamera diganti
  useEffect(() => {
    if (!isOpen) return;

    let isMounted = true;
    let localStream = null;

    const startStream = async () => {
      try {
        const constraints = {
          video: {
            facingMode: { ideal: facingMode },
            width: { ideal: 1280 },
            height: { ideal: 960 },
          },
          audio: false,
        };

        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        if (!isMounted) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        localStream = stream;
        streamRef.current = stream;

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }

        const track = stream.getVideoTracks()[0];
        if (track && track.getCapabilities) {
          const caps = track.getCapabilities();
          setHasTorch(Boolean(caps.torch));
        } else {
          setHasTorch(false);
        }

        setLoading(false);
      } catch (err) {
        console.error('Gagal mengakses kamera:', err);
        if (isMounted) {
          setLoading(false);
          setCameraError(
            'Tidak dapat mengakses kamera perangkat. Pastikan izin kamera telah diberikan di browser Anda.'
          );
        }
      }
    };

    startStream();

    return () => {
      isMounted = false;
      if (localStream) {
        localStream.getTracks().forEach((t) => t.stop());
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, [isOpen, facingMode, retryTrigger]);

  // Toggle Flash/Torch jika didukung
  const toggleTorch = async () => {
    if (!streamRef.current) return;
    const track = streamRef.current.getVideoTracks()[0];
    if (track && hasTorch) {
      try {
        const nextState = !isTorchOn;
        await track.applyConstraints({
          advanced: [{ torch: nextState }],
        });
        setIsTorchOn(nextState);
      } catch (err) {
        console.error('Gagal mengatur flash:', err);
      }
    }
  };

  // Ganti kamera depan / belakang
  const switchCamera = () => {
    setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'));
  };

  // Jepret foto dari frame video dan kompres otomatis ke <= 250 KB
  const takePhoto = async () => {
    if (!videoRef.current || isCapturing) return;

    try {
      setIsCapturing(true);
      const video = videoRef.current;
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth || 1280;
      canvas.height = video.videoHeight || 960;

      const ctx = canvas.getContext('2d');
      // Jika kamera depan, flip mirror agar natural
      if (facingMode === 'user') {
        ctx.translate(canvas.width, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

      canvas.toBlob(
        async (blob) => {
          if (!blob) {
            setIsCapturing(false);
            return;
          }

          const rawFile = new File([blob], `book-${Date.now()}.jpg`, {
            type: 'image/jpeg',
          });

          // Otomatis kompresi hingga <= 250 KB
          const compressedFile = await compressImageToTargetSize(rawFile, 250);
          const previewUrl = URL.createObjectURL(compressedFile);

          stopCamera();
          setIsCapturing(false);
          onCapture(compressedFile, previewUrl);
          onClose();
        },
        'image/jpeg',
        0.85
      );
    } catch (err) {
      console.error('Gagal mengambil foto:', err);
      setIsCapturing(false);
    }
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[80] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          transition={{ type: 'spring', damping: 25, stiffness: 300 }}
          className="bg-slate-900 rounded-3xl max-w-md w-full overflow-hidden shadow-2xl border border-slate-800 flex flex-col text-white"
        >
          {/* Header Kamera */}
          <div className="flex items-center justify-between p-4 border-b border-slate-800/80 bg-slate-900/90 z-10">
            <div className="flex items-center gap-2">
              <Camera className="w-5 h-5 text-primary-400" />
              <h3 className="font-bold text-sm text-white">Ambil Foto Buku</h3>
            </div>
            <div className="flex items-center gap-2">
              {hasTorch && (
                <button
                  type="button"
                  onClick={toggleTorch}
                  className={`p-2 rounded-xl transition-colors cursor-pointer ${
                    isTorchOn ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-300 hover:text-white'
                  }`}
                  title={isTorchOn ? 'Matikan Lampu' : 'Nyalakan Lampu Flash'}
                >
                  {isTorchOn ? <Zap className="w-4 h-4 fill-current" /> : <ZapOff className="w-4 h-4" />}
                </button>
              )}
              <button
                type="button"
                onClick={switchCamera}
                className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-xl transition-colors cursor-pointer"
                title="Ganti Kamera Depan/Belakang"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onClose}
                className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-xl transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Area Viewfinder Video Realtime */}
          <div className="relative aspect-3/4 sm:aspect-4/3 bg-black flex items-center justify-center overflow-hidden">
            {cameraError ? (
              <div className="p-6 text-center space-y-3 max-w-xs">
                <AlertCircle className="w-10 h-10 text-red-400 mx-auto" />
                <p className="text-xs text-slate-300">{cameraError}</p>
                <button
                  type="button"
                  onClick={() => setRetryTrigger((prev) => prev + 1)}
                  className="px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer"
                >
                  Coba Akses Lagi
                </button>
              </div>
            ) : (
              <>
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className={`w-full h-full object-cover ${facingMode === 'user' ? 'scale-x-[-1]' : ''}`}
                />

                {/* Garis Panduan Bidik Buku */}
                <div className="absolute inset-8 sm:inset-10 border-2 border-white/30 rounded-2xl pointer-events-none flex flex-col justify-between p-3">
                  <div className="flex justify-between text-[10px] text-white/60 font-medium">
                    <span>┌</span>
                    <span>┐</span>
                  </div>
                  <p className="text-[11px] text-center text-white/70 bg-black/40 px-2 py-1 rounded-full backdrop-blur-xs self-center">
                    Arahkan kamera ke sampul atau kondisi buku
                  </p>
                  <div className="flex justify-between text-[10px] text-white/60 font-medium">
                    <span>└</span>
                    <span>┘</span>
                  </div>
                </div>

                {loading && (
                  <div className="absolute inset-0 bg-slate-950/80 flex items-center justify-center">
                    <p className="text-xs text-slate-300">Menghubungkan kamera...</p>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Footer Tombol Jepret */}
          <div className="p-5 bg-slate-900 border-t border-slate-800 flex flex-col items-center justify-center gap-2">
            <button
              type="button"
              disabled={loading || Boolean(cameraError) || isCapturing}
              onClick={takePhoto}
              className="w-16 h-16 rounded-full bg-white hover:bg-slate-100 disabled:bg-slate-600 flex items-center justify-center shadow-lg transition-transform active:scale-95 cursor-pointer ring-4 ring-white/30 group"
              title="Jepret Foto"
            >
              <div className="w-13 h-13 rounded-full border-2 border-slate-900 group-hover:scale-90 transition-transform flex items-center justify-center bg-white">
                <Camera className="w-6 h-6 text-slate-900" />
              </div>
            </button>
            <p className="text-[11px] text-slate-400 font-medium">
              {isCapturing ? 'Mengompresi foto...' : 'Foto otomatis dikompresi ke 250 KB'}
            </p>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
