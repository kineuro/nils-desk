// SPDX-License-Identifier: AGPL-3.0-only
// The kinds of scan a question counts unless it says (2026-11-28). The pack
// names them on its disposition axis (`ask_default`: the acquisitions and the
// images the scanner made of them), and the catalog serves them on that axis.
// The engine adds the clause that keeps them to a question authored as text,
// and says so; a document that arrives structured, as the desk's own do, is
// taken as written. So the desk writes the same clause at the same sets,
// and one question has one answer wherever it is asked: reformats, scouts,
// working scans, display composites and excluded scans are left out until
// the person asks for them. The clause is copied as the catalog serves it
// (`ask_default_clause`), with `unset: true` so that a scan not sorted yet is
// counted as the engine counts it. Where the catalog names no default (an
// older engine), nothing is added.

import type { Capabilities } from "../capabilities";
import { door as served } from "../deployment";
import { ask, type Json } from "./client";

/** The axis whose values are the kinds of scan. */
export const KIND_AXIS = "disposition";
/** The door the default is read from. */
export const CATALOG_DOOR = "GET /api/ask/catalog";

/** One axis as the catalog lists it, with the values a question counts unless it says. */
export interface CatalogAxis {
  name: string;
  multi?: boolean;
  stores?: string;
  values?: { id: string; label?: string; aliases?: string[]; stored?: string }[];
  ask_default?: string[];
  /** The clause that keeps them, as the engine's reading adds it: `["in", {unset: true}, ["axis", {}, "disposition"], [...]]`. */
  ask_default_clause?: unknown;
}

/** The kinds of scan as the catalog serves them: those a question counts unless it says, and every name a kind goes by. */
export interface ScanKinds {
  /** The values the clause keeps, as the catalog's `ask_default` gives them (else as its clause writes them). */
  counted: string[];
  /** The clause to write, as the catalog serves it; built from `ask_default` alone where an engine serves no clause. */
  clause: unknown[];
  /** Whether the clause keeps a scan with no kind yet (not sorted): `unset: true` on it. */
  unset: boolean;
  /** Every name a value of the axis goes by (its id, label and aliases), folded to lower case: a person's word that is one names a kind. */
  names: string[];
  /** The other values of the axis, which a question leaves out until it names them, as their ids. */
  others: string[];
}

/** The kinds a catalog names; null where its disposition axis names no default. */
export function scanKindsOf(catalog: { axes?: unknown } | null | undefined): ScanKinds | null {
  const axes = Array.isArray(catalog?.axes) ? (catalog.axes as CatalogAxis[]) : [];
  const axis = axes.find((a) => a && a.name === KIND_AXIS);
  if (!axis) return null;
  const served = servedClause(axis.ask_default_clause);
  const listed = (axis.ask_default ?? []).filter((v): v is string => typeof v === "string" && v !== "");
  const counted = listed.length > 0 ? listed : served ? (served[3] as string[]) : [];
  if (counted.length === 0) return null;
  const clause = served ?? ["in", {}, ["axis", {}, KIND_AXIS], [...counted]];
  const unset = (clause[1] as { unset?: unknown }).unset === true;
  const names = new Set<string>();
  for (const v of axis.values ?? []) for (const name of [v.id, v.label, v.stored, ...(v.aliases ?? [])]) if (typeof name === "string" && name !== "") names.add(name.toLowerCase());
  for (const v of counted) names.add(v.toLowerCase());
  const others = (axis.values ?? []).map((v) => v.id).filter((id) => typeof id === "string" && !counted.includes(id));
  return { counted, clause, unset, names: [...names], others };
}

/** The served clause where it is one the desk can copy: `in` over the axis with a list of values, its options an object; null otherwise. */
function servedClause(c: unknown): unknown[] | null {
  if (!Array.isArray(c) || c.length !== 4 || c[0] !== "in") return null;
  const [, opts, on, values] = c;
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) return null;
  if (!Array.isArray(on) || on[0] !== "axis" || on[2] !== KIND_AXIS) return null;
  if (!Array.isArray(values) || values.length === 0 || !values.every((v) => typeof v === "string" && v !== "")) return null;
  return c;
}

/** Whether a person's word is the name of a kind of scan: then the person asked for that kind, and the default is not added. */
export function namesKind(kinds: ScanKinds, word: string): boolean {
  return kinds.names.includes(word.trim().toLowerCase());
}

/** Whether the clause keeps a scan of this kind: one of the kinds it lists, or, with `unset`, a scan not sorted yet, which holds no kind. */
export function counts(kinds: ScanKinds, kind: string | undefined): boolean {
  if (kind === undefined || kind === "") return kinds.unset;
  return kinds.counted.includes(kind) || (kinds.clause[3] as string[]).includes(kind);
}

/** The clause that keeps the kinds a question counts unless it says, a copy of the one the catalog serves. */
export function kindsClause(kinds: ScanKinds): unknown[] {
  return structuredClone(kinds.clause);
}

/**
 * Whether a clause says which kinds are meant, as the engine reads it: an
 * `axis` node that names the axis anywhere in it, or a `picked` clause, the
 * main scans already picked, which is a choice made as a list is.
 */
export function namesAxis(clause: unknown, axis: string = KIND_AXIS): boolean {
  if (!Array.isArray(clause)) return false;
  if (clause[0] === "picked") return true;
  if (clause[0] === "axis" && clause[2] === axis) return true;
  return clause.some((part) => namesAxis(part, axis));
}

type SetJson = { grain?: unknown; from?: unknown; where?: unknown; algebra?: unknown; group?: unknown };

/**
 * The document with the clause added where the engine's reading adds it,
 * and the sets it was added to. The stack sets of a document are trees by
 * `from`; the clause is written once, at the highest set of a tree that
 * neither it, a set it is drawn from, nor a set drawn from it names the
 * axis in, so the sets drawn from it read it too. Left as written: a set at
 * another grain, a group, the result of an algebra (its rows are other
 * sets'), and a stack set that starts from a list (a role, a selection, a
 * kept result, uploaded values) or keeps the main scans picked (`picked`),
 * with the sets drawn from it, since the list or the pick is what someone
 * chose. The document given is not changed.
 */
export function withKinds(document: Json, kinds: ScanKinds | null): { document: Json; added: string[] } {
  const sets = document.sets as Record<string, SetJson> | undefined;
  if (!kinds || !sets || typeof sets !== "object") return { document, added: [] };
  const stack = (s: SetJson | undefined): boolean => !!s && s.grain === "stack" && s.algebra === undefined && s.group === undefined;
  const clauses = (s: SetJson | undefined): unknown[] => (Array.isArray(s?.where) ? s.where : []);
  const names = (s: SetJson | undefined): boolean => clauses(s).some((c) => namesAxis(c));
  /** The stack set of the document a set is drawn from, where it is drawn from one. */
  const parent = (name: string): string | null => {
    const from = sets[name]?.from;
    return typeof from === "string" && Object.hasOwn(sets, from) && stack(sets[from]) ? from : null;
  };
  /** A set and the sets it is drawn from, nearest first. */
  const chain = (name: string): string[] => {
    const out = [name];
    for (let p = parent(name); p !== null && !out.includes(p); p = parent(p)) out.push(p);
    return out;
  };
  /** Whether a set, or a set it is drawn from, settles its kinds itself: another grain, a clause on the axis, or a list it starts from. */
  const settled = (name: string): boolean =>
    chain(name).some((n) => {
      const s = sets[n];
      return !stack(s) || names(s) || (s.from !== undefined && parent(n) === null);
    });
  /** Whether a set drawn from this one, at any depth, names the axis. */
  const below = (name: string): boolean => Object.keys(sets).some((other) => other !== name && stack(sets[other]) && names(sets[other]) && chain(other).slice(1).includes(name));
  const added = Object.keys(sets).filter((name) => {
    if (settled(name) || below(name)) return false;
    const p = parent(name);
    return p === null || below(p);
  });
  if (added.length === 0) return { document, added };
  const next: Record<string, SetJson> = { ...sets };
  for (const name of added) next[name] = { ...sets[name], where: [...clauses(sets[name]), kindsClause(kinds)] };
  return { document: { ...document, sets: next }, added };
}

let read: { key: string; kinds: Promise<ScanKinds | null> } | null = null;

/**
 * The kinds the engine's catalog names, read once for an engine, its packs
 * and the person; null where the door is not served or the catalog names no
 * default. A read that fails is not kept, so the next act asks again.
 */
export function scanKinds(caps: Capabilities, catalog: () => Promise<{ axes?: unknown }> = ask.catalog): Promise<ScanKinds | null> {
  if (!served(caps, CATALOG_DOOR)) return Promise.resolve(null);
  const e = caps.engine;
  const key = JSON.stringify([e?.engine.version, e?.principal, (e?.packs ?? []).map((p) => `${p.name}@${p.version}`)]);
  if (read?.key !== key) {
    const kinds = catalog().then(scanKindsOf);
    read = { key, kinds };
    kinds.catch(() => {
      if (read?.kinds === kinds) read = null;
    });
  }
  return read.kinds;
}

const KIND_WORD: Record<string, string> = {
  acquisition: "acquisitions",
  scanner_derived: "images made by the scanner",
  reformat: "reformats",
  working_scan: "working scans",
  scout: "scouts",
  display_composite: "display composites",
  excluded: "excluded scans",
};

/** Kinds in a person's words: "acquisitions and images made by the scanner". */
export function kindsWords(ids: readonly string[]): string {
  const words = ids.map((k) => KIND_WORD[k] ?? k.replaceAll("_", " "));
  return words.length <= 1 ? (words[0] ?? "") : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;
}

/** Why a question leaves the other kinds out, behind a "?". */
export function kindsWhy(kinds: ScanKinds): string {
  const left = kinds.others.length > 0 ? `: ${kindsWords(kinds.others)} are left out until a question names them` : "";
  return `A question counts ${kindsWords(kinds.counted)} unless it asks for more, wherever it is asked${left}.`;
}
