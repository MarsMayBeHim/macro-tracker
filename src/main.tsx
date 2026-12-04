import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import './controls.css';
import { App } from './App';
import { ensureSettings } from './db/settingsRepo';
import { StartupError } from './app/StartupError';
import { requestPersistence } from './db/storage';

const root = createRoot(document.getElementById('root')!);

ensureSettings()
  .then((settings) => {
    void requestPersistence();
    root.render(
      <StrictMode>
        <App initialSettings={settings} />
      </StrictMode>,
    );
  })
  .catch((err: unknown) => {
    console.error(err);
    root.render(<StartupError error={err} />);
  });
