/**
 * New plant genomes: the built-in `new-plant-genomes-harness` and its three tools, shared by the
 * editor, the browser extension and the command line.
 *
 *   plant-genomes-list    every green-plant genome assembly NCBI GenBank released in a time window
 *                         (default: the last month), grouped by species, the 3 latest kept per species
 *   plant-genomes-papers  one batch of species → each species' latest genome papers in Europe PMC
 *                         (the harness runs the batches in parallel)
 *   plant-genomes-table   the assemblies and papers → Markdown table and CSV
 *
 * Where genome-papers-harness answers "what is new for these species?", this one answers "which
 * species have a new genome?". No language model is involved: every row is an NCBI record, and a
 * paper is shown only when Europe PMC returned it. The tools send dates and species names to NCBI
 * Datasets and Europe PMC, and read nothing from the workspace.
 */

import { HarnessDefinition } from './types';
import { GenomePaper, parseTimeWindow, searchGenomePapers } from './genomePapers';

/** Viridiplantae: green plants, land plants and green algae. */
export const PLANTS_TAXON = { id: 33090, name: 'green plants, Viridiplantae' };
export const PLANT_GENOMES_DEFAULT_MONTHS = 1;
/** Assemblies kept per species, newest first. */
export const ASSEMBLIES_PER_SPECIES = 3;
/** Papers are looked for from this many years before the window: a genome paper often precedes or follows the data. */
const PAPER_LOOKBACK_YEARS = 2;
/** At most this many parallel batches, each looking up its species two at a time. */
const MAX_BATCHES = 8;
const PER_BATCH_CONCURRENCY = 2;
/** Assemblies read at most, so a multi-year window cannot page on for minutes. */
const MAX_ASSEMBLIES = 5000;

export const PLANT_GENOMES_LIST_DESCRIPTION =
    'Lists every green-plant (Viridiplantae) genome assembly NCBI GenBank released in a time window, grouped by species ' +
    `with the ${ASSEMBLIES_PER_SPECIES} latest assemblies each (accession, level, size, contig N50, submitter). args: { input } ` +
    '— a window such as "last 2 weeks", "since 2026-11-01", "2026-10 to 2026-11"; empty means the last month. Returns JSON ' +
    'with the species, the assemblies and the species split into batches for plant-genomes-papers. Sends only the dates to NCBI Datasets.';

export const PLANT_GENOMES_PAPERS_DESCRIPTION =
    'Looks up the latest genome papers (assembly, reference genome, pangenome, T2T, chromosome-level; species named in the ' +
    'title) for a batch of species in Europe PMC. args: { species* ("Rosa roxburghii; Salix alba"), since* (YYYY-MM-DD), ' +
    'to* (YYYY-MM-DD) }. Returns JSON { papers: { species: [paper…] }, failed: { species: error } }. Sends only the species names and dates.';

export const PLANT_GENOMES_TABLE_DESCRIPTION =
    'Formats plant-genomes-list and plant-genomes-papers output as a Markdown table (species, release date, assembly, level, ' +
    'size, submitter, genome paper) and CSV. args: { list* (plant-genomes-list output), papers* (the paper-lookup foreach output) }. Local only.';

// ---------------------------------------------------------------------------------------------
// NCBI
// ---------------------------------------------------------------------------------------------

export interface PlantAssembly {
    accession: string;
    assemblyName: string;
    released: string;
    level: string;
    /** Total sequence length in base pairs. */
    sizeBp: number;
    contigN50: number;
    submitter: string;
    bioproject: string;
    /** The full NCBI organism name, e.g. with a subspecies. */
    organism: string;
    /** Cultivar, isolate or strain, when NCBI has one. */
    variety: string;
}

export interface PlantSpeciesGenomes {
    species: string;
    commonName: string;
    taxId: number;
    /** Assemblies of this species released in the window. */
    count: number;
    /** The newest ones, at most ASSEMBLIES_PER_SPECIES. */
    assemblies: PlantAssembly[];
}

export interface PlantGenomeList {
    from: string;
    to: string;
    /** Papers are looked for in [paperSince, paperTo]. */
    paperSince: string;
    paperTo: string;
    taxon: string;
    totalAssemblies: number;
    species: PlantSpeciesGenomes[];
    /** Species names in at most MAX_BATCHES groups, "A; B; C", for the parallel paper lookup. */
    batches: string[];
    notes: string[];
}

interface NcbiReport {
    accession?: string;
    organism?: { tax_id?: number; organism_name?: string; common_name?: string; infraspecific_names?: { cultivar?: string; isolate?: string; strain?: string; breed?: string } };
    assembly_info?: { assembly_name?: string; release_date?: string; assembly_level?: string; submitter?: string; bioproject_accession?: string };
    assembly_stats?: { total_sequence_length?: string | number; contig_n50?: number };
}

const NCBI_DATASETS = 'https://api.ncbi.nlm.nih.gov/datasets/v2/genome/taxon';

/** "Brassica rapa subsp. pekinensis" → "Brassica rapa"; hybrids and "sp." names keep what identifies them. */
export function speciesOf(organismName: string): string {
    const t = organismName.replace(/\s+/g, ' ').trim().split(' ');
    if (t.length < 2) { return organismName.trim(); }
    if (t[1] === 'x' || t[1] === '×') { return t.slice(0, 3).join(' '); }
    if (t[1] === 'sp.' || t[1] === 'cf.' || t[1] === 'aff.') { return t.slice(0, 3).join(' '); }
    return `${t[0]} ${t[1]}`;
}

/** Group NCBI assembly reports by species, newest first, keeping the latest few per species. */
export function groupAssemblies(reports: NcbiReport[]): PlantSpeciesGenomes[] {
    const bySpecies = new Map<string, { common: string; taxId: number; list: PlantAssembly[] }>();
    for (const r of reports) {
        const organism = String(r.organism?.organism_name ?? '').trim();
        if (!organism) { continue; }
        const species = speciesOf(organism);
        const names = r.organism?.infraspecific_names ?? {};
        const assembly: PlantAssembly = {
            accession: String(r.accession ?? ''),
            assemblyName: String(r.assembly_info?.assembly_name ?? ''),
            released: String(r.assembly_info?.release_date ?? ''),
            level: String(r.assembly_info?.assembly_level ?? ''),
            sizeBp: Number(r.assembly_stats?.total_sequence_length ?? 0) || 0,
            contigN50: Number(r.assembly_stats?.contig_n50 ?? 0) || 0,
            submitter: String(r.assembly_info?.submitter ?? ''),
            bioproject: String(r.assembly_info?.bioproject_accession ?? ''),
            organism,
            variety: String(names.cultivar || names.isolate || names.strain || names.breed || '')
        };
        const entry = bySpecies.get(species) ?? { common: '', taxId: Number(r.organism?.tax_id ?? 0), list: [] };
        entry.common = entry.common || String(r.organism?.common_name ?? '');
        entry.list.push(assembly);
        bySpecies.set(species, entry);
    }
    const out: PlantSpeciesGenomes[] = [];
    for (const [species, e] of bySpecies) {
        e.list.sort((a, b) => b.released.localeCompare(a.released) || a.accession.localeCompare(b.accession));
        out.push({ species, commonName: e.common, taxId: e.taxId, count: e.list.length, assemblies: e.list.slice(0, ASSEMBLIES_PER_SPECIES) });
    }
    // Species with the most recent release first, then alphabetically.
    out.sort((a, b) => (b.assemblies[0]?.released ?? '').localeCompare(a.assemblies[0]?.released ?? '') || a.species.localeCompare(b.species));
    return out;
}

/** Split names into at most `max` batches of near-equal size, as "A; B; C" strings. */
export function batchNames(names: string[], max = MAX_BATCHES): string[] {
    if (names.length === 0) { return []; }
    const count = Math.min(max, names.length);
    // The remainder goes one each to the first batches, so sizes differ by at most one.
    const base = Math.floor(names.length / count);
    const extra = names.length % count;
    const batches: string[] = [];
    let at = 0;
    for (let i = 0; i < count; i++) {
        const size = base + (i < extra ? 1 : 0);
        batches.push(names.slice(at, at + size).join('; '));
        at += size;
    }
    return batches;
}

/** Every plant assembly released in the window, grouped by species. `fetchJson` is injectable for tests. */
export async function listPlantGenomes(
    input: string,
    today: Date = new Date(),
    fetchJson: (url: string) => Promise<unknown> = defaultFetchJson
): Promise<PlantGenomeList> {
    const window = parseTimeWindow(input, today, PLANT_GENOMES_DEFAULT_MONTHS);
    const notes: string[] = [];
    if (window.defaulted) { notes.push('No time window given: the last month.'); }

    const reports: NcbiReport[] = [];
    let total = 0;
    let token = '';
    do {
        const params = new URLSearchParams({
            'filters.first_release_date': window.from,
            'filters.last_release_date': window.to,
            'filters.assembly_version': 'current',
            'filters.assembly_source': 'genbank',
            page_size: '1000'
        });
        if (token) { params.set('page_token', token); }
        const page = await fetchJson(`${NCBI_DATASETS}/${PLANTS_TAXON.id}/dataset_report?${params.toString()}`) as { total_count?: number; next_page_token?: string; reports?: NcbiReport[] };
        reports.push(...(page?.reports ?? []));
        total = Number(page?.total_count ?? reports.length);
        token = page?.next_page_token ?? '';
    } while (token && reports.length < MAX_ASSEMBLIES);
    if (total > reports.length) { notes.push(`Only the first ${reports.length} of ${total} assemblies were read: narrow the window.`); }

    const species = groupAssemblies(reports);
    const since = new Date(`${window.from}T00:00:00Z`);
    since.setUTCFullYear(since.getUTCFullYear() - PAPER_LOOKBACK_YEARS);
    return {
        from: window.from,
        to: window.to,
        paperSince: since.toISOString().slice(0, 10),
        paperTo: today.toISOString().slice(0, 10),
        taxon: PLANTS_TAXON.name,
        totalAssemblies: reports.length,
        species,
        batches: batchNames(species.map(s => s.species)),
        notes
    };
}

async function defaultFetchJson(url: string): Promise<unknown> {
    const res = await fetch(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(60000) });
    if (!res.ok) { throw new Error(`NCBI Datasets answered HTTP ${res.status} ${res.statusText}`); }
    return res.json();
}

// ---------------------------------------------------------------------------------------------
// Papers
// ---------------------------------------------------------------------------------------------

export interface PlantPaperLookup {
    papers: Record<string, GenomePaper[]>;
    failed: Record<string, string>;
}

/** Latest genome papers for each species in one batch, a couple of species at a time. */
export async function lookUpGenomePapers(
    batch: string,
    since: string,
    to: string,
    fetchJson?: (url: string) => Promise<unknown>
): Promise<PlantPaperLookup> {
    const names = batch.split(';').map(s => s.trim()).filter(Boolean);
    const result: PlantPaperLookup = { papers: {}, failed: {} };
    let next = 0;
    const worker = async () => {
        while (next < names.length) {
            const name = names[next++];
            try {
                const found = await searchGenomePapers(name, since, to, fetchJson);
                result.papers[name] = found.papers.slice(0, ASSEMBLIES_PER_SPECIES);
            } catch (e) {
                result.failed[name] = (e as Error).message;
            }
        }
    };
    await Promise.all(Array.from({ length: Math.min(PER_BATCH_CONCURRENCY, names.length) }, worker));
    return result;
}

// ---------------------------------------------------------------------------------------------
// Table
// ---------------------------------------------------------------------------------------------

const cell = (s: string) => s.replace(/\|/g, '\\|').replace(/\s+/g, ' ').trim();
const csv = (s: string | number) => { const v = String(s); return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; };
const italic = (name: string) => /^[A-Z][a-z]+ [a-z]/.test(name) ? `*${name}*` : name;

export function formatSize(bp: number): string {
    if (!bp) { return ''; }
    if (bp >= 1e9) { return `${(bp / 1e9).toFixed(2)} Gb`; }
    return bp >= 1e8 ? `${Math.round(bp / 1e6)} Mb` : `${(bp / 1e6).toFixed(1)} Mb`;
}

function parseJson<T>(value: unknown): T | undefined {
    if (value && typeof value === 'object') { return value as T; }
    try { return JSON.parse(String(value ?? '')) as T; } catch { return undefined; }
}

/** Merge the "### <batch> [status]" sections of the paper-lookup foreach. */
function mergePaperSections(output: unknown): PlantPaperLookup {
    const merged: PlantPaperLookup = { papers: {}, failed: {} };
    const text = typeof output === 'string' ? output : JSON.stringify(output ?? '');
    const re = /^### (.*) \[(\w+)\]\s*$/gm;
    const heads: Array<{ batch: string; at: number; start: number }> = [];
    let m: RegExpExecArray | null;
    while ((m = re.exec(text))) { heads.push({ batch: m[1].trim(), at: m.index, start: m.index + m[0].length }); }
    heads.forEach((h, i) => {
        const body = text.slice(h.start, i + 1 < heads.length ? heads[i + 1].at : text.length).trim();
        const parsed = parseJson<PlantPaperLookup>(body);
        if (parsed && parsed.papers) {
            Object.assign(merged.papers, parsed.papers);
            Object.assign(merged.failed, parsed.failed ?? {});
        } else {
            // The whole batch failed: every species in its heading is reported.
            for (const name of h.batch.split(';').map(s => s.trim()).filter(Boolean)) { merged.failed[name] = body.split('\n')[0].slice(0, 200) || 'lookup failed'; }
        }
    });
    return merged;
}

export function renderPlantGenomesTable(listArg: unknown, papersArg: unknown): string {
    const list = parseJson<PlantGenomeList>(listArg);
    if (!list) { throw new Error('plant-genomes-table: the list argument is not plant-genomes-list output.'); }
    const lookup = mergePaperSections(papersArg);
    const withPaper = list.species.filter(s => (lookup.papers[s.species] ?? []).length > 0).length;
    const lines: string[] = [];

    lines.push(`## New plant genomes, ${list.from} to ${list.to}`, '');
    if (list.species.length === 0) {
        lines.push(`NCBI GenBank released no green-plant genome assemblies in this window.`, '');
    } else {
        lines.push(`**${list.species.length} species** with **${list.totalAssemblies} genome assemblies** released in NCBI GenBank (${list.taxon}). ` +
            `Up to the ${ASSEMBLIES_PER_SPECIES} latest assemblies per species; ${withPaper} of the species have a genome paper in Europe PMC.`, '');

        const levels = new Map<string, number>();
        for (const s of list.species) { for (const a of s.assemblies) { levels.set(a.level || 'unknown', (levels.get(a.level || 'unknown') ?? 0) + 1); } }
        lines.push(`Assembly levels shown: ${[...levels].sort((a, b) => b[1] - a[1]).map(([l, n]) => `${l.toLowerCase()} ${n}`).join(', ')}.`, '');

        lines.push('| Species | Released | Assembly | Level | Size | Submitter | Genome paper |', '| --- | --- | --- | --- | ---: | --- | --- |');
        for (const s of list.species) {
            const papers = lookup.papers[s.species] ?? [];
            const failed = lookup.failed[s.species];
            // Every paper found (up to ASSEMBLIES_PER_SPECIES), in full: nothing is shortened.
            const paperCell = papers.length
                ? papers.map(p => `[${cell(p.title)}](${p.url}) (${p.date}${p.venue ? `, ${cell(p.venue)}` : ''})`).join('<br>')
                : failed ? `lookup failed: ${cell(failed)}` : '—';
            s.assemblies.forEach((a, i) => {
                const species = i === 0 ? `${italic(s.species)}${s.commonName ? ` (${cell(s.commonName)})` : ''}${s.count > s.assemblies.length ? ` · ${s.count} in window` : ''}` : '';
                const assembly = `[${a.accession}](https://www.ncbi.nlm.nih.gov/datasets/genome/${a.accession}/)${a.variety ? ` ${cell(a.variety)}` : ''}`;
                lines.push(`| ${species} | ${a.released} | ${assembly} | ${a.level.toLowerCase()} | ${formatSize(a.sizeBp)} | ${cell(a.submitter)} | ${i === 0 ? paperCell : ''} |`);
            });
        }
        lines.push('');

        lines.push('### CSV', '', '```csv', 'species,common_name,released,accession,assembly_name,organism,variety,level,size_bp,contig_n50,submitter,bioproject,paper_date,paper_title,paper_url');
        for (const s of list.species) {
            const p = (lookup.papers[s.species] ?? [])[0];
            for (const a of s.assemblies) {
                lines.push([s.species, s.commonName, a.released, a.accession, a.assemblyName, a.organism, a.variety, a.level, a.sizeBp, a.contigN50, a.submitter, a.bioproject, p?.date ?? '', p?.title ?? '', p?.url ?? ''].map(csv).join(','));
            }
        }
        lines.push('```', '');
    }

    lines.push('### How this was found', '');
    for (const note of list.notes ?? []) { lines.push(`- ${note}`); }
    lines.push(`- Assemblies: NCBI Datasets, GenBank, current versions, released ${list.from} to ${list.to}, taxon ${list.taxon}. ` +
        `[Browse in NCBI](https://www.ncbi.nlm.nih.gov/datasets/genome/?taxon=${PLANTS_TAXON.id}).`);
    lines.push(`- Genome paper: the latest Europe PMC paper (journal or preprint, ${list.paperSince} to ${list.paperTo}) whose title names the species and a genome. ` +
        'Many assemblies are released before their paper, or without one: "—" means none was found, not that none exists.');
    const failures = Object.entries(lookup.failed);
    if (failures.length) { lines.push(`- Paper lookup failed for ${failures.length} species: ${failures.map(([n, e]) => `${n} (${cell(e)})`).join('; ')}.`); }
    return lines.join('\n');
}

// ---------------------------------------------------------------------------------------------
// Harness
// ---------------------------------------------------------------------------------------------

export const NEW_PLANT_GENOMES_HARNESS: HarnessDefinition = {
    id: 'new-plant-genomes-harness',
    name: 'New plant genomes (NCBI + papers)',
    description: 'Lists every plant species with a genome assembly released in NCBI GenBank in a time window (by default the last month), with its 3 latest assemblies (level, size, submitter), and looks up each species\' genome paper in Europe PMC in parallel batches. Returns a table plus CSV. No model is used: every row is an NCBI record. Only dates and species names are sent to NCBI and Europe PMC.',
    version: '1.0.0',
    source: 'built-in',
    input: {
        label: 'Time window (optional)',
        placeholder: 'e.g. "last 2 weeks", "since 2026-11-01", "2026-10 to 2026-11". Empty: the last month',
        required: false
    },
    steps: [
        { id: 'list', name: 'Plant genomes released (NCBI)', type: 'tool', pluginId: 'plant-genomes-list', args: { input: '{{input}}' }, onError: 'retry-then-stop', retries: 1, timeoutMs: 180000 },
        {
            id: 'papers',
            name: 'Genome papers, batches in parallel (Europe PMC)',
            type: 'foreach',
            items: '{{steps.list.json.batches}}',
            itemVar: 'batch',
            parallel: true,
            maxItems: MAX_BATCHES,
            steps: [
                {
                    id: 'lookup', name: 'Look up papers', type: 'tool', pluginId: 'plant-genomes-papers',
                    args: { species: '{{batch}}', since: '{{steps.list.json.paperSince}}', to: '{{steps.list.json.paperTo}}' },
                    onError: 'retry-then-continue', retries: 1, timeoutMs: 600000
                }
            ]
        },
        { id: 'table', name: 'Table', type: 'tool', pluginId: 'plant-genomes-table', args: { list: '{{steps.list.output}}', papers: '{{steps.papers.output}}' } }
    ],
    output: '{{steps.table.output}}'
};
