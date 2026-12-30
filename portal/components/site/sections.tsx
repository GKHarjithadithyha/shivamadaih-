"use client";

import { ArrowRight, MapPin } from "lucide-react";
import Image from "next/image";
import type { ComponentProps } from "react";

import type { SiteEvent } from "@/modules/site/events";
import { PAGE, pageHref, pageName } from "@/modules/site/pages";
import { pick, type SiteData, type SitePost, type SitePublication } from "@/modules/site/types";

import { About } from "./about";
import { CitizenServices } from "./citizen-services";
import { Collection, Rich } from "./collection";
import { Complaints } from "./complaints";
import { ContactForm } from "./contact-form";
import { EditorialGallery, GALLERIES } from "./editorial-gallery";
import { EventCards } from "./event-cards";
import { FeaturedEntries, Gallery, PhotoGrid, PhotoStrip, Showcase } from "./gallery";
import { NewsList } from "./news";
import { SiteLink } from "./site-link";
import { SocialLinks } from "./social-links";

const WORKS_MOSAIC = [
  "/gallery/work-07.webp",
  "/gallery/work-03.webp",
  "/gallery/work-06.webp",
] as const;

export function PageSections({ data, kn, page }: { data: SiteData; kn: boolean; page: number }) {
  const t = (en: string, knText: string) => (kn ? knText : en);
  const org = pick(data.name, kn);
  const href = (target: number) => pageHref(target, kn);
  const stories = data.posts.filter((post) => post.isStory);
  const { about, publication, constituency } = data;
  const albums: SitePost[] = data.albums.map((album) => ({
    id: album.id,
    page: album.page ?? PAGE.gallery,
    title: album.title,
    description: album.description,
    tags: [],
    photos: album.photos,
    // A bundled album stands for its whole category, so it opens with that page's photographs too.
    morePhotos: album.curated ? GALLERIES[album.page ?? PAGE.gallery]?.photos : undefined,
    coverUrl: album.coverUrl,
    eventDate: album.eventDate,
    isStory: false,
  }));
  const bundled = new Set(data.albums.filter((album) => album.curated).map((album) => album.id));
  const albumsOf = (target: number) =>
    albums.filter((album) => album.page === target && album.photos.length > 0);
  type ShowcaseText = Pick<
    ComponentProps<typeof Showcase>,
    "about" | "more" | "look" | "empty" | "captions"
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
      captions: {
        "/gallery/work-07.webp": ["Road Infrastructure", "ರಸ್ತೆ ಮೂಲಸೌಕರ್ಯ"],
        "/gallery/work-03.webp": ["Civil Construction", "ಸಿವಿಲ್ ಕಾಮಗಾರಿ"],
        "/gallery/work-06.webp": ["Utility Development", "ಮೂಲಸೌಲಭ್ಯ ಅಭಿವೃದ್ಧಿ"],
      },
    },
    [PAGE.inaugurations]: {
      about: t(
        "A glimpse into public campaigns, inaugurations, community programmes and interactions with citizens across the constituency.",
        "ಕ್ಷೇತ್ರದಾದ್ಯಂತ ನಡೆದ ಸಾರ್ವಜನಿಕ ಪ್ರಚಾರ ಕಾರ್ಯಕ್ರಮಗಳು, ಉದ್ಘಾಟನಾ ಸಮಾರಂಭಗಳು, ಸಮುದಾಯ ಕಾರ್ಯಕ್ರಮಗಳು ಹಾಗೂ ಜನರೊಂದಿಗಿನ ಸಂವಾದಗಳ ಒಂದು ಚಿತ್ರಣ.",
      ),
      more: t("View All Events", "ಎಲ್ಲಾ ಕಾರ್ಯಕ್ರಮಗಳನ್ನು ನೋಡಿ"),
      look: "night",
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
    [PAGE.upcoming]: {
      about: t(
        "Explore upcoming development projects and proposed improvements in the constituency.",
        "ಕ್ಷೇತ್ರದ ಮುಂಬರುವ ಅಭಿವೃದ್ಧಿ ಯೋಜನೆಗಳು ಹಾಗೂ ಪ್ರಸ್ತಾವಿತ ಸುಧಾರಣೆಗಳ ಕುರಿತು ತಿಳಿಯಿರಿ.",
      ),
      more: t("View All Projects", "ಎಲ್ಲಾ ಯೋಜನೆಗಳನ್ನು ನೋಡಿ"),
      look: "plan",
      // There are no bundled photographs of projects. Others may still be published, not featured.
      empty: t("There are no featured projects at the moment.", "ಸದ್ಯಕ್ಕೆ ಯಾವುದೇ ವಿಶೇಷ ಯೋಜನೆಗಳಿಲ್ಲ."),
    },
  };
  // Published entries selected by the office for its homepage showcases.
  const featured: Record<number, SiteEvent[] | undefined> = {
    [PAGE.works]: data.featuredWorks,
    [PAGE.inaugurations]: data.featuredEvents,
    [PAGE.meetings]: data.featuredMeetings,
    [PAGE.upcoming]: data.featuredProjects,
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
          <section className="homeServices" id="complaints">
            <div className="wrap">
              <CitizenServices kn={kn} href={href(PAGE.complaints)} />
              {stories.length > 0 && <Collection posts={stories} kn={kn} home />}
            </div>
          </section>
          <div className="wrap">
            {[PAGE.works, PAGE.inaugurations, PAGE.meetings, PAGE.upcoming].map((target) => {
              const slides = albumsOf(target);
              const events = featured[target] ?? [];
              const text = showcases[target]!;
              const title = text.title ?? pageName(target, kn);
              const path = pageHref(target, false).slice(1);
              return (
                <section
                  key={target}
                  id={path}
                  className="homeSection"
                  aria-labelledby={`${path}-heading`}
                >
                  {target === PAGE.works && <div className="worksBackdrop" aria-hidden="true" />}
                  {target === PAGE.inaugurations && slides.length + events.length > 0 ? (
                    <Showcase
                      {...text}
                      albums={slides}
                      events={events}
                      untitled={bundled}
                      title={title}
                      titleId={`${path}-heading`}
                      href={href(target)}
                      kn={kn}
                    />
                  ) : (
                    <>
                      <div className="homeSectionHead">
                        <div>
                          <h2 id={`${path}-heading`}>{title}</h2>
                          <p>{text.about}</p>
                        </div>
                        {target !== PAGE.works && (
                          <SiteLink className="homeTextLink" href={href(target)}>
                            {text.more} <ArrowRight size={18} aria-hidden />
                          </SiteLink>
                        )}
                      </div>
                      <FeaturedEntries events={events} kn={kn} />
                      {slides.map((album) => (
                        <div className="homeAlbum" key={album.id}>
                          {target === PAGE.meetings && album.photos.length > 1 ? (
                            <PhotoStrip
                              album={album}
                              kn={kn}
                              heading={!bundled.has(album.id)}
                              captions={text.captions}
                            />
                          ) : (
                            <PhotoGrid
                              post={album}
                              kn={kn}
                              heading={!bundled.has(album.id)}
                              preview
                              captions={text.captions}
                              albumLink={target !== PAGE.works}
                              preferredPhotos={
                                target === PAGE.works && bundled.has(album.id)
                                  ? WORKS_MOSAIC
                                  : undefined
                              }
                            />
                          )}
                        </div>
                      ))}
                      {target === PAGE.works && (
                        <SiteLink className="homeTextLink homeAlbumLink" href={href(target)}>
                          {text.more} <ArrowRight size={16} aria-hidden />
                        </SiteLink>
                      )}
                      {slides.length === 0 && events.length === 0 && text.empty && (
                        <p className="homeEmpty">{text.empty}</p>
                      )}
                    </>
                  )}
                </section>
              );
            })}
            {data.news.length > 0 && (
              <section id="news" className="homeSection">
                <div className="homeSectionHead">
                  <h2>{pageName(PAGE.news, kn)}</h2>
                  <SiteLink className="homeTextLink" href={href(PAGE.news)}>
                    {t("View all", "ಎಲ್ಲವನ್ನೂ ನೋಡಿ")} <ArrowRight size={18} aria-hidden />
                  </SiteLink>
                </div>
                <NewsList items={data.news} kn={kn} home />
              </section>
            )}
            {publication && (
              <section id="publication" className="homeSection">
                {publicationCard(publication)}
              </section>
            )}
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
    case PAGE.upcoming:
      return (
        <EditorialGallery
          kn={kn}
          page={page}
          about={showcases[page]!.about}
          published={albumsOf(page)
            .filter((album) => bundled.has(album.id))
            .flatMap((album) => album.photos)}
          albums={albumsOf(page).filter((album) => !bundled.has(album.id))}
          // What the office published comes first, as cards: the photographs follow.
          lead={
            page === PAGE.upcoming && data.events.length === 0 ? (
              nothingYet
            ) : (
              <EventCards events={data.events} more={data.moreEvents} kn={kn} />
            )
          }
        />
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
      return null;
  }
}
