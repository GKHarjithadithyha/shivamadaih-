"use client";

import { ArrowRight, ImageOff } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";

import { pick, type SitePost } from "@/modules/site/types";

import { PhotoGrid, SlideControls, useSlideshow } from "./gallery";
import { SiteLink } from "./site-link";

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
  showcase,
}: {
  posts: SitePost[];
  kn: boolean;
  home?: boolean;
  /** On phones the list becomes one framed slideshow with this heading and text. */
  showcase?: ShowcaseProps;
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
        <div className={showcase ? "max-[700px]:hidden" : undefined}>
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
        </div>
        {showcase && (
          <div className="min-[701px]:hidden">
            <ProjectShowcase key={tag} {...showcase} posts={shown} kn={kn} onOpen={openPost} />
          </div>
        )}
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

interface ShowcaseProps {
  title: string;
  /** Short description under the projects. */
  about: string;
  /** Label of the link to the section page. */
  more: string;
  href: string;
}

/** Phone view of the home page projects: one framed project at a time. */
function ProjectShowcase({
  posts,
  kn,
  onOpen,
  title,
  about,
  more,
  href,
}: ShowcaseProps & {
  posts: SitePost[];
  kn: boolean;
  onOpen: (post: SitePost, from: HTMLButtonElement) => void;
}) {
  const t = (en: string, knText: string) => (kn ? knText : en);
  const count = posts.length;
  const { frame, track, current, loads, onArrival, reduced, stopped, toggle, step, trackEvents } =
    useSlideshow(count);

  return (
    <div
      ref={frame}
      className="showcase plan"
      role="region"
      aria-roledescription={count > 1 ? t("carousel", "ಚಿತ್ರಸರಣಿ") : undefined}
      aria-label={title}
    >
      <h2>{title}</h2>
      {count === 0 ? (
        <p className="projectEmpty">
          {t("No published entries yet. Please check back later.", "ಇನ್ನೂ ಪ್ರಕಟಣೆಗಳಿಲ್ಲ. ನಂತರ ಪರಿಶೀಲಿಸಿ.")}
        </p>
      ) : (
        <div ref={track} className="showcaseTrack" {...trackEvents}>
          {[...posts, ...posts.slice(0, count > 1 ? 1 : 0)].map((post, position) => {
            const copy = position === count;
            const photo = post.photos[0];
            const name = pick(post.title, kn);
            const summary = pick(post.description, kn)
              .replaceAll("**", "")
              .replace(/^[-*] /gm, "");
            const tags = post.tags.map((item) => pick(item.name, kn)).join(" · ");
            return (
              <button
                key={(copy ? "copy:" : "") + post.id}
                className="projectSlide"
                aria-hidden={copy || undefined}
                tabIndex={position === current ? 0 : -1}
                onClick={(event) => onOpen(post, event.currentTarget)}
              >
                <span className="projectPhoto">
                  {!photo ? (
                    <ImageOff size={28} aria-hidden />
                  ) : loads(position) ? (
                    <Image
                      src={photo.url}
                      alt={pick(photo.alt, kn) || name}
                      fill
                      sizes="(max-width:700px) 90vw, 1px"
                      loading="eager"
                      onLoad={onArrival}
                    />
                  ) : (
                    <span className="sr-only">{pick(photo.alt, kn) || name}</span>
                  )}
                </span>
                {tags && <small>{tags}</small>}
                {name && <strong>{name}</strong>}
                {summary && <span className="projectSummary">{summary}</span>}
                <span className="projectMore">
                  {t("View details", "ವಿವರ ನೋಡಿ")} <ArrowRight size={15} />
                </span>
              </button>
            );
          })}
        </div>
      )}
      {count > 1 && (
        <SlideControls
          {...{ count, current, reduced, stopped, toggle, step, kn }}
          previous={t("Previous project", "ಹಿಂದಿನ ಯೋಜನೆ")}
          next={t("Next project", "ಮುಂದಿನ ಯೋಜನೆ")}
        />
      )}
      <p>{about}</p>
      <SiteLink className="link" href={href}>
        {more} <ArrowRight size={16} />
      </SiteLink>
    </div>
  );
}
