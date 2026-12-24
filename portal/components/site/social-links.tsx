import type { SiteData } from "@/modules/site/types";

const NETWORKS: Record<string, string> = {
  facebook: "Facebook",
  instagram: "Instagram",
  x: "X",
  youtube: "YouTube",
  whatsapp: "WhatsApp",
};

export function SocialLinks({ social }: { social: SiteData["social"] }) {
  return social.map(({ network, url }) => (
    <a key={network} href={url} target="_blank" rel="noopener noreferrer">
      {NETWORKS[network] ?? network} ↗
    </a>
  ));
}
