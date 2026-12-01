#!/usr/bin/env python3
"""Build the workshop deck. Author: Ata Ul Haleem · Institute of Climate and Energy Systems (ICE-2), Forschungszentrum Jülich · a.haleem@fz-juelich.de

Usage: python3 tutorial/slides/make_slides.py  →  tutorial/slides/enclave-blablador-workshop.pptx

Every slide is plain text and tables so the deck can be regenerated and diffed. Speaker notes
carry what to say and which file to open. Edit this script, not the .pptx.
"""
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN
import pathlib

OUT = pathlib.Path(__file__).with_name('enclave-blablador-workshop.pptx')
INK, MUTED, ACCENT, PANEL = RGBColor(0x1f, 0x24, 0x30), RGBColor(0x5b, 0x65, 0x77), RGBColor(0x6d, 0x8b, 0xff), RGBColor(0xf3, 0xf5, 0xf9)

prs = Presentation()
prs.slide_width, prs.slide_height = Inches(13.333), Inches(7.5)
BLANK = prs.slide_layouts[6]

def text(slide, left, top, width, height, lines, size=18, color=INK, bold_first=False, mono=False):
    box = slide.shapes.add_textbox(Inches(left), Inches(top), Inches(width), Inches(height))
    tf = box.text_frame; tf.word_wrap = True
    for i, line in enumerate(lines):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        run = p.add_run(); run.text = line
        run.font.size = Pt(size); run.font.color.rgb = color
        run.font.name = 'JetBrains Mono' if mono else 'Inter'
        if bold_first and i == 0: run.font.bold = True
        p.space_after = Pt(6)
    return box

def slide(title, bullets=None, notes='', code=None, kicker=None):
    s = prs.slides.add_slide(BLANK)
    if kicker: text(s, 0.6, 0.35, 12, 0.4, [kicker], size=12, color=ACCENT, bold_first=True)
    text(s, 0.6, 0.7, 12, 1.0, [title], size=32, bold_first=True)
    y = 1.8
    if bullets:
        text(s, 0.6, y, 12.1 if not code else 6.2, 5.2, ['•  ' + b for b in bullets], size=18)
    if code:
        box = s.shapes.add_shape(1, Inches(7.0), Inches(1.8), Inches(5.7), Inches(5.0))
        box.fill.solid(); box.fill.fore_color.rgb = PANEL; box.line.color.rgb = PANEL
        text(s, 7.15, 1.9, 5.5, 4.9, code, size=11, mono=True)
    s.notes_slide.notes_text_frame.text = notes
    return s

def table(slide_, rows, left=0.6, top=1.9, width=12.1, col_widths=None, size=12):
    shape = slide_.shapes.add_table(len(rows), len(rows[0]), Inches(left), Inches(top), Inches(width), Inches(0.4 * len(rows)))
    t = shape.table
    for r, row in enumerate(rows):
        for c, val in enumerate(row):
            cell = t.cell(r, c); cell.text = str(val)
            for p in cell.text_frame.paragraphs:
                for run in p.runs: run.font.size = Pt(size); run.font.bold = (r == 0); run.font.name = 'Inter'
    if col_widths:
        for c, w in enumerate(col_widths): t.columns[c].width = Inches(w)
    return t

# 1 title
s = prs.slides.add_slide(BLANK)
text(s, 0.6, 2.2, 12, 1.2, ['Enclave + Blablador'], size=44, bold_first=True)
text(s, 0.6, 3.3, 12, 1.0, ['Reproducible agentic workflows on Helmholtz infrastructure'], size=24, color=MUTED)
text(s, 0.6, 4.4, 12, 0.9, ['Ata Ul Haleem', 'Institute of Climate and Energy Systems (ICE-2), Forschungszentrum Jülich · a.haleem@fz-juelich.de'], size=16, bold_first=True)
text(s, 0.6, 5.5, 12, 1.0, ['Workshop · VS Code, browser and command line · formerly Continued',
                            'Materials: tutorial/ in github.com/ataulhaleem/continued'], size=14, color=MUTED)
s.notes_slide.notes_text_frame.text = 'Two hours. Everyone needs a Blablador token before Part 2; send the link in the invitation.'

slide('What you will leave with', [
    'A model from Blablador answering inside VS Code, your browser and a terminal, with code and data staying where your institution says',
    'The difference between an agent (decides each step) and a harness (you decide the steps, the model is consulted where you put it)',
    'Six harnesses you ran yourself, as files you can commit, share and export to CWL',
    'Three ways to check what a model did: the run record, the grounding check and the reproducibility report',
], notes='Set expectations: this is about procedures with evidence, not about prompting tricks.', kicker='PART 0 · 5 min')

slide('Why local-first, why Blablador', [
    'Blablador: the Helmholtz inference service at JSC. Your token, your data stays on Helmholtz infrastructure, no third-party account',
    'Ollama: the same extension runs a model on your own laptop when even that is too far',
    'Enclave sends only what a step needs: the prompt, the files a harness read, tool results. No telemetry, no developer backend',
    'Every file write, delete and shell command is approval-gated; destructive commands are blocked outright',
], notes='Mention the privacy policy in the repository and the HIFIS note on responsible LLM use.', kicker='PART 1 · 15 min')

slide('Getting a Blablador token', [
    'helmholtz.cloud → Blablador → "API access" → log in with Helmholtz AAI (your institute account)',
    'The token is a bearer key for https://api.blablador.fz-juelich.de/v1 (OpenAI-compatible)',
    'Models are offered under aliases that follow the best current model: alias-fast, alias-large, alias-code, alias-huge, alias-embeddings',
    'Keep the token like a password. It expires; the extension tells you when a request is refused',
], notes='Guide: sdlaml.pages.jsc.fz-juelich.de/ai/guides/blablador_api_access/. Give five minutes here; it is the step that fails most often.',
      code=['# VS Code', '⚙️ Settings → Blablador token → Save', 'Model picker → "Blablador" group', '', '# Terminal', 'export ENCLAVE_BLABLADOR_KEY=...', 'enclave models', '', '# Browser', 'Options → Blablador (Helmholtz) token'], kicker='PART 2 · 15 min')

slide('Four modes, one permission policy each', [
    'Chat: streaming conversation, no tools',
    'Agent: an autonomous loop. Read-only steps run; every write, delete, command and plugin call asks first',
    'Auto-Edit: changes apply immediately into an Agent Changes panel (keep / revert per file); risky commands still ask',
    'Plan: a numbered plan first; one click hands it to the agent',
    'The trust contract holds under an adversarial model: ten conformance cases, run by enclave conformance',
], notes='Demo: switch modes mid-run; show the approval prompt in Agent mode and the Agent Changes panel in Auto-Edit.', kicker='PART 2')

slide('Agent versus harness', [
    'Agent: the model chooses the next action from the result of the last one. Flexible, but the procedure exists only in the transcript',
    'Harness: you draw the procedure (tools, resources, skills, model calls); it runs exactly those steps, in that order',
    'Only llm steps consult a model, so the non-deterministic positions of a run can be read off the file before it runs',
    'A harness is a JSON file: versioned, reviewed in a pull request, exported as a Markdown playbook or as CWL',
], notes='This is the central idea of the paper. Spend time here.', kicker='PART 3 · 30 min')

slide('Anatomy of a harness', [
    'id, name, input: what the run asks for',
    'steps: tool · resource · skill · llm · parallel · sequence · foreach',
    'Per step: onError (stop, continue, retry-then-stop, retry-then-continue), retries, timeoutMs, when',
    'Templates: {{input}}, {{steps.<id>.output}}, {{steps.<id>.json.<key>}}, {{steps.<id>.status}}, {{item}}',
    'An unresolved variable fails the step loudly; a declined step stops the run and is never retried',
], code=['{ "id": "03-grounded-summary",', '  "steps": [', '    { "id": "read", "type": "tool",', '      "pluginId": "read-file",', '      "args": { "filePath": "{{input}}" } },', '    { "id": "summary", "type": "llm",', '      "model": "blablador/alias-large",', '      "prompt": "Summarise the document in', '        the run context … quote verbatim,', '        copy numbers, say \'not reported\'" }', '  ],', '  "output": "{{steps.summary.output}}" }'],
      notes='Open tutorial/harnesses/03-grounded-summary.harness.json next to the Builder canvas so people see the two views of one file.', kicker='PART 3')

slide('The six workshop harnesses', [], notes='All six are in tutorial/harnesses/. 02 runs in VS Code and the browser only (it needs the model tools); the CLI has enclave probe for the same job.', kicker='PART 3')
table(prs.slides[-1], [
    ['#', 'Harness', 'Shows', 'Where it runs'],
    ['01', 'Hello Blablador', 'One llm step on alias-fast; the token works', 'VS Code · browser · CLI'],
    ['02', 'Which model should I use?', 'catalog → for-each probe in parallel → comparison', 'VS Code · browser (CLI: enclave probe)'],
    ['03', 'Grounded summary', 'Deterministic read, then a model that must quote; --check-grounding', 'VS Code · CLI'],
    ['04', 'Project health lanes', 'Three parallel lanes with error policies; an approval; a report that names failures', 'VS Code · CLI'],
    ['05', 'Two models, one prompt', 'alias-fast and alias-large side by side, judged by a third step', 'VS Code · browser · CLI'],
    ['06', 'One paragraph per file', 'for-each with a nested sequence, up to five files in parallel, merged', 'VS Code · CLI'],
], col_widths=[0.5, 2.6, 5.8, 3.2], size=12)

slide('Demo: which Blablador model should I use?', [
    'model-catalog lists what your token can reach; model-probe sends four fixed micro-tasks (instruction following, arithmetic, a small code task, structured output) plus your own task',
    'Nothing from the workspace is sent; the prompts are public text in core/harness/modelBench.ts',
    'Below: an excerpt from a probe archived on 23 September 2026. Aliases move; re-run before you choose',
], notes='Run harness 02 live if the network allows; otherwise show the archived table. Point out that the image models fail every task, which is the probe working.', kicker='PART 3')
table(prs.slides[-1], [
    ['Model', 'Tasks passed', 'Mean latency (s)', 'Speed (chars/s)'],
    ['alias-fast', '4/4', '0.7', '37'],
    ['alias-large', '4/4', '1.8', '13'],
    ['alias-code', '4/4', '19.1', '1'],
    ['alias-huge', '4/4', '2.8', '299'],
    ['alias-apertus', '4/4', '0.2', '92'],
    ['alias-eve', '3/4 (instruction following)', '0.5', '58'],
    ['FLUX.2-dev (image model)', '0/4', '33.7', '—'],
], top=4.2, col_widths=[3.6, 3.2, 2.6, 2.6], size=12)

slide('Demo: the reading researcher, in the browser', [
    'Open an article or a PDF in a tab; the sidebar reads it page by page with [page n] markers',
    'Built-in harnesses: extract quantitative results · answer a question from this article · referee-style review · compare two articles · summarise',
    'Every llm step is told: point at a passage, copy numbers exactly, say "not reported" when the text is silent',
    'The read step\'s output is kept next to the model\'s in the run record, so any quotation can be checked',
    'Local PDFs: Chrome reads them with file access on; Firefox needs the paperclip (a browser rule, not ours)',
], notes='Use a public preprint. Run "extract quantitative results" and open the run record to show the read step beside the model step.', kicker='PART 4 · 20 min')

slide('Demo: the same harness from the terminal', [
    'enclave run <harness> --model blablador/alias-fast: same engine, same document, approvals on the terminal',
    'enclave run … --check-grounding: quotes and numbers in model steps looked up in the read steps',
    'enclave repro <harness> --runs 10 --model A --model B: structural stability, per-step output stability, approval determinism',
    'enclave conformance: ten adversarial cases through the host with a stub model, both approval modes',
    'tutorial/cli/run-workshop.sh runs the whole sequence; --stub needs no token and no network',
], code=['$ enclave run tutorial/harnesses/03-grounded-summary.harness.json \\', '    --input tutorial/data/article.md \\', '    --model blablador/alias-large --check-grounding', '', '$ enclave repro tutorial/harnesses/04-project-health-lanes.harness.json \\', '    --input tutorial/data/project --runs 5 \\', '    --model blablador/alias-fast --yes', '', '$ enclave export tutorial/harnesses/04-project-health-lanes.harness.json \\', '    --format cwl --out exports/', '$ cwltool --validate exports/04-project-health-lanes.cwl'], kicker='PART 5 · 20 min')

slide('Taking a harness elsewhere', [
    'JSON: re-imports exactly in any Enclave host',
    'Markdown playbook: the procedure as prose, for Codex, OpenCode, Hermes, Continue.dev or a chat window',
    'CWL v1.2: one generic Python runner tool, one CWL step per harness step; error policies and conditions survive as a status output',
    '"Run in a container" (VS Code): dependency analysis → Containerfile → cwltool inside Podman → output.txt and run_record.json on disk',
    'Reproducibility is a measurement, not a promise: run it N times and read the three numbers',
], notes='Show the CWL file briefly; the point is that an independent engine runs it, not the syntax.', kicker='PART 5')

slide('Responsible use on an institutional service', [
    'Blablador is shared: one probe over every model is fine once; do not loop it in a harness without a maxItems',
    'A model step\'s output is text. It acts only through a tool step you placed, under the approval policy of the mode',
    'Grounding rates below 1.0 are the normal case; read what could not be found before you trust a summary',
    'Keep the token out of files you commit; the CLI reads it from the environment or a gitignored .env',
    'HIFIS: Using LLMs responsibly (hifis.net/tips/2025/05/05/tip-llm/)',
], kicker='PART 6 · 10 min')

slide('Exercises', [
    '1  Run 01 with your own question; change the alias to alias-large and compare latency in the run record',
    '2  Run 03 with --check-grounding; find the sentence the model did not quote, and the "not reported" items',
    '3  Run 04; read the failing test it names; fix the FIXME in fasta.py; run again and watch the report change',
    '4  Edit 05 so the judge is alias-fast and the answerers are alias-large; does the verdict change?',
    '5  Export 04 to CWL and validate it with cwltool; then run it in a container from VS Code',
    'Solutions and expected outputs: tutorial/exercises.md',
], kicker='HANDS-ON')

slide('Links', [
    'Repository, releases, discussions: github.com/ataulhaleem/continued',
    'VS Code Marketplace: marketplace.visualstudio.com/items?itemName=AtaUlHaleem.continued',
    'Open VSX: open-vsx.org/extension/AtaUlHaleem/continued',
    'Firefox: addons.mozilla.org/firefox/addon/continued',
    'Harness format: docs/harness-schema.md · CLI: cli/README.md',
    'Blablador: models and aliases · API access · in VS Code (sdlaml.pages.jsc.fz-juelich.de/ai/guides/)',
])

prs.save(OUT)
print('wrote', OUT, 'slides:', len(prs.slides))
