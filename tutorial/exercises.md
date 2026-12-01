# Exercises

*Ata Ul Haleem, ICE-2, Forschungszentrum Jülich · a.haleem@fz-juelich.de*

Each exercise names the harness, what to do, what you should see, and where to look in the run
record. Run records are written by every host: VS Code keeps them in the Run tab and in the
conversation; the CLI writes `tutorial/cli/runs/<timestamp>/<harness>-<time>/run.json`.

## 1 · The token works, and where latency comes from

Run `01-blablador-hello` with a question of your own. In the run record, note the step's
elapsed time. Change `"model": "blablador/alias-fast"` to `"blablador/alias-large"` in the file
(or in the properties panel of the 🧩 Builder), run again, and compare.

*Expected:* both runs succeed with one `llm` step. The large alias answers in more words and
takes longer; the probe table on slide 9 says by roughly how much. If the step fails with 401,
the token is wrong or expired; with 404, the alias no longer exists and the models page says what
replaced it.

## 2 · Did the model quote the text?

Run `03-grounded-summary` on `tutorial/data/article.md`. From the CLI add `--check-grounding`;
in VS Code, open the run record and compare the model's table with the `read` step's output.

*Expected:* the quantitative table lists numbers such as 41,206 SVs, 83% transposable-element
overlap, 9.7 and 4.1 SVs per Mb, 1,842 genes and 0.38 log2 units, each with its quoted sentence.
The three items the article withholds (sequencing depth, N50, reference version) must read
"not reported". The grounding check lists any quotation or number it could not find in the read
step; a rate below 1.0 is normal, and the list is what you read before trusting the summary.

## 3 · A report that names its failures

Run `04-project-health-lanes` on `tutorial/data/project`. In Agent mode the test lane asks for
approval to run `python3 -m unittest discover -s tutorial/data/project/tests -v`; allow it. Read the report, then
decline the same prompt on a second run.

*Expected, first run:* the report quotes one failing test, `test_gc_content_ignores_ambiguity_codes`,
lists the TODO in `parse_header` and the FIXME in `gc_content`, and says the inventory found one
test file. *Second run:* a declined step is not a failure and is never retried: the run stops at
the test lane, and the record shows `declined` rather than `failed`.

Then fix the FIXME so that ambiguity codes do not count towards the length (filter the sequence
to the four bases before dividing), run again, and watch the test section change.

## 4 · Who judges the judge?

In `05-two-models-one-prompt`, swap the aliases: the two answerers become `alias-large`, the
judge becomes `alias-fast`. Run both versions with the same prompt.

*Expected:* the table cells quote the replies, so you can check each judgement against the text it
cites. Note which verdicts change when the judge changes. The point of the exercise is that the
comparison step is itself a model step: it is an opinion with evidence, and the harness makes the
evidence inspectable.

## 5 · The same procedure, under a different engine

Export `04-project-health-lanes` to CWL and validate it:

```bash
enclave export tutorial/harnesses/04-project-health-lanes.harness.json --format cwl --out exports/
cwltool --validate exports/04-project-health-lanes.cwl
```

Open the `.cwl` file: one generic runner tool, one CWL step per harness step, and the error
policy of the test lane expressed as a `status` output rather than an exception. Then, in VS Code,
run the same harness with *Run in a container*: the confirmation dialog states exactly what is
built, mounted and reachable, and `output.txt` plus `run_record.json` appear under
`.continued/harness-runs/`.

*Expected:* validation passes; the container run produces the same step statuses as the
in-editor run. If `cwltool` or Podman is missing, the dialog says which, before anything is built.

## Going further

- `enclave repro tutorial/harnesses/04-project-health-lanes.harness.json --input tutorial/data/project --runs 5 --model blablador/alias-fast --yes`
  reports three numbers: structural stability, per-step output stability and approval determinism.
  Every step except the report step should be stable across runs.
- `enclave conformance` runs ten adversarial cases through the terminal host with a stub model and
  reports whether the trust contract held, under both approval modes.
- Build your own: duplicate harness 03 in the 🧩 Builder, point the read step at a file of yours,
  and give the model step the quotation rule. Export it as a Markdown playbook and read what another
  agent would be told.
