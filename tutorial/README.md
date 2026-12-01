# Enclave + Blablador workshop

**Author:** Ata Ul Haleem, Institute of Climate and Energy Systems (ICE-2), Forschungszentrum Jülich,
[a.haleem@fz-juelich.de](mailto:a.haleem@fz-juelich.de). Licensed with the repository (MIT).

Hands-on materials for a two-hour session on reproducible agentic workflows with
[Enclave](https://github.com/ataulhaleem/continued) (formerly Continued) and
[Blablador](https://helmholtz.cloud/services/?serviceID=d7d5c597-a2f6-4bd1-b71e-4d6499d98570),
the Helmholtz inference service. Everything here runs on the real engine: the six harnesses are
ordinary `.harness.json` documents that validate, import and export like any other.

| Folder | What is in it |
| --- | --- |
| `slides/` | The deck (`enclave-blablador-workshop.pptx`, PDF copy) and the script that generates it. Edit `make_slides.py`, not the .pptx. |
| `harnesses/` | Six harnesses, numbered in teaching order. Import them in VS Code (🧩 → Import) or pass the path to `enclave run`. |
| `data/` | A short article with invented numbers for the grounding exercise, and a two-file Python project with a TODO, a FIXME and one failing test. |
| `cli/` | `run-workshop.sh` runs the whole sequence from the terminal; `--stub` rehearses it with no token and no network. |
| `exercises.md` | Five exercises with expected outcomes and what to look at in the run record. |

## Before the session

Participants need, in this order:

1. **A Blablador token.** [API access guide](https://sdlaml.pages.jsc.fz-juelich.de/ai/guides/blablador_api_access/):
   log in with the Helmholtz AAI account of your institute, create a token, keep it like a password.
   This is the step that most often fails on the day, so ask for it in the invitation.
2. **VS Code with Enclave** from the [Marketplace](https://marketplace.visualstudio.com/items?itemName=AtaUlHaleem.continued)
   or [Open VSX](https://open-vsx.org/extension/AtaUlHaleem/continued). Paste the token under ⚙️ → *Blablador (Helmholtz) token*.
3. **A clone of this repository**, opened as the workspace, so the sample data and harnesses are at hand.
4. Optional, for Part 5: Node 20+ and the CLI (`npm install -g ./artifacts/enclave-harness-<version>.tgz` from a release),
   `cwltool` (`pip install cwltool`) and Podman for the container run.
5. Optional, for Part 4: the browser extension ([Firefox](https://addons.mozilla.org/firefox/addon/continued/),
   Chrome via *Load unpacked* from a release zip) with the same token in its options page.

## Agenda

| Part | Minutes | Content | Material |
| --- | --- | --- | --- |
| 0 | 5 | What you will leave with | slides 1–2 |
| 1 | 15 | Local-first, the trust contract, four modes | slides 3–5; a live Agent run with an approval prompt |
| 2 | 15 | Connecting Blablador; aliases; the model picker | slide 4; harness 01 |
| 3 | 30 | Agent versus harness; anatomy; the six harnesses | slides 6–9; harnesses 02, 03, 04 in the 🧩 view |
| 4 | 20 | The reading researcher: research harnesses on a PDF in the browser | slide 10; a public preprint |
| 5 | 20 | The terminal: run, grounding, repro, conformance, export, container | slides 11–12; `cli/run-workshop.sh` |
| 6 | 10 | Responsible use; exercises; links | slides 13–15; `exercises.md` |

## The harnesses

| File | Shows | Hosts |
| --- | --- | --- |
| `01-blablador-hello` | One `llm` step on `blablador/alias-fast`. Proves the token works and shows the only place a model is consulted. | VS Code, browser, CLI |
| `02-which-model` | `model-catalog` → `foreach` over the ids, up to six probes in parallel → comparison. Sends only fixed prompts and your task. | VS Code, browser. The CLI has `enclave probe --provider blablador` for the same job. |
| `03-grounded-summary` | A deterministic `read-file`, then a model that must quote verbatim and copy numbers. Run with `--check-grounding`. | VS Code, CLI |
| `04-project-health-lanes` | Three parallel lanes with different error policies, a `run-command` that asks for approval, and a report that names failures. | VS Code, CLI |
| `05-two-models-one-prompt` | `alias-fast` and `alias-large` answer the same prompt at once; a third `llm` step compares them with quotations. | VS Code, browser, CLI |
| `06-annotate-files` | `foreach` with a nested `sequence` (read, describe), five files in parallel, then a merge step. | VS Code, CLI |

Every `llm` step names its Blablador alias explicitly, so the harness documents are the
procedure *and* the model choice. Change an alias in the file and the change is reviewable.

## Running from the terminal

```bash
export ENCLAVE_BLABLADOR_KEY=...        # or put it in tutorial/cli/.env (gitignored)
./tutorial/cli/run-workshop.sh          # validate, run 01 03 04 05 06, repro, CWL export, probe
./tutorial/cli/run-workshop.sh --stub   # the same sequence against a local stub model
```

The stub returns a fixed reply, so with `--stub` every model step "succeeds" with no content.
That mode is for rehearsing the mechanics (approvals, error policies, the grounding check, repro)
on a train without a token; the content of the reports only appears with a real model.
Run records land in `tutorial/cli/runs/<timestamp>/`.

## Adapting the workshop

- Swap `data/article.md` for a preprint from your own field; keep the "What is not in this text"
  section, it is what makes the grounding exercise bite.
- The aliases `alias-fast` and `alias-large` follow Blablador's current best models; the
  [models page](https://sdlaml.pages.jsc.fz-juelich.de/ai/guides/blablador_models/) lists what they
  resolve to today. Harness 02 shows the same information from the inside.
- The deck is generated by `slides/make_slides.py` with python-pptx; change the text there and
  rerun it so the PDF copy stays in step.
