"use client";

import { ArrowRight, FilePenLine, MapPin, SearchCheck } from "lucide-react";
import Image from "next/image";

import { COLLECTION_PAGES, PAGE, pageHref, pageName } from "@/modules/site/pages";
import { pick, type SiteData, type SitePost, type SitePublication } from "@/modules/site/types";

import { Collection, Rich } from "./collection";
import { Complaints } from "./complaints";
import { ContactForm } from "./contact-form";
import { Gallery, PhotoGrid, PhotoStrip } from "./gallery";
import { NewsList } from "./news";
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
  const both = (en: string | null, knText: string | null) => ({ en: en ?? "", kn: knText ?? "" });

  // Shown until the office writes its own biography in the admin panel.
  const biography = t(
    "Shri R. Shivamadaiah is a former Zilla Panchayat Member of Bengaluru Urban district and a political figure associated with the Yeshwanthpur Assembly constituency in Karnataka.",
    "ಶ್ರೀ ಆರ್. ಶಿವಮಾದಯ್ಯ ಅವರು ಬೆಂಗಳೂರು ನಗರ ಜಿಲ್ಲಾ ಪಂಚಾಯಿತಿಯ ಮಾಜಿ ಸದಸ್ಯರು ಹಾಗೂ ಕರ್ನಾಟಕದ ಯಶವಂತಪುರ ವಿಧಾನಸಭಾ ಕ್ಷೇತ್ರದೊಂದಿಗೆ ನಂಟು ಹೊಂದಿರುವ ರಾಜಕಾರಣಿ.",
  );
  const aboutTexts = [
    [t("Biography", "ಜೀವನ ಪರಿಚಯ"), (about && pick(about.biography, kn)) || biography] as const,
    [t("Public service", "ಸಾರ್ವಜನಿಕ ಸೇವೆ"), about ? pick(about.journey, kn) : ""] as const,
    [t("Vision", "ದೂರದೃಷ್ಟಿ"), about ? pick(about.vision, kn) : ""] as const,
  ].filter(([, text]) => text);

  const aboutBlock = (
    <div className="aboutRow">
      <div className="portraits">
        <Image
          className="w-auto"
          loading={page === PAGE.about ? "eager" : "lazy"}
          src={about?.portrait?.url ?? "/mla-963.webp"}
          alt={(about?.portrait && pick(about.portrait.alt, kn)) || org}
          width={about?.portrait?.width ?? 963}
          height={about?.portrait?.height ?? 1280}
          sizes="(max-width:700px) 60vw, 300px"
        />
        {about?.son && (
          <Image
            className="w-auto"
            src={about.son.url}
            alt={pick(about.son.alt, kn) || t("Son of R. Shivamadaiah", "ಆರ್. ಶಿವಮಾದಯ್ಯ ಅವರ ಪುತ್ರ")}
            width={about.son.width}
            height={about.son.height}
            sizes="(max-width:700px) 60vw, 300px"
          />
        )}
      </div>
      <div>
        <small>{pageName(PAGE.about, kn)}</small>
        <h2>{org}</h2>
        {aboutTexts.map(([title, text]) => (
          <div key={title}>
            <h3>{title}</h3>
            <Rich text={text} />
          </div>
        ))}
      </div>
    </div>
  );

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
        <div className="wrap">
          {COLLECTION_PAGES.map((target) => (
            <section key={target} id={pageHref(target, false).slice(1)}>
              <div className="sectionHead">
                <h2>{pageName(target, kn)}</h2>
                <a className="link" href={href(target)}>
                  {t("View all", "ಎಲ್ಲವನ್ನೂ ನೋಡಿ")} <ArrowRight />
                </a>
              </div>
              {strips(target)}
              {(strips(target).length === 0 || inCollection(target).length > 0) && (
                <Collection posts={inCollection(target)} kn={kn} home />
              )}
            </section>
          ))}
          {data.news.length > 0 && (
            <section id="news">
              <div className="sectionHead">
                <h2>{pageName(PAGE.news, kn)}</h2>
                <a className="link" href={href(PAGE.news)}>
                  {t("View all", "ಎಲ್ಲವನ್ನೂ ನೋಡಿ")} <ArrowRight />
                </a>
              </div>
              <NewsList items={data.news} kn={kn} home />
            </section>
          )}
          <section id="complaints">
            <h2>{pageName(PAGE.complaints, kn)}</h2>
            <div className="toolbar">
              <a className="btn" href={`${href(PAGE.complaints)}#submit`}>
                <FilePenLine size={19} />
                {t("Raise a Complaint", "ದೂರು ಸಲ್ಲಿಸಿ")}
              </a>
              <a className="btn outlineBtn" href={`${href(PAGE.complaints)}#track`}>
                <SearchCheck />
                {t("Track My Complaint", "ನನ್ನ ದೂರಿನ ಸ್ಥಿತಿ")}
              </a>
            </div>
            {stories.length > 0 && <Collection posts={stories} kn={kn} home />}
          </section>
          {publication && <section id="publication">{publicationCard(publication)}</section>}
          <section>
            <h2>{pageName(PAGE.contact, kn)}</h2>
            {contactBlock}
            <a className="link" href={href(PAGE.contact)}>
              {t("Contact the office", "ಕಚೇರಿ ಸಂಪರ್ಕ")} <ArrowRight />
            </a>
            {map}
          </section>
        </div>
      );
    case PAGE.about:
      return aboutBlock;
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
          <a href="https://www.myscheme.gov.in/" className="link">
            myScheme ↗
          </a>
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
            "Use A+ to enlarge text, Tab to navigate and arrow keys to change photos.",
            "ಅಕ್ಷರ ಹಿಗ್ಗಿಸಲು A+, ಸಂಚಾರಕ್ಕೆ Tab ಮತ್ತು ಚಿತ್ರಗಳಿಗೆ ಬಾಣದ ಕೀಗಳನ್ನು ಬಳಸಿ.",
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
