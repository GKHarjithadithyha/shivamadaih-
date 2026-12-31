import type { ComponentProps } from "react";

type IconProps = Omit<ComponentProps<"svg">, "children"> & { size?: number };
export type SiteIcon = ReturnType<typeof icon>;

/**
 * The public site's own icons: outlines on a 24 grid with round ends. The line is 1.5px at every
 * size, so a small icon in a line of text and a large one on a card look like one set.
 */
const icon = (...paths: string[]) => draw(paths);
/** The same outline over a soft tint of its own colour. */
const duotone = (tint: string, ...paths: string[]) => draw(paths, tint);

function draw(paths: string[], tint?: string) {
  return function Icon({ size = 24, ...props }: IconProps) {
    return (
      <svg
        aria-hidden
        focusable="false"
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        {...props}
      >
        {tint && <path d={tint} fill="currentColor" fillOpacity={0.2} stroke="none" />}
        {paths.map((d) => (
          <path key={d} d={d} vectorEffect="non-scaling-stroke" />
        ))}
      </svg>
    );
  };
}

const circle = (x: number, y: number, r: number) =>
  `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;

const BUBBLE =
  "M12 3.5c5 0 8.75 3.2 8.75 7.5S17 18.5 12 18.5c-.9 0-1.8-.1-2.6-.3L5 20.5l.7-3.7C4.2 15.4 3.25 13.3 3.25 11c0-4.3 3.75-7.5 8.75-7.5z";
const BELL =
  "M18 13.5V10a6 6 0 1 0-12 0v3.5c0 1.3-1.5 2-1.5 3.25 0 .5.4.75.9.75h13.2c.5 0 .9-.25.9-.75 0-1.25-1.5-1.95-1.5-3.25z";
const PAPER =
  "M6.5 3.5H16A2.5 2.5 0 0 1 18.5 6v12a2.5 2.5 0 0 1-2.5 2.5H6.5A2.5 2.5 0 0 1 4 18V6a2.5 2.5 0 0 1 2.5-2.5z";
const DOWN_RIGHT = "M4 17l4.5-4.5 4 4L15 14l5 4.5";

// Directions
export const ArrowRight = icon("M4 12h15.5M14 6c1 2.7 3 5 6 6-3 1-5 3.3-6 6");
export const ArrowLeft = icon("M20 12H4.5M10 6c-1 2.7-3 5-6 6 3 1 5 3.3 6 6");
export const ChevronLeft = icon("M14.5 5.5 8.5 12l6 6.5");
export const ChevronRight = icon("M9.5 5.5l6 6.5-6 6.5");
export const ChevronDown = icon("M5.5 9.5l6.5 6 6.5-6");
export const ExternalLink = icon(
  "M14 4c2.3.6 4.3.6 6 0-.6 1.7-.6 3.7 0 6M20 4l-9 9M10 5.5H6.5A2.5 2.5 0 0 0 4 8v9.5A2.5 2.5 0 0 0 6.5 20H16a2.5 2.5 0 0 0 2.5-2.5V14",
);

// Complaints: raising one, following it, and the three steps
export const Report = icon(BUBBLE, "M12 7.25v4.25M12 14.5v.01");
export const CaseStatus = icon(
  "M19 9.5V6a2.5 2.5 0 0 0-2.5-2.5h-9A2.5 2.5 0 0 0 5 6v12a2.5 2.5 0 0 0 2.5 2.5H9.5M8.75 8h6.5M8.75 12H11",
  circle(16.5, 16.5, 4.5),
  "M16.5 14.25v2.35l1.5 1",
);
export const Submission = duotone(
  PAPER,
  "M18.5 8V6A2.5 2.5 0 0 0 16 3.5H6.5A2.5 2.5 0 0 0 4 6v12a2.5 2.5 0 0 0 2.5 2.5H9M7.75 8h7M7.75 12h4",
  "M12.25 20.75l.6-3.1 6.3-6.3a1.75 1.75 0 0 1 2.5 2.5l-6.3 6.3zM17.75 12.75l2.5 2.5",
);
export const Progress = duotone(
  PAPER,
  "M18.5 9V6A2.5 2.5 0 0 0 16 3.5H6.5A2.5 2.5 0 0 0 4 6v12a2.5 2.5 0 0 0 2.5 2.5H10M7.75 8h7M7.75 12h2.5",
  circle(15.25, 15.25, 4),
  "M18.25 18.25l3 3",
);
export const Alerts = duotone(
  BELL,
  BELL,
  "M9.75 20.25c1.3.9 3.2.9 4.5 0M2.75 8.25c.2-1.7.9-3.2 2-4.5M21.25 8.25c-.2-1.7-.9-3.2-2-4.5",
);

// What a complaint is about
export const Road = icon("M8.5 4 4 20M15.5 4 20 20M12 4.5V7M12 10.5v3M12 17v3");
export const Tap = icon(
  "M4 6.5v7M4 8h9.5a5 5 0 0 1 5 5v1h-4v-.5a1.5 1.5 0 0 0-1.5-1.5H4M9.5 8V4.5M6.5 4.5h6",
  "M16.5 16.75c1 1.25 1.5 2 1.5 2.75a1.5 1.5 0 0 1-3 0c0-.75.5-1.5 1.5-2.75z",
);
export const Pylon = icon(
  "M7 21 10.5 3.5h3L17 21M4 9.25V8h16v1.25M4 14v-1.25h16V14M8.75 12.75l6.9 4.25M15.25 12.75 8.35 17",
);
export const StreetLight = icon(
  "M4.5 21h5M7 21V9a5 5 0 0 1 5-5h1.25M13 6.5h7c0-2.1-1.4-3.5-3.5-3.5S13 4.4 13 6.5zM16.5 9.5V12M13.3 9.25l-1.05 2M19.7 9.25l1.05 2",
);
export const WasteBin = icon(
  "M4.5 8h15M6.5 8c0-2.2 1.3-3.5 3.25-3.5h4.5c1.95 0 3.25 1.3 3.25 3.5M6 8l1 10.25A1.75 1.75 0 0 0 8.75 19.75h5M18 8l-.7 6.75M10 11.5l.3 4.5M14 11.5l-.2 3",
  circle(16.75, 18.5, 2),
);
export const Drain = icon(
  "M6 3.5h12A2.5 2.5 0 0 1 20.5 6v4.5A2.5 2.5 0 0 1 18 13H6a2.5 2.5 0 0 1-2.5-2.5V6A2.5 2.5 0 0 1 6 3.5zM8 6.75v3M12 6.75v3M16 6.75v3",
  "M4 16.75c1.33-1 2.67-1 4 0s2.67 1 4 0 2.67-1 4 0 2.67 1 4 0M4 20.25c1.33-1 2.67-1 4 0s2.67 1 4 0 2.67-1 4 0 2.67 1 4 0",
);
export const Bridge = icon(
  "M2.5 16.5h19M7 4.5V20M17 4.5V20M2.5 12C5 11 6.5 8.5 7 5.25 8 9.75 10 12 12 12s4-2.25 5-6.75c.5 3.25 2 5.75 4.5 6.75M12 12v4.5",
);
export const Park = icon(
  circle(8.25, 8.75, 5.25),
  "M8.25 9v12M8.25 13.5l2-2M14.5 14.25h7M14.5 17.25h7M15.75 17.25V21M20.25 17.25V21M5.5 21h5.5",
);
export const Health = icon(
  "M6 8h12a2.5 2.5 0 0 1 2.5 2.5V18a2.5 2.5 0 0 1-2.5 2.5H6A2.5 2.5 0 0 1 3.5 18v-7.5A2.5 2.5 0 0 1 6 8zM8.5 8V6A2.5 2.5 0 0 1 11 3.5h2A2.5 2.5 0 0 1 15.5 6v2M12 11.5V17M9.25 14.25h5.5",
);
export const Education = icon(
  "M12 5 2.5 9.5 12 14l9.5-4.5zM6 11.5V16c1.8 1.5 3.8 2.25 6 2.25s4.2-.75 6-2.25v-4.5M21.5 9.5V15",
);
export const Scheme = icon(
  "M7.5 3.5h9A2.5 2.5 0 0 1 19 6v12a2.5 2.5 0 0 1-2.5 2.5h-9A2.5 2.5 0 0 1 5 18V6a2.5 2.5 0 0 1 2.5-2.5zM9 7.5h6M9 10.25h6M9 7.5h1.75a2.75 2.75 0 0 1 0 5.5H9l4 4",
);
export const TrafficLight = icon(
  "M12 2.75A4 4 0 0 1 16 6.75v7a4 4 0 0 1-8 0v-7a4 4 0 0 1 4-4zM12 17.75v3.5M8 6.75H5c0 1.9 1.2 3 3 3M16 6.75h3c0 1.9-1.2 3-3 3M8 12H5c0 1.9 1.2 3 3 3M16 12h3c0 1.9-1.2 3-3 3M12 6.75v.01M12 10.25v.01M12 13.75v.01",
);
export const OtherIssue = icon(BUBBLE, "M8.25 11v.01M12 11v.01M15.75 11v.01");

// Pages
export const Home = icon(
  "M4 10.5 12 4l8 6.5V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM9.5 20v-3.5a2.5 2.5 0 0 1 5 0V20",
);
export const Person = icon(circle(12, 7.75, 4), "M4.5 20.5c.6-4 3.5-6 7.5-6s6.9 2 7.5 6");
export const PublicWorks = icon(
  "M3 17.5h18M5 17.5V15a7 7 0 0 1 4.75-6.6M19 17.5V15a7 7 0 0 0-4.75-6.6M9.75 13V7a.75.75 0 0 1 .75-.75h3a.75.75 0 0 1 .75.75v6",
);
export const Phone = icon(
  "M8.7 3.5H6A2.5 2.5 0 0 0 3.5 6.2C4 14 10 20 17.8 20.5a2.5 2.5 0 0 0 2.7-2.5v-2.7l-4.5-1.8-1.8 2.2a13 13 0 0 1-5.9-5.9l2.2-1.8z",
);
export const Book = icon(
  "M12 7c-2-1.7-4.7-2.5-8.5-2.5v13c3.8 0 6.5.8 8.5 2.5 2-1.7 4.7-2.5 8.5-2.5v-13C16.7 4.5 14 5.3 12 7zM12 7v13",
);
export const Newspaper = icon(
  "M16.5 9.5V6A1.5 1.5 0 0 0 15 4.5H5A1.5 1.5 0 0 0 3.5 6v11.5a2 2 0 0 0 2 2H18.5a2 2 0 0 0 2-2v-8zM16.5 9.5v8a2 2 0 0 0 2 2M7 8.25h6M7 12h6M7 15.5h3.5",
);
export const MapPin = icon(
  "M12 21c4.7-4.3 7-7.8 7-11a7 7 0 1 0-14 0c0 3.2 2.3 6.7 7 11z",
  circle(12, 10, 2.5),
);
export const Calendar = icon(
  "M6 5h12a2.5 2.5 0 0 1 2.5 2.5V18a2.5 2.5 0 0 1-2.5 2.5H6A2.5 2.5 0 0 1 3.5 18V7.5A2.5 2.5 0 0 1 6 5zM3.5 10h17M8 3v4M16 3v4",
);

// Photographs and forms
export const Camera = icon(
  "M8 6.5 9.25 4h5.5L16 6.5h2A2.5 2.5 0 0 1 20.5 9v8.5A2.5 2.5 0 0 1 18 20H6a2.5 2.5 0 0 1-2.5-2.5V9A2.5 2.5 0 0 1 6 6.5z",
  circle(12, 13, 3.5),
);
export const AddPhoto = icon(
  "M11 4.5H6A2.5 2.5 0 0 0 3.5 7v10.5A2.5 2.5 0 0 0 6 20h11.5a2.5 2.5 0 0 0 2.5-2.5V13M17 3.5v6M14 6.5h6",
  DOWN_RIGHT,
);
export const NoPhoto = icon(
  "M9 4.5h9A2.5 2.5 0 0 1 20.5 7v9M17.5 20H6a2.5 2.5 0 0 1-2.5-2.5V6M4 17l4.5-4.5 4.5 4.5M3 3l18 18",
);
export const Photos = icon(
  "M9 3.5h9A2.5 2.5 0 0 1 20.5 6v7.5A2.5 2.5 0 0 1 18 16H9a2.5 2.5 0 0 1-2.5-2.5V6A2.5 2.5 0 0 1 9 3.5zM3.5 8v9.5a3 3 0 0 0 3 3H16M7 13l3.25-3 3 3L15.5 11l4.5 3.75",
);
export const ZoomIn = icon(circle(10.5, 10.5, 6.5), "M15.25 15.25l5.25 5.25M10.5 8v5M8 10.5h5");
export const Locate = icon(
  circle(12, 12, 6.5),
  circle(12, 12, 2),
  "M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3",
);
export const Check = icon("M5 12.5l4.75 4.75L19.5 7");
export const Close = icon("M6 6l12 12M18 6 6 18");
export const Menu = icon("M4 7h16M4 12h16M4 17h16");
export const Download = icon("M12 4v11M7 11c2.3 1 4 2.5 5 4.5 1-2 2.7-3.5 5-4.5M4.5 20h15");

/** The brand mark, a classical colonnade. The browser tab has the same drawing: app/(site)/icon.svg. */
export function Emblem() {
  return (
    <svg viewBox="0 0 64 64" fill="none" aria-hidden focusable="false">
      <path
        d="M10 49 V28 Q10 17 21 17 Q32 17 32 28 V49 M32 28 Q32 17 43 17 Q54 17 54 28 V49"
        stroke="#152636"
        strokeWidth={2.2}
      />
      <path
        d="M16 49 V31 Q16 25 21 25 Q26 25 26 31 V49 M38 49 V31 Q38 25 43 25 Q48 25 48 31 V49"
        stroke="#16543C"
        strokeWidth={1.6}
      />
      <path d="M10 54 H54 M25 10 H39" stroke="#B68C4B" strokeWidth={1.8} strokeLinecap="round" />
    </svg>
  );
}
