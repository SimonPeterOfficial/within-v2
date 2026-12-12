import type { Metadata } from "next";
import UniverseShell from "@/components/layout/UniverseShell";
import WorldHero from "@/components/home/WorldHero";
import DiscoverExperience from "@/components/discover/DiscoverExperience";
import { listPublishedContent } from "@/lib/content-service";
import { copy } from "@/lib/navigation";

export const metadata: Metadata = {
  title: "Discover — WithIn",
  description: "Search the whole universe: films, stories, music, books, photography, communities and creators.",
};

export const dynamic = "force-dynamic";

/**
 * Discover — now data-driven. The server fetches live published content and
 * hands it to the search experience; when the database is empty the page
 * shows honest empty states instead of fabricated catalogs.
 */
export default async function DiscoverPage() {
  // The room must open even when the live catalogue cannot be reached.
  // Same contract as Home's feed: honest notice, no fabricated content.
  let entries: Awaited<ReturnType<typeof listPublishedContent>> = [];
  let feedError: string | null = null;
  try {
    entries = await listPublishedContent({ limit: 60 });
  } catch {
    feedError = "The live catalogue is unavailable right now — try again in a moment.";
  }

  return (
    <UniverseShell preset="sanctuary" worldClass="world-worlds">
      <WorldHero
        eyebrow={copy.discover.eyebrow}
        title={copy.discover.title}
        subtitle={copy.discover.subtitle}
        worldClass="world-worlds"
      />
      <div className="pb-28">
        <DiscoverExperience entries={entries} error={feedError} />
      </div>
    </UniverseShell>
  );
}
