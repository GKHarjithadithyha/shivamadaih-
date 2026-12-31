"use client";

import Image from "next/image";
import { usePathname } from "next/navigation";
import { memo, type ReactNode, useEffect, useEffectEvent, useLayoutEffect, useState } from "react";

import { COLLECTION_PAGES, locate, PAGE, pageHref, pageName } from "@/modules/site/pages";
import { pick, type SiteFrame, type SitePhoto } from "@/modules/site/types";

import {
  Book,
  ChevronDown,
  Close,
  Download,
  Emblem,
  Home,
  Menu,
  Person,
  Phone,
  PublicWorks,
  Report,
} from "./icons";
import { SetFrame } from "./latest";
import { SiteLink } from "./site-link";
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
  return photo ? <Image src={photo.url} alt="" width={52} height={52} unoptimized /> : <Emblem />;
}

/** A page by its name. `page` is the page that is open. */
function PageLink({
  target,
  page,
  kn,
  icon,
  ...link
}: {
  target: number;
  page: number;
  kn: boolean;
  icon?: ReactNode;
  prefetch?: false;
  onClick?: () => void;
}) {
  const label = (
    <>
      {icon}
      {pageName(target, kn)}
    </>
  );
  if (page === target && target === PAGE.complaints) {
    // Already there: back from tracking to the form, which keeps what was typed.
    return (
      <a href="#submit" aria-current="page" onClick={link.onClick}>
        {label}
      </a>
    );
  }
  return (
    <SiteLink
      {...link}
      href={pageHref(target, kn)}
      aria-current={page === target ? "page" : undefined}
    >
      {label}
    </SiteLink>
  );
}

/** Header, menu and footer. They stay in place while the page between them changes. */
export function Portal({
  loaded,
  year,
  children,
}: {
  loaded: SiteFrame;
  year: string;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const { page, kn, event } = locate(pathname);
  const home = pathname === "/" || pathname === "/kn" || pathname === "/auto";
  const [site, setSite] = useState(loaded);
  const [menu, setMenu] = useState(false);
  const [more, setMore] = useState(false);
  const t = (en: string, knText: string) => (kn ? knText : en);
  const org = pick(site.name, kn);

  const close = () => {
    setMenu(false);
    // The phone menu keeps its accordion while it fades out; reopening resets it.
    if (!menu) setMore(false);
  };
  const dismiss = useEffectEvent(close);
  const nav = (target: number, icon?: ReactNode) => (
    <PageLink key={target} target={target} page={page} kn={kn} icon={icon} onClick={close} />
  );
  const menuIcon = { className: "menuIcon", size: 17, "aria-hidden": true };

  useEffect(() => {
    if (!menu && !more) return;
    const reset = () => {
      setMenu(false);
      setMore(false);
    };
    const outside = (event: Event) => {
      const inside = menu ? "#main-nav, .hamb" : ".island";
      if (!(event.target as HTMLElement).closest(inside)) dismiss();
    };
    const keyboard = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (more) {
          setMore(false);
          document.querySelector<HTMLButtonElement>("#work-toggle")?.focus();
          return;
        }
        dismiss();
        document.querySelector<HTMLButtonElement>(".hamb")?.focus();
      }
    };
    const resize = window.matchMedia("(max-width:1270px)");
    resize.addEventListener("change", reset);
    window.addEventListener("popstate", reset); // the Back button shows another page
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", keyboard);
    return () => {
      resize.removeEventListener("change", reset);
      window.removeEventListener("popstate", reset);
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", keyboard);
    };
  }, [menu, more]);

  // Before the browser can fetch "/" ahead of a tap: next.config.mjs reads this cookie there.
  useLayoutEffect(() => {
    // An event's own page keeps the title the server gave it: the event's name.
    if (!event) document.title = `${pageName(page, kn)} | ${org}`;
    document.cookie = `site_lang=${kn ? "kn" : "en"};path=/;max-age=31536000;samesite=lax`;
  }, [kn, page, org, event]);

  // A plain "#section" link adds a history entry that Next.js does not know, and the Back button
  // would later change the address but not the page. Rewriting the entry makes it known. The
  // tracking form does this itself, because its links hold a private token.
  useEffect(() => {
    const adopt = () => {
      if (!history.state && !location.hash.startsWith("#track=")) {
        history.replaceState(null, "", location.href);
      }
    };
    window.addEventListener("hashchange", adopt);
    return () => window.removeEventListener("hashchange", adopt);
  }, []);

  // Changes the address without a reload, so an open project or an unsent form is kept.
  function language(next: boolean) {
    history.replaceState(null, "", pageHref(page, next, event) + location.search + location.hash);
    setMenu(false);
    setMore(false);
  }

  return (
    <SetFrame value={setSite}>
      <a className="sr-only focus:not-sr-only" href="#main">
        {t("Skip to content", "ವಿಷಯಕ್ಕೆ ಹೋಗಿ")}
      </a>
      <header className="siteHeader">
        <div className="island">
          <SiteLink
            className="brand"
            href={pageHref(PAGE.home, kn)}
            onClick={(event) => {
              close();
              // On the home page itself: back to the top. A click for a new tab stays a link.
              if (!home || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
              event.preventDefault();
              window.scrollTo({ top: 0 });
            }}
          >
            <Logo photo={site.logo} />
            <div>
              {org}
              <em>{t("Public Service Portal", "ಜನಸೇವಾ ತಾಣ")}</em>
            </div>
          </SiteLink>
          <nav
            id="main-nav"
            aria-label={t("Main navigation", "ಮುಖ್ಯ ಮೆನು")}
            className={menu ? "open" : ""}
          >
            {nav(PAGE.home, <Home {...menuIcon} />)}
            {nav(PAGE.about, <Person {...menuIcon} />)}
            <div className="relative">
              <button
                id="work-toggle"
                className={OUR_WORK.includes(page) ? "selected" : ""}
                aria-expanded={more}
                aria-controls="work-links"
                onClick={() => setMore(!more)}
              >
                <PublicWorks {...menuIcon} />
                {t("Our Work", "ನಮ್ಮ ಕಾರ್ಯಗಳು")}
                <ChevronDown size={15} aria-hidden />
              </button>
              {/* Stays in the page so that it can fade out; closed, nav.css takes it out of reach. */}
              <div id="work-links" className="drop">
                {OUR_WORK.map((target) => nav(target))}
              </div>
            </div>
            {nav(PAGE.complaints, <Report {...menuIcon} />)}
            {nav(PAGE.contact, <Phone {...menuIcon} />)}
            {site.bookUrl && (
              <div className="menuBook">
                <a href={site.bookUrl} onClick={() => setMenu(false)}>
                  <Book size={16} aria-hidden="true" />
                  <span>{t("Download Book", "ಪುಸ್ತಕ ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ")}</span>
                  <Download size={16} aria-hidden="true" />
                </a>
              </div>
            )}
          </nav>
          <div className="switch" role="group" aria-label={t("Language", "ಭಾಷೆ")}>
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
            {menu ? <Close /> : <Menu />}
          </button>
        </div>
      </header>
      <main id="main" className={home ? "publicHome" : "publicPage"} inert={menu}>
        {children}
      </main>
      <footer className={home ? "siteFooter homeFooter" : "siteFooter"} inert={menu}>
        <FooterContent site={site} page={page} kn={kn} year={year} />
      </footer>
    </SetFrame>
  );
}

/** Apart from the header, so opening the menu does not draw it again. */
const FooterContent = memo(function FooterContent({
  site,
  page,
  kn,
  year,
}: {
  site: SiteFrame;
  page: number;
  kn: boolean;
  year: string;
}) {
  const t = (en: string, knText: string) => (kn ? knText : en);
  const org = pick(site.name, kn);
  // Thirteen links that few visitors use: not fetched ahead.
  const nav = (target: number) => (
    <PageLink key={target} target={target} page={page} kn={kn} prefetch={false} />
  );
  return (
    <div className="wrap">
      <SiteLink className="footerName" href={pageHref(PAGE.home, kn)} prefetch={false}>
        {org}
      </SiteLink>
      <address>
        {pick(site.address, kn) && <span>{pick(site.address, kn)}</span>}
        {pick(site.timings, kn) && <span>{pick(site.timings, kn)}</span>}
        {site.phone && <a href={`tel:${site.phone.replaceAll(/[^\d+]/g, "")}`}>{site.phone}</a>}
        {site.email && <a href={`mailto:${site.email}`}>{site.email}</a>}
      </address>
      {/* Not a <nav>: the site styles that element as the header menu. */}
      <div className="footerNav" role="navigation" aria-label={t("Footer", "ಅಡಿಟಿಪ್ಪಣಿ")}>
        {FOOTER.map((target) => nav(target))}
      </div>
      {site.social.length > 0 && (
        <div className="footerRow">
          <SocialLinks social={site.social} />
        </div>
      )}
      <div className="footerCredit">
        <p>
          {nav(PAGE.privacy)}
          <span>
            © {year} {org}
          </span>
        </p>
        <p>
          <a
            className="madeBy"
            href="https://www.florixtechnologies.com/"
            target="_blank"
            rel="noopener noreferrer"
          >
            <Image src="/images/florix-mark.webp" alt="" width={141} height={160} unoptimized />
            <span>
              <span>{t("Designed & Developed by", "ವಿನ್ಯಾಸ ಮತ್ತು ಅಭಿವೃದ್ಧಿ")}</span>{" "}
              <strong>Florix Technologies</strong>
            </span>
          </a>
        </p>
      </div>
    </div>
  );
});
