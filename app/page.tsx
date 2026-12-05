import { Header } from "@/components/landing/Header";
import { Hero } from "@/components/landing/Hero";
import { RevealObserver } from "@/components/landing/RevealObserver";
import { RouteMap } from "@/components/landing/RouteMap";
import { Faq, FinalCta, Footer, Handles, Included, Operators, Promises } from "@/components/landing/Sections";
import { SectionHead } from "@/components/landing/Text";
import { media } from "@/lib/design-tokens";
import { customerSays, route } from "@/lib/landing/copy";
import { operatorById } from "@/lib/landing/data";

export default function Home() {
  const stops = route.stops.map((s) => ({
    operatorId: s.operatorId,
    operatorName: operatorById(s.operatorId)?.name ?? s.operatorId,
    place: s.place,
    coords: s.coords,
    quote: customerSays(s.scenarioId),
    outcome: s.outcome,
  }));

  return (
    <>
      <Header />
      <main id="main">
        <Hero />
        <section id="route" aria-labelledby="route-title">
          <RouteMap stops={stops} mapImage={media.mapCoast} mediaNote={route.mediaNote}>
            <SectionHead
              id="route-title"
              tone="dark"
              number={route.number}
              label={route.label}
              line1={route.titleLine1}
              line2={route.titleLine2}
              intro={route.intro}
            />
          </RouteMap>
        </section>
        <Handles />
        <Promises />
        <Operators />
        <Included />
        <Faq />
        <FinalCta />
      </main>
      <Footer />
      <RevealObserver />
    </>
  );
}
