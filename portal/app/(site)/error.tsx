"use client";

import { usePathname } from "next/navigation";

import { locate } from "@/modules/site/pages";

export default function SiteError({ reset }: { reset: () => void }) {
  const { kn } = locate(usePathname());
  return (
    <main className="wrap inner">
      <h1 role="alert">{kn ? "ಮಾಹಿತಿ ಲೋಡ್ ಆಗಲಿಲ್ಲ." : "This page couldn’t load."}</h1>
      <button className="btn" onClick={reset}>
        {kn ? "ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ" : "Try again"}
      </button>
      <a className="link" href={kn ? "/kn" : "/"}>
        {kn ? "ಮುಖಪುಟ" : "Home"}
      </a>
    </main>
  );
}
