#!/usr/bin/env bash
#
# Run the workshop harnesses from the terminal with the enclave CLI.
# Author: Ata Ul Haleem · Institute of Climate and Energy Systems (ICE-2), Forschungszentrum Jülich · a.haleem@fz-juelich.de
#
#   ./tutorial/cli/run-workshop.sh            against Blablador (needs ENCLAVE_BLABLADOR_KEY)
#   ./tutorial/cli/run-workshop.sh --stub     against a local stub model: no token, no network;
#                                             checks that every harness's control structure runs
#   ./tutorial/cli/run-workshop.sh --validate-only
#
# The Blablador token: https://sdlaml.pages.jsc.fz-juelich.de/ai/guides/blablador_api_access/
# Put it in the environment (export ENCLAVE_BLABLADOR_KEY=...) or in tutorial/cli/.env (gitignored).

set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
cd "$ROOT"

ENCLAVE="${ENCLAVE:-}"
if [[ -z "$ENCLAVE" ]]; then
  if command -v enclave >/dev/null 2>&1; then ENCLAVE=enclave
  elif [[ -f cli/dist/enclave.js ]]; then ENCLAVE="node cli/dist/enclave.js"
  else echo "enclave CLI not found: npm install -g ./artifacts/enclave-harness-*.tgz, or build cli/"; exit 1; fi
fi

MODE=blablador; HDIR=tutorial/harnesses
for a in "$@"; do case "$a" in --stub) MODE=stub ;; --validate-only) MODE=validate ;; *) echo "unknown argument $a"; exit 1 ;; esac; done
[[ -f "$HERE/.env" ]] && { set -a; . "$HERE/.env"; set +a; }

OUT="$HERE/runs/$(date +%Y%m%d-%H%M%S)"; mkdir -p "$OUT"
log() { printf "\n\033[1;34m==> %s\033[0m\n" "$1"; }

log "Validating the six harness documents"
for f in tutorial/harnesses/*.harness.json; do $ENCLAVE validate "$f"; done
[[ "$MODE" == "validate" ]] && exit 0

STUB_PID=""
if [[ "$MODE" == "stub" ]]; then
  PORT=18777
  log "Starting the stub model on :$PORT (every reply is 'STUB REPLY <prompt length>')"
  python3 "$HERE/stub-llm.py" "$PORT" "$OUT/stub-requests.jsonl" & STUB_PID=$!
  trap '[[ -n "$STUB_PID" ]] && kill "$STUB_PID" 2>/dev/null || true' EXIT
  sleep 1
  export ENCLAVE_OLLAMA_URL="http://127.0.0.1:$PORT"
  MODEL=stub
  # The harnesses pin Blablador aliases on their llm steps. The stub stands in for every model,
  # so run copies with the pins removed; every llm step then uses --model stub.
  H="$OUT/stub-harnesses"; mkdir -p "$H"
  for f in tutorial/harnesses/*.harness.json; do
    python3 - "$f" "$H/$(basename "$f")" <<'PY'
import json, sys
def strip(step):
    step.pop('model', None)
    for child in step.get('steps', []): strip(child)
doc = json.load(open(sys.argv[1]))
for step in doc['harness']['steps']: strip(step)
json.dump(doc, open(sys.argv[2], 'w'), indent=2)
PY
  done
  HDIR="$H"
else
  HDIR=tutorial/harnesses
  [[ -n "${ENCLAVE_BLABLADOR_KEY:-}" ]] || { echo "ENCLAVE_BLABLADOR_KEY is not set"; exit 1; }
  MODEL=blablador/alias-fast
  log "Models reachable with this token"
  $ENCLAVE models | head -20
fi

log "01 · Hello Blablador"
$ENCLAVE run "$HDIR/01-blablador-hello.harness.json" --input "What is a pangenome graph?" --model "$MODEL" --out "$OUT" | tail -n 8 || echo "  (run failed: see the record above)"

log "03 · Grounded summary, with the grounding check"
$ENCLAVE run "$HDIR/03-grounded-summary.harness.json" --input tutorial/data/article.md --model "$MODEL" --check-grounding --out "$OUT" | tail -n 25 || echo "  (run failed: see the record above)"

log "04 · Project health lanes (the test lane runs a command: --yes grants it)"
$ENCLAVE run "$HDIR/04-project-health-lanes.harness.json" --input tutorial/data/project --model "$MODEL" --yes --out "$OUT" | tail -n 20 || echo "  (run failed: see the record above)"

log "05 · Two models, one prompt"
$ENCLAVE run "$HDIR/05-two-models-one-prompt.harness.json" --input "Explain a pangenome graph to a plant breeder in five sentences." --model "$MODEL" --out "$OUT" | tail -n 12 || echo "  (run failed: see the record above)"

log "06 · One paragraph per file"
$ENCLAVE run "$HDIR/06-annotate-files.harness.json" --input "tutorial/data/project/**/*.py" --model "$MODEL" --out "$OUT" | tail -n 12 || echo "  (run failed: see the record above)"

log "Reproducibility: harness 04 three times (exit code 2 would mean a deterministic step varied)"
$ENCLAVE repro "$HDIR/04-project-health-lanes.harness.json" --input tutorial/data/project --runs 3 --model "$MODEL" --yes --out "$OUT/repro" | tail -n 15 || echo "  (repro exit code $?)"

log "Export harness 04 as CWL (run it later with cwltool, or 'Run in a container' in VS Code)"
$ENCLAVE export "$HDIR/04-project-health-lanes.harness.json" --format cwl --out "$OUT/cwl" && ls "$OUT/cwl"

if [[ "$MODE" == "blablador" ]]; then
  log "02 · Which Blablador model? (probes up to six models; a few minutes)"
  $ENCLAVE probe --provider blablador | tail -n 20
fi

log "Done — run records in $OUT"
