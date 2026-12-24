import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

type PromptListener = (event: BeforeInstallPromptEvent | null) => void;

// Capture the browser event as soon as this module loads. This prevents React
// mounting timing from missing beforeinstallprompt.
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

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(pendingPrompt);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    const standaloneQuery = window.matchMedia('(display-mode: standalone)');
    const updateInstalled = () => {
      setIsInstalled(
        standaloneQuery.matches ||
          (window.navigator as Navigator & { standalone?: boolean }).standalone === true,
      );
    };

    updateInstalled();
    standaloneQuery.addEventListener?.('change', updateInstalled);

    setIsIOS(/iphone|ipad|ipod/i.test(navigator.userAgent));

    const receivePrompt: PromptListener = (event) => setDeferredPrompt(event);
    promptListeners.add(receivePrompt);
    // Re-read after subscribing in case the event arrived just before effect.
    setDeferredPrompt(pendingPrompt);

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      promptListeners.delete(receivePrompt);
      standaloneQuery.removeEventListener?.('change', updateInstalled);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const install = async () => {
    const promptEvent = deferredPrompt ?? pendingPrompt;
    if (!promptEvent) return false;

    try {
      await promptEvent.prompt();
      const { outcome } = await promptEvent.userChoice;
      pendingPrompt = null;
      promptListeners.forEach((listener) => listener(null));

      if (outcome === 'accepted') {
        setIsInstalled(true);
        setDeferredPrompt(null);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  };

  return {
    isInstallable: !!deferredPrompt || !!pendingPrompt,
    isInstalled,
    isIOS,
    install,
  };
}
