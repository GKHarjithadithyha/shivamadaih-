"use client";

import { usePathname } from "next/navigation";

export default function Loading() {
  const kn = usePathname().split("/")[1] === "kn";
  return (
    <main className="wrap inner" role="status">
      {kn ? "ಮಾಹಿತಿ ಲೋಡ್ ಆಗುತ್ತಿದೆ…" : "Loading…"}
    </main>
  );
}
