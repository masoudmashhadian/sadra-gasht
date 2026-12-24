import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

if (import.meta.env.DEV && 'serviceWorker' in navigator) {
  navigator.serviceWorker.getRegistrations().then((regs) => {
    regs.forEach((reg) => {
      reg.unregister().catch(() => {});
    });
  });
}

// Keep the pilgrim and Admin installs separate while sharing the same application code.
function syncAppManifest() {
  const isAdmin = window.location.pathname.endsWith('/admin.html') || window.location.hash.replace(/^#/, '').startsWith('/admin');
  let manifest = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
  if (!manifest) {
    manifest = document.createElement('link');
    manifest.rel = 'manifest';
    document.head.appendChild(manifest);
  }
  manifest.href = `${import.meta.env.BASE_URL}${isAdmin ? 'admin.webmanifest' : 'manifest.webmanifest'}`;
  const appTitle = isAdmin ? 'Admin' : 'همیار سفر با صدرا گشت';
  document.title = appTitle;
  document.querySelector('meta[name="apple-mobile-web-app-title"]')?.setAttribute('content', appTitle);
  document.querySelector('meta[name="application-name"]')?.setAttribute('content', appTitle);
}
syncAppManifest();
window.addEventListener('hashchange', syncAppManifest);

createRoot(document.getElementById('root')!).render(<App />);
