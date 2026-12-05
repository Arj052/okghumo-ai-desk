/**
 * Design tokens from the Draftly SKERRY preset (draftly/preset-prompt.md, section 4).
 * Mirrors the CSS custom properties in app/globals.css. Use the CSS tokens in components;
 * use this file where a value is needed in JavaScript (charts, canvas, meta tags).
 */
export const colors = {
  bg: "#F3F1EC",
  fg: "#0F2A33",
  teal: "#1F4E5A",
  mist: "#E7E8E2",
  slate: "#4B5560",
  moss: "#5F7A4A",
  red: "#C93A22",
  accent: "#C93A22",
} as const;

export const fonts = {
  display: "'Newsreader', 'Times New Roman', serif",
  text: "'Inter Tight', 'Inter', system-ui, sans-serif",
  mono: "'IBM Plex Mono', ui-monospace, monospace",
} as const;

/** Hosted media from the preset. Draftly's Norway imagery, kept until we have our own (see DECISIONS.md). */
const MEDIA = "https://www.draftly.space/preset-sites/skerry/media";
export const media = {
  heroVideo: `${MEDIA}/hero.mp4`,
  auroraVideo: `${MEDIA}/aurora.mp4`,
  ctaDusk: `${MEDIA}/cta-dusk.jpg`,
  detailThermos: `${MEDIA}/detail-thermos.jpg`,
  guide: `${MEDIA}/guide.jpg`,
  mapCoast: `${MEDIA}/map-coast.jpg`,
  tourAurora: `${MEDIA}/tour-aurora.jpg`,
  tourKayak: `${MEDIA}/tour-kayak.jpg`,
  tourLofoten: `${MEDIA}/tour-lofoten.jpg`,
  tourRidge: `${MEDIA}/tour-ridge.jpg`,
  tourTraverse: `${MEDIA}/tour-traverse.jpg`,
  tourVoyage: `${MEDIA}/tour-voyage.jpg`,
} as const;
