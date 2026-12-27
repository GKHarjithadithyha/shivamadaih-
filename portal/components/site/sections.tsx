"use client";

import { ArrowRight, MapPin } from "lucide-react";
import Image from "next/image";
import type { ComponentProps } from "react";

import { COLLECTION_PAGES, PAGE, pageHref, pageName } from "@/modules/site/pages";
import { pick, type SiteData, type SitePost, type SitePublication } from "@/modules/site/types";

import { About } from "./about";
import { CitizenServices } from "./citizen-services";
import { Collection, Rich } from "./collection";
import { Complaints } from "./complaints";
import { ContactForm } from "./contact-form";
import { EditorialGallery } from "./editorial-gallery";
import { EventCards } from "./event-cards";
import { Gallery, PhotoGrid, PhotoStrip, Showcase } from "./gallery";
import { NewsList } from "./news";
import { SiteLink } from "./site-link";
import { SocialLinks } from "./social-links";

export function PageSections({ data, kn, page }: { data: SiteData; kn: boolean; page: number }) {
  const t = (en: string, knText: string) => (kn ? knText : en);
  const org = pick(data.name, kn);
  const href = (target: number) => pageHref(target, kn);
  const inCollection = (target: number) => data.posts.filter((post) => post.page === target);
  const stories = data.posts.filter((post) => post.isStory);
  const { about, publication, constituency } = data;
  const albums: SitePost[] = data.albums.map((album) => ({
    id: album.id,
    page: album.page ?? PAGE.gallery,
    title: album.title,
    description: album.description,
    tags: [],
    photos: album.photos,
    isStory: false,
  }));
  // Albums filed under a section show there: sliding strips on the home page, a grid on the
  // section page itself. Bundled albums carry no heading of their own.
  const bundled = new Set(data.albums.filter((album) => album.curated).map((album) => album.id));
  const strips = (target: number) =>
    albums
      .filter((album) => album.page === target && album.photos.length > 0)
      .map((album) => {
        const heading = !bundled.has(album.id);
        return page === PAGE.home ? (
          <PhotoStrip key={album.id} album={album} kn={kn} heading={heading} />
        ) : (
          <PhotoGrid key={album.id} post={album} kn={kn} heading={heading} />
        );
      });
  // On phones the home page shows these sections' albums as one framed slideshow each.
  type ShowcaseText = Pick<
    ComponentProps<typeof Showcase>,
    "about" | "more" | "night" | "captions"
  > & {
    /** Replaces the page name as the heading. */
    title?: string;
  };
  const showcases: Record<number, ShowcaseText | undefined> = {
    [PAGE.works]: {
      about: t(
        "Explore local development initiatives across roads, drainage, drinking water, street lighting and public infrastructure.",
        "ರಸ್ತೆ, ಚರಂಡಿ, ಕುಡಿಯುವ ನೀರು, ಬೀದಿದೀಪಗಳು ಹಾಗೂ ಸಾರ್ವಜನಿಕ ಮೂಲಸೌಕರ್ಯಗಳಿಗೆ ಸಂಬಂಧಿಸಿದ ಸ್ಥಳೀಯ ಅಭಿವೃದ್ಧಿ ಕಾರ್ಯಗಳ ಚಿತ್ರಣ ಇಲ್ಲಿದೆ.",
      ),
      more: t("View All Works", "ಎಲ್ಲಾ ಕಾರ್ಯಗಳನ್ನು ನೋಡಿ"),
    },
    [PAGE.inaugurations]: {
      about: t(
        "A glimpse into public campaigns, inaugurations, community programmes and interactions with citizens across the constituency.",
        "ಕ್ಷೇತ್ರದಾದ್ಯಂತ ನಡೆದ ಸಾರ್ವಜನಿಕ ಪ್ರಚಾರ ಕಾರ್ಯಕ್ರಮಗಳು, ಉದ್ಘಾಟನಾ ಸಮಾರಂಭಗಳು, ಸಮುದಾಯ ಕಾರ್ಯಕ್ರಮಗಳು ಹಾಗೂ ಜನರೊಂದಿಗಿನ ಸಂವಾದಗಳ ಒಂದು ಚಿತ್ರಣ.",
      ),
      more: t("View All Events", "ಎಲ್ಲಾ ಕಾರ್ಯಕ್ರಮಗಳನ್ನು ನೋಡಿ"),
      night: true,
    },
    [PAGE.meetings]: {
      title: t("Public Meetings", "ಸಾರ್ವಜನಿಕ ಸಭೆಗಳು"),
      about: t(
        "R. Shivamadaiah meets with residents, senior citizens, youth and local organisations to discuss neighbourhood development, civic amenities and everyday concerns.",
        "ಆರ್. ಶಿವಮಾದಯ್ಯ ಅವರು ಸ್ಥಳೀಯ ನಿವಾಸಿಗಳು, ಹಿರಿಯ ನಾಗರಿಕರು, ಯುವಜನರು ಹಾಗೂ ಸ್ಥಳೀಯ ಸಂಘಟನೆಗಳೊಂದಿಗೆ ಬಡಾವಣೆಯ ಅಭಿವೃದ್ಧಿ, ನಾಗರಿಕ ಸೌಲಭ್ಯಗಳು ಮತ್ತು ದಿನನಿತ್ಯದ ಸಮಸ್ಯೆಗಳ ಕುರಿತು ಚರ್ಚಿಸುತ್ತಾರೆ.",
      ),
      more: t("View All Meetings", "ಎಲ್ಲಾ ಸಭೆಗಳನ್ನು ನೋಡಿ"),
      captions: {
        "/gallery/meeting-01.webp": [
          "Residents gathered for a public meeting",
          "ಸಾರ್ವಜನಿಕ ಸಭೆಯಲ್ಲಿ ಸೇರಿದ ನಿವಾಸಿಗಳು",
        ],
        "/gallery/meeting-02.webp": ["Addressing the gathering", "ಸಭೆಯನ್ನುದ್ದೇಶಿಸಿ ಮಾತು"],
        "/gallery/meeting-03.webp": ["A meeting with a local group", "ಸ್ಥಳೀಯ ತಂಡದೊಂದಿಗೆ ಭೇಟಿ"],
        "/gallery/meeting-04.webp": ["Together in the meeting hall", "ಸಭಾಂಗಣದಲ್ಲಿ ಒಟ್ಟಾಗಿ ಸೇರಿದವರು"],
        "/gallery/meeting-05.webp": ["A full hall for the meeting", "ಸಭೆಗಾಗಿ ತುಂಬಿದ ಸಭಾಂಗಣ"],
        "/gallery/meeting-06.webp": ["A neighbourhood discussion", "ಬಡಾವಣೆಯ ಚರ್ಚೆ"],
        "/gallery/meeting-07.webp": ["Listening to everyday concerns", "ದಿನನಿತ್ಯದ ಸಮಸ್ಯೆಗಳಿಗೆ ಕಿವಿಗೊಡುತ್ತಾ"],
        "/gallery/meeting-08.webp": [
          "Talking with residents on their street",
          "ಬೀದಿಯಲ್ಲಿ ನಿವಾಸಿಗಳೊಂದಿಗೆ ಮಾತುಕತೆ",
        ],
        "/gallery/meeting-09.webp": ["Local people come together", "ಒಟ್ಟಾಗಿ ಸೇರಿದ ಸ್ಥಳೀಯರು"],
        "/gallery/meeting-10.webp": ["An open-air meeting with families", "ಕುಟುಂಬಗಳೊಂದಿಗೆ ಬಯಲು ಸಭೆ"],
      },
    },
  };
  const both = (en: string | null, knText: string | null) => ({ en: en ?? "", kn: knText ?? "" });

  const publicationCard = (book: SitePublication) => (
    <div key={book.id} className="aboutRow">
      {book.cover && (
        <Image
          className="max-h-80 w-auto"
          src={book.cover.url}
          alt={pick(book.cover.alt, kn) || pick(book.title, kn)}
          width={book.cover.width}
          height={book.cover.height}
          sizes="320px"
        />
      )}
      <div>
        <h2>{pick(book.title, kn)}</h2>
        {pick(book.author, kn) && <strong>{pick(book.author, kn)}</strong>}
        <Rich text={pick(book.summary, kn)} />
        <div className="toolbar">
          {book.pdfUrl && (
            <a className="btn" href={book.pdfUrl} target="_blank" rel="noopener">
              {t("Read online", "ಆನ್‌ಲೈನ್‌ನಲ್ಲಿ ಓದಿ")}
            </a>
          )}
          {book.downloadUrl && (
            <a className="btn outlineBtn" href={book.downloadUrl}>
              {t("Download PDF", "ಪಿಡಿಎಫ್ ಡೌನ್‌ಲೋಡ್")}
            </a>
          )}
        </div>
      </div>
    </div>
  );

  const publicationBlock =
    data.publications.length > 0 ? (
      <>{data.publications.map(publicationCard)}</>
    ) : (
      <p className="empty">
        {t("The Kannada edition is not available yet.", "ಕನ್ನಡ ಆವೃತ್ತಿ ಇನ್ನೂ ಲಭ್ಯವಿಲ್ಲ.")}
      </p>
    );

  const profile = constituency?.profile;
  const constituencyTexts = profile
    ? [
        [t("Overview", "ಪರಿಚಯ"), both(profile.overview_en, profile.overview_kn)] as const,
        [
          t("Villages and wards", "ಗ್ರಾಮಗಳು ಮತ್ತು ವಾರ್ಡ್‌ಗಳು"),
          both(profile.villages_wards_en, profile.villages_wards_kn),
        ] as const,
        [
          t("Institutions", "ಸಂಸ್ಥೆಗಳು"),
          both(profile.institutions_en, profile.institutions_kn),
        ] as const,
        [
          t("Infrastructure", "ಮೂಲಸೌಕರ್ಯ"),
          both(profile.infrastructure_en, profile.infrastructure_kn),
        ] as const,
      ]
        .map(([title, text]) => [title, pick(text, kn)] as const)
        .filter(([, text]) => text)
    : [];
  const stats = constituency?.stats ?? [];

  const constituencyBlock =
    constituencyTexts.length > 0 || stats.length > 0 ? (
      <>
        {profile && pick(both(profile.name_en, profile.name_kn), kn) && (
          <h2>{pick(both(profile.name_en, profile.name_kn), kn)}</h2>
        )}
        {stats.length > 0 && (
          <div className="cards statCards">
            {stats.map((stat) => (
              <div key={stat.id} className="box">
                <strong>{stat.value}</strong>
                <h3>{pick(both(stat.label_en, stat.label_kn), kn)}</h3>
                <small>
                  {stat.source} · {t("verified", "ಪರಿಶೀಲನೆ")}{" "}
                  <time dateTime={stat.verified_on}>
                    {stat.verified_on.split("-").reverse().join("-")}
                  </time>
                </small>
              </div>
            ))}
          </div>
        )}
        {constituencyTexts.map(([title, text]) => (
          <div key={title}>
            <h3>{title}</h3>
            <Rich text={text} />
          </div>
        ))}
      </>
    ) : null;

  const contactBlock = (
    <div className="contactBlock">
      {pick(data.address, kn) && (
        <p>
          <MapPin />
          {pick(data.address, kn)}
        </p>
      )}
      {pick(data.timings, kn) && <p>{pick(data.timings, kn)}</p>}
      {data.phone && <a href={`tel:${data.phone.replaceAll(/[^\d+]/g, "")}`}>{data.phone}</a>}
      {data.email && <a href={`mailto:${data.email}`}>{data.email}</a>}
      <SocialLinks social={data.social} />
    </div>
  );

  const mapQuery = pick(data.mapQuery, kn);
  const map = mapQuery && (
    <iframe
      loading="lazy"
      title={t("Office location", "ಕಚೇರಿಯ ಸ್ಥಳ")}
      width="100%"
      height="360"
      src={`https://maps.google.com/maps?output=embed&q=${encodeURIComponent(mapQuery)}`}
    />
  );

  const nothingYet = (
    <p className="empty">
      {t("No published entries yet. Please check back later.", "ಇನ್ನೂ ಪ್ರಕಟಣೆಗಳಿಲ್ಲ. ನಂತರ ಪರಿಶೀಲಿಸಿ.")}
    </p>
  );

  switch (page) {
    case PAGE.home:
      return (
        <>
          <div className="wrap">
            {COLLECTION_PAGES.map((target) => {
              // Upcoming projects are posts, not albums, so their phone slideshow is in Collection.
              const projects =
                target === PAGE.upcoming &&
                (strips(target).length === 0 || inCollection(target).length > 0);
              const slides = albums.filter((album) => album.page === target && album.photos.length);
              // The latest featured events and completed works are the first slides of their
              // section's slideshow, ahead of the photographs. Wider screens then show that
              // slideshow too, because a drifting strip cannot show what an event is.
              const events =
                target === PAGE.inaugurations
                  ? data.featuredEvents
                  : target === PAGE.works
                    ? data.featuredWorks
                    : [];
              const live = events.length > 0;
              const showcase = slides.length || live ? showcases[target] : undefined;
              // Completed works are slides here and cards on their own page. The ones still among
              // the posts are complaint stories, which are listed further down.
              const listed = target === PAGE.works ? [] : inCollection(target);
              return (
                <section key={target} id={pageHref(target, false).slice(1)}>
                  <div className={showcase || projects ? "max-[700px]:hidden" : undefined}>
                    <div className="sectionHead">
                      <h2>{pageName(target, kn)}</h2>
                      <SiteLink className="link" href={href(target)}>
                        {t("View all", "ಎಲ್ಲವನ್ನೂ ನೋಡಿ")} <ArrowRight />
                      </SiteLink>
                    </div>
                    {!live && strips(target)}
                  </div>
                  {showcase && (
                    <div className={live ? undefined : "min-[701px]:hidden"}>
                      <Showcase
                        {...showcase}
                        albums={slides}
                        events={events}
                        untitled={bundled}
                        title={showcase.title ?? pageName(target, kn)}
                        href={href(target)}
                        kn={kn}
                      />
                    </div>
                  )}
                  {!live && (strips(target).length === 0 || listed.length > 0) && (
                    <Collection
                      posts={listed}
                      kn={kn}
                      home
                      showcase={
                        projects
                          ? {
                              title: pageName(target, kn),
                              href: href(target),
                              about: t(
                                "Explore upcoming development projects and proposed improvements in the constituency.",
                                "ಕ್ಷೇತ್ರದ ಮುಂಬರುವ ಅಭಿವೃದ್ಧಿ ಯೋಜನೆಗಳು ಹಾಗೂ ಪ್ರಸ್ತಾವಿತ ಸುಧಾರಣೆಗಳ ಕುರಿತು ತಿಳಿಯಿರಿ.",
                              ),
                              more: t("View All Projects", "ಎಲ್ಲಾ ಯೋಜನೆಗಳನ್ನು ನೋಡಿ"),
                            }
                          : undefined
                      }
                    />
                  )}
                  {projects && strips(target).length > 0 && (
                    <div className="min-[701px]:hidden">{strips(target)}</div>
                  )}
                </section>
              );
            })}
            {data.news.length > 0 && (
              <section id="news">
                <div className="sectionHead">
                  <h2>{pageName(PAGE.news, kn)}</h2>
                  <SiteLink className="link" href={href(PAGE.news)}>
                    {t("View all", "ಎಲ್ಲವನ್ನೂ ನೋಡಿ")} <ArrowRight />
                  </SiteLink>
                </div>
                <NewsList items={data.news} kn={kn} home />
              </section>
            )}
            <section id="complaints">
              <CitizenServices kn={kn} href={href(PAGE.complaints)} />
              {stories.length > 0 && <Collection posts={stories} kn={kn} home />}
            </section>
            {publication && <section id="publication">{publicationCard(publication)}</section>}
          </div>
          {/* Runs straight into the footer, which lists the office's contact details. */}
          <section className="closing">
            <div className="wrap">
              <h2>{t("Get in Touch", "ಸಂಪರ್ಕದಲ್ಲಿರಿ")}</h2>
              <p>
                {t(
                  "Reach the office with a question, a suggestion or a local concern.",
                  "ನಿಮ್ಮ ಪ್ರಶ್ನೆ, ಸಲಹೆ ಅಥವಾ ಸ್ಥಳೀಯ ಸಮಸ್ಯೆಯನ್ನು ಕಚೇರಿಗೆ ತಿಳಿಸಿ.",
                )}
              </p>
              <div>
                <SiteLink className="closingAction" href={href(PAGE.contact)}>
                  {t("Contact the Office", "ಕಚೇರಿಯನ್ನು ಸಂಪರ್ಕಿಸಿ")} <ArrowRight size={18} aria-hidden />
                </SiteLink>
                {mapQuery && (
                  <a
                    className="closingMap"
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <MapPin size={17} aria-hidden /> {t("View on map", "ನಕ್ಷೆಯಲ್ಲಿ ನೋಡಿ")}
                  </a>
                )}
              </div>
            </div>
          </section>
        </>
      );
    case PAGE.about:
      return <About kn={kn} name={org} about={about} />;
    case PAGE.works:
    case PAGE.inaugurations:
    case PAGE.meetings:
      return (
        <>
          <EditorialGallery
            kn={kn}
            page={page}
            about={showcases[page]!.about}
            published={albums
              .filter((album) => album.page === page)
              .flatMap((album) => album.photos)}
            // What the office published comes first, as cards: the photographs follow.
            lead={
              page === PAGE.meetings ? undefined : (
                <EventCards events={data.events} more={data.moreEvents} kn={kn} />
              )
            }
          />
          {data.posts.length > 0 && <Collection posts={data.posts} kn={kn} />}
        </>
      );
    case PAGE.gallery:
      return <Gallery posts={[...albums, ...data.posts]} kn={kn} />;
    case PAGE.complaints:
      return (
        <>
          <Complaints
            kn={kn}
            office={org}
            categories={data.categories}
            departments={data.departments}
            guest={data.guestComplaints}
          />
          {stories.length > 0 && <Collection posts={stories} kn={kn} />}
        </>
      );
    case PAGE.contact:
      return (
        <>
          {contactBlock}
          <div className="grid gap-6 md:grid-cols-2">
            <ContactForm kn={kn} categories={data.categories} />
            {map}
          </div>
        </>
      );
    case PAGE.privacy:
      return (
        <p>
          {t(
            "Authorised staff handle your request privately. Keep your ID and code confidential. Contact the office for corrections or removal.",
            "ಅಧಿಕೃತ ಸಿಬ್ಬಂದಿ ನಿಮ್ಮ ಮನವಿಯನ್ನು ಗೌಪ್ಯವಾಗಿ ನಿರ್ವಹಿಸುತ್ತಾರೆ. ಸಂಖ್ಯೆ ಮತ್ತು ಕೋಡ್ ರಹಸ್ಯವಾಗಿಡಿ. ತಿದ್ದುಪಡಿಗೆ ಕಚೇರಿಯನ್ನು ಸಂಪರ್ಕಿಸಿ.",
          )}
        </p>
      );
    case PAGE.accessibility:
      return (
        <p>
          {t(
            "Use your browser's zoom to enlarge text, Tab to navigate and arrow keys to change photos.",
            "ಅಕ್ಷರ ಹಿಗ್ಗಿಸಲು ಬ್ರೌಸರ್ ಜೂಮ್, ಸಂಚಾರಕ್ಕೆ Tab ಮತ್ತು ಚಿತ್ರಗಳಿಗೆ ಬಾಣದ ಕೀಗಳನ್ನು ಬಳಸಿ.",
          )}
        </p>
      );
    case PAGE.publication:
      return publicationBlock;
    case PAGE.constituency:
      return constituencyBlock ?? nothingYet;
    case PAGE.news:
      return <NewsList items={data.news} kn={kn} />;
    default:
      return (
        <>
          {strips(page)}
          {(strips(page).length === 0 || data.posts.length > 0) && (
            <Collection posts={data.posts} kn={kn} />
          )}
        </>
      );
  }
}
