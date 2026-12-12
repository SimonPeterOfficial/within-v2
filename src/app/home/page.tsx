import type { Metadata } from "next";
import AppShell, { type SidebarItem } from "@/components/layout/AppShell";
import TopBar from "@/components/layout/TopBar";
import HomeHero from "@/components/home/HomeHero";
import HomeRail from "@/components/home/HomeRail";
import ModuleShelf from "@/components/home/ModuleShelf";
import FeedPanel from "@/components/home/FeedPanel";
import MessagesPanel from "@/components/home/MessagesPanel";
import SanctuaryPanel from "@/components/home/SanctuaryPanel";
import ReturningGreeting from "@/components/sanctuary/ReturningGreeting";
import WhileYouWereAway from "@/components/sanctuary/WhileYouWereAway";
import AuriOrb from "@/components/sanctuary/AuriOrb";
import HomeDock from "@/components/home/HomeDock";
import MicroDiscoveries from "@/components/effects/MicroDiscoveries";
import ContextualRail from "@/components/home/ContextualRail";
import { UNIVERSE_NAV } from "@/lib/navigation";
import { listPublishedContent } from "@/lib/content-service";

export const metadata: Metadata = {
  title: "WithIn — A universe within you",
  description:
    "A cinematic sanctuary where stories, emotions, and people connect.",
};

const shellItems: SidebarItem[] = UNIVERSE_NAV;

export default async function HomePage() {
  let entries: Awaited<ReturnType<typeof listPublishedContent>> = [];
  let feedError: string | null = null;
  try {
    entries = await listPublishedContent();
  } catch {
    feedError = "Unable to load the feed right now.";
  }

  const featured = entries.slice(0, 1);

  // Explicitly list routes we know are implemented so ModuleShelf can mark others unavailable.
  const availableRoutes = [
    "/home",
    "/atlas",
    "/time",
    "/explore",
    "/discover",
    "/originals",
    "/books",
    "/music",
    "/photography",
    "/communities",
    "/profile",
    "/studio",
    "/journey",
    "/conversations",
    "/within",
    "/constellation",
    "/settings",
    // Real routes that ship with the Sanctuary/navigation work — every href
    // below is a live page, so the shelf must not label them "Unavailable"
    // (Law 16: no fake success).
    "/sanctuary",
    "/mirror",
    "/connections",
    "/creators",
  ];

  return (
    <AppShell items={shellItems} atmosphere="dusk">
        <TopBar />

        {/* Continuity — renders only when something real happened since the
            last visit; silence otherwise. */}
        <WhileYouWereAway />

        {/* ═══ Hero + right rail — spatial composition ═══ */}
        <div className="relative z-10 mx-auto grid w-full max-w-[1440px] gap-5 px-4 py-5 xl:px-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="flex min-w-0 flex-col gap-5">
            <HomeHero featured={featured[0]} />
            <ModuleShelf items={shellItems} available={availableRoutes} />
          </div>
          <div className="flex flex-col gap-5">
            <HomeRail />
            <ContextualRail
              title="Continue exploring"
              destinations={[
                { label: "Explore", href: "/explore", icon: "discover", line: "The endless universe" },
                { label: "Within", href: "/within", icon: "sparkles", line: "The heart of WithIn" },
                { label: "Journey", href: "/journey", icon: "globe", line: "Your constellation" },
              ]}
            />
          </div>
        </div>

        {/* ═══ The trio row — feed · messages · sanctuary ═══ */}
        <div className="relative z-10 mx-auto grid w-full max-w-[1440px] gap-5 px-4 pb-8 xl:px-6 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,0.85fr)_minmax(0,0.8fr)]">
          <FeedPanel entries={entries} error={feedError} />
          <MessagesPanel />
          <SanctuaryPanel />
        </div>

      <HomeDock />
      <ReturningGreeting />
      <AuriOrb />
      <MicroDiscoveries />
    </AppShell>
  );
}
