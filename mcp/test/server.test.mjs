// End-to-end: start the server over stdio against the example library and call its tools.
import assert from "node:assert/strict";
import { cpSync, existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { after, before, test } from "node:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const here = new URL(".", import.meta.url).pathname;
const LIB = resolve(here, "../../examples/minimal-library");
const entry = process.env.PTF_MCP_ENTRY || resolve(here, "../src/server.mjs");
const learnerDir = mkdtempSync(join(tmpdir(), "ptf-learner-"));
const workspaceDir = mkdtempSync(join(tmpdir(), "ptf-workspace-"));
let client;

before(async () => {
  client = new Client({ name: "test", version: "0" });
  await client.connect(new StdioClientTransport({
    command: process.execPath, args: [entry], stderr: "ignore",
    env: { ...process.env, PTF_LIBRARY: LIB, PTF_LEARNER: learnerDir, PTF_WORKSPACE: workspaceDir },
  }));
});
after(() => client?.close());

const json = (r) => JSON.parse(r.content[0].text);

test("lists tools with the UI link on show_simulator", async () => {
  const { tools } = await client.listTools();
  const show = tools.find((t) => t.name === "show_simulator");
  assert.equal(show._meta.ui.resourceUri, "ui://ptf/player.html");
  assert.deepEqual(tools.find((t) => t.name === "ptf_record_event")._meta.ui.visibility, ["app"]);
});

test("serves the player as an MCP App resource with the host runtime inlined", async () => {
  const r = await client.readResource({ uri: "ui://ptf/player.html" });
  assert.equal(r.contents[0].mimeType, "text/html;profile=mcp-app");
  assert.match(r.contents[0].text, /PTFHost/);
  assert.doesNotMatch(r.contents[0].text, /PTF_HOST_RUNTIME/);
});

test("lists, searches and reads library content", async () => {
  const o = json(await client.callTool({ name: "list_library", arguments: {} }));
  assert.equal(o.bundles[0].id, "demo");
  assert.ok(o.simulators.some((s) => s.id === "ptf:sim/counter"));
  const hits = json(await client.callTool({ name: "search_library", arguments: { query: "count" } }));
  assert.ok(hits.length > 0);
  const el = o.bundles[0].elements[0].id;
  const md = (await client.callTool({ name: "get_element", arguments: { id: el } })).content[0].text;
  assert.match(md, /# Core/);
  const el0 = o.bundles[0].elements[0];
  assert.equal(el0.objectives.length, 2);
  assert.match(el0.simulators[0].use_when, /apples/);
});

test("show_simulator returns launch data and inlined, verified HTML", async () => {
  const r = await client.callTool({ name: "show_simulator", arguments: { sim: "counter" } });
  assert.ok(!r.isError, r.content[0].text);
  assert.equal(r.structuredContent.sim.id, "ptf:sim/counter");
  assert.match(r._meta["ptf/html"], /PTF\.connect/);
  assert.doesNotMatch(r._meta["ptf/html"], /src="ptf-sim\.js"/);
  const bad = await client.callTool({ name: "show_simulator", arguments: { sim: "nope" } });
  assert.ok(bad.isError);
});

test("reads code labs and copies them into the workspace without overwriting", async () => {
  const o = json(await client.callTool({ name: "list_library", arguments: {} }));
  assert.ok(o.code_labs.some((l) => l.id === "ptf:code/counting"));
  const lab = json(await client.callTool({ name: "get_code_lab", arguments: { lab: "ptf:code/counting@^1.0.0", step: "count" } }));
  assert.equal(lab.steps.length, 2);
  assert.match(lab.source.text, /counted to/);
  const copied = json(await client.callTool({ name: "copy_code_lab", arguments: { lab: "counting", element: "ptf:el/demo/counting" } }));
  assert.equal(copied.path, join(workspaceDir, "counting"));
  assert.ok(existsSync(join(copied.path, "steps/01_count.py")));
  const again = await client.callTool({ name: "copy_code_lab", arguments: { lab: "counting" } });
  assert.ok(again.isError);
  assert.match(again.content[0].text, /already exists/);
});

test("show_question serves library questions and validates ad-hoc ones", async () => {
  const { tools } = await client.listTools();
  assert.equal(tools.find((t) => t.name === "show_question")._meta.ui.resourceUri, "ui://ptf/quiz.html");
  const quiz = await client.readResource({ uri: "ui://ptf/quiz.html" });
  assert.equal(quiz.contents[0].mimeType, "text/html;profile=mcp-app");

  const r = await client.callTool({ name: "show_question", arguments: { element: "ptf:el/demo/counting", question_id: "q2" } });
  assert.ok(!r.isError, r.content[0].text);
  assert.equal(r.structuredContent.question.kind, "multiple_choice");
  assert.equal(r.structuredContent.object, "ptf:el/demo/counting#q2");

  const guess = await client.callTool({ name: "show_question", arguments: { element: "ptf:el/demo/counting", question_id: "q1" } });
  assert.ok(!guess.isError, guess.content[0].text);
  assert.equal(guess.structuredContent.question.kind, "guess_next");
  assert.match(guess.content[0].text, /The card checks the answer.*records it as ptf:el\/demo\/counting#q1/);
  for (const kind of ["cloze", "ordering", "estimate_number", "guess_next", "calculation_steps"])
    assert.match(tools.find((t) => t.name === "show_question").description, new RegExp(kind));
  const missing = await client.callTool({ name: "show_question", arguments: { element: "ptf:el/demo/counting", question_id: "nope" } });
  assert.match(missing.content[0].text, /q1 \(guess_next\), q2 \(multiple_choice\)/);

  const own = await client.callTool({ name: "show_question", arguments: { question: { kind: "free_text", id: "why", level: "child",
    question: "Why do we count?", rubric: ["Mentions how many"], explanation: "To know how many things there are." } } });
  assert.ok(!own.isError, own.content[0].text);
  assert.match(own.content[0].text, /Rubric:\n- Mentions how many/);
  assert.equal(own.structuredContent.object, null);

  // A tutor's own question for an element names the element's objectives, so its answer counts as evidence (2026-12-05).
  const mc = { kind: "multiple_choice", id: "own", level: "child", question: "After 2?", explanation: "One more.",
    options: [{ text: "3", correct: true, feedback: "Yes." }, { text: "4", correct: false, feedback: "No." }, { text: "2", correct: false, feedback: "No." }] };
  const noObj = await client.callTool({ name: "show_question", arguments: { element: "ptf:el/demo/counting", question: mc } });
  assert.ok(noObj.isError);
  assert.match(noObj.content[0].text, /Name the objectives your question checks \(objectives: one or more of count, next-one\)/);
  const wrongObj = await client.callTool({ name: "show_question", arguments: { element: "ptf:el/demo/counting", question: { ...mc, objectives: ["nope"] } } });
  assert.ok(wrongObj.isError);
  assert.match(wrongObj.content[0].text, /has no objective nope/);
  const warm = await client.callTool({ name: "show_question", arguments: { element: "ptf:el/demo/counting", question: { ...mc, purpose: "warmup" } } });
  assert.ok(!warm.isError, warm.content[0].text);
  const withObj = await client.callTool({ name: "show_question", arguments: { element: "ptf:el/demo/counting", question: { ...mc, objectives: ["next-one"] } } });
  assert.ok(!withObj.isError, withObj.content[0].text);
  assert.equal(withObj.structuredContent.object, "ptf:el/demo/counting#own");

  const bad = await client.callTool({ name: "show_question", arguments: { question: { kind: "multiple_choice", id: "x", level: "child",
    question: "?", options: [{ text: "a", correct: false, feedback: "f" }], explanation: "e" } } });
  assert.ok(bad.isError);
  assert.match(bad.content[0].text, /Not a valid PTF question block: \/options/);
});

test("records events and mastery in the learner record", async () => {
  await client.callTool({ name: "update_learner_profile", arguments: { preferred_lang: "de", interests: ["LLMs"] } });
  await client.callTool({ name: "ptf_record_event", arguments: { verb: "answered", object: "ptf:sim/counter@1.0.0#count",
    element: "ptf:el/demo/counting", result: { correct: true } } });
  const r = json(await client.callTool({ name: "record_progress", arguments: { verb: "answered",
    object: "ptf:el/demo/counting#q1", result: { correct: false, misconception: "off-by-one" } } }));
  assert.deepEqual(r.mastery.suspected_misconceptions, ["off-by-one"], "one wrong answer only suspects a misconception");
  assert.deepEqual(r.mastery.open_misconceptions, []);
  const again = json(await client.callTool({ name: "record_progress", arguments: { verb: "answered",
    object: "ptf:el/demo/counting#q1", result: { correct: false, misconception: "off-by-one" } } }));
  assert.deepEqual(again.mastery.open_misconceptions, ["off-by-one"], "the second wrong answer opens it");
  assert.deepEqual(again.mastery.suspected_misconceptions, []);
  assert.equal(again.mastery.stability_days, 1, "a wrong answer brings the element back after a day");
  const l = json(await client.callTool({ name: "get_learner", arguments: {} }));
  assert.equal(l.profile.preferred_lang, "de");
  assert.equal(l.mastery, undefined, "the overview stays small");
  const detail = json(await client.callTool({ name: "get_learner", arguments: { course: "ptf:el/demo/counting" } }));
  assert.equal(detail.recent_events.length, 3);
  assert.ok(existsSync(join(learnerDir, "events.jsonl")));
  assert.match(readFileSync(join(learnerDir, "profile.md"), "utf8"), /^---\ntype: Learner Profile/);
});

test("records a prior-knowledge placement with an early first review", async () => {
  const el = "ptf:el/demo/placement";
  const r = json(await client.callTool({ name: "record_progress", arguments: { verb: "assessed", object: el, level: "highschool",
    result: { score: 0.9 } } }));
  assert.equal(r.mastery.mastery, 1, "right after an answer the estimate is the full retrievability");
  assert.equal(r.mastery.interval_days, 3);
  assert.deepEqual(r.mastery.completed, [], "a placement score alone completes nothing");
  const after = json(await client.callTool({ name: "record_progress", arguments: { verb: "answered", object: `${el}#q1`,
    result: { correct: true } } }));
  assert.equal(after.mastery.stability_days, 7.5, "a correct answer without help grows the stability by 2.5");
  assert.equal(after.mastery.interval_days, 8);
  const hinted = json(await client.callTool({ name: "record_progress", arguments: { verb: "answered", object: `${el}#q1`,
    result: { correct: true, assistance: "hint" } } }));
  assert.equal(hinted.mastery.stability_days, 11.25, "after a hint it grows by 1.5");
  const shown = json(await client.callTool({ name: "record_progress", arguments: { verb: "answered", object: `${el}#q1`,
    result: { correct: true, assistance: "solution" } } }));
  assert.equal(shown.mastery.stability_days, 11.25, "an answer after the solution changes nothing");
});

test("an answer given after the solution was shown is no evidence for a completion", async () => {
  const el = "ptf:el/demo/solution-shown";
  await client.callTool({ name: "record_progress", arguments: { verb: "answered", object: `${el}#q1`, level: "child",
    result: { correct: true, assistance: "solution" } } });
  const r = await client.callTool({ name: "record_progress", arguments: { verb: "completed", object: el, level: "child" } });
  assert.ok(r.isError);
  assert.match(r.content[0].text, /without the solution shown first/);
  await client.callTool({ name: "record_progress", arguments: { verb: "answered", object: `${el}#q2`, level: "child", result: { correct: true } } });
  const ok = json(await client.callTool({ name: "record_progress", arguments: { verb: "completed", object: el, level: "child" } }));
  assert.deepEqual(ok.mastery.completed.map((c) => c.level), ["child"]);
});

test("keeps explanation preferences on partial updates", async () => {
  await client.callTool({ name: "update_learner_profile", arguments: { style: { pace: "fast", explain: { start_with: "example", length: "short" } } } });
  const p = json(await client.callTool({ name: "update_learner_profile", arguments: { style: { explain: { simulators: "rarely" } } } }));
  assert.deepEqual(p.style, { pace: "fast", explain: { start_with: "example", length: "short", simulators: "rarely" } });
});

test("reports completed simulator stations so the tutor does not restart them", async () => {
  await client.callTool({ name: "ptf_record_event", arguments: { verb: "station_completed", object: "ptf:sim/counter@1.0.0#count",
    element: "ptf:el/demo/counting" } });
  const early = await client.callTool({ name: "record_progress", arguments: { verb: "completed", object: "ptf:el/demo/counting", level: "child" } });
  assert.ok(early.isError);
  assert.match(early.content[0].text, /Not completed: .*Ask a check question/);
  const ans = json(await client.callTool({ name: "record_progress", arguments: { verb: "answered", object: "ptf:el/demo/counting#q2",
    level: "child", result: { correct: true } } }));
  assert.deepEqual(ans.event.result.objectives, ["count", "next-one"], "objectives come from the question block");
  const done = json(await client.callTool({ name: "record_progress", arguments: { verb: "completed", object: "ptf:el/demo/counting", level: "child" } }));
  assert.deepEqual(done.event.result.evidence, [ans.event.id]);
  assert.equal(done.event.context.version, "0.6.1");
  assert.equal(done.event.context.catalog, "org.example.minimal-library");
  await client.callTool({ name: "record_progress", arguments: { verb: "deeper", object: "ptf:el/demo/counting", level: "highschool" } });
  const l = json(await client.callTool({ name: "get_learner", arguments: { course: "ptf:path/demo/count-to-ten" } }));
  assert.deepEqual(l.simulators["ptf:sim/counter"].stations_completed, ["count"]);
  assert.equal(l.steps[0].done, true);
  assert.deepEqual(l.steps[0].completed, ["child"], "going deeper does not move the completion");
  assert.equal(l.steps[0].target_level, "highschool");
  const r = await client.callTool({ name: "show_simulator", arguments: { sim: "counter", station: "count", element: "ptf:el/demo/counting" } });
  assert.match(r.content[0].text, /already completed station\(s\) count of this simulator, including count: offer a short recap/);
});

test("starts a course with consent, keeps notes and orders the overview by course", async () => {
  const path = "ptf:path/demo/count-to-ten";
  await client.callTool({ name: "record_progress", arguments: { verb: "started", object: path } });
  await client.callTool({ name: "record_progress", arguments: { verb: "consented", object: path,
    result: { with: "org.example.minimal-library", areas: ["progress", "answers"], required: false } } });
  await client.callTool({ name: "record_progress", arguments: { verb: "answered", object: "ptf:el/demo/counting#q3", path,
    result: { correct: true }, note: "Counted across ten without help.", keep: "Ten is one more than nine, like the last finger." } });
  const o = json(await client.callTool({ name: "get_learner", arguments: {} }));
  const c = o.courses.find((x) => x.path === path);
  assert.equal(c.status, "completed", "its only step was completed above");
  assert.equal(c.last_note, "Counted across ten without help.");
  assert.ok(Array.isArray(o.reviews_due) && o.reviews_due.length <= 10);
  const d = json(await client.callTool({ name: "get_learner", arguments: { course: path } }));
  assert.deepEqual(d.sharing, [{ with: "org.example.minimal-library", areas: ["progress", "answers"], required: false }]);
  await client.callTool({ name: "record_progress", arguments: { verb: "withdrew", object: path,
    result: { with: "org.example.minimal-library", areas: ["answers"] } } });
  const w = json(await client.callTool({ name: "get_learner", arguments: { course: path } }));
  assert.deepEqual(w.sharing, [{ with: "org.example.minimal-library", areas: ["progress"], required: false }]);
  assert.match(d.steps[0].keep, /last finger/);
  const recap = json(await client.callTool({ name: "record_progress", arguments: { verb: "assessed", object: "ptf:el/demo/counting", path,
    result: { score: 0.4 }, context_reason: "recap" } }));
  assert.equal(recap.event.context.reason, "recap");
  await client.callTool({ name: "record_progress", arguments: { verb: "left", object: path } });
  const after = json(await client.callTool({ name: "get_learner", arguments: {} }));
  assert.equal(after.courses.find((x) => x.path === path).status, "left");
});

test("self-reports such as understood never change mastery", async () => {
  const el = "ptf:el/demo/self-report";
  const r = json(await client.callTool({ name: "record_progress", arguments: { verb: "understood", object: el } }));
  assert.equal(r.mastery?.mastery ?? 0, 0);
  const a = json(await client.callTool({ name: "record_progress", arguments: { verb: "answered", object: `${el}#q1`, result: { correct: true } } }));
  assert.ok(a.mastery.mastery > 0);
});

test("offers the tutor prompt", async () => {
  const p = await client.getPrompt({ name: "ptf-tutor", arguments: { goal: "Zählen" } });
  assert.match(p.messages[0].content.text, /Evidence, not claims/);
  assert.match(p.messages[0].content.text, /Answer the learner first/);
});

test("show_figure serves the checked SVG, its description and step captions", async () => {
  const card = await client.readResource({ uri: "ui://ptf/figure.html" });
  assert.match(card.contents[0].text, /svg\[data-ptf-figure\] \.s-ink/);
  assert.doesNotMatch(card.contents[0].text, /PTF_FIGURE_CSS/);
  const { tools } = await client.listTools();
  assert.equal(tools.find((t) => t.name === "show_figure")._meta.ui.resourceUri, "ui://ptf/figure.html");

  const r = await client.callTool({ name: "show_figure", arguments: { element: "ptf:el/demo/counting", figure: "count-apples", lang: "en" } });
  assert.ok(!r.isError, r.content[0].text);
  assert.match(r.content[0].text, /What it shows: Three apples in a row/);
  assert.match(r.content[0].text, /3\. One more apple/);
  assert.equal(r.structuredContent.figure.steps.length, 3);
  assert.equal(r.structuredContent.object, "ptf:el/demo/counting#figure:count-apples");
  assert.match(r._meta["ptf/svg"], /^<svg[^>]+data-ptf-figure="1"/);

  const de = await client.callTool({ name: "show_figure", arguments: { element: "ptf:el/demo/counting", figure: "count-apples", lang: "de-AT" } });
  assert.equal(de.structuredContent.figure.lang, "de");
  assert.match(de.structuredContent.figure.title, /Äpfel zählen/);
  const fr = await client.callTool({ name: "show_figure", arguments: { element: "ptf:el/demo/counting", figure: "count-apples", lang: "fr" } });
  assert.equal(fr.structuredContent.figure.lang, "en");

  const missing = await client.callTool({ name: "show_figure", arguments: { element: "ptf:el/demo/counting", figure: "nope" } });
  assert.ok(missing.isError);
  assert.match(missing.content[0].text, /has no figure nope\. Figures: count-apples/);
  const src = await client.callTool({ name: "ptf_figure_source", arguments: { element: "ptf:el/demo/counting", figure: "count-apples" } });
  assert.match(src.structuredContent.svg, /<title id="count-apples-t">/);
});

test("show_question plays the media of a listening set and keeps the transcript out of structuredContent", async () => {
  const r = await client.callTool({ name: "show_question", arguments: { element: "ptf:el/demo/counting", question_ids: ["q5", "q6"] } });
  assert.ok(!r.isError, r.content[0].text);
  const sc = r.structuredContent;
  assert.deepEqual(sc.questions.map((q) => q.id), ["q5", "q6"]);
  assert.deepEqual(sc.objects, { q5: "ptf:el/demo/counting#q5", q6: "ptf:el/demo/counting#q6" });
  assert.equal(sc.media.id, "sam-apples");
  assert.equal(sc.media.plays, 2);
  assert.equal(sc.media.mime, "audio/mpeg");
  assert.equal(sc.media.url, null);
  assert.ok(!JSON.stringify(sc).includes("Sam is hungry"), "transcript is not in structuredContent");
  assert.match(r._meta["ptf/transcript"], /His sister brings two more apples/);
  assert.match(r.content[0].text, /play it 2 time\(s\)/);
  assert.match(r.content[0].text, /for you only: do not read it out/);
  assert.match(r.content[0].text, /arrives once all of them are answered/);

  const mixed = await client.callTool({ name: "show_question", arguments: { element: "ptf:el/demo/counting", question_ids: ["q2", "q5"] } });
  assert.ok(mixed.isError);
  assert.match(mixed.content[0].text, /must share the same media/);

  const src = await client.callTool({ name: "ptf_media_source", arguments: { element: "ptf:el/demo/counting", media: "sam-apples" } });
  assert.ok(!src.isError, src.content[0].text);
  assert.equal(src.structuredContent.mime, "audio/mpeg");
  assert.equal(Buffer.from(src.structuredContent.data, "base64").length, 73053);

  const play = await client.callTool({ name: "show_media", arguments: { element: "ptf:el/demo/counting", media: "sam-apples" } });
  assert.ok(!play.isError, play.content[0].text);
  assert.equal(play.structuredContent.object, "ptf:el/demo/counting#media:sam-apples");
  assert.equal(play.structuredContent.level, "child");
  const none = await client.callTool({ name: "show_media", arguments: { element: "ptf:el/demo/counting", media: "nope" } });
  assert.match(none.content[0].text, /no media nope\. Media: sam-apples/);
});

// Terms before guesses and levels that hold (2026-12-04): a second server on a copy of the example whose simulator
// lists terms and supports two levels.
test("show_simulator returns the simulator's terms, resolves the level and lets it win over saved state", async () => {
  const lib = join(mkdtempSync(join(tmpdir(), "ptf-terms-")), "lib");
  cpSync(LIB, lib, { recursive: true });
  const simJson = join(lib, "sims/counter/1.0.0/sim.json");
  const m = JSON.parse(readFileSync(simJson, "utf8"));
  Object.assign(m, { levels: ["child", "highschool"], terms: [{ ui: "step size", means: "learning rate", stations: ["count"], note: "too large overshoots" }] });
  writeFileSync(simJson, JSON.stringify(m, null, 2));
  const c = new Client({ name: "test", version: "0" });
  await c.connect(new StdioClientTransport({ command: process.execPath, args: [entry], stderr: "ignore",
    env: { ...process.env, PTF_LIBRARY: lib, PTF_LEARNER: mkdtempSync(join(tmpdir(), "ptf-learner-")), PTF_WORKSPACE: workspaceDir } }));
  try {
    const md = (await c.callTool({ name: "get_element", arguments: { id: "ptf:el/demo/counting" } })).content[0].text;
    assert.match(md, /# Simulator terms[\s\S]*ptf:sim\/counter, station count:\n- "step size" = learning rate: too large overshoots/);
    await c.callTool({ name: "ptf_save_state", arguments: { sim: "ptf:sim/counter", state: { level: "child", n: 3 } } });
    await c.callTool({ name: "update_learner_profile", arguments: { style: { default_level: "child" } } });
    let r = await c.callTool({ name: "show_simulator", arguments: { sim: "counter", station: "count", element: "ptf:el/demo/counting" } });
    assert.equal(r.structuredContent.level, "child");
    assert.match(r.content[0].text, /at level child \(from the profile default_level\)/);
    assert.deepEqual(r.structuredContent.sim.terms[0].ui, "step size");
    assert.match(r.content[0].text, /Terms on screen in count[\s\S]*- "step size" = learning rate: too large overshoots/);
    // A level for the course beats the profile default; an explicit level beats both and the saved state.
    await c.callTool({ name: "record_progress", arguments: { verb: "level_changed", object: "ptf:path/demo/count-to-ten", level: "highschool" } });
    r = await c.callTool({ name: "show_simulator", arguments: { sim: "counter", element: "ptf:el/demo/counting" } });
    assert.equal(r.structuredContent.level, "highschool");
    assert.match(r.content[0].text, /from the course ptf:path\/demo\/count-to-ten/);
    assert.equal(r.structuredContent.state.level, "highschool", "the resolved level replaces the level saved in the state");
    assert.equal(r.structuredContent.state.n, 3);
    const course = json(await c.callTool({ name: "get_learner", arguments: { course: "ptf:path/demo/count-to-ten" } }));
    assert.equal(course.target_level, "highschool");
    r = await c.callTool({ name: "show_simulator", arguments: { sim: "counter", level: "child", element: "ptf:el/demo/counting" } });
    assert.equal(r.structuredContent.state.level, "child");
  } finally { await c.close(); }
});

test("show_question lays a translation over an element question and keeps its answer key", async () => {
  await client.callTool({ name: "update_learner_profile", arguments: { preferred_lang: "de" } });
  const en = await client.callTool({ name: "show_question", arguments: { element: "ptf:el/demo/counting", question_id: "q2" } });
  assert.match(en.content[0].text, /The card is in en, but the learner prefers de/);
  const q = en.structuredContent.question;
  const r = await client.callTool({ name: "show_question", arguments: { element: "ptf:el/demo/counting", question_id: "q2", lang: "de",
    translations: { q2: { question: "Frage auf Deutsch?", options: q.options.map((o, i) => ({ text: `Option ${i}`, feedback: `Rückmeldung ${i}` })),
      explanation: "Erklärung." } } } });
  assert.ok(!r.isError, r.content[0].text);
  const t = r.structuredContent.question;
  assert.equal(r.structuredContent.lang, "de");
  assert.equal(t.question, "Frage auf Deutsch?");
  assert.deepEqual(t.options.map((o) => o.correct), q.options.map((o) => o.correct), "answer key stays the element's");
  assert.deepEqual(t.objectives, q.objectives);
  assert.equal(r.structuredContent.object, "ptf:el/demo/counting#q2", "the answer still counts for the element");
  assert.doesNotMatch(r.content[0].text, /but the learner prefers/);
  const bad = await client.callTool({ name: "show_question", arguments: { element: "ptf:el/demo/counting", question_id: "q2", lang: "de",
    translations: { q2: { options: [{ text: "nur eine" }] } } } });
  assert.ok(bad.isError);
  assert.match(bad.content[0].text, /options needs \d+ entries, got 1/);
  await client.callTool({ name: "update_learner_profile", arguments: { preferred_lang: "en" } });
});

test("a simulator's level_changed never sets the element's level; a correct answer clears the misconceptions it refutes", async () => {
  const el = "ptf:el/demo/counting";
  const before = json(await client.callTool({ name: "get_learner", arguments: { course: el } }));
  await client.callTool({ name: "ptf_record_event", arguments: { verb: "level_changed", object: "ptf:sim/counter@1.0.0#count", level: "expert", element: el } });
  const after = json(await client.callTool({ name: "get_learner", arguments: { course: el } }));
  assert.equal(after.mastery.target_level, before.mastery.target_level);
  assert.notEqual(after.mastery.target_level, "expert");
  for (let i = 0; i < 2; i++) {
    await client.callTool({ name: "record_progress", arguments: { verb: "answered", object: `${el}#q2`, level: "child",
      result: { correct: false, misconception: "counting-skips" } } });
  }
  const open = json(await client.callTool({ name: "get_learner", arguments: { course: el } }));
  const mis = (x) => [...(x.mastery.open_misconceptions ?? []), ...(x.mastery.suspected_misconceptions ?? [])];
  assert.ok(mis(open).includes("counting-skips"), JSON.stringify(open).slice(0, 400));
  const ans = json(await client.callTool({ name: "record_progress", arguments: { verb: "answered", object: `${el}#q2`, level: "child",
    result: { correct: true } } }));
  assert.deepEqual(ans.event.result.refuted, ["counting-skips"], "refuted comes from the question block");
  const cleared = json(await client.callTool({ name: "get_learner", arguments: { course: el } }));
  assert.ok(!mis(cleared).includes("counting-skips"));
});

test("show_question marks the tutor's own question with its lang and accepts a plain string translation", async () => {
  const own = await client.callTool({ name: "show_question", arguments: { question: { kind: "multiple_choice", id: "own-de", purpose: "warmup",
    level: "child", lang: "de", question: "Welche Zahl kommt nach 7?", explanation: "Nach 7 kommt 8.",
    options: [{ text: "8", correct: true, feedback: "Ja." }, { text: "9", correct: false, feedback: "Nein." }, { text: "6", correct: false, feedback: "Nein." }] } } });
  assert.ok(!own.isError, own.content[0].text);
  assert.equal(own.structuredContent.lang, "de");
  const tr = await client.callTool({ name: "show_question", arguments: { element: "ptf:el/demo/counting", question_id: "q2", lang: "de",
    translations: { q2: "Welche Zahl kommt nach sieben?" } } });
  assert.ok(!tr.isError, tr.content[0].text);
  assert.equal(tr.structuredContent.question.question, "Welche Zahl kommt nach sieben?");
});
