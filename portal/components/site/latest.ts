"use client";

import {
  createContext,
  type Dispatch,
  type SetStateAction,
  useContext,
  useEffect,
  useState,
} from "react";

import type { SiteData, SiteFrame } from "@/modules/site/types";

/** How long the server keeps its answer: `revalidate` in app/api/v1/site/[page]/route.ts. */
const KEPT = 60_000;
/** Time for the server to make a new answer after someone asked for an expired one. */
const RENEWAL = 5000;

/**
 * Asks for the content of an open page about once a minute, and when the visitor comes back to the
 * tab. Calls `onAnswer` with content that is newer than the page and returns how to stop.
 */
export function watchPage(page: number, onAnswer: (data: SiteData) => void): () => void {
  let newest = performance.now();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stopped = false;

  async function check() {
    if (document.hidden) return;
    let wait = KEPT;
    try {
      const response = await fetch(`/api/v1/site/${page}`, { cache: "no-cache" });
      if (stopped || !response.ok) return;
      const { readAt, ...data } = (await response.json()) as SiteData & { readAt: number };
      if (stopped) return;
      // Both times are the server's, so a wrong clock on the phone does not matter.
      const age = Date.parse(response.headers.get("date") ?? "") - readAt || 0;
      // An answer made before the page opened can be older than the page itself.
      const made = performance.now() - age;
      if (made > newest) {
        newest = made;
        onAnswer(data);
      }
      wait = Math.max(KEPT - age, 0) + RENEWAL;
    } catch {
      // Offline, or the server is busy: the page stays as it is until the next check.
    } finally {
      clearTimeout(timer);
      if (!stopped) timer = setTimeout(check, wait);
    }
  }

  // The page may be an old copy, so look soon, but not before the page itself has loaded.
  timer = setTimeout(check, 2000);
  document.addEventListener("visibilitychange", check);
  return () => {
    stopped = true;
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", check);
  };
}

/** What the header, menu and footer show; the open page renews that too. */
export const SetFrame = createContext<Dispatch<SetStateAction<SiteFrame>>>(() => {});

const inFrame = ({ name, logo, address, timings, phone, email, social, bookUrl }: SiteFrame) =>
  JSON.stringify([name, logo, address, timings, phone, email, social, bookUrl]);

/**
 * The content of the open page, redrawn only when the office published something. What the visitor
 * typed or opened stays, because nothing is loaded again.
 */
export function useLatest(page: number, loaded: SiteData): SiteData {
  const [latest, setLatest] = useState({ loaded, data: loaded });
  const setFrame = useContext(SetFrame);

  useEffect(() => {
    let shown = JSON.stringify(loaded);
    return watchPage(page, (data) => {
      setFrame((old) => (inFrame(old) === inFrame(data) ? old : data));
      const next = JSON.stringify(data);
      if (next === shown) return;
      shown = next;
      setLatest({ loaded, data });
    });
  }, [page, loaded, setFrame]);

  return latest.loaded === loaded ? latest.data : loaded;
}
