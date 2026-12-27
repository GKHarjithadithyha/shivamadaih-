import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

import sharp from "sharp";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { watchPage } from "@/components/site/latest";
import { TILES } from "@/components/site/editorial-gallery";
import { locate, PAGE, pageHref, SITE_PATHS } from "@/modules/site/pages";
import nextConfig from "@/next.config.mjs";

describe("locate", () => {
  it("finds page and language of an address", () => {
    expect(locate("/")).toEqual({ page: PAGE.home, kn: false });
    expect(locate("/kn")).toEqual({ page: PAGE.home, kn: true });
    expect(locate("/kn/gallery")).toEqual({ page: PAGE.gallery, kn: true });
    expect(locate("/services")).toEqual({ page: PAGE.complaints, kn: false });
  });

  it("counts /auto and unknown addresses as Home in their language", () => {
    expect(locate("/auto")).toEqual({ page: PAGE.home, kn: false });
    expect(locate("/kn/nothing")).toEqual({ page: PAGE.home, kn: true });
  });

  // On Vercel the server gets "/kn%2Fworks" for /kn/works; the browser gets the normal address.
  const encoded = (href: string) => `/${href.slice(1).replaceAll("/", "%2F")}`;

  it("reads every page the same from a normal and an encoded address", () => {
    for (const page of SITE_PATHS.keys()) {
      if (page === PAGE.admin) continue;
      for (const kn of [false, true]) {
        const href = pageHref(page, kn);
        expect(locate(href)).toEqual({ page, kn });
        expect(locate(encoded(href))).toEqual({ page, kn });
      }
    }
    expect(locate("/kn%2fworks")).toEqual({ page: PAGE.works, kn: true });
  });

  it("reads the page of one entry the same from both", () => {
    for (const page of [PAGE.works, PAGE.inaugurations, PAGE.meetings, PAGE.upcoming])
      for (const kn of [false, true]) {
        const href = pageHref(page, kn, "ring-road");
        expect(locate(href)).toEqual({ page, kn, event: "ring-road" });
        expect(locate(encoded(href))).toEqual({ page, kn, event: "ring-road" });
      }
  });

  it("keeps the language of an unknown encoded address and survives a malformed one", () => {
    expect(locate("/kn%2Fnothing")).toEqual({ page: PAGE.home, kn: true });
    expect(locate("/knives%2Fworks")).toEqual({ page: PAGE.home, kn: false });
    expect(locate("/kn/%E0%A4%A")).toEqual({ page: PAGE.home, kn: true });
  });
});

describe("root address rules", () => {
  it("never sends an auth email address (?code=) elsewhere", async () => {
    const redirects = await nextConfig.redirects!();
    const { beforeFiles } = (await nextConfig.rewrites!()) as {
      beforeFiles: { source: string; missing?: { type: string; key: string }[] }[];
    };
    const root = [...redirects, ...beforeFiles].filter(({ source }) => source === "/");
    expect(root).toHaveLength(2);
    for (const rule of root) expect(rule.missing).toContainEqual({ type: "query", key: "code" });
  });

  it("removes archived content from cached pages within five minutes", () => {
    expect(nextConfig.expireTime).toBe(300);
  });
});

describe("watchPage", () => {
  const seconds = (ms: number) => new Date(Math.round(ms / 1000) * 1000);
  let answers: { readAt: number; date: Date; title: string; age?: number }[];
  let hidden: boolean;
  const fetchMock = vi.fn(async () => {
    const answer = answers.shift();
    if (!answer) throw new TypeError("offline");
    const { readAt, date, title, age } = answer;
    return new Response(JSON.stringify({ readAt, title }), {
      headers: { date: date.toUTCString(), ...(age === undefined ? {} : { age: String(age) }) },
    });
  });

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] });
    answers = [];
    hidden = false;
    fetchMock.mockClear();
    vi.stubGlobal("fetch", fetchMock);
    vi.stubGlobal("document", {
      get hidden() {
        return hidden;
      },
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("ignores an answer older than the page and passes on a newer one", async () => {
    const shown = vi.fn();
    const server = Date.UTC(2026, 11, 26, 10);
    // Read 10 s before the page opened: older than the page, not shown.
    answers.push({ readAt: server - 10_000, date: seconds(server + 2000), title: "old" });
    const stop = watchPage(PAGE.home, shown);
    await vi.advanceTimersByTimeAsync(2000);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(shown).not.toHaveBeenCalled();

    // The next check comes when the server's copy has expired, plus time to renew it.
    answers.push({ readAt: server + 57_000, date: seconds(server + 57_000), title: "new" });
    // Its copy was 12 s old: 48 s left, plus 5 s.
    await vi.advanceTimersByTimeAsync(52_999);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(shown).toHaveBeenCalledWith({ title: "new" });
    stop();
  });

  // Vercel's CDN keeps the time a copy was made in `Date` and counts its age in `Age`.
  it("takes the age of a copy from the Age header when Date is the time it was made", async () => {
    const shown = vi.fn();
    const server = Date.UTC(2026, 11, 26, 10);
    // Made 45 s ago, so older than the page: not shown, and the next check is 15 s + 5 s away.
    answers.push({ readAt: server, date: seconds(server), age: 45, title: "stored" });
    const stop = watchPage(PAGE.home, shown);
    await vi.advanceTimersByTimeAsync(2000);
    expect(shown).not.toHaveBeenCalled();
    answers.push({ readAt: server + 60_000, date: seconds(server + 60_000), age: 0, title: "new" });
    await vi.advanceTimersByTimeAsync(19_999);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(shown).toHaveBeenCalledWith({ title: "new" });
    stop();
  });

  it("asks nothing while the tab is hidden and keeps checking after a failure", async () => {
    const shown = vi.fn();
    hidden = true;
    const stop = watchPage(PAGE.works, shown);
    await vi.advanceTimersByTimeAsync(2000);
    expect(fetchMock).not.toHaveBeenCalled();

    // Back on the tab: the visibilitychange handler asks, and the network fails.
    hidden = false;
    const handler = vi.mocked(document.addEventListener).mock.calls[0]?.[1] as () => Promise<void>;
    await handler();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    answers.push({ readAt: Date.now(), date: seconds(Date.now()), title: "later" });
    await vi.advanceTimersByTimeAsync(60_000);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(shown).toHaveBeenCalledWith({ title: "later" });

    stop();
    await vi.advanceTimersByTimeAsync(300_000);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0]).toEqual(["/api/v1/site/3", { cache: "no-cache" }]);
  });
});

describe("panorama tiles", () => {
  const file = (url: string) => path.join(process.cwd(), "public", url);

  it.each(Object.entries(TILES))(
    "%s has a smaller 600 px tile cut to its grid frame",
    async (photo, tile) => {
      expect(tile && existsSync(file(tile))).toBe(true);
      const [big, small] = await Promise.all([
        sharp(file(photo)).metadata(),
        sharp(readFileSync(file(tile!))).metadata(),
      ]);
      expect(small.format).toBe("webp");
      expect(small.width).toBe(600);
      // Square frames for functions, 4:3 for public meetings (editorialGridLandscape).
      expect([1, 4 / 3]).toContain(small.width! / small.height!);
      expect(big.width! / big.height!).toBeGreaterThan(2);
      expect(statSync(file(tile!)).size).toBeLessThan(statSync(file(photo)).size);
    },
  );
});
