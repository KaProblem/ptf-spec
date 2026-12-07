# Personal Tutor Format (PTF)

**Version 0.1 (draft)**

PTF is an open format for **learning content that an AI tutor teaches from**.
The content says what a learner should be able to do and gives the tutor the
facts, misconceptions, questions and simulators to get there. The tutor turns
it into a conversation for one learner. The content is open, the explanation
is personal: that is the "Personal" in the name.

PTF is a **profile of the [Open Knowledge Format (OKF) v0.2](https://github.com/GoogleCloudPlatform/knowledge-catalog/blob/main/okf/SPEC.md)**:
every PTF bundle is a valid OKF bundle, a directory of Markdown files with
YAML frontmatter. PTF fixes a few `type` values, fields and headings, and adds
question blocks, figures, simulators and code labs.

| Document | Defines |
| --- | --- |
| SPEC.md (this file) | Bundles, learning elements, levels, questions, figures, media, paths, IDs, versioning |
| [PEDAGOGY.md](PEDAGOGY.md) | How a tutor teaches: the learning atmosphere PTF is built for |
| [SIMULATOR-SPEC.md](SIMULATOR-SPEC.md) | Simulator packages, the host contract, security |
| [CODE-SPEC.md](CODE-SPEC.md) | Code labs: runnable code the learner builds on locally |
| [LEARNER-RECORD.md](LEARNER-RECORD.md) | What a host does with a learner's profile and progress |
| [CATALOG.md](CATALOG.md) | How a library publishes its packages to hosts |
| [CONTENT-POLICY.md](CONTENT-POLICY.md) | What shared libraries accept and how contributions are reviewed |
| [schemas/](schemas/) | JSON Schemas for everything machine-checkable |

MUST, SHOULD and MAY are used as in RFC 2119.

PTF is more than a file format; the documents cover four layers, and an
implementation may adopt them one by one:

| Layer | Says | Documents |
| --- | --- | --- |
| Content format | What authors write and tools check | SPEC.md, SIMULATOR-SPEC.md §1 to §3 and §6 to §8, CODE-SPEC.md §1 to §4, §6, §7, schemas |
| Host behaviour | What software that presents content must do | SIMULATOR-SPEC.md §4 and §5, CODE-SPEC.md §5, LEARNER-RECORD.md, CATALOG.md |
| Tutor behaviour | How the model teaches | PEDAGOGY.md, SPEC.md §6.7 |
| Library rules | What a shared library accepts | CONTENT-POLICY.md |

Operations are named after the tools of the reference host (the MCP server
in `mcp/`); other hosts MAY name them differently. A host gives the tutor
PEDAGOGY.md, or its own text with the same rules, before teaching starts
(the MCP server ships it as the tutor skill; a remote host can serve it through a tool).

---

## 0. Why PTF

A language model is a patient tutor: it explains the same thing ten times in
ten ways and never tires. Left alone it has two weaknesses. Every learner has
to tell it again *how* to teach, and nothing grounds *what* it teaches: which
facts must be right, which mistakes learners usually make, which exercise or
simulation is known to work, what comes first and what a topic requires.

PTF closes both gaps. PEDAGOGY.md fixes the teaching method once, from
well-replicated learning research, so the learner does not have to prompt it.
The content gives the tutor reviewed material to stand on: objectives, key
facts, misconceptions, checked questions, figures, simulators, paths and
prerequisites. An author who writes to the format gets a course that any PTF
host can teach, and a learner who sees "PTF" on a course can expect:

1. **It is about you.** The tutor asks what you already know, never
   re-teaches it, explains at your depth and in a different way when the
   first one did not work.
2. **You know where you are going**: what a course and each step are about
   and what you will be able to do afterwards.
3. **You think before you are told**, with words that were explained first.
4. **The facts and numbers are checked**, and each file says who wrote it
   and whether a person has reviewed it.
5. **Done means shown.** A step counts when you answered correctly, not
   when you clicked through or said "got it"; and what you learned comes
   back in short reviews.
6. **You decide and you own the record**: skip, stop, go deeper; your
   progress is yours to see, export and delete, and is shared only when you
   agree.

---

## 1. Design goals

1. **Goals and material, not a script.** Content fixes *what* is learned;
   the tutor decides *how* for each learner (§6.7). Ready-made texts,
   questions and simulators are offers.
2. **Plain files.** Readable without tools, diffable in Git, portable.
3. **Agent-written, checked, review status visible.** Every file says who
   generated it and whether a person has reviewed it (from OKF). Automated
   checks gate what is shared; `status` says how far a file has come (§6.1),
   and hosts SHOULD show it to the learner.
4. **Self-contained.** Learner-facing content never assumes the learner has
   seen its sources (a video, a paper). Sources are grounding only.
5. **Reproducible interactivity.** Simulators and code labs are immutable,
   versioned packages referred to by ID and version range.
6. **The learner owns their data.** Progress stays with the learner's host
   unless a course says otherwise and the learner agrees (LEARNER-RECORD.md).

PTF does not prescribe a runtime or an LMS: it says what hosts and tutors
must do, not how they are built. It does not replace assessment standards
such as IMS QTI; its question blocks are small and convertible.

---

## 2. Terminology

| Term | Meaning |
| --- | --- |
| Library | A collection of bundles, simulators and code labs, usually one Git repository. |
| Bundle | A topic area (e.g. "How LLMs work"). An OKF bundle. |
| Learning element | One concept, one Markdown file. |
| Learning path (course) | An ordered sequence of elements towards a goal. |
| Question block | One quiz item of a known kind, as JSON. |
| Figure | A still or step-by-step SVG picture of an element (§6.8). |
| Media | An audio or video file of an element with its transcript (§6.9). |
| Simulator | A versioned, sandboxed HTML package to explore a concept. |
| Code lab | A versioned package of runnable code in steps (CODE-SPEC.md). |
| Level | How deep a concept is taught (§5). |
| Host | Software that presents PTF content: an MCP server, a web app. |
| Tutor | The model (or person) teaching from PTF content. |
| Learner record | A learner's profile and progress (LEARNER-RECORD.md). |

---

## 3. Library and bundle layout

```
library/
  ptf-catalog.json        # optional: catalog for hosts (CATALOG.md)
  sims/<name>/<version>/  # simulators, immutable once published
  code/<name>/<version>/  # code labs, immutable once published
  bundles/<bundle>/
    index.md              # REQUIRED: bundle metadata
    log.md                # optional: OKF update history
    ptf.lock              # optional: pinned simulator and lab versions (§9)
    elements/<name>.md    # type: Learning Element
    questions/<name>.json # optional: more question blocks for elements/<name>.md (§7)
    checks/<name>.js      # answer checks for elements/<name>.md (§7.1)
    figures/<id>.svg      # optional: figures (§6.8), translations <id>.<lang>.svg
    figures/src/          # optional: the scripts that generate the figures
    media/                # optional: audio, video and transcripts (§6.9)
    media/src/            # optional: the scripts that generate the media
    paths/<name>.md       # type: Learning Path
    sims/, code/          # optional: bundle-local packages
```

A simulator or lab is resolved first in the bundle, then in the library,
then in a configured registry. `index.md` and `log.md` are reserved names
(OKF §3.1).

### 3.1 Bundle `index.md`

```yaml
---
type: Bundle
okf_version: "0.2"
ptf_version: "0.1"
id: llm-basics
title: How large language models work
description: From next-character prediction to self-attention, step by step.
lang: en
license: CC-BY-SA-4.0
version: 0.1.0
levels:                 # optional custom levels (§5.3)
  - { id: practitioner, rank: 2.5, description: Developers without a math background. }
---
```

The body lists the bundle's paths and elements (OKF §8).

---

## 4. Identifiers

| Thing | Global ID |
| --- | --- |
| Learning element | `ptf:el/<bundle>/<name>` |
| Learning path | `ptf:path/<bundle>/<name>` |
| Question block | `ptf:el/<bundle>/<name>#<question-id>` |
| Level text | `ptf:el/<bundle>/<name>#level/<level>`, optionally `@v<n>` (§6.3) |
| Simulator, version, station | `ptf:sim/<name>`, `ptf:sim/<name>@<semver>`, `…#<station>` |
| Code lab, version, step | `ptf:code/<name>`, `ptf:code/<name>@<semver>`, `…#<step>` |

Names match `^[a-z0-9][a-z0-9-]*$`. Personal forks MAY use a scope:
`ptf:sim/@<scope>/<name>`.

### 4.1 `ptf_version`

`ptf_version` in a file names the version of the document that defines that
file, not one version of everything: SPEC.md for bundles, elements and
paths, LEARNER-RECORD.md for the profile and `mastery.json`. Simulators,
code labs and catalogs carry `ptf_sim`, `ptf_code` and `ptf_catalog` in the
same way. PEDAGOGY.md and CONTENT-POLICY.md are versioned as texts only.

---

## 5. Levels

### 5.1 Default levels

A level names a **depth of treatment**, not the learner's age. The IDs are
named after where that depth is typical; an adult new to a subject may well
start at `child` or `highschool`. Age and tone come from the learner's
profile (`age_band`, `style`; LEARNER-RECORD.md §3), so the same depth
sounds different for a ten-year-old and for an adult.

| Rank | ID | Depth | Typical for | Style |
| --- | --- | --- | --- | --- |
| 1 | `child` | First intuition | Children of about 7 to 10; anyone meeting the idea for the first time | Pictures, everyday analogies, no formulas |
| 2 | `highschool` | Working understanding | Secondary school | Intuition, simple numbers, school math |
| 3 | `college` | Formal | Undergraduates, practitioners | Formulas, code, derivations |
| 4 | `expert` | Frontier | Graduate students, professionals | Limits, variants, current research |

**An element offers only the depths that make sense for its concept.** It
lists in `levels` the levels its texts and questions were written and
checked for: at least one, usually two adjacent ones, rarely all four.
Gradient descent has no honest `child` level, because it stands on ideas
(a slope, a function) that depth does not have; what a learner at that depth
needs is the elements it `requires`, not a thinned-out version of it. A
tutor MAY teach an element at a level it does not list, from its Core, Key
facts and Misconceptions, when the learner's prior knowledge carries it, and
goes to the prerequisites when it does not.

The same holds for a whole course. A bundle or a path covers the levels its
author wrote and checked it for, and **one level is a complete course**;
nothing requires every element, simulator or course to exist at every
level. A simulator lists the levels it suits and looks the same at each of
them (SIMULATOR-SPEC.md §7 rule 4).

### 5.2 Levels are depths, not parts

A level says **how deep** a concept is taught, never **which part** of it.
A learner who completes an element at one level has the whole concept at
that depth and never needs another level to finish it.

- Every level covers the Core, every objective and the central
  misconceptions. Higher levels add terms, formulas, limits and harder
  tasks; they MUST NOT carry a piece of the concept the lower levels lack.
- Each level text stands on its own at its level (§6.3). A simulator is the
  same experiment at every level it lists; the depth around it comes from
  the tutor and the level text (SIMULATOR-SPEC.md §7 rule 4).
- Concepts that build on each other are separate elements joined by
  `requires`, not levels of one element.

"Go deeper" means the same concept one level up. It is an offer, not the
next part of the lesson.

### 5.3 Custom levels

A bundle MAY define more levels in `index.md` with an `id` and a numeric
`rank`. Consumers order unknown levels by rank and MUST NOT reject them.

---

## 6. Learning element

One concept per file, `type: Learning Element`.

### 6.1 Frontmatter

```yaml
---
type: Learning Element
ptf_version: "0.1"
id: ptf:el/llm-basics/softmax           # REQUIRED
title: Softmax                           # REQUIRED
description: Turns arbitrary numbers into a probability distribution.   # REQUIRED
lang: en                                 # REQUIRED, BCP 47
levels: [highschool, college]            # REQUIRED (§5.1)
objectives:                              # RECOMMENDED: what the learner can do afterwards
  - id: probabilities
    text: Turn a list of scores into probabilities and explain why they sum to 1.
    criteria:                            # optional: what counts as shown, per level
      highschool: Computes the shares for three scores and says why they add up to 1.
      college: Writes the formula, computes it and explains the role of the exponential.
  - id: larger-score
    text: Predict how a larger score changes the distribution.
terms:                                   # RECOMMENDED: vocabulary of the step
  introduces: [logit, softmax, temperature]
  requires: [token, probability]
about:                                   # RECOMMENDED: Wikidata items (§6.6)
  - { wikidata: Q7554146, label: softmax function }
requires:                                # prerequisites
  - ptf:el/llm-basics/logits
  - { id: ptf:el/math/probability, catalog: https://example.org/ptf-catalog.json }
leads_to: [ptf:el/llm-basics/cross-entropy]
tags: [llm, probability]
duration_min: { highschool: 10, college: 20 }
simulators:
  - ref: ptf:sim/next-char-lab@^2.0.0    # REQUIRED in each entry: ID + semver range
    station: counted-probabilities       # optional entry point
    levels: [highschool, college]
    use_when: the learner wants to see probabilities change, not read about them
code:                                    # CODE-SPEC.md §4
  - { ref: ptf:code/gpt-from-scratch@^1.0.0, step: bigram, levels: [college] }
figures:                                 # §6.8
  - id: softmax-bars                     # figures/softmax-bars.svg of the bundle
    objectives: [larger-score]
    use_when: before the learner computes softmax by hand
media:                                   # §6.9
  - id: shop-dialogue
    kind: audio
    src: media/shop-dialogue.mp3
    sha256: 9f2c…                        # hex SHA-256 of the file
    bytes: 1843200
    duration_s: 151.4
    transcript: media/shop-dialogue.txt
    license: CC-BY-SA-4.0
sources:                                 # provenance only, never cited to the learner
  - { id: karpathy-gpt, resource: https://www.youtube.com/watch?v=kCc8FmEb1nY, title: "Let's build GPT" }
generated: { by: claude/opus, at: 2026-10-26T12:00:00Z }
verified: { by: "human:stefan", at: 2026-10-26T13:00:00Z }
status: draft                            # draft | reviewed | proven | deprecated
version: 1.0.0
license: CC-BY-SA-4.0
---
```

- `objectives`: RECOMMENDED for a `draft`, REQUIRED with IDs for a
  `reviewed` or `proven` element, because completion on evidence
  (LEARNER-RECORD.md §5) rests on them. Two to four things the learner can *do* afterwards, written
  so a question can check them ("explain why…", "predict…", "compute…"),
  each with a stable `id`. They are the target of the step: questions name
  the objectives they check (§7), and a completion names the objectives the
  learner has shown (LEARNER-RECORD.md §5). Keep IDs stable; removing or
  renaming one is a major version. Plain strings without an ID are still
  accepted; `ptf-check` warns about them and about missing objectives.
  An objective is the same at every level (§5.2); `criteria` MAY say, per
  level, what counts as having shown it ("describes", "computes",
  "derives"), so the tutor and the author of a question know what a check at
  that depth asks for. Keys are level IDs of the element.
- `terms`: the vocabulary of the step. `introduces` lists the terms this
  element defines; the tutor explains each one (what it is, and for a
  setting what too small and too large do) before a question, a guess, a
  figure or a simulator uses it. `requires` lists terms the learner must
  already know, introduced by an element in `requires` or general
  knowledge; the tutor catches up a missing one briefly. Terms are written
  as the learner meets them, lowercase and singular ("logit", "learning
  rate"). A term a simulator shows under another name is mapped in that
  simulator's `terms` (SIMULATOR-SPEC.md §2.2); the element's texts name
  both, so the learner hears that "step size" is the learning rate.
  `ptf-check` warns about vocabulary that questions and level texts use
  before it is introduced (§11).
- `requires`: what the learner should know first. An entry from another
  library carries the URL of that library's catalog, so a host can offer to
  connect it.
- `use_when`: one line on when a simulator helps, so the tutor can decide
  whether to open it at all. `role` (`explore`, `practice`, `check`) MAY add
  how it is meant to be used.
- `status`: three steps of trust and one of retirement. `draft`: passed the
  automated checks, no person has vouched for it; this is how content
  enters a shared library (CONTENT-POLICY.md §2). `reviewed`: a person
  checked it and is named in `verified`. `proven`: reserved; aggregated
  learner data shows it works (§10). `deprecated`: kept for
  reproducibility; `superseded_by` SHOULD name the replacement.

The schema is [schemas/learning-element.schema.json](schemas/learning-element.schema.json).
Unknown keys MUST be preserved and MUST NOT cause rejection (OKF).

### 6.2 Body headings

Level-1 headings, in this order. Only `# Core` and `# Misconceptions` are
required.

| Heading | Content |
| --- | --- |
| `# Introduction` | What the step is about, why it matters, what comes out of it. |
| `# Core` | One to five sentences that are true at every level. |
| `# Key facts` | Numbers, definitions, formulas the tutor must get right. |
| `# Level: <id>` | An optional ready-made explanation for that level (§6.3). |
| `# Misconceptions` | `**<id>**: <wrong belief> → <correct view>`, one per line (§6.4). |
| `# Questions` | Question blocks (§7). |
| `# Examples` | Anchors, analogies (each with where it breaks down), worked examples. |
| `# Tutor notes` | How the author wants the step taught (§6.7). |
| `# Further reading` | Optional material for after the step (§6.5). |
| `# Sources` | Footnotes keyed to `sources` (OKF §5.1). |

Learner-facing text above `# Further reading` MUST NOT refer to the sources
("as shown in the video").

### 6.3 Level texts

Level texts are optional; without them the tutor explains from Core, Key
facts and Misconceptions. A level text:

- MUST be complete on its own: it reaches every objective at its depth and
  never builds on another level's text (a tutor usually gets only one);
- SHOULD start with something to try or picture, not with a definition;
- MUST introduce every term of `terms.introduces` it uses (one sentence on
  what it is) before the first prediction, guess or question that uses it.
  The try is about a relationship between things the learner can already
  name ("what happens to the others if one score grows?"), never about
  vocabulary ("guess the softmax of (2, 1, 0)");
- MAY carry a version marker below the heading, `<!-- ptf:text v2 -->`, so
  learner outcomes can be attributed to the exact text (§10);
- MAY be translated as `# Level: highschool (de)`. The canonical language is
  `lang`; English is RECOMMENDED for shared libraries.

### 6.4 Misconceptions

Each misconception has a short ID (`softmax-makes-zeros`). Questions,
simulators and learner events refer to it, so wrong answers become data
about where learners stumble.

### 6.5 Further reading

`# Further reading` lists links a learner MAY explore after the step, such as
the video the element was grounded in: one list item per link, with a line
on what the learner gets from it and optionally a section and a level. The
element MUST be complete without it.

### 6.6 Subject anchors (`about`)

PTF has no taxonomy of its own. `about` names the concepts an element teaches
as **Wikidata items**, the first entry being the primary concept, so that
elements on the same concept can be found across bundles and languages.
Use the most specific item that fits, or none. IDs MUST be looked up, not
guessed (`tools/ptf-wikidata.mjs search`, `verify`). `ptf-check` warns when a
`reviewed` element has no `about` and when two elements of one bundle share a
primary concept. Order of learning still comes from `requires`.

### 6.7 What is binding

| Part | Who decides |
| --- | --- |
| `objectives`, `# Core`, `# Key facts`, the correct views in `# Misconceptions` | **Binding.** The tutor teaches towards the objectives and never contradicts these. |
| `# Tutor notes`, a path's `# Prior knowledge` | **Binding wishes of the author**, in plain words ("use this level text as written", "start with station `guess`"). |
| Level texts, `# Introduction`, `# Examples`, questions, figures, simulators, code | **Offers.** The tutor uses, adapts or replaces them for this learner. |
| Everything else: order, words, pace, medium, which questions | **The tutor's judgment**, guided by PEDAGOGY.md and the learner's profile. |

The material supports the learner; it is not a script. What the learner
explains, asks or objects to is answered before the next planned item
(PEDAGOGY.md §2 rule 9).

When these meet, this order wins: the content policy and the learner's
safety; then the binding content; then the learner's explicit choices (they
may always stop, skip ahead or decline an activity); then tutor notes; then
the learner's profile; then PEDAGOGY.md. A host SHOULD pass `# Tutor notes`
to the tutor unchanged.

### 6.8 Figures

Most explanations need a picture rather than a simulator. A figure is one SVG
file in the bundle's `figures/` directory that a host shows as a card and
that can build up step by step, while the tutor talks about each step.

**Listing.** An element lists its figures in `figures` (§6.1): `id` (the file
`figures/<id>.svg`), optionally the `objectives` and `levels` it serves and
`use_when`, one line on when it helps. Figures belong to the bundle; several
elements MAY list the same one.

**The file.** A figure is self-describing, because the tutor never sees the
picture:

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 330 295" role="img" data-ptf-figure="1">
  <title>Slope of a line</title>
  <desc>The line y = ½x + 1. Between (2|2) and (6|4) a slope triangle shows Δx = 4 and Δy = 2, so the slope is ½.</desc>
  <g><!-- always visible: axes, grid --></g>
  <g data-step="1" data-caption="The line y = ½x + 1.">…</g>
  <g data-step="2" data-caption="From one point to the other: 4 to the right, 2 up.">…</g>
</svg>
```

- `<title>` and `<desc>` are REQUIRED children of `<svg>`. `<desc>` says what
  is to be seen, including the numbers; it is what the tutor knows.
- **Steps** are optional: `<g data-step="n" data-caption="…">`, numbered 1
  to n without gaps, not nested. A host shows step 1 first and reveals the
  others one after the other with the caption; shapes outside any step are
  always visible. A figure without steps is a still picture.
- **Colours and fonts only through classes**, which the host maps to its
  theme tokens (SIMULATOR-SPEC.md §4.5), so a figure works in light and dark:
  stroke `s-ink s-muted s-line s-accent s-warn s-good`; fill `f-ink f-muted
  f-surface f-accent f-warn f-good f-accent-soft f-warn-soft f-good-soft
  f-none`; stroke width `w1 w2 w3`; `dash`; text `t` (16), `t-s` (14), `t-l`
  (20), `bold`, `math` (italic serif). Shapes without an `f-` class are not
  filled; text without one uses the ink colour. `fill` and `stroke`
  attributes may only be `none`.
- **Arrowheads** are `<marker>`s in the file's `<defs>`, referenced with
  `url(#id)`; every `#id` reference MUST resolve inside the file.
- **Size.** The viewBox is at most **360 units wide** and text at least 14
  units, so text stays at least 12 px in a 320 px wide card on a phone.
- **Not allowed:** `<script>`, `<style>`, `<foreignObject>`, `<image>`,
  `<a>`, animation elements, `on*` and `style` attributes, font attributes,
  references other than a local `#id`, DOCTYPE and entities. `<metadata>` is
  allowed and ignored. Hosts MUST still sanitize: they keep only the elements
  and attributes of this section and show the figure in a sandboxed frame.
- **Language.** Labels are in the bundle language. A translation is a sibling
  file `figures/<id>.<lang>.svg` with the same steps; it changes words only.
  Hosts pick it from the learner's language. Formulas use Unicode (½, ², √,
  π, ·, −), not LaTeX.

**Showing.** A host shows a figure as a card: the figure, the caption of the
current step, Back, Next and Show all, and the description on request. It
gives the tutor the description and every caption, tells it which step the
learner is on, and records an `experienced` event with the object
`ptf:el/<bundle>/<element>#figure:<id>` once the learner has seen every step.
In the MCP server this is the tool `show_figure`.

Figures are written in a script that computes the coordinates, never by eye,
and are checked in a rendered screenshot at phone width
(`tools/ptf-figure.mjs shot`); `ptf-check` checks the rules above.

### 6.9 Media

Audio and video are part of the content, like figures. The **author makes
them once** and is responsible for them; hosts only play the files and never
generate speech or video while teaching. How a file was made does not matter:
a recording, a text-to-speech model, several voices for a dialogue.

**Listing.** An element lists its media in `media` (§6.1):

| Field | Required | Meaning |
| --- | --- | --- |
| `id`, `kind` | yes | `audio` or `video` |
| `src` | yes | `media/<file>` in the bundle (`.mp3`, `.m4a` or `.mp4`, at most 10 MiB), or an `https://` URL for larger files |
| `sha256`, `bytes`, `duration_s` | yes | Hex SHA-256 and size of the file, length in seconds |
| `transcript` | yes | `media/<file>.txt`, or captions `media/<file>.vtt` (required for video) |
| `license` | yes | As for text |
| `title`, `language`, `speakers` | no | `language` as `en-GB`; `speakers` names the roles of a dialogue |
| `generator` | no | Provenance: tool, model and voice, or who recorded it |
| `objectives`, `levels`, `use_when` | no | As for figures |

`tools/ptf-media.mjs entry <bundle> <file>` prints `sha256`, `bytes` and
`duration_s` for a file. Speech needs little: a mono MP3 at 48 to 64 kbit/s
is about 0.4 MB a minute. The script a file was generated from MAY be kept
in `media/src/`.

**Transcripts.** The tutor never hears the file; the transcript is what it
knows. It also serves learners who cannot listen, and a listening task shows
it after the answer.

**Questions.** A question block names the media it is about with `media`
(§7) and MAY limit how often it can be played with `plays`, as a listening
exam does. Several questions on one recording share the same `media`; a host
SHOULD be able to show them together.

**Showing.** A host plays a file only when its bytes match `sha256`. It gives
the tutor the transcript, which the tutor MUST NOT read out or hint at before
the learner has answered, and shows it to the learner after the answer (or
on request when no question is asked). Playing a medium to the end records
`experienced` with the object `ptf:el/<bundle>/<element>#media:<id>`. In the
MCP server these are the tools `show_media` and `show_question`.

---

## 7. Question blocks

A question block is a JSON object in a fenced code block with the info string
`ptf-question` under `# Questions`, or an entry in `questions/<element>.json`.
Library questions are reviewed examples; a tutor MAY ask its own.

| Field | Required | Meaning |
| --- | --- | --- |
| `kind` | yes | One of the kinds below. |
| `id` | yes | Unique within the element. |
| `level` | yes | Level ID. |
| `purpose` | no | `warmup` (guess before learning), `check` (default: tests an objective), `transfer` (apply in a new situation), `probe` (sorts "knows it" from "sounds familiar" before a course; also counts as a `check`). |
| `objectives` | for `check`, `probe` | IDs of the element's objectives the question checks. |
| `misconception` | no | The misconception ID it targets. On a `multiple_choice` question it is booked for a wrong pick only when the question has a single wrong option; otherwise name it on the option (below). |
| `hints` | no | One to three hints, from a nudge to almost the answer, given one at a time after a wrong or missing answer and before the solution. |
| `media`, `plays` | no | ID of an entry in the element's `media` played with the question, and how often it may be played (§6.9). |
| `lang` | no | Language of the block's texts when it differs from the element's `lang`, e.g. a question a tutor writes in the learner's language. |
| `explanation` | yes | Why the answer is right, shown afterwards. |

| Kind | Learner does | Specific fields |
| --- | --- | --- |
| `multiple_choice` | Picks one or more options | `question`, `options[{text, correct, feedback, misconception}]` (3 to 5) |
| `guess_next` | Guesses the next character, word or number | `intro`, `prefix`, `answer`, `accepted[]`, `hint` |
| `cloze` | Fills 2 to 5 gaps `{{1}}` … | `text`, `gaps[{answer, accepted[]}]` |
| `estimate_number` | Estimates a value | `question`, `answer`, `tolerance` (absolute, in the unit of `answer`), `unit`, `scale` |
| `ordering` | Puts 3 to 7 items in order | `instruction`, `items[]` (correct order) |
| `calculation_steps` | Completes a worked table: the last column of each row is the value to work out | `title`, `intro`, `columns[]`, `rows[][]`, `result{label, value}` |
| `free_text` | Answers in their own words | `question`, `rubric[]`, `sample_answer` |

Details: [schemas/question-block.schema.json](schemas/question-block.schema.json).
A question SHOULD use only terms the learner has met: the element's
`terms.introduces` and the terms of the elements it requires; a `warmup`
question asks about a relationship, not about a term the step has not
introduced yet. Every objective SHOULD have a `check` or `probe` question at every level
of the element; `ptf-check` lists the gaps. A tutor's own questions name
objectives the same way: a question it shows for an element carries the
element's objective IDs in `objectives`, and the card records them with the
answer. Wrong options SHOULD be real misconceptions with `feedback`, and a
wrong option SHOULD name the misconception it shows in its own
`misconception`. A wrong answer is booked with the misconception of the
option the learner picked, never with one that belongs to another option; a
pick whose option names none books no misconception, so the tutor judges
from the chosen answer.

After a wrong answer the feedback names what was right, what exactly went
wrong and the next step; then comes a hint and a new attempt, and only then
the solution. An answer given after the solution was shown is recorded with
`result.assistance: solution` and does not count as evidence
(LEARNER-RECORD.md §5); one given after a hint counts, marked `hint`.

```ptf-question
{
  "kind": "multiple_choice", "id": "q1", "level": "highschool", "purpose": "check",
  "objectives": ["probabilities"], "misconception": "softmax-makes-zeros",
  "question": "The scores are [2, 1, 0]. What is true after softmax?",
  "options": [
    { "text": "The values add up to 1", "correct": true, "feedback": "Yes, softmax normalises." },
    { "text": "The smallest value becomes 0", "correct": false, "feedback": "No: e^0 = 1, so it stays positive.",
      "misconception": "softmax-makes-zeros" },
    { "text": "The order of the values can change", "correct": false, "feedback": "No: softmax keeps the order." }
  ],
  "explanation": "Softmax computes e^x for each score and divides by the sum."
}
```

The kinds are a catalog, as in generative-UI systems: a model fills in a
known component instead of inventing UI, and each host renders the kinds
with its own components.

### 7.1 Answer checks

Every answer that someone has to work out MUST be recomputed by a script,
so that no wrong number reaches a learner. The script for
`elements/<name>.md` is `checks/<name>.js` in the bundle. It is a classic
JavaScript script without imports, calls `check(id, fn)` once per question
and may use the helpers in `ptf` (`num(text)` reads the first number of a
text, `near(a, b, tol)`, `assert(cond, msg)`, `round(x, digits)`). `fn`
receives a copy of the question block and returns:

| Kind | `fn` returns | Compared with |
| --- | --- | --- |
| `estimate_number` | the number | `answer`, up to its rounding or half the `tolerance` |
| `multiple_choice` | one `true`/`false` per option | each option's `correct` |
| `cloze` | one value per gap (`null` skips a gap) | the gap's `answer` or `accepted` |
| `guess_next` | the value | `answer` or `accepted` |
| `calculation_steps` | one value per row (`null` skips), or `{ rows, result }` | the last cell of each row, `result.value` |
| any kind | `true` after its own `ptf.assert` calls | nothing more |

Numbers and claims in the text (Core, Key facts, level texts) are checked
the same way with `fact(text, fn)`, where `fn` returns `true` or uses
`ptf.assert`; a fact that does not hold is an error.

A number agrees with a text when the number the text states (the first
number after its last `=` or `≈`, else its first number) is the computed
value rounded to the digits shown: "≈ 3.11 h" agrees with 3.1063,
"19.6 − 4.9 = 14.7 m" with 14.7, "2.83 · 10⁻³ m²" with 0.002827. The
script computes from the problem, not from the stored answer: test the
claim of each option, count, simulate, or solve the equation, so a mistake
in the block shows up as a difference.

`estimate_number` and `calculation_steps` questions, and `cloze` and
`guess_next` questions with a numeric answer, are computed answers;
`ptf-check` runs the scripts, reports every difference as an error and
lists computed answers without a check as a warning. Checks run without
network or file access and within one second; hosts never run them.

```js
// checks/counting.js
check("q3", () => {            // How many numbers from 17 to 42?
  let n = 0;
  for (let k = 17; k <= 42; k++) n++;
  return n;
});
fact("42 − 17 + 1 = 26", () => 42 - 17 + 1 === 26);
```

---

## 8. Learning path

`type: Learning Path`, one file per path. A learner taking a path is taking a
**course**.

```yaml
---
type: Learning Path
ptf_version: "0.1"
id: ptf:path/llm-basics/gpt-from-scratch
title: How GPT works, from scratch
description: Eight steps from "predict the next character" to a transformer.
lang: en
goal: Understand how a GPT-style model is trained and generates text.
objectives:
  - Explain how a model turns text into numbers and predicts the next token.
  - Describe what changes in the model during training and why.
audience: [highschool, college]
steps:
  - element: ptf:el/llm-basics/tokenizer
  - element: ptf:el/llm-basics/softmax
  - { element: ptf:el/math/probability, catalog: https://example.org/ptf-catalog.json, optional: true }
sharing: { with: publisher, areas: [progress], mode: optional }   # optional, §8.2
status: draft
version: 0.1.0
---
```

Optional body headings:

| Heading | Content |
| --- | --- |
| `# Introduction` | What the course is about, why it is worth it, what the learner can do at the end, how it is built, what it needs, how long it takes. |
| `# Steps` | The steps in prose, including planned ones without an element yet. |
| `# Prior knowledge` | What learners usually bring, which misconceptions to probe, which steps experienced learners can often skip (binding like tutor notes). |
| `# Tutor notes` | Pace, where learners need a break, anything binding (§6.7). |

### 8.1 Prior knowledge

Before the first step of a new course the tutor finds out what the learner
already knows and proposes where to start (PEDAGOGY.md §3). The rule that
matters for the format is the difference between two kinds of leaving a step
out:

- **Already shown**: the learner answered correctly for every objective.
  This is recorded as a completion (`completed` with `context.reason:
  placement`) and counts for the course.
- **Skipped**: the learner chose to leave it out, or only claims to know it.
  This is recorded as `skipped`, moves the course on, and does not count.

A placement score (`assessed`) helps plan levels and reviews but decides
nothing (LEARNER-RECORD.md §5).

### 8.2 Sharing

A path MAY say who sees its learners' progress, for a school, a university or
a teacher.

| Field | Values |
| --- | --- |
| `with` | The concrete recipient: `publisher` (the publisher of the catalog the path comes from; the host records it as that catalog's ID) or a URL. |
| `areas` | `progress` (steps done), `mastery` (values per element), `answers` (single answers and questions). |
| `mode` | `required` (the course needs consent) or `optional` (off until the learner turns it on). |

The learner sees exactly what is shared, with whom and whether it is
required, before the first step, and decides (LEARNER-RECORD.md §7). Without
`sharing`, nothing is shared.

### 8.3 What a path requires and reaches

Tools derive both from the steps; authors do not write them.
**requires** is every `requires` entry of the steps that is not itself a
step; **reaches** is every step element at the deepest level of `audience`
it offers. Hosts use them to show prerequisites, to place a learner and to
suggest a route of courses to a goal.

### 8.4 Completion

A course is completed when every step that is not `optional` has a
completion at some level; skipped steps do not count. This is always derived
from the steps' completions: no event declares a course completed
(LEARNER-RECORD.md §5).

---

## 9. Versioning

- Elements, paths, bundles, simulators and code labs carry a semver
  `version`. Simulator and lab versions are **immutable**: a published
  `sims/<name>/<version>/` never changes; a fix is a new version.
- Content refers to simulators and labs by **range** (`^2.0.0`).
- `ptf.lock` MAY pin exact versions with their integrity. Hosts SHOULD use
  the locked version, so a repeated lesson shows the same simulator; they
  MAY offer a newer minor or patch version and MUST ask before a new major.

```json
{
  "lockfileVersion": 1,
  "simulators": { "ptf:sim/next-char-lab": { "version": "2.0.0", "integrity": "sha256-…" } },
  "code": { "ptf:code/gpt-from-scratch": { "version": "1.0.0", "integrity": "sha256-…" } }
}
```

Bump rules for packages: SIMULATOR-SPEC.md §3.

---

## 10. Feedback into the library

Learner records stay private. What MAY flow back into a library is
**aggregated and anonymous**: how often each misconception occurred, how
learners did on `check` questions after each level text version, and error
reports per simulator version. A library MAY keep this under `stats` or in a
separate file. It is the basis for `proven` and for replacing weak texts.
Self-reports ("understood") are not evidence that a text works.

---

## 11. Conformance

A PTF v0.1 bundle is conformant if:

1. It is a conformant OKF v0.2 bundle.
2. `index.md` has `type: Bundle` and `ptf_version`.
3. Every learning element validates against its schema and has `# Core` and
   `# Misconceptions`; one with `status: reviewed` or `proven` has
   `objectives`, each with an `id`.
4. Every `ptf-question` block validates against its schema.
5. Every answer check in `checks/` agrees with its question block (§7.1).
6. Every `simulators[].ref` and `code[].ref` resolves to an existing version,
   every `code[].step` exists, and every package validates against
   SIMULATOR-SPEC.md §2 or CODE-SPEC.md §2 with matching `integrity`.
7. Every `figures[].id` has a file `figures/<id>.svg`, and every file in
   `figures/` follows §6.8.
8. Every `media[]` entry follows §6.9: a file in the bundle matches its
   `sha256` and `bytes`, is at most 10 MiB and has a transcript; every
   question's `media` names an entry of its element.

`tools/ptf-check` checks all of this. Consumers MUST tolerate unknown types,
keys and levels and missing optional sections.

`ptf-check` also warns (not an error) where vocabulary comes before its
introduction (§6.1 `terms`): a question that uses a term of the library's
vocabulary (every element's `terms.introduces`) which neither its element
nor an element it requires introduces; a level text whose prediction, guess
or question uses a term it has not named in an earlier sentence; and a
simulator `terms` entry whose `means` the element does not list in `terms`,
or whose different `ui` word a level text uses without naming `means` at or
before its first use.

---

## 12. Prior art

OKF (bundles, frontmatter, provenance, tolerance), SCORM and cmi5 (packaged
content that reports progress), xAPI (actor–verb–object events), H5P (content
type separate from content), IMS QTI (question kinds), OpenStax (small modules
composed into paths), PhET-iO (a host API for simulations), MCP Apps
(sandboxed HTML over postMessage), json-render and OpenUI (typed component
catalogs instead of free UI), npm (names, ranges, lockfiles, integrity).

Changes: [CHANGELOG.md](CHANGELOG.md).
