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
