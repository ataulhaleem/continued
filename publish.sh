#!/usr/bin/env bash
#
# Publish the current release to the stores.
#
#   ./publish.sh                 VS Marketplace + Open VSX (the VSIX in artifacts/)
#   ./publish.sh --firefox       …and submit the Firefox build to addons.mozilla.org for review
#   ./publish.sh --npm           …and publish the CLI (enclave-harness) to npm
#   ./publish.sh --dry-run       show what would be published and which store is behind; no tokens needed
#   ./publish.sh --marketplace-only | --openvsx-only | --firefox-only | --npm-only
#   ./publish.sh --build         run ./bundle.sh first so artifacts/ matches the working tree
#   ./publish.sh --init          write an empty .env with the expected keys (does not overwrite one)
#
# Tokens are read from .env in the repository root (gitignored, KEY=value lines; ./publish.sh --init
# writes an empty one) or from the environment, and are never printed or passed on the command line:
#   VSCE_PAT             Azure DevOps personal access token, scope "Marketplace (Manage)"
#                        https://dev.azure.com → User settings → Personal access tokens
#   OVSX_PAT             Open VSX access token, https://open-vsx.org/user-settings/tokens
#   WEB_EXT_API_KEY      AMO API key (JWT issuer),   https://addons.mozilla.org/developers/addon/api/key/
#   WEB_EXT_API_SECRET   AMO API secret (JWT secret)
#   NPM_TOKEN            npm granular access token with publish rights, https://www.npmjs.com/settings/~/tokens
#
# Release notes: both VS Code stores take them from the CHANGELOG.md and README.md packed inside
# the VSIX, so the notes shown on the listing are whatever bundle.sh packaged. The Marketplace
# display name and description come from package.json the same way.

set -euo pipefail
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

EXT_PUBLISHER="AtaUlHaleem"
EXT_NAME="continued"            # the Marketplace / Open VSX identifier; it never changes
AMO_SLUG="continued"            # the Firefox listing's slug. Its display name is edited in the AMO Developer Hub, not taken from the manifest

log()  { printf "\n\033[1;34m==> %s\033[0m\n" "$1"; }
warn() { printf "\n\033[1;33m[warn]\033[0m %s\n" "$1"; }
fail() { printf "\n\033[1;31m[error]\033[0m %s\n" "$1"; exit 1; }
need_cmd() { command -v "$1" >/dev/null 2>&1 || fail "Missing required command: $1"; }

DRY_RUN=false; BUILD=false; INIT=false
DO_MARKETPLACE=true; DO_OPENVSX=true; DO_FIREFOX=false; DO_NPM=false
for arg in "$@"; do
  case "$arg" in
    --dry-run) DRY_RUN=true ;;
    --build) BUILD=true ;;
    --init) INIT=true ;;
    --firefox) DO_FIREFOX=true ;;
    --npm) DO_NPM=true ;;
    --npm-only) DO_MARKETPLACE=false; DO_OPENVSX=false; DO_FIREFOX=false; DO_NPM=true ;;
    --marketplace-only) DO_OPENVSX=false; DO_FIREFOX=false; DO_NPM=false ;;
    --openvsx-only) DO_MARKETPLACE=false; DO_FIREFOX=false; DO_NPM=false ;;
    --firefox-only) DO_MARKETPLACE=false; DO_OPENVSX=false; DO_FIREFOX=true; DO_NPM=false ;;
    -h|--help) sed -n '2,24p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) fail "Unknown argument: $arg" ;;
  esac
done

need_cmd node; need_cmd npx; need_cmd curl

if [[ "$INIT" == "true" ]]; then
  [[ -f .env ]] && fail ".env already exists; edit it instead"
  cat > .env <<'ENV'
# Tokens for ./publish.sh. This file is gitignored; never commit it.
# VS Marketplace: Azure DevOps personal access token, organisation "All accessible", scope Marketplace > Manage
VSCE_PAT=
# Open VSX: https://open-vsx.org/user-settings/tokens
OVSX_PAT=
# Firefox (addons.mozilla.org), only for --firefox: https://addons.mozilla.org/developers/addon/api/key/
WEB_EXT_API_KEY=
WEB_EXT_API_SECRET=
# npm, only for --npm: granular access token with publish rights, https://www.npmjs.com/settings/~/tokens
NPM_TOKEN=
ENV
  chmod 600 .env
  echo "Wrote .env — fill in the tokens."; exit 0
fi

# .env: KEY=value lines, # comments and blank lines; a variable already set in the environment wins.
if [[ -f .env ]]; then
  while IFS= read -r line || [[ -n "$line" ]]; do
    line="${line%%#*}"; line="${line//$'\r'/}"
    [[ "$line" =~ ^[[:space:]]*([A-Za-z_][A-Za-z0-9_]*)[[:space:]]*=[[:space:]]*(.*)$ ]] || continue
    key="${BASH_REMATCH[1]}"; value="${BASH_REMATCH[2]}"
    value="${value%"${value##*[![:space:]]}"}"                       # trim trailing spaces
    [[ "$value" =~ ^\"(.*)\"$ || "$value" =~ ^\'(.*)\'$ ]] && value="${BASH_REMATCH[1]}"  # strip quotes
    if [[ -n "$value" && -n "${!key:-}" && "${!key}" != "$value" ]]; then
      warn "$key is set in your shell and differs from .env; the shell value is used. Run 'unset $key' to use .env."
    fi
    [[ -n "$value" && -z "${!key:-}" ]] && export "$key=$value"
  done < .env
fi

if [[ "$BUILD" == "true" ]]; then
  log "Building artifacts"
  ./bundle.sh
fi

VERSION="$(node -p "require('./package.json').version")"
VSIX="artifacts/${EXT_NAME}-${VERSION}.vsix"
BROWSER_VERSION="$(node -p "require('./browser-plugin/package.json').version")"
CLI_VERSION="$(node -p "require('./cli/package.json').version")"
# Leading ./ : without it npm reads "artifacts/<file>" as a GitHub user/repo shorthand and tries to clone it.
CLI_TGZ="./artifacts/enclave-harness-${CLI_VERSION}.tgz"
FIREFOX_DIR="browser-plugin/dist/firefox"
SOURCE_ZIP="artifacts/enclave-source-${BROWSER_VERSION}.zip"

# ---- what is live now -------------------------------------------------------------------
marketplace_version() {
  curl -sf -X POST "https://marketplace.visualstudio.com/_apis/public/gallery/extensionquery" \
    -H "Content-Type: application/json" -H "Accept: application/json;api-version=3.0-preview.1" \
    -d "{\"filters\":[{\"criteria\":[{\"filterType\":7,\"value\":\"${EXT_PUBLISHER}.${EXT_NAME}\"}],\"pageSize\":1}],\"flags\":1}" \
    | grep -o '"version":"[^"]*"' | head -1 | cut -d'"' -f4
}
openvsx_version() {
  curl -sf "https://open-vsx.org/api/${EXT_PUBLISHER}/${EXT_NAME}" \
    | node -p "JSON.parse(require('fs').readFileSync(0,'utf8')).version"
}
npm_version() {
  curl -sf "https://registry.npmjs.org/enclave-harness/latest" | node -p "JSON.parse(require('fs').readFileSync(0,'utf8')).version"
}
amo_version() {
  curl -sf "https://addons.mozilla.org/api/v5/addons/addon/${AMO_SLUG}/" \
    | node -p "JSON.parse(require('fs').readFileSync(0,'utf8')).current_version.version"
}

log "Release ${VERSION} (browser ${BROWSER_VERSION})"
MP_LIVE="$(marketplace_version || echo '?')"; OV_LIVE="$(openvsx_version || echo '?')"; AMO_LIVE="$(amo_version || echo '?')"; NPM_LIVE="$(npm_version 2>/dev/null || echo 'none')"
printf "  VS Marketplace  live %-8s → %s\n" "$MP_LIVE" "$VERSION"
printf "  Open VSX        live %-8s → %s\n" "$OV_LIVE" "$VERSION"
printf "  Firefox (AMO)   live %-8s → %s%s\n" "$AMO_LIVE" "$BROWSER_VERSION" "$([[ "$DO_FIREFOX" == "true" ]] || echo '   (not selected; pass --firefox)')"
printf "  npm             live %-8s → %s%s\n" "$NPM_LIVE" "$CLI_VERSION" "$([[ "$DO_NPM" == "true" ]] || echo '   (not selected; pass --npm)')"

[[ -f "$VSIX" ]] || fail "VSIX not found: $VSIX — run ./bundle.sh (or pass --build)"
PACKED_VERSION="$(unzip -p "$VSIX" extension/package.json | node -p "JSON.parse(require('fs').readFileSync(0,'utf8')).version")"
[[ "$PACKED_VERSION" == "$VERSION" ]] || fail "VSIX contains version $PACKED_VERSION but package.json says $VERSION — rebuild first"
unzip -p "$VSIX" extension/changelog.md | grep -q "\[${VERSION}\]" || warn "CHANGELOG inside the VSIX has no [${VERSION}] entry; the store will show stale notes"

skip_if_live() {  # $1 store name, $2 live version, $3 wanted version (default: the VSIX version)
  local want="${3:-$VERSION}"
  if [[ "$2" == "$want" ]]; then warn "$1 already has $want; skipping."; return 0; fi
  return 1
}

if [[ "$DRY_RUN" == "true" ]]; then
  log "Dry run — nothing published"
  [[ "$DO_MARKETPLACE" == "true" ]] && { [[ -n "${VSCE_PAT:-}" ]] && echo "  VSCE_PAT: set" || echo "  VSCE_PAT: not set"; }
  [[ "$DO_OPENVSX" == "true" ]] && { [[ -n "${OVSX_PAT:-}" ]] && echo "  OVSX_PAT: set" || echo "  OVSX_PAT: not set"; }
  [[ "$DO_FIREFOX" == "true" ]] && { [[ -n "${WEB_EXT_API_KEY:-}" && -n "${WEB_EXT_API_SECRET:-}" ]] && echo "  AMO keys: set" || echo "  AMO keys: not set"; }
  [[ "$DO_NPM" == "true" ]] && { [[ -n "${NPM_TOKEN:-}" ]] && echo "  NPM_TOKEN: set" || echo "  NPM_TOKEN: not set"; }
  exit 0
fi

# ---- VS Marketplace --------------------------------------------------------------------------
if [[ "$DO_MARKETPLACE" == "true" ]] && ! skip_if_live "VS Marketplace" "$MP_LIVE"; then
  [[ -n "${VSCE_PAT:-}" ]] || fail "VSCE_PAT is not set (Azure DevOps token with Marketplace > Manage scope)"
  log "Publishing $VSIX to the VS Marketplace"
  # vsce reads VSCE_PAT from the environment; nothing secret goes on the command line.
  # A version that was uploaded earlier but is still in Microsoft's verification queue is not
  # visible to the public API yet, so "already exists" here means done, not failed.
  if out="$(npx --yes @vscode/vsce publish --packagePath "$VSIX" 2>&1)"; then
    echo "$out" | grep -v "DeprecationWarning\|trace-deprecation" || true
    echo "  https://marketplace.visualstudio.com/items?itemName=${EXT_PUBLISHER}.${EXT_NAME}  (listing updates within a few minutes)"
  elif grep -q "already exists" <<<"$out"; then
    warn "VS Marketplace already has ${VERSION} (uploaded earlier; it may still be verifying). Status: https://marketplace.visualstudio.com/manage/publishers/${EXT_PUBLISHER}"
  else
    echo "$out"; fail "VS Marketplace publish failed"
  fi
fi

# ---- Open VSX ----------------------------------------------------------------------------
if [[ "$DO_OPENVSX" == "true" ]] && ! skip_if_live "Open VSX" "$OV_LIVE"; then
  [[ -n "${OVSX_PAT:-}" ]] || fail "OVSX_PAT is not set (https://open-vsx.org/user-settings/tokens)"
  log "Publishing $VSIX to Open VSX"
  # ovsx reads OVSX_PAT from the environment. The namespace exists already (1.0.0 is live);
  # a fresh account would need: npx ovsx create-namespace AtaUlHaleem
  if out="$(npx --yes ovsx publish "$VSIX" 2>&1)"; then
    echo "$out" | grep -v "DeprecationWarning\|trace-deprecation" || true
    echo "  https://open-vsx.org/extension/${EXT_PUBLISHER}/${EXT_NAME}"
  elif grep -qi "already published\|already exists" <<<"$out"; then
    warn "Open VSX already has ${VERSION}."
  else
    echo "$out"; fail "Open VSX publish failed"
  fi
fi

# ---- Firefox (addons.mozilla.org) ----------------------------------------------------------------
if [[ "$DO_FIREFOX" == "true" ]] && ! skip_if_live "Firefox (AMO)" "$AMO_LIVE"; then
  [[ -n "${WEB_EXT_API_KEY:-}" && -n "${WEB_EXT_API_SECRET:-}" ]] || fail "WEB_EXT_API_KEY / WEB_EXT_API_SECRET are not set (https://addons.mozilla.org/developers/addon/api/key/)"
  [[ -f "$FIREFOX_DIR/manifest.json" ]] || fail "No Firefox build at $FIREFOX_DIR — run ./bundle.sh"
  [[ -f "$SOURCE_ZIP" ]] || fail "Source archive missing: $SOURCE_ZIP (AMO requires it for a minified bundle)"
  log "Submitting Firefox ${BROWSER_VERSION} to addons.mozilla.org (listed channel, goes to review)"
  # web-ext reads WEB_EXT_API_KEY / WEB_EXT_API_SECRET from the environment.
  npx --yes web-ext sign --source-dir "$FIREFOX_DIR" --channel listed \
    --upload-source-code "$SOURCE_ZIP" --artifacts-dir artifacts/amo-signed
  echo "  Submitted. Mozilla reviews it before it goes live: https://addons.mozilla.org/developers/addon/${AMO_SLUG}/versions"
fi

# ---- npm (the CLI) ---------------------------------------------------------------------------
if [[ "$DO_NPM" == "true" ]] && ! skip_if_live "npm" "$NPM_LIVE" "$CLI_VERSION"; then
  [[ -n "${NPM_TOKEN:-}" ]] || fail "NPM_TOKEN is not set (https://www.npmjs.com/settings/~/tokens, granular token with publish rights)"
  [[ -f "$CLI_TGZ" ]] || fail "CLI tarball not found: $CLI_TGZ — run ./bundle.sh"
  log "Publishing $CLI_TGZ to npm"
  # The token goes into a throw-away npmrc, never into the repository's config or the command line.
  NPMRC="$(mktemp)"; printf '//registry.npmjs.org/:_authToken=%s\n' "$NPM_TOKEN" > "$NPMRC"
  if out="$(NPM_CONFIG_USERCONFIG="$NPMRC" npm publish "$CLI_TGZ" --access public 2>&1)"; then
    echo "$out" | tail -n 3
    echo "  https://www.npmjs.com/package/enclave-harness  —  npm install -g enclave-harness"
  elif grep -qi "cannot publish over\|previously published" <<<"$out"; then
    warn "npm already has ${CLI_VERSION}."
  else
    rm -f "$NPMRC"; echo "$out"; fail "npm publish failed"
  fi
  rm -f "$NPMRC"
fi

log "Done"
