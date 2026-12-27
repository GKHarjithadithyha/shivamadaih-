import { ArrowRight } from "lucide-react";
import Image from "next/image";

import fallbackPortrait from "@/assets/about-portrait.webp";
import { COLLECTION_PAGES, pageHref, pageName } from "@/modules/site/pages";
import { pick, type SiteData } from "@/modules/site/types";

import { Rich } from "./collection";
import { SiteLink } from "./site-link";

/** The biography page: portrait, three passages, milestones and the way into the work. */
export function About({
  kn,
  name,
  about,
}: {
  kn: boolean;
  name: string;
  about: SiteData["about"];
}) {
  const t = (en: string, knText: string) => (kn ? knText : en);
  const portrait = about?.portrait;
  // Text written in the admin panel wins; each passage below is shown until it is.
  const passages = [
    [
      t("A Journey of Public Service", "ಜನಸೇವೆಯ ಪಯಣ"),
      (about && pick(about.biography, kn)) ||
        t(
          "With roots in Hemmigepura and more than two decades in public life, R. Shivamadaiah's journey reflects his involvement in grassroots governance and community development. Beginning his political career in 2000 and subsequently serving as a Zilla Panchayat member, he has gained a deep understanding of local challenges and the aspirations of residents.",
          "ಹೆಮ್ಮಿಗೆಪುರದ ಮೂಲದ ಆರ್. ಶಿವಮಾದಯ್ಯ ಅವರು ಎರಡು ದಶಕಗಳಿಗೂ ಹೆಚ್ಚಿನ ಸಾರ್ವಜನಿಕ ಜೀವನದ ಅನುಭವ ಹೊಂದಿದ್ದಾರೆ. 2000ರಲ್ಲಿ ರಾಜಕೀಯ ಜೀವನ ಆರಂಭಿಸಿ, ನಂತರ ಜಿಲ್ಲಾ ಪಂಚಾಯಿತಿ ಸದಸ್ಯರಾಗಿ ಸೇವೆ ಸಲ್ಲಿಸಿದ ಅವರು ಸ್ಥಳೀಯ ಆಡಳಿತ, ಜನರ ಅಗತ್ಯಗಳು ಹಾಗೂ ಅಭಿವೃದ್ಧಿಯ ಆಶಯಗಳನ್ನು ಹತ್ತಿರದಿಂದ ಅರಿತಿದ್ದಾರೆ.",
        ),
    ],
    [
      t("Development and Community Engagement", "ಅಭಿವೃದ್ಧಿ ಮತ್ತು ಜನಸಂಪರ್ಕ"),
      (about && pick(about.journey, kn)) ||
        t(
          "His public work focuses on essential infrastructure, neighbourhood development, civic amenities and community welfare. Through direct interactions with citizens, field visits and public meetings, he continues to engage with the evolving needs of the community.",
          "ಮೂಲಸೌಕರ್ಯಗಳ ಅಭಿವೃದ್ಧಿ, ನಾಗರಿಕ ಸೌಲಭ್ಯಗಳು ಹಾಗೂ ಸಮುದಾಯದ ಕಲ್ಯಾಣ ಅವರ ಸಾರ್ವಜನಿಕ ಕಾರ್ಯಗಳ ಪ್ರಮುಖ ಆದ್ಯತೆಗಳಾಗಿವೆ. ಜನರೊಂದಿಗೆ ನೇರ ಸಂವಾದ, ಸ್ಥಳ ಪರಿಶೀಲನೆ ಮತ್ತು ಸಾರ್ವಜನಿಕ ಸಭೆಗಳ ಮೂಲಕ ಸ್ಥಳೀಯ ಅಗತ್ಯಗಳಿಗೆ ಸ್ಪಂದಿಸುವ ಕಾರ್ಯದಲ್ಲಿ ತೊಡಗಿಸಿಕೊಂಡಿದ್ದಾರೆ.",
        ),
    ],
    [
      t("Vision for the Future", "ಭವಿಷ್ಯದ ಆಶಯ"),
      (about && pick(about.vision, kn)) ||
        t(
          "His vision places emphasis on better infrastructure, accessible public services, improved living conditions and greater opportunities for the next generation, while maintaining a strong connection with the local community.",
          "ಉತ್ತಮ ಮೂಲಸೌಕರ್ಯ, ಸುಲಭವಾಗಿ ದೊರೆಯುವ ಸಾರ್ವಜನಿಕ ಸೇವೆಗಳು, ಸುಧಾರಿತ ಜೀವನಮಟ್ಟ ಹಾಗೂ ಮುಂದಿನ ಪೀಳಿಗೆಗೆ ಹೆಚ್ಚಿನ ಅವಕಾಶಗಳನ್ನು ಕಲ್ಪಿಸುವುದು ಅವರ ಭವಿಷ್ಯದ ಆಶಯವಾಗಿದೆ. ಸ್ಥಳೀಯ ಜನರೊಂದಿಗೆ ನಿಕಟ ಸಂಪರ್ಕವನ್ನು ಉಳಿಸಿಕೊಂಡು ಅಭಿವೃದ್ಧಿಯ ಪಯಣವನ್ನು ಮುಂದುವರಿಸುವುದು ಅವರ ಆದ್ಯತೆಯಾಗಿದೆ.",
        ),
    ],
  ] as const;
  const milestones = [
    ["2000", t("First Panchayat election victory.", "ಮೊದಲ ಪಂಚಾಯಿತಿ ಚುನಾವಣೆಯಲ್ಲಿ ಜಯ.")],
    [t("Zilla Panchayat", "ಜಿಲ್ಲಾ ಪಂಚಾಯಿತಿ"), t("Served as a member.", "ಸದಸ್ಯರಾಗಿ ಸೇವೆ.")],
    ["2023", t("Joined the Indian National Congress.", "ಭಾರತೀಯ ರಾಷ್ಟ್ರೀಯ ಕಾಂಗ್ರೆಸ್ ಸೇರ್ಪಡೆ.")],
    [
      t("Present", "ಪ್ರಸ್ತುತ"),
      t("Community engagement and local development.", "ಜನಸಂಪರ್ಕ ಮತ್ತು ಸ್ಥಳೀಯ ಅಭಿವೃದ್ಧಿ."),
    ],
  ] as const;

  return (
    <article className="bio">
      <div className="bioPortrait">
        <Image
          src={portrait?.url ?? fallbackPortrait}
          alt={(portrait && pick(portrait.alt, kn)) || name}
          width={portrait?.width ?? 1200}
          height={portrait?.height ?? 1576}
          sizes="(max-width:700px) 100vw, 420px"
          loading="eager"
          fetchPriority="high"
        />
        {about?.son && (
          <Image
            className="bioSon"
            src={about.son.url}
            alt={pick(about.son.alt, kn) || t("Son of R. Shivamadaiah", "ಆರ್. ಶಿವಮಾದಯ್ಯ ಅವರ ಪುತ್ರ")}
            width={about.son.width}
            height={about.son.height}
            sizes="200px"
          />
        )}
      </div>
      <div className="bioText">
        <h1>{name}</h1>
        <p className="bioRole">
          <span>
            {t("Former Zilla Panchayat Member", "ಮಾಜಿ ಜಿಲ್ಲಾ ಪಂಚಾಯಿತಿ ಸದಸ್ಯರು")}
            {"\u00a0|"}
          </span>{" "}
          <span>{t("Congress Leader", "ಕಾಂಗ್ರೆಸ್ ಮುಖಂಡರು")}</span>
        </p>
        {passages.map(([title, text]) => (
          <section key={title}>
            <h2>{title}</h2>
            <Rich text={text} />
          </section>
        ))}
        <section>
          <h2>{t("Key Milestones", "ಪ್ರಮುಖ ಮೈಲಿಗಲ್ಲುಗಳು")}</h2>
          <ol className="journey">
            {milestones.map(([when, what]) => (
              <li key={when}>
                <strong>{when}</strong>
                <span>{what}</span>
              </li>
            ))}
          </ol>
        </section>
        {/* Not a <nav>: the site styles that element as the header menu. */}
        <section className="bioWork" role="navigation" aria-labelledby="bio-work">
          <h2 id="bio-work">{t("Explore Our Work", "ನಮ್ಮ ಕಾರ್ಯಗಳು")}</h2>
          {COLLECTION_PAGES.map((page) => (
            <SiteLink key={page} href={pageHref(page, kn)}>
              {pageName(page, kn)}
              <ArrowRight size={17} aria-hidden />
            </SiteLink>
          ))}
        </section>
      </div>
    </article>
  );
}
