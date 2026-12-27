export const CONFIDENCE = [
  "aired",
  "confirmed",
  "announced",
  "fan_sourced",
  "unverified",
] as const;

export type Confidence = (typeof CONFIDENCE)[number];

export type Heat = "bold" | "mainstream" | "unset";

export type Platform = {
  name: string;
  uncut?: boolean;
  preferred?: boolean;
  link_label?: string;
  url?: string;
  note?: string;
};

export type Source = {
  label: string;
  url?: string;
  checked: string;
};

export type ConflictClaim = {
  claim: string;
  source: string;
  url?: string;
};

export type Conflict = {
  id: string;
  topic: string;
  claims: ConflictClaim[];
  weight: string;
  resolved: boolean;
};

export type Episode = {
  number: number;
  airs_at: string;
  time_unverified?: boolean;
};

/** Card art. Poster is 2:3. Thumbnail is 16:9. none leaves both slots empty. */
export type ImageKind = "poster" | "thumbnail" | "none";

export type SeriesImage = {
  source_type?: "owner-supplied";
  source_filename?: string;
  supplied_at?: string;
  sha256?: string;
  alt?: string;
  url: string | null;
  kind: ImageKind;
  source: string | null;
  permission: string | null;
};

export type Series = {
  /** Scoped fact checks; never a claim that the complete title was reviewed. */
  verified_updates?: { checked: string; note: string; source: string }[];
  id: string;
  /** Content format. Omitted records are television or web series. */
  format?: "series" | "film" | "anthology_segment";
  title: string;
  title_th: string;
  studio: string;
  pairing: string;
  pairing_actors?: string;
  logline?: string;
  /** Source novel, as "Title by Author" where known. Rendered on both card types. */
  novel?: string;
  /** Episode runtime as plain text, e.g. "45 min". No series carries it yet. */
  runtime?: string;
  director?: string;
  total_episodes: number | null;
  status: "airing" | "upcoming" | "wrapped" | "library";
  year: number;
  day_of_week: string | null;
  air_time_ict: string | null;
  platforms: Platform[];
  trailer_youtube_id: string | null;
  trailer_kind?: "trailer" | "pilot" | "teaser";
  pilot_youtube_id: string | null;
  image: SeriesImage;
  episodes: Episode[];
  confidence: Confidence;
  sources: Source[];
  conflicts: Conflict[];
  heat: Heat;
  heat_review?: {
    decision: Exclude<Heat, "unset">;
    checked: string;
    basis: string;
    evidence: { episode: number | "film"; url: string }[];
  };
  tags: string[];
  availability_note?: string;
  streaming_verified?: { through: number; checked: string; url: string };
  wrap_note?: string;
};

export type HotTake = {
  id: string;
  couple: string;
  actors: string;
  date: string;
  text: string;
  kind: string;
  source_label?: string;
  source_url?: string;
};

export type Catalog = {
  /** Build time. Rewritten by the daily job. Never shown as a verification claim. */
  generated_at: string;
  /** Set only after a complete catalog review, never for a partial update. */
  verified_at: string;
  review_status?: { mode: "incremental"; note: string; unresolved: { id: string; note: string }[] };
  timezone: "Asia/Bangkok";
  notes?: string[];
  series: Series[];
  hot_takes: HotTake[];
};

export type EpisodeState = "aired" | "upcoming" | "penultimate" | "finale";

export type ComputedEpisode = Episode & {
  series: Series;
  state: EpisodeState;
  isPast: boolean;
  isTonight: boolean;
  isThisWeek: boolean;
  isRecent: boolean;
};

export type ComputedSeries = Series & {
  airedCount: number;
  nextEpisode: ComputedEpisode | null;
  latestAired: ComputedEpisode | null;
  finaleAired: boolean;
  derivedStatus: "airing" | "upcoming" | "wrapped" | "library";
};
