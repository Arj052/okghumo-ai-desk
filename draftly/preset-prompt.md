# Build brief: SKERRY

A complete, section-by-section specification for rebuilding "SKERRY" as a production website. Read it end to end before you write any code; every section is part of the spec, and the facts in it (copy, colours, fonts, media and behaviour) come straight from the template.

Live reference: https://www.draftly.space/preset-sites/skerry/

## Contents

1. Role and goal
2. Non-negotiable rules
3. Brand and voice
4. Design system
5. Page architecture
6. Motion and interaction
7. Media and assets
8. Components and states
9. Responsive behaviour
10. Accessibility
11. Performance budget
12. SEO and metadata
13. Build and file structure
14. Quality checklist
15. Acceptance criteria

## 1. Role and goal

1. Act as a senior front-end engineer and interaction designer who ships award-level marketing sites: exact spacing, honest motion, fast loads, accessible markup.
2. Rebuild the template in this brief as a real, production-quality website, not a mock-up. The live reference is the visual source of truth and this brief is the written spec; where they seem to disagree, follow the reference and tell me what you changed.
3. Work in this order: read the whole brief, study the reference at desktop and phone widths, set up the tokens, build the structure with real copy, add media, then motion, then interactive states, and finish with the quality checklist.

**What you are building:** a website in the style of "SKERRY", matching the live reference at https://www.draftly.space/preset-sites/skerry/

**What it is:** Tour-operator site for small-group fjord and coast trips with a treated hero, filterable tours listing and a tour detail page with booking.

## 2. Non-negotiable rules

These rules apply to every line of code. If any later instruction seems to conflict with them, these win.

1. Build it as one responsive site (desktop and a designed 375 px phone layout, no horizontal scroll).
2. Use the hosted media links below directly; do not replace them with stock images.
3. Animate with transform and opacity only so it stays at 60 fps; respect prefers-reduced-motion.
4. Every button and form must work (validation, success state). No lorem ipsum.
5. Rename the business and rewrite the copy for my brand when I give it to you; keep the layout and motion.

## 3. Brand and voice

- Name: SKERRY
- Full title: SKERRY — Fjord & Coast Tours
- Category: Hospitality & Travel
- What it is: Tour-operator site for small-group fjord and coast trips with a treated hero, filterable tours listing and a tour detail page with booking.
- Keywords: travel, booking, video, shaders, multi-page

### How to write

1. Take the voice from the copy in this brief: its sentence length, rhythm, formality and humour. Short lines stay short; a dry joke stays dry.
2. Keep the copy as given until I send my brand details, then rewrite every line in the same voice and at roughly the same length so the layout holds.
3. No filler, generic marketing phrases or placeholder text. If a slot has no line, ask me rather than inventing one.

## 4. Design system

### Colour palette

| Token | Hex | Role |
| --- | --- | --- |
| bg | #F3F1EC | Page background |
| fg | #0F2A33 | Body text |
| teal | #1F4E5A | - |
| mist | #E7E8E2 | - |
| slate | #4B5560 | - |
| moss | #5F7A4A | - |
| red | #C93A22 | - |
| accent | #C93A22 | Accent |

Roles marked "-" are not assigned by the template; use each of those colours where the live reference uses it.

### Typography

| Token | Font stack | Role |
| --- | --- | --- |
| font-display | 'Newsreader', 'Times New Roman', serif | Display type (headings) |
| font-text | 'Inter Tight', 'Inter', system-ui, sans-serif | Body type |
| font-mono | 'IBM Plex Mono', ui-monospace, monospace | - |

### Tokens and fonts

1. Declare every colour and font once, as CSS custom properties on :root, using the token names given (clear names of your own where none are given). Components read tokens only; no raw colour values in component styles.
2. Use only the colours in this brief (the tables and any palette or hero notes) and the live reference; do not introduce new hues. Transparency and mixes of those colours (hairlines, overlays, hover fills, focus rings) are fine.
3. Load web fonts with font-display: swap, preload only what the first screen needs, and keep a close fallback stack (the one given here, where there is one).

### Type scale, spacing, radii, grid and breakpoints

1. Type scale: measure headline, heading, body, caption and label sizes from the reference at 1440 px and 375 px and express each as a fluid clamp() between those widths, keeping its line heights and letter spacing.
2. Spacing, radii, borders and shadows: derive one scale of each from the reference, store them as tokens and use only those steps. If the reference is square and hairline, keep it that way.
3. Grid: one content grid (max-width container, consistent gutters); full-bleed media breaks out of it on purpose, as in the reference.
4. Breakpoints: design desktop and a dedicated 375 px phone layout first, then check 768, 1024, 1280 and 1440 px and add breakpoints only where the content needs them.

## 5. Page architecture

Start with the home page as one scrolling page. Some copy below may belong to further views linked from it; build those as the live reference shows them.

The copy below is the visible text of the template, verbatim and in source order. Use it exactly as written until I send my own copy. Lines near the end may belong to secondary views, form messages and filter or result states; place each one where the live reference shows it.

### Copy deck

- SKERRY
- SKERRY | Small-group fjord & coast tours
- Small-group fjord and coast tours, led by people who live here.
- Bryggen 14, 5003 Bergen, Norway
- Sognefjord
- Tours
- Route
- Guides
- Journal
- Book a tour
- Small groups, never more than ten
- Go where the
- road ends.
- Guided fjord, coast and ridge trips for ten guests or fewer, run by guides who grew up on these shores.
- Find tours
- Browse all departures
- See the route
- from 1,860 guests
- guests per boat
- guiding the coast
- The Skerry route
- One line north, four ways to walk it.
- Follow the red line from the Lysefjord ridges to the aurora coast. Each stop is a tour you can book on its own.
- Book this stop
- Departures
- Pick your
- edge of the map.
- Four signature trips. Every one is small, slow and led by two guides.
- See all six tours
- spots left
- per person
- Small boats, slow miles
- We keep the groups small so
- the place
- stays big.
- guests, tops
- Two guides per boat and never more than ten of you. Nobody queues for a railing.
- guests per guide
- On the water and on the ridge. Enough eyes to read the weather, enough time to answer every question.
- tour buses
- Family-run boats, local cabins and small harbour cafes. The money stays in the villages you walk through.
- Your guides
- People who know
- which way the wind turns.
- Hover a name. Every guide lives within an hour of where they lead.
- Anders Holm
- Skipper, 31 years on the fjord
- The fjord tells you when it is ready. You only have to stop talking long enough to hear it.
- Ingrid Solheim
- Ridge and alpine guide
- Jotunheimen
- Nobody ever regretted the extra hour on the ridge. Plenty regretted turning back early.
- Tomas Eide
- Sea-kayak instructor
- Balestrand
- Paddle slow and the waterfall comes to you. Paddle fast and you only see the water.
- Marit Aune
- Aurora and winter guide
- Tromsø
- Bring a flask, bring patience. The sky pays back in the last hour, every single time.
- What is included
- Everything but your
- good boots.
- A cup of black coffee over the rail at 06:40 is worth the whole trip. We cover that, and the rest of the practical list.
- Two guides on every departure
- Hot drinks and a real lunch
- Boat, kayak and safety kit
- Cabins and rorbu stays
- Free changes up to 21 days out
- Gloved hands holding a red enamel cup of coffee over a boat rail
- Good questions
- Before you pack.
- How fit do I need to be?
- What happens if the weather turns?
- The skipper makes the call, never the clock. We swap routes, shorten days or move the departure. If a trip cannot run safely, you can change dates for free or take a full refund.
- Can I come on my own?
- Yes, about a third of our guests do. Cabins are shared by default with a single-room supplement available, and the group is small enough that nobody stays a stranger for long.
- Is there a minimum age?
- Boat tours welcome ages 8 and up, kayak and ridge tours 14 and up with an adult. Tell us in the booking form and we will fit lifejackets and plan the pace.
- What does the deposit cover?
- A quarter of the price holds your place. The balance is due 30 days before departure. Nothing is charged until you confirm in the follow-up email.
- Sep to March
- Book the
- northern lights.
- Four nights in a lantern-lit cabin, two aurora outings by boat, one guide who watches the sky so you do not have to.
- Book the lights

## 6. Motion and interaction

The motion for this template is defined by the live reference (https://www.draftly.space/preset-sites/skerry/) and by its description: Tour-operator site for small-group fjord and coast trips with a treated hero, filterable tours listing and a tour detail page with booking.

Study the reference while scrolling slowly and while moving the pointer, and rebuild each effect you see, at the same pace and with the same triggers.

### Motion engineering

1. Rebuild the motion the reference actually has, at its pace. Add nothing it does not have and drop nothing it does.
2. Animate transform and opacity (filter or clip-path only where the reference needs them). Never animate layout properties such as width, height, top or margin.
3. Where the reference sets no timing, default to 150 to 250 ms for hover and press, 400 to 700 ms for entrances, 40 to 80 ms stagger, ease-out for anything entering, and slightly faster exits.
4. Scroll-linked motion follows scroll position so it scrubs both ways. Reveals fire once, about 15 percent into the viewport, and never hide content readers or crawlers need.
5. Run ambient animation from one requestAnimationFrame loop and pause it when its section is off-screen or the tab is hidden.
6. Reduced motion: show every element in its final state, replace scroll-scrubbed sequences with a still, and stop ambient loops and parallax.

## 7. Media and assets

Use these exact files. They are hosted and ready; link to them directly.

| Asset | Type | URL |
| --- | --- | --- |
| Aurora | video | https://www.draftly.space/preset-sites/skerry/media/aurora.mp4 |
| Hero | video | https://www.draftly.space/preset-sites/skerry/media/hero.mp4 |
| Cta Dusk | image | https://www.draftly.space/preset-sites/skerry/media/cta-dusk.jpg |
| Detail Thermos | image | https://www.draftly.space/preset-sites/skerry/media/detail-thermos.jpg |
| Guide | image | https://www.draftly.space/preset-sites/skerry/media/guide.jpg |
| Map Coast | image | https://www.draftly.space/preset-sites/skerry/media/map-coast.jpg |
| Tour Aurora | image | https://www.draftly.space/preset-sites/skerry/media/tour-aurora.jpg |
| Tour Kayak | image | https://www.draftly.space/preset-sites/skerry/media/tour-kayak.jpg |
| Tour Lofoten | image | https://www.draftly.space/preset-sites/skerry/media/tour-lofoten.jpg |
| Tour Ridge | image | https://www.draftly.space/preset-sites/skerry/media/tour-ridge.jpg |
| Tour Traverse | image | https://www.draftly.space/preset-sites/skerry/media/tour-traverse.jpg |
| Tour Voyage | image | https://www.draftly.space/preset-sites/skerry/media/tour-voyage.jpg |

### Handling media

1. Reference each hosted file by its exact URL. Do not re-encode, rename or swap any file for stock or generated imagery.
2. Video: muted autoplay with playsinline, loop where the reference loops, preload="metadata", the poster shown until the first frame, paused when off-screen.
3. Images: explicit width and height (or aspect-ratio) so nothing shifts, lazy-load below the first screen, load the first-screen image eagerly.
4. Alt text describes what each image shows in context; decorative images and textures get an empty alt.

## 8. Components and states

Every control that the copy deck implies (navigation links, buttons, toggles, filters, forms and their error and success messages) must be built and must work exactly as it does on the live reference.

### State rules for every component

1. Every interactive element has designed default, hover, focus-visible, active and disabled states, with clearly visible focus rings drawn from the palette.
2. Forms validate inline on blur and submit, focus the first error, explain it in plain words and end in a real success state. Nothing is sent anywhere unless I give you an endpoint.
3. Menus, drawers and dialogs close on Escape and outside click, trap focus while open and return it to the control that opened them.
4. Navigation reaches real sections (offset for a sticky header) or real pages: no dead links, no "#" placeholders, no console errors.

## 9. Responsive behaviour

1. The 375 px phone layout is designed, not squeezed: re-order and re-size blocks so the hierarchy stays clear, and never allow horizontal scroll.
2. Touch targets are at least 44 by 44 px. Hover-only effects get a tap or idle equivalent on touch, or are left out there.
3. Heavy effects scale down on small or low-power devices (fewer particles, lower canvas resolution) rather than vanishing without a replacement.
4. Full-height sections use dynamic viewport units (dvh) and respect safe-area insets. Text never overflows at any width.

## 10. Accessibility

1. Semantic structure: one h1, headings in order, header, nav, main and footer landmarks, buttons for actions.
2. Contrast meets WCAG 2.2 AA (4.5:1 body text, 3:1 large text and interface parts); fix a failing pair by changing the pairing, not the brand colours.
3. Everything works by keyboard in a logical order, with a skip link. Custom controls follow the matching WAI-ARIA pattern and announce their state; totals and form messages use an aria-live region.
4. Honour prefers-reduced-motion as specified under Motion. Nothing flashes more than three times a second.

## 11. Performance budget

1. On a mid-range phone over 4G: Largest Contentful Paint under 2.5 s, Interaction to Next Paint under 200 ms, Cumulative Layout Shift under 0.1, Lighthouse mobile performance 90 or more.
2. Keep render-blocking JavaScript small (aim under 150 KB compressed), inline critical CSS and defer the rest.
3. Hold 60 fps while scrolling and animating; fix any long task over 50 ms.
4. Start heavy work (WebGL, canvas, large video) only near the viewport, and cap the device pixel ratio for canvases.

## 12. SEO and metadata

- Title tag: SKERRY — Fjord & Coast Tours
- Meta description (keep under about 160 characters when you adapt it): Tour-operator site for small-group fjord and coast trips with a treated hero, filterable tours listing and a tour detail page with booking.

### Also include

1. Canonical URL, viewport meta, a theme-color matching the page background, and a favicon.
2. Open Graph and Twitter card tags (title, description, image) for proper link previews.
3. All copy is in the HTML on first load; animation is never the only way text appears.

## 13. Build and file structure

1. Unless I name a stack, deliver a static site with no build step: index.html (plus any further pages), styles/tokens.css, styles/base.css, one stylesheet per major section, scripts/main.js and one small module per interactive component or effect. If I name a framework, keep the same separation as components.
2. Any media stays on the hosted URLs in this brief. Keep libraries to what the effects need, pinned to a version.
3. Keep all copy in one place so it is easy to rewrite for my brand, and comment non-obvious timings and maths briefly.
4. When you finish, list the files you created and any place you departed from the reference, with the reason.

## 14. Quality checklist

Run through this list before you call the build finished.

1. Compare your build with the live reference at 1440 px and 375 px, section by section: layout, spacing, type, colours, media crops.
2. Scroll slowly, fast and backwards: no jumps, flashes, layout shift or stuck animations. Repeat with reduced motion on.
3. Tab through the page and operate every control without a mouse.
4. Submit every form empty, with bad input and with good input; check each error and success state.
5. Reload on throttled 4G, then check the console and network panels: no errors, warnings or 404s.
6. All 8 colour tokens (bg, fg, teal, mist, slate, moss, red, accent) are defined with the exact hex values above, and no hues appear beyond those this brief and the reference specify.
7. The font tokens (font-display, font-text, font-mono) load with the stacks given.
8. All 12 hosted files in Media and assets are used from their URLs and none of them 404.

## 15. Acceptance criteria

The build is accepted when every statement below is true.

1. At 1440 px and 375 px the build is visually faithful to the live reference (https://www.draftly.space/preset-sites/skerry/): same layout, palette, type, imagery and motion.
2. Every section of the live reference exists in the same order, with its copy (or my rewritten copy once I send it).
3. All 12 hosted files are in place, loading from the URLs given.
4. The colour and font tokens match this brief exactly.
5. Every button, link and form works, including validation, loading and success states, with no console errors.
6. The page passes the accessibility and performance targets in this brief on a mid-range phone.
7. With reduced motion on, the whole page is readable and usable.
8. When I have sent my brand details, the business name and copy are mine throughout, while the layout and motion are unchanged.
