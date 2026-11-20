import type { CreatedWithin, DurationFilter, LicenseFilter, TrackFilters } from "@/api/types";

// The track filters as the filter column offers them, in order; their names
// are in the dictionary (`search.filters`), in plain words.

export const DURATIONS: readonly DurationFilter[] = ["short", "medium", "long", "epic"];

export const CREATED: readonly CreatedWithin[] = [
  "last-hour",
  "last-day",
  "last-week",
  "last-month",
  "last-year",
];

export const LICENSES: readonly LicenseFilter[] = [
  "to-share",
  "to-use-commercially",
  "to-modify-commercially",
];

/** The filters with nothing unset left in, so equal choices make equal cache keys. */
export function cleanFilters(filters: TrackFilters): TrackFilters {
  const clean: TrackFilters = {};
  if (filters.genre?.trim()) clean.genre = filters.genre.trim().toLowerCase();
  if (filters.duration) clean.duration = filters.duration;
  if (filters.created) clean.created = filters.created;
  if (filters.license) clean.license = filters.license;
  if (filters.goPlusOnly) clean.goPlusOnly = true;
  return clean;
}

export function hasFilters(filters: TrackFilters): boolean {
  return Object.keys(cleanFilters(filters)).length > 0;
}

/** SoundCloud counts genres in lower case; shown with a capital: «Hip-hop & rap». */
export function genreName(genre: string): string {
  return genre.charAt(0).toUpperCase() + genre.slice(1);
}
