import React, { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { Download, Smartphone, X, CheckCircle2, Share2, PlusSquare } from 'lucide-react';

interface PWAInstallButtonProps {
  variant?: 'header' | 'sidebar' | 'banner' | 'settings';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'header' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  // If already running as an installed PWA, hide install triggers
  if (isInstalled) {
    if (variant === 'settings') {
      return (
        <div className="flex items-center gap-2 p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span className="font-semibold">Application is currently running as an installed Progressive Web App.</span>
        </div>
      );
    }
    return null;
  }

  // iOS Safari Guide Modal
  const renderIOSModal = () => (
    showIOSGuide && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
        <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 text-slate-800 relative">
          <button
            onClick={() => setShowIOSGuide(false)}
            className="absolute top-4 right-4 p-1.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-3.5 mb-4">
            <img
              src="/pwa-192x192.png"
              alt="Masaba SMIS Icon"
              className="w-14 h-14 rounded-2xl shadow-md border border-slate-200 p-0.5 object-cover"
            />
            <div>
              <h3 className="font-extrabold text-base text-slate-900 leading-tight">Install Masaba SMIS</h3>
              <p className="text-xs text-slate-500">Official Mobile Web App for iPhone & iPad</p>
            </div>
          </div>

          <p className="text-xs text-slate-600 mb-4 font-medium">
            Install this school system on your Apple device home screen using your school logo:
          </p>

          <div className="space-y-3 bg-slate-50 rounded-xl p-3.5 border border-slate-200 text-xs">
            <div className="flex items-start gap-3">
              <div className="p-1.5 rounded-lg bg-blue-100 text-blue-900 shrink-0">
                <Share2 className="w-4 h-4" />
              </div>
              <div>
                <strong className="text-slate-900 block font-bold">Step 1: Tap Share</strong>
                <span className="text-slate-500 text-[11px]">
                  In Safari's bottom toolbar (or top right on iPad), tap the <strong>Share</strong> button.
                </span>
              </div>
            </div>

            <div className="flex items-start gap-3 pt-2 border-t border-slate-200/60">
              <div className="p-1.5 rounded-lg bg-blue-100 text-blue-900 shrink-0">
                <PlusSquare className="w-4 h-4" />
              </div>
              <div>
                <strong className="text-slate-900 block font-bold">Step 2: Add to Home Screen</strong>
                <span className="text-slate-500 text-[11px]">
                  Scroll down the menu and choose <strong>Add to Home Screen</strong>.
                </span>
              </div>
            </div>
          </div>

          <button
            onClick={() => setShowIOSGuide(false)}
            className="mt-5 w-full rounded-xl bg-blue-900 py-2.5 text-xs font-bold text-white hover:bg-blue-800 transition-colors cursor-pointer"
          >
            Got it, thanks!
          </button>
        </div>
      </div>
    )
  );

  // Chromium / Android / Desktop Install Flow
  if (isInstallable) {
    if (variant === 'sidebar') {
      return (
        <button
          onClick={install}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl bg-gradient-to-r from-blue-900 to-indigo-900 text-white shadow-md hover:from-blue-800 hover:to-indigo-800 transition-all text-xs font-bold cursor-pointer group"
          title="Install Masaba SMIS App on this device"
        >
          <img
            src="/pwa-192x192.png"
            alt="App Icon"
            className="w-6 h-6 rounded-lg object-contain bg-white p-0.5 shadow-2xs group-hover:scale-105 transition-transform"
          />
          <div className="text-left leading-tight">
            <span className="block font-bold">Install App</span>
            <span className="text-[10px] text-blue-200">Use on Home Screen</span>
          </div>
          <Download className="w-4 h-4 ml-auto text-amber-400 group-hover:translate-y-0.5 transition-transform" />
        </button>
      );
    }

    if (variant === 'settings') {
      return (
        <div className="flex items-center justify-between p-4 bg-blue-50/70 border border-blue-200 rounded-xl">
          <div className="flex items-center gap-3">
            <img
              src="/pwa-192x192.png"
              alt="Masaba Logo"
              className="w-10 h-10 rounded-xl object-contain bg-white p-0.5 shadow-xs border border-blue-200"
            />
            <div>
              <h4 className="font-bold text-slate-900 text-xs">Install as Native Application (PWA)</h4>
              <p className="text-[11px] text-slate-500">
                Installs Masaba SMIS with the official school badge icon on your home screen or desktop.
              </p>
            </div>
          </div>
          <button
            onClick={install}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-900 hover:bg-blue-800 text-white rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-amber-300" />
            <span>Install App</span>
          </button>
        </div>
      );
    }

    // Default: Header button
    return (
      <button
        onClick={install}
        className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border border-blue-300 bg-blue-50 text-blue-900 hover:bg-blue-100 hover:border-blue-400 transition-all cursor-pointer shadow-2xs group"
        title="Install Masaba SMIS App on this device"
      >
        <img
          src="/pwa-192x192.png"
          alt="App Icon"
          className="w-4 h-4 rounded-full object-contain bg-white p-0.5 shrink-0 group-hover:scale-110 transition-transform"
        />
        <span className="hidden sm:inline">Install App</span>
        <Download className="w-3.5 h-3.5 text-blue-700" />
      </button>
    );
  }

  // iOS Safari Flow
  if (isIOS) {
    return (
      <>
        {variant === 'sidebar' ? (
          <button
            onClick={() => setShowIOSGuide(true)}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 transition-colors text-xs font-bold cursor-pointer"
          >
            <Smartphone className="w-4 h-4 text-blue-900" />
            <span>Install on iOS</span>
          </button>
        ) : (
          <button
            onClick={() => setShowIOSGuide(true)}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer shadow-2xs"
            title="Install on iPhone / iPad"
          >
            <Smartphone className="w-3.5 h-3.5 text-blue-900" />
            <span className="hidden sm:inline">Install (iOS)</span>
          </button>
        )}
        {renderIOSModal()}
      </>
    );
  }

  // Fallback in Settings view even if browser hasn't fired beforeinstallprompt yet
  if (variant === 'settings') {
    return (
      <div className="flex items-center justify-between p-4 bg-slate-50 border border-slate-200 rounded-xl">
        <div className="flex items-center gap-3">
          <img
            src="/pwa-192x192.png"
            alt="Masaba Logo"
            className="w-10 h-10 rounded-xl object-contain bg-white p-0.5 shadow-xs border border-slate-200"
          />
          <div>
            <h4 className="font-bold text-slate-900 text-xs">Progressive Web App Ready</h4>
            <p className="text-[11px] text-slate-500">
              Configured with Masaba Secondary School crest for desktop, tablet, and mobile home screens.
            </p>
          </div>
        </div>
        <button
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-700 rounded-xl text-xs font-semibold border border-slate-300 transition-colors cursor-pointer"
        >
          <Smartphone className="w-3.5 h-3.5 text-blue-900" />
          <span>Device Install Guide</span>
        </button>
        {renderIOSModal()}
      </div>
    );
  }

  return null;
};
