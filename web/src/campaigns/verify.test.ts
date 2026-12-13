// SPDX-License-Identifier: AGPL-3.0-only
// Verify mode's pure parts (record 58 P1, spec 12): the fifth purpose; the
// make body with its planted share, seed and confusion table, read from
// pasted or uploaded text; the reading with A and B; the suggestion that
// fills every asked axis and leaves the split axes to A or B, unlabelled;
// the rows with the legal values first; the pace and results doors' names
// and the catch against the bar; and since 2026-12-12 the reasons the item
// gives for each value, read leniently and drawn from their contents alone.

import { describe, expect, it } from "vitest";
import { ASKED, PROPOSAL, QUESTION, READER_A, READER_B, REASON_MEMPRAGE, REASON_MPRAGE, RULE_MPRAGE, RULE_MPRAGE_SHORT, REASONS_VERIFY, RESULTS_VERIFY, STATS_VERIFY, WHY_BLIND, WHY_VERIFY, WHY_VERIFY_AB, WHY_VERIFY_PLANTED } from "../../test/layout/reader.fixture";
import type { Json } from "../ask/client";
import { confusionRows, confusionWords, emptyDraft, makeBody, plantedBody, PURPOSE_WORDS, purposeOf, type Campaign, type Draft, type Given } from "./client";
import { chosenSide, compactLine, DEFAULT_WORDS, factFields, foldRule, foldWords, headerLines, markedPieces, partPieces, PLANTED_WORDS, readingOf, reasonLines, reasonPlaces, reasonsOf, reasonWords, sameValue, statsOf, suggestedValue, suggestionOf, takeCandidate, verifySuggestionOf, verifyWords, wordSpans, type HeaderMarks } from "./reader";
import { catchWords, nameOf, raterNames, resultsOf, type Results } from "./results";
import { rowsOf, verifyRows } from "./workspace";

const draft = (p: Partial<Draft>): Draft => ({ ...emptyDraft(), name: "verify-december", source: "selection", from: "audit@3", kind: "axes", axes: ["technique", "base"], purpose: "verify", seed: "written-down", ...p });
const TABLE = "true\twrong\tcount\nMPRAGE\tMEMPRAGE\t12\nTSE\t3D-TSE\t4\n# a note\n\nMPRAGE\tMEMPRAGE\t3\n";

describe("the verify purpose", () => {
  it("is the fifth purpose, read from the campaign and said in the form's words", () => {
    expect(purposeOf({ purpose: "verify" })).toBe("verify");
    expect(purposeOf({ purpose: "measure" })).toBe("measure");
    expect(purposeOf({})).toBe("decide");
    expect(PURPOSE_WORDS.verify.words).toBe("Verify");
    expect(PURPOSE_WORDS.verify.says).toContain("planted");
  });

  it("makes a campaign with its planted share, seed and table as rows, suggesting the rules where nothing was chosen", () => {
    const made = makeBody(draft({ plantedFrom: TABLE, hideHeader: true }));
    expect(made.ok && made.body).toMatchObject({
      purpose: "verify",
      suggest: "rules",
      planted: { share: 0.1, seed: "written-down", from: [{ true: "MPRAGE", wrong: "MEMPRAGE", count: 15 }, { true: "TSE", wrong: "3D-TSE", count: 4 }] },
    });
    // the header text stays on a verify screen, whatever the pictures-only box says
    expect(made.ok && "hide_header" in made.body).toBe(false);
    // a suggestion chosen stays
    const imported = makeBody(draft({ suggest: "imported" }));
    expect(imported.ok && imported.body.suggest).toBe("imported");
    expect(imported.ok && imported.body.planted).toEqual({ share: 0.1, seed: "written-down", from: null });
    // another purpose plants nothing
    const measure = makeBody(draft({ purpose: "measure" }));
    expect(measure.ok && "planted" in measure.body).toBe(false);
  });

  it("needs a share from 0 to 1, a seed, and a table it can read or none", () => {
    expect(makeBody(draft({ plantedShare: "1.5" }))).toEqual({ ok: false, needs: "a planted share from 0 to 1" });
    expect(makeBody(draft({ plantedShare: "" }))).toEqual({ ok: false, needs: "a planted share from 0 to 1" });
    expect(makeBody(draft({ seed: " " }))).toEqual({ ok: false, needs: "a seed for the planted draw" });
    expect(makeBody(draft({ plantedFrom: "nothing here" })).ok).toBe(false);
    expect(plantedBody({ plantedShare: "0.2", seed: "s", plantedFrom: "" })).toEqual({ ok: true, body: { share: 0.2, seed: "s", from: null } });
  });
});

describe("the confusion table", () => {
  it("reads tabs, commas and semicolons, skips the header, blanks and # lines, sums a pair given twice", () => {
    const t = confusionRows(TABLE);
    expect(t).toEqual({ rows: [{ true: "MPRAGE", wrong: "MEMPRAGE", count: 15 }, { true: "TSE", wrong: "3D-TSE", count: 4 }], skipped: 0, header: true });
    expect(confusionRows('"T1w",T2w,2\nPDw;T2w;5').rows).toEqual([{ true: "T1w", wrong: "T2w", count: 2 }, { true: "PDw", wrong: "T2w", count: 5 }]);
  });

  it("skips and counts a row without a count, a count that is no whole number above zero, or the same value twice; reads only three cells", () => {
    const t = confusionRows("T1w\tT2w\n T1w\tT2w\t0\nT1w\tT2w\t2.5\nT1w\tT1w\t3\nT1w\tT2w\t3\tbase\tmore");
    expect(t.rows).toEqual([{ true: "T1w", wrong: "T2w", count: 3 }]);
    expect(t.skipped).toBe(4);
    expect(t.header).toBe(false);
    expect(confusionRows("")).toEqual({ rows: [], skipped: 0, header: false });
  });

  it("says what was read under the field", () => {
    expect(confusionWords(confusionRows(""), "")).toBe("None: a random other legal value is planted.");
    expect(confusionWords(confusionRows("x"), "x")).toBe("No row read: true value, wrong value, count, one row a line.");
    expect(confusionWords(confusionRows(TABLE + "bad line\n"), TABLE)).toBe("2 rows · 19 confusions · 1 line skipped. The commonest wrong value for each true value is planted.");
  });
});

describe("a verify item's reading", () => {
  const r = readingOf(WHY_VERIFY as unknown as Json);
  const ab = readingOf(WHY_VERIFY_AB as unknown as Json);

  it("fills in every asked axis with the proposal, and says what to do", () => {
    expect(r.suggested).toEqual(PROPOSAL);
    expect(r.ab).toBeUndefined();
    const s = verifySuggestionOf(QUESTION, r)!;
    expect(s.agreed).toEqual(ASKED);
    expect(s.differ).toEqual([]);
    expect(s.values).toEqual(PROPOSAL);
    expect(s.sides).toBeUndefined();
    expect(verifyWords(s)).toBe("Filled in: Enter accepts, or change an axis.");
    expect(PLANTED_WORDS).not.toMatch(/\d/);
  });

  it("leaves the axes A and B differ on open, offers the two unlabelled, and suggests nothing whole", () => {
    expect(ab.ab).toEqual([{ technique: "MPRAGE" }, { technique: "MEMPRAGE" }]);
    const s = verifySuggestionOf(QUESTION, ab)!;
    expect(s.differ).toEqual(["technique"]);
    expect("technique" in s.values).toBe(false);
    expect(s.agreed).toEqual(ASKED.filter((a) => a !== "technique"));
    expect(s.sides).toEqual([{ technique: "MPRAGE" }, { technique: "MEMPRAGE" }]);
    expect(s.offered.map((c) => c.values.technique)).toEqual(["MPRAGE", "MEMPRAGE"]);
    expect(s.offered.map((c) => c.p)).toEqual([0, 0]);
    // nothing says whose side is which
    expect(s.by).toBeUndefined();
    expect(JSON.stringify(s)).not.toContain("rules");
    expect(suggestedValue(QUESTION, s)).toBeNull();
    expect(verifyWords(s)).toBe("A and B differ on technique: pick one, or choose below.");
    // a side taken changes the split axis alone; the rest of the answer stands
    const was: Given = { kind: "values", values: { ...s.values, body_part: "neck" } };
    const took = takeCandidate(QUESTION, was, s.offered[1], s);
    expect(took).toEqual({ kind: "values", values: { ...s.values, body_part: "neck", technique: "MEMPRAGE" } });
    expect(chosenSide(s, took)).toBe(1);
    expect(chosenSide(s, was)).toBeNull();
    expect(chosenSide(s, takeCandidate(QUESTION, was, s.offered[0], s))).toBe(0);
  });

  it("is blind as any blind item: nothing filled in, no A or B", () => {
    const blind = readingOf({ ...(WHY_VERIFY_AB as unknown as Json), blind: true });
    expect(blind.suggested).toBeNull();
    expect(blind.ab).toBeUndefined();
    expect(suggestionOf(QUESTION, blind)).toBeNull();
    expect(verifySuggestionOf(QUESTION, blind)).toBeNull();
  });
});

describe("the rows of a verify item", () => {
  const rows = rowsOf(QUESTION, null);
  const ordered = verifyRows(QUESTION, rows, PROPOSAL);

  it("puts the values the pack allows beside the proposal first and the forbidden after them, with the reason", () => {
    const technique = ordered.find((r) => r.axis === "technique")!;
    const unfit = Object.keys(technique.unfit ?? {});
    // a technique that implies another base cannot stand beside base T1w
    expect(unfit.sort()).toEqual(["ASL-EPI", "DWI-EPI", "ME-GRE", "comb-ME-GRE"].sort());
    expect(technique.values.slice(-4).sort()).toEqual(unfit.sort());
    expect(technique.values.slice(0, -4).some((v) => v in (technique.unfit ?? {}))).toBe(false);
    expect(technique.unfit?.["ME-GRE"]).toContain("T2starw");
    expect(technique.values).toHaveLength(rows.find((r) => r.axis === "technique")!.values.length);
    // MPRAGE sets base T1w, so every other base is forbidden and T1w stands first
    const base = ordered.find((r) => r.axis === "base")!;
    expect(base.values[0]).toBe("T1w");
    expect(Object.keys(base.unfit ?? {})).not.toContain("T1w");
    expect(base.unfit?.T2w).toContain("T1w");
  });

  it("leaves a row without a forbidden value as it was, and a question without constraints alone", () => {
    const body = ordered.find((r) => r.axis === "body_part")!;
    expect(body).toBe(rows.find((r) => r.axis === "body_part"));
    const plain = { ...QUESTION, constraints: undefined };
    expect(verifyRows(plain, rows, PROPOSAL)).toBe(rows);
  });
});

describe("the readers' names and the catch", () => {
  it("reads the account's name on the pace door", () => {
    const s = statsOf(STATS_VERIFY as unknown as Json);
    expect(s.raters.map((r) => [r.principal, r.name])).toEqual([
      [READER_A, "Astrid"],
      [READER_B, "Bo"],
    ]);
  });

  it("reads the catch against the bar, leniently, and names a rater by the account", () => {
    const r = resultsOf(RESULTS_VERIFY as unknown as Results);
    expect(r.catch).toEqual(RESULTS_VERIFY.catch);
    expect(r.below_bar).toBe(true);
    expect(catchWords(r.catch!)).toBe("21 of 25 · 84%");
    expect(catchWords({ planted: 0, caught: 0, rate: null })).toBe("nothing planted");
    expect(nameOf(r, READER_A)).toBe("Astrid");
    expect(nameOf(r, "someone@site")).toBe("someone");
    // the rate and the bar from the counts where the engine leaves them out; under the bar from the rate
    const bare = resultsOf({ ...RESULTS_VERIFY, catch: { planted: 20, caught: 19, per_rater: [{ rater: READER_A, planted: 20, caught: 19 }] }, below_bar: undefined } as unknown as Results);
    expect(bare.catch).toEqual({ planted: 20, caught: 19, rate: 0.95, bar: 0.9, per_rater: [{ rater: READER_A, name: null, planted: 20, caught: 19, rate: 0.95 }] });
    expect(bare.below_bar).toBe(false);
    // another campaign has no catch
    const none = resultsOf({ ...RESULTS_VERIFY, catch: undefined, below_bar: undefined } as unknown as Results);
    expect([none.catch, none.below_bar]).toEqual([null, false]);
  });

  it("names the raters of the items table by their account where a door gave it", () => {
    const answers = [{ id: 1, principal: READER_A, role: "rater" as const }, { id: 2, principal: READER_B, role: "rater" as const }];
    const named = raterNames(answers, "nima@site", true, new Map([[READER_A, "Astrid"]]));
    expect(named.get(READER_A)).toBe("Astrid");
    expect(named.get(READER_B)).toBe(READER_B);
    // numbered to anyone else, as before
    expect(raterNames(answers, READER_B, false, new Map([[READER_A, "Astrid"]])).get(READER_A)).toBe("rater 1");
  });

  it("reads the campaign's planted values as the door reports them", () => {
    const c = { purpose: "verify", planted: { share: 0.1, count: 25, opened: false } } as unknown as Campaign;
    expect(purposeOf(c)).toBe("verify");
    expect(c.planted).toEqual({ share: 0.1, count: 25, opened: false });
  });
});

describe("a verify item's reasons (record 58 P1 as amended 2026-12-12)", () => {
  const why = WHY_VERIFY as unknown as Json;
  const reasonsIn = (x: object) => readingOf({ ...why, reasons: x }).reasons!;
  const READ_MPRAGE = 'MRAcquisitionType 3D · ScanningSequence GR\\IR · SequenceVariant SK\\SP\\MP · TI 900 · words "mprage"';

  it("reads them per asked axis where the door sends them; null on an item read blind; absent from an engine before them", () => {
    const r = readingOf(why);
    expect(Object.keys(r.reasons!)).toEqual(ASKED);
    expect(r.reasons!.technique).toEqual([
      {
        value: "MPRAGE",
        facts: [
          { key: "mr_acquisition_type", name: "MRAcquisitionType", value: "3D" },
          { key: "scanning_sequence", name: "ScanningSequence", value: "GR\\IR" },
          { key: "sequence_variant", name: "SequenceVariant", value: "SK\\SP\\MP" },
          { key: "inversion_time", name: "TI", value: "900" },
        ],
        words: ["mprage"],
        rule: REASON_MPRAGE.rule,
        means: REASON_MPRAGE.means,
        meansWhole: REASON_MPRAGE.means_whole,
        said: null,
        byDefault: false,
      },
    ]);
    // a multi-valued axis's none is an empty set
    expect(r.reasons!.modifier[0].value).toEqual([]);
    // absent: an engine before the reasons draws as before
    const { reasons: _absent, ...older } = WHY_VERIFY;
    void _absent;
    expect("reasons" in readingOf(older as unknown as Json)).toBe(false);
    // null: an item read blind, as the door says it
    expect(readingOf({ ...why, reasons: null }).reasons).toBeNull();
    expect(reasonsOf("not reasons")).toBeNull();
    // an item read blind keeps none, whatever came with it
    expect(readingOf({ ...why, blind: true }).reasons).toBeUndefined();
    expect(readingOf({ ...(WHY_BLIND as unknown as Json), reasons: REASONS_VERIFY }).reasons).toBeUndefined();
  });

  it("reads the two entries of an A/B axis in the order of ab, each under its own side, and the other axes under their rows", () => {
    const r = readingOf(WHY_VERIFY_AB as unknown as Json);
    expect(r.reasons!.technique.map((x) => x.value)).toEqual(["MPRAGE", "MEMPRAGE"]);
    const s = verifySuggestionOf(QUESTION, r)!;
    const placed = reasonPlaces(ASKED, r.reasons, s);
    expect(placed.sides!.map((side) => side.map((p) => [p.id, p.reason.value]))).toEqual([[["technique#0", "MPRAGE"]], [["technique#1", "MEMPRAGE"]]]);
    expect(Object.keys(placed.rows)).toEqual(ASKED.filter((a) => a !== "technique"));
    // each side its own lines, with the labels the rows use; none says whose it is
    expect(reasonLines(placed.sides![0][0].reason).map((l) => l.label)).toEqual(["Read", "Rule", "Means"]);
    expect(reasonLines(placed.sides![1][0].reason).map((l) => [l.label, l.text])).toEqual([
      ["Said", REASON_MEMPRAGE.said],
      ["Means", REASON_MEMPRAGE.means],
    ]);
    // one entry on a split axis goes to the side whose value it was made for
    expect(reasonPlaces(ASKED, { technique: [r.reasons!.technique[1]] }, s).sides!.map((x) => x.map((p) => p.reason.value))).toEqual([[], ["MEMPRAGE"]]);
    // no A or B: every axis's under its row
    const plain = readingOf(why);
    const rows = reasonPlaces(ASKED, plain.reasons, verifySuggestionOf(QUESTION, plain));
    expect(rows.sides).toBeNull();
    expect(Object.keys(rows.rows)).toEqual(ASKED);
    // nothing to place without reasons
    expect(reasonPlaces(ASKED, undefined, null)).toEqual({ rows: {}, sides: null });
  });

  it("says the Read line as the facts then the words, then Rule, Said and Means, each only where it has something", () => {
    const r = readingOf(why).reasons!;
    expect(reasonLines(r.technique[0])).toEqual([
      { label: "Read", text: READ_MPRAGE, facts: "MRAcquisitionType 3D · ScanningSequence GR\\IR · SequenceVariant SK\\SP\\MP · TI 900", words: 'words "mprage"' },
      { label: "Rule", text: RULE_MPRAGE_SHORT, whole: RULE_MPRAGE },
      { label: "Means", text: REASON_MPRAGE.means, whole: REASON_MPRAGE.means_whole },
    ]);
    expect(reasonLines(r.body_part[0]).map((l) => [l.label, l.text])).toEqual([
      ["Read", 'words "HEAD"'],
      ["Said", REASONS_VERIFY.body_part[0].said],
      ["Means", REASONS_VERIFY.body_part[0].means],
    ]);
    // an entry with no facts, words, rule or words of anyone's, and no default: its meaning alone
    expect(reasonLines(r.post_contrast[0])).toEqual([{ label: "Means", text: "No contrast agent was given before the scan.", whole: null }]);
    // the one line compact shows: the Rule, else the pack's default, else Said, else Means
    expect(compactLine(reasonLines(r.technique[0]))?.label).toBe("Rule");
    expect(compactLine(reasonLines(r.provenance[0]))).toEqual({ label: "Read", text: DEFAULT_WORDS, byDefault: true });
    expect(compactLine(reasonLines(r.body_part[0]))?.label).toBe("Said");
    expect(compactLine(reasonLines(r.post_contrast[0]))?.label).toBe("Means");
    expect(compactLine([])).toBeNull();
  });

  it("reads plain detail: no words matched and no one's own words, the facts and the sentences as at quasi", () => {
    const [r] = reasonsIn({ technique: [{ ...REASON_MPRAGE, words: [], said: null }] }).technique;
    expect([r.words, r.said]).toEqual([[], null]);
    expect(reasonLines(r).map((l) => [l.label, l.text])).toEqual([
      ["Read", "MRAcquisitionType 3D · ScanningSequence GR\\IR · SequenceVariant SK\\SP\\MP · TI 900"],
      ["Rule", RULE_MPRAGE_SHORT],
      ["Means", REASON_MPRAGE.means],
    ]);
    // words alone, no facts
    expect(reasonLines({ ...r, facts: [], words: ["t1", "sag"] })[0].text).toBe('words "t1", "sag"');
  });

  it("reads default true, false and missing (missing is false); where it is true the Read line says the pack's default and shows and marks no facts", () => {
    const base = REASONS_VERIFY.base[0];
    const one = (x: object) => reasonsIn({ base: [x] }).base[0];
    expect(one({ ...base, default: true }).byDefault).toBe(true);
    expect(one({ ...base, default: false }).byDefault).toBe(false);
    const { default: _d, ...seven } = base;
    void _d;
    expect(Object.keys(seven)).toEqual(["value", "facts", "words", "rule", "means", "means_whole", "said"]);
    expect(one(seven).byDefault).toBe(false);
    expect(one({ ...base, default: "yes" }).byDefault).toBe(false);
    const d = one({ ...base, default: true });
    expect(reasonLines(d)[0]).toEqual({ label: "Read", text: DEFAULT_WORDS, byDefault: true });
    expect(reasonLines(d).some((l) => l.text.includes("TR 2300"))).toBe(false);
    expect(factFields([d]).size).toBe(0);
    expect(DEFAULT_WORDS).toBe("no rule decided this axis: the pack's default");
  });

  it("reads a planted item's entry as a true one: the same parts, drawn the same, nothing to tell it by", () => {
    const truth = readingOf(why).reasons!.technique[0];
    const planted = readingOf(WHY_VERIFY_PLANTED as unknown as Json).reasons!.technique[0];
    expect(planted.value).toBe("MEMPRAGE");
    expect(Object.keys(planted)).toEqual(Object.keys(truth));
    expect(reasonLines(planted).map((l) => Object.keys(l))).toEqual(reasonLines(truth).map((l) => Object.keys(l)));
    expect(reasonLines(planted).map((l) => l.label)).toEqual(reasonLines(truth).map((l) => l.label));
    expect(compactLine(reasonLines(planted))?.label).toBe(compactLine(reasonLines(truth))?.label);
    expect([...factFields([planted])]).toEqual([...factFields([truth])]);
  });

  it("leaves out an entry whose value it cannot read and a fact without a key or a value; a number is said as text, a missing name by the header's word", () => {
    const r = reasonsIn({
      base: [{ ...REASONS_VERIFY.base[0], value: 3 }, { ...REASONS_VERIFY.base[0], facts: [{ key: "repetition_time", value: 2300 }, { name: "TE", value: "3" }, { key: "echo_time", name: "TE", value: "" }, "odd"] }],
      technique: "not a list",
    });
    expect(r.base).toHaveLength(1);
    expect(r.base[0].facts).toEqual([{ key: "repetition_time", name: "TR", value: "2300" }]);
    expect("technique" in r).toBe(false);
  });

  it("marks by the header's own keys, an evidence line's name for a field as the header's, and finds each piece's fields on the header block's lines", () => {
    const r = readingOf(why).reasons!;
    expect([...factFields([r.technique[0], r.base[0]])].sort()).toEqual(["acquisition_contrast", "flip_angle", "inversion_time", "mr_acquisition_type", "repetition_time", "scanning_sequence", "sequence_variant"]);
    const named = factFields([{ ...r.base[0], facts: [{ key: "text_sequence_name", name: "SequenceName", value: "tfl3d1" }, { key: "acquisition_type_filled", name: "MRAcquisitionType", value: "3D" }, { key: "field_strength_normalized", name: "field", value: "3" }] }]);
    expect([...named].sort()).toEqual(["acquisition_type_filled", "field_strength_normalized", "magnetic_field_strength", "mr_acquisition_type", "sequence_name", "text_sequence_name"]);
    const lines = headerLines(readingOf(why).texts, readingOf(why).physics);
    const keysOf = (label: string) => lines.find((l) => l.label === label)!.parts!.map((p) => p.keys);
    expect(keysOf("sequence")).toEqual([["sequence_name"], ["sequence_variant"]]);
    expect(keysOf("scanning")).toEqual([["scanning_sequence"], ["mr_acquisition_type"], ["scan_options"]]);
    expect(keysOf("timing")).toEqual([["repetition_time"], ["echo_time"], ["inversion_time"], ["flip_angle"], ["echo_train_length"], ["pixel_bandwidth"]]);
    expect(keysOf("geometry")).toEqual([["n_slices"], ["orientation"], ["slice_thickness"], ["spacing_between_slices"], ["pixel_spacing"], ["acquisition_matrix"], ["magnetic_field_strength"], ["manufacturer", "manufacturer_model_name"]]);
    // a line's words are its pieces' joined, as they were
    for (const l of lines) expect(l.parts!.map((p) => p.text).join(l.sep)).toBe(l.value);
  });

  it("says whether a value is the one a reason was made for: a set in any order, an empty set as none", () => {
    expect(sameValue(["FatSat", "IR"], ["IR", "FatSat"])).toBe(true);
    expect(sameValue([], null)).toBe(true);
    expect(sameValue("MPRAGE", "MEMPRAGE")).toBe(false);
    expect(sameValue("MPRAGE", "")).toBe(false);
    expect(sameValue("MPRAGE", "cant_tell")).toBe(false);
    void PROPOSAL;
  });
});

describe("a rule's sentence folded at its first semicolon (record 58 P1 as amended 2026-12-12)", () => {
  it("shows the part before the first semicolon, and the sentence as sent whole", () => {
    // no semicolon: whole, nothing more
    expect(foldRule("a gradient echo with an inversion is T1-weighted")).toEqual({ short: "a gradient echo with an inversion is T1-weighted", whole: null });
    // one: the part before it
    const one = "an inversion-prepared turbo spin echo, or a name such as TIRM; never a plain spin echo";
    expect(foldRule(one)).toEqual({ short: "an inversion-prepared turbo spin echo, or a name such as TIRM", whole: one });
    // two: only the first counts
    const two = "a fat-saturated read; never a water-only read; at a short echo time it lies between PD and T2";
    expect(foldRule(two)).toEqual({ short: "a fat-saturated read", whole: two });
    // spaces around it are trimmed from the short text, never from the whole
    const spaced = "  a fat-saturated read   ; never a water-only read ";
    expect(foldRule(spaced)).toEqual({ short: "a fat-saturated read", whole: spaced });
    // a semicolon with no space after it is not the cut
    expect(foldRule("read a;b as one")).toEqual({ short: "read a;b as one", whole: null });
    // nothing before it: nothing to fold to
    expect(foldRule("; never anything")).toEqual({ short: "; never anything", whole: null });
  });

  it("makes the Rule line of it: the short text, the whole equal to the sentence sent; no semicolon, no whole", () => {
    const why = readingOf(WHY_VERIFY as unknown as Json);
    const base = { ...why.reasons!.technique[0] };
    const sent = "a name such as FLAIR; never a plain T2; at a short echo time it lies between PD and T2";
    const folded = reasonLines({ ...base, rule: sent }).find((l) => l.label === "Rule")!;
    expect(folded).toEqual({ label: "Rule", text: "a name such as FLAIR", whole: sent });
    expect(reasonLines({ ...base, rule: "a name such as FLAIR" }).find((l) => l.label === "Rule")).toEqual({ label: "Rule", text: "a name such as FLAIR" });
    // the compact line is the Rule, short
    expect(compactLine(reasonLines({ ...base, rule: sent }))?.text).toBe("a name such as FLAIR");
  });
});

describe("the words a reason matched, marked where the header's text holds them (record 58 P1 as amended 2026-12-12)", () => {
  const some = (faint: string[], bright: string[] = []) => ({ faint, bright });
  const marked = (text: string, faint: string[], bright: string[] = []) =>
    markedPieces(text, some(faint, bright))
      .filter((x) => x.mark > 0)
      .map((x) => [x.text, x.mark]);

  it("reads a word and the text as the rules' text match does: lower case, a separator a space, one character for one", () => {
    expect(foldWords("T1_MPRAGE-sag.p2/iso\\x (y)")).toBe("t1 mprage sag p2 iso x  y ");
    expect(foldWords("T1_MPRAGE-sag.p2/iso\\x (y)")).toHaveLength("T1_MPRAGE-sag.p2/iso\\x (y)".length);
    // any case
    expect(wordSpans("T1_MPRAGE_SAG", "mprage")).toEqual([[3, 9]]);
    expect(wordSpans("t1_mprage_sag", "MPRAGE")).toEqual([[3, 9]]);
    // a separator in the text or the word stands for a space, and the marks fall on the text's own characters
    for (const text of ["T1_MPRAGE", "t1-mprage", "t1.mprage", "t1/mprage", "t1 mprage", "t1\\mprage"]) expect(wordSpans(text, "t1 mprage"), text).toEqual([[0, 9]]);
    expect(wordSpans("t1 mprage", "t1_mprage")).toEqual([[0, 9]]);
    expect(marked("ax T1_MPRAGE sag", ["t1 mprage"])).toEqual([["T1_MPRAGE", 1]]);
  });

  it("marks every place a word stands as a whole word, at the text's start and end too", () => {
    expect(wordSpans("mprage_t1_MPRAGE", "mprage")).toEqual([
      [0, 6],
      [10, 16],
    ]);
    expect(marked("mprage_t1_MPRAGE", ["mprage"])).toEqual([
      ["mprage", 1],
      ["MPRAGE", 1],
    ]);
    // two places that would overlap inside a longer token are no places; whole tokens next to each other are
    expect(wordSpans("aaaa", "aa")).toEqual([]);
    expect(wordSpans("aa aa aa", "aa")).toEqual([
      [0, 2],
      [3, 5],
      [6, 8],
    ]);
    expect(markedPieces("baaaab", some(["aa"]))).toEqual([{ text: "baaaab", mark: 0 }]);
    expect(markedPieces("b aa b", some(["aa"]))).toEqual([
      { text: "b ", mark: 0 },
      { text: "aa", mark: 1 },
      { text: " b", mark: 0 },
    ]);
  });

  it("marks a word as a whole token as written: SE in T1 SE TRA, not in base or TSE; T2-weighted across its separator", () => {
    expect(wordSpans("T1 SE TRA", "SE")).toEqual([[3, 5]]);
    expect(wordSpans("T1_SE_TRA", "SE")).toEqual([[3, 5]]);
    expect(wordSpans("SE", "SE")).toEqual([[0, 2]]);
    expect(wordSpans("SE T1 SE", "SE")).toEqual([
      [0, 2],
      [6, 8],
    ]);
    expect(wordSpans("base TSE sequence", "SE")).toEqual([]);
    expect(wordSpans("T1 TSE", "SE")).toEqual([]);
    expect(wordSpans("T1 SEQ", "SE")).toEqual([]);
    expect(wordSpans("ax T2-weighted tse", "T2-weighted")).toEqual([[3, 14]]);
    expect(wordSpans("ax T2_weighted tse", "T2-weighted")).toEqual([[3, 14]]);
    expect(wordSpans("ax T2-weightedx", "T2-weighted")).toEqual([]);
    expect(marked("ax T1 SE TRA base TSE", ["SE"])).toEqual([["SE", 1]]);
    // from skips the places before it
    expect(wordSpans("SE T1 SE", "SE", 3)).toEqual([[6, 8]]);
  });

  it("marks nothing where the text does not hold the word so: no near match", () => {
    expect(wordSpans("t1_mprage_sag", "memprage")).toEqual([]);
    expect(wordSpans("t1_mp_rage", "mprage")).toEqual([]);
    // two separators are not the one space a word has
    expect(wordSpans("t1__mprage", "t1 mprage")).toEqual([]);
    expect(wordSpans("t1_mprage", "")).toEqual([]);
    expect(wordSpans("t1_mprage", " _ ")).toEqual([]);
    expect(markedPieces("t1_mprage", some(["flair"]))).toEqual([{ text: "t1_mprage", mark: 0 }]);
    expect(markedPieces("", some(["flair"]))).toEqual([]);
  });

  it("marks bright the words of the axis in focus, faint the rest; where they meet the brighter wins", () => {
    expect(marked("t2_flair_mprage", ["flair", "mprage"], ["mprage"])).toEqual([
      ["flair", 1],
      ["mprage", 2],
    ]);
    expect(marked("t1_mprage", ["t1 mprage"], ["mprage"])).toEqual([
      ["t1_", 1],
      ["mprage", 2],
    ]);
    // a field read as a fact is marked whole, and a word of the axis in focus brighter inside it
    expect(markedPieces("t1_mprage", some([], ["mprage"]), 1)).toEqual([
      { text: "t1_", mark: 1 },
      { text: "mprage", mark: 2 },
    ]);
  });

  it("marks a word in every text row that holds it, in the field's own words, never in a short name or a number", () => {
    const r = readingOf(WHY_VERIFY as unknown as Json);
    const lines = headerLines(r.texts, r.physics);
    const marks: HeaderMarks = { faint: new Set(), bright: new Set(), words: { faint: reasonWords(Object.values(r.reasons!).flat()), bright: [] } };
    expect(marks.words.faint).toEqual(["mprage", "HEAD"]);
    const shown = (label: string) =>
      lines
        .filter((l) => l.label === label)
        .flatMap((l) => l.parts!.flatMap((p) => partPieces(p, l.texts === true, marks)))
        .filter((x) => x.mark > 0)
        .map((x) => x.text);
    // the word in two rows: the series and the protocol
    expect(shown("series")).toEqual(["mprage"]);
    expect(shown("protocol")).toEqual(["mprage"]);
    expect(shown("body part")).toEqual(["HEAD"]);
    // the other fields' text: the word in a comment, never the field's short name
    expect(shown("more")).toEqual(["head"]);
    const comments = { faint: new Set<string>(), bright: new Set<string>(), words: { faint: ["comments", "options"], bright: [] } };
    expect(lines.flatMap((l) => l.parts!.flatMap((p) => partPieces(p, l.texts === true, comments))).filter((x) => x.mark > 0)).toEqual([]);
    // the numbers' lines are not text
    expect(lines.filter((l) => l.texts === true).map((l) => l.label)).toEqual(["series", "protocol", "study", "body part", "sequence", "scanning", "image type", "more"]);
    // a value the pack's default gave matched no word; each word once
    expect(reasonWords([...r.reasons!.technique, ...r.reasons!.technique, { ...r.reasons!.body_part[0], byDefault: true }])).toEqual(["mprage"]);
  });
});
