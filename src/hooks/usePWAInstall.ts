import { useCallback, useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

type PromptListener = (event: BeforeInstallPromptEvent | null) => void;

let pendingPrompt: BeforeInstallPromptEvent | null = null;
const promptListeners = new Set<PromptListener>();

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event: Event) => {
    event.preventDefault();
    pendingPrompt = event as BeforeInstallPromptEvent;
    promptListeners.forEach((listener) => listener(pendingPrompt));
  });

  window.addEventListener('appinstalled', () => {
    pendingPrompt = null;
    promptListeners.forEach((listener) => listener(null));
  });
}

function isRunningStandalone() {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: fullscreen)').matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(pendingPrompt);
  const [isInstalled, setIsInstalled] = useState(isRunningStandalone);
  const [isInstalling, setIsInstalling] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    const updateInstalled = () => {
      if (isRunningStandalone()) {
        setIsInstalled(true);
        setIsInstalling(false);
      }
    };

    const standaloneQuery = window.matchMedia('(display-mode: standalone)');
    updateInstalled();
    standaloneQuery.addEventListener?.('change', updateInstalled);
    window.addEventListener('pageshow', updateInstalled);
    window.addEventListener('focus', updateInstalled);

    const ua = navigator.userAgent;
    setIsIOS(/iphone|ipad|ipod/i.test(ua) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

    const receivePrompt: PromptListener = (event) => setDeferredPrompt(event);
    promptListeners.add(receivePrompt);
    setDeferredPrompt(pendingPrompt);

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setIsInstalling(false);
      setDeferredPrompt(null);
    };
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      promptListeners.delete(receivePrompt);
      standaloneQuery.removeEventListener?.('change', updateInstalled);
      window.removeEventListener('pageshow', updateInstalled);
      window.removeEventListener('focus', updateInstalled);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const install = useCallback(async () => {
    const promptEvent = deferredPrompt ?? pendingPrompt;
    if (!promptEvent || isInstalling) return false;

    // Show the loading state immediately after the user taps the single install button.
    setIsInstalling(true);
    try {
      await promptEvent.prompt();
      const { outcome } = await promptEvent.userChoice;
      pendingPrompt = null;
      promptListeners.forEach((listener) => listener(null));

      if (outcome !== 'accepted') {
        setIsInstalling(false);
        return false;
      }

      // Keep the loading state until appinstalled fires, with a safe fallback.
      window.setTimeout(() => {
        if (isRunningStandalone()) setIsInstalled(true);
        setIsInstalling(false);
      }, 12000);
      return true;
    } catch {
      setIsInstalling(false);
      return false;
    }
  }, [deferredPrompt, isInstalling]);

  return {
    isInstallable: !!deferredPrompt || !!pendingPrompt,
    isInstalled,
    isInstalling,
    isIOS,
    install,
  };
}
