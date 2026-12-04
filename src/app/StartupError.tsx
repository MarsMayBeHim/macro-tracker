/** Shown if IndexedDB can't be opened (e.g. some private-browsing modes or blocked storage). */
export function StartupError({ error }: { error: unknown }) {
  return (
    <div style={{ padding: 'calc(env(safe-area-inset-top) + 32px) 24px', maxWidth: 480, margin: '0 auto' }}>
      <h1 style={{ fontSize: 22, marginBottom: 12 }}>Can't open storage</h1>
      <p style={{ marginBottom: 12 }}>
        Macro Tracker keeps your data in this browser's storage (IndexedDB), and it couldn't be opened. Private
        browsing or a storage setting may be blocking it.
      </p>
      <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>{String(error)}</p>
    </div>
  );
}
