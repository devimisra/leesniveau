"""Select learner readings while keeping scoring frequencies and lemma IDs stable."""
import re
from collections import defaultdict

# Frequent ambiguous forms need the English sense of the inflected word.
# The separate UI lemma lets "vond" retain its surface frequency and level.
READINGS = {
    "ouders": ("ouder", "parents"),
    "dieren": ("dier", "animals"),
    "bloemen": ("bloem", "flowers"),
    "vogels": ("vogel", "birds"),
    "witte": ("wit", "white"),
    "viel": ("vallen", "fell, tumbled"),
    "vond": ("vinden", "found, thought or considered"),
    "bent": ("zijn", "are, a form of to be"),
    "stegen": ("steeg", "alleys, narrow streets"),
    "anderen": ("ander", "others, other people"),
    "burgers": ("burger", "citizens, civilians"),
    "gooi": ("gooien", "to throw"),
    "velden": ("veld", "fields"),
    "helden": ("held", "heroes"),
    "miste": ("missen", "missed"),
    "brandt": ("branden", "burns, is burning"),
    "schrok": ("schrikken", "was startled, got a fright"),
    "vochten": ("vechten", "fought"),
    "wijde": ("wijd", "wide, spacious"),
    "leende": ("lenen", "borrowed or lent"),
    "luiken": ("luik", "shutters, hatches"),
    "dassen": ("das", "ties, scarves or badgers"),
    "timmer": ("timmeren", "to hammer, to do carpentry"),
    "schoor": ("scheren", "shaved, sheared"),
    "overburen": ("overburen", "neighbours across the street"),
    "bovenburen": ("bovenbuur", "upstairs neighbours"),
    "eindje": ("eind", "a short distance, a little way"),
    "hoekje": ("hoek", "a little corner"),
    "buurtje": ("buurt", "a small neighbourhood"),
    "bosje": ("bos", "a bunch, a small wood"),
    "hup": ("hup", "come on, let's go"),
    "geeneens": ("geeneens", "not even"),
    "hemeltje": ("hemeltje", "good heavens, my goodness"),
    "tempel": ("tempel", "temple, place of worship"),
    "gouwe": ("goud", "golden, made of gold"),
    "namen": ("namen", "names; took (past tense of nemen)"),
    "bennen": ("bennen", "baskets; dialectal form of to be"),
    "strandwolf": ("strandwolf", "brown hyena"),
    "schuimwijn": ("schuimwijn", "sparkling wine"),
    "tijgerspin": ("tijgerspin", "wasp spider"),
    "roodhert": ("roodhert", "red deer"),
    "rietwolf": ("rietwolf", "golden jackal"),
    "soepeend": ("soepeend", "domestic duck"),
    "parkeend": ("parkeend", "domestic duck"),
    "keizerstad": ("keizerstad", "imperial city, nickname for Nijmegen"),
    "dingwoord": ("dingwoord", "noun"),
    "duivelsadvocaat": ("duivelsadvocaat", "devil's advocate"),
    "keizersboom": ("keizersboom", "princess tree, empress tree"),
    "binnenlandminister": ("binnenlandminister", "minister of the interior"),
    "achtervolgingswaanzin": ("achtervolgingswaanzin", "delusions of persecution"),
    "overhand": ("overhand", "upper hand, advantage"),
    "waterkant": ("waterkant", "water's edge, waterfront"),
    "buitenpost": ("buitenpost", "outpost"),
    "stationsbuurt": ("stationsbuurt", "neighbourhood around the station"),
    "zandheuvel": ("zandheuvel", "sand hill, dune"),
    "havenbuurt": ("havenbuurt", "harbour district"),
    "waterloos": ("waterloos", "waterless"),
    "schapenbout": ("schapenbout", "leg of mutton"),
    "tafelzout": ("tafelzout", "table salt"),
    "boomstronk": ("boomstronk", "tree stump"),
    "autoriem": ("autoriem", "car seat belt"),
    "borstweer": ("borstweer", "parapet, breastwork"),
    "danswater": ("danswater", "liquor, spirits"),
    "subfamilie": ("subfamilie", "subfamily"),
    "wintermorgen": ("wintermorgen", "winter morning"),
    "zomermorgen": ("zomermorgen", "summer morning"),
    "achterkeuken": ("achterkeuken", "back kitchen, scullery"),
    "politieman": ("politieman", "police officer"),
    "intussen": ("intussen", "meanwhile, in the meantime"),
    "inmiddels": ("inmiddels", "meanwhile, by now"),
    "vanmorgen": ("vanmorgen", "this morning"),
}

REFERENCE = re.compile(r"^synonym of (.+)", re.I)
# Do not strip language names, given names, or countries (Duits, Jan, Polen).
NAME_GLOSS = re.compile(r"^(?:a |an )?(?:hamlet|village|town|city|municipality|surname|neighbourhood|former municipality)\b", re.I)


def learner_definitions(raw_defs, forms, base_defs, format_gloss_list):
    """Prefer a real definition or an attested lowercase form over a name.

    The input lists are already ordered by frequency and sense priority.
    Follow references through other inflections, with a cycle guard.
    """
    definitions = {}
    links = defaultdict(list)
    for word, senses in raw_defs.items():
        by_pos = defaultdict(list)
        for pos, _, _, _, gloss in senses:
            if pos == "name":
                continue
            ref = REFERENCE.match(gloss)
            if ref:
                links[word].append((pos, ref[1].lower()))
            else:
                by_pos[pos].append(gloss)
        if by_pos:
            definitions[word] = by_pos

    def follow(word, pos, seen):
        if word in seen:
            return None
        by_pos = definitions.get(word, {})
        if pos in by_pos:
            return by_pos[pos][0]
        for kind, target in (*forms.get(word, ()), *links.get(word, ())):
            if kind == pos:
                result = follow(target, pos, seen | {word})
                if result:
                    return result
        return None

    replacements = {}
    for word, senses in raw_defs.items():
        if word in READINGS:
            replacements[word] = READINGS[word][1]
            continue
        # A name may be the only definition of a surface form even when
        # Wiktionary has an ordinary plural or conjugation for that spelling.
        if not any((pos == "name" and NAME_GLOSS.match(g)) or REFERENCE.match(g)
                   for pos, *_, g in senses):
            continue
        # Keep valid noun/verb combinations already merged by the builder
        # (huizen = houses / to live), excluding only the name and references.
        name_first = NAME_GLOSS.match(base_defs[word])
        excluded = {g for pos, *_, g in senses if pos == "name" and (name_first or NAME_GLOSS.match(g))}
        ordinary = [g for g in base_defs[word].split("; ")
                    if not REFERENCE.match(g) and g not in excluded]
        if ordinary:
            replacements[word] = format_gloss_list(ordinary)
            continue
        # A grammatical link (e.g. past tense of a verb) outranks an
        # incidental cross-reference to an archaic noun.
        for pos, target in (*forms.get(word, ()), *links.get(word, ())):
            gloss = follow(target, pos, {word})
            if gloss:
                replacements[word] = format_gloss_list([gloss])
                break
    return replacements
