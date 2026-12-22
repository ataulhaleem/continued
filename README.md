# Enclave

*formerly Continued*

**Website and documentation: [ataulhaleem.github.io/continued](https://ataulhaleem.github.io/continued/)** — what it is, [using AI securely](https://ataulhaleem.github.io/continued/security), [getting started](https://ataulhaleem.github.io/continued/getting-started), the [workshop](https://ataulhaleem.github.io/continued/workshop).

[![VS Marketplace](https://img.shields.io/visual-studio-marketplace/v/AtaUlHaleem.continued?label=VS%20Marketplace&color=6d8bff)](https://marketplace.visualstudio.com/items?itemName=AtaUlHaleem.continued)
[![Marketplace installs](https://img.shields.io/visual-studio-marketplace/i/AtaUlHaleem.continued?label=installs)](https://marketplace.visualstudio.com/items?itemName=AtaUlHaleem.continued)
[![Open VSX](https://img.shields.io/open-vsx/v/AtaUlHaleem/continued?label=Open%20VSX&color=38d9c7)](https://open-vsx.org/extension/AtaUlHaleem/continued)
[![Open VSX downloads](https://img.shields.io/open-vsx/dt/AtaUlHaleem/continued?label=downloads)](https://open-vsx.org/extension/AtaUlHaleem/continued)
[![License: MIT](https://img.shields.io/badge/license-MIT-4ade80)](LICENSE)

**Install:** [VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=AtaUlHaleem.continued) · [Open VSX](https://open-vsx.org/extension/AtaUlHaleem/continued) (VSCodium, Cursor, code-server, Gitpod, Theia) · `code --install-extension AtaUlHaleem.continued`

**Documentation:** https://ataulhaleem.github.io/continued/ · source in [documentation/](documentation/)

| Surface | Get it |
| --- | --- |
| **VS Code** (also VSCodium, Cursor, code-server, Gitpod, Theia) | [Marketplace](https://marketplace.visualstudio.com/items?itemName=AtaUlHaleem.continued) · [Open VSX](https://open-vsx.org/extension/AtaUlHaleem/continued) · `code --install-extension AtaUlHaleem.continued` |
| **Firefox** sidebar | [addons.mozilla.org](https://addons.mozilla.org/firefox/addon/continued/) — Firefox 140+, desktop |
| **Chrome / Edge** side panel | release zip in [artifacts](artifacts/) → load unpacked; store listing pending |
| **Terminal** | `enclave-harness` tarball in a release → `npm install -g ./enclave-harness-<version>.tgz` · [cli/](cli/) |
| **Other coding agents** | export any harness as a Markdown playbook for Codex, OpenCode, Hermes or Continue.dev, or as CWL for `cwltool` |

One shared core ([core/](core/)) — harness engine, document format, exporters, UI — with three hosts: [src/](src/) (VS Code), [browser-plugin/](browser-plugin/), [cli/](cli/).

**Enclave** (formerly Continued) is a local-first AI coding agent for VS Code. It runs against a model on your own machine through Ollama, or against an institutional endpoint such as [Blablador](https://sdlaml.pages.jsc.fz-juelich.de/ai/guides/blablador_api_access/) at Jülich Supercomputing Centre, so that code and data stay where your institution's rules say they should. Every file edit and command is approval-gated, and repeatable multi-step work is written down as a **workflow-harness**: a JSON document you can run here, export as a playbook for other coding agents, or export to Common Workflow Language and run with `cwltool`, including inside a sealed Podman container.

**Naming.** The project is being renamed from *Continued* to *Enclave*; 1.1.0 is the first release under the new name. The VS Code extension keeps its Marketplace identifier `AtaUlHaleem.continued`, its `continued.*` settings and the `.continued/` workspace folder, and the Firefox add-on keeps its ID, so existing installs update in place with nothing to migrate. The command-line package is `enclave-harness` (command `enclave`).

---

## Features

* **Multi-provider model hub:** Local Ollama models (e.g. `llama3`) side by side with OpenAI, Gemini, Anthropic and the Helmholtz **Blablador** gateway. Pick any model from the sidebar dropdown.
* **Four modes:**
  * **💬 Chat** — streaming conversation, no tools.
  * **🤖 Agent** — an autonomous loop that reads, searches, writes, deletes and runs commands. Read-only steps run automatically; every write, delete, command and plugin call asks for your approval first.
  * **⚡ Agent Auto-Edit** — the same loop, but changes are applied immediately and collected in an **Agent Changes** panel where each file can be kept or reverted. Risky shell commands (`rm -r`, `git push`, `git reset --hard`, redirects, …) still ask.
  * **While a run is going** you can keep typing: a message sent mid-run reaches the agent as a note at its next step (the Send button reads *Send note to agent*), and switching the mode dropdown applies from the next action on. Switching to Auto-Edit answers a prompt already on screen for you, unless Auto-Edit would have asked too. A repeated action is not run twice: the model gets its earlier result back and a push to take the next step. A run that cannot go on (the step limit or the time budget, both configurable with `0` = off, four failed or blocked actions in a row, or a model still repeating itself) ends with the best answer the model can give from what it found, saying what is done and what is not; sending another message continues it.
  * **📋 Plan** — the model writes a numbered plan first; one click hands the plan to the agent for execution.
* **Extensible plugin platform:** Enabled tools, resources and skills from `.continued/plugins/` are offered to the agent as actions (`use-tool`, `use-resource`, `use-skill`) and can be invoked in chat with `/tool`, `/resource` and `/skill`.
* **Guardrails:** Destructive commands (`sudo`, `rm -rf /`, `mkfs`, `curl | sh`, …) and sensitive paths are blocked before execution, paths are confined to the workspace, secrets are masked in command output, and every run has an iteration cap.
* **Context you control:** Attach text files to a message with 📎, and the active editor file is always passed along.
* **Chat history:** Pin the chats you return to (and reorder them with ▲▼); the rest are grouped by when they were last active (Today, Yesterday, Previous 7 days, …). Each chat shows a preview, its mode, its message count and *active 3 days ago*. Rename with ✎ or a double-click, download a chat as Markdown with ⬇ (agent steps folded with their output), delete with ✕ (it asks once more), and search all chats by title and content.
* **Secure credentials:** Cloud provider keys live in VS Code's encrypted `SecretStorage`.

---

## How the agent works

Each agent turn the model replies with exactly one JSON action. Enclave executes it, feeds the result back, and repeats until the model replies with `final-answer`:

```json
{"action":"read-file","path":"src/app.ts"}
{"action":"write-file","path":"src/app.ts","content":"...full file..."}
{"action":"delete-file","path":"old.txt"}
{"action":"semantic-search","query":"src/**/*.ts"}
{"action":"grep-search","query":"TODO","filePattern":"**/*.ts"}
{"action":"run-command","command":"npm test"}
{"action":"use-tool","tool":"<plugin-id>","args":{}}
{"action":"use-resource","resource":"<plugin-id>"}
{"action":"use-skill","skill":"<plugin-id>"}
{"action":"final-answer","message":"What I did"}
```

The parser is tolerant: JSON wrapped in prose or code fences, `<think>` blocks, function-call style shapes and the older `<write_file>` tags are all understood. Where the provider supports it (Ollama, OpenAI, Gemini) the request is sent in JSON mode for extra reliability.

Tool results that start with `BLOCKED`, `FAILED` or `DECLINED` are sent back to the model so it can choose a different approach instead of silently stopping.

---

## Harnesses: visual workflows

Open the 🧩 **Harness** view to build and run fixed workflows out of your plugins and model calls. Where the agent decides what to do next, a harness runs exactly the steps you designed, in the order you designed them, and the model is only consulted where you put an LLM step.

The **Builder** is a flow canvas: Start → nodes → End. Click any **+** on a connector to insert a step there (with a searchable menu of tools, resources, skills, LLM, parallel, for-each and sequence), click a node to edit it in the properties panel, drag nodes onto any **+** to move them, press **⇶** on a node to run it in parallel with a new step, and use **+ lane** to add branches. While a harness runs, the nodes on the canvas light up with their status.

**Step types**

| Type | What it does |
| --- | --- |
| Tool | Runs a tool plugin with arguments (built-in or yours). A harness you start runs without approval prompts (high-risk commands are skipped with a reason); one the agent starts follows the mode's approval rules. Changes land in Agent Changes. |
| Resource | Fetches a resource plugin. |
| Skill | Runs a skill plugin or another harness, with an optional input. |
| LLM | Asks the model. It is briefed with every earlier step's status, output and error and told never to invent missing data. `Expect: JSON` validates the reply and retries once. |
| Parallel | Runs its lanes at the same time. A lane is one step, or a Sequence for several. |
| Sequence | Groups steps that run in order; its output is the last successful step. |
| For each | Runs its children once per item of a list, e.g. `{{steps.find.lines}}`. |

**Error handling per step**: *Stop* (default), *Continue*, *Retry then stop*, *Retry then continue*, with retries, a timeout, and a *Run only when* condition such as `{{steps.tests.status}} == failed`. Unresolved `{{variables}}` fail the step with a clear message instead of silently becoming empty.

**Variables**: `{{input}}`, `{{item}}`, `{{index}}`, `{{activeFile}}`, `{{selection}}`, `{{workspace}}`, `{{steps.<id>.output}}`, `{{steps.<id>.status}}`, `{{steps.<id>.error}}`, `{{steps.<id>.lines}}`, `{{steps.<id>.json.<key>}}`.

Harnesses are saved as JSON in `.continued/harnesses/` and registered as skills, so the agent can call them (`{"action":"use-skill","skill":"<id>","input":"..."}`) and you can run one from chat with `/harness <id> <input>`. Eight built-in harnesses ship as examples; duplicate one to start from it. **New plant genomes (NCBI + papers)** lists every plant species with a genome assembly released in NCBI GenBank in a time window (the last month unless you type one, e.g. `last 2 weeks` or `since 2026-11-01`), with its three latest assemblies (level, size, submitter) and its genome paper from Europe PMC when there is one, looked up in parallel batches. **Recent genome papers by species** searches Europe PMC (journals and preprints) for papers that report a genome (assembly, reference genome, pangenome, telomere-to-telomere) of each species in a time window, all species in parallel, and returns a table plus CSV; type e.g. `Zea mays (maize); Hordeum vulgare; last 6 months`, or nothing for rice, Arabidopsis, tomato, maize and soybean over the last 12 months. It uses no model: every row is a record Europe PMC returned, and only the species names and dates leave your machine. **Blablador: which model should I use?** lists the models your token can reach, probes all of them in parallel with the same micro-tasks (and your own task, if you give one) and writes a comparison with a recommendation per use and links to the Blablador documentation. **Workspace health check** is the one to look at first: four lanes run in parallel (a multi-step git lane with its own LLM step, a TODO/FIXME grep, a test-file search and the file inventory), each with its own error policy, and a final LLM step turns them into a report that states plainly which checks failed. The Run tab shows each step live and lets you stop the run; when it finishes, **⬇ Markdown** saves the whole output and **⬇ CSV** saves the table of a harness that produces one. From the terminal, `enclave run` writes `output.md` (and `output.csv` when there is a table) to `.continued/harness-runs/`.

---

## Command line

The same engine runs from a terminal through `enclave-harness` (folder `cli/`, command `enclave`): `enclave run` executes a built-in or `.continued/harnesses/` harness against the current directory with terminal approval prompts, `enclave repro` runs it *N* times per model and reports structural stability, per-step output stability and approval determinism, and `enclave validate` / `export` / `models` / `probe` cover the document format, the three export formats, the reachable models and the model probe. See [cli/README.md](cli/README.md).

## Settings

| Setting | Default | Purpose |
| --- | --- | --- |
| `continued.ollama.baseUrl` | `http://localhost:11434` | Ollama server for local models and inline completion |
| `continued.agent.maxIterations` | `500` | Steps per agent run before it pauses; `0` = no limit |
| `continued.agent.maxRunMinutes` | `240` | Working time per agent run before it pauses; approval waits excluded; `0` = no limit |
| `continued.agent.maxConsecutiveFailures` | `4` | Failed, blocked or declined actions in a row before the run stops |
| `continued.agent.modelTimeoutMs` | `600000` | Hard cap for one model call in agent mode (retried once on timeout) |
| `continued.agent.modelStallTimeoutMs` | `90000` | Silence from the model before a call counts as stalled |
| `continued.agent.commandTimeoutMs` | `60000` | Timeout for shell commands run by the agent |
| `continued.agent.maxContextChars` | `80000` | History budget sent to the model (lower it for small local models) |
| `continued.agent.maxHistoryMessages` | `40` | Recent messages kept in the prompt |
| `continued.agent.maxToolOutputChars` | `40000` | Cap for `read-file` results returned to the model |

---

## Community Launch (v1.0.0 Stable)

`v1.0.0` marks Continued's stable, community-oriented plugin platform release.

### What's New

* Extensible plugin system with `tools`, `resources`, and `skills`
* Built-in plugin suite for file, search, terminal, and workspace context operations
* Plugin Manager UI with checkbox enable/disable
* In-UI creation for user plugins under `.continued/plugins/`
* User plugin actions: `Edit` and `Delete`

### Community First

* Contributions are welcome: see [CONTRIBUTING.md](CONTRIBUTING.md)
* Issue templates are included for bug reports, feature requests, and plugin showcases
* User plugins are workspace-local and can be versioned with your project

---

## Workspace Settings & Configurations

Enclave allows you to switch between model endpoints directly from the sidebar. Tap the **⚙️ (Settings Gear Icon)** at the top of the panel to bring up the Provider Registration panel.

### Setting up Cloud Providers (Blablador)
To connect your Helmholtz Blablador remote workspace models:
1. Click the **⚙️** icon in the sidebar control row.
2. Input your **Personal Access Token** obtained via your Helmholtz Codebase profile.
3. The panel will automatically query the API endpoint (`https://api.blablador.fz-juelich.de/v1/models`) and cleanly populate your dropdown menu with prefix tags like `blablador/alias-code`.

---

## Commands

* `Enclave: Add Cloud Provider` (`continued.addProvider`) — store an API key for OpenAI, Gemini, Anthropic or Blablador.
* `Enclave: Refresh Model List` (`continued.refreshModels`) — re-query every configured provider.

## Writing plugins

Open the 🔌 Plugin Manager, press **+ Tool**, **+ Skill** or **+ Resource**, give it a name and a description (the description is what the agent sees), and a JavaScript file is created under `.continued/plugins/` and opened for editing. Plugins are plain CommonJS modules:

```js
module.exports.tool = {
    id: 'count-lines-tool',
    name: 'Count Lines',
    version: '1.0.0',
    description: 'Count the lines of a file. args: { path }',
    enabled: false,
    source: 'user',
    async execute(args) {
        const fs = require('fs');
        return { lines: fs.readFileSync(args.path, 'utf-8').split('\n').length };
    },
};
```

Add `readOnly: true` for inspection-only tools (no approval prompts) or `touches(args) { return [args.path]; }` for tools that change files (so they land in Agent Changes). Enable it with the checkbox, then either let the agent call it (`{"action":"use-tool","tool":"count-lines-tool","args":{"path":"README.md"}}`) or call it yourself with `/tool count-lines-tool {"path":"README.md"}`. Use **↻ Reload** after editing a plugin file. See [PLUGIN_QUICK_START.md](PLUGIN_QUICK_START.md) for resources and skills.

## Built-in plugins

| Kind | Id | What it does |
| --- | --- | --- |
| tool | `read-file`, `write-file`, `delete-file` | Core file actions (also exposed as dedicated agent actions) |
| tool | `semantic-search`, `grep-search`, `open-file` | Find files by glob, search text, open a file at a line |
| tool | `run-command` | Shell command in the workspace root, guarded |
| tool | `list-directory`, `file-info` | Directory tree with sizes; size, line/word count, language and head of a file *(read-only)* |
| tool | `edit-file` | Find & replace inside a file (exact once, all, or regex) instead of rewriting it |
| tool | `append-file`, `move-file`, `copy-file`, `make-directory` | Small file operations, all revertable from Agent Changes |
| tool | `csv-preview`, `json-query` | Columns, row count and numeric stats of a CSV/TSV; dot-path lookup in JSON *(read-only)* |
| tool | `git-info` | status, diff, log, branches, show *(read-only)* |
| tool | `python-run`, `http-fetch` | Run a Python snippet/script; GET a public URL as text. **Disabled by default**, enable in Plugin Manager |
| tool | `model-catalog`, `model-probe` | List the models a provider offers you (Blablador by default); call one model with four mechanically checked micro-tasks and report pass/fail, latency and speed. Only the fixed prompts are sent *(read-only)* |
| resource | `workspace-files`, `project-info` | File inventory; detected manifests, package manager, scripts, dependencies, languages |
| resource | `git-summary`, `diagnostics`, `open-editors` | Branch/status/commits; current errors and warnings; open files, cursor and selection |
| resource | `dev-environment`, `system-info` | Installed toolchains with versions; OS, CPU, memory, Node, VS Code |
| skill | `project-snapshot-skill` | One Markdown report: project, git, problems, system |
| skill | `largest-files-skill` | Largest files in the workspace, e.g. `/skill largest-files-skill 30 .ts` |

Read-only tools never prompt for approval. Tools that change files declare which paths they touch, so their changes appear in the Agent Changes panel and can be reverted. User plugins can use the same two flags: `readOnly: true` and `touches(args) { return [path] }`.

## Evidence

Everything the papers report as executed — unit tests, CWL validation and end-to-end `cwltool` runs, the stub's request log, the reproducibility instrument, the adversarial conformance suite — is regenerated by one script and archived with dates and tool versions. The archive accompanies the manuscripts rather than this repository; the instruments themselves are here (`npm run test:unit`, `enclave repro`, `enclave conformance`, `enclave grounding`) and reproduce every number from a checkout.

## Development

```bash
npm install
npm run compile      # type-check, lint, bundle to dist/
npm run test:unit    # mocha tests for the action parser, guardrails and harness engine
./bundle.sh          # build artifacts/continued-<version>.vsix
./bundle.sh --install    # …and install it into VS Code
./bundle.sh --clean      # remove build intermediates without building
```

`bundle.sh` produces a production bundle, leaves the VSIX in `artifacts/`, and removes the
intermediates (`dist/`, `out/`) afterwards — on a failed build too. Pass `--keep-build` to
keep them for debugging.

`./publish.sh` pushes the VSIX in `artifacts/` to the VS Marketplace and Open VSX, and with
`--firefox` submits the Firefox build to addons.mozilla.org for review. Tokens are read from
`.env` in the repository root (`./publish.sh --init` writes an empty one; it is gitignored) or from the environment:
`VSCE_PAT`, `OVSX_PAT` and `WEB_EXT_API_KEY` / `WEB_EXT_API_SECRET`. `--dry-run` shows which
store is behind without needing any of them. The notes a store displays are the `CHANGELOG.md`
and `README.md` packed in the VSIX, so bump the version and write the changelog entry before
`./bundle.sh`.

Press F5 in VS Code to launch an Extension Development Host with the sidebar. If you have just
run `./bundle.sh`, the first build regenerates `dist/`.

---

## Prerequisites & Requirements

* **Local Inference:** To access local models offline, ensure you have [Ollama](https://ollama.com) running locally (`http://localhost:11434`) with at least one model pulled (e.g., `ollama pull llama3`).
* **Cloud Infrastructure:** A GitLab account registered with an EduGAIN or university network is required to claim your Blablador API token for remote usage.

---

## Release Notes

## 1.4.0

Agent runs now show as a single panel: one row per tool call with its outcome and duration, and the output folded away. They also finish more reliably: a repeated action gets its earlier result back instead of ending the run, and a run that has to stop answers with what it found. Harnesses you start run without approval prompts, and high-risk commands are skipped. The chat list gains pinning, reordering, renaming, *active N days ago*, Markdown download and search; the plugins screen gains search, a filter and compact rows. From the terminal, `enclave` now runs harnesses that use your own plugins and adds `enclave tools` and a search term for `enclave list`. Full list in [CHANGELOG.md](CHANGELOG.md).

## 1.3.0

A second genome harness, **New plant genomes (NCBI + papers)**, finds the plant species that have a new genome instead of checking a list. It covers every plant genome assembly NCBI GenBank released in the last month, or in a window you name, with up to three assemblies per species and the genome paper when Europe PMC has one. Harness results can now be downloaded from the Run tab as Markdown or CSV, and long outputs are no longer cut short in chat. Full list in [CHANGELOG.md](CHANGELOG.md).

## 1.2.0

A new built-in harness, **Recent genome papers by species**, in VS Code, the browser extension (0.4.0) and the `enclave` command line (0.2.0). It searches Europe PMC for papers that report a genome of each species in a time window, all species in parallel, and returns a table plus CSV, with no model involved. Your own plugins now reload without restarting VS Code: the plugins folder is watched, Reload reports what it loaded or skipped, Restricted Mode is explained in the panel, and plugin tools can find the project folder through `context.getWorkspaceFolder()`. Full list in [CHANGELOG.md](CHANGELOG.md).

## 1.1.0

First release under the name **Enclave** (formerly Continued); identifiers, settings and the `.continued/` folder are unchanged, so nothing migrates. One engine, three hosts: the harness engine and agent protocol now live in `core/` and run in VS Code, in the **Enclave** browser extension (Chrome side panel, Firefox sidebar) and from the terminal with `enclave-cli`. Harnesses travel as `.harness.json`, as a Markdown playbook or as Common Workflow Language, and **Run in a container** executes one with `cwltool` inside Podman. New instruments measure what the papers claim: `repro` (structural and per-step stability across runs), a conformance suite under an adversarial stub model, and a grounding check of quotes and numbers against the text a model was given. The agent is built for long runs: streamed model calls with stall detection, one retry on transient errors, a 4-hour time budget with approval waits excluded, 500 steps by default (both `0` = off), a stop after repeated failures, and notes you can send mid-run. Full list in [CHANGELOG.md](CHANGELOG.md).

## 1.0.1

The release that turns Continued from a chat assistant with file tags into a full agent platform: a hardened autonomous loop, real guardrails, a change-review panel, a visual harness builder for workflows, and a much larger set of built-in plugins.

### Harnesses: visual workflows
- New 🧩 **Harness** view with three tabs: **Harnesses** (pick, run with input, edit, duplicate, delete, open JSON), **Builder**, and **Run**.
- The Builder is an n8n-style flow canvas: Start → nodes → End. Click **+** on any connector to insert a step from a searchable menu, click a node to edit it in a properties panel, drag nodes onto any **+** to move them, press **⇶** to run a node in parallel with a new step, and add branches with **+ lane**.
- Step types: **Tool**, **Resource**, **Skill** (including other harnesses), **LLM**, **Parallel** lanes, **Sequence** groups and **For each** loops, nested freely.
- Rigorous error handling per step: *Stop*, *Continue*, *Retry then stop*, *Retry then continue*, with retries, timeouts and *Run only when* conditions (`{{steps.tests.status}} == failed`). Unresolved `{{variables}}` fail the step with a clear message.
- LLM steps are briefed with every earlier step's status, output and error and told never to invent missing data; `Expect: JSON` validates the reply with one corrected retry.
- Mutating steps follow the mode's approval rules and land in Agent Changes. The Run tab shows each step live with attempts, elapsed time, errors and collapsible output, plus a Stop button; nodes on the canvas light up with their status.
- Harnesses are JSON in `.continued/harnesses/` and are registered as skills: the agent can call them with `use-skill` (with input), and `/harness <id> <input>` runs one from chat. Runs are recorded in the conversation.
- Six built-in examples, led by **Workspace health check** (four parallel lanes incl. a multi-step git lane with its own LLM step, then a report that states which checks failed).

### Built-in plugins (20 new)
- **File tools:** `list-directory`, `file-info`, `edit-file` (find & replace: exact-once, all, or regex), `append-file`, `move-file`, `copy-file`, `make-directory`.
- **Data tools:** `csv-preview` (auto delimiter, column types, numeric stats, sample rows), `json-query` (dot-path lookup or shape summary).
- **OS tools:** `git-info` (status, diff, log, branches, show), `python-run` and `http-fetch` (both **disabled by default**; enable in Plugin Manager).
- **Resources:** `project-info`, `git-summary`, `diagnostics` (VS Code's current errors and warnings), `open-editors`, `dev-environment` (22 toolchains probed), `system-info`.
- **Skills:** `project-snapshot-skill`, `largest-files-skill`.
- Plugins can declare `args` (rendered as fields in the harness builder and shown to the agent), `readOnly: true` (never prompts for approval) and `touches(args)` (paths the tool changes, snapshotted so the change is revertable).

### Agent loop
- Typed action protocol (`core/agentActions.ts`) with a tolerant parser: prose or fences around JSON, `<think>` blocks, raw newlines inside strings, function-call shapes, legacy XML tags. Fixed a bug that stripped code fences out of file contents the model wanted to write.
- Provider calls are deduplicated in `src/llmClient.ts` with line-buffered streaming, cancellation, and JSON mode on Ollama, OpenAI, Gemini and Blablador (with automatic fallback when a gateway rejects it).
- The current task, the workspace file list and a **progress ledger** (read, written, deleted, failed) are in every prompt, so multi-file tasks keep their place.
- **No blind overwrites:** a write to a file not read in this run is refused and the current content is handed back in the same result.
- **Completion is verified:** a `final-answer` with no successful change behind it, or after a failed action, is challenged once; if the model insists, the answer is labelled *Not verified* in the chat and in history so the claim does not poison later turns.
- Reasoning-only replies (models that stop after thinking) and empty replies get up to two correction rounds; hallucinated `[TOOL RESULT]` text is rejected.
- Read-only actions run without prompts in Agent mode; writes, deletes, commands and plugin calls ask. Deny feeds `DECLINED` back to the model. Cancel aborts the in-flight model call.
- Enabled user plugins are callable via `use-tool`, `use-resource` and `use-skill`; disabled built-ins vanish from the action list.
- Every model call, raw reply, finish reason and tool result is logged to the **Continued** output channel.

### Guardrails (now actually wired in)
- Forbidden commands and pipelines (`sudo`, `rm -rf /`, `curl | sh`, fork bombs, block-device writes, …) are blocked per pipeline segment; risky commands (`rm -r`, `git push`, `git reset --hard`, redirects, global installs, outbound POSTs) need approval even in Auto-Edit.
- File paths are confined to the workspace; sensitive locations are refused; secrets are masked in command output.
- Configurable iteration cap, model timeout, command timeout and context budget; a loop that repeats the same action is stopped.

### UI
- **Plan mode** writes a plan and offers **Execute Plan** / **Edit Plan**.
- **Agent Changes** panel lists every file the agent created, modified or deleted, with per-file and bulk **Keep** / **Revert**.
- Plugin Manager: working create modal (type, name, description, optional code), **Edit** / **Delete** for user plugins, **Reload** and **Folder** buttons, cards with id, source, description and harness badges.
- File attachments (📎) are sent to the model as context; write-approval cards show a content preview; the status line states the mode's permission policy at run start.

### Fixes
- Send button no longer stays locked after a Chat reply, a `/plugins` command, or a provider error.
- Disabling a built-in plugin now persists across reloads.
- Agent sessions get a real title instead of "Session".
- Ollama URL is configurable (`continued.ollama.baseUrl`) and shared by chat, agent, harnesses and inline completion.
- Shell commands no longer assume `/bin/bash` on Windows.

### Settings, tests, docs
- New settings under `continued.ollama.*` and `continued.agent.*` (see the Settings table above).
- 41 unit tests for the action parser, guardrails and harness engine: `npm run test:unit`.
- README rewritten; new marketing site in `continued-web/`; README badges for Marketplace and Open VSX.

---

## 1.0.0

### Stable Platform Release
- Introduced the extensible plugin architecture for tools, resources, and skills
- Added the Plugin Manager UI with checkbox-based enable/disable controls
- Registered built-in file, search, terminal, and workspace resource plugins
- Enabled user-defined plugins from `.continued/plugins/` with workspace-scoped persistence

### Documentation
- Added full plugin architecture, quick start, diagrams, and implementation summary guides

### Stability
- Continued now ships as a stable extensible agent platform rather than a monolithic chat-only assistant

---
## 0.0.7

### Bug Fixes
- Fixed `continued.refreshModels` command never being registered — saving a cloud provider API key now correctly triggers a model list refresh in the sidebar dropdown
- Fixed agent tool-tag leakage in chat bubbles (`<run_shell .../>`, `<write_file ...>`, `<delete_file ...>`) so users now see clean assistant responses
- Fixed command/tool-call responses not being properly restored after reload

### Inline Code Completion
- New `ContinuedCompletionProvider` registered for all file types, powered by whichever model is currently selected in the sidebar
- Sends up to 2000 chars of prefix context and 500 chars of suffix for fill-in-the-middle (FIM) support
- Works with local **Ollama** (`/api/generate`) and cloud providers (**Blablador**, **OpenAI**, **Gemini**, **Anthropic**)
- Cancels in-flight requests immediately when you continue typing

### Persistence & State Restore
- Last selected model is saved and automatically restored on next launch
- Last active chat session is saved and auto-loaded when VS Code is relaunched — picks up exactly where you left off
- Session history and model preference are now workspace-scoped (per opened folder/workspace), so chats no longer bleed across unrelated projects

### Provider Coverage
- Added OpenAI chat/model support (`openai/...`)
- Added Gemini chat/model support (`gemini/...`)
- Added Anthropic chat/model support (`anthropic/...`)

### Agent & Tooling UX
- Agent can execute shell commands via `<run_shell command="..."/>` with approval in Agent Mode and automatic execution in Agent Auto-Edit
- Shell command results are now presented as assistant-style narrative responses with compact tool-result notes
- Command results are persisted into session history and restored with formatting

### Chat UI Improvements
- Cleaner Markdown rendering for headings, lists, links, blockquotes, inline code, and fenced code blocks
- Removed the blue left accent stripe from assistant responses
- Modernized command approval prompt to a cleaner, compact style

---
## 0.0.4

## 0.0.3

### Visual & UX
- Modern glassmorphic UI with fluid animations and pill-shaped inputs
- Native VS Code scrollbar integration

### Model Management
- Dynamic model syncing - no restart required for credential updates
- Instant model list refresh after API key configuration

### Session Management
- Improved session caching with clean title generation
- Individual chat deletion with × button interface

### Stability
- Stream buffer optimization with line-buffering for SSE parsing
- Enhanced error handling for broken JSON packets


### 0.0.2
### 0.0.1
* Initial Release of the modularized core.
* Implemented the sidebar panel architecture containing historic chat session caching.
* Added multi-mode execution: **Chat**, **Agent**, and **Agent Auto-Edit**.
* Unified Local Ollama tags with OpenAI-compatible streaming endpoints from Blablador.

---

**Enjoy a frictionless assistant experience with Enclave!**