/**
 * new-plant-genomes-harness: grouping NCBI assemblies by species, batching, the NCBI paging,
 * the paper lookup and the table. Offline: NCBI and Europe PMC answers are canned.
 */

import * as assert from 'assert';
import {
    ASSEMBLIES_PER_SPECIES, NEW_PLANT_GENOMES_HARNESS, batchNames, formatSize, groupAssemblies, listPlantGenomes,
    lookUpGenomePapers, renderPlantGenomesTable, speciesOf
} from '../../core/harness/plantGenomes';
import { validateHarness } from '../../core/harness/harnessEngine';
import { builtInHarnesses } from '../harness/builtInHarnesses';
import { genomePaperTools } from '../plugins/builtIn/genomePaperTools';

const TODAY = new Date(Date.UTC(2026, 11, 21));
const report = (organism: string, released: string, accession: string, extra: Record<string, unknown> = {}) => ({
    accession,
    organism: { tax_id: 1, organism_name: organism, ...extra },
    assembly_info: { assembly_name: `ASM${accession}`, release_date: released, assembly_level: 'Chromosome', submitter: 'Some Institute', bioproject_accession: 'PRJNA1' },
    assembly_stats: { total_sequence_length: '512452108', contig_n50: 1000000 }
});

suite('plantGenomes — grouping', () => {
    test('species names: subspecies fold into the species, hybrids and "sp." names stay distinct', () => {
        assert.strictEqual(speciesOf('Brassica rapa subsp. pekinensis'), 'Brassica rapa');
        assert.strictEqual(speciesOf('Oryza sativa Japonica Group'), 'Oryza sativa');
        assert.strictEqual(speciesOf('Musa x paradisiaca'), 'Musa x paradisiaca');
        assert.strictEqual(speciesOf('Carex sp. ABC-1'), 'Carex sp. ABC-1');
    });

    test('keeps the 3 latest assemblies per species, counts all, and lists the newest species first', () => {
        const groups = groupAssemblies([
            report('Zea mays', '2026-12-01', 'GCA_1.1'), report('Zea mays', '2026-12-05', 'GCA_2.1'),
            report('Zea mays subsp. mays', '2026-11-25', 'GCA_3.1'), report('Zea mays', '2026-12-03', 'GCA_4.1'),
            report('Rosa roxburghii', '2026-12-08', 'GCA_5.1', { common_name: 'burr rose', infraspecific_names: { cultivar: 'Guinong No.5' } })
        ]);
        assert.deepStrictEqual(groups.map(g => [g.species, g.count, g.assemblies.length]), [['Rosa roxburghii', 1, 1], ['Zea mays', 4, ASSEMBLIES_PER_SPECIES]]);
        assert.deepStrictEqual(groups[1].assemblies.map(a => a.released), ['2026-12-05', '2026-12-03', '2026-12-01']);
        assert.deepStrictEqual([groups[0].commonName, groups[0].assemblies[0].variety], ['burr rose', 'Guinong No.5']);
    });

    test('batches: at most 8, near-equal, none empty', () => {
        assert.deepStrictEqual(batchNames([]), []);
        assert.deepStrictEqual(batchNames(['A', 'B', 'C']), ['A', 'B', 'C']);
        const many = batchNames(Array.from({ length: 82 }, (_, i) => `S${i}`));
        assert.strictEqual(many.length, 8);
        assert.ok(many.every(b => b.split('; ').length >= 9 && b.split('; ').length <= 11), many.map(b => b.split('; ').length).join(','));
    });

    test('sizes', () => {
        assert.deepStrictEqual([formatSize(512452108), formatSize(8780000000), formatSize(45200000), formatSize(0)], ['512 Mb', '8.78 Gb', '45.2 Mb', '']);
    });
});

suite('plantGenomes — NCBI and papers', () => {
    test('asks NCBI for green-plant GenBank assemblies in the window (default: last month) and follows page tokens', async () => {
        const urls: string[] = [];
        const list = await listPlantGenomes('', TODAY, async url => {
            urls.push(url);
            const token = new URL(url).searchParams.get('page_token');
            return token
                ? { total_count: 2, reports: [report('Salix alba', '2026-11-30', 'GCA_7.1')] }
                : { total_count: 2, next_page_token: 'p2', reports: [report('Quercus petraea', '2026-12-02', 'GCA_6.1')] };
        });
        const first = new URL(urls[0]);
        assert.ok(first.pathname.endsWith('/genome/taxon/33090/dataset_report'));
        assert.deepStrictEqual(
            ['filters.first_release_date', 'filters.last_release_date', 'filters.assembly_source', 'filters.assembly_version'].map(k => first.searchParams.get(k)),
            ['2026-11-21', '2026-12-21', 'genbank', 'current']);
        assert.strictEqual(urls.length, 2);
        assert.deepStrictEqual([list.totalAssemblies, list.species.map(s => s.species), list.batches], [2, ['Quercus petraea', 'Salix alba'], ['Quercus petraea', 'Salix alba']]);
        assert.deepStrictEqual([list.paperSince, list.paperTo, list.notes], ['2024-11-21', '2026-12-21', ['No time window given: the last month.']]);
    });

    test('a window in the input replaces the default', async () => {
        const list = await listPlantGenomes('last 2 weeks', TODAY, async () => ({ total_count: 0, reports: [] }));
        assert.deepStrictEqual([list.from, list.to, list.species, list.batches, list.notes], ['2026-12-07', '2026-12-21', [], [], []]);
    });

    test('paper lookup per species in a batch; one failure does not sink the rest', async () => {
        const result = await lookUpGenomePapers('Tilia mandshurica; Salix alba', '2024-11-21', '2026-12-21', async url => {
            if (url.includes('Salix')) { throw new Error('Europe PMC answered HTTP 503'); }
            return { hitCount: 1, resultList: { result: [{ id: '1', source: 'MED', doi: '10.1/t', title: 'Chromosome-level genome assembly of Tilia mandshurica', firstPublicationDate: '2026-10-01', journalTitle: 'Hortic Res', authorString: 'Li X, Wu Y.' }] } };
        });
        assert.deepStrictEqual(Object.keys(result.papers), ['Tilia mandshurica']);
        assert.strictEqual(result.papers['Tilia mandshurica'][0].doi, '10.1/t');
        assert.match(result.failed['Salix alba'], /503/);
    });
});

suite('plantGenomes — table', () => {
    test('one row per assembly, the paper on the species row, nothing shortened, CSV included', async () => {
        const longSubmitter = 'Shanghai Institute for Biomedical and Pharmaceutical Technologies and Partners in Botany';
        const list = await listPlantGenomes('', TODAY, async () => ({
            total_count: 3,
            reports: [
                report('Tilia mandshurica', '2026-12-10', 'GCA_8.1', { infraspecific_names: { isolate: 'TM-1' } }),
                { ...report('Salix alba', '2026-12-01', 'GCA_9.1'), assembly_info: { ...report('Salix alba', '2026-12-01', 'GCA_9.1').assembly_info, submitter: longSubmitter } },
                report('Salix alba', '2026-11-28', 'GCA_10.1')
            ]
        }));
        const paper = { date: '2026-10-01', title: 'Chromosome-level genome assembly of Tilia mandshurica reveals divergence of duplicated TPP genes associated with fructose-rich nectar formation', firstAuthor: 'Li X et al.', venue: 'Hortic Res', type: 'article', doi: '10.1/t', url: 'https://doi.org/10.1/t' };
        const papersOutput = `### ${list.batches[0]} [done]\n${JSON.stringify({ papers: { 'Tilia mandshurica': [paper] }, failed: {} })}\n\n### ${list.batches[1]} [done]\n${JSON.stringify({ papers: { 'Salix alba': [] }, failed: {} })}`;
        const md = renderPlantGenomesTable(JSON.stringify(list), papersOutput);
        assert.ok(md.includes('**2 species** with **3 genome assemblies**'), md);
        assert.ok(md.includes('| *Tilia mandshurica* | 2026-12-10 | [GCA_8.1](https://www.ncbi.nlm.nih.gov/datasets/genome/GCA_8.1/) TM-1 | chromosome | 512 Mb | Some Institute | [' + paper.title + '](https://doi.org/10.1/t) (2026-10-01, Hortic Res) |'), md);
        assert.ok(md.includes(longSubmitter), 'submitters are not shortened');
        assert.ok(md.includes('| *Salix alba* · 2 in window |') === false && md.includes('| *Salix alba* | 2026-12-01 |'), 'a species with all its assemblies shown has no count note');
        assert.ok(md.includes('|  | 2026-11-28 | [GCA_10.1]'), 'later assemblies of a species leave the species cell empty');
        assert.ok(md.includes('Tilia mandshurica,,2026-12-10,GCA_8.1,ASMGCA_8.1,Tilia mandshurica,TM-1,Chromosome,512452108,1000000,Some Institute,PRJNA1,2026-10-01'), md);
    });

    test('a whole batch failing marks each of its species as lookup failed', async () => {
        const list = await listPlantGenomes('', TODAY, async () => ({ total_count: 1, reports: [report('Salix alba', '2026-12-01', 'GCA_9.1')] }));
        const md = renderPlantGenomesTable(list, `### Salix alba [failed]\nEurope PMC answered HTTP 503`);
        assert.ok(md.includes('lookup failed: Europe PMC answered HTTP 503'), md);
        assert.ok(md.includes('Paper lookup failed for 1 species'), md);
    });

    test('an empty window says so', async () => {
        const list = await listPlantGenomes('', TODAY, async () => ({ total_count: 0, reports: [] }));
        assert.ok(renderPlantGenomesTable(list, '').includes('released no green-plant genome assemblies'));
    });
});

suite('plantGenomes — harness', () => {
    test('valid built-in: NCBI list, parallel paper batches, table; tools registered; no model', () => {
        const ids = new Set(genomePaperTools.map(t => t.id));
        assert.deepStrictEqual(validateHarness(NEW_PLANT_GENOMES_HARNESS, { tools: ids, resources: new Set(), skills: new Set() }), []);
        assert.ok(builtInHarnesses.some(h => h.id === 'new-plant-genomes-harness'));
        const papers = NEW_PLANT_GENOMES_HARNESS.steps.find(s => s.id === 'papers') as { type: string; parallel?: boolean };
        assert.deepStrictEqual([papers.type, papers.parallel], ['foreach', true]);
        assert.ok(!JSON.stringify(NEW_PLANT_GENOMES_HARNESS).includes('"type":"llm"'));
    });
});
