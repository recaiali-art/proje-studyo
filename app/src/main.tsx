import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './stil.css';

createRoot(document.getElementById('kok') as HTMLElement).render(
  <StrictMode>
    <App />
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
