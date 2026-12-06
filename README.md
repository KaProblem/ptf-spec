# Personal Tutor Format (PTF)

An open format for learning content that an AI tutor can teach from:
concepts with objectives, key facts and misconceptions, taught at several
depths (four by default, from first intuition to expert), with question
blocks, figures, audio and video, learning paths and versioned, sandboxed
interactive simulators and code labs. The content is open and shareable; the explanation is always
tailored to the learner. That is the "Personal" in the name.

PTF is a profile of Google's [Open Knowledge Format (OKF)](https://github.com/GoogleCloudPlatform/knowledge-catalog/blob/main/okf/SPEC.md):
every PTF bundle is a plain directory of Markdown files with YAML frontmatter.

**Status:** draft. Expect breaking changes until 1.0. Each document carries
its own version; `ptf_version` in a file names the version of the document
that defines that file (SPEC.md §4.1).

## Why PTF

**The patience of an AI tutor, the substance of a good course.**

An AI model is the most patient teacher there is: it explains the same idea
ten times in ten ways, at any hour, without a sigh. But say "teach me X" and
you get a lecture. You have to tell it *how* to teach, and you cannot know
whether what it says is right, complete or in a sensible order.

A course is the opposite: checked and well ordered, but the same for
everyone. It cannot hear your question, skip what you already know or try
another explanation.

PTF puts the two together. **The course brings the substance, the tutor
brings the patience, and the lesson is yours alone.**

| | Ask a chatbot | Take an online course | Learn with PTF |
| --- | --- | --- | --- |
| Starts from what you already know | If you prompt it | No | Yes, it asks first |
| Explains again, in another way | Yes | No | Yes |
| A route from start to goal, with prerequisites | No | Yes | Yes |
| Facts, numbers and exercises grounded in checked material | No | Yes | Yes |
| Knows how to teach without being told | No | One way for all | Built in, from learning research |
| "Done" means you can do it | No | Often means "watched" | Yes, shown by your own answers |
| Things to try: figures, simulations, code | Improvised, may break | Sometimes | Made once, tested, reused |
| Your progress is yours | No | The platform's | Export it, delete it, take it along |

**If you learn**, a course in PTF promises you six things:

1. **It is about you.** The tutor asks what you know, never re-teaches it,
   works at your depth and finds another way when the first did not land.
2. **You know where you are going**: what each course and step is about and
   what you will be able to do afterwards.
3. **You think before you are told**, and never have to guess at words
   nobody explained.
4. **What you are taught is grounded.** Key facts are fixed by the author,
   computed answers are recomputed by a script, and every file shows
   whether a person has reviewed it.
5. **Done means shown.** A step counts when you answered correctly, not
   when you clicked through or said "got it". What you learned comes back
   in short reviews, so it stays.
6. **You decide, and the record is yours.** Skip, stop or go deeper at any
   time; nothing is shared unless you agree.

**If you write courses**, you describe what must be learned, not a script:
objectives, key facts, the mistakes learners typically make, a few good
questions, and a figure or simulator where it truly helps. The tools check
your work, one element serves learners at several depths, and every PTF
host can teach it.

**If you run a school, a platform or just a Git repository**, PTF is plain
Markdown files and one catalog file. No lock-in, no special server, public
or behind a login.

## Layers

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

## Documents

| File | What it specifies |
| --- | --- |
| [SPEC.md](SPEC.md) | Bundles, learning elements, levels, question blocks, learning paths, IDs, versioning, conformance |
| [SIMULATOR-SPEC.md](SIMULATOR-SPEC.md) | Simulator packages, `sim.json`, the postMessage host contract, security, build rules |
| [CODE-SPEC.md](CODE-SPEC.md) | Code labs: runnable code in steps (`lab.json`), how hosts hand it to learners, smoke tests |
| [CATALOG.md](CATALOG.md) | Catalogs: how a library publishes its packages (`ptf-catalog.json`), access keys, what hosts may store |
| [LEARNER-RECORD.md](LEARNER-RECORD.md) | What a host does with a learner's profile and progress: operations, events, courses, sharing, export and sync (storage is up to the host; a database is recommended) |
| [PEDAGOGY.md](PEDAGOGY.md) | The learning atmosphere PTF is built for, the few rules that always hold, and research-backed defaults for courses, steps, media, review and writing content |
| [CONTENT-POLICY.md](CONTENT-POLICY.md) | What shared libraries accept, the automated review gates and the quality rubric |
| [schemas/](schemas/) | JSON Schemas (2020-12) for everything machine-checkable |

## Tools

| Path | Purpose |
| --- | --- |
| [runtime/ptf-sim.js](runtime/ptf-sim.js) | Simulator-side runtime; copy it into every simulator package |
| [runtime/ptf-host.js](runtime/ptf-host.js) | Host-side runtime: embeds a simulator in a sandboxed iframe and speaks the contract |
| [tools/ptf-check.mjs](tools/ptf-check.mjs) | Validator for libraries, bundles, simulator packages and code labs |
| [tools/ptf-codetest.mjs](tools/ptf-codetest.mjs) | Runs every step of a code lab in smoke mode in a temporary copy |
| [tools/ptf-vendor.mjs](tools/ptf-vendor.mjs) | Lists the allowlisted libraries, vendors one into a simulator package, reproduces a build ([SIMULATOR-SPEC.md §8](SIMULATOR-SPEC.md)) |
| [tools/ptf-selftest.mjs](tools/ptf-selftest.mjs) | Runs a simulator's `test.json` in Chromium under the production sandbox and CSP; `--serve` opens a dev host |
| [tools/ptf-wikidata.mjs](tools/ptf-wikidata.mjs) | Finds Wikidata items for `about` (`search`) and checks every `about` ID in a library (`verify`); needs network |
| [mcp/](mcp/) | Local MCP server: serves a library, shows simulators as MCP Apps, keeps the learner record on the device; tutor and author skills; Claude Code plugin |
| [examples/minimal-library/](examples/minimal-library/) | The smallest valid library (one bundle, one simulator, one code lab) |
| [conformance/](conformance/) | Shared test cases for hosts: the learner-record state every host must derive from the same events ([LEARNER-RECORD.md §9](LEARNER-RECORD.md)) |

```bash
npm install
node tools/ptf-check.mjs path/to/library          # validate
node tools/ptf-check.mjs hash --write path/to/sims/<name>/<version>   # set integrity
node tools/ptf-check.mjs lock path/to/library/bundles/<bundle> path/to/library   # write ptf.lock
node tools/ptf-selftest.mjs path/to/sims/<name>/<version>              # needs Playwright
node tools/ptf-selftest.mjs --serve path/to/sims/<name>/<version>      # try it by hand
node tools/ptf-codetest.mjs path/to/code/<name>/<version>              # smoke-test a code lab
npm test
```

## Learn with it

To learn from the library with Claude Desktop or Claude Code, see
[mcp/README.md](mcp/README.md). Short version for Claude Code:

```
/plugin marketplace add KaProblem/ptf-spec
/plugin install ptf@ptf
```

## Related

- [ptf-library](https://github.com/KaProblem/ptf-library): the content library (bundles and simulators).

## License

Specification text (`*.md`): [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
Code and schemas: MIT, see [LICENSE](LICENSE).
