"use client";

import { ArrowRight, ExternalLink, Newspaper } from "lucide-react";
import Image from "next/image";
import { useState } from "react";

import { pick, type SiteData } from "@/modules/site/types";

type NewsCard = SiteData["news"][number];

const CATEGORIES = [
  ["", "All news", "ಎಲ್ಲಾ ಸುದ್ದಿ"],
  ["newspaper", "Newspaper", "ಪತ್ರಿಕೆ"],
  ["press_release", "Press releases", "ಪತ್ರಿಕಾ ಪ್ರಕಟಣೆ"],
  ["announcement", "Announcements", "ಪ್ರಕಟಣೆಗಳು"],
  ["interview", "Interviews", "ಸಂದರ್ಶನಗಳು"],
  ["video", "Videos", "ವಿಡಿಯೋಗಳು"],
  ["social_media", "Social media", "ಸಾಮಾಜಿಕ ಮಾಧ್ಯಮ"],
] as const;

const categoryName = (id: string, kn: boolean) =>
  CATEGORIES.find(([key]) => key === id)?.[kn ? 2 : 1] ?? "";

// Fixed day-month-year, so server and browser render the same text.
const showDate = (date: string) => date.split("-").reverse().join("-");

export function NewsList({
  items,
  kn,
  home = false,
}: {
  items: NewsCard[];
  kn: boolean;
  home?: boolean;
}) {
  const [category, setCategory] = useState("");
  const [limit, setLimit] = useState(12);
  const t = (en: string, knText: string) => (kn ? knText : en);
  const present = CATEGORIES.filter(([id]) => !id || items.some((item) => item.category === id));
  const shown = items.filter((item) => !category || item.category === category);

  return (
    <>
      {!home && present.length > 2 && (
        <div className="albumFilters">
          {present.map(([id]) => (
            <button
              key={id}
              aria-pressed={category === id}
              className={category === id ? "btn" : "btn outlineBtn"}
              onClick={() => {
                setCategory(id);
                setLimit(12);
              }}
            >
              {categoryName(id, kn)}
            </button>
          ))}
        </div>
      )}
      {shown.length === 0 && (
        <p className="empty">
          <Newspaper />
          {t(
            "No published news yet. Please check back later.",
            "ಇನ್ನೂ ಸುದ್ದಿ ಪ್ರಕಟವಾಗಿಲ್ಲ. ನಂತರ ಪರಿಶೀಲಿಸಿ.",
          )}
        </p>
      )}
      <div className="cards">
        {shown.slice(0, home ? 3 : limit).map((item) => (
          <article key={item.id} className="box">
            {item.cover && (
              <Image
                className="cover"
                src={item.cover.url}
                alt={pick(item.cover.alt, kn) || pick(item.title, kn)}
                width={item.cover.width}
                height={item.cover.height}
                sizes="(max-width:700px) 92vw, 420px"
              />
            )}
            <small>
              {categoryName(item.category, kn)} ·{" "}
              <time dateTime={item.newsDate}>{showDate(item.newsDate)}</time>
            </small>
            <h3>{pick(item.title, kn)}</h3>
            <p>{pick(item.description, kn).replaceAll("**", "")}</p>
            {item.sourceUrl && (
              <a className="link" href={item.sourceUrl} target="_blank" rel="noopener noreferrer">
                {item.sourceName || t("Read the full story", "ಪೂರ್ಣ ಸುದ್ದಿ ಓದಿ")}{" "}
                <ExternalLink size={16} aria-hidden />
                <span className="sr-only">
                  {t("(opens in a new tab)", "(ಹೊಸ ಟ್ಯಾಬ್‌ನಲ್ಲಿ ತೆರೆಯುತ್ತದೆ)")}
                </span>
              </a>
            )}
            {!item.sourceUrl && item.sourceName && <p>{item.sourceName}</p>}
          </article>
        ))}
      </div>
      {!home && shown.length > limit && (
        <button className="btn mt-6" onClick={() => setLimit(limit + 12)}>
          {t("Load more", "ಇನ್ನಷ್ಟು")} <ArrowRight size={17} />
        </button>
      )}
    </>
  );
}
