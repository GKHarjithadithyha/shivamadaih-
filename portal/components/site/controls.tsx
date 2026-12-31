import type { ReactNode } from "react";

import { ArrowLeft, ArrowRight } from "./icons";
import { SiteLink } from "./site-link";

/** The link under a section's content. On hover one arrow leaves its circle as another comes in. */
export function ViewAll({
  href,
  onClick,
  children,
}: {
  children: ReactNode;
} & ({ href: string; onClick?: never } | { href?: never; onClick: () => void })) {
  const content = (
    <>
      <span className="viewAllLabel">{children}</span>
      <span className="viewAllArrow" aria-hidden>
        <ArrowRight size={16} />
        <ArrowRight size={16} />
      </span>
    </>
  );
  return href === undefined ? (
    <button className="viewAll" onClick={onClick}>
      {content}
    </button>
  ) : (
    <SiteLink className="viewAll" href={href}>
      {content}
    </SiteLink>
  );
}

/** Previous and next photograph, as one capsule. */
export function SliderControls({ step, kn }: { step: (direction: number) => void; kn: boolean }) {
  return (
    <div className="sliderControls">
      <button aria-label={kn ? "ಹಿಂದಿನ ಚಿತ್ರ" : "Previous photo"} onClick={() => step(-1)}>
        <ArrowLeft size={22} />
      </button>
      <button aria-label={kn ? "ಮುಂದಿನ ಚಿತ್ರ" : "Next photo"} onClick={() => step(1)}>
        <ArrowRight size={22} />
      </button>
    </div>
  );
}
