import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import './controls.css';
import { App } from './App';
import { db } from './db/db';
import { ensureSettings } from './db/settingsRepo';
import { StartupError } from './app/StartupError';
import { requestPersistence } from './db/storage';

const root = createRoot(document.getElementById('root')!);

// Load settings and the signed-in account before the first render, so the UI never flashes
// a placeholder (the sign-in screen for a signed-in user, or the first-run prompt).
Promise.all([ensureSettings(), db.syncState.get('state')])
  .then(([settings, account]) => {
    void requestPersistence();
    root.render(
      <StrictMode>
        <App initialSettings={settings} initialAccount={account ?? null} />
      </StrictMode>,
    );
  })
  .catch((err: unknown) => {
    console.error(err);
    root.render(<StartupError error={err} />);
  });
