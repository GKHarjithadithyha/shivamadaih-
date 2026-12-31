"use client";

import Image from "next/image";
import { usePathname } from "next/navigation";

// Imported, not served from public/: the address then changes whenever the file does.
import leaders from "@/assets/hero/leaders.png";
import { locate, PAGE, pageHref, pageName } from "@/modules/site/pages";
import { pick, type SiteData } from "@/modules/site/types";

import { GALLERIES } from "./editorial-gallery";
import { HeroVideo } from "./hero-video";
import { ArrowRight, CaseStatus, MapPin, Report } from "./icons";
import { useLatest } from "./latest";
import { PageSections } from "./sections";
import { SiteLink } from "./site-link";

/** One page between the header and the footer. The language comes from the address. */
export function PageView({ page, loaded }: { page: number; loaded: SiteData }) {
  const { kn } = locate(usePathname());
  const data = useLatest(page, loaded);
  const t = (en: string, knText: string) => (kn ? knText : en);
  const org = pick(data.name, kn);
  const { hero } = data;
  const sections = <PageSections data={data} kn={kn} page={page} />;

  if (page === PAGE.about) return sections;
  if (page !== PAGE.home) {
    return (
      <div className="wrap inner">
        {/* An editorial gallery brings its own heading. */}
        {!GALLERIES[page] && (
          <>
            <small>{org}</small>
            <h1>{pageName(page, kn)}</h1>
          </>
        )}
        {sections}
      </div>
    );
  }
  return (
    <>
      <div className="homeHero">
        <div className="wrap homeHeroGrid">
          <div className="homeHeroText">
            <p className="homeWard">
              <MapPin size={16} aria-hidden />
              {t("Kengeri Kotte Ward No. 20", "ಕೆಂಗೇರಿ ಕೋಟೆ ವಾರ್ಡ್ ಸಂಖ್ಯೆ-20")}
            </p>
            <h1>{(hero && pick(hero.heading, kn)) || org}</h1>
            <p className="homeBio">
              {t("In public service since 2000.", "2000ರಿಂದ ಸಾರ್ವಜನಿಕ ಸೇವೆಯಲ್ಲಿ.")}
              <br />
              {t("Former Zilla Panchayat member.", "ಮಾಜಿ ಜಿಲ್ಲಾ ಪಂಚಾಯಿತಿ ಸದಸ್ಯರು.")}
            </p>
            <div className="homeHeroActions">
              <a className="homeButton" href="#works">
                {(hero && pick(hero.primaryLabel, kn)) || t("Explore Our Work", "ನಮ್ಮ ಕಾರ್ಯಗಳು")}
                <ArrowRight size={18} aria-hidden />
              </a>
              <SiteLink
                className="homeButton homeButtonOutline"
                href={`${pageHref(PAGE.complaints, kn)}#submit`}
              >
                <Report size={18} aria-hidden />
                {(hero && pick(hero.secondaryLabel, kn)) || t("Raise a Complaint", "ದೂರು ಸಲ್ಲಿಸಿ")}
              </SiteLink>
            </div>
            <SiteLink className="homeTextLink" href={`${pageHref(PAGE.complaints, kn)}#track`}>
              <CaseStatus size={18} aria-hidden />
              {t("Track My Complaint", "ನನ್ನ ದೂರಿನ ಸ್ಥಿತಿ")}
            </SiteLink>
          </div>
          <div className="homePortrait">
            <div className="homePortraitFrame">
              <HeroVideo />
              <Image
                className="homePortraitImage"
                src="/mla-963.webp"
                alt={org}
                fill
                sizes="(max-width: 740px) 92vw, (max-width: 1300px) 43vw, 530px"
                loading="eager"
                fetchPriority="high"
              />
            </div>
            <div className="homeGroupPhoto">
              <Image
                src={leaders}
                alt={t(`${org} with other leaders`, `ಇತರ ನಾಯಕರೊಂದಿಗೆ ${org}`)}
                // Wider than it is shown on a desktop, so that the faces come from the full-size photo.
                sizes="(max-width: 740px) 104px, 996px"
                loading="eager"
              />
            </div>
          </div>
        </div>
      </div>
      {sections}
    </>
  );
}
