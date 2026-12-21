/**
 * Recent genome papers by species: the built-in `genome-papers-harness` and the three tools it
 * runs, shared by the editor, the browser extension and the command line.
 *
 *   genome-papers-plan    the free-text input → species list and time window (defaults filled in)
 *   genome-papers-search  one species → matching papers from Europe PMC (runs once per species,
 *                         in parallel, inside the harness's foreach)
 *   genome-papers-table   the per-species results → Markdown tables and CSV
 *
 * No language model is involved: every row in the table is a record Europe PMC returned, so
 * nothing can be invented, and the same input gives the same table. The search tool sends only
 * the species names and the dates to Europe PMC (EMBL-EBI's public literature API); it reads no
 * workspace content, which is why it needs no approval.
 */

import { HarnessDefinition } from './types';

/** Used when the input names no species: the crop and model plants of the original plugin. */
export const DEFAULT_SPECIES = [
    'Oryza sativa (rice)',
    'Arabidopsis thaliana (Arabidopsis)',
    'Solanum lycopersicum (tomato)',
    'Zea mays (maize)',
    'Glycine max (soybean)'
];
/** Used when the input gives no time window. */
export const DEFAULT_MONTHS = 12;
/** More species than this are dropped (with a note): each one is a parallel request. */
export const MAX_SPECIES = 30;

/** Common names searched alongside a Latin name typed without aliases in parentheses. */
const KNOWN_ALIASES: Record<string, string[]> = {
    'oryza sativa': ['rice'],
    'arabidopsis thaliana': ['Arabidopsis'],
    'solanum lycopersicum': ['tomato'],
    'zea mays': ['maize'],
    'glycine max': ['soybean'],
    'triticum aestivum': ['bread wheat', 'wheat'],
    'hordeum vulgare': ['barley'],
    'sorghum bicolor': ['sorghum'],
    'solanum tuberosum': ['potato'],
    'brassica napus': ['rapeseed', 'canola'],
    'brassica oleracea': ['cabbage'],
    'vitis vinifera': ['grapevine'],
    'medicago truncatula': ['Medicago'],
    'nicotiana tabacum': ['tobacco'],
    'nicotiana benthamiana': ['Nicotiana benthamiana'],
    'populus trichocarpa': ['poplar'],
    'gossypium hirsutum': ['cotton'],
    'coffea arabica': ['coffee'],
    'theobroma cacao': ['cacao', 'cocoa'],
    'cucumis sativus': ['cucumber'],
    'capsicum annuum': ['pepper'],
    'avena sativa': ['oat'],
    'secale cereale': ['rye'],
    'pisum sativum': ['pea'],
    'phaseolus vulgaris': ['common bean'],
    'manihot esculenta': ['cassava'],
    'musa acuminata': ['banana'],
    'malus domestica': ['apple']
};

export const GENOME_PAPERS_PLAN_DESCRIPTION =
    'Turns a free-text request into the species list and time window for genome-papers-search. ' +
    'args: { input } e.g. "Zea mays (maize); Hordeum vulgare; last 6 months". Species are separated by ; , or new lines, ' +
    'with optional common names in parentheses. The window can be "last 6 months", "past 2 years", "since 2025-06", ' +
    '"2025-01-01 to 2025-06-30" or "2024". Defaults: ' + DEFAULT_SPECIES.map(s => s.replace(/ \(.*/, '')).join(', ') +
    `; the last ${DEFAULT_MONTHS} months. Returns JSON { from, to, species[], notes[] }. Local only.`;

export const GENOME_PAPERS_SEARCH_DESCRIPTION =
    'Searches Europe PMC (journal articles and preprints) for papers that report a genome of one species: genome ' +
    'assemblies, reference genomes, pangenomes, telomere-to-telomere and chromosome-level genomes. args: { species* ' +
    '(e.g. "Zea mays (maize)"), from* (YYYY-MM-DD), to* (YYYY-MM-DD) }. Matches the species or its common names in the ' +
    'title; drops errata, duplicates, gene-family studies and genomes of microbes, pests and organelles. Returns JSON with ' +
    'the matching papers. Sends only the species names and dates to Europe PMC (EMBL-EBI).';

export const GENOME_PAPERS_TABLE_DESCRIPTION =
    'Formats genome-papers-search results as Markdown: a summary table (papers per species), a table of papers and a CSV ' +
    'block. args: { plan* (genome-papers-plan output), results* (the search foreach output) }. Local only.';

// ---------------------------------------------------------------------------------------------
// Input
// ---------------------------------------------------------------------------------------------

export interface GenomePaperPlan {
    from: string;
    to: string;
    /** One entry per species, as "Latin name (alias, alias)". */
    species: string[];
    notes: string[];
}

const iso = (d: Date) => d.toISOString().slice(0, 10);

/** "2025" / "2025-06" / "2025-06-15" → the first (start) or last (end) day it covers. */
function normaliseDate(value: string, end: boolean): string {
    const [y, m, d] = value.split('-').map(Number);
    if (d) { return iso(new Date(Date.UTC(y, m - 1, d))); }
    if (m) { return iso(end ? new Date(Date.UTC(y, m, 0)) : new Date(Date.UTC(y, m - 1, 1))); }
    return end ? `${y}-12-31` : `${y}-01-01`;
}

function shift(today: Date, amount: number, unit: string): Date {
    const d = new Date(today.getTime());
    if (/^day/.test(unit)) { d.setUTCDate(d.getUTCDate() - amount); }
    else if (/^week/.test(unit)) { d.setUTCDate(d.getUTCDate() - 7 * amount); }
    else if (/^month/.test(unit)) { d.setUTCMonth(d.getUTCMonth() - amount); }
    else { d.setUTCFullYear(d.getUTCFullYear() - amount); }
    return d;
}

/** Split on ; , | newlines or " and ", but not inside parentheses (where aliases live). */
function splitTopLevel(text: string): string[] {
    const parts: string[] = [];
    let depth = 0;
    let current = '';
    for (const ch of text.replace(/\s+and\s+/gi, ';')) {
        if (ch === '(') { depth++; }
        if (ch === ')') { depth = Math.max(0, depth - 1); }
        if (depth === 0 && /[;,|\n]/.test(ch)) { parts.push(current); current = ''; continue; }
        current += ch;
    }
    parts.push(current);
    return parts;
}

/** "Zea mays (maize, corn)" → name and search aliases; known Latin names get their common names. */
export function parseSpeciesSpec(spec: string): { name: string; aliases: string[] } {
    const match = /^([^()]*)(?:\(([^)]*)\))?/.exec(spec.trim());
    const name = (match?.[1] ?? spec).replace(/["*_]/g, '').replace(/\s+/g, ' ').trim();
    let aliases = (match?.[2] ?? '').split(/[,/;]/).map(a => a.replace(/["*_]/g, '').trim()).filter(Boolean);
    if (aliases.length === 0) { aliases = KNOWN_ALIASES[name.toLowerCase()] ?? []; }
    aliases = aliases.filter(a => a.toLowerCase() !== name.toLowerCase());
    return { name, aliases };
}

function specOf(name: string, aliases: string[]): string {
    return aliases.length ? `${name} (${aliases.join(', ')})` : name;
}

/** Read species and a time window out of free text; anything missing gets its default. */
/**
 * Read a time window out of free text ("last 2 weeks", "since 2026-06", "2025-01 to 2025-06", "2024")
 * and return it with the text that is left. No window: the last `defaultMonths` months, `defaulted` set.
 * Shared by both genome harnesses.
 */
export function parseTimeWindow(input: string, today: Date = new Date(), defaultMonths = DEFAULT_MONTHS): { from: string; to: string; rest: string; defaulted: boolean } {
    let text = ` ${String(input ?? '')} `;
    const todayIso = iso(today);
    let from = '';
    let to = '';
    const take = (re: RegExp, apply: (m: RegExpExecArray) => void) => {
        if (from) { return; }
        const m = re.exec(text);
        if (m) { apply(m); text = text.replace(m[0], ' '); }
    };
    const DATE = '(\\d{4}-\\d{2}(?:-\\d{2})?)';
    take(new RegExp(`${DATE}\\s*(?:to|until|through|–|—|\\.\\.|\\s-\\s)\\s*${DATE}`, 'i'), m => { from = normaliseDate(m[1], false); to = normaliseDate(m[2], true); });
    take(/\b(?:since|from|after)\s+(\d{4}(?:-\d{2}(?:-\d{2})?)?)\b/i, m => { from = normaliseDate(m[1], false); to = todayIso; });
    take(/\b(?:in\s+)?(?:the\s+)?(?:last|past|previous)?\s*(\d+)\s*(days?|weeks?|months?|years?)\b/i, m => { from = iso(shift(today, Number(m[1]), m[2].toLowerCase())); to = todayIso; });
    take(/\b(?:in\s+)?(?:the\s+)?(?:last|past|previous)\s+(day|week|month|year)\b/i, m => { from = iso(shift(today, 1, m[1].toLowerCase())); to = todayIso; });
    take(/\b((?:19|20)\d{2})\s*(?:to|until|–|—|-|\.\.)\s*((?:19|20)\d{2})\b/i, m => { from = `${m[1]}-01-01`; to = `${m[2]}-12-31`; });
    take(/\b((?:19|20)\d{2})\b/, m => { from = `${m[1]}-01-01`; to = `${m[1]}-12-31`; });

    const defaulted = !from;
    if (defaulted) {
        from = iso(shift(today, defaultMonths, 'months'));
        to = todayIso;
    }
    if (to > todayIso) { to = todayIso; }
    if (from > to) { [from, to] = [to, from]; }
    return { from, to, rest: text, defaulted };
}

export function parseGenomePaperInput(input: string, today: Date = new Date()): GenomePaperPlan {
    const notes: string[] = [];
    const window = parseTimeWindow(input, today, DEFAULT_MONTHS);
    const { from, to } = window;
    let text = window.rest;
    if (window.defaulted) { notes.push(`No time window given: searched the last ${DEFAULT_MONTHS} months.`); }

    // What is left names the species. Labels and filler words are not species.
    text = text.replace(/\b(species|spps?|organisms?|interval|period|time ?window|window|dates?)\s*:/gi, ';');
    const filler = /^(?:(?:in|for|of|the|from|between|published|publications?|papers?|genomes?|on|about|search|find|list)\s+)+/i;
    const seen = new Set<string>();
    let species: string[] = [];
    for (const raw of splitTopLevel(text)) {
        const cleaned = raw.trim().replace(filler, '').replace(/[.:!?]+$/, '').trim();
        if (!/[A-Za-z]{2}/.test(cleaned)) { continue; }
        if (/^(?:in|for|of|the|from|between|published|papers?|genomes?|last|past|months?|years?)$/i.test(cleaned)) { continue; }
        const { name, aliases } = parseSpeciesSpec(cleaned);
        if (!name || seen.has(name.toLowerCase())) { continue; }
        seen.add(name.toLowerCase());
        species.push(specOf(name, aliases));
    }
    if (species.length === 0) {
        species = [...DEFAULT_SPECIES];
        notes.push('No species given: searched the default list (rice, Arabidopsis, tomato, maize, soybean).');
    }
    if (species.length > MAX_SPECIES) {
        notes.push(`Only the first ${MAX_SPECIES} of ${species.length} species were searched.`);
        species = species.slice(0, MAX_SPECIES);
    }
    return { from, to, species, notes };
}

// ---------------------------------------------------------------------------------------------
// Search
// ---------------------------------------------------------------------------------------------

export interface GenomePaper {
    date: string;
    title: string;
    firstAuthor: string;
    venue: string;
    type: 'article' | 'preprint' | 'review';
    doi: string;
    url: string;
}

export interface GenomePaperSearchResult {
    species: string;
    aliases: string[];
    from: string;
    to: string;
    /** Papers Europe PMC matched before the title filter. */
    hitCount: number;
    /** How many of those were read (all of them, up to MAX_CANDIDATES). */
    scanned: number;
    papers: GenomePaper[];
    /** The Europe PMC search page for this query, to check or widen it by hand. */
    searchUrl: string;
}

const EUROPE_PMC = 'https://www.ebi.ac.uk/europepmc/webservices/rest/search';
/** Europe PMC's largest page. Its sort parameter does not order by date, so every page is read. */
const PAGE_SIZE = 1000;
/** Candidates read per species at most, so a very broad name cannot page on for minutes. */
export const MAX_CANDIDATES = 3000;

/** Phrases that on their own mark a genome paper. */
const STRONG = /genome assembl|reference genome|chromosome[- ](?:level|scale)|telomere[- ]to[- ]telomere|\bT2T\b|gap-?free|gapless|haplotype[- ](?:resolved|phased)|de novo (?:genome|assembl)|genome sequenc|genome assemblies|assemblies of/i;
/** Phrases that mark one unless the title is clearly about something else (genes, editing, GWAS). */
const WEAK = /pan-?genom|super-?pangenom|\bgenomes? of /i;
/** A weak match is a study that uses a pangenome (genes, traits), not a genome release, when these appear. */
const NOT_ASSEMBLY = /genome-wide|genome edit|crispr|cloning|expression (?:analysis|profil)|transcriptom|\bgenes?\b|\bidentif(?:y|ies|ication)\b|synthases?\b|polyadenylation|\bQTLs?\b|transcription factors?/i;
/** Gene (super/sub)families and gene-mapping studies that happen to use a new assembly. */
const GENE_FAMILY = /famil(?:y|ies)\b|\bcandidate genes?\b|\bresistance genes?\b/i;
/** A genome of something living on or in the species, not of the species. */
const MICROBE = /\bstrains?\b|isolated from|\bisolates?\b|endophyt|rhizospher|bacteri(?:um|a|al)\b|symbiont|\bphages?\b|\bplasmids?\b|\bvirus(?:es)?\b|\bviroids?\b|\bsp\./i;
const ORGANELLE = /\b(?:mitochondri\w*|mitogenom\w*|mitochondrial genome|chloroplast\w*|plastids?|plastomes?|plastid genome|cp ?genomes?|organell\w*)\b/i;
/** Population resequencing and association mapping use genomes; they do not report one. */
const RESEQUENCING = /resequenc|association (?:mapping|stud)|\bGWAS\b/i;
/** "the sea potato, Echinocardium cordatum": a Latin name after a comma or in brackets names the organism. */
const NAMED_BINOMIAL = /[,(]\s*([A-Z][a-z]+)\s+([a-z]{3,})\b/g;
/** "corn rootworm", "soybean cyst nematode", "its rice host": the genome is of the other organism. */
const PEST_WORDS = 'pests?|rootworms?|borers?|weevils?|moths?|skippers?|aphids?|planthoppers?|leafhoppers?|armyworms?|pathogens?|blast|smut|rust|nematodes?|beetles?|mites?|thrips|hosts?|cysts?';
/** "Genome assembly of Monographella maydis": the genome named is another genus. */
const GENOME_OF_BINOMIAL = /\b(?:[Gg]enomes?|[Aa]ssembl(?:y|ies)|[Ss]equenc(?:e|ing))\s+of\s+(?:the\s+)?([A-Z][a-z]+)\s+([a-z]{3,})\b/;
const NOT_RESEARCH = /^(?:highlight|editorial|commentary|news|correspondence|perspective|in brief)\b/i;
/** Checked against the publication type, and against the start of the title only. */
const NOT_A_PAPER_TYPE = /erratum|correction|retraction|corrigendum|editorial|news|comment/i;
const NOT_A_PAPER_TITLE = /^(?:erratum|correction|corrigendum|retraction|retracted)\b/i;

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Europe PMC titles carry markup, sometimes entity-encoded (&lt;i&gt;): decode first, then strip. */
const cleanTitle = (raw: string) => raw
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ').trim();

/** Does this title report a genome of the species (as opposed to merely mentioning it)? */
export function isGenomePaperTitle(title: string, names: string[]): boolean {
    const t = cleanTitle(title);
    const namePattern = names.map(escapeRe).join('|');
    // Not after a hyphen either: "Cow-wheat" is not wheat.
    if (!new RegExp(`(?<![\\w-])(?:${namePattern})(?![\\w-])`, 'i').test(t)) { return false; }
    if (NOT_RESEARCH.test(t) || GENE_FAMILY.test(t) || MICROBE.test(t) || ORGANELLE.test(t) || RESEQUENCING.test(t)) { return false; }
    // Matched only through a common name? Then a different genus named in Latin means a different organism.
    const latin = names.filter(n => /^[A-Z][a-z]+ [a-z]/.test(n));
    const genera = new Set(latin.map(n => n.split(' ')[0].toLowerCase()));
    const latinHit = latin.some(n => new RegExp(`(?<![\\w-])${escapeRe(n)}(?![\\w-])`, 'i').test(t));
    if (!latinHit && genera.size) {
        for (const m of t.matchAll(NAMED_BINOMIAL)) {
            if (!genera.has(m[1].toLowerCase())) { return false; }
        }
    }
    if (new RegExp(`\\b(?:${namePattern})\\s+(?:[\\w-]+\\s+)?(?:${PEST_WORDS})\\b`, 'i').test(t)) { return false; }
    const other = GENOME_OF_BINOMIAL.exec(t);
    if (other) {
        const genus = other[1].toLowerCase();
        const known = names.some(n => n.toLowerCase() === genus || n.toLowerCase().split(' ')[0] === genus);
        if (!known) { return false; }
    }
    if (STRONG.test(t)) { return true; }
    return WEAK.test(t) && !NOT_ASSEMBLY.test(t);
}

interface EuropePmcRecord {
    id?: string; source?: string; doi?: string; title?: string; authorString?: string;
    firstPublicationDate?: string; pubYear?: string; pubType?: string; journalTitle?: string;
    bookOrReportDetails?: { publisher?: string };
}

function toPaper(r: EuropePmcRecord): GenomePaper {
    const pubType = String(r.pubType ?? '');
    const type: GenomePaper['type'] = r.source === 'PPR' || /preprint/i.test(pubType) ? 'preprint' : /review/i.test(pubType) ? 'review' : 'article';
    const firstAuthor = String(r.authorString ?? '').split(',')[0].replace(/\.$/, '').trim();
    const many = String(r.authorString ?? '').includes(',');
    const doi = String(r.doi ?? '').trim();
    return {
        date: r.firstPublicationDate || r.pubYear || '',
        title: cleanTitle(String(r.title ?? '')).replace(/\.$/, ''),
        firstAuthor: firstAuthor ? (many ? `${firstAuthor} et al.` : firstAuthor) : '',
        venue: r.journalTitle || r.bookOrReportDetails?.publisher || (type === 'preprint' ? 'preprint' : ''),
        type,
        doi,
        url: doi ? `https://doi.org/${doi}` : `https://europepmc.org/article/${r.source ?? 'MED'}/${r.id ?? ''}`
    };
}

/** Search one species. `fetchJson` is injectable for tests; hosts use the global fetch. */
export async function searchGenomePapers(
    speciesSpec: string,
    from: string,
    to: string,
    fetchJson: (url: string) => Promise<unknown> = defaultFetchJson
): Promise<GenomePaperSearchResult> {
    const { name, aliases } = parseSpeciesSpec(speciesSpec);
    if (!name) { throw new Error('genome-papers-search: no species given.'); }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) {
        throw new Error(`genome-papers-search: from and to must be YYYY-MM-DD dates (got "${from}" and "${to}").`);
    }
    const names = [name, ...aliases];
    const quoted = names.map(n => `"${n.replace(/"/g, '')}"`).join(' OR ');
    const query = `TITLE:(${quoted}) AND TITLE:(genome OR genomes OR genomic OR pangenome OR "pan-genome" OR assembly OR assemblies OR T2T OR "telomere-to-telomere") AND FIRST_PDATE:[${from} TO ${to}]`;
    type Page = { hitCount?: number; nextCursorMark?: string; resultList?: { result?: EuropePmcRecord[] } };
    const records: EuropePmcRecord[] = [];
    let hitCount = 0;
    let cursor = '*';
    while (records.length < MAX_CANDIDATES) {
        const params = new URLSearchParams({ query, format: 'json', pageSize: String(PAGE_SIZE), resultType: 'lite', cursorMark: cursor });
        const page = await fetchJson(`${EUROPE_PMC}?${params.toString()}`) as Page;
        const batch = page?.resultList?.result ?? [];
        hitCount = Number(page?.hitCount ?? hitCount);
        records.push(...batch);
        const next = page?.nextCursorMark;
        if (!batch.length || !next || next === cursor || records.length >= hitCount) { break; }
        cursor = next;
    }

    const seen = new Set<string>();
    const papers: GenomePaper[] = [];
    for (const r of records) {
        const title = String(r.title ?? '');
        if (NOT_A_PAPER_TYPE.test(String(r.pubType ?? '')) || NOT_A_PAPER_TITLE.test(cleanTitle(title))) { continue; }
        if (!isGenomePaperTitle(title, names)) { continue; }
        const paper = toPaper(r);
        // The same paper often appears twice (MEDLINE and Agricola, or preprint and article).
        const key = paper.doi.toLowerCase() || paper.title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
        const titleKey = paper.title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
        if (seen.has(key) || seen.has(titleKey)) { continue; }
        seen.add(key);
        seen.add(titleKey);
        papers.push(paper);
    }
    papers.sort((a, b) => b.date.localeCompare(a.date));
    return {
        species: name,
        aliases,
        from,
        to,
        hitCount: hitCount || records.length,
        scanned: records.length,
        papers,
        searchUrl: `https://europepmc.org/search?query=${encodeURIComponent(query)}`
    };
}

async function defaultFetchJson(url: string): Promise<unknown> {
    const res = await fetch(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(45000) });
    if (!res.ok) { throw new Error(`Europe PMC answered HTTP ${res.status} ${res.statusText}`); }
    return res.json();
}

// ---------------------------------------------------------------------------------------------
// Table
// ---------------------------------------------------------------------------------------------

const cell = (s: string) => s.replace(/\|/g, '\\|').replace(/\s+/g, ' ').trim();
const csv = (s: string) => /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
/** Binomial names are set in italics; common names are not. */
const speciesCell = (name: string) => /^[A-Z][a-z]+ [a-z]+/.test(name) ? `*${name}*` : name;

function parsePlan(plan: unknown): GenomePaperPlan | undefined {
    if (plan && typeof plan === 'object') { return plan as GenomePaperPlan; }
    try { return JSON.parse(String(plan ?? '')) as GenomePaperPlan; } catch { return undefined; }
}

/** The foreach output is one "### <item> [status]" section per species. */
function parseResults(results: unknown, plan?: GenomePaperPlan): Array<{ spec: string; result?: GenomePaperSearchResult; error?: string }> {
    const text = typeof results === 'string' ? results : JSON.stringify(results ?? '');
    const sections: Array<{ spec: string; result?: GenomePaperSearchResult; error?: string }> = [];
    const re = /^### (.*) \[(\w+)\]\s*$/gm;
    const heads: Array<{ spec: string; status: string; at: number; start: number; end: number }> = [];
    let m: RegExpExecArray | null;
    while ((m = re.exec(text))) { heads.push({ spec: m[1].trim(), status: m[2], at: m.index, start: m.index + m[0].length, end: text.length }); }
    heads.forEach((h, i) => { if (i + 1 < heads.length) { h.end = heads[i + 1].at; } });
    for (const h of heads) {
        const body = text.slice(h.start, h.end).trim();
        try {
            const parsed = JSON.parse(body) as GenomePaperSearchResult;
            if (parsed && Array.isArray(parsed.papers)) { sections.push({ spec: h.spec, result: parsed }); continue; }
        } catch { /* not JSON: an error message */ }
        sections.push({ spec: h.spec, error: body.split('\n')[0].slice(0, 300) || `search ${h.status}` });
    }
    // A species the loop never reached (e.g. the run was stopped) still gets a row.
    for (const spec of plan?.species ?? []) {
        if (!sections.some(s => s.spec === spec)) { sections.push({ spec, error: 'not searched' }); }
    }
    return sections;
}

export function renderGenomePaperTable(planArg: unknown, resultsArg: unknown): string {
    const plan = parsePlan(planArg);
    const sections = parseResults(resultsArg, plan);
    const from = plan?.from ?? sections.find(s => s.result)?.result?.from ?? '';
    const to = plan?.to ?? sections.find(s => s.result)?.result?.to ?? '';
    const total = sections.reduce((n, s) => n + (s.result?.papers.length ?? 0), 0);
    const failed = sections.filter(s => s.error);
    const lines: string[] = [];

    lines.push(`## Genome papers by species, ${from} to ${to}`, '');
    lines.push(`**${total} paper${total === 1 ? '' : 's'}** found for ${sections.length} species in Europe PMC (journal articles and preprints).`, '');

    lines.push('| Species | Papers | Newest |', '| --- | ---: | --- |');
    for (const s of sections) {
        const name = s.result?.species ?? parseSpeciesSpec(s.spec).name;
        const count = s.result ? String(s.result.papers.length) : '—';
        const newest = s.result?.papers[0]?.date ?? (s.error ? `search failed: ${cell(s.error).slice(0, 80)}` : '');
        lines.push(`| ${speciesCell(name)} | ${count} | ${newest} |`);
    }
    lines.push('');

    const rows = sections.flatMap(s => (s.result?.papers ?? []).map(p => ({ species: s.result!.species, p })));
    if (rows.length) {
        lines.push('### Papers', '');
        lines.push('| Species | Published | Title | First author | Journal / server | Type | Link |', '| --- | --- | --- | --- | --- | --- | --- |');
        for (const { species, p } of rows) {
            const link = p.doi ? `[${cell(p.doi)}](${p.url})` : `[Europe PMC](${p.url})`;
            lines.push(`| ${speciesCell(species)} | ${p.date} | ${cell(p.title)} | ${cell(p.firstAuthor)} | ${cell(p.venue)} | ${p.type} | ${link} |`);
        }
        lines.push('');
        lines.push('### CSV', '', '```csv', 'species,published,title,first_author,venue,type,doi,url');
        for (const { species, p } of rows) {
            lines.push([species, p.date, p.title, p.firstAuthor, p.venue, p.type, p.doi, p.url].map(csv).join(','));
        }
        lines.push('```', '');
    }

    lines.push('### How this was searched', '');
    for (const note of plan?.notes ?? []) { lines.push(`- ${note}`); }
    lines.push('- Europe PMC, first publication date in the window. A paper is listed when its **title** names the species (or a common name in parentheses) and a genome: assembly, reference genome, pangenome, telomere-to-telomere, chromosome-level. Errata, duplicates, gene-family studies and genomes of microbes, pests and organelles are left out.');
    lines.push('- Titles only: a paper that names the species only in its abstract is missed. Use the links below to widen a search by hand.');
    for (const s of sections) {
        if (s.result) {
            const truncated = s.result.hitCount > s.result.scanned ? ` (only ${s.result.scanned} of ${s.result.hitCount} candidates were read: narrow the window or the names)` : '';
            lines.push(`- ${speciesCell(s.result.species)}${s.result.aliases.length ? ` (also: ${s.result.aliases.join(', ')})` : ''}: [Europe PMC search](${s.result.searchUrl})${truncated}`);
        }
    }
    for (const s of failed) { lines.push(`- ${speciesCell(parseSpeciesSpec(s.spec).name)}: search failed: ${cell(s.error ?? '')}`); }
    return lines.join('\n');
}

// ---------------------------------------------------------------------------------------------
// Harness
// ---------------------------------------------------------------------------------------------

export const GENOME_PAPERS_HARNESS: HarnessDefinition = {
    id: 'genome-papers-harness',
    name: 'Recent genome papers by species',
    description: 'Finds papers that report a genome — assembly, reference genome, pangenome, telomere-to-telomere — for each species in a time window, searching Europe PMC (journals and preprints) for all species in parallel, and returns a table plus CSV. With no input it checks rice, Arabidopsis, tomato, maize and soybean over the last 12 months. No model is used: every row is a record Europe PMC returned. Only the species names and dates are sent to Europe PMC.',
    version: '1.0.0',
    source: 'built-in',
    input: {
        label: 'Species and time window (optional)',
        placeholder: 'e.g. "Zea mays (maize); Hordeum vulgare (barley); last 6 months". Empty: rice, Arabidopsis, tomato, maize, soybean; last 12 months',
        required: false
    },
    steps: [
        { id: 'plan', name: 'Species and time window', type: 'tool', pluginId: 'genome-papers-plan', args: { input: '{{input}}' } },
        {
            id: 'search',
            name: 'Search Europe PMC per species',
            type: 'foreach',
            items: '{{steps.plan.json.species}}',
            itemVar: 'species',
            parallel: true,
            maxItems: MAX_SPECIES,
            steps: [
                {
                    id: 'papers', name: 'Search', type: 'tool', pluginId: 'genome-papers-search',
                    args: { species: '{{species}}', from: '{{steps.plan.json.from}}', to: '{{steps.plan.json.to}}' },
                    onError: 'retry-then-continue', retries: 1, timeoutMs: 90000
                }
            ]
        },
        { id: 'table', name: 'Table', type: 'tool', pluginId: 'genome-papers-table', args: { plan: '{{steps.plan.output}}', results: '{{steps.search.output}}' } }
    ],
    output: '{{steps.table.output}}'
};
