/**
 * genome-papers-harness: input parsing, the title filter, the Europe PMC query and the table.
 * Everything runs offline; the search gets canned Europe PMC records through its fetch hook.
 */

import * as assert from 'assert';
import {
    DEFAULT_SPECIES, GENOME_PAPERS_HARNESS, isGenomePaperTitle, parseGenomePaperInput, parseSpeciesSpec,
    renderGenomePaperTable, searchGenomePapers
} from '../../core/harness/genomePapers';
import { validateHarness } from '../../core/harness/harnessEngine';
import { builtInHarnesses } from '../harness/builtInHarnesses';

const TODAY = new Date(Date.UTC(2026, 11, 21));

suite('genomePapers — input', () => {
    test('empty input uses the default species and the last 12 months', () => {
        const plan = parseGenomePaperInput('', TODAY);
        assert.deepStrictEqual(plan.species, DEFAULT_SPECIES);
        assert.strictEqual(plan.from, '2025-12-21');
        assert.strictEqual(plan.to, '2026-12-21');
        assert.strictEqual(plan.notes.length, 2, 'both defaults are reported');
    });

    test('species with aliases and a relative window', () => {
        const plan = parseGenomePaperInput('Zea mays (maize, corn); Hordeum vulgare; last 6 months', TODAY);
        assert.deepStrictEqual(plan.species, ['Zea mays (maize, corn)', 'Hordeum vulgare (barley)']);
        assert.strictEqual(plan.from, '2026-06-21');
        assert.strictEqual(plan.to, '2026-12-21');
    });

    test('explicit date ranges, months and years', () => {
        assert.deepStrictEqual(
            [parseGenomePaperInput('Sorghum bicolor 2025-01 to 2025-06', TODAY).from, parseGenomePaperInput('Sorghum bicolor 2025-01 to 2025-06', TODAY).to],
            ['2025-01-01', '2025-06-30']);
        const since = parseGenomePaperInput('maize and wheat since 2026-06', TODAY);
        assert.deepStrictEqual([since.from, since.to, since.species], ['2026-06-01', '2026-12-21', ['maize', 'wheat']]);
        const year = parseGenomePaperInput('species: Vitis vinifera; interval: 2024', TODAY);
        assert.deepStrictEqual([year.from, year.to, year.species], ['2024-01-01', '2024-12-31', ['Vitis vinifera (grapevine)']]);
        const span = parseGenomePaperInput('rice, 2023-2024', TODAY);
        assert.deepStrictEqual([span.from, span.to, span.species], ['2023-01-01', '2024-12-31', ['rice']]);
    });

    test('a window alone keeps the default species; dates never run past today', () => {
        const plan = parseGenomePaperInput('past 2 years', TODAY);
        assert.deepStrictEqual(plan.species, DEFAULT_SPECIES);
        assert.strictEqual(plan.from, '2024-12-21');
        assert.strictEqual(parseGenomePaperInput('maize 2026-01 to 2027-06', TODAY).to, '2026-12-21');
    });

    test('species specs: aliases in parentheses, known common names, duplicates dropped', () => {
        assert.deepStrictEqual(parseSpeciesSpec('Zea mays (maize / corn)'), { name: 'Zea mays', aliases: ['maize', 'corn'] });
        assert.deepStrictEqual(parseSpeciesSpec('Glycine max'), { name: 'Glycine max', aliases: ['soybean'] });
        assert.deepStrictEqual(parseSpeciesSpec('Quercus robur'), { name: 'Quercus robur', aliases: [] });
        assert.deepStrictEqual(parseGenomePaperInput('Zea mays; zea mays (maize)', TODAY).species, ['Zea mays (maize)']);
    });
});

suite('genomePapers — title filter', () => {
    const maize = ['Zea mays', 'maize'];
    test('genome releases of the species are kept', () => {
        for (const t of [
            'High-quality chromosome-scale genome assemblies of 29 maize inbred lines of European breeding relevance.',
            'A T2T genome assembly of subtropic maize inbred line CML312 with Nanopore simplex reads',
            'Unraveling the genome of NC292: a maize inbred line conferring resistance to multiple foliar diseases.',
            'MaizeGP: An open graph-based maize pangenome platform for integrative multi-scale exploration of structural variation.',
            'Error correction of long reads improves the maize reference genome assembly'
        ]) { assert.strictEqual(isGenomePaperTitle(t, maize), true, t); }
    });

    test('other organisms, gene studies, organelles and editorials are dropped', () => {
        for (const t of [
            'Genome sequence of <i>Microbacterium</i> sp., an endophyte isolated from <i>Zea mays</i> in South Africa.',
            'A Chromosome-scale Assembly for the Genome of Southern Corn Rootworm, Diabrotica Undecimpunctata.',
            'In Vitro Culture and Draft Genome Assembly of Monographella maydis Predict a Molecular Driver of Its Sexual Fitness in Maize Tar Spot Disease',
            'Pan-genome characterization of the maize 4CL gene family and its dynamic responses to abiotic stress',
            'Pan-Genomic Identification and Analysis of the Maize BBX Family',
            'Genome-wide association study unveils members of multigene families controlling seminal root number in maize',
            'Characterization of the complete mitochondrial genome of maize line B73',
            'Highlight: Ghosts of Long-Lost Connections in the Genomes of Wild maize'
        ]) { assert.strictEqual(isGenomePaperTitle(t, maize), false, t); }
        assert.strictEqual(isGenomePaperTitle('Pangenome analysis of nine soybean cyst nematode genomes reveals hidden variation', ['Glycine max', 'soybean']), false);
        const wheat = ['Triticum aestivum', 'bread wheat', 'wheat'];
        for (const t of [
            'The genome sequence of the Small Cow-wheat, Melampyrum sylvaticum L. (Lamiales: Orobanchaceae)',
            'A pan-genomic perspective: comprehensive dissection of the FIG superfamily unravels its evolution in wheat',
            'Association of hybridization and genome doubling with codon usage landscapes in the subgenomes of bread wheat',
            'Identification of candidate gene for the wheat powdery mildew resistance gene Pm40 using a chromosome-scale assembly'
        ]) { assert.strictEqual(isGenomePaperTitle(t, wheat), false, t); }
        assert.strictEqual(isGenomePaperTitle('A reference-grade chromosome-level genome assembly of a historically important U.S. bread wheat cultivar Timstein', wheat), true);
        assert.strictEqual(isGenomePaperTitle('The genome sequence of the sea potato, Echinocardium cordatum (Pennant, 1777) (Spatangoida: Loveniidae)', ['Solanum tuberosum', 'potato']), false, 'a common name of another organism');
        assert.strictEqual(isGenomePaperTitle('Comparative mitogenome assembly and structural evolution across Perilla frutescens and closely related taxa', ['Perilla frutescens']), false, 'organelle genome');
        assert.strictEqual(isGenomePaperTitle('High-depth whole-genome sequencing of 181 Bangladeshi rice (Oryza sativa) cultivars: a genomic resource for association mapping', ['Oryza sativa', 'rice']), false, 'resequencing panel');
        assert.strictEqual(isGenomePaperTitle('A genome sequence resource for the European chestnut (Castanea sativa Mill.) and the development of genic microsatellite markers', ['Castanea sativa']), true, 'the species itself in brackets');
        assert.strictEqual(isGenomePaperTitle('Chromosome-level genome assembly of the common straight swift, Parnara guttata, provides insights into adaptive evolution on its rice host', ['Oryza sativa', 'rice']), false);
    });

    test('the species must be named in the title', () => {
        assert.strictEqual(isGenomePaperTitle('A telomere-to-telomere genome of Phoebe chekiangensis', ['Arabidopsis thaliana', 'Arabidopsis']), false);
    });
});

suite('genomePapers — search and table', () => {
    const record = (over: Record<string, unknown>) => ({
        id: '1', source: 'MED', doi: '10.1/a', title: 'A telomere-to-telomere genome assembly of maize line X',
        authorString: 'Doe J, Roe R.', firstPublicationDate: '2026-05-01', pubType: 'research-article; journal article', journalTitle: 'Sci Data', ...over
    });

    test('builds a title query for the species and its aliases, filters, de-duplicates and sorts', async () => {
        let requested = '';
        const result = await searchGenomePapers('Zea mays (maize)', '2026-01-01', '2026-12-21', async url => {
            requested = url;
            return {
                hitCount: 5,
                resultList: {
                    result: [
                        record({}),
                        record({ id: '2', source: 'AGR', doi: '', title: 'A telomere-to-telomere genome assembly of maize line X.' }),
                        record({ id: '3', doi: '10.1/b', title: 'Genome-wide association study of maize yield', firstPublicationDate: '2026-09-01' }),
                        record({ id: '4', doi: '10.1/c', title: 'Erratum: A pangenome of maize', pubType: 'Published Erratum' }),
                        record({ id: 'PPR9', source: 'PPR', doi: '10.1/d', title: 'A maize pangenome graph', pubType: 'preprint', journalTitle: undefined, bookOrReportDetails: { publisher: 'bioRxiv' }, firstPublicationDate: '2026-08-01' })
                    ]
                }
            };
        });
        const query = decodeURIComponent(requested.replace(/\+/g, ' '));
        assert.ok(query.includes('TITLE:("Zea mays" OR "maize")'), query);
        assert.ok(query.includes('FIRST_PDATE:[2026-01-01 TO 2026-12-21]'), query);
        assert.deepStrictEqual(result.papers.map(p => [p.date, p.type, p.venue, p.firstAuthor]), [
            ['2026-08-01', 'preprint', 'bioRxiv', 'Doe J et al.'],
            ['2026-05-01', 'article', 'Sci Data', 'Doe J et al.']
        ]);
        assert.strictEqual(result.papers[1].url, 'https://doi.org/10.1/a');
    });

    test('reads every page: Europe PMC does not sort by date, so stopping early would drop papers at random', async () => {
        const cursors: string[] = [];
        const result = await searchGenomePapers('maize', '2026-01-01', '2026-12-21', async url => {
            const cursor = new URL(url).searchParams.get('cursorMark') ?? '';
            cursors.push(cursor);
            return cursor === '*'
                ? { hitCount: 2, nextCursorMark: 'c2', resultList: { result: [record({})] } }
                : { hitCount: 2, nextCursorMark: 'c3', resultList: { result: [record({ id: '9', doi: '10.1/z', title: 'A maize pangenome graph resource', firstPublicationDate: '2026-11-01' })] } };
        });
        assert.deepStrictEqual(cursors, ['*', 'c2']);
        assert.deepStrictEqual([result.scanned, result.papers.map(p => p.date)], [2, ['2026-11-01', '2026-05-01']]);
    });

    test('rejects malformed dates instead of searching everything', async () => {
        await assert.rejects(searchGenomePapers('maize', 'last year', '2026-12-21', async () => ({})), /YYYY-MM-DD/);
    });

    test('renders summary, papers and CSV from the foreach output, with failed species reported', async () => {
        const plan = parseGenomePaperInput('Zea mays (maize); Glycine max; last 12 months', TODAY);
        const ok = await searchGenomePapers(plan.species[0], plan.from, plan.to, async () => ({ hitCount: 1, resultList: { result: [record({ title: 'A T2T genome of maize | line "X", 2026' })] } }));
        const foreachOutput = `### ${plan.species[0]} [done]\n${JSON.stringify(ok, null, 2)}\n\n### ${plan.species[1]} [failed]\nEurope PMC answered HTTP 503 Service Unavailable`;
        const md = renderGenomePaperTable(JSON.stringify(plan), foreachOutput);
        assert.ok(md.includes('## Genome papers by species, 2025-12-21 to 2026-12-21'), md);
        assert.ok(md.includes('| *Zea mays* | 1 | 2026-05-01 |'), md);
        assert.ok(md.includes('| *Glycine max* | — | search failed: Europe PMC answered HTTP 503'), md);
        assert.ok(md.includes('A T2T genome of maize \\| line "X", 2026'), 'pipes in titles are escaped in the table');
        assert.ok(md.includes('Zea mays,2026-05-01,"A T2T genome of maize | line ""X"", 2026"'), 'CSV fields are quoted');
    });
});

suite('genomePapers — harness', () => {
    test('is a valid built-in harness: plan, parallel search per species, table, no model', () => {
        assert.deepStrictEqual(validateHarness(GENOME_PAPERS_HARNESS), []);
        assert.ok(builtInHarnesses.some(h => h.id === 'genome-papers-harness'));
        const search = GENOME_PAPERS_HARNESS.steps.find(s => s.id === 'search');
        assert.strictEqual(search?.type, 'foreach');
        assert.strictEqual((search as { parallel?: boolean }).parallel, true);
        assert.ok(!JSON.stringify(GENOME_PAPERS_HARNESS).includes('"type":"llm"'));
    });
});
