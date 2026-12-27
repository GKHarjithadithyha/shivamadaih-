"use client";

import { ArrowRight, Construction, FilePenLine, SearchCheck } from "lucide-react";
import { getImageProps } from "next/image";
import { usePathname } from "next/navigation";
import { preload } from "react-dom";

import { locate, PAGE, pageHref, pageName } from "@/modules/site/pages";
import { pick, type SiteData } from "@/modules/site/types";

import { GALLERIES } from "./editorial-gallery";
import { HeroVideo } from "./hero-video";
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
  // It fills the first screen of a phone, so it is asked for ahead of the scripts.
  preload("/hero-mobile.webp", { as: "image", fetchPriority: "high", media: "(max-width:700px)" });
  return (
    <>
      <div className="mast">
        <HeroVideo />
        {/* Phones get their own artwork; wider screens keep the CMS portrait. */}
        <picture className="contents">
          <source media="(max-width:700px)" srcSet="/hero-mobile.webp" width={900} height={1600} />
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
                {(hero && pick(hero.primaryLabel, kn)) || t("Explore Our Work", "ನಮ್ಮ ಕಾರ್ಯಗಳು")}
                <ArrowRight size={18} />
              </a>
              <SiteLink className="btn outlineBtn" href={`${pageHref(PAGE.complaints, kn)}#submit`}>
                <FilePenLine size={18} />
                {(hero && pick(hero.secondaryLabel, kn)) || t("Raise a Complaint", "ದೂರು ಸಲ್ಲಿಸಿ")}
              </SiteLink>
            </div>
            <SiteLink className="link" href={`${pageHref(PAGE.complaints, kn)}#track`}>
              <SearchCheck />
              <span className="max-[700px]:hidden">{t("Track My Complaint", "ನನ್ನ ದೂರಿನ ಸ್ಥಿತಿ")}</span>
              <span className="min-[701px]:hidden">{t("Track Complaint", "ದೂರಿನ ಸ್ಥಿತಿ")}</span>
            </SiteLink>
          </div>
        </div>
      </div>
      {sections}
    </>
  );
}
