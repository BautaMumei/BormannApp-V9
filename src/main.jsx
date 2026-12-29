import { createRoot } from 'react-dom/client';
import '@fontsource-variable/mona-sans/wdth.css';
import './styles.css';
import App from './App.jsx';
import { appliquer } from './core/theme.js';

appliquer();

createRoot(document.getElementById('root')).render(<App />);

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').then(() => {
    // Premier passage : on met en cache les fichiers déjà chargés
    navigator.serviceWorker.ready.then(() => caches.open('bormann-v9').then((c) => {
      const urls = performance.getEntriesByType('resource').map((r) => r.name).filter((u) => u.startsWith(location.origin));
      return Promise.allSettled([location.origin + location.pathname, './logo.png', ...urls].map((u) => c.add(u)));
    }));
  }).catch(() => {});
}
