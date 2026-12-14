import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/atkinson-hyperlegible/400.css';
import '@fontsource/atkinson-hyperlegible/700.css';
import './adapters/driving/ui/styles/tokens.css';
import './adapters/driving/ui/styles/base.css';
import './adapters/driving/ui/styles/station.css';
import { App } from './adapters/driving/ui/App';
import { StationProvider } from './adapters/driving/ui/hooks/station-context';
import { registerServiceWorker } from './adapters/driving/pwa/register-service-worker';
import { camera, simulator, station } from './composition/station';

const root = document.getElementById('root');
if (!root) throw new Error('The page has no #root element.');

createRoot(root).render(
  <StrictMode>
    <StationProvider value={{ station, simulator, camera }}>
      <App />
    </StationProvider>
  </StrictMode>,
);

registerServiceWorker();
