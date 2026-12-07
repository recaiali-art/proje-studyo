import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { HataSiniri } from './HataSiniri';
import '@fontsource/outfit/300.css';
import '@fontsource/outfit/400.css';
import '@fontsource/outfit/500.css';
import '@fontsource/outfit/600.css';
import './belirtecler.css';
import './stil.css';

createRoot(document.getElementById('kok') as HTMLElement).render(
  <StrictMode>
    <HataSiniri tum>
      <App />
    </HataSiniri>
  </StrictMode>
);

// Yalnız derlenmiş sürümde: geliştirme sunucusunu önbelleğe almamak için.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((hata) => {
      console.error('Servis çalışanı kaydedilemedi', hata);
    });
  });
}
