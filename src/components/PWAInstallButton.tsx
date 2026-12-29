import { useState } from 'react';
import { Download } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#0f1826]/86 px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-[#5eead4] border border-[#5eead4]/35 transition-colors hover:bg-[#16273d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5eead4]"
      >
        <Download className="h-4 w-4" />
        Install
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#0f1826]/86 px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-[#5eead4] border border-[#5eead4]/35 transition-colors hover:bg-[#16273d]"
        >
          <Download className="h-4 w-4" />
          Install
        </button>

        {showIOSGuide && (
          <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
            <div className="w-full max-w-sm rounded-xl border border-[#e2c892]/35 bg-[#0f1826] p-5 text-[#faf6ec] shadow-2xl">
              <h3 className="font-display text-xl font-bold tracking-wide text-[#e8bf68]">
                Install Skybound on iPhone / iPad
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[#d3dce6]">
                1. Safari toolbar mein <strong>Share</strong> button tap karo.
                <br />
                2. Neeche scroll karke <strong>Add to Home Screen</strong> chuno.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full rounded-lg bg-[#e8bf68] py-2 text-xs font-bold tracking-wide text-[#111b2b]"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
