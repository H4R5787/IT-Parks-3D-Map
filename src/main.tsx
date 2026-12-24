import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import 'leaflet/dist/leaflet.css';
import './index.css';
import App from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
import {
  clearReloadQueryParam,
  triggerFreshReloadOnce,
} from './utils/dynamicImportRecovery';

clearReloadQueryParam();

window.addEventListener('vite:preloadError', (event) => {
  if (triggerFreshReloadOnce()) {
    event.preventDefault();
  }
});

declare global {
  interface Window {
    __CAMPUS3D_BOOTED__?: boolean;
    __CAMPUS3D_BOOT_TIMER__?: number;
  }
}

const rootEl = document.getElementById('root');
if (!rootEl) {
  throw new Error('Root element #root not found');
}

createRoot(rootEl).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>
);

window.__CAMPUS3D_BOOTED__ = true;
if (typeof window.__CAMPUS3D_BOOT_TIMER__ === 'number') {
  window.clearTimeout(window.__CAMPUS3D_BOOT_TIMER__);
  window.__CAMPUS3D_BOOT_TIMER__ = undefined;
}
