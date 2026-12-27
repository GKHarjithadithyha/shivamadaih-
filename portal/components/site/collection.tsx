"use client";

import { ArrowRight } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";

import { pick, type SitePost } from "@/modules/site/types";

import { PhotoGrid } from "./gallery";

/** Paragraphs, "- " lists and **bold**, as typed in the admin editor. */
export function Rich({ text }: { text: string }) {
  return (
    <div className="rich">
      {text.split(/\n\s*\n/).map((paragraph, i) =>
        /^[-*] /.test(paragraph) ? (
          <ul key={i}>
            {paragraph.split("\n").map((line, j) => (
              <li key={j}>{line.replace(/^[-*] /, "")}</li>
            ))}
          </ul>
        ) : (
          <p key={i}>
            {paragraph
              .split(/(\*\*.*?\*\*)/g)
              .map((part, k) =>
                part.startsWith("**") ? <strong key={k}>{part.slice(2, -2)}</strong> : part,
              )}
          </p>
        ),
      )}
    </div>
  );
}

export function Collection({
  posts,
  kn,
  home = false,
}: {
  posts: SitePost[];
  kn: boolean;
  home?: boolean;
}) {
  const [tag, setTag] = useState("");
  const [max, setMax] = useState(12);
  const [openId, setOpenId] = useState<string>();
  const open = posts.find((post) => post.id === openId);
  const trigger = useRef<HTMLButtonElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const scrollY = useRef(0);
  const t = (en: string, knText: string) => (kn ? knText : en);

  const tags = [
    ...new Map(posts.flatMap((post) => post.tags.map((item) => [item.id, item]))).values(),
  ];
  const shown = posts.filter((post) => !tag || post.tags.some((item) => item.id === tag));
  const tagNames = (post: SitePost) => post.tags.map((item) => pick(item.name, kn)).join(" · ");

  useEffect(() => {
    if (open) back.current?.focus();
  }, [open]);

  function close() {
    setOpenId(undefined);
    requestAnimationFrame(() => {
      trigger.current?.focus({ preventScroll: true });
      window.scrollTo({ top: scrollY.current, behavior: "instant" });
    });
  }

  function openPost(post: SitePost, from: HTMLButtonElement) {
    trigger.current = from;
    scrollY.current = window.scrollY;
    setOpenId(post.id);
  }

  return (
    <>
      <div hidden={!!open}>
        {tags.length > 0 && (
          <div className="toolbar filters">
            {tags.map((item) => (
              <button
                key={item.id}
                aria-pressed={tag === item.id}
                onClick={() => {
                  setTag(tag === item.id ? "" : item.id);
                  setMax(12);
                }}
              >
                {pick(item.name, kn)}
              </button>
            ))}
            {tag && (
              <button onClick={() => setTag("")}>{t("Clear filters", "ಆಯ್ಕೆ ತೆರವುಗೊಳಿಸಿ")}</button>
            )}
          </div>
        )}
        {shown.length === 0 && (
          <p className="empty">
            {t(
              "No published entries yet. Please check back later.",
              "ಇನ್ನೂ ಪ್ರಕಟಣೆಗಳಿಲ್ಲ. ನಂತರ ಪರಿಶೀಲಿಸಿ.",
            )}
          </p>
        )}
        <div className="portfolio">
          {shown.slice(0, home ? 3 : max).map((post) => (
            <button
              key={post.id}
              className="post"
              onClick={(event) => openPost(post, event.currentTarget)}
            >
              {post.photos[0] && (
                <Image
                  src={post.photos[0].url}
                  alt=""
                  width={post.photos[0].width}
                  height={post.photos[0].height}
                  sizes="(max-width:700px) 92vw, (max-width:1050px) 45vw, 30vw"
                />
              )}
              <span>{tagNames(post)}</span>
              <strong>{pick(post.title, kn)}</strong>
              <p>{pick(post.description, kn).replaceAll("**", "").slice(0, 145)}</p>
              <span>
                {t("View details", "ವಿವರ ನೋಡಿ")} <ArrowRight size={17} />
              </span>
            </button>
          ))}
        </div>
        {!home && max < shown.length && (
          <button className="btn" onClick={() => setMax(max + 12)}>
            {t("Load more", "ಇನ್ನಷ್ಟು")}
          </button>
        )}
      </div>
      {open && (
        <article className="detail">
          <button className="link" ref={back} onClick={close}>
            ← {t("Back to list", "ಪಟ್ಟಿಗೆ ಹಿಂತಿರುಗಿ")}
          </button>
          <h2>{pick(open.title, kn)}</h2>
          <strong>{tagNames(open)}</strong>
          <Rich text={pick(open.description, kn)} />
          {open.photos.length > 0 && <PhotoGrid post={open} kn={kn} />}
        </article>
      )}
    </>
  );
}
