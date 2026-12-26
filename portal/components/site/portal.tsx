"use client";

import {
  ArrowRight,
  BookOpen,
  Briefcase,
  ChevronDown,
  Construction,
  Download,
  FilePenLine,
  House,
  Landmark,
  Menu,
  MessageSquareText,
  Phone,
  SearchCheck,
  UserRound,
  X,
} from "lucide-react";
import Image, { getImageProps } from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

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
  PAGE.publication,
  PAGE.complaints,
  PAGE.contact,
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
  const t = (en: string, knText: string) => (kn ? knText : en);
  const org = pick(data.name, kn);
  const { hero } = data;
  const book = data.publications.find((p) => p.language === "kn" && p.downloadUrl);

  const nav = (target: number, icon?: ReactNode) => (
    <a key={target} href={pageHref(target, kn)} aria-current={page === target ? "page" : undefined}>
      {icon}
      {pageName(target, kn)}
    </a>
  );
  const menuIcon = { className: "menuIcon", size: 17, "aria-hidden": true };

  useEffect(() => {
    if (!menu && !more) return;
    const close = () => {
      setMenu(false);
      // The phone menu keeps its accordion while it fades out; reopening resets it.
      if (!menu) setMore(false);
    };
    const resized = () => {
      setMenu(false);
      setMore(false);
    };
    const outside = (event: Event) => {
      const inside = menu ? "#main-nav, .hamb" : "header";
      if (!(event.target as HTMLElement).closest(inside)) close();
    };
    const keyboard = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        close();
        document.querySelector<HTMLButtonElement>(".hamb")?.focus();
      }
    };
    const resize = window.matchMedia("(max-width:1270px)");
    resize.addEventListener("change", resized);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", keyboard);
    return () => {
      resize.removeEventListener("change", resized);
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
            {nav(PAGE.home, <House {...menuIcon} />)}
            {nav(PAGE.about, <UserRound {...menuIcon} />)}
            <div className="relative">
              <button
                className={COLLECTION_PAGES.includes(page) ? "selected" : ""}
                aria-expanded={more}
                onClick={() => setMore(!more)}
              >
                <Briefcase {...menuIcon} />
                {t("Our Work", "ನಮ್ಮ ಕಾರ್ಯಗಳು")}
                <ChevronDown size={15} />
              </button>
              {more && <div className="drop">{OUR_WORK.map((target) => nav(target))}</div>}
            </div>
            {nav(PAGE.complaints, <MessageSquareText {...menuIcon} />)}
            {nav(PAGE.contact, <Phone {...menuIcon} />)}
            {book?.downloadUrl && (
              <div className="menuBook">
                <a href={book.downloadUrl} onClick={() => setMenu(false)}>
                  <BookOpen size={16} aria-hidden="true" />
                  <span>{t("Download Book", "ಪುಸ್ತಕ ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ")}</span>
                  <Download size={16} aria-hidden="true" />
                </a>
              </div>
            )}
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
              aria-label="English"
            >
              <span className="max-[700px]:hidden">English</span>
              <span className="min-[701px]:hidden">EN</span>
            </button>
          </div>
          <button
            className="hamb"
            aria-label={t("Menu", "ಮೆನು")}
            aria-controls="main-nav"
            aria-expanded={menu}
            onClick={() => {
              setMenu(!menu);
              if (!menu) setMore(false);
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
              {/* Phones get their own artwork; wider screens keep the CMS portrait. */}
              <picture className="contents">
                <source
                  media="(max-width:700px)"
                  srcSet="/hero-mobile.webp"
                  width={900}
                  height={1600}
                />
                <img
                  {...getImageProps({
                    className: "leader",
                    src: hero?.photo?.url ?? "/mla-963.webp",
                    alt: "",
                    width: hero?.photo?.width ?? 963,
                    height: hero?.photo?.height ?? 1280,
                    sizes: "48vw",
                    loading: "eager",
                    fetchPriority: "high",
                  }).props}
                  alt={(hero?.photo && pick(hero.photo.alt, kn)) || org}
                />
              </picture>
              <div className="wrap">
                <div className="intro">
                  {/* On phones this block sits in the sky of the artwork. */}
                  <div className="introHead">
                    <h1>
                      <span className="max-[700px]:hidden">
                        {(hero && pick(hero.heading, kn)) || org}
                      </span>
                      <span className="min-[701px]:hidden">{org}</span>
                    </h1>
                    <p className="heroBio">
                      {t("In public service since 2000.", "2000ರಿಂದ ಸಾರ್ವಜನಿಕ ಸೇವೆಯಲ್ಲಿ.")}
                      <br />
                      {t("Former Zilla Panchayat member.", "ಮಾಜಿ ಜಿಲ್ಲಾ ಪಂಚಾಯಿತಿ ಸದಸ್ಯರು.")}
                    </p>
                  </div>
                  <p className="introText whitespace-pre-line">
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
                    <span className="max-[700px]:hidden">
                      {t("Track My Complaint", "ನನ್ನ ದೂರಿನ ಸ್ಥಿತಿ")}
                    </span>
                    <span className="min-[701px]:hidden">{t("Track Complaint", "ದೂರಿನ ಸ್ಥಿತಿ")}</span>
                  </a>
                </div>
              </div>
            </div>
            <PageSections data={data} kn={kn} page={page} />
          </>
        ) : page === PAGE.about ? (
          <PageSections data={data} kn={kn} page={page} />
        ) : (
          <div className="wrap inner">
            <small>{org}</small>
            <h1>{pageName(page, kn)}</h1>
            <PageSections data={data} kn={kn} page={page} />
          </div>
        )}
      </main>
      <footer className="siteFooter" inert={menu}>
        <div className="wrap">
          <a className="footerName" href={pageHref(PAGE.home, kn)}>
            {org}
          </a>
          <address>
            {pick(data.address, kn) && <span>{pick(data.address, kn)}</span>}
            {pick(data.timings, kn) && <span>{pick(data.timings, kn)}</span>}
            {data.phone && <a href={`tel:${data.phone.replaceAll(/[^\d+]/g, "")}`}>{data.phone}</a>}
            {data.email && <a href={`mailto:${data.email}`}>{data.email}</a>}
          </address>
          {/* Not a <nav>: the site styles that element as the header menu. */}
          <div className="footerNav" role="navigation" aria-label={t("Footer", "ಅಡಿಟಿಪ್ಪಣಿ")}>
            {FOOTER.map((target) => nav(target))}
          </div>
          {data.social.length > 0 && (
            <div className="footerRow">
              <SocialLinks social={data.social} />
            </div>
          )}
          <div className="footerCredit">
            <p>
              {nav(PAGE.privacy)}
              <span>
                © {new Date().getFullYear()} {org}
              </span>
            </p>
            <p>
              <span>{t("Designed & Developed by", "ವಿನ್ಯಾಸ ಮತ್ತು ಅಭಿವೃದ್ಧಿ:")}</span>
              <a
                href="https://www.florixtechnologies.com/"
                target="_blank"
                rel="noopener noreferrer"
              >
                Florix Technologies
              </a>
            </p>
          </div>
        </div>
      </footer>
    </>
  );
}
