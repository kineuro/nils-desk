// SPDX-License-Identifier: AGPL-3.0-only
// The run and the dataset a model's proposals are narrowed to (review round,
// 2026-12-10; Nima: "why dont we get them separatly under review?"): every
// proposals door takes `run` and `dataset`, the grid keeps them in its
// address, and the Proposals page keeps the dataset in its own. Here alone,
// so the grid, the standings and the run cards read one shape.

import { href, narrow } from "../routes";

/** The run and the dataset a filter narrows to, the part that is not the page's own value, band and size. */
export interface Scope {
  run?: number | null;
  dataset?: string | null;
}

/** Whether a filter names a run or a dataset. */
export function scoped(f: Scope | undefined): boolean {
  return (f?.run ?? null) !== null || !!f?.dataset;
}

/** A run and a dataset in words: `run 222`, `study-a`, `run 222 in study-a`; empty for neither. */
export function scopeWords(f: Scope | undefined): string {
  const run = f?.run ?? null;
  const dataset = f?.dataset || null;
  if (run !== null && dataset) return `run ${run} in ${dataset}`;
  if (run !== null) return `run ${run}`;
  return dataset ?? "";
}

/** The run and the dataset as the doors take them: in a query or a body, each only where it is named. */
export function scopeOf(f: Scope | undefined): { run?: number; dataset?: string } {
  return { ...((f?.run ?? null) !== null ? { run: f!.run as number } : {}), ...(f?.dataset ? { dataset: f.dataset } : {}) };
}

/** A run and a dataset as the tail of a sentence: `from run 222`, `in study-a`, `from run 222 in study-a`; empty for neither. */
export function scopePhrase(f: Scope | undefined): string {
  if (!scoped(f)) return "";
  return `${(f?.run ?? null) !== null ? "from" : "in"} ${scopeWords(f)}`;
}

/** The Proposals page, still narrowed to the dataset where one is chosen: `#review/proposals?dataset=study-a`. */
export function proposalsHref(dataset?: string | null): string {
  return narrow(href("review", "proposals"), { dataset: dataset || undefined });
}

/** Where the grid's way back goes: the Proposals page it came from where a run or a dataset narrows it, else Review. */
export function backHref(f: Scope | undefined): string {
  return scoped(f) ? proposalsHref(f?.dataset) : href("review");
}
