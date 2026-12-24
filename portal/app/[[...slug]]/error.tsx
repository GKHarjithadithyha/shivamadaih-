"use client";

export default function SiteError({ reset }: { reset: () => void }) {
  return (
    <main className="wrap inner">
      <h1>ತಾತ್ಕಾಲಿಕ ಸಮಸ್ಯೆ · Temporarily unavailable</h1>
      <p>ದಯವಿಟ್ಟು ಸ್ವಲ್ಪ ಸಮಯದ ನಂತರ ಪ್ರಯತ್ನಿಸಿ. Please try again in a moment.</p>
      <button className="btn" onClick={reset}>
        ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ · Try again
      </button>
    </main>
  );
}
