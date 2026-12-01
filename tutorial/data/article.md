# Structural variation in a small maize panel: a worked example

This short text is written for the workshop so that a model's summary can be checked against it.
Every number below is invented for the exercise.

## Design

We assembled 12 inbred lines of maize (Zea mays) at chromosome level and built a pangenome graph
from them with a minigraph-based pipeline. The graph contained 41,206 structural variants (SVs)
of at least 50 bp, of which 27,113 were insertions and 14,093 were deletions relative to the B73
reference. Transposable elements overlapped 83% of insertion sequences.

## Results

Variant density was highest on chromosome 4, with 9.7 SVs per Mb, and lowest on chromosome 10,
with 4.1 SVs per Mb. A principal component analysis of SV genotypes separated the panel into two
groups that matched the known heterotic groups in 11 of 12 lines; the exception was line W22,
which grouped with neither. Expression of 1,842 genes differed between lines with and without an
SV within 5 kb of the gene (false discovery rate 0.05). The median effect size was 0.38 log2 units.

## What is not in this text

The text does not report sequencing depth, assembly N50, or the version of the reference genome.
A faithful summary says "not reported" for each of these.
