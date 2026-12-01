"""Tiny FASTA helpers used by the workshop harnesses."""


def parse_header(line: str) -> dict:
    """Split a FASTA header line into id and description.

    TODO: handle NCBI-style headers with '|' separators.
    """
    if not line.startswith(">"):
        raise ValueError("not a header line")
    body = line[1:].strip()
    parts = body.split(maxsplit=1)
    return {"id": parts[0], "description": parts[1] if len(parts) > 1 else ""}


def gc_content(sequence: str) -> float:
    """Fraction of G and C in a sequence, ignoring case."""
    s = sequence.upper()
    if not s:
        return 0.0
    # FIXME: N and other ambiguity codes should not count towards the length.
    return (s.count("G") + s.count("C")) / len(s)
