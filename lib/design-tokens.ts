/**
 * Design tokens for OkGhumo AI Desk.
 * Matches the crisp white, warm coral-red (#E85342), charcoal (#18181B), and slate (#64748B) palette.
 * Mirrors the CSS custom properties in app/globals.css.
 */
export const colors = {
  bg: "#FFFFFF",
  bgSoft: "#FFF8F6",
  fg: "#18181B",
  teal: "#334155",
  mist: "#F8FAFC",
  slate: "#64748B",
  moss: "#10B981",
  red: "#E85342",
  accent: "#E85342",
  border: "#E2E8F0",
  roseBorder: "#F6D5D1",
} as const;

export const fonts = {
  display: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif",
  text: "'Inter', system-ui, sans-serif",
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
