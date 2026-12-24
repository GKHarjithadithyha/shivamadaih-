"use client";

export default function PanelError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="empty" role="alert">
      <h1>This page could not be loaded</h1>
      <p>The database may be unreachable. Nothing was changed.</p>
      <button type="button" className="button" onClick={reset}>
        Try again
      </button>
    </div>
  );
}
