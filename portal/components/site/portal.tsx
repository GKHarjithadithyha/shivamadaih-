"use client";

import {
  ArrowRight,
  ChevronDown,
  Construction,
  FilePenLine,
  Landmark,
  Menu,
  SearchCheck,
  X,
} from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { COLLECTION_PAGES, PAGE, pageHref, pageName } from "@/modules/site/pages";
import { pick, type SiteData, type SitePhoto } from "@/modules/site/types";

import { HeroVideo } from "./hero-video";
import { PageSections } from "./sections";
import { SocialLinks } from "./social-links";

const OUR_WORK = [...COLLECTION_PAGES, PAGE.gallery, PAGE.news];
const FOOTER = [
  PAGE.home,
  PAGE.about,
  PAGE.constituency,
  ...OUR_WORK,
  PAGE.complaints,
  PAGE.publication,
  PAGE.contact,
  PAGE.privacy,
  PAGE.accessibility,
];

function Logo({ photo }: { photo: SitePhoto | null }) {
  return photo ? (
    <Image src={photo.url} alt="" width={52} height={52} unoptimized />
  ) : (
    <span>
      <Landmark size={30} />
    </span>
  );
}

export function Portal({
  page,
  initialKn,
  data,
}: {
  page: number;
  initialKn: boolean;
  data: SiteData;
}) {
  const router = useRouter();
  const [kn, setKn] = useState(initialKn);
  const [menu, setMenu] = useState(false);
  const [more, setMore] = useState(false);
  const [large, setLarge] = useState(false);
  const t = (en: string, knText: string) => (kn ? knText : en);
  const org = pick(data.name, kn);
  const { hero } = data;

  const nav = (target: number) => (
    <a key={target} href={pageHref(target, kn)} aria-current={page === target ? "page" : undefined}>
      {pageName(target, kn)}
    </a>
  );

  useEffect(() => {
    if (!menu && !more) return;
    const close = () => {
      setMenu(false);
      setMore(false);
    };
    const outside = (event: Event) => {
      if (!(event.target as HTMLElement).closest("header")) close();
    };
    const keyboard = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        close();
        document.querySelector<HTMLButtonElement>(".hamb")?.focus();
      }
    };
    const resize = window.matchMedia("(max-width:1270px)");
    resize.addEventListener("change", close);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", keyboard);
    return () => {
      resize.removeEventListener("change", close);
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", keyboard);
    };
  }, [menu, more]);

  // Picks up newly published content without a reload; React keeps what the visitor typed.
  useEffect(() => {
    const refresh = () => {
      if (!document.hidden) router.refresh();
    };
    const timer = setInterval(refresh, 60_000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [router]);

  useEffect(() => {
    document.documentElement.lang = kn ? "kn" : "en";
    document.title = `${pageName(page, kn)} | ${org}`;
    document.cookie = `site_lang=${kn ? "kn" : "en"};path=/;max-age=31536000;samesite=lax`;
  }, [kn, page, org]);

  // Changes the address without a reload, so an open project or an unsent form is kept.
  function language(next: boolean) {
    setKn(next);
    history.replaceState(history.state, "", pageHref(page, next) + location.search + location.hash);
    setMenu(false);
    setMore(false);
  }

  return (
    <>
      <a className="sr-only focus:not-sr-only" href="#main">
        {t("Skip to content", "ವಿಷಯಕ್ಕೆ ಹೋಗಿ")}
      </a>
      <header>
        <div className="stripe" />
        <div className="wrap flex items-center justify-between gap-3">
          <a className="brand" href={pageHref(PAGE.home, kn)}>
            <Logo photo={data.logo} />
            <div>
              {org}
              <em>{t("Public service portal", "ಜನಸೇವಾ ತಾಣ")}</em>
            </div>
          </a>
          <nav
            id="main-nav"
            aria-label={t("Main navigation", "ಮುಖ್ಯ ಮೆನು")}
            className={menu ? "open" : ""}
          >
            {nav(PAGE.home)}
            {nav(PAGE.about)}
            <div className="relative">
              <button
                className={COLLECTION_PAGES.includes(page) ? "selected" : ""}
                aria-expanded={more}
                onClick={() => setMore(!more)}
              >
                {t("Our Work", "ನಮ್ಮ ಕಾರ್ಯಗಳು")}
                <ChevronDown size={15} />
              </button>
              {more && <div className="drop">{OUR_WORK.map(nav)}</div>}
            </div>
            {nav(PAGE.complaints)}
            {nav(PAGE.publication)}
            {nav(PAGE.contact)}
          </nav>
          <div className="switch">
            <button
              className={kn ? "chosen" : ""}
              aria-pressed={kn}
              onClick={() => language(true)}
              lang="kn"
            >
              ಕನ್ನಡ
            </button>
            <button
              className={kn ? "" : "chosen"}
              aria-pressed={!kn}
              onClick={() => language(false)}
              lang="en"
            >
              English
            </button>
          </div>
          <button
            className="hamb"
            aria-label={t("Menu", "ಮೆನು")}
            aria-controls="main-nav"
            aria-expanded={menu}
            onClick={() => {
              setMenu(!menu);
              setMore(false);
            }}
          >
            {menu ? <X /> : <Menu />}
          </button>
        </div>
      </header>
      <main id="main" inert={menu}>
        {page === PAGE.home ? (
          <>
            <div className="mast">
              <HeroVideo />
              <Image
                className="leader"
                src={hero?.photo?.url ?? "/mla-963.webp"}
                alt={(hero?.photo && pick(hero.photo.alt, kn)) || org}
                width={hero?.photo?.width ?? 963}
                height={hero?.photo?.height ?? 1280}
                sizes="(max-width:700px) 92vw, 48vw"
                loading="eager"
                fetchPriority="high"
              />
              <div className="wrap">
                <div className="intro">
                  <h1>{(hero && pick(hero.heading, kn)) || org}</h1>
                  <p className="whitespace-pre-line">
                    {(hero && pick(hero.description, kn)) ||
                      t(
                        "Explore local projects, report a concern or check how your complaint is progressing.",
                        "ಸ್ಥಳೀಯ ಯೋಜನೆಗಳನ್ನು ನೋಡಿ, ಸಮಸ್ಯೆಯನ್ನು ತಿಳಿಸಿ ಅಥವಾ ನಿಮ್ಮ ದೂರಿನ ಪ್ರಗತಿಯನ್ನು ಪರಿಶೀಲಿಸಿ.",
                      )}
                  </p>
                  <div className="actions">
                    <a className="btn" href="#works">
                      <Construction size={18} />
                      {(hero && pick(hero.primaryLabel, kn)) ||
                        t("Explore Our Work", "ನಮ್ಮ ಕಾರ್ಯಗಳು")}
                      <ArrowRight size={18} />
                    </a>
                    <a className="btn outlineBtn" href={`${pageHref(PAGE.complaints, kn)}#submit`}>
                      <FilePenLine size={18} />
                      {(hero && pick(hero.secondaryLabel, kn)) ||
                        t("Raise a Complaint", "ದೂರು ಸಲ್ಲಿಸಿ")}
                    </a>
                  </div>
                  <a className="link" href={`${pageHref(PAGE.complaints, kn)}#track`}>
                    <SearchCheck />
                    {t("Track My Complaint", "ನನ್ನ ದೂರಿನ ಸ್ಥಿತಿ")}
                  </a>
                </div>
              </div>
            </div>
            <PageSections data={data} kn={kn} page={page} />
          </>
        ) : (
          <div className="wrap inner">
            <small>{org}</small>
            <h1>{pageName(page, kn)}</h1>
            <PageSections data={data} kn={kn} page={page} />
          </div>
        )}
      </main>
      <footer inert={menu}>
        <div className="wrap">
          <a className="brand" href={pageHref(PAGE.home, kn)}>
            <Logo photo={data.footerLogo} />
            {org}
          </a>
          <p>
            {[
              pick(data.address, kn),
              data.phone && (
                <a key="phone" href={`tel:${data.phone.replaceAll(/[^\d+]/g, "")}`}>
                  {data.phone}
                </a>
              ),
              data.email && (
                <a key="email" href={`mailto:${data.email}`}>
                  {data.email}
                </a>
              ),
              pick(data.timings, kn),
            ]
              .filter(Boolean)
              .flatMap((part, i) => (i ? [" · ", part] : [part]))}
          </p>
          <div className="my-7 flex flex-wrap gap-5">{FOOTER.map(nav)}</div>
          {data.social.length > 0 && (
            <div className="my-7 flex flex-wrap gap-5">
              <SocialLinks social={data.social} />
            </div>
          )}
          <button
            aria-label={t("Larger text", "ದೊಡ್ಡ ಅಕ್ಷರ")}
            aria-pressed={large}
            onClick={() => {
              document.documentElement.style.fontSize = large ? "100%" : "120%";
              setLarge(!large);
            }}
          >
            A+
          </button>
          <hr />
          <p className="mt-5">
            © {new Date().getFullYear()} {org} · Designed and Developed by SEEABLE Hub
          </p>
        </div>
      </footer>
    </>
  );
}
