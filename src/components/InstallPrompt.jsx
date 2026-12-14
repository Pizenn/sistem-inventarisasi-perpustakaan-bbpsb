import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Download, Share, X } from 'lucide-react';

const DISMISS_KEY = 'perpusscan-pwa-install-dismissed';

function isStandaloneDisplay() {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: fullscreen)').matches ||
    window.navigator.standalone === true
  );
}

function isIosSafari() {
  const ua = window.navigator.userAgent;
  const iOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const webkit = /WebKit/.test(ua);
  const isChromeIos = /CriOS|FxiOS|OPiOS|EdgiOS/.test(ua);
  return iOS && webkit && !isChromeIos;
}

export default function InstallPrompt() {
  const location = useLocation();
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [visible, setVisible] = useState(false);
  const [iosHint, setIosHint] = useState(false);

  useEffect(() => {
    if (isStandaloneDisplay() || sessionStorage.getItem(DISMISS_KEY) === '1') {
      return undefined;
    }

    if (isIosSafari()) {
      setIosHint(true);
      setVisible(true);
      return undefined;
    }

    const onBeforeInstall = (event) => {
      event.preventDefault();
      setDeferredPrompt(event);
      setVisible(true);
    };

    const onInstalled = () => {
      setDeferredPrompt(null);
      setVisible(false);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const dismiss = () => {
    sessionStorage.setItem(DISMISS_KEY, '1');
    setVisible(false);
  };

  const install = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    try {
      await deferredPrompt.userChoice;
    } finally {
      setDeferredPrompt(null);
      setVisible(false);
    }
  };

  const aboveNav = location.pathname !== '/login';

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 16 }}
          className={`fixed inset-x-3 z-50 ${aboveNav ? 'bottom-24 md:bottom-6' : 'bottom-4'}`}
        >
          <div className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white/95 shadow-lg backdrop-blur-sm p-3.5 flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary-600 text-white flex items-center justify-center shrink-0">
              <Download className="w-5 h-5" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-slate-900">Pasang PerpusScan di HP</p>
              {iosHint ? (
                <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                  Ketuk <Share className="w-3.5 h-3.5 inline -mt-0.5" /> lalu pilih <strong>Add to Home Screen</strong>.
                </p>
              ) : (
                <p className="text-xs text-slate-600 mt-0.5">Buka seperti aplikasi, tanpa browser.</p>
              )}
              {!iosHint && (
                <button
                  type="button"
                  onClick={install}
                  className="mt-2 inline-flex items-center gap-1.5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-xs font-semibold px-3 py-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Pasang aplikasi
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={dismiss}
              className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100 cursor-pointer"
              aria-label="Tutup"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
