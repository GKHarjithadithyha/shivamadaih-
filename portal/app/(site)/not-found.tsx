import Link from "next/link";

export default function SiteNotFound() {
  return (
    <main className="wrap inner">
      <h1>Page not found · ಪುಟ ಸಿಗಲಿಲ್ಲ</h1>
      <p>
        <Link className="link" href="/kn">
          ಕನ್ನಡ
        </Link>{" "}
        ·{" "}
        <Link className="link" href="/about">
          English
        </Link>
      </p>
    </main>
  );
}
