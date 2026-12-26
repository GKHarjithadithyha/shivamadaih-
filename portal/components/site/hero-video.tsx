"use client";

import { useEffect, useRef, useState } from "react";

/** Background flag film. Not used on phones. Off with reduced motion or Save-Data; paused when hidden. */
export function HeroVideo() {
  const video = useRef<HTMLVideoElement>(null);
  const [enabled, setEnabled] = useState(false);
  const [wide, setWide] = useState(false);

  useEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const phone = matchMedia("(max-width: 700px)");
    const sync = () => {
      setWide(!phone.matches);
      setEnabled(
        !phone.matches &&
          !motion.matches &&
          !(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData,
      );
    };
    sync();
    motion.addEventListener("change", sync);
    phone.addEventListener("change", sync);
    return () => {
      motion.removeEventListener("change", sync);
      phone.removeEventListener("change", sync);
    };
  }, []);

  useEffect(() => {
    const node = video.current;
    if (!node) return;
    if (!enabled) {
      node.pause();
      return;
    }
    if (!node.src) node.src = "/flags.mp4";
    let current = true;
    let visible = true;
    const update = () => {
      if (!visible || document.hidden) return node.pause();
      node.muted = true;
      node.play().catch((error: Error) => {
        if (current && error.name !== "AbortError") setEnabled(false);
      });
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? false;
      update();
    });
    observer.observe(node);
    document.addEventListener("visibilitychange", update);
    return () => {
      current = false;
      observer.disconnect();
      document.removeEventListener("visibilitychange", update);
    };
  }, [enabled]);

  return (
    <video
      className="flagsFilm"
      ref={video}
      muted
      playsInline
      loop
      preload="none"
      poster={wide ? "/flags.webp" : undefined}
      aria-hidden="true"
    />
  );
}
