// SPDX-License-Identifier: AGPL-3.0-only
// The Data page's reads (the engine's sources door): every source place, how
// what comes in through it is handled, its digests over time and its totals,
// and the words and marks the page draws from them.

import { door } from "../ask/client";
import type { SourcesAnswer } from "./datasets";

export interface Handling {
  arrives: "identified" | "deidentified";
  on_release: OnRelease;
}

/**
 * How a dataset's files leave: the UIDs remapped or kept, and the faces.
 * Every release keeps the real date (record 38 S3), so the dates are not a
 * choice and are never sent. `dates` is read only where an engine from
 * before still answers a stored policy, and is said as it stands.
 */
export interface OnRelease {
  uids: "remap" | "preserve";
  deface: boolean;
  readonly dates?: string | null;
}

/**
 * A stored date policy in a word. Every release keeps the real date now, so
 * `keep` or nothing is what the engine answers; `shift` and `year` are read
 * only on a release row, or a handling, written before, and said as what
 * they did then.
 */
export function datesWord(v: string | null | undefined): string {
  if (!v || v === "keep") return "kept";
  if (v === "shift") return "shifted";
  if (v === "year") return "cut to the year";
  return v;
}

/** Where a date must not show in a path, what to do instead: the words every page that speaks of the dates ends on. */
export const DATES_KEPT = "Dates stay real; a months scheme labels sessions M00, M06 instead.";

export interface Digest {
  id: number;
  name: string;
  state: string;
  started_at: string | null;
  finished_at: string | null;
  job_id: number | null;
  files: { seen: number; new: number; changed: number; unchanged: number; refused: number };
  subjects_added: number;
  stacks_added: number;
  classified?: number;
  to_sort?: number;
}

export interface Source {
  id: number;
  name: string;
  path: string;
  guarantees: Record<string, unknown>;
  probed: Record<string, unknown> | null;
  handling: Handling;
  handling_declared: boolean;
  roots: number;
  /**
   * The counts (`held`, `digests`, `totals`) are kept by the engine and
   * answered at once whatever their age (2026-11-12). `counted` is false only
   * where the list was asked at once and the dataset has never been counted:
   * it then comes with its place and dataset fields and without the three.
   * `counting` says a count runs apart and the next answer may say more, and
   * `counts_as_of` when the counts were made. An engine before this sends none
   * of the three words and always the counts.
   */
  counted?: boolean;
  counting?: boolean;
  counts_as_of?: string | null;
  digests?: { count: number; first: Pick<Digest, "id" | "name" | "state" | "started_at" | "finished_at"> | null; last: Pick<Digest, "id" | "name" | "state" | "started_at" | "finished_at"> | null; recent: Digest[] | null };
  totals?: {
    subjects: number;
    studies: number;
    sessions: number;
    stacks: number;
    refused_files: number;
    to_sort: number;
    /** Record 55 H2: the scans the sort is sure of; an older engine leaves it out, and stacks minus to_sort stands in. */
    sure?: number;
    /** Record 55 H2: the stacks no sort has judged, of a modality a sort judges; stacks = sure + to_sort + unsorted + outside. */
    unsorted?: number;
    /** The stacks outside the rules (engine 1.0.0-beta.8): no sort judges their modality, as CT under the MRI pack; an older engine leaves them out. */
    outside?: number;
    /** The same, by modality. */
    outside_by?: Record<string, number>;
    /** Record 55 H2: the open questions by kind, for the hover of "need a look". */
    need_a_look?: Record<string, number>;
  };
  /** Record 55 H2: whether picking main scans follows a sort of this dataset. */
  picks?: "after_sort" | "off";
}

/** What a dataset says where its counts did not come with it: the words the summary's first count uses before it names a tree. */
export const COUNTING_WORDS = "Counting scans and files";

/** A listed dataset with its counts. */
export type Counted<S extends { totals?: unknown; digests?: unknown }> = S & { totals: NonNullable<S["totals"]>; digests: NonNullable<S["digests"]> };

/**
 * Whether a listed dataset came with its counts (2026-11-12). One asked at
 * once before its first count did not: what it holds is not known, and a page
 * says it is being counted, never a zero. An engine before this always sends
 * the counts and says nothing of `counted`.
 */
export function isCounted<S extends { counted?: boolean; totals?: unknown; digests?: unknown }>(s: S): s is Counted<S> {
  return s.counted !== false && s.totals != null && s.digests != null;
}

/**
 * The one sources door: every source as a dataset at record 26, with the
 * fields an older engine leaves out, and the rates where the engine measured
 * them. `atOnce` (2026-11-12) never waits for a dataset's first count: such a
 * dataset comes without its counts (`isCounted`), so only a page that says so
 * and reads again while the list says `counting` asks this way. An engine
 * before this ignores the word and waits, as before.
 */
export const sources = {
  list: (recent = 12, atOnce = false) => door<SourcesAnswer>("GET", `/api/sources?recent=${recent}${atOnce ? "&at_once=1" : ""}`),
};

export type Mark = "done" | "now" | "wait" | "failed" | "none";

/** The four stages of a digest, as marks: walked, digested, classified, reviewed. */
export function digestMarks(d: Digest): { name: string; mark: Mark; words: string }[] {
  const running = d.state === "running";
  const failed = d.state === "failed" || d.state === "cancelled";
  const classified = d.classified ?? 0;
  const toSort = d.to_sort ?? 0;
  const n = (v: number) => v.toLocaleString("en-US");
  return [
    { name: "walked", mark: failed ? "failed" : running ? "now" : "done", words: `${n(d.files.seen)} files` },
    { name: "digested", mark: failed ? "failed" : running ? "now" : "done", words: `${n(d.stacks_added)} stacks` },
    {
      name: "classified",
      mark: running || d.stacks_added === 0 ? "none" : classified >= d.stacks_added ? "done" : "wait",
      words: d.stacks_added === 0 ? "nothing new" : `${n(classified)} of ${n(d.stacks_added)}`,
    },
    {
      name: "reviewed",
      mark: running || d.stacks_added === 0 ? "none" : toSort > 0 ? "wait" : classified > 0 ? "done" : "none",
      words: toSort > 0 ? `${n(toSort)} to sort` : "nothing waits",
    },
  ];
}

/** What a source's card says first: reading, what waits, or that it is up to date. */
export function sourceState(s: Source): { words: string; tone: "brand" | "caution" | "ok" | "neutral" } {
  if (!isCounted(s)) return { words: "counting", tone: "neutral" };
  if ((s.digests.recent ?? []).some((d) => d.state === "running")) return { words: "reading now", tone: "brand" };
  if (s.totals.to_sort > 0) return { words: `${s.totals.to_sort.toLocaleString("en-US")} to sort`, tone: "caution" };
  if (s.digests.count === 0) return { words: "not read yet", tone: "neutral" };
  return { words: "up to date", tone: "ok" };
}

/** How a source is handled, in a few words for its card. */
export function handlingWords(h: Handling): { arrives: string; release: string } {
  const parts: string[] = [];
  // a policy from before, where an older engine still answers one; the dates are kept otherwise and not said
  if (h.on_release.dates && h.on_release.dates !== "keep") parts.push(`dates ${datesWord(h.on_release.dates)}`);
  if (h.on_release.uids === "remap") parts.push("UIDs remapped");
  if (h.on_release.deface) parts.push("faces removed");
  return {
    arrives: h.arrives === "identified" ? "arrives identified" : "arrives de-identified",
    release: parts.length > 0 ? `on release: ${parts.join(", ")}` : "released as it is",
  };
}

/** A digest's files, as a line. */
export function fileWords(d: Digest): string {
  const n = (v: number) => v.toLocaleString("en-US");
  const out = [`${n(d.files.new)} new`];
  if (d.files.changed > 0) out.push(`${n(d.files.changed)} changed`);
  if (d.files.unchanged > 0) out.push(`${n(d.files.unchanged)} unchanged`);
  if (d.files.refused > 0) out.push(`${n(d.files.refused)} refused`);
  return out.join(" · ");
}

/** When, short: the time today, else the day and month. */
export function whenWords(iso: string | null, now = new Date()): string {
  if (!iso) return "";
  const t = new Date(iso);
  if (Number.isNaN(t.getTime())) return iso;
  if (t.toDateString() === now.toDateString()) return `today ${t.toTimeString().slice(0, 5)}`;
  return t.toLocaleDateString("en-GB", { day: "numeric", month: "short", ...(t.getFullYear() !== now.getFullYear() ? { year: "numeric" } : {}) });
}
