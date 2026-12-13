// @vitest-environment jsdom
// SPDX-License-Identifier: AGPL-3.0-only
// The verify screen (record 58 P1, spec 12.2), drawn in jsdom against a fake
// engine: one stack, the header text as the reader shows it, every asked
// axis filled in with its proposal before any key, Enter accepts the whole
// item through a visible Accept key and the next item is claimed, a changed
// axis turns the key to Answer and Backspace brings the proposal back, one
// line says planted values exist and never where; where two sources differ
// the axis is open and A and B are offered unlabelled, z and x take a side;
// a measuring campaign's item shows nothing first (record 55 D6), as today.
// Since 2026-12-12 each asked axis shows the reason for the value filled in
// (Read, Rule, Said, Means), each side of an A/B axis its own, the header
// marks the facts they read, and no rule's name is ever drawn.

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CAMPAIGN_ID, doorsOf, fakeEngine, PROPOSAL, REASON_MEMPRAGE, REASON_MPRAGE, REASONS_VERIFY, RULE_MPRAGE, RULE_MPRAGE_SHORT, WHY_VERIFY, WHY_VERIFY_PLANTED, type Asked } from "../../test/layout/reader.fixture";
import type { Capabilities } from "../capabilities";
import { DEFAULT_WORDS, OPEN_AB_WORDS, PLANTED_WORDS } from "./reader";
import { forgetReadings } from "./readerDoors";
import { Workspace } from "./Workspace";

vi.mock("../viewer/Viewer", () => ({ Viewer: () => null }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const caps = {
  engine: { engine: { name: "nils", version: "1.0.0-beta.2" }, contracts: { openapi: "7" }, doors: doorsOf(), policy: [], auth: "token", principal: "rater@site", roles: [], registry: { epoch: 4 }, packs: [{ name: "mri", version: "1.3.0" }] },
  kvasir: null,
  assistant: null,
  apps: [],
  person: { subject: "rater@site", display_name: "rater", grants: ["campaigns:see", "campaigns:work"], detail: "quasi", groups: [] },
  desk: { version: "1.0.0", mode: "local", contracts: {}, engine_reachable: true, contract_mismatch: null, login: null, signed_in: true },
} as unknown as Capabilities;

let host: HTMLDivElement;
let root: Root;
let log: Asked[];

beforeEach(() => {
  forgetReadings();
  log = [];
  host = document.createElement("div");
  document.body.appendChild(host);
});
afterEach(async () => {
  await act(async () => root?.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

async function until<T>(what: () => T | null | undefined | false, ms = 3000): Promise<T> {
  const end = Date.now() + ms;
  for (;;) {
    const v = what();
    if (v) return v;
    if (Date.now() > end) throw new Error("waited in vain");
    await act(async () => {
      await new Promise((r) => setTimeout(r, 20));
    });
  }
}

async function open(opts: { verify?: boolean | "ab"; purpose?: string; why?: object } = {}) {
  vi.stubGlobal("fetch", fakeEngine({ ...opts, log }));
  root = createRoot(host);
  await act(async () => root.render(<Workspace caps={caps} id={String(CAMPAIGN_ID)} role="rater" />));
  await until(() => host.querySelector("[data-reader-panel]"));
}

async function press(key: string, target: EventTarget = document.body) {
  await act(async () => {
    target.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
  });
}

const text = (sel: string) => host.querySelector(sel)?.textContent ?? null;
const pending = () => text(".pending");
const accept = () => host.querySelector<HTMLButtonElement>(".act-answer");
const chosenOn = (axis: string) => host.querySelector(`.axis-row[aria-label="${axis}"] .opt.on`)?.textContent ?? null;

describe("the verify screen", () => {
  it("fills in every asked axis with the proposal before any key, keeps the file's text, and says planted values exist", async () => {
    await open({ verify: true });
    await until(() => text(".suggest-words")?.includes("Filled in"));
    expect(text(".suggest-words")).toBe("filled in Filled in: Enter accepts, or change an axis.");
    for (const [axis, v] of Object.entries(PROPOSAL)) expect(chosenOn(axis), axis).toContain(Array.isArray(v) ? "none" : v);
    expect(pending()).toBe("Sends: provenance RawRecon · technique MPRAGE · modifier none · construct none · base T1w · body_part brain · post_contrast not_given");
    // the header text as the reader shows it today, never hidden by verify
    expect(host.querySelector(".header-block, .header-lines, .rate-side")?.textContent).toContain("t1_mprage_sag");
    // the one line on planted values: that they exist, not where or how many
    expect(text(".verify-note")).toBe(PLANTED_WORDS);
    expect(host.querySelectorAll(".verify-note")).toHaveLength(1);
    expect(host.textContent).not.toContain("25 planted");
    // one key accepts the whole item, and the button says the key
    expect(accept()?.textContent).toBe("Accept Enter");
  });

  it("Enter accepts the whole item as filled in and the next item is claimed; a change says Answer, Backspace brings the proposal back", async () => {
    await open({ verify: true });
    await until(() => accept()?.textContent === "Accept Enter");
    // a changed axis is an answer, not an acceptance
    const neck = [...host.querySelectorAll<HTMLButtonElement>('.axis-row[aria-label="body_part"] .opt')].find((b) => b.textContent?.includes("neck"))!;
    await act(async () => neck.click());
    expect(pending()).toContain("body_part neck");
    expect(accept()?.textContent).toBe("Answer Enter");
    await press("Backspace");
    expect(pending()).toContain("body_part brain");
    expect(accept()?.textContent).toBe("Accept Enter");
    const claims = log.filter((a) => a.path.endsWith("/claim")).length;
    await press("Enter");
    const sent = await until(() => log.find((a) => a.method === "POST" && a.path.endsWith("/answer")));
    expect((sent.body as { value: unknown }).value).toEqual({ provenance: "RawRecon", technique: "MPRAGE", modifier: null, construct: null, base: "T1w", body_part: "brain", post_contrast: "not_given" });
    // no modal, no paragraph: the next item is claimed at once
    await until(() => log.filter((a) => a.path.endsWith("/claim")).length > claims);
    expect(host.querySelector("dialog")).toBeNull();
  });

  it("where two sources differ, the axis is open and A and B are offered unlabelled; z and x take a side", async () => {
    await open({ verify: "ab" });
    await until(() => host.querySelector(".ab-bar"));
    expect(text(".ab-bar .suggest-words")).toBe("A or B A and B differ on technique: pick one, or choose below.");
    const sides = [...host.querySelectorAll(".ab-side")];
    expect(sides.map((s) => s.textContent)).toEqual(["zAtechnique MPRAGE", "xBtechnique MEMPRAGE"]);
    // nothing says whose side is which
    expect(text(".ab-bar")).not.toMatch(/rules|System 1|imported|v0|suggested by/iu);
    expect(pending()).toContain("technique –");
    expect(pending()).toContain("base T1w");
    expect(accept()?.textContent).toBe("Answer Enter");
    await press("x");
    expect(pending()).toContain("technique MEMPRAGE");
    expect(host.querySelector('.ab-side[aria-pressed="true"]')?.textContent).toContain("B");
    await press("z");
    expect(pending()).toContain("technique MPRAGE");
    expect(host.querySelector('.ab-side[aria-pressed="true"]')?.textContent).toContain("A");
    // the rest of the answer stands as filled in
    expect(pending()).toContain("body_part brain");
  });

  it("a measuring campaign's item shows nothing first, as record 55 D6 says, and no Accept key", async () => {
    await open({ purpose: "measure" });
    await until(() => pending());
    expect(pending()).toBe("Sends: provenance – · technique – · modifier – · construct – · base – · body_part – · post_contrast –");
    expect(host.querySelector(".suggest")).toBeNull();
    expect(host.querySelector(".verify-note")).toBeNull();
    expect(accept()?.textContent).toBe("Answer Enter");
  });
});

describe("the reason on a verify item (record 58 P1 as amended 2026-12-12)", () => {
  afterEach(() => localStorage.clear());

  const row = (axis: string) => host.querySelector<HTMLElement>(`.axis-row[aria-label="${axis}"]`)!;
  const under = (axis: string) => row(axis).querySelector<HTMLElement>(".axis-under");
  const labels = (el: Element | null) => [...(el?.querySelectorAll(":scope > .axis-reason > .reason-lines > dt") ?? [])].map((d) => d.textContent);
  const line = (el: Element | null, label: string) => [...(el?.querySelectorAll(":scope > .axis-reason > .reason-lines > dt") ?? [])].find((d) => d.textContent === label)?.nextElementSibling ?? null;
  /** What a line shows, without what its tip holds until a hover or a focus. */
  const shown = (el: Element | null) => {
    if (!el) return null;
    const copy = el.cloneNode(true) as Element;
    copy.querySelectorAll('[role="tooltip"]').forEach((t) => t.remove());
    return copy.textContent;
  };
  const tipOf = (trigger: Element) => document.getElementById(trigger.getAttribute("aria-describedby") ?? "")!;
  const marks = (sel: string) => [...host.querySelectorAll(`${sel} mark.reason-mark`)].map((m) => m.textContent);
  const bright = (sel: string) => [...host.querySelectorAll(`${sel} mark.reason-mark.lit`)].map((m) => m.textContent);
  const READ_MPRAGE = 'MRAcquisitionType 3D · ScanningSequence GR\\IR · SequenceVariant SK\\SP\\MP · TI 900 · words "mprage"';
  // what the header block marks: technique's word in the series and the protocol, body_part's in the body part and a comment, technique's and base's facts
  const FAINT = ["mprage", "mprage", "HEAD", "SK\\SP\\MP", "GR\\IR", "3D", "TR 2300", "TI 900", "flip 9", "head"];
  const TECHNIQUE = ["mprage", "mprage", "SK\\SP\\MP", "GR\\IR", "3D", "TI 900"];

  async function mouse(type: "mouseover" | "mouseout", el: Element) {
    await act(async () => {
      el.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, relatedTarget: null }));
    });
  }

  it("draws the reason under each asked axis, below its values: Read, Rule, Said and Means, each only where it has something", async () => {
    await open({ verify: true });
    await until(() => under("technique")?.querySelector(".axis-reason"));
    // below the values, in the row
    expect([...row("technique").children].map((c) => c.className)).toEqual(expect.arrayContaining(["axis-values", "axis-under"]));
    expect(row("technique").lastElementChild?.className).toBe("axis-under");
    expect(labels(under("technique"))).toEqual(["Read", "Rule", "Means"]);
    expect(line(under("technique"), "Read")?.textContent).toBe(READ_MPRAGE);
    expect(line(under("technique"), "Read")?.querySelector(".reason-read")).not.toBeNull();
    expect(shown(line(under("technique"), "Rule"))).toBe(RULE_MPRAGE_SHORT);
    expect(shown(line(under("base"), "Rule"))).toBe(REASONS_VERIFY.base[0].rule);
    expect(shown(line(under("technique"), "Means"))).toBe(REASON_MPRAGE.means);
    expect(labels(under("base"))).toEqual(["Read", "Rule", "Means"]);
    expect(line(under("base"), "Read")?.textContent).toBe("ScanningSequence GR\\IR · TI 900 · TR 2300 · FlipAngle 9 · acquisition_contrast T1");
    expect(labels(under("body_part"))).toEqual(["Read", "Said", "Means"]);
    expect(line(under("body_part"), "Read")?.textContent).toBe('words "HEAD"');
    expect(line(under("body_part"), "Said")?.textContent).toBe(REASONS_VERIFY.body_part[0].said);
    // the pack's default: the default line, no facts
    for (const axis of ["provenance", "modifier", "construct"]) {
      expect(labels(under(axis)), axis).toEqual(["Read", "Means"]);
      expect(line(under(axis), "Read")?.textContent).toBe(DEFAULT_WORDS);
      expect(line(under(axis), "Read")?.querySelector(".reason-read")).toBeNull();
    }
    // nothing but its meaning: Means alone
    expect(labels(under("post_contrast"))).toEqual(["Means"]);
    expect(line(under("post_contrast"), "Means")?.textContent).toBe("No contrast agent was given before the scan.");
    // the rest of the screen as before
    expect(text(".verify-note")).toBe(PLANTED_WORDS);
    expect(accept()?.textContent).toBe("Accept Enter");
  });

  it("shows one line per axis in the compact view, the rest a hover or a keyboard focus on it away; the default line in both views", async () => {
    await open({ verify: true });
    await until(() => under("technique")?.querySelector(".axis-reason"));
    await press("H");
    await until(() => under("technique")?.querySelector(".axis-reason.compact"));
    // the Rule line's short text, else the default line, else Said, else Means
    expect(labels(under("technique"))).toEqual(["Rule"]);
    expect(shown(line(under("technique"), "Rule"))).toBe(RULE_MPRAGE_SHORT);
    // a Rule without a semicolon shows whole, and its tip holds the other lines only
    expect(shown(line(under("base"), "Rule"))).toBe(REASONS_VERIFY.base[0].rule);
    const baseTrigger = under("base")!.querySelector<HTMLElement>(".reason-tip-trigger")!;
    expect(baseTrigger.classList.contains("reason-folded")).toBe(false);
    expect([...tipOf(baseTrigger).querySelectorAll("dt")].map((d) => d.textContent)).toEqual(["Read", "Means"]);
    expect(labels(under("provenance"))).toEqual(["Read"]);
    expect(shown(line(under("provenance"), "Read"))).toBe(DEFAULT_WORDS);
    expect(labels(under("body_part"))).toEqual(["Said"]);
    expect(labels(under("post_contrast"))).toEqual(["Means"]);
    // nothing more behind a lone Means: no tip
    expect(under("post_contrast")?.querySelector(".reason-tip-trigger")).toBeNull();
    // the rest of technique's lines a keyboard focus on its line away, the whole meaning among them
    const trigger = under("technique")!.querySelector<HTMLElement>(".reason-tip-trigger")!;
    expect(trigger.tabIndex).toBe(0);
    const tip = tipOf(trigger);
    expect(tip.getAttribute("role")).toBe("tooltip");
    expect(tip.hidden).toBe(true);
    await act(async () => trigger.focus());
    expect(tip.hidden).toBe(false);
    expect([...tip.querySelectorAll("dt")].map((d) => d.textContent)).toEqual(["Read", "Rule", "Means"]);
    expect(tip.textContent).toContain(READ_MPRAGE);
    // the whole rule sentence, exclusions and all
    expect(tip.textContent).toContain(RULE_MPRAGE);
    expect(tip.textContent).toContain(REASON_MPRAGE.means_whole);
    await act(async () => trigger.blur());
    expect(tip.hidden).toBe(true);
    // and a hover
    await mouse("mouseover", trigger);
    expect(tip.hidden).toBe(false);
    await mouse("mouseout", trigger);
    expect(tip.hidden).toBe(true);
    // the default line's rest
    const byDefault = under("provenance")!.querySelector<HTMLElement>(".reason-tip-trigger")!;
    expect(byDefault.textContent).toBe(DEFAULT_WORDS);
    await act(async () => byDefault.focus());
    expect(tipOf(byDefault).textContent).toBe(`Means${REASONS_VERIFY.provenance[0].means}`);
    // H again: every line back
    await press("H", document.body);
    await until(() => labels(under("technique")).length === 3);
  });

  it("opens the whole meaning on keyboard focus, from the row's find box by Tab, says it to a screen reader, and Escape closes it", async () => {
    await open({ verify: true });
    await until(() => under("technique")?.querySelector(".axis-reason"));
    const means = line(under("technique"), "Means")!;
    const trigger = means.querySelector<HTMLElement>(".reason-tip-trigger")!;
    expect(trigger.textContent).toBe(REASON_MPRAGE.means);
    const tip = tipOf(trigger);
    expect(tip.getAttribute("role")).toBe("tooltip");
    expect(tip.textContent).toBe(REASON_MPRAGE.means_whole);
    expect(tip.hidden).toBe(true);
    // a Means with nothing more is plain words
    expect(line(under("base"), "Means")?.querySelector(".reason-tip-trigger")).toBeNull();
    // the folded Rule is the row's first stop: its short text, the whole sentence on focus
    const ruleTrigger = line(under("technique"), "Rule")!.querySelector<HTMLElement>(".reason-tip-trigger")!;
    expect(ruleTrigger.textContent).toBe(RULE_MPRAGE_SHORT);
    expect(ruleTrigger.classList.contains("reason-folded")).toBe(true);
    const ruleTip = tipOf(ruleTrigger);
    expect(ruleTip.textContent).toBe(RULE_MPRAGE);
    expect(ruleTip.hidden).toBe(true);
    // a Rule without a semicolon is plain words
    expect(line(under("base"), "Rule")?.querySelector(".reason-tip-trigger")).toBeNull();
    // Tab from the row's find box stops on the reason before the next row
    const find = row("technique").querySelector<HTMLInputElement>("input.axis-find")!;
    await act(async () => find.focus());
    await press("Tab", find);
    expect(document.activeElement).toBe(ruleTrigger);
    expect(ruleTip.hidden).toBe(false);
    await press("Escape", ruleTrigger);
    expect(ruleTip.hidden).toBe(true);
    expect(document.activeElement).toBe(ruleTrigger);
    // the whole meaning opens on its own focus as before
    await act(async () => trigger.focus());
    expect(tip.hidden).toBe(false);
    await press("Escape", trigger);
    expect(tip.hidden).toBe(true);
    // a row whose reason has nothing more: Tab goes on to the next row, as before
    const baseFind = row("base").querySelector<HTMLInputElement>("input.axis-find")!;
    await act(async () => baseFind.focus());
    await press("Tab", baseFind);
    expect(document.activeElement).toBe(row("body_part").querySelector("input.axis-find"));
  });

  it("shows each side of an A/B axis its own reason under its value, with the same labels and nothing to say whose; the row says it is open", async () => {
    await open({ verify: "ab" });
    await until(() => host.querySelector(".ab-choice .axis-reason"));
    const sides = [...host.querySelectorAll(".ab-choice")];
    expect(sides).toHaveLength(2);
    expect(sides.map((x) => x.querySelector(".ab-side")?.textContent)).toEqual(["zAtechnique MPRAGE", "xBtechnique MEMPRAGE"]);
    expect(sides.map((x) => labels(x))).toEqual([
      ["Read", "Rule", "Means"],
      ["Said", "Means"],
    ]);
    expect(line(sides[0], "Read")?.textContent).toBe(READ_MPRAGE);
    expect(shown(line(sides[0], "Rule"))).toBe(RULE_MPRAGE_SHORT);
    expect(line(sides[1], "Said")?.textContent).toBe(REASON_MEMPRAGE.said);
    expect(shown(line(sides[1], "Means"))).toBe(REASON_MEMPRAGE.means);
    // each side's lines under its own value
    for (const x of sides) expect(x.firstElementChild?.classList.contains("ab-side")).toBe(true);
    // nothing says whose side is which
    expect(text(".ab-bar")).not.toMatch(/rules|System 1|imported|v0|suggested by|source/iu);
    // the open row says where its reasons are; the other rows keep their own
    expect(under("technique")?.textContent).toBe(OPEN_AB_WORDS);
    expect(under("technique")?.querySelector(".axis-reason")).toBeNull();
    expect(labels(under("base"))).toEqual(["Read", "Rule", "Means"]);
    await press("x");
    expect(pending()).toContain("technique MEMPRAGE");
    expect(host.querySelector(".ab-choice.on .ab-side")?.textContent).toContain("B");
    // chosen, the row is no longer open; the sides keep their reasons
    expect(under("technique")).toBeNull();
    expect(host.querySelectorAll(".ab-choice .axis-reason")).toHaveLength(2);
    // the rest as before: z takes A, Enter answers
    await press("z");
    expect(pending()).toContain("technique MPRAGE");
    expect(accept()?.textContent).toBe("Answer Enter");
  });

  it("marks in the header every fact a shown reason read, faint, and the axis in focus's bright, following the pointer and the keyboard", async () => {
    await open({ verify: true });
    await until(() => host.querySelector(".header-block mark.reason-mark"));
    // technique's and base's facts, each where the header block says it, and the words technique and body_part matched; a fact the block has no line for is not marked
    expect(marks(".header-block")).toEqual(FAINT);
    expect(host.querySelector(".header-block")?.textContent).not.toContain("acquisition_contrast");
    expect(bright(".header-block")).toEqual([]);
    // the pointer on technique's row
    await mouse("mouseover", row("technique").querySelector(".axis-name")!);
    expect(bright(".header-block")).toEqual(TECHNIQUE);
    // on base's
    await mouse("mouseover", line(under("base"), "Rule")!);
    expect(bright(".header-block")).toEqual(["GR\\IR", "TR 2300", "TI 900", "flip 9"]);
    // on a row whose reason read no fact
    await mouse("mouseover", row("provenance"));
    expect(bright(".header-block")).toEqual([]);
    await mouse("mouseout", row("provenance"));
    // the row being answered: the keyboard's focus in technique's find box
    const find = row("technique").querySelector<HTMLInputElement>("input.axis-find")!;
    await act(async () => find.focus());
    expect(bright(".header-block")).toEqual(TECHNIQUE);
    // the pointer moved last wins; leaving, the focus's again
    await mouse("mouseover", row("base"));
    expect(bright(".header-block")).toEqual(["GR\\IR", "TR 2300", "TI 900", "flip 9"]);
    await mouse("mouseout", row("base"));
    expect(bright(".header-block")).toEqual(TECHNIQUE);
    await act(async () => find.blur());
    expect(bright(".header-block")).toEqual([]);
    expect(marks(".header-block")).toEqual(FAINT);
    // the whole header marks by its fields' columns, and the words in its text fields
    await press("h");
    await until(() => host.querySelector(".header-drawer td.ht-value"));
    expect(marks(".header-drawer")).toEqual(["mprage", "mprage", "2300", "900", "9"]);
    expect(bright(".header-drawer")).toEqual([]);
  });

  it("an A/B side's facts are bright while its side has the pointer or the focus", async () => {
    await open({ verify: "ab" });
    await until(() => host.querySelector(".header-block mark.reason-mark"));
    const [a, b] = [...host.querySelectorAll(".ab-choice")];
    await mouse("mouseover", a.querySelector(".axis-reason")!);
    expect(bright(".header-block")).toEqual(TECHNIQUE);
    // B read no fact of the header
    await mouse("mouseover", b.querySelector(".ab-side")!);
    expect(bright(".header-block")).toEqual([]);
  });

  it("keeps a reason's lines once another value is chosen, dimmed under a note that they are the proposed value's; Backspace brings them back", async () => {
    await open({ verify: true });
    await until(() => under("body_part")?.querySelector(".axis-reason"));
    expect(under("body_part")?.querySelector(".axis-reason.stale")).toBeNull();
    const neck = [...row("body_part").querySelectorAll<HTMLButtonElement>(".opt")].find((b) => b.textContent?.includes("neck"))!;
    await act(async () => neck.click());
    expect(pending()).toContain("body_part neck");
    const stale = under("body_part")?.querySelector(".axis-reason.stale");
    expect(stale).not.toBeNull();
    expect(stale?.querySelector(".reason-for")?.textContent).toBe("for the proposed value brain");
    expect(labels(under("body_part"))).toEqual(["Read", "Said", "Means"]);
    // the other rows as they were
    expect(under("technique")?.querySelector(".axis-reason.stale")).toBeNull();
    // can't tell is another value too (k: body_part's row is the sixth)
    await press("k");
    expect(pending()).toContain("body_part can't tell");
    expect(under("body_part")?.querySelector(".reason-for")?.textContent).toBe("for the proposed value brain");
    await press("Backspace");
    expect(pending()).toContain("body_part brain");
    expect(under("body_part")?.querySelector(".axis-reason.stale")).toBeNull();
    // a set in another order is the same answer; none on a set axis is its empty proposal
    expect(under("modifier")?.querySelector(".axis-reason.stale")).toBeNull();
  });

  it("marks every place a matched word stands in the header's text, faint, and bright with its row; a word the text does not hold marks nothing", async () => {
    await open({ verify: true });
    await until(() => host.querySelector(".header-block mark.reason-mark"));
    const line = (label: string) => [...host.querySelectorAll(".header-block .hb-line")].find((l) => l.querySelector(".hb-k")?.textContent === label)!;
    const marksIn = (el: Element) => [...el.querySelectorAll("mark.reason-mark")].map((m) => [m.textContent, m.classList.contains("lit")]);
    // the word, in its own characters, in the series and the protocol, the rest of the name as it was
    expect(marksIn(line("series"))).toEqual([["mprage", false]]);
    expect(line("series").querySelector(".hb-v")?.textContent).toBe(WHY_VERIFY.texts.series_description);
    expect(marksIn(line("protocol"))).toEqual([["mprage", false]]);
    // body_part's word in the body part and in a comment, never in the comment's short name
    expect(marksIn(line("body part"))).toEqual([["HEAD", false]]);
    const more = [...host.querySelectorAll(".header-block .hb-line.hb-more")].map(marksIn).flat();
    expect(more).toEqual([["head", false]]);
    // bright with its row: the pointer on body_part, then the keyboard in technique
    await mouse("mouseover", row("body_part"));
    expect(marksIn(line("body part"))).toEqual([["HEAD", true]]);
    expect(marksIn(line("series"))).toEqual([["mprage", false]]);
    await mouse("mouseout", row("body_part"));
    await act(async () => row("technique").querySelector<HTMLInputElement>("input.axis-find")!.focus());
    expect(marksIn(line("series"))).toEqual([["mprage", true]]);
    expect(marksIn(line("protocol"))).toEqual([["mprage", true]]);
    expect(marksIn(line("body part"))).toEqual([["HEAD", false]]);
    await act(async () => root.unmount());
    host.remove();
    forgetReadings();
    host = document.createElement("div");
    document.body.appendChild(host);
    // a word the file's text does not hold: no mark is guessed for it
    await open({ why: { ...WHY_VERIFY, reasons: { ...REASONS_VERIFY, technique: [{ ...REASON_MPRAGE, words: ["bravo"] }], body_part: [{ ...REASONS_VERIFY.body_part[0], words: [] }] } }, verify: true });
    await until(() => host.querySelector(".header-block mark.reason-mark"));
    expect(marks(".header-block")).toEqual(["SK\\SP\\MP", "GR\\IR", "3D", "TR 2300", "TI 900", "flip 9"]);
    expect(line("series").querySelector("mark")).toBeNull();
  });

  it("never draws a rule's name: the evidence the door sends names its rules, the screen says none of them", async () => {
    await open({ verify: true });
    await until(() => under("technique")?.querySelector(".axis-reason"));
    // the door's evidence names a rule on every axis, `technique:first` and so on
    expect(JSON.stringify(WHY_VERIFY)).toContain("technique:first");
    const said = [host.textContent ?? "", ...[...host.querySelectorAll("*")].flatMap((el) => [...el.attributes].map((a) => a.value))].join("\n");
    expect(said).not.toMatch(/:first|rule_set/u);
    // nor the rules' evidence lines, which would name one
    expect(host.querySelector(".evidence, .evidence-lines")).toBeNull();
    // a compact view says none either
    await press("H");
    await until(() => under("technique")?.querySelector(".axis-reason.compact"));
    const compact = [host.textContent ?? "", ...[...host.querySelectorAll("*")].flatMap((el) => [...el.attributes].map((a) => a.value))].join("\n");
    expect(compact).not.toMatch(/:first|rule_set/u);
  });

  it("draws a planted value's reason as a true one's, from its contents alone", async () => {
    const shape = (el: Element | null): string => (el ? `<${el.tagName}${el.getAttribute("class") ? ` .${el.getAttribute("class")}` : ""}${el.getAttribute("role") ? ` role=${el.getAttribute("role")}` : ""}${el.getAttribute("tabindex") ? ` tab=${el.getAttribute("tabindex")}` : ""}>${[...el.children].map(shape).join("")}` : "");
    await open({ verify: true });
    await until(() => under("technique")?.querySelector(".axis-reason"));
    const truth = shape(under("technique"));
    await act(async () => root.unmount());
    host.remove();
    forgetReadings();
    host = document.createElement("div");
    document.body.appendChild(host);
    await open({ why: WHY_VERIFY_PLANTED, verify: true });
    await until(() => chosenOn("technique")?.includes("MEMPRAGE") && under("technique")?.querySelector(".axis-reason"));
    expect(shape(under("technique"))).toBe(truth);
    expect(labels(under("technique"))).toEqual(["Read", "Rule", "Means"]);
    expect(under("technique")?.querySelector(".axis-reason.stale")).toBeNull();
    expect(marks(".header-block")).toEqual(FAINT);
  });

  it("an engine before the reasons, or an item that sends none, draws as before: no lines, no marks", async () => {
    const { reasons: _r, ...older } = WHY_VERIFY;
    void _r;
    await open({ why: older, verify: true });
    await until(() => accept()?.textContent === "Accept Enter");
    expect(host.querySelector(".axis-under, .axis-reason, mark")).toBeNull();
    expect(text(".verify-note")).toBe(PLANTED_WORDS);
    await act(async () => root.unmount());
    host.remove();
    forgetReadings();
    host = document.createElement("div");
    document.body.appendChild(host);
    await open({ why: { ...WHY_VERIFY, reasons: null }, verify: true });
    await until(() => accept()?.textContent === "Accept Enter");
    expect(host.querySelector(".axis-under, .axis-reason, mark")).toBeNull();
  });
});
