/**
 * The tools behind the built-in genome-papers-harness and new-plant-genomes-harness, bound for the editor. The bodies
 * live in core and are shared with the browser extension and the command line.
 *
 * All of them are read-only. The searches send species names and dates to Europe PMC's and NCBI
 * Datasets' public APIs and nothing else: they cannot read the workspace or reach any other
 * address, so, like model-probe, they run without an approval prompt. Both harnesses search in
 * parallel; one prompt per species or batch would make them unusable.
 *
 * No `vscode` import here, so the unit tests can load this module.
 */

import { ITool } from '../types';
import {
    GENOME_PAPERS_PLAN_DESCRIPTION, GENOME_PAPERS_SEARCH_DESCRIPTION, GENOME_PAPERS_TABLE_DESCRIPTION,
    parseGenomePaperInput, renderGenomePaperTable, searchGenomePapers
} from '../../../core/harness/genomePapers';
import {
    PLANT_GENOMES_LIST_DESCRIPTION, PLANT_GENOMES_PAPERS_DESCRIPTION, PLANT_GENOMES_TABLE_DESCRIPTION,
    listPlantGenomes, lookUpGenomePapers, renderPlantGenomesTable
} from '../../../core/harness/plantGenomes';

const text = (v: unknown) => (v === undefined || v === null ? '' : String(v));

export const genomePaperTools: ITool[] = [
    {
        id: 'genome-papers-plan',
        name: 'Genome papers: species and window',
        version: '1.0.0',
        author: 'Enclave',
        description: GENOME_PAPERS_PLAN_DESCRIPTION,
        enabled: true,
        source: 'built-in',
        category: 'tool',
        readOnly: true,
        args: [{ name: 'input', description: 'e.g. "Zea mays (maize); Hordeum vulgare; last 6 months". Empty: defaults', multiline: true }],
        async execute(args) {
            return JSON.stringify(parseGenomePaperInput(text(args.input)), null, 2);
        }
    },
    {
        id: 'genome-papers-search',
        name: 'Genome papers: search one species',
        version: '1.0.0',
        author: 'Enclave',
        description: GENOME_PAPERS_SEARCH_DESCRIPTION,
        enabled: true,
        source: 'built-in',
        category: 'tool',
        readOnly: true,
        args: [
            { name: 'species', description: 'Latin name, optional common names in parentheses: "Zea mays (maize)"', required: true },
            { name: 'from', description: 'Start date, YYYY-MM-DD', required: true },
            { name: 'to', description: 'End date, YYYY-MM-DD', required: true }
        ],
        async execute(args) {
            return JSON.stringify(await searchGenomePapers(text(args.species), text(args.from), text(args.to)), null, 2);
        }
    },
    {
        id: 'genome-papers-table',
        name: 'Genome papers: table',
        version: '1.0.0',
        author: 'Enclave',
        description: GENOME_PAPERS_TABLE_DESCRIPTION,
        enabled: true,
        source: 'built-in',
        category: 'tool',
        readOnly: true,
        args: [
            { name: 'plan', description: 'Output of genome-papers-plan', required: true, multiline: true },
            { name: 'results', description: 'Output of the per-species search loop', required: true, multiline: true }
        ],
        async execute(args) {
            return renderGenomePaperTable(args.plan, args.results);
        }
    },
    {
        id: 'plant-genomes-list',
        name: 'Plant genomes: released in a window',
        version: '1.0.0',
        author: 'Enclave',
        description: PLANT_GENOMES_LIST_DESCRIPTION,
        enabled: true,
        source: 'built-in',
        category: 'tool',
        readOnly: true,
        args: [{ name: 'input', description: 'Time window, e.g. "last 2 weeks", "since 2026-11-01". Empty: the last month' }],
        async execute(args) {
            return JSON.stringify(await listPlantGenomes(text(args.input)), null, 2);
        }
    },
    {
        id: 'plant-genomes-papers',
        name: 'Plant genomes: papers for a batch',
        version: '1.0.0',
        author: 'Enclave',
        description: PLANT_GENOMES_PAPERS_DESCRIPTION,
        enabled: true,
        source: 'built-in',
        category: 'tool',
        readOnly: true,
        args: [
            { name: 'species', description: 'Species separated by ;', required: true },
            { name: 'since', description: 'YYYY-MM-DD', required: true },
            { name: 'to', description: 'YYYY-MM-DD', required: true }
        ],
        async execute(args) {
            return JSON.stringify(await lookUpGenomePapers(text(args.species), text(args.since), text(args.to)), null, 2);
        }
    },
    {
        id: 'plant-genomes-table',
        name: 'Plant genomes: table',
        version: '1.0.0',
        author: 'Enclave',
        description: PLANT_GENOMES_TABLE_DESCRIPTION,
        enabled: true,
        source: 'built-in',
        category: 'tool',
        readOnly: true,
        args: [
            { name: 'list', description: 'Output of plant-genomes-list', required: true, multiline: true },
            { name: 'papers', description: 'Output of the paper-lookup loop', required: true, multiline: true }
        ],
        async execute(args) {
            return renderPlantGenomesTable(args.list, args.papers);
        }
    }
];
