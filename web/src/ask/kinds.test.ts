// SPDX-License-Identifier: AGPL-3.0-only
// The kinds of scan a question counts unless it says: read from the
// catalog's disposition axis, written into the stack sets the engine's
// reading writes it into and nowhere else, turned off by a clause on the
// axis or a pick anywhere in a set's chain, and nothing at all where the
// catalog names no default. The clause is the one the catalog serves, which
// counts a scan not sorted yet as the engine does.

import { describe, expect, it } from "vitest";
import type { Capabilities } from "../capabilities";
import { counts, kindsClause, kindsWhy, kindsWords, namesAxis, namesKind, scanKinds, scanKindsOf, withKinds, type ScanKinds } from "./kinds";

const AXIS = {
  name: "disposition",
  multi: false,
  stores: "id",
  values: [
    { id: "acquisition", label: "acquisition" },
    { id: "scanner_derived", label: "scanner derived" },
    { id: "reformat", label: "reformat", aliases: ["mpr"] },
    { id: "scout", label: "scout" },
  ],
  ask_default: ["acquisition", "scanner_derived"],
  ask_default_clause: ["in", { unset: true }, ["axis", {}, "disposition"], ["acquisition", "scanner_derived"]],
};
const CATALOG = { axes: [{ name: "base", multi: false, stores: "id", values: [{ id: "T1w", label: "T1w" }] }, AXIS] };
const KINDS = scanKindsOf(CATALOG) as ScanKinds;
const DEFAULT = ["in", { unset: true }, ["axis", {}, "disposition"], ["acquisition", "scanner_derived"]];
const T1 = ["=", {}, ["axis", {}, "base"], "T1w"];
const doc = (sets: Record<string, unknown>) => ({ ast_version: 1, sets, out: { set: Object.keys(sets).at(-1), level: "count" } });

describe("the kinds the catalog names", () => {
  it("are the disposition axis's ask_default, with every name a kind goes by and the kinds left out", () => {
    expect(KINDS.counted).toEqual(["acquisition", "scanner_derived"]);
    expect(KINDS.others).toEqual(["reformat", "scout"]);
    expect(namesKind(KINDS, "Reformat")).toBe(true);
    expect(namesKind(KINDS, "mpr")).toBe(true);
    expect(namesKind(KINDS, "t1w")).toBe(false);
    expect(kindsClause(KINDS)).toEqual(DEFAULT);
    // a copy: changing what was written changes nothing served
    (kindsClause(KINDS)[1] as Record<string, unknown>).unset = false;
    expect(kindsClause(KINDS)).toEqual(DEFAULT);
  });

  it("are the clause as the catalog serves it, which counts a scan not sorted yet", () => {
    expect(KINDS.unset).toBe(true);
    expect(counts(KINDS, undefined)).toBe(true);
    expect(counts(KINDS, "scanner_derived")).toBe(true);
    expect(counts(KINDS, "reformat")).toBe(false);
    // a catalog that serves the clause alone
    const { ask_default: _, ...clauseOnly } = AXIS;
    expect(scanKindsOf({ axes: [clauseOnly] })?.clause).toEqual(DEFAULT);
    expect(scanKindsOf({ axes: [clauseOnly] })?.counted).toEqual(["acquisition", "scanner_derived"]);
  });

  it("are the list alone, written without the option, where an engine serves no clause: a scan not sorted yet is then left out", () => {
    const { ask_default_clause: _, ...listOnly } = AXIS;
    const k = scanKindsOf({ axes: [listOnly] }) as ScanKinds;
    expect(kindsClause(k)).toEqual(["in", {}, ["axis", {}, "disposition"], ["acquisition", "scanner_derived"]]);
    expect(counts(k, undefined)).toBe(false);
    // a served clause the desk cannot copy is not copied
    expect(scanKindsOf({ axes: [{ ...listOnly, ask_default_clause: ["=", {}, ["axis", {}, "base"], "T1w"] }] })?.clause).toEqual(["in", {}, ["axis", {}, "disposition"], ["acquisition", "scanner_derived"]]);
  });

  it("are none where the axis names no default, an engine from before", () => {
    const { ask_default: _, ask_default_clause: __, ...older } = AXIS;
    expect(scanKindsOf({ axes: [older] })).toBeNull();
    expect(scanKindsOf({ axes: [{ ...older, ask_default: [] }] })).toBeNull();
    expect(scanKindsOf({})).toBeNull();
    expect(scanKindsOf(null)).toBeNull();
  });

  it("are said in a person's words", () => {
    expect(kindsWords(KINDS.counted)).toBe("acquisitions and images made by the scanner");
    expect(kindsWhy(KINDS)).toBe("A question counts acquisitions and images made by the scanner unless it asks for more, wherever it is asked: reformats and scouts are left out until a question names them.");
  });
});

describe("the default in a document", () => {
  it("is added to a stack set that names no kind, at the end of its clauses, and the document given is not changed", () => {
    const d = doc({ visits: { grain: "session" }, scans: { grain: "stack", of: "visits", where: [T1] } });
    const before = JSON.stringify(d);
    const k = withKinds(d, KINDS);
    expect(k.added).toEqual(["scans"]);
    expect((k.document.sets as Record<string, unknown>).scans).toEqual({ grain: "stack", of: "visits", where: [T1, DEFAULT] });
    expect((k.document.sets as Record<string, unknown>).visits).toEqual({ grain: "session" });
    expect(JSON.stringify(d)).toBe(before);
  });

  it("is written once at the root of a chain, which the sets drawn from it read", () => {
    const k = withKinds(doc({ all: { grain: "stack" }, t1: { grain: "stack", from: "all", where: [T1] } }), KINDS);
    expect(k.added).toEqual(["all"]);
    expect((k.document.sets as Record<string, { where?: unknown[] }>).t1.where).toEqual([T1]);
  });

  it("is replaced by a clause on the kind the person wrote, in the set or anywhere in its chain", () => {
    const reformats = ["in", {}, ["axis", {}, "disposition"], ["acquisition", "scanner_derived", "reformat"]];
    const own = doc({ scans: { grain: "stack", where: [["not", {}, ["=", {}, ["axis", {}, "disposition"], "scout"]]] } });
    expect(withKinds(own, KINDS)).toEqual({ document: own, added: [] });
    const drawn = doc({ all: { grain: "stack" }, wide: { grain: "stack", from: "all", where: [reformats] } });
    expect(withKinds(drawn, KINDS).added).toEqual([]);
    // a branch that asked for other kinds keeps its root free; the root's other branch gets the default at its own top
    const branches = doc({ all: { grain: "stack" }, wide: { grain: "stack", from: "all", where: [reformats] }, t1: { grain: "stack", from: "all", where: [T1] } });
    const k = withKinds(branches, KINDS);
    expect(k.added).toEqual(["t1"]);
    expect((k.document.sets as Record<string, { where?: unknown[] }>).t1.where).toEqual([T1, DEFAULT]);
  });

  it("leaves a set that keeps the main scans picked as written, as a list, with the sets drawn from it", () => {
    const picked = ["picked", { role: "t1w", dataset: "ms-a" }];
    const d = doc({ main: { grain: "stack", where: [picked] }, under: { grain: "stack", from: "main", where: [T1] }, other: { grain: "stack", where: [T1] } });
    expect(withKinds(d, KINDS).added).toEqual(["other"]);
    expect(namesAxis(["and", {}, T1, picked])).toBe(true);
  });

  it("leaves a list someone chose, a group, an algebra and other grains as written", () => {
    const d = doc({
      main: { grain: "stack", from: "role:t1w" },
      picked: { grain: "stack", from: "selection:mine@2" },
      under: { grain: "stack", from: "main", where: [T1] },
      a: { grain: "stack", where: [T1] },
      both: { grain: "stack", algebra: { op: "union", sets: ["a", "main"] } },
      subjects: { grain: "subject", has: [{ set: "a", min: 1 }] },
    });
    expect(withKinds(d, KINDS).added).toEqual(["a"]);
  });

  it("adds nothing where the catalog names no default", () => {
    const d = doc({ scans: { grain: "stack", where: [T1] } });
    expect(withKinds(d, null)).toEqual({ document: d, added: [] });
  });

  it("reads a clause on the axis wherever it sits in a clause", () => {
    expect(namesAxis(["and", {}, T1, ["or", {}, ["=", {}, ["axis", {}, "disposition"], "reformat"]]])).toBe(true);
    expect(namesAxis(["=", {}, ["field", {}, "disposition"], "reformat"])).toBe(false);
    expect(namesAxis(T1)).toBe(false);
  });
});

describe("reading the kinds", () => {
  const caps = (doors: string[], version = "1.0.0") => ({ engine: { engine: { name: "nils", version }, doors, principal: "p", packs: [{ name: "mri", version: "1.0.0" }] } }) as unknown as Capabilities;

  it("asks the catalog once for an engine, its packs and the person, and not at all where the door is not served", async () => {
    let reads = 0;
    const read = () => {
      reads++;
      return Promise.resolve(CATALOG);
    };
    expect(await scanKinds(caps([]), read)).toBeNull();
    expect(reads).toBe(0);
    expect((await scanKinds(caps(["GET /api/ask/catalog"]), read))?.counted).toEqual(["acquisition", "scanner_derived"]);
    await scanKinds(caps(["GET /api/ask/catalog"]), read);
    expect(reads).toBe(1);
    expect(await scanKinds(caps(["GET /api/ask/catalog"], "1.0.1"), () => Promise.resolve({ axes: [] }))).toBeNull();
  });

  it("asks again after a read that failed", async () => {
    const c = caps(["GET /api/ask/catalog"], "2.0.0");
    await expect(scanKinds(c, () => Promise.reject(new Error("down")))).rejects.toThrow("down");
    expect((await scanKinds(c, () => Promise.resolve(CATALOG)))?.counted).toEqual(["acquisition", "scanner_derived"]);
  });
});
