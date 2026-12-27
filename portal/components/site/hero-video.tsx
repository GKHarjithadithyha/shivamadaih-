"use client";

import { useEffect, useRef, useState } from "react";

// The build names each film after its content, so a replaced film gets a new address.
const FILM = new URL("../../assets/hero/flags.mp4", import.meta.url).href;
const PHONE_FILM = new URL("../../assets/hero/flags-mobile.mp4", import.meta.url).href;

/**
 * Background flag film, with its own crop for phones. Not downloaded with reduced motion or
 * Save-Data; paused when off screen or hidden. The still shown until it plays is CSS.
 */
export function HeroVideo() {
  const video = useRef<HTMLVideoElement>(null);
  const [film, setFilm] = useState("");

  useEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const phone = matchMedia("(max-width: 700px)");
    const sync = () => {
      const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
        ?.saveData;
      setFilm(motion.matches || saveData ? "" : phone.matches ? PHONE_FILM : FILM);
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
    if (!film) {
      node.pause();
      return;
    }
    if (node.getAttribute("src") !== film) node.src = film;
    let current = true;
    let visible = true;
    const update = () => {
      if (!visible || document.hidden) return node.pause();
      node.muted = true;
      node.play().catch((error: Error) => {
        if (current && error.name !== "AbortError") setFilm("");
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
  }, [film]);

  return (
    <video
      className="flagsFilm"
      ref={video}
      muted
      playsInline
      loop
      preload="none"
      aria-hidden="true"
    />
  );
}
