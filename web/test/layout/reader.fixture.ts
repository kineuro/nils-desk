// SPDX-License-Identifier: AGPL-3.0-only
// A Phase 0 reading as the engine of record 48's first real read serves it,
// made up and shared by the layout check (a browser) and the reader's tests
// (jsdom): an axes question asking the seven axes a person answers, with the
// MRI pack's own vocabularies, and deriving five; a blind item's why door
// with long header text and the physics; the whole-header door; and a derive
// door that carries an answer through a few of the pack's rules; and after
// the second real read, the names each value goes by, the pack's groups and
// implications, and the combinations door. Nothing here is a real person or
// a real scan.

import type { Campaign, Claimed, HeaderDoc, Question } from "../../src/campaigns/client";

/** The MRI pack's vocabularies (packs/mri/axes), the asked axes in the order the reader asks them. */
export const VOCAB: Record<string, string[]> = {
  provenance: ["SyMRI", "EPIMix", "STAGE", "SWIRecon", "DTIRecon", "PerfusionRecon", "ASLRecon", "BOLDRecon", "Localizer", "ProjectionDerived", "SubtractionDerived", "RawRecon"],
  technique: ["MS-EPI", "DWI-EPI", "DWI-STEAM", "BOLD-EPI", "ASL-EPI", "Perfusion-EPI", "GRASE", "SE-EPI", "GRE-EPI", "MRF", "MDME", "MAVRIC", "3D-TSE", "SS-TSE", "IR-TSE", "ME-SE", "VFA-TSE", "TSE", "SE", "QALAS", "MP2RAGE", "MEMPRAGE", "MPRAGE", "TOF-MRA", "PC-MRA", "comb-ME-GRE", "ME-GRE", "CISS", "bSSFP", "DESS", "SSFP", "VFA-GRE", "VI-GRE", "FSP-GRE", "SP-GRE", "SS-GRE", "GRE", "EPI"],
  modifier: ["FLAIR", "STIR", "DIR", "PSIR", "IR", "Radial", "Spiral", "FatSat", "WaterExcitation", "Dixon", "MT", "FlowComp", "BlackBlood", "BrightBlood", "MoCo"],
  construct: ["ADC", "eADC", "FA", "Trace", "MD", "CBF", "CBV", "MTT", "Tmax", "TTP", "Water", "Fat", "InPhase", "OutPhase", "T1map", "T2map", "R1map", "R2map", "PDmap", "Qmap", "SyntheticT1w", "SyntheticT2w", "SyntheticFLAIR", "SyntheticPDw", "MyelinMap", "QSM", "MIP", "MinIP", "MPR", "B0map", "B1map", "Composed", "EchoCombined", "TTestMap", "Magnitude", "Real", "Imaginary", "ORIG", "Filtered", "ND", "INV1", "INV2", "Uniform", "UniformDenoised", "SWI", "Phase", "R2starmap", "SyntheticSTIR", "SyntheticDIR", "SyntheticPSIR", "FatFraction", "MultiQmap", "isoDWI"],
  base: ["DWI", "PWI", "SWI", "T1rho", "T2rho", "T2starw", "T2w", "PDw", "T1w", "MTw", "Unknown"],
  body_part: ["neck", "spine", "brain", "brain-neck", "chest"],
  post_contrast: ["given", "not_given"],
};

export const DERIVED_VOCAB: Record<string, string[]> = {
  role: ["t1w", "flair"],
  directory_type: ["excluded", "localizer", "dwi", "perf", "func", "fmap", "anat", "misc"],
  disposition: ["acquisition", "scanner_derived", "reformat", "working_scan", "scout", "excluded"],
  convertible: ["yes", "no"],
  quality: ["Distorted", "InputUnavailable", "Encrypted"],
};

export const ASKED = ["provenance", "technique", "modifier", "construct", "base", "body_part", "post_contrast"];
export const DERIVED = ["directory_type", "disposition", "convertible", "role", "quality"];

/** The MRI pack's exclusion groups and its implications among the seven asked axes, as the engine freezes them (nils_pack::legal). */
export const GROUPS = {"modifier": {"IR_CONTRAST": ["FLAIR", "STIR", "DIR", "PSIR", "IR"], "TRAJECTORY": ["Radial", "Spiral"]}, "construct": {"QUANT_MAP": ["T1map", "T2map", "R1map", "R2map", "PDmap", "Qmap"]}};
export const IMPLICATIONS = [{"rule": "base/technique:MPRAGE", "when": {"axis": "technique", "is": "MPRAGE"}, "then": [{"axis": "base", "value": "T1w"}]}, {"rule": "base/technique:MEMPRAGE", "when": {"axis": "technique", "is": "MEMPRAGE"}, "then": [{"axis": "base", "value": "T1w"}]}, {"rule": "base/technique:MP2RAGE", "when": {"axis": "technique", "is": "MP2RAGE"}, "then": [{"axis": "base", "value": "T1w"}]}, {"rule": "base/technique:TOF-MRA", "when": {"axis": "technique", "is": "TOF-MRA"}, "then": [{"axis": "base", "value": "T1w"}]}, {"rule": "base/technique:ME-GRE", "when": {"axis": "technique", "is": "ME-GRE"}, "then": [{"axis": "base", "value": "T2starw"}]}, {"rule": "base/technique:comb-ME-GRE", "when": {"axis": "technique", "is": "comb-ME-GRE"}, "then": [{"axis": "base", "value": "T2starw"}]}, {"rule": "base/technique:DWI-EPI", "when": {"axis": "technique", "is": "DWI-EPI"}, "then": [{"axis": "base", "value": "DWI"}]}, {"rule": "base/technique:ASL-EPI", "when": {"axis": "technique", "is": "ASL-EPI"}, "then": [{"axis": "base", "value": "PWI"}]}];

/**
 * A part of the names the engine serves with the question (record 48, the
 * second real read): each value's label where it differs, the pack's terms
 * and the words its rules read, as packs/mri/axes has them.
 */
export const NAMES = {
  technique: {
    MPRAGE: { terms: ["MP-RAGE", "BRAVO", "IR-FSPGR", "3D TFE", "TFL"], keywords: ["ir spgr"] },
    "3D-TSE": { label: "SPACE", terms: ["CUBE", "VISTA", "3D FSE"], keywords: [] },
    "FSP-GRE": { label: "TurboFLASH", terms: ["FSPGR", "TFE", "TFL"], keywords: [] },
    bSSFP: { label: "FIESTA", terms: ["TrueFISP", "bFFE"], keywords: [] },
    "ME-GRE": { label: "MEGRE", terms: ["multi-echo GRE"], keywords: [] },
  },
  base: { T1w: { terms: ["T1", "T1 weighted"], keywords: [] }, T2starw: { label: "T2*w", terms: ["T2*", "T2 star"], keywords: [] } },
  modifier: { FLAIR: { terms: ["dark fluid"], keywords: [] }, FatSat: { terms: ["fat saturation", "SPIR", "SPAIR"], keywords: [] } },
  construct: { SWI: { terms: ["susceptibility weighted imaging", "SWAN"], keywords: [] } },
  post_contrast: { given: { label: "1", terms: ["post contrast", "Gd"], keywords: [] }, not_given: { label: "0", terms: ["pre contrast", "native"], keywords: [] } },
};

export const QUESTION: Question = {
  kind: "axes",
  axes: ASKED,
  derive: DERIVED,
  values: VOCAB,
  constraints: { pack: "mri", values: VOCAB, multi: ["modifier", "construct"], groups: GROUPS, implications: IMPLICATIONS },
  cant_tell: "cant_tell",
  unsure: true,
  vocabulary: NAMES,
};

/**
 * The combinations door's answer (record 48, the second real read): how
 * common each whole answer is across a made-up registry, most common first,
 * never counting the campaign's stacks or a sealed one.
 */
export const COMBOS = {
  campaign: 41,
  axes: ASKED,
  counted: 1210,
  distinct: 3,
  left_out: { outside: 4, illegal: 0, stacks: 500 },
  combinations: [
    { values: { provenance: "RawRecon", technique: "TSE", modifier: ["FLAIR"], construct: [], base: "T2w", body_part: "brain", post_contrast: "not_given" }, count: 700 },
    { values: { provenance: "RawRecon", technique: "MPRAGE", modifier: [], construct: [], base: "T1w", body_part: "brain", post_contrast: "not_given" }, count: 400 },
    { values: { provenance: "RawRecon", technique: "MPRAGE", modifier: [], construct: [], base: "T1w", body_part: "brain", post_contrast: "given" }, count: 110 },
  ],
};

export const CAMPAIGN_ID = 41;
export const ITEM_ID = 9001;
export const STACK_ID = 5120;

export const CAMPAIGN = {
  id: CAMPAIGN_ID,
  name: "phase0-reference-rater-a",
  owner: "nima@site",
  status: "open",
  question: QUESTION,
  grain: "stack",
  source: { selection: "phase0@1" },
  raters_per_item: 1,
  rater_policy: { raters: ["rater@site"], adjudicators: [] },
  adjudication: { when: "never", metric: "exact", threshold: 1 },
  closes_into: "none",
  lease_seconds: 900,
  counts: { items: { open: 250 }, assignments: { leased: 1 }, answers: 0 },
  items: [
    { id: ITEM_ID, campaign_id: CAMPAIGN_ID, position: 0, review_item_id: null, stack_id: STACK_ID, subject_id: null, session_day: null, key: `stack:${STACK_ID}`, input_derivative_ids: null, state: "open", round: 1, blind: true },
    { id: ITEM_ID + 1, campaign_id: CAMPAIGN_ID, position: 1, review_item_id: null, stack_id: STACK_ID + 1, subject_id: null, session_day: null, key: `stack:${STACK_ID + 1}`, input_derivative_ids: null, state: "open", round: 1, blind: true },
  ],
} as unknown as Campaign;

/**
 * A one-axis campaign as the first body part gold campaign asked it (record
 * 50): body part alone, six values. Its panel is short, so the pictures must
 * take the side's height from the page, not from the panel.
 */
export const AXIS_CAMPAIGN = {
  ...CAMPAIGN,
  name: "bodypart-gold",
  question: { kind: "axis", axis: "body_part", values: ["brain", "brain-neck", "neck", "spine", "chest", "other"], cant_tell: "cant_tell", unsure: true },
} as unknown as Campaign;

export function claimed(now = Date.now()): Claimed {
  return {
    assignment: { id: 77, campaign_id: CAMPAIGN_ID, item_id: ITEM_ID, principal: "rater@site", role: "rater", round: 1, state: "leased", created_at: new Date(now).toISOString(), leased_at: new Date(now).toISOString(), lease_until: new Date(now + 900_000).toISOString(), ended_at: null },
    item: (CAMPAIGN as unknown as { items: Claimed["item"][] }).items[0],
    held: false,
  } as unknown as Claimed;
}

/** A blind item's why door: the file in full, long text and all, and nothing of how NILS read it. */
export const WHY_BLIND = {
  stack: STACK_ID,
  item: ITEM_ID,
  pack: "mri",
  version: "0.9.0",
  detail: "quasi",
  blind: true,
  header: { repetition_time: 2300, echo_time: 2.98, inversion_time: 900, flip_angle: 9, image_type: ["ORIGINAL", "PRIMARY", "M", "ND", "NORM"], n_slices: 176 },
  texts: {
    series_description: "t1_mprage_sag_p2_iso_1.0mm_ND_research_protocol_repeat_after_motion_second_attempt_with_prescan_normalize",
    protocol_name: "t1_mprage_sag_p2_iso_1.0mm_ND_research_protocol_repeat_after_motion",
    sequence_name: "*tfl3d1_16ns",
    sequence_variant: "SK\\SP\\MP",
    scanning_sequence: "GR\\IR",
    scan_options: "IR\\PFP\\FS\\SAT1\\SAT2\\SAT3",
    image_type: "ORIGINAL\\PRIMARY\\M\\ND\\NORM\\FILTERED\\DIS3D\\MFSPLIT",
    mr_acquisition_type: "3D",
    body_part_examined: "HEAD",
    series_comments: "Repeated after motion; prescan normalize on; the operator noted a second attempt with the head coil re-seated",
    image_comments: "NORM FILTERED DIS3D",
    derivation_description: "Distortion correction 3D; prescan normalized",
    study_description: "RESEARCH^NEURO MS PROTOCOL LONG FORM WITH CONTRAST ARM",
    contrast_bolus_agent: "",
    angio_flag: "N",
  },
  physics: {
    repetition_time: 2300,
    echo_time: 2.98,
    inversion_time: 900,
    flip_angle: 9,
    echo_train_length: 1,
    pixel_bandwidth: 240,
    magnetic_field_strength: 3,
    manufacturer: "SIEMENS",
    manufacturer_model_name: "Prisma_fit",
    slice_thickness: 1,
    spacing_between_slices: 1,
    rows: 256,
    columns: 240,
    acquisition_matrix: [0, 256, 240, 0],
    pixel_spacing: [1, 1],
    orientation: "sagittal",
    n_slices: 176,
    n_instances: 176,
    number_of_averages: 1,
    imaged_nucleus: "1H",
  },
  header_door: `/api/campaigns/${CAMPAIGN_ID}/items/${ITEM_ID}/header`,
  pictures: { planes: true },
  suggested: null,
  worth: null,
};

/** The same item read in the open (not blind): the rules' lines and System 1's candidates beside the file. */
export const WHY_SEEN = {
  ...WHY_BLIND,
  blind: false,
  asked: {
    item: 4812,
    confidence: 0.61,
    agree: ["provenance", "construct", "base", "body_part", "post_contrast"],
    candidates: [0.46, 0.31, 0.14, 0.06].map((p, i) => ({
      values: { provenance: "RawRecon", technique: ["MPRAGE", "MEMPRAGE", "MPRAGE", "MP2RAGE"][i], modifier: [[], ["FatSat"], ["FatSat"], []][i], construct: [], base: "T1w", body_part: "brain", post_contrast: "not_given" },
      p,
    })),
  },
  axes: ASKED.map((axis) => ({
    axis,
    value: { provenance: "RawRecon", technique: "MPRAGE", modifier: [], construct: [], base: "T1w", body_part: "brain", post_contrast: "not_given" }[axis],
    confidence: 0.8,
    decided: { rule_set: axis, rule: `${axis}:first`, clause: 0, reads: { flags: [] }, header: { repetition_time: 2300 } },
    voted: [],
    s1: [{ value: "x", p: 0.5 }],
  })),
  worth: { confidence: 0.61, disagree: true },
};

// ---------------------------------------------------------------- verify mode (record 58 P1)

/** The proposal a verify item comes filled in with: every asked axis. */
export const PROPOSAL: Record<string, string | string[]> = { provenance: "RawRecon", technique: "MPRAGE", modifier: [], construct: [], base: "T1w", body_part: "brain", post_contrast: "not_given" };

/** What the campaign door says of the planted values: the share, the count, and that the list is still sealed. */
export const PLANTED = { share: 0.1, count: 25, opened: false };

/**
 * A verify item's reasons (record 58 P1 as amended 2026-12-12), as the why
 * door sends them per asked axis, every entry with the same eight parts: the
 * header facts the deciding clause read, the words it matched, the rule's
 * own sentence, the value's meaning (its first sentence, and the whole where
 * longer), someone's own words, and whether the pack's default gave the
 * value. One fact here (`acquisition_contrast`) names no line of the header
 * block. Every sentence is made up in the pack's manner.
 */
const MEANS_MPRAGE = "Magnetisation-prepared rapid gradient echo: a 3D inversion-prepared spoiled gradient echo.";
const MEANS_MEMPRAGE = "Multi-echo MPRAGE: an MPRAGE read out at several echoes, usually combined.";

/** A rule sentence with an exclusion after its first semicolon, as the pack's many are. */
export const RULE_MPRAGE = "an inversion-prepared 3D spoiled gradient echo named MPRAGE is an MPRAGE; never a plain spin echo, nor a gradient echo the header gives without an inversion";
/** What of it shows before the first semicolon. */
export const RULE_MPRAGE_SHORT = "an inversion-prepared 3D spoiled gradient echo named MPRAGE is an MPRAGE";

export const REASON_MPRAGE = {
  value: "MPRAGE",
  facts: [
    { key: "mr_acquisition_type", name: "MRAcquisitionType", value: "3D" },
    { key: "scanning_sequence", name: "ScanningSequence", value: "GR\\IR" },
    { key: "sequence_variant", name: "SequenceVariant", value: "SK\\SP\\MP" },
    { key: "inversion_time", name: "TI", value: "900" },
  ],
  words: ["mprage"],
  rule: RULE_MPRAGE,
  means: MEANS_MPRAGE,
  means_whole: `${MEANS_MPRAGE} The inversion before each readout train gives the grey and white matter contrast a T1-weighted volume is read for.`,
  said: null,
  default: false,
};

/** Side B's reason on the technique: someone's own words and the value's meaning, no facts and no rule. */
export const REASON_MEMPRAGE = {
  value: "MEMPRAGE",
  facts: [],
  words: [],
  rule: null,
  means: MEANS_MEMPRAGE,
  means_whole: `${MEANS_MEMPRAGE} The echoes are kept apart or averaged into one image.`,
  said: "A 3D gradient echo with an inversion pulse; the short echo time suggests several echoes were combined.",
  default: false,
};

/** A planted technique's reason: the axis's own facts and words, the sentence of a rule that sets the planted value, its meaning, no one's words. */
export const REASON_PLANTED = { ...REASON_MPRAGE, value: "MEMPRAGE", rule: "a multi-echo inversion-prepared 3D gradient echo is a multi-echo MPRAGE; never a single-echo readout", means: MEANS_MEMPRAGE, means_whole: REASON_MEMPRAGE.means_whole };

const NO_VALUE = "No value is given for this axis.";

export const REASONS_VERIFY = {
  provenance: [{ value: "RawRecon", facts: [], words: [], rule: null, means: "The scanner's ordinary reconstruction of what it acquired: most scans.", means_whole: null, said: null, default: true }],
  technique: [REASON_MPRAGE],
  modifier: [{ value: [], facts: [], words: [], rule: null, means: NO_VALUE, means_whole: null, said: null, default: true }],
  construct: [{ value: [], facts: [], words: [], rule: null, means: NO_VALUE, means_whole: null, said: null, default: true }],
  base: [
    {
      value: "T1w",
      facts: [
        { key: "scanning_sequence", name: "ScanningSequence", value: "GR\\IR" },
        { key: "inversion_time", name: "TI", value: "900" },
        { key: "repetition_time", name: "TR", value: "2300" },
        { key: "flip_angle", name: "FlipAngle", value: "9" },
        { key: "acquisition_contrast", name: "acquisition_contrast", value: "T1" },
      ],
      words: [],
      rule: "an inversion-prepared gradient echo inverted under 1,200 ms before excitation is T1-weighted",
      means: "T1-weighted.",
      means_whole: null,
      said: null,
      default: false,
    },
  ],
  body_part: [{ value: "brain", facts: [], words: ["HEAD"], rule: null, means: "The brain: the head above the skull base.", means_whole: null, said: "Whole head in view on the sagittal plane; nothing below the skull base.", default: false }],
  // an entry with nothing but its meaning
  post_contrast: [{ value: "not_given", facts: [], words: [], rule: null, means: "No contrast agent was given before the scan.", means_whole: null, said: null, default: false }],
};

/** A verify item's why door: the item read in the open, with the proposal on every asked axis and the reasons for it. */
export const WHY_VERIFY = { ...WHY_SEEN, suggested: PROPOSAL, reasons: REASONS_VERIFY };

/** The same, where two sources disagree on the technique: A and B, unlabelled, on that axis alone, each side with its own reason. */
export const WHY_VERIFY_AB = { ...WHY_VERIFY, ab: [{ technique: "MPRAGE" }, { technique: "MEMPRAGE" }], reasons: { ...REASONS_VERIFY, technique: [REASON_MPRAGE, REASON_MEMPRAGE] } };

/** A planted item: the technique's proposal replaced by a wrong value, whose reason is drawn as any other. */
export const WHY_VERIFY_PLANTED = { ...WHY_VERIFY, suggested: { ...PROPOSAL, technique: "MEMPRAGE" }, reasons: { ...REASONS_VERIFY, technique: [REASON_PLANTED] } };

/** Two readers' sign-in subjects, long codes as a provider gives them, and the account names the doors give beside them. Made up. */
export const READER_A = "7f3a9c2e-0b1d-4e6f-8a21-5c9d3e7b1a40";
export const READER_B = "c41d2b7a-9e30-4f58-b6a2-0d7e1f9c3b85";

/** The pace door of a verify campaign: each reader's row with the account's name. */
export const STATS_VERIFY = {
  campaign: CAMPAIGN_ID,
  blind: false,
  all: { answers: 300, timed: 300, median_seconds: 4.4, p90_seconds: 9.6 },
  raters: [
    { principal: READER_A, name: "Astrid", answers: 250, read: 250, batched: 0, amended: 1, timed: 250, median_seconds: 4.2, p90_seconds: 9.1, suggested: 250, changed: 19, share_changed: 0.076 },
    { principal: READER_B, name: "Bo", answers: 50, read: 50, batched: 0, amended: 0, timed: 50, median_seconds: 5.1, p90_seconds: 11.8, suggested: 50, changed: 6, share_changed: 0.12 },
  ],
};

const vItem = (i: number, state: string, a: string, b: string | null, settled: string) => ({
  id: ITEM_ID + i,
  campaign_id: CAMPAIGN_ID,
  position: i,
  review_item_id: null,
  stack_id: STACK_ID + i,
  subject_id: null,
  session_day: null,
  key: `stack:${STACK_ID + i}`,
  input_derivative_ids: null,
  state,
  round: 1,
  agreement: b === null ? null : a === b ? 1 : 0,
  metric: null,
  outcome: state === "agreed" || state === "resolved" ? { value: { ...PROPOSAL, technique: settled }, form: null, answers: [i * 2 + 1] } : null,
  decision_id: null,
  pick_id: null,
  resolved_at: state === "open" ? null : "2026-12-02T10:00:00Z",
  blind: false,
  adjudicated: false,
  answers: [
    { id: i * 2 + 1, rater: READER_A, role: "rater", round: 1, author_kind: "person", value: { ...PROPOSAL, technique: a }, form: null, derivative_id: null, why: null, unsure: false, answered_at: "2026-12-02T09:00:00Z" },
    ...(b === null ? [] : [{ id: i * 2 + 2, rater: READER_B, role: "rater", round: 1, author_kind: "person", value: { ...PROPOSAL, technique: b }, form: null, derivative_id: null, why: null, unsure: false, answered_at: "2026-12-02T09:30:00Z" }]),
  ],
});

/** The results door of a closed verify campaign: the agreement, the catch against the bar (under it), and the readers by name. */
export const RESULTS_VERIFY = {
  campaign: CAMPAIGN_ID,
  name: "audit-december",
  status: "closed",
  owner: "nima@site",
  closes_into: "none",
  closed_at: "2026-12-02T12:00:00Z",
  named: true,
  agreement: { items: 50, raters_per_item: 2, exact: 0.94, fleiss_kappa: 0.91, cohen_kappa: 0.91, unsure: 2, per_axis: { technique: { exact: 0.94, cant_tell: 0 } } },
  unsure: 2,
  settled: 250,
  adjudicated: 0,
  decisions: 0,
  picks: 0,
  raters: [
    { rater: READER_A, name: "Astrid", answers: 250, adjudications: 0, unsure: 2 },
    { rater: READER_B, name: "Bo", answers: 50, adjudications: 0, unsure: 0 },
  ],
  values: [
    { axis: "technique", value: "MPRAGE", answers: 180, settled: 150 },
    { axis: "technique", value: "MEMPRAGE", answers: 70, settled: 60 },
    { axis: "technique", value: "TSE", answers: 50, settled: 40 },
  ],
  count: 250,
  items: [vItem(0, "agreed", "MPRAGE", "MPRAGE", "MPRAGE"), vItem(1, "agreed", "MEMPRAGE", "MEMPRAGE", "MEMPRAGE"), vItem(2, "resolved", "TSE", null, "TSE")],
  catch: {
    planted: 25,
    caught: 21,
    rate: 0.84,
    bar: 0.9,
    per_rater: [
      { rater: READER_A, name: "Astrid", planted: 25, caught: 21, rate: 0.84 },
      { rater: READER_B, name: "Bo", planted: 5, caught: 5, rate: 1 },
    ],
  },
  below_bar: true,
};

/** The whole-header door's answer: many fields of one instance, direct identifiers left out. */
export const HEADER_DOC: HeaderDoc = {
  stack: STACK_ID,
  item: ITEM_ID,
  blind: true,
  detail: "quasi",
  instance: { instance_number: 88 },
  fields: [
    { level: "series", column: "series_description", keyword: "SeriesDescription", tag: "(0008,103E)", value: WHY_BLIND.texts.series_description },
    { level: "series", column: "protocol_name", keyword: "ProtocolName", tag: "(0018,1030)", value: WHY_BLIND.texts.protocol_name },
    { level: "series", column: "sequence_name", keyword: "SequenceName", tag: "(0018,0024)", value: "*tfl3d1_16ns" },
    { level: "instance", column: "image_type", keyword: "ImageType", tag: "(0008,0008)", value: ["ORIGINAL", "PRIMARY", "M", "ND", "NORM"] },
    { level: "series", column: "repetition_time", keyword: "RepetitionTime", tag: "(0018,0080)", value: 2300 },
    { level: "series", column: "echo_time", keyword: "EchoTime", tag: "(0018,0081)", value: 2.98 },
    { level: "series", column: "inversion_time", keyword: "InversionTime", tag: "(0018,0082)", value: 900 },
    { level: "series", column: "flip_angle", keyword: "FlipAngle", tag: "(0018,1314)", value: 9 },
    ...Array.from({ length: 60 }, (_, i) => ({ level: "instance", column: null, keyword: `PrivateField${i + 1}`, tag: `(0019,10${String(i + 10).padStart(2, "0")})`, value: `value ${i + 1}` })),
  ],
  left_out: { identifying: 7, below_detail: 3 },
};

/**
 * A derive door that carries the answer through a few of the pack's rules:
 * the directory type from the base, the role from the base and the
 * modifier, convertible and the disposition from the provenance, quality
 * from the image type (none here). An asked axis not given is can't tell.
 */
export function deriveOf(value: Record<string, unknown>): Record<string, string | string[] | null> {
  const base = value.base;
  const modifier = Array.isArray(value.modifier) ? value.modifier : [];
  const provenance = value.provenance;
  const known = (v: unknown) => v !== undefined && v !== "cant_tell";
  return {
    directory_type: !known(base) ? "cant_tell" : base === "DWI" ? "dwi" : base === "PWI" ? "perf" : "anat",
    disposition: !known(provenance) ? "cant_tell" : provenance === "Localizer" ? "scout" : provenance === "RawRecon" ? "acquisition" : "scanner_derived",
    convertible: provenance === "Localizer" ? "no" : "yes",
    role: !known(base) ? "cant_tell" : [...(base === "T1w" ? ["t1w"] : []), ...(modifier.includes("FLAIR") ? ["flair"] : [])],
    quality: [],
  };
}

/** What the fake engine was asked, for a test to read. */
export interface Asked {
  method: string;
  path: string;
  body: unknown;
}

/**
 * The engine's doors as a fetch, for the layout check's page and the
 * reader's tests. `derive` and `header` false answer 404, as an engine
 * before them; `why` false serves no text or physics.
 */
export function fakeEngine(opts: { derive?: boolean; header?: boolean; texts?: boolean; seen?: boolean; combos?: boolean; axis?: boolean; suggest?: string; hideHeader?: boolean; purpose?: string; verify?: boolean | "ab"; why?: object; closed?: boolean; log?: Asked[] } = {}): typeof fetch {
  const { derive = true, header = true, texts = true, combos = true, axis = false, suggest, hideHeader = false, purpose, verify = false, closed = false, log = [] } = opts;
  // a verify campaign's items are read in the open, the proposal first (record 58 P1)
  const seen = opts.seen || verify !== false;
  const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  return async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url, "http://desk.test");
    const path = url.pathname;
    const method = (init?.method ?? "GET").toUpperCase();
    const body = typeof init?.body === "string" ? (JSON.parse(init.body) as unknown) : null;
    log.push({ method, path, body });
    const c = `/api/campaigns/${CAMPAIGN_ID}`;
    const asked = axis ? AXIS_CAMPAIGN : CAMPAIGN;
    const shown = seen ? { ...asked, items: (asked as unknown as { items: object[] }).items.map((i) => ({ ...i, blind: false })) } : asked;
    // what the campaign says it shows beside each item, where the engine says it
    const said = suggest ? { ...shown, suggest } : shown;
    // a campaign made to show the pictures alone; its doors here still send the header, which the reader must not draw
    const campaign = hideHeader ? { ...said, hide_header: true } : said;
    // what the answers are for (record 55 D6, record 58 P1), and a verify campaign's planted values
    const made = verify ? { ...campaign, purpose: "verify", suggest: "rules", planted: PLANTED } : purpose ? { ...campaign, purpose } : campaign;
    const standing = closed ? { ...made, name: "audit-december", handle_id: null, created_at: "2026-12-01T09:00:00Z", status: "closed", closed_at: "2026-12-02T12:00:00Z", closed_by: "nima@site", counts: { items: { agreed: 250 }, assignments: {}, answers: 300 } } : made;
    if (method === "GET" && path === c) return json(200, standing);
    if (method === "GET" && path === `${c}/results`) return json(200, RESULTS_VERIFY);
    if (method === "GET" && path === `${c}/stats`) return json(200, STATS_VERIFY);
    if (method === "GET" && path === `${c}/answers`) return json(200, { campaign: CAMPAIGN_ID, count: 0, answers: [], blind: false });
    if (method === "GET" && path === "/api/label-sets") return json(200, { count: 0, label_sets: [] });
    if (method === "GET" && path === "/api/campaigns") return json(200, { count: 1, campaigns: [CAMPAIGN] });
    if (method === "POST" && path === `${c}/claim`) {
      const cl = claimed();
      return json(200, seen ? { ...cl, item: { ...cl.item, blind: false } } : cl);
    }
    if (method === "POST" && path.startsWith(`${c}/assignments/`) && path.endsWith("/renew")) return json(200, claimed().assignment);
    if (method === "POST" && path.startsWith(`${c}/assignments/`) && path.endsWith("/answer")) {
      const v = (body as { value?: Record<string, unknown> } | null)?.value ?? {};
      return json(200, { answer: 1, item: ITEM_ID, state: "agreed", adjudication: null, derived: deriveOf(v) });
    }
    if (method === "GET" && path === `${c}/items/${ITEM_ID}/why`) {
      // a why door of the test's own (a planted item, plain detail, an engine before the reasons)
      if (opts.why) return json(200, opts.why);
      if (verify) return json(200, verify === "ab" ? WHY_VERIFY_AB : WHY_VERIFY);
      if (seen) return json(200, WHY_SEEN);
      if (texts) return json(200, WHY_BLIND);
      const { texts: _t, physics: _p, header_door: _h, ...older } = WHY_BLIND;
      void _t;
      void _p;
      void _h;
      return json(200, older);
    }
    if (method === "GET" && path === `${c}/items/${ITEM_ID}/header`) return header ? json(200, HEADER_DOC) : json(404, { error: "no such door" });
    if (method === "GET" && path === `${c}/batches`) return json(200, { open: 2, sealed: 0, unsuggested: 0, groups: [] });
    if (method === "GET" && path === `${c}/combinations`) return combos ? json(200, COMBOS) : json(404, { error: "no such door" });
    if (method === "POST" && path === `${c}/items/${ITEM_ID}/derive`) return derive ? json(200, { derived: deriveOf((body as { value?: Record<string, unknown> } | null)?.value ?? {}) }) : json(404, { error: "no such door" });
    return json(404, { error: `no door ${method} ${path}` });
  };
}

/** The doors the fake engine lists, record 48's new ones among them where asked. */
export function doorsOf(opts: { derive?: boolean; header?: boolean; combos?: boolean; results?: boolean } = {}): string[] {
  const { derive = true, header = true, combos = true, results = false } = opts;
  return [
    // a campaign's results and pace (record 55, ruling 35 (d); record 48 R1), where a page asks for them
    ...(results ? ["GET /api/campaigns/{id}/results", "GET /api/campaigns/{id}/stats"] : []),
    "GET /api/campaigns",
    "GET /api/campaigns/{id}",
    "GET /api/campaigns/{id}/answers",
    "POST /api/campaigns/{id}/claim",
    "POST /api/campaigns/{id}/assignments/{assignment}/answer",
    "POST /api/campaigns/{id}/assignments/{assignment}/release",
    "POST /api/campaigns/{id}/assignments/{assignment}/renew",
    "GET /api/campaigns/{id}/items/{item}/why",
    ...(derive ? ["POST /api/campaigns/{id}/items/{item}/derive"] : []),
    ...(header ? ["GET /api/campaigns/{id}/items/{item}/header"] : []),
    ...(combos ? ["GET /api/campaigns/{id}/combinations"] : []),
    // after the first gold campaign (record 50): one's own answers and their correction, a button in the reader's head
    "GET /api/campaigns/{id}/mine",
    "POST /api/campaigns/{id}/answers/{answer}/amend",
  ];
}
