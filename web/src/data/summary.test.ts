// SPDX-License-Identifier: AGPL-3.0-only
// Datasets and cohorts on one page (Wave 7a, 2026-10-09), its words and
// shapes: a card's six steps from the summary or from the sources door
// alone; each step of the detail's rail in three short lines, body part and
// post-contrast among them as operations of their own; a card's line;
// how a dataset and a cohort relate; how a cohort grew, spread so no two
// events sit on each other; a job of the dataset as a line of its log; and
// never an engine word or "people" on the surface.

import { describe, expect, it } from "vitest";
import type { JobRow } from "../ask/client";
import type { Cohort, Join } from "./cohorts";
import type { Dataset } from "./datasets";
import { nextStep } from "./steps";
import {
  addsWords,
  cardLine,
  clock,
  cohortLine,
  cohortRail,
  cohortRelation,
  ago,
  countingWords,
  countWords,
  isPending,
  datasetRelation,
  fedWords,
  feedsWords,
  filesOf,
  filesWords,
  foundOf,
  growth,
  idsWords,
  joinTitle,
  logLine,
  doingTitle,
  operationOf,
  originWords,
  partLabel,
  railOf,
  railSteps,
  readAgainWords,
  refusedOnly,
  roleOrder,
  roleWord,
  runningWords,
  setAsideOfWords,
  setAsideWords,
  slotOf,
  stateOf,
  stateWord,
  pseudonymisedWords,
  stepsOfSources,
  stepWords,
  took,
  whereWords,
  type DatasetSummary,
  type SummaryStep,
} from "./summary";

const NOW = new Date("2026-10-09T15:00:00Z");
const today = (hhmm: string) => {
  const t = new Date(NOW);
  const [h, m] = hhmm.split(":").map(Number);
  t.setHours(h, m, 0, 0);
  return t.toISOString();
};

function dataset(over: Partial<Dataset> & { dataset?: unknown } = {}): Dataset {
  return {
    id: 3,
    name: "study-big",
    path: "/srv/data/study-big",
    guarantees: {},
    probed: null,
    handling: { arrives: "deidentified", on_release: { uids: "preserve", deface: false } },
    handling_declared: false,
    roots: 1,
    arrives: "deidentified",
    patient_id: "subject-code",
    subjects: "generated",
    trees: { originals: null, anon: { path: "/srv/data/study-big/derivatives/dcm-anon", files: 45395, last_written: null } },
    digests: {
      count: 1,
      first: null,
      last: null,
      recent: [
        {
          id: 1,
          name: "study-big-2026-10-09",
          state: "done",
          started_at: null,
          finished_at: null,
          job_id: 4,
          files: { seen: 45395, new: 45179, changed: 0, unchanged: 0, refused: 216 },
          subjects_added: 70,
          stacks_added: 1003,
          classified: 1003,
          to_sort: 203,
        },
      ],
    },
    totals: { subjects: 70, studies: 112, sessions: 112, stacks: 1003, refused_files: 216, to_sort: 203, sure: 788, unsorted: 12 },
    ...over,
  } as Dataset;
}

const step = (name: SummaryStep["step"], over: Partial<SummaryStep> = {}): SummaryStep => ({ step: name, state: "done", job: null, started_at: null, finished_at: null, progress: null, ...over });

function summary(over: Partial<DatasetSummary> = {}): DatasetSummary {
  return {
    dataset: "study-big",
    dataset_id: 3,
    detail: "plain",
    state: "anonymised",
    added_at: today("13:56"),
    subjects: 70,
    sessions: 112,
    studies: 115,
    scans: 1003,
    sure: 788,
    need_a_look: 203,
    unsorted: 12,
    look_kinds: {},
    kinds: [
      { kind: "T1w", scans: 281 },
      { kind: "T2w", scans: 213 },
    ],
    body_regions: [{ region: "head", scans: 990 }],
    files: { found: 45395, bytes: 9.5e9, read: 45179, refused: 216, refused_batch: 7, held: 0 },
    pictures_place: "working",
    steps: [
      step("found", { finished_at: today("13:56"), files: 45395, bytes: 9.5e9, tree: "anon" }),
      step("read", { job: 4, started_at: today("13:57"), finished_at: today("13:57"), files: 45179, refused: 216, set_aside: 216, reads: 1 }),
      step("sorted", { job: 6, started_at: today("13:58"), finished_at: today("14:01"), scans: 1003, of: 1003, look: 203, unsorted: 0 }),
      step("body_part", { job: 11, run: 3, started_at: today("14:10"), finished_at: today("14:20"), served: true, answered: 960, look: 30, of: 1003, jobs: [11, 10] }),
      step("post_contrast", { state: "off", served: false, answered: 0, look: 0, of: 1003, jobs: [] }),
      step("main_scans", { job: 8, started_at: today("14:04"), finished_at: today("14:04"), picked: 97, borders: 76 }),
      step("pictures", { job: 6, started_at: today("13:58"), finished_at: today("14:05"), made: 991, of: 1003, in_sort: true }),
      step("views", { state: "running", job: 9, started_at: new Date(NOW.getTime() - 60_000).toISOString(), progress: { done: 57, total: 1001 }, made: 57, of: 1003 }),
    ],
    ...over,
  };
}

describe("a card's six steps", () => {
  it("come from the summary: done, running, waiting", () => {
    expect(railOf(dataset(), summary())).toEqual(["done", "done", "done", "done", "done", "run"]);
    const off = summary({ steps: summary().steps.map((s) => (s.step === "pictures" || s.step === "views" ? { ...s, state: "off" as const } : s)) });
    expect(railOf(dataset(), off)).toEqual(["done", "done", "done", "done", "wait", "wait"]);
  });

  it("say what the sources door already says before the summary is read", () => {
    expect(railOf(dataset(), null)).toEqual(["done", "done", "wait", "wait", "wait", "wait"]);
    const sorted = dataset({ totals: { ...dataset().totals!, unsorted: 0 } });
    expect(railOf(sorted, null)).toEqual(["done", "done", "done", "wait", "wait", "wait"]);
    // a dataset whose structure says nothing has found nothing it reads
    const loose = dataset({ arrives: "undeclared", trees: { originals: null, anon: null }, digests: { count: 0, first: null, last: null, recent: [] }, dataset: { state: "unknown" } });
    expect(railOf(loose, null)).toEqual(["wait", "wait", "wait", "wait", "wait", "wait"]);
  });

  it("find the originals where the copy's count stopped before it reached a file, which says nothing of the copy (2026-10-17)", () => {
    const unread = { digests: { count: 0, first: null, last: null, recent: [] } };
    const stopped = dataset({ ...unread, trees: { originals: { path: "/x/derivatives/dcm-original", files: 78570, bytes: null, partial: true }, anon: { path: "/x/derivatives/dcm-anon", files: 0, last_written: null, partial: true } } });
    expect(railOf(stopped, null)[0]).toBe("done");
    expect(railOf({ ...stopped, trees: { ...stopped.trees!, originals: null } } as Dataset, null)[0]).toBe("wait");
  });
});

describe("the line under the counts while the engine counts again (2026-10-31)", () => {
  it("says how old the counts shown are and what the reading does now, and nothing once they are fresh or the engine is from before", () => {
    const at = new Date(NOW.getTime() - 25 * 60_000).toISOString();
    expect(countingWords({ counts_as_of: at, counting: true }, NOW)).toBe("counted 25 min ago · counting again");
    // 2026-11-05: what the reading does, where the engine says it
    expect(countingWords({ counts_as_of: at, counting: true, count: { what: "files", place: "results", done: 412000, since: at } }, NOW)).toBe(
      "counted 25 min ago · counting files in results: 412,000 so far",
    );
    expect(countingWords({ counts_as_of: at, counting: true, count: { what: "scans", place: null, done: null, since: at } }, NOW)).toBe("counted 25 min ago · counting scans and files");
    expect(countingWords({ counting: true }, NOW)).toBe("counting again");
    expect(countingWords({ counts_as_of: today("14:50"), counting: false }, NOW)).toBeNull();
    expect(countingWords({}, NOW)).toBeNull();
    expect(countingWords(null, NOW)).toBeNull();
  });
});

describe("the detail's rail", () => {
  it("names each step, what it did and when, the running one in the brand's colour", () => {
    const s = summary();
    const words = railSteps(s).map((x) => stepWords(x, NOW));
    expect(words.map((w) => w.title)).toEqual(["Found", "Read", "Sorted", "Body part", "Post-contrast", "Main scans", "Pictures", "3D views"]);
    expect(words[0]).toMatchObject({ what: "45,395 files", when: clock(today("13:56"), NOW) });
    expect(words[1].what).toBe("45,179 read · 216 set aside");
    expect(words[2].what).toBe("1,003 scans · 203 to look at");
    expect(words[2].when).toBe(`${clock(today("14:01"), NOW)} · 3 min`);
    expect(words[3]).toMatchObject({ what: "960 of 1,003 answered · 30 to look at", when: `${clock(today("14:20"), NOW)} · 10 min` });
    expect(words[4]).toMatchObject({ what: "not available", when: "" });
    expect(words[5].what).toBe("97 picked · 76 borders");
    expect(words[6]).toMatchObject({ what: "991 of 1,003", when: `${clock(today("14:05"), NOW)} · in the sort` });
    expect(words[7]).toMatchObject({ what: "57 of 1,001", now: true });
    expect(words[7].when).toMatch(/^now · about \d+ min left$/);
  });

  it("pseudonymises only where the dataset has originals, and says a waiting step without a time", () => {
    const s = summary({
      steps: [
        step("found", { files: 213, tree: "originals" }),
        step("pseudonymised", { state: "waiting", files: 0, waiting: 213, held: 0, finished_at: today("10:00") }),
        step("read", { state: "waiting", files: 0, refused: 0, reads: 0 }),
      ],
    });
    expect(railSteps(s).map((x) => x.step)).toEqual(["found", "pseudonymised", "read"]);
    const [, pseudo, read] = railSteps(s).map((x) => stepWords(x, NOW));
    expect(pseudo).toMatchObject({ what: "213 to do", when: "" });
    expect(read).toMatchObject({ what: "not yet", when: "" });
    expect(stepWords(step("sorted", { state: "waiting", scans: 0, of: 0 }), NOW).what).toBe("not yet");
    // the duplicate policy (2026-10-10): the read's own words, the held ones in the line and the rest behind its hint
    const copies = stepWords(step("read", { files: 7330, new: 0, known: 7328, twice: 2, same_instance: 3, left_out: 1, gone: 4, refused: 216, set_aside: 210, reads: 2 }), NOW);
    expect(copies.what).toBe("7,330 read · 3 kept apart · 210 set aside · 6 refused");
    expect(copies.hint).toBe(
      "7,328 already in another dataset · 2 twice in this dataset · 3 kept apart: the scan is filed under another subject, visit or series · 1 left out of the read by a person · 4 gone from the folder · 210 set aside: not scans · 6 refused",
    );
    // an engine from before gives none of these words, and no hint
    expect(stepWords(step("read", { files: 10, refused: 0, reads: 1 }), NOW).hint).toBeUndefined();
    expect(stepWords(step("main_scans", { state: "off", picked: 0, borders: 0 }), NOW).what).toBe("off");
    expect(stepWords(step("views", { state: "off", made: 0, of: 3 }), NOW).what).toBe("no place for them");
  });
});

describe("body part and post-contrast, steps of their own", () => {
  it("say whether they are served, whether they ran, what the model answered and what waits on a person", () => {
    const off = stepWords(step("body_part", { state: "off", served: false, answered: 0, look: 0, of: 3 }), NOW);
    expect(off).toMatchObject({ title: "Body part", what: "not available", when: "" });
    expect(off.hint).toBe("No body-part model is served here yet.");
    expect(stepWords(step("post_contrast", { state: "off", served: false, answered: 0, look: 1, of: 3 }), NOW)).toMatchObject({
      title: "Post-contrast",
      what: "not available · 1 to look at",
      hint: "Neither the post-contrast label nor a post-contrast model is served here yet.",
    });
    expect(stepWords(step("body_part", { state: "waiting", served: true, answered: 0, look: 0, of: 3 }), NOW)).toMatchObject({ what: "not run yet", when: "" });
    const running = stepWords(
      step("body_part", { state: "running", served: true, started_at: new Date(NOW.getTime() - 60_000).toISOString(), progress: { done: 1, total: 3 }, answered: 0, look: 0, of: 3 }),
      NOW,
    );
    expect(running).toMatchObject({ what: "1 of 3", now: true });
    expect(running.when).toMatch(/^now/);
    expect(stepWords(step("body_part", { state: "queued", served: true, answered: 0, look: 0, of: 3 }), NOW)).toMatchObject({ what: "waits its turn", when: "next" });
    expect(stepWords(step("body_part", { answered: 3, look: 0, of: 3 }), NOW).what).toBe("3 answered");
    expect(stepWords(step("body_part", { answered: 0, look: 2, of: 3 }), NOW).what).toBe("none answered · 2 to look at");
    // 2026-10-10: a run started from its step that failed says so, and when
    const failed = stepWords(step("body_part", { state: "failed", job: 14, finished_at: today("14:30"), answered: 0, look: 0, of: 3 }), NOW);
    expect(failed).toMatchObject({ what: "failed", now: false });
    expect(failed.when).toBe(new Date(today("14:30")).toTimeString().slice(0, 5));
  });

  it("say, while they wait for a person, what a run would add (ruling 35 (b))", () => {
    const bp = stepWords(step("body_part", { state: "waiting", served: true, answered: 0, look: 0, of: 6, hint: { kind: "no_body_part", scans: 6 } }), NOW);
    expect(bp).toMatchObject({ what: "6 with no body part", when: "", hint: "Body part runs when you start it." });
    const pc = stepWords(step("post_contrast", { state: "waiting", served: true, answered: 0, look: 0, of: 6, hint: { kind: "t1_brain_contrast_unknown", scans: 1200 } }), NOW);
    expect(pc).toMatchObject({ what: "1,200 T1 brain, contrast unknown", hint: "Post-contrast runs when you start it." });
    expect(stepWords(step("post_contrast", { state: "waiting", served: true, of: 6, hint: { kind: "t1_brain_contrast_unknown", scans: 0 } }), NOW).what).toBe("none needs it");
    // once it ran, it says what its model answered, not what it would add
    expect(stepWords(step("body_part", { answered: 6, look: 0, of: 6, hint: { kind: "no_body_part", scans: 0 } }), NOW).what).toBe("6 answered");
    expect(addsWords(step("body_part", { state: "waiting" }))).toBeNull();
  });

  it("count a model's run in its units over, of all of them", () => {
    const started = new Date(NOW.getTime() - 60_000).toISOString();
    const progress = { run: 3, phase: "run", units: 40, over: 10, running: 30, queued: 0 };
    expect(runningWords({ kind: "pipeline", state: "running", started_at: started, progress }, NOW.getTime()).words).toMatch(/^10 of 40 scans · about \d+ min left$/);
    expect(runningWords({ kind: "pipeline", state: "running", started_at: started, progress: { run: 3, phase: "materialise" } }, NOW.getTime()).words).toBe("");
  });

  it("sit after Sorted on a dataset's rail, while a card keeps its six steps", () => {
    expect(railSteps(summary()).map((x) => x.step)).toEqual(["found", "read", "sorted", "body_part", "post_contrast", "main_scans", "pictures", "views"]);
    expect(railOf(dataset(), summary())).toHaveLength(6);
  });

  it("make a cohort's rail with its sorted scans and the main scans of its members", () => {
    const steps = [
      step("sorted", { scans: 48, of: 50, look: 4, unsorted: 2, state: "waiting" }),
      step("body_part", { answered: 40, look: 3, of: 50, served: true }),
      step("post_contrast", { state: "off", served: false, answered: 0, look: 0, of: 50 }),
    ];
    const rail = cohortRail(steps, [
      { picked: 41, borders: 2 },
      { picked: 30, borders: 0 },
    ]);
    expect(rail.map((x) => [x.step, x.state])).toEqual([
      ["sorted", "waiting"],
      ["body_part", "done"],
      ["post_contrast", "off"],
      ["main_scans", "done"],
    ]);
    expect(rail.map((x) => stepWords(x, NOW).what)).toEqual(["48 scans · 4 to look at · 2 not sorted", "40 of 50 answered · 3 to look at", "not available", "71 picked · 2 borders"]);
    // without the main scans' door, the three the cohort's document says; an older engine, none
    expect(cohortRail(steps, null)).toHaveLength(3);
    expect(cohortRail(undefined, [])).toEqual([]);
  });

  it("name a model's run in the log by its operation", () => {
    const s = summary();
    expect(operationOf(s, 11)).toBe("body_part");
    expect(operationOf(s, 10)).toBe("body_part");
    expect(operationOf(s, 4)).toBeNull();
    const run = job({ kind: "pipeline", name: "bp-infer@1", progress: null });
    expect(logLine(run, NOW, "body_part")).toMatchObject({ what: "Body part", how: "" });
    expect(logLine({ ...run, state: "failed" }, NOW, "body_part")).toMatchObject({ what: "Body part failed", failed: true });
    expect(logLine(run, NOW)).toMatchObject({ what: "Model run" });
    expect(doingTitle({ kind: "pipeline", state: "running" }, "body_part")).toBe("Finding the body part");
    expect(doingTitle({ kind: "pipeline", state: "running" }, "post_contrast")).toBe("Finding post-contrast scans");
    expect(doingTitle({ kind: "classify", state: "running" })).toBe("Sorting");
    expect(doingTitle({ kind: "preview", state: "queued" })).toBe("Preparing pictures: next");
    expect(runningWords({ kind: "pipeline", state: "running", started_at: today("14:00"), progress: { done: 1, total: 3 } }, NOW.getTime()).words).toMatch(/^1 of 3 scans/);
  });
});

describe("an engine without the summary door", () => {
  it("still says found, read and sorted from the sources door, and the rest waiting", () => {
    const steps = stepsOfSources(dataset({ totals: { ...dataset().totals!, unsorted: 0 } }));
    expect(steps.map((x) => [x.step, x.state])).toEqual([
      ["found", "done"],
      ["read", "done"],
      ["sorted", "done"],
      ["main_scans", "waiting"],
      ["pictures", "waiting"],
      ["views", "waiting"],
    ]);
    // the sources door does not tell what was set aside from what was refused
    expect(steps.map((x) => stepWords(x, NOW).what).slice(0, 3)).toEqual(["45,395 files", "45,395 read · 216 refused", "1,003 scans · 203 to look at"]);
  });
});

describe("the files a read set aside (record 56)", () => {
  it("are counted apart from the refused ones and said by kind, most first", () => {
    expect(refusedOnly({ refused: 217, set_aside: 216 })).toBe(1);
    expect(refusedOnly({ refused: 216, set_aside: 216 })).toBe(0);
    // an engine from before sets none aside
    expect(refusedOnly({ refused: 5 })).toBe(5);
    expect(refusedOnly({})).toBe(0);
    expect(
      setAsideWords([
        { kind: "screen_capture", words: "screen captures", count: 176 },
        { kind: "presentation_state", words: "presentation states", count: 15 },
        { kind: "pdf", words: "PDFs", count: 2 },
        { kind: "raw_data", words: "raw data", count: 0 },
      ]),
    ).toBe("screen captures 176 · presentation states 15 · PDFs 2");
    expect(setAsideWords([])).toBeNull();
    expect(setAsideWords(undefined)).toBeNull();
  });

  it("say whose they are where no stack of theirs is in the dataset, of the files and in a few words (2026-10-12)", () => {
    expect(setAsideOfWords(183, { subjects: 1, files: 183 })).toBe("all from 1 subject with no scans");
    expect(setAsideOfWords(1216, { subjects: 2, files: 1204 })).toBe("1,204 from 2 subjects with no scans");
    expect(setAsideOfWords(3, { subjects: 0, files: 0 })).toBeNull();
    // an engine from before says nothing of them
    expect(setAsideOfWords(3, undefined)).toBeNull();
  });
});

describe("a card's line", () => {
  it("says how sure the sort is, or what the dataset still needs", () => {
    const d = dataset();
    expect(cardLine(d, nextStep(d), summary({ steps: summary().steps.filter((s) => s.step !== "views") }))).toBe("788 sure · 203 need a look · 12 not sorted");
    expect(cardLine(d, nextStep(d), summary())).toBe("3D views: running now");
    const loose = dataset({ arrives: "undeclared", dataset: { state: "unknown" } });
    expect(cardLine(loose, nextStep(loose), null)).toBe("Loose files: choose where they go");
    const fresh = dataset({ digests: { count: 0, first: null, last: null, recent: [] }, totals: { ...d.totals!, stacks: 0, subjects: 0 } });
    expect(cardLine(fresh, nextStep(fresh), null)).toBe("Not read yet");
    // an identified dataset whose IDs wait: a subject code, never a bare "code" (2026-10-10)
    const waiting = dataset({ held: { files: 516, identifiers: 4 } } as never);
    expect(cardLine(waiting, { word: "Identified", step: "pseudonymise", label: "Pseudonymise", busy: false }, null)).toBe("4 IDs need a subject code");
    const one = dataset({ held: { files: 129, identifiers: 1 } } as never);
    expect(cardLine(one, { word: "Identified", step: "pseudonymise", label: "Pseudonymise", busy: false }, null)).toBe("1 ID needs a subject code");
  });

  it("counts the files found, the originals of an identified dataset", () => {
    expect(filesOf(dataset(), summary())).toBe(45395);
    const ident = dataset({ trees: { originals: { path: "/x/derivatives/dcm-original", files: 213, bytes: null }, anon: { path: "/x/derivatives/dcm-anon", files: 0, last_written: null } } });
    expect(filesOf(ident, null)).toBe(213);
    expect(filesOf(dataset({ trees: null }), null)).toBeNull();
  });

  it("says a count that stopped short of a large tree as at least, until a read counts it (2026-10-14)", () => {
    const s = summary();
    expect(foundOf(dataset(), { ...s, files: { ...s.files, found: 49836, found_partial: true } })).toEqual({ files: 49836, partial: true });
    expect(foundOf(dataset(), { ...s, files: { ...s.files, found: 1112026, found_partial: false } })).toEqual({ files: 1112026, partial: false });
    // an engine before it says nothing of where its count stopped
    expect(foundOf(dataset(), s)).toEqual({ files: 45395, partial: false });
    // the sources door's tree, where no summary was read
    const big = dataset({ trees: { originals: null, anon: { path: "/x/derivatives/dcm-anon", files: 49836, last_written: null, partial: true } } });
    expect(foundOf(big, null)).toEqual({ files: 49836, partial: true });
    expect(filesWords({ files: 49836, partial: true })).toBe("at least 49,836 files");
    expect(filesWords({ files: 1, partial: false })).toBe("1 file");
    // the found step says it in the same words
    expect(stepWords(step("found", { files: 49836, partial: true, counted_by: "probe", tree: "anon" }), NOW).what).toBe("at least 49,836 files");
    expect(stepWords(step("found", { files: 1112026, partial: false, counted_by: "read", tree: "anon" }), NOW).what).toBe("1,112,026 files");
    // an engine with no summary door: the sources door's tree says it too
    expect(stepsOfSources(big)[0]).toMatchObject({ step: "found", files: 49836, partial: true });
    expect(stepsOfSources(dataset({ trees: { originals: null, anon: { path: "/x/derivatives/dcm-anon", files: 12, last_written: null } } }))[0]).toMatchObject({ files: 12, partial: false });
  });

  it("says the pseudonymised step's counts as at least where the probe stopped short, and as they are where it did not (2026-10-16)", () => {
    // whole counts
    expect(pseudonymisedWords({ files: 7000, waiting: 544 })).toBe("544 to do");
    expect(pseudonymisedWords({ files: 7544, waiting: 0, partial: false, waiting_partial: false })).toBe("7,544 files");
    // the originals' count stopped short: at least that many wait
    expect(pseudonymisedWords({ files: 4, waiting: 199996, partial: false, waiting_partial: true })).toBe("at least 199,996 to do");
    // the copy's stopped short: what waits is not known, the copy holds at least its count
    expect(pseudonymisedWords({ files: 200000, waiting: 3, partial: true, waiting_partial: true })).toBe("at least 200,000 files");
    expect(pseudonymisedWords({ files: 200000, waiting: 0, partial: true, waiting_partial: true })).toBe("at least 200,000 files");
    expect(stepWords(step("pseudonymised", { files: 4, waiting: 199996, held: 0, partial: false, waiting_partial: true }), NOW).what).toBe("at least 199,996 to do");
    expect(stepWords(step("pseudonymised", { files: 7000, waiting: 544, held: 0 }), NOW).what).toBe("544 to do");
  });
});

describe("a dataset whose newest read stopped part way (2026-10-17)", () => {
  // read twice: the newest read cancelled part way, after one that finished; the summary counts it among the reads and calls the step done
  const d = dataset({ digests: { ...dataset().digests!, count: 2, recent: [{ ...dataset().digests!.recent![0], id: 2, state: "cancelled", classified: 0 }, dataset().digests!.recent![0]] } });

  it("says on the card that the last read stopped, and draws its read waiting", () => {
    const next = nextStep(d, null, summary());
    expect(next).toMatchObject({ word: "Ready", step: "read-again", label: "Read again" });
    expect(cardLine(d, next, summary({ steps: summary().steps.filter((s) => s.step !== "views") }))).toBe("The last read stopped part way");
    expect(railOf(d, summary())[1]).toBe("wait");
    expect(railOf(d, null)[1]).toBe("wait");
    // a read that finished is done, as before
    expect(railOf(dataset(), summary())[1]).toBe("done");
    expect(railOf(dataset(), null)[1]).toBe("done");
  });

  it("says on the rail what the reads read, that the last one stopped, and that reading again is next", () => {
    expect(readAgainWords(step("read", { files: 100_250, reads: 1 }))).toEqual({ what: "100,250 read · stopped", when: "next step", next: true });
    expect(readAgainWords(step("read", { files: 0 }))).toEqual({ what: "stopped", when: "next step", next: true });
    expect(readAgainWords(null).what).toBe("stopped");
  });
});

describe("a dataset whose pseudonymise step ran (2026-10-17)", () => {
  // an identified dataset, read once already, whose probe stopped short of both trees: the originals early, the copy before it reached a file
  const ident = dataset({
    state: "identified",
    arrives: "identified",
    held: { files: 0, identifiers: 0 },
    trees: { originals: { path: "/x/derivatives/dcm-original", files: 78570, bytes: 12_299_736_493, partial: true }, anon: { path: "/x/derivatives/dcm-anon", files: 0, last_written: null, partial: true } },
  });
  const found = step("found", { files: 30_689_981, partial: false, counted_by: "pseudonymise", tree: "originals" });
  const ran = (p: Partial<SummaryStep>) => summary({ steps: [found, step("pseudonymised", { job: 69, ...p }), ...summary().steps.filter((x) => x.step !== "found")] });

  it("goes on past the step once its newest whole run wrote every copy it could, whatever the probe says", () => {
    // the probe alone: the originals less the copy wait
    expect(nextStep(ident, null)).toMatchObject({ word: "Identified", step: "pseudonymise" });
    const done = ran({ state: "done", files: 30_654_432, waiting: 0, held: 0, partial: false, waiting_partial: false });
    expect(nextStep(ident, null, done)).toMatchObject({ word: "Ready", step: "review" });
    expect(cardLine(ident, nextStep(ident, null, done), done)).not.toContain("pseudonymised");
  });

  it("stays at the step while no rule says what PatientID holds, whatever a run before it wrote, and the card says what it needs (2026-11-11)", () => {
    const unruled = dataset({ ...ident, identity: null });
    const done = ran({ state: "done", files: 30_654_432, waiting: 0, held: 0, partial: false, waiting_partial: false });
    expect(nextStep(unruled, null, done)).toMatchObject({ word: "Identified", step: "pseudonymise", label: "Pseudonymise" });
    expect(cardLine(unruled, nextStep(unruled, null, done), done)).toBe("Needs what PatientID holds");
    // before held IDs too: the kind of ID comes before any subject code
    const held = dataset({ ...unruled, held: { files: 7544, identifiers: 8 } });
    expect(cardLine(held, nextStep(held, null), null)).toBe("Needs what PatientID holds");
    // a rule, once given, lets the run's own counts speak again
    const ruled = dataset({ ...ident, identity: { id_type: "study-id", from: [{ field: "PatientID" }] } });
    expect(nextStep(ruled, null, done)).toMatchObject({ word: "Ready", step: "review" });
  });

  it("takes no refused file for work: whole counts with nothing waiting are done, though the originals less the copy is not 0", () => {
    const small = dataset({ ...ident, trees: { originals: { path: "/x/derivatives/dcm-original", files: 7544, bytes: null }, anon: { path: "/x/derivatives/dcm-anon", files: 7444, last_written: null } } });
    // a copy that holds files says a run ran: with no summary, the 100 the trees lack are never said to wait (2026-10-17)
    expect(nextStep(small, null)).toMatchObject({ word: "Ready" });
    expect(nextStep(small, null, ran({ state: "waiting", files: 7444, waiting: 0, held: 0, partial: false, waiting_partial: false }))).toMatchObject({ word: "Ready" });
    // files no run has seen, and held files, are work still
    expect(nextStep(small, null, ran({ state: "waiting", files: 7000, waiting: 444, held: 0, partial: false, waiting_partial: false }))).toMatchObject({ word: "Identified", step: "pseudonymise" });
    expect(nextStep(small, null, ran({ state: "waiting", files: 7000, waiting: 0, held: 444, partial: false, waiting_partial: false }))).toMatchObject({ word: "Identified", step: "pseudonymise" });
  });

  it("says the rest waits where the counts stopped short or the run was cut short, never the whole dataset as if nothing had run", () => {
    // an engine whose counts are the probe's names the run all the same
    const old = ran({ state: "waiting", files: 0, waiting: 78570, held: 0, partial: true, waiting_partial: true });
    const next = nextStep(ident, null, old);
    expect(next).toMatchObject({ word: "Identified", step: "pseudonymise" });
    expect(cardLine(ident, next, old)).toBe("The rest waits to be pseudonymised");
    const cut = ran({ state: "waiting", files: 120_000, waiting: 0, held: 0, partial: false, waiting_partial: true });
    expect(cardLine(ident, nextStep(ident, null, cut), cut)).toBe("The rest waits to be pseudonymised");
    // never run: as before
    const never = ran({ job: null, state: "waiting", files: 0, waiting: 78570, held: 0, partial: true, waiting_partial: true });
    expect(cardLine(ident, nextStep(ident, null, never), never)).toBe("Waits to be pseudonymised");
  });

  it("says a copy whose count stopped before it reached a file as not counted, never at least 0 files", () => {
    expect(pseudonymisedWords({ files: 0, waiting: 78570, partial: true, waiting_partial: true })).toBe("not counted yet");
    expect(stepWords(step("pseudonymised", { state: "running", files: 0, waiting: 78570, held: 0, partial: true, waiting_partial: true }), NOW).what).toBe("not counted yet");
  });
});

describe("a dataset whose summary is not read yet (2026-10-17)", () => {
  // production: two identified datasets whose pseudonymise run had finished said "Waits to be pseudonymised" on their cards,
  // from the sources door's numbers alone, while their summaries took tens of seconds to read
  const ran = { ...dataset().digests!.recent![0], id: 9, pseudonymised: { files: 0, changed: 0, held: 0, job: 69 }, chain: { pseudonymize: 69, digest: 70, classify: [71] } };
  const shape = (originals: number, copy: number, over: Partial<Dataset> = {}) =>
    dataset({
      state: "identified",
      arrives: "identified",
      held: { files: 0, identifiers: 0 },
      trees: { originals: { path: "/x/derivatives/dcm-original", files: originals, bytes: null }, anon: { path: "/x/derivatives/dcm-anon", files: copy, last_written: null } },
      digests: { count: 1, first: null, last: null, recent: [ran] },
      ...over,
    });
  const SHAPES = [shape(30_689_981, 30_654_432), shape(3_173_424, 3_172_225)];

  it("never says a dataset whose run finished waits to be pseudonymised", () => {
    for (const d of SHAPES) {
      const next = nextStep(d, null, null);
      expect(next.word).not.toBe("Identified");
      expect(next.step).not.toBe("pseudonymise");
      expect(next).toMatchObject({ word: "Ready", step: "review", label: "Review 203" });
      const line = cardLine(d, next, null);
      expect(line).not.toBe("Waits to be pseudonymised");
      expect(line).not.toContain("waits");
      expect(line).toBe("788 sure · 203 need a look · 12 not sorted");
    }
  });

  it("goes on as before once the summary says the run left nothing", () => {
    for (const d of SHAPES) {
      const copy = d.trees!.anon!.files!;
      const s = summary({ steps: [step("pseudonymised", { job: 69, files: copy, waiting: 0, held: 0, partial: false, waiting_partial: false }), ...summary().steps] });
      const next = nextStep(d, null, s);
      expect(next).toMatchObject({ word: "Ready", step: "review" });
      expect(cardLine(d, next, s)).not.toContain("pseudonymised");
    }
  });

  it("says held IDs, which the sources door counts, and leaves a dataset never run waiting as before", () => {
    const held = shape(30_689_981, 30_654_432, { held: { files: 516, identifiers: 4 } } as Partial<Dataset>);
    const next = nextStep(held, null, null);
    expect(next).toMatchObject({ word: "Identified", step: "pseudonymise" });
    expect(cardLine(held, next, null)).toBe("4 IDs need a subject code");
    const never = shape(7544, 0, { digests: { count: 0, first: null, last: null, recent: [] }, totals: { ...dataset().totals, stacks: 0, subjects: 0 } } as Partial<Dataset>);
    const first = nextStep(never, null, null);
    expect(first).toMatchObject({ word: "Identified", step: "pseudonymise" });
    expect(cardLine(never, first, null)).toBe("Waits to be pseudonymised");
  });

  it("draws on the card what the sources door shows, and what it does not as not known yet, never as not yet", () => {
    for (const d of SHAPES) {
      // read and sorted the sources door shows; main scans, pictures and 3D views it does not
      expect(railOf(d, null, true)).toEqual(["done", "done", "unknown", "unknown", "unknown", "unknown"]);
      const sorted = { ...d, totals: { ...d.totals, unsorted: 0 } } as Dataset;
      expect(railOf(sorted, null, true)).toEqual(["done", "done", "done", "unknown", "unknown", "unknown"]);
      // read once the summary answers
      expect(railOf(d, summary())).toEqual(["done", "done", "done", "done", "done", "run"]);
    }
    // a dataset never read has read nothing to sort, pick or picture
    const never = dataset({ digests: { count: 0, first: null, last: null, recent: [] }, trees: { originals: null, anon: { path: "/x", files: 12, last_written: null } } });
    expect(railOf(never, null, true)).toEqual(["done", "wait", "wait", "wait", "wait", "wait"]);
    // an engine without the summary door says found, read and sorted, the rest waiting, as before
    expect(railOf(SHAPES[0], null)).toEqual(["done", "done", "wait", "wait", "wait", "wait"]);
    expect(stepsOfSources(SHAPES[0]).map((x) => x.state)).toEqual(["done", "done", "waiting", "waiting", "waiting", "waiting"]);
  });
});

describe("a dataset's head", () => {
  it("says where its folder is, what its structure is and what its IDs are", () => {
    const d = dataset({ dataset: { state: "anonymised", root: "data-test" } });
    expect(whereWords(d)).toBe("data-test/study-big");
    expect(whereWords(dataset())).toBe("data/study-big");
    expect(stateOf(d)).toBe("anonymised");
    expect(stateWord("anonymised")).toBe("anonymised");
    expect(stateWord("unknown")).toBe("loose files");
    expect(idsWords(d)).toBe("PatientID holds the subject code");
    expect(idsWords(dataset({ patient_id: "id-type:study-id", subjects: "map" }))).toBe("PatientID holds the study-id, subject codes from a map");
  });
});

const cohort = (over: Partial<Cohort> = {}): Cohort =>
  ({
    name: "ms-followup",
    owner: "anna",
    description: null,
    subjects: 58,
    sessions: 96,
    stacks: 840,
    feeds: ["study-big", "study-anon"],
    from: { kind: "source", detail: { dataset: "study-big", batch: 1 } },
    waiting: 12,
    releases: 2,
    created_at: "2026-09-12T10:00:00Z",
    last_joined: null,
    retired_at: null,
    parts: [
      { from: "dataset", dataset: "study-big", subjects: 48 },
      { from: "dataset", dataset: "study-anon", subjects: 10 },
    ],
    datasets: [
      { name: "study-big", subjects: 48, scans: 700, feeds: true },
      { name: "study-anon", subjects: 10, scans: 10, feeds: true },
      { name: "ward-3", subjects: 2, scans: 6, feeds: false },
    ],
    ...over,
  }) as Cohort;

describe("datasets and cohorts, related", () => {
  it("light up the datasets that feed a cohort, and the ones that only hold some of its subjects", () => {
    expect(datasetRelation("study-big", cohort())).toEqual({ related: true, words: "feeds it · 48 of its subjects" });
    expect(datasetRelation("ward-3", cohort())).toEqual({ related: true, words: "holds 2 of its subjects" });
    expect(datasetRelation("record34", cohort())).toEqual({ related: false, words: "holds none of its subjects" });
    expect(datasetRelation("study-new", cohort({ feeds: ["study-new"], datasets: [] }))).toEqual({ related: true, words: "feeds it · none yet" });
  });

  it("light up the cohorts a dataset brings subjects into", () => {
    expect(cohortRelation("study-big", cohort())).toEqual({ related: true, words: "48 of its subjects come from study-big" });
    expect(cohortRelation("record34", cohort())).toEqual({ related: false, words: "none of its subjects are in record34" });
    expect(feedsWords("study-big", "ms-followup", [cohort(), cohort({ name: "qc", feeds: [] })])).toBe("feeds ms-followup");
    expect(feedsWords("record34", null, [cohort()])).toBe("");
  });

  it("say how a cohort came to be, its parts and its line", () => {
    expect(originWords(cohort())).toBe("fed by 2 datasets");
    expect(originWords(cohort({ feeds: ["study-big"] }))).toBe("fed by study-big");
    expect(originWords(cohort({ from: { kind: "promotion", detail: { handle: 3 } } }))).toBe("from a query");
    expect(originWords(cohort({ from: { kind: "manual", detail: null } }))).toBe("by hand");
    expect(fedWords(cohort())).toBe("fed by study-big and study-anon");
    expect(partLabel({ from: "query", dataset: null, subjects: 23 })).toBe("a query");
    expect(partLabel({ from: "hand", dataset: null, subjects: 2 })).toBe("by hand");
    expect(cohortLine(cohort())).toBe("12 wait on Review · 2 releases");
    expect(cohortLine(cohort({ waiting: 0, releases: 0 }))).toBe("no release yet");
  });

  it("give each dataset a colour of its own, and a query, a hand and an import theirs", () => {
    const names = ["study-big", "record34", "study-identified", "study-anon"];
    const slots = names.map((d) => slotOf({ from: "dataset", dataset: d }, names));
    expect(new Set(slots).size).toBe(4);
    expect(slots).not.toContain(7);
    expect(slots).not.toContain(10);
    expect(slotOf({ from: "query", dataset: null }, names)).toBe(7);
    expect(slotOf({ from: "hand", dataset: null }, names)).toBe(10);
  });
});

describe("how a cohort grew", () => {
  const joins: Join[] = [
    { when: "2026-09-12T10:00:00Z", what: "digest", subjects: 40, by: "anna", batch: 3, dataset: "study-big" },
    { when: "2026-10-01T10:00:00Z", what: "digest", subjects: 8, by: "anna", batch: 5, dataset: "study-big" },
    { when: "2026-10-09T09:00:00Z", what: "manual", subjects: 2, by: "anna" },
    { when: "2026-10-09T09:30:00Z", what: "remove", subjects: 1, by: "bo" },
  ];
  const releases = [
    { id: 1, name: "ms-followup-r1", layout: "bids", subjects: 40, finished_at: "2026-09-20T10:00:00Z" },
    { id: 2, name: "ms-followup-r2", layout: "bids", subjects: 48, finished_at: "2026-10-05T10:00:00Z" },
  ];

  it("names each join by what brought it, and a release by its turn", () => {
    expect(joinTitle(joins[0])).toEqual({ title: "40 joined", what: "from study-big", kind: "join" });
    expect(joinTitle(joins[2])).toEqual({ title: "2 joined", what: "by hand", kind: "join" });
    expect(joinTitle(joins[3])).toEqual({ title: "1 left", what: "by bo", kind: "leave" });
    const events = growth(joins, releases);
    expect(events.map((e) => e.title)).toEqual(["40 joined", "Release 1", "8 joined", "Release 2", "2 joined", "1 left"]);
    expect(events[1]).toMatchObject({ kind: "release", what: "BIDS · 40 subjects" });
  });

  it("places the events by their time, no two closer than the gap, and none past the line", () => {
    const events = growth(joins, releases, 6, 15);
    for (let i = 1; i < events.length; i++) expect(events[i].left - events[i - 1].left).toBeGreaterThanOrEqual(14.9);
    expect(events[0].left).toBe(0);
    expect(events[events.length - 1].left).toBeLessThanOrEqual(85);
    // the newest six, and an empty line for a cohort nobody joined
    expect(growth([...joins, ...joins], releases, 6)).toHaveLength(6);
    expect(growth([], [])).toEqual([]);
  });
});

const job = (over: Partial<JobRow>): JobRow => ({
  id: 1,
  kind: "digest",
  name: null,
  state: "done",
  started_at: today("13:57"),
  heartbeat_at: null,
  finished_at: today("13:57"),
  progress: null,
  error: null,
  args: {},
  result: null,
  ...over,
});

describe("a dataset's log", () => {
  it("says each job as what it did and how it went, in a person's words", () => {
    expect(logLine(job({ progress: { batch_id: 7, ingested: 45179, changed: 0, subjects_created: 70 } }), NOW)).toMatchObject({ what: "Read", how: "45,179 files, 70 new subjects", batch: 7 });
    expect(logLine(job({ progress: { batch_id: 8, ingested: 0, changed: 0 } }), NOW)).toMatchObject({ what: "Read", how: "nothing new" });
    expect(logLine(job({ kind: "classify", result: { previews: { stacks: 1003, built: 991 } } }), NOW)).toMatchObject({ what: "Sorted", how: "1,003 scans, pictures made" });
    expect(logLine(job({ kind: "pick", result: { subjects: 70 } }), NOW)).toMatchObject({ what: "Main scans picked", how: "for 70 subjects" });
    // 2026-10-12: what the run wrote, or why it wrote nothing, as the engine says it
    expect(logLine(job({ kind: "pick", result: { subjects: 2, written: 3, visits_picked: 3, subjects_picked: 2 } }), NOW)).toMatchObject({ what: "Main scans picked", how: "for 3 visits of 2 subjects" });
    expect(logLine(job({ kind: "pick", result: { subjects: 1, written: 1, visits_picked: 1, subjects_picked: 1 } }), NOW)).toMatchObject({ what: "Main scans picked", how: "for 1 visit of 1 subject" });
    expect(logLine(job({ kind: "pick", result: { subjects: 10, written: 0, visits_picked: 0, subjects_picked: 0, nothing: "no visits found for its 10 subjects, whose studies carry no date" } }), NOW)).toMatchObject({
      what: "No main scans picked",
      how: "no visits found for its 10 subjects, whose studies carry no date",
    });
    expect(logLine(job({ kind: "pyramid", result: { built: 57, skipped: 0, failed: 2 } }), NOW)).toMatchObject({ what: "3D views", how: "57 made, 2 could not be" });
    expect(logLine(job({ kind: "classify", state: "failed", error: "no pack directory" }), NOW)).toMatchObject({ what: "Sort failed", how: "", failed: true });
    expect(logLine(job({ kind: "pseudonymize", result: { files: { written: 213 } } }), NOW)).toMatchObject({ what: "Pseudonymised", how: "213 files" });
  });

  it("says how far a running job is, and that the engine's own preparation runs in the background", () => {
    const r = runningWords({ kind: "pyramid", state: "running", started_at: new Date(NOW.getTime() - 60_000).toISOString(), progress: { done: 57, total: 1001 } }, NOW.getTime());
    expect(r.fraction).toBeCloseTo(57 / 1001, 5);
    expect(r.words).toMatch(/^57 of 1,001 scans · about \d+ min left · in the background$/);
    expect(runningWords({ kind: "digest", state: "queued", started_at: today("14:00"), progress: null }, NOW.getTime()).words).toBe("waits its turn");
  });
});

describe("the words of the page", () => {
  it("say times briefly", () => {
    expect(clock(today("14:05"), NOW)).toBe(new Date(today("14:05")).toTimeString().slice(0, 5));
    expect(clock("2026-09-20T10:00:00Z", NOW)).toBe("sep 20");
    expect(clock("2025-09-20T10:00:00Z", NOW)).toBe("sep 20 2025");
    expect(took("2026-10-09T13:57:00Z", "2026-10-09T13:57:04Z")).toBe("4 s");
    expect(took("2026-10-09T13:58:00Z", "2026-10-09T14:01:00Z")).toBe("3 min");
    expect(took(null, "2026-10-09T14:01:00Z")).toBe("");
  });

  it("name the roles as a person reads them, the usual ones first", () => {
    expect(["t2w", "flair", "t1w", "swi"].sort(roleOrder).map(roleWord)).toEqual(["T1w", "FLAIR", "T2w", "SWI"]);
  });
});

describe("a first count's words (2026-11-05): what is counted and how far, never a wait without words", () => {
  it("says the registry's scans, then the files under the working place so far", () => {
    expect(countWords({ what: "scans", place: null, done: null, since: null })).toBe("Counting scans and files");
    expect(countWords({ what: "files", place: "results", done: 412000, since: null })).toBe("Counting files in results: 412,000 so far");
    expect(countWords({ what: "files", place: "results", done: 0, since: null })).toBe("Counting files in results");
    expect(countWords({ what: "files", place: null, done: 12, since: null })).toBe("Counting files: 12 so far");
    expect(countWords(null)).toBe("Counting scans and files");
  });

  it("tells an answer with no counts yet from one with them", () => {
    expect(isPending({ dataset: "x", counted: false, counting: true, count: { what: "scans", place: null, done: null, since: null } })).toBe(true);
    expect(isPending(summary({}) as DatasetSummary)).toBe(false);
  });

  it("says a count's age briefly", () => {
    const back = (s: number) => new Date(NOW.getTime() - s * 1000).toISOString();
    expect(ago(back(10), NOW)).toBe("just now");
    expect(ago(back(25 * 60), NOW)).toBe("25 min ago");
    expect(ago(back(3 * 3600), NOW)).toBe("3 h ago");
    expect(ago(back(3 * 86400), NOW)).toBe(clock(back(3 * 86400), NOW));
    expect(ago(null, NOW)).toBe("");
  });
});
