/**
 * The three tools behind the built-in genome-papers-harness, bound for the editor. The bodies
 * live in core and are shared with the browser extension and the command line.
 *
 * All three are read-only. The search sends a species name and two dates to Europe PMC's public
 * search API and nothing else: it cannot read the workspace or reach any other address, so,
 * like model-probe, it runs without an approval prompt. The harness searches species in
 * parallel; one prompt per species would make it unusable.
 *
 * No `vscode` import here, so the unit tests can load this module.
 */

import { ITool } from '../types';
import {
    GENOME_PAPERS_PLAN_DESCRIPTION, GENOME_PAPERS_SEARCH_DESCRIPTION, GENOME_PAPERS_TABLE_DESCRIPTION,
    parseGenomePaperInput, renderGenomePaperTable, searchGenomePapers
} from '../../../core/harness/genomePapers';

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
    }
];
