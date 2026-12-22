# Change Log

All notable changes to the "continued" extension will be documented in this file.

Check [Keep a Changelog](http://keepachangelog.com/) for recommendations on how to structure this file.

## [Unreleased]

## [Browser extension 0.6.1] - 2026-12-22

A browser-only patch; the editor extension (1.4.0) and the command line (0.4.0) are unchanged.

### Fixed
- **Browser extension: harnesses that ask for JSON returned only part of the answer.** *Extract quantitative results*, *Compare two articles*, *Compare open tabs* and the find-in-page answer harness asked for a JSON array while running in JSON mode, which (on OpenAI-compatible services such as Blablador, and mostly on Ollama) yields an object: extraction kept only the first quantity (recall about 0.3 on the benchmark documents, 1.0 after the fix), and the tab loops could read the wrong thing. They now ask for an object holding the list, e.g. `{"quantities": [...]}`, and the engine treats a bare list as that list when a template names it (`{{steps.pick.json.ids}}` on `[3, 5]`). Found by the extraction benchmark of the paper.

## [1.4.0] - 2026-12-22

Ships with the browser extension 0.6.0 and the command-line package `enclave-harness` 0.4.0.

### Added
- **Agent run panel.** An Agent or Auto-Edit run is one card instead of a bubble per action. The header shows the live status (step, what is running, elapsed time) and collapses the run. Each tool call is one row with an outcome icon and its duration; its output, the exact command first, stays folded until you open it. Thinking, notes you send mid-run and repeated steps appear in the same card, and a reopened chat rebuilds it from the history.
- **Chat history.** Pin the chats you return to and reorder them with ▲▼; the rest are grouped as Today, Yesterday, Previous 7 days, Previous 30 days and Older. Each chat shows a preview, its mode, its message count and *active 3 days ago*. Rename with ✎ or a double-click, download a chat as Markdown with ⬇ (agent steps folded with their output), delete with ✕ (it asks once more), and search all chats by title and content. The list now receives summaries instead of every chat's full history.
- **Plugins screen.** A search box (name, id, description) and an All / On / Off / Yours filter. Each plugin is one compact row; click it to see the full description, version, source, whether it asks, and its arguments. Sections collapse and show "N · M on".
- **Command line: your own plugins.** Tools, resources and scripted skills from `.continued/plugins/` now work in `enclave run` and `enclave repro`. They load only when a harness needs one; each file is asked about on the terminal (remembered in `~/.enclave/trusted-plugins.json` until it changes), and `--trust-plugins` or `--yes` skips the question.
- **Command line: `enclave tools [search]`** lists the tools, resources and skills a harness step can call, with read-only and source columns. **`enclave list [search]`** filters harnesses; `--long` adds descriptions and `--json` gives JSON.

### Changed
- **A harness you start runs without questions.** Harnesses started with the Run button or `/harness` no longer stop on approval prompts that waited, unseen, in the chat. The guardrails still apply, and a high-risk command (`rm -r`, `git push`, `npm publish`, a redirect over a file …), or a click or form fill in the browser, is not run unattended: that step fails with the reason. A harness the agent starts keeps the mode's approvals.
- **Agent runs finish instead of stopping half-way.** When the model asks for the action it has just run, it gets the earlier result back with a push to take the next step, instead of the run ending. A run that cannot go on (step or time budget, four failing actions in a row, a model still repeating itself) ends with the best answer the model can give from what it found, saying what is done and what is not.
- **`read-file` tells the agent the file's line count** (`[path · N lines]`). A copy of that header written back into a file is removed.

### Fixed
- The Send button no longer turns into a disabled step label during an agent run, which had blocked notes after the first step.
- In a short sidebar, the plugin sections and the agent run panel no longer get squashed to a line; they keep their height and the view scrolls.
- The line count shown for a tool's output no longer counts a trailing newline as a line.
- Tests: 218 unit tests.

## [1.3.0] - 2026-12-21

Ships with the browser extension 0.5.0 and the command-line package `enclave-harness` 0.3.0.

### Added
- **Built-in harness "New plant genomes (NCBI + papers)"**, in VS Code, the browser extension and the command line. It finds which plant species have a new genome instead of checking a given list. It lists every green-plant (Viridiplantae) genome assembly NCBI GenBank released in a time window, the last month unless the input names one (`last 2 weeks`, `since 2026-11-01`, `2026-10 to 2026-11`). Each species gets its 3 latest assemblies, with level, size, contig N50, submitter and BioProject. The harness then looks up each species' genome papers in Europe PMC, in up to 8 parallel batches, and returns a table plus CSV. No model is involved. Three read-only tools run it: `plant-genomes-list` (NCBI Datasets), `plant-genomes-papers` (Europe PMC) and `plant-genomes-table`.
- **Download harness results.** When a run finishes, the Run tab offers **⬇ Markdown** (the whole output) and **⬇ CSV** (the table of a harness that produces one). VS Code asks where to save; the browser downloads the file. `enclave run` also writes `output.csv` next to `output.md` when the output has a table.

### Changed
- **Harness output is no longer truncated** in the chat summary, which cut it at 8,000 characters. What the model is sent later is still bounded by `maxContextChars`.
- **Genome-paper matching is stricter**, in both genome harnesses. A paper is rejected when:
  - it matches only a common name while its title gives another genus's Latin name ("the sea potato, *Echinocardium cordatum*");
  - it is about a mitogenome, plastome or other organelle genome;
  - it is a population resequencing or association-mapping study.

### Fixed
- **`.env` is excluded from the extension package.** It holds the store tokens for `publish.sh`, and it was excluded from git but not from the VSIX. No published version contained it.
- Tests: 206 unit tests, including a check that every script of the webview parses. An escaping slip in a template string breaks the page with no type error.

## [1.2.0] - 2026-12-21

Ships with the browser extension 0.4.0 and the command-line package `enclave-harness` 0.2.0.

### Added
- **Built-in harness "Recent genome papers by species"**, in VS Code, the browser extension and the command line. For each species in a time window it lists papers that report a genome (assembly, reference genome, pangenome, telomere-to-telomere, chromosome-level) from Europe PMC, journal articles and preprints, searching all species in parallel, and returns a summary table, a table of papers and CSV. Input such as `Zea mays (maize); Hordeum vulgare; last 6 months`; with none, rice, Arabidopsis, tomato, maize and soybean over the last 12 months. No model is involved: every row is a record Europe PMC returned. Three read-only tools run it: `genome-papers-plan`, `genome-papers-search` (sends only the species names and dates to Europe PMC) and `genome-papers-table`.
- **Plugin tools get a context**: `execute(args, context)`, with `context.getWorkspaceFolder()` and the file helpers skills already had. Existing tools keep working.

### Fixed
- **User plugins load without restarting VS Code.** Files in `.continued/plugins/` are watched: a plugin you, the agent or git add, change or delete is reloaded at once, and a changed file is still asked about before it runs. The plugins panel's Reload button reports what it loaded and why a file was skipped. Other fixes:
  - In Restricted Mode the panel now says plugins are not loaded, and Reload offers *Manage Workspace Trust*. Plugins load as soon as the folder is trusted. Before, this was only written to the log.
  - Closing the "Load plugin?" dialog without choosing no longer counts as a permanent "no".
  - A plugin created from the panel is switched on once you approve it.
  - Plugins whose file was deleted or renamed leave the list and the agent's tools.
- **Plugin tools could not find the project**: relative paths resolved against the extension host's working directory (`/` on macOS). The new-plugin template resolves paths with `context.getWorkspaceFolder()`.
- **Browser extension**: an Ollama `403` now names the fix (`OLLAMA_ORIGINS`) instead of showing an empty error. The browser page of the docs describes the setting for Linux, macOS, Windows and Docker.

### Changed
- Tests: 191 unit tests (`npm run test:unit`).

## [1.1.0] - 2026-11-13

**Naming.** The project is being renamed from *Continued* to *Enclave*; 1.1.0 is the first release under the new name. The VS Code extension keeps its Marketplace identifier `AtaUlHaleem.continued`, its `continued.*` settings and the `.continued/` workspace folder, and the Firefox add-on keeps its ID, so existing installs update in place with nothing to migrate. The command-line package is `enclave-harness` (command `enclave`).

One engine, three hosts. The workflow-harness engine and the agent protocol moved into a shared `core/` and now run in the VS Code extension, in a browser extension and from the command line, with the same document format everywhere. Harnesses can leave the machine they were written on (JSON, Markdown playbook, Common Workflow Language) and can run sealed in a Podman container. The agent loop is built for long runs: streamed model calls with stall detection, a wall-clock budget, retries on transient errors, and notes you can send while it works.

### Added
- **Browser extension "Enclave"** (`browser-plugin/`, v0.3.1): Chrome side panel and Firefox sidebar with the same chat, agent and harness UI. Reads tabs, including PDFs page by page via pdf.js, with eight research harnesses (extract quantitative results, answer a question from an article, referee-style review, compare two articles, summarise a page, compare open tabs, research a list of URLs, find on page). Opt-in reading of local `file://` tabs and of localhost/private-network URLs; attached PDFs are parsed before they reach the model; a permission bar in the panel requests missing browser grants; privacy policy and Firefox data-collection declaration.
- **Command-line host `enclave-harness`** (`cli/`, command `enclave`): `enclave list`, `run` (terminal approvals, `--yes`, `--no-approvals`), `repro`, `validate`, `export`, `models`, `probe`, `conformance` and `grounding`, against the current directory with the same engine and tools.
- **Portable harness documents**: export and import as `.harness.json` with format version and plugin requirements, a Markdown **playbook** for coding agents that cannot execute the definition, and a **CWL** export (a generic Python runner tool plus one CWL step per harness step) that runs under `cwltool`. Format reference in `docs/harness-schema.md`.
- **Run in a container**: a harness is compiled to CWL and executed with `cwltool` inside Podman. Dependency analysis of `run-command` steps and manifest files produces a Containerfile; a confirmation states what is built, mounted and reachable; `output.txt` and `run_record.json` land in `.continued/harness-runs/`. Settings `continued.container.podmanPath`, `continued.container.outputDir`, `continued.container.extraPackages`.
- **Reproducibility instrument**: `repro` runs a harness *N* times per model and reports structural stability, per-step output stability and approval determinism; records and a Markdown report are written per run.
- **Contract conformance suite**: adversarial cases (forbidden commands, mutations, path traversal, declined steps under retry policies, injected instructions) run through a host with a stub model under both approval modes, with the expected outcome checked mechanically.
- **Grounding check**: quotations and numbers in an LLM step's output are looked up in the outputs of the read steps before it; the unfound ones are listed.
- **Model tools** `model-catalog` and `model-probe` (read-only, send only fixed prompts) and the built-in harness **Blablador: which model should I use?**, which probes every model a token can reach in parallel and writes a comparison.
- **Model picker** with search, grouping by provider and per-model details (parameters, quantisation, context window).
- **Long-running agent runs**: model calls are streamed and bounded by silence rather than a fixed clock (`continued.agent.modelStallTimeoutMs`, default 90 s) under a hard cap (`modelTimeoutMs`, now 10 min); a timeout, stall or dropped connection is retried once; a wall-clock budget per run (`continued.agent.maxRunMinutes`, default 4 h, approval waits excluded, `0` = off); a step limit (`maxIterations`, default 500, `0` = off); a stop after `continued.agent.maxConsecutiveFailures` failed, blocked or declined actions in a row (default 4).
- **Steering a run**: a message sent while the agent works reaches it as a note at its next step; switching the mode dropdown applies from the next action on, and switching to Auto-Edit answers a prompt on screen that Auto-Edit would not have asked.
- **Documentation site** (`documentation/`, Nuxt Content) deployed to GitHub Pages by `.github/workflows/docs.yml`.
- **Tests**: 175 unit tests covering the action parser, guardrails, harness engine, portable documents, CWL export, container plan, reproducibility metrics, conformance, grounding, model bench and the model picker (`npm run test:unit`).

### Changed
- The agent action protocol (`core/agentActions.ts`), harness engine (`core/harness/`) and sidebar UI (`core/ui/`) are shared by all hosts; the editor-specific copies under `src/` were removed.
- Harness LLM steps default to a 10-minute timeout; other steps keep 120 s. Time at an approval prompt is never counted.
- Default limits: model call cap 120 s → 600 s, steps per run 20 → 500, plus the new 4-hour time budget.
- Attachments are listed by name in the agent's task line while their contents stay in the user message, so a large attachment is not sent twice. A PDF attached in VS Code is declined with a note (text extraction runs in the browser host only).
- `bundle.sh` builds the VSIX, the CLI tarball and both browser zips into `artifacts/` and cleans intermediates; `--vsix-only` skips the other hosts.

### Fixed
- An agent run ended on the first model timeout; a slow model that was still generating was cut off at 120 s.
- Time spent waiting for an approval counted against the run.
- A mode change in the dropdown had no effect on a run already in progress.
- Settings on the browser options page took effect only after Save; permission checkboxes now apply immediately and Save also requests the browser's site access.
- Browser: unreadable model dropdown in the light theme; model-listing failures were silent (now logged and explained in the panel, with a one-click grant for missing site access); a notice posted before the session restore was wiped; Firefox local PDFs fail fast with a clear message (Firefox blocks every route an extension has to them; attach the file instead).
- The agent could go looking online for a local file it was not allowed to read; it is now told to ask for the file to be attached instead.

## [1.0.1] - 2026-09-07

### Added
- 🧩 Harness view: build workflows visually from tools, resources, skills and LLM steps (sequential, parallel, for-each), with per-step error policies, retries, timeouts and conditions; run them live with per-step status, stop, and approvals by mode
- Harness engine (`src/harness/`) with unit tests; harnesses are stored in `.continued/harnesses/*.json` and registered as skills for the agent (`use-skill` with input) and chat (`/harness <id>`)
- Five built-in harnesses: workspace health check (parallel lanes), explain active file, review TODOs, run tests and explain failures, annotate matching files
- Flow-canvas builder: (+) insert slots with a searchable menu, click-to-edit properties panel, drag-and-drop, parallel lanes, one-click parallelise, live run status on nodes; new `sequence` step type
- Plugin tools now declare their arguments, used by the harness builder; `readOnly` tools skip approval prompts and `touches()` lets mutating tools join the Agent Changes revert panel
- New built-ins — tools: list-directory, file-info, edit-file (find & replace), append-file, move-file, copy-file, make-directory, csv-preview, json-query, git-info, python-run (opt-in), http-fetch (opt-in); resources: project-info, git-summary, diagnostics, open-editors, dev-environment, system-info; skills: project-snapshot, largest-files
- Plan mode with Execute Plan / Edit Plan
- Agent Changes review panel with per-file and bulk Keep / Revert
- Agent access to enabled user plugins via `use-tool`, `use-resource`, `use-skill`
- Working plugin create modal, Edit / Delete for user plugins, Reload and Folder buttons
- File attachments are passed to the model as context
- Settings: `continued.ollama.baseUrl`, `continued.agent.*` (iterations, timeouts, context budget)
- Agent loop defenses for weak models: progress ledger in every prompt, refusal of writes to files not read in the run (current content handed back), one-time challenge of completion claims with no successful change, `Not verified` label on unbacked final answers, recovery from empty and reasoning-only replies
- `Continued` output channel logging every model call, raw reply, finish reason and tool result
- Unit tests for the action parser, guardrails and harness engine (41 tests, `npm run test:unit`)
- Marketing site in `continued-web/` and Marketplace / Open VSX badges in the README

### Changed
- Agent loop rebuilt around typed actions (`src/agentActions.ts`); provider calls moved to `src/llmClient.ts`
- Guardrails are enforced on every action; risky commands require approval even in Auto-Edit
- Read-only actions run without approval prompts in Agent mode
- JSON mode requested from providers that support it (Ollama, OpenAI, Gemini, Blablador with automatic fallback)

### Fixed
- Code fences inside file contents were stripped before writing
- Cancel did not stop the agent loop; Deny left the UI locked
- Send button stayed disabled after Chat replies, `/plugins` commands and provider errors
- Disabling a built-in plugin did not persist
- Agent sessions were titled "Session"
- Shell commands assumed `/bin/bash` on Windows

## [1.0.0] - 2026-07-19

### Added
- Plugin architecture for user-defined tools, resources, and skills
- Plugin Manager UI with checkbox-based enable/disable controls
- Built-in file, search, terminal, and workspace resource plugins
- Auto-loading user plugins from `.continued/plugins/`
- Workspace-scoped plugin enablement persistence

### Changed
- Promoted Continued to a stable extensible agent platform
- Expanded release documentation for plugin development and usage

### Stability
- Kept existing chat, agent, and provider workflows backward compatible
