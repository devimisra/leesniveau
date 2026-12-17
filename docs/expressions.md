# Evidence for Dutch expressions

The original 361 Dutch phrases and short English glosses were AI-generated. In the 17 December 2026 review, an AI assistant checked them against external references, revised selected glosses and added *een kind kan de was doen*. The sources below document the review. They were not the source of the original list. There has been no independent human review.

Each row covers one fixed expression in [web/expressions.js](../web/expressions.js). These checks do not cover the separate rules for names, ambiguous words or split verbs in [web/context.js](../web/context.js). A source supports a meaning in a particular use. English paraphrases, alternate wordings and notes about register may differ from the source.

## How to read the evidence

- **Dictionary** means a dictionary lists the expression or its English equivalent with the relevant sense.
- **Example** means a bilingual example illustrates the sense. The translation can cover a whole sentence, including surrounding words.
- **Guide** means a language lesson, usage guide or linguistic publication explains the expression.
- **Indirect** means the Dutch usage and component meanings have support, but the complete English interpretation still needs direct confirmation.

The review searched for sequences of whole words, ignoring case and normalizing punctuation and whitespace. It compared candidate meanings with the surrounding sentence, checking alternatives when the first match was a different sense, an inflection or a poor alignment. For example, a hit for *de was doen* in *een kind kan de was doen* illustrates the idiom, not the household chore. The app now recognizes the longer phrase first.

## Corpus editions

- Wiktionary links open the Dutch section of the English edition. A number after a link identifies a one-based JSONL record in the local [Kaikki Dutch extraction](https://kaikki.org/dictionary/Dutch/index.html) from English Wiktionary contributors, extracted with Wiktextract (Ylonen, 2022). For an **Example**, look under the linked headword for the usage example. Pages and record numbers may change between editions.
- Tatoeba links identify the Dutch and English sentences separately. The review used the 13 February 2026 [ManyThings Dutch–English selection](https://www.manythings.org/anki/) of [Tatoeba contributor sentence pairs](https://tatoeba.org/en/downloads). Each linked page gives contributor information.
- OPUS numbers identify the same one-based line in both `TED2020.en-nl.nl` and `TED2020.en-nl.en` in the [TED2020 v1 English–Dutch Moses archive (ZIP)](https://object.pouta.csc.fi/OPUS-TED2020/v1/moses/en-nl.txt.zip). These are aligned transcripts from TED and its volunteer translators. See J. Tiedemann (2012), [Parallel Data, Tools and Interfaces in OPUS](https://aclanthology.org/L12-1246/).

The review records identifiers and links. The source corpora are not bundled with the app or fetched during use.

<details>
<summary>SHA-256 checksums of the files used for the review</summary>

```text
6e3335a4bcf9739cae0a7490beb1f31d8e8dcec61475fc701a6cfe63cdd65438  kaikki.org-dictionary-Dutch.jsonl
32699988eab78d47f7253d1361ab9e056c1168b54966e8102bd5361660be4802  nld-eng.zip
25306234d2024607aa4a8f1aff01d8b533e664ba9b748f725c308b31864ead20  en-nl.txt.zip
```

</details>

## Phrase index

| Dutch | English in the app | Evidence | Reference | Usage notes |
| --- | --- | --- | --- | --- |
| aan de andere kant van | on the other side of | Example | Tatoeba [NL 4572088](https://tatoeba.org/en/sentences/show/4572088) · [EN 307254](https://tatoeba.org/en/sentences/show/307254) |  |
| aan de beurt | next in line, one's turn | Example | Tatoeba [NL 1031009](https://tatoeba.org/en/sentences/show/1031009) · [EN 801609](https://tatoeba.org/en/sentences/show/801609) |  |
| aan de ene kant | on the one hand | Example | [OPUS TED2020 · line 24929](#corpus-editions) | Can also refer to physical position. |
| aan de hand van | using, on the basis of | Dictionary | [Wiktionary · aan de hand van](https://en.wiktionary.org/wiki/aan_de_hand_van#Dutch) · 19738 |  |
| aan de orde | on the agenda, under discussion | Guide | [The Language Lab · orde](https://www.languagelab.nl/stijlgids/o/orde) | Meetings and discussions. Other constructions can change the meaning. |
| aan de overkant | on the other side, across the street | Example | [Wiktionary · overkant](https://en.wiktionary.org/wiki/overkant#Dutch) · 7703 |  |
| aan de slag | getting started, getting to work | Dictionary | [Wiktionary · aan de slag](https://en.wiktionary.org/wiki/aan_de_slag#Dutch) · 12606 |  |
| aan de slag gaan | to get started, to get to work | Dictionary | [Wiktionary · aan de slag gaan](https://en.wiktionary.org/wiki/aan_de_slag_gaan#Dutch) · 107460 |  |
| aan het begin van | at the beginning of | Example | Tatoeba [NL 7495801](https://tatoeba.org/en/sentences/show/7495801) · [EN 320024](https://tatoeba.org/en/sentences/show/320024) |  |
| aan het eind van | at the end of | Example | Tatoeba [NL 10788414](https://tatoeba.org/en/sentences/show/10788414) · [EN 8268919](https://tatoeba.org/en/sentences/show/8268919) |  |
| aan het einde van | at the end of | Example | Tatoeba [NL 4516806](https://tatoeba.org/en/sentences/show/4516806) · [EN 304795](https://tatoeba.org/en/sentences/show/304795) |  |
| aan het werk | at work, working | Example | [Wiktionary · aan](https://en.wiktionary.org/wiki/aan#Dutch) · 4768 |  |
| aan het woord | speaking, having the floor | Example | Tatoeba [NL 12982447](https://tatoeba.org/en/sentences/show/12982447) · [EN 2203850](https://tatoeba.org/en/sentences/show/2203850) |  |
| aangenaam kennis te maken | pleased to meet you | Example | Tatoeba [NL 384963](https://tatoeba.org/en/sentences/show/384963) · [EN 456635](https://tatoeba.org/en/sentences/show/456635) |  |
| absoluut niet | absolutely not | Example | Tatoeba [NL 8353572](https://tatoeba.org/en/sentences/show/8353572) · [EN 258663](https://tatoeba.org/en/sentences/show/258663) |  |
| achter de rug | over and done with | Dictionary | [Wiktionary · achter de rug](https://en.wiktionary.org/wiki/achter_de_rug#Dutch) · 99458 |  |
| af en toe | occasionally | Dictionary | [Wiktionary · af en toe](https://en.wiktionary.org/wiki/af_en_toe#Dutch) · 11011 |  |
| afscheid nemen van | to say goodbye to | Example | [Wiktionary · afleggersvereniging](https://en.wiktionary.org/wiki/afleggersvereniging#Dutch) · 133652 |  |
| al die tijd | all that time | Example | Tatoeba [NL 11794983](https://tatoeba.org/en/sentences/show/11794983) · [EN 245535](https://tatoeba.org/en/sentences/show/245535) |  |
| al een tijdje | for a while now | Example | Tatoeba [NL 11028361](https://tatoeba.org/en/sentences/show/11028361) · [EN 11028360](https://tatoeba.org/en/sentences/show/11028360) |  |
| al met al | all in all | Dictionary | [Wiktionary · al met al](https://en.wiktionary.org/wiki/al_met_al#Dutch) · 21511 |  |
| alles bij elkaar | all together, all things considered | Example | Tatoeba [NL 2337687](https://tatoeba.org/en/sentences/show/2337687) · [EN 67395](https://tatoeba.org/en/sentences/show/67395) |  |
| alles goed | everything okay, how are you | Dictionary | [Wiktionary · alles goed](https://en.wiktionary.org/wiki/alles_goed#Dutch) · 19897 | An informal check-in. |
| als het even kan | if at all possible | Example | [Reverso Context](https://context.reverso.net/translation/english-dutch/if%2Bat%2Ball%2Bpossible) |  |
| als het goed is | if all goes to plan, if everything is as expected | Dictionary | [Wiktionary · als het goed is](https://en.wiktionary.org/wiki/als_het_goed_is#Dutch) · 142915 | Conditional expectation. |
| alvast bedankt | thanks in advance | Example | Tatoeba [NL 402424](https://tatoeba.org/en/sentences/show/402424) · [EN 273600](https://tatoeba.org/en/sentences/show/273600) |  |
| beste wensen | best wishes | Example | [OPUS TED2020 · line 152590](#corpus-editions) |  |
| bij mijn weten | to my knowledge | Dictionary | [Wiktionary · bij mijn weten](https://en.wiktionary.org/wiki/bij_mijn_weten#Dutch) · 138745 |  |
| bij toeval | by chance | Example | Tatoeba [NL 664755](https://tatoeba.org/en/sentences/show/664755) · [EN 282614](https://tatoeba.org/en/sentences/show/282614) |  |
| bij wijze van spreken | so to speak | Example | Tatoeba [NL 1473610](https://tatoeba.org/en/sentences/show/1473610) · [EN 43374](https://tatoeba.org/en/sentences/show/43374) |  |
| binnen de kortste keren | in no time | Dictionary | [Wiktionary · binnen de kortste keren](https://en.wiktionary.org/wiki/binnen_de_kortste_keren#Dutch) · 124959 |  |
| boodschappen doen | to go grocery shopping | Dictionary | [Wiktionary · boodschappen doen](https://en.wiktionary.org/wiki/boodschappen_doen#Dutch) · 10299 |  |
| buiten de spits | off-peak, outside rush hour | Guide | [The Language Lab · off](https://www.languagelab.nl/stijlgids/o/off) | Travel context. |
| contact opnemen met | to get in touch with | Example | [Wiktionary · opnemen](https://en.wiktionary.org/wiki/opnemen#Dutch) · 7388 |  |
| contant betalen | to pay in cash | Example | [Wiktionary · contant](https://en.wiktionary.org/wiki/contant#Dutch) · 17921 |  |
| dag en nacht | day and night | Example | Tatoeba [NL 1593632](https://tatoeba.org/en/sentences/show/1593632) · [EN 1588932](https://tatoeba.org/en/sentences/show/1588932) |  |
| dag in dag uit | day in, day out | Dictionary | [Wiktionary · dag in dag uit](https://en.wiktionary.org/wiki/dag_in_dag_uit#Dutch) · 136292 |  |
| dank je | thank you | Dictionary | [Wiktionary · dank je](https://en.wiktionary.org/wiki/dank_je#Dutch) · 19367 |  |
| dank je wel | thank you very much | Dictionary | [Wiktionary · dank je wel](https://en.wiktionary.org/wiki/dank_je_wel#Dutch) · 66907 |  |
| dank u | thank you (formal) | Dictionary | [Wiktionary · dank u](https://en.wiktionary.org/wiki/dank_u#Dutch) · 22399 |  |
| dank u wel | thank you very much (formal) | Dictionary | [Wiktionary · dank u wel](https://en.wiktionary.org/wiki/dank_u_wel#Dutch) · 10306 |  |
| dat denk ik niet | I don't think so | Example | [OPUS TED2020 · line 255098](#corpus-editions) |  |
| dat geeft niet | that's okay, never mind | Example | [Wiktionary · geven](https://en.wiktionary.org/wiki/geven#Dutch) · 1231 |  |
| dat hangt ervan af | that depends | Example | [Wiktionary · afhangen](https://en.wiktionary.org/wiki/afhangen#Dutch) · 6828 |  |
| dat hoeft niet | that's not necessary | Example | Tatoeba [NL 6218849](https://tatoeba.org/en/sentences/show/6218849) · [EN 2111388](https://tatoeba.org/en/sentences/show/2111388) |  |
| dat klinkt goed | that sounds good | Example | Tatoeba [NL 5931496](https://tatoeba.org/en/sentences/show/5931496) · [EN 2250915](https://tatoeba.org/en/sentences/show/2250915) |  |
| dat klopt | that's correct | Example | Tatoeba [NL 8466534](https://tatoeba.org/en/sentences/show/8466534) · [EN 8873672](https://tatoeba.org/en/sentences/show/8873672) |  |
| dat klopt niet | that's not right | Example | Tatoeba [NL 9321459](https://tatoeba.org/en/sentences/show/9321459) · [EN 2251164](https://tatoeba.org/en/sentences/show/2251164) |  |
| dat ligt eraan | that depends | Guide | [Learn Dutch](https://learn-dutch.com/blog/giving-opinions) |  |
| dat lijkt me leuk | that sounds nice | Example | [Wiktionary · lijken](https://en.wiktionary.org/wiki/lijken#Dutch) · 7809 |  |
| dat maakt niet uit | that doesn't matter | Example | [OPUS TED2020 · line 309810](#corpus-editions) |  |
| dat valt mee | that's not so bad, that's better than expected | Guide | [Elon.io](https://elon.io/grammar/dutch/verbs/dative-experiencer-verbs) · [Wiktionary · meevallen](https://en.wiktionary.org/wiki/meevallen#Dutch) | The outcome is better than anticipated. |
| dat valt tegen | that's disappointing, that's worse than expected | Guide | [Elon.io](https://elon.io/grammar/dutch/verbs/dative-experiencer-verbs) · [Wiktionary · tegenvallen](https://en.wiktionary.org/wiki/tegenvallen#Dutch) | The outcome falls short. |
| dat wil zeggen | that is to say | Dictionary | [Wiktionary · dat wil zeggen](https://en.wiktionary.org/wiki/dat_wil_zeggen#Dutch) · 136394 |  |
| de afwas doen | to wash the dishes | Example | Tatoeba [NL 7771087](https://tatoeba.org/en/sentences/show/7771087) · [EN 1744721](https://tatoeba.org/en/sentences/show/1744721) |  |
| de hoek om | around the corner | Example | [OPUS TED2020 · line 214603](#corpus-editions) | Movement around a corner. |
| de hond uitlaten | to walk the dog | Example | Tatoeba [NL 10358646](https://tatoeba.org/en/sentences/show/10358646) · [EN 9226189](https://tatoeba.org/en/sentences/show/9226189) |  |
| de laatste tijd | lately, recently | Example | Tatoeba [NL 8493535](https://tatoeba.org/en/sentences/show/8493535) · [EN 6532756](https://tatoeba.org/en/sentences/show/6532756) |  |
| de rekening graag | the bill, please | Guide | [DeHet Swipe](https://dehetswipe.nl/beginners/uitleg/) |  |
| de tafel dekken | to set the table | Example | Tatoeba [NL 4943558](https://tatoeba.org/en/sentences/show/4943558) · [EN 268720](https://tatoeba.org/en/sentences/show/268720) |  |
| de volgende keer | next time | Example | Tatoeba [NL 4225760](https://tatoeba.org/en/sentences/show/4225760) · [EN 1516119](https://tatoeba.org/en/sentences/show/1516119) |  |
| de was doen | to do the laundry | Dictionary | [Glosbe](https://glosbe.com/nl/en/de%20was%20doen) | Literal household chore. See the longer idiom. |
| de weg kwijt | lost, having lost one's way | Example | Tatoeba [NL 2864361](https://tatoeba.org/en/sentences/show/2864361) · [EN 455833](https://tatoeba.org/en/sentences/show/455833) |  |
| de weg wijzen | to give directions | Example | Tatoeba [NL 554455](https://tatoeba.org/en/sentences/show/554455) · [EN 3328114](https://tatoeba.org/en/sentences/show/3328114) |  |
| deel uitmaken van | to be part of | Example | [Wiktionary · voeding](https://en.wiktionary.org/wiki/voeding#Dutch) · 20169 |  |
| doe maar | go ahead, that's fine | Example | Tatoeba [NL 11520809](https://tatoeba.org/en/sentences/show/11520809) · [EN 3439474](https://tatoeba.org/en/sentences/show/3439474) |  |
| doe rustig aan | take it easy | Example | Tatoeba [NL 8234714](https://tatoeba.org/en/sentences/show/8234714) · [EN 325177](https://tatoeba.org/en/sentences/show/325177) |  |
| een afspraak maken | to make an appointment | Example | Tatoeba [NL 847575](https://tatoeba.org/en/sentences/show/847575) · [EN 269795](https://tatoeba.org/en/sentences/show/269795) |  |
| een beslissing nemen | to make a decision | Example | Tatoeba [NL 11072529](https://tatoeba.org/en/sentences/show/11072529) · [EN 2986192](https://tatoeba.org/en/sentences/show/2986192) |  |
| een fout maken | to make a mistake | Example | [Wiktionary · terechtwijzen](https://en.wiktionary.org/wiki/terechtwijzen#Dutch) · 100860 |  |
| een half jaar | half a year | Example | [OPUS TED2020 · line 132114](#corpus-editions) | A duration. It can also be the fractional part of a longer duration. |
| een half uur | half an hour | Example | Tatoeba [NL 8473065](https://tatoeba.org/en/sentences/show/8473065) · [EN 2711755](https://tatoeba.org/en/sentences/show/2711755) |  |
| een keer per week | once a week | Example | Tatoeba [NL 8673540](https://tatoeba.org/en/sentences/show/8673540) · [EN 314917](https://tatoeba.org/en/sentences/show/314917) |  |
| een keuze maken | to make a choice | Example | Tatoeba [NL 4967888](https://tatoeba.org/en/sentences/show/4967888) · [EN 2331836](https://tatoeba.org/en/sentences/show/2331836) |  |
| een kijkje nemen | to take a look | Example | [Wiktionary · kijkje](https://en.wiktionary.org/wiki/kijkje#Dutch) · 135547 |  |
| een kind kan de was doen | it is so easy that anyone can do it | Dictionary | [Wiktionary · een kind kan de was doen](https://en.wiktionary.org/wiki/een_kind_kan_de_was_doen#Dutch) · 132764 · [Woorden.org · kind](https://www.woorden.org/woord/kind) | The complete idiom takes priority over the laundry phrase. |
| een kwartier | a quarter of an hour | Example | Tatoeba [NL 10660162](https://tatoeba.org/en/sentences/show/10660162) · [EN 3330304](https://tatoeba.org/en/sentences/show/3330304) |  |
| een paar dagen | a few days | Example | Tatoeba [NL 4359288](https://tatoeba.org/en/sentences/show/4359288) · [EN 3635959](https://tatoeba.org/en/sentences/show/3635959) |  |
| een tijdje geleden | a while ago | Example | [Wiktionary · kati](https://en.wiktionary.org/wiki/kati#Dutch) · 9516 |  |
| een vraag stellen | to ask a question | Example | Tatoeba [NL 384991](https://tatoeba.org/en/sentences/show/384991) · [EN 73219](https://tatoeba.org/en/sentences/show/73219) |  |
| een wandeling maken | to go for a walk | Example | Tatoeba [NL 4640504](https://tatoeba.org/en/sentences/show/4640504) · [EN 2264665](https://tatoeba.org/en/sentences/show/2264665) |  |
| eens per week | once a week | Example | Tatoeba [NL 8583412](https://tatoeba.org/en/sentences/show/8583412) · [EN 7803587](https://tatoeba.org/en/sentences/show/7803587) |  |
| eerlijk gezegd | to be honest | Dictionary | [Wiktionary · eerlijk gezegd](https://en.wiktionary.org/wiki/eerlijk_gezegd#Dutch) · 132029 |  |
| eet smakelijk | enjoy your meal | Dictionary | [Wiktionary · eet smakelijk](https://en.wiktionary.org/wiki/eet_smakelijk#Dutch) · 21408 |  |
| elke dag | every day | Example | Tatoeba [NL 12771515](https://tatoeba.org/en/sentences/show/12771515) · [EN 8979476](https://tatoeba.org/en/sentences/show/8979476) |  |
| elke week | every week | Example | Tatoeba [NL 10633627](https://tatoeba.org/en/sentences/show/10633627) · [EN 1492178](https://tatoeba.org/en/sentences/show/1492178) |  |
| enkele reis | one-way trip or ticket | Dictionary | [Cambridge · single](https://dictionary.cambridge.org/dictionary/english-dutch/single) | Travel sense. A single journey can also be meant literally. |
| even kijken | let's see | Example | Tatoeba [NL 4516611](https://tatoeba.org/en/sentences/show/4516611) · [EN 65316](https://tatoeba.org/en/sentences/show/65316) |  |
| fijne avond | a nice evening, have a nice evening | Example | Tatoeba [NL 12588070](https://tatoeba.org/en/sentences/show/12588070) · [EN 2835869](https://tatoeba.org/en/sentences/show/2835869) |  |
| fijne dag | a nice day, have a nice day | Guide | [Self Study Dutch](https://selfstudydutch.com/greetings-in-dutch/) | The farewell is one use of this noun phrase. |
| fijne vakantie | a pleasant holiday, have a good holiday | Example | Tatoeba [NL 4036583](https://tatoeba.org/en/sentences/show/4036583) · [EN 2044389](https://tatoeba.org/en/sentences/show/2044389) |  |
| ga je gang | go ahead, help yourself | Dictionary | [Wiktionary · ga je gang](https://en.wiktionary.org/wiki/ga_je_gang#Dutch) · 118725 |  |
| gaat uw gang | go ahead (formal) | Example | Tatoeba [NL 9667764](https://tatoeba.org/en/sentences/show/9667764) · [EN 38546](https://tatoeba.org/en/sentences/show/38546) |  |
| gebruik maken van | to make use of | Example | Tatoeba [NL 12909700](https://tatoeba.org/en/sentences/show/12909700) · [EN 33378](https://tatoeba.org/en/sentences/show/33378) |  |
| gebruikmaken van | to make use of | Example | [OPUS TED2020 · line 259796](#corpus-editions) |  |
| geen dank | you're welcome, don't mention it | Dictionary | [Wiktionary · geen dank](https://en.wiktionary.org/wiki/geen_dank#Dutch) · 117579 |  |
| geen flauw idee | not the slightest idea | Example | [Wiktionary · flauw](https://en.wiktionary.org/wiki/flauw#Dutch) · 31924 |  |
| geen idee | no idea | Example | Tatoeba [NL 1475883](https://tatoeba.org/en/sentences/show/1475883) · [EN 320001](https://tatoeba.org/en/sentences/show/320001) |  |
| geen probleem | no problem | Dictionary | [Wiktionary · geen probleem](https://en.wiktionary.org/wiki/geen_probleem#Dutch) · 89324 |  |
| geen sprake van | out of the question, no question of it | Dictionary | [Wiktionary · geen sprake van](https://en.wiktionary.org/wiki/geen_sprake_van#Dutch) · 146233 | As a response. In a sentence the phrase can deny that something is happening. |
| geen wonder | no wonder | Example | Tatoeba [NL 9593930](https://tatoeba.org/en/sentences/show/9593930) · [EN 4498172](https://tatoeba.org/en/sentences/show/4498172) |  |
| geen zorgen | no worries | Example | [Wiktionary · zorg](https://en.wiktionary.org/wiki/zorg#Dutch) · 7251 | Can be part of a longer expression about worrying. |
| gelukkig maar | thank goodness | Example | [OPUS TED2020 · line 101267](#corpus-editions) |  |
| gelukkig nieuwjaar | happy New Year | Dictionary | [Wiktionary · gelukkig Nieuwjaar](https://en.wiktionary.org/wiki/gelukkig_Nieuwjaar#Dutch) · 24870 |  |
| goed gedaan | well done | Example | Tatoeba [NL 4584516](https://tatoeba.org/en/sentences/show/4584516) · [EN 464478](https://tatoeba.org/en/sentences/show/464478) |  |
| goed om te weten | good to know | Example | Tatoeba [NL 3429038](https://tatoeba.org/en/sentences/show/3429038) · [EN 5043247](https://tatoeba.org/en/sentences/show/5043247) |  |
| goede reis | a good trip, have a good trip | Dictionary | [Cambridge · bon voyage](https://dictionary.cambridge.org/dictionary/english-dutch/bon-voyage) · Tatoeba [NL 822011](https://tatoeba.org/en/sentences/show/822011) · [EN 1716](https://tatoeba.org/en/sentences/show/1716) | The dictionary covers the farewell and the example covers the noun phrase. |
| graag gedaan | you're welcome | Dictionary | [Wiktionary · graag gedaan](https://en.wiktionary.org/wiki/graag_gedaan#Dutch) · 5643 |  |
| groetjes aan | give my regards to | Guide | [DutchDabbles](https://dutchdabbles.com/words-phrases/groetjes/) |  |
| hartelijk dank | many thanks | Example | Tatoeba [NL 7898851](https://tatoeba.org/en/sentences/show/7898851) · [EN 322178](https://tatoeba.org/en/sentences/show/322178) |  |
| heel erg bedankt | thank you very much | Example | Tatoeba [NL 7550839](https://tatoeba.org/en/sentences/show/7550839) · [EN 2250091](https://tatoeba.org/en/sentences/show/2250091) |  |
| heen en terug | there and back, round trip | Example | Tatoeba [NL 9806831](https://tatoeba.org/en/sentences/show/9806831) · [EN 9806824](https://tatoeba.org/en/sentences/show/9806824) |  |
| heen en weer | back and forth | Dictionary | [Wiktionary · heen en weer](https://en.wiktionary.org/wiki/heen_en_weer#Dutch) · 10968 |  |
| helemaal goed | just right, perfectly fine | Example | [OPUS TED2020 · line 274526](#corpus-editions) |  |
| helemaal mee eens | completely agree | Example | Tatoeba [NL 8706151](https://tatoeba.org/en/sentences/show/8706151) · [EN 32527](https://tatoeba.org/en/sentences/show/32527) |  |
| helemaal niet | not at all | Dictionary | [Wiktionary · helemaal niet](https://en.wiktionary.org/wiki/helemaal_niet#Dutch) · 14599 |  |
| helemaal waar | entirely true | Example | Tatoeba [NL 4538090](https://tatoeba.org/en/sentences/show/4538090) · [EN 10002604](https://tatoeba.org/en/sentences/show/10002604) | The example uses a preceding negation. |
| het eens zijn met | to agree with | Example | [OPUS TED2020 · line 48564](#corpus-editions) |  |
| het hangt ervan af | it depends | Example | Tatoeba [NL 9818938](https://tatoeba.org/en/sentences/show/9818938) · [EN 9431733](https://tatoeba.org/en/sentences/show/9431733) |  |
| het maakt niet uit | it doesn't matter | Example | [Wiktionary · uitmaken](https://en.wiktionary.org/wiki/uitmaken#Dutch) · 20189 |  |
| het regent pijpenstelen | it's pouring, it's raining very heavily | Example | Tatoeba [NL 384557](https://tatoeba.org/en/sentences/show/384557) · [EN 384559](https://tatoeba.org/en/sentences/show/384559) |  |
| het spijt me | I am sorry | Dictionary | [Wiktionary · het spijt me](https://en.wiktionary.org/wiki/het_spijt_me#Dutch) · 134727 |  |
| hoe dan ook | anyway, in any case | Example | [Wiktionary · dan ook](https://en.wiktionary.org/wiki/dan_ook#Dutch) · 136756 |  |
| hoe gaat het | how are you, how is it going | Dictionary | [Wiktionary · hoe gaat het](https://en.wiktionary.org/wiki/hoe_gaat_het#Dutch) · 10305 |  |
| hoe gaat het met je | how are you doing | Dictionary | [Wiktionary · hoe gaat het met je](https://en.wiktionary.org/wiki/hoe_gaat_het_met_je#Dutch) · 133163 |  |
| hoe gaat het met u | how are you doing (formal) | Dictionary | [Wiktionary · hoe gaat het met u](https://en.wiktionary.org/wiki/hoe_gaat_het_met_u#Dutch) · 11836 |  |
| hoe heet je | what is your name | Example | Tatoeba [NL 406591](https://tatoeba.org/en/sentences/show/406591) · [EN 70623](https://tatoeba.org/en/sentences/show/70623) |  |
| hoe heet u | what is your name (formal) | Example | [OPUS TED2020 · line 143722](#corpus-editions) |  |
| hoe kom ik bij | how do I get to | Dictionary | [Wiktionary · hoe kom ik bij](https://en.wiktionary.org/wiki/hoe_kom_ik_bij#Dutch) · 66942 |  |
| hoe laat is het | what time is it | Dictionary | [Wiktionary · hoe laat is het](https://en.wiktionary.org/wiki/hoe_laat_is_het#Dutch) · 5135 |  |
| hoe oud ben je | how old are you | Dictionary | [Wiktionary · hoe oud ben je](https://en.wiktionary.org/wiki/hoe_oud_ben_je#Dutch) · 11834 |  |
| hoe zeg je dat | how do you say that | Example | Tatoeba [NL 2791016](https://tatoeba.org/en/sentences/show/2791016) · [EN 759355](https://tatoeba.org/en/sentences/show/759355) |  |
| hoeveel kost dit | how much does this cost | Example | Tatoeba [NL 7814580](https://tatoeba.org/en/sentences/show/7814580) · [EN 432824](https://tatoeba.org/en/sentences/show/432824) |  |
| hou je goed | take care | Example | [OPUS TED2020 · line 91015](#corpus-editions) | A farewell. |
| iets langzamer | a little more slowly | Example | Tatoeba [NL 11085404](https://tatoeba.org/en/sentences/show/11085404) · [EN 6436018](https://tatoeba.org/en/sentences/show/6436018) |  |
| ik begrijp het niet | I do not understand | Dictionary | [Wiktionary · ik begrijp het niet](https://en.wiktionary.org/wiki/ik_begrijp_het_niet#Dutch) · 19934 |  |
| ik ben bang dat | I'm afraid that | Example | Tatoeba [NL 4780678](https://tatoeba.org/en/sentences/show/4780678) · [EN 2540980](https://tatoeba.org/en/sentences/show/2540980) |  |
| ik ben benieuwd | I'm curious, I wonder | Example | Tatoeba [NL 664875](https://tatoeba.org/en/sentences/show/664875) · [EN 1396179](https://tatoeba.org/en/sentences/show/1396179) |  |
| ik ben er klaar voor | I'm ready for it | Example | [OPUS TED2020 · line 147055](#corpus-editions) |  |
| ik ben het er niet mee eens | I disagree | Example | Tatoeba [NL 7955926](https://tatoeba.org/en/sentences/show/7955926) · [EN 534627](https://tatoeba.org/en/sentences/show/534627) |  |
| ik ben het ermee eens | I agree | Example | Tatoeba [NL 821259](https://tatoeba.org/en/sentences/show/821259) · [EN 436281](https://tatoeba.org/en/sentences/show/436281) |  |
| ik ben het met je eens | I agree with you | Example | Tatoeba [NL 8074219](https://tatoeba.org/en/sentences/show/8074219) · [EN 44516](https://tatoeba.org/en/sentences/show/44516) |  |
| ik ben het met u eens | I agree with you (formal) | Example | Tatoeba [NL 7814788](https://tatoeba.org/en/sentences/show/7814788) · [EN 257058](https://tatoeba.org/en/sentences/show/257058) |  |
| ik ben het zat | I'm fed up with it | Example | [Wiktionary · zat](https://en.wiktionary.org/wiki/zat#Dutch) · 8896 |  |
| ik denk het niet | I don't think so | Example | Tatoeba [NL 4606336](https://tatoeba.org/en/sentences/show/4606336) · [EN 36557](https://tatoeba.org/en/sentences/show/36557) |  |
| ik denk het wel | I think so | Example | [OPUS TED2020 · line 93104](#corpus-editions) |  |
| ik hoop het niet | I hope not | Example | [OPUS TED2020 · line 256260](#corpus-editions) |  |
| ik snap het niet | I don't get it | Dictionary | [Wiktionary · ik snap het niet](https://en.wiktionary.org/wiki/ik_snap_het_niet#Dutch) · 34656 |  |
| ik weet het niet | I don't know | Example | Tatoeba [NL 5963](https://tatoeba.org/en/sentences/show/5963) · [EN 349064](https://tatoeba.org/en/sentences/show/349064) |  |
| ik zie het niet zitten | I don't think it'll work, I'm not keen on it | Guide | [Université de Liège · example 1](https://orbi.uliege.be/bitstream/2268/82208/2/DGKL%202010.final.pdf#page=1) · [Wiktionary · zien zitten](https://en.wiktionary.org/wiki/zien_zitten#Dutch) | The paper illustrates doubt about feasibility. The verb entry supports reluctance. |
| in de aanbieding | on special offer | Example | Tatoeba [NL 10643257](https://tatoeba.org/en/sentences/show/10643257) · [EN 3147964](https://tatoeba.org/en/sentences/show/3147964) |  |
| in de afgelopen jaren | in recent years | Example | [Wiktionary · performance](https://en.wiktionary.org/wiki/performance#Dutch) · 3049 |  |
| in de buurt | nearby, in the neighbourhood | Dictionary | [Wiktionary · in de buurt](https://en.wiktionary.org/wiki/in_de_buurt#Dutch) · 139475 |  |
| in de buurt van | near, in the vicinity of | Example | Tatoeba [NL 7611575](https://tatoeba.org/en/sentences/show/7611575) · [EN 7538258](https://tatoeba.org/en/sentences/show/7538258) |  |
| in de file | in a traffic jam | Example | Tatoeba [NL 4654862](https://tatoeba.org/en/sentences/show/4654862) · [EN 1737340](https://tatoeba.org/en/sentences/show/1737340) |  |
| in de gaten houden | to keep an eye on | Dictionary | [Wiktionary · in de gaten houden](https://en.wiktionary.org/wiki/in_de_gaten_houden#Dutch) · 10987 |  |
| in de loop van | in the course of | Example | Tatoeba [NL 3306528](https://tatoeba.org/en/sentences/show/3306528) · [EN 262564](https://tatoeba.org/en/sentences/show/262564) |  |
| in de praktijk | in practice | Example | Tatoeba [NL 5984383](https://tatoeba.org/en/sentences/show/5984383) · [EN 38351](https://tatoeba.org/en/sentences/show/38351) |  |
| in de rij | in line, in the queue | Example | Tatoeba [NL 1110601](https://tatoeba.org/en/sentences/show/1110601) · [EN 291381](https://tatoeba.org/en/sentences/show/291381) |  |
| in de spits | during rush hour | Example | [OPUS TED2020 · line 104183](#corpus-editions) |  |
| in de tussentijd | in the meantime | Example | Tatoeba [NL 10659090](https://tatoeba.org/en/sentences/show/10659090) · [EN 2635468](https://tatoeba.org/en/sentences/show/2635468) |  |
| in een keer | in one go, all at once | Example | [OPUS TED2020 · line 117019](#corpus-editions) |  |
| in elk geval | in any case, at least | Dictionary | [Wiktionary · in elk geval](https://en.wiktionary.org/wiki/in_elk_geval#Dutch) · 11204 · [Wiktionary · in ieder geval](https://en.wiktionary.org/wiki/in_ieder_geval#Dutch) | The first entry points to the second. |
| in feite | in fact | Dictionary | [Wiktionary · in feite](https://en.wiktionary.org/wiki/in_feite#Dutch) · 62078 |  |
| in geen geval | under no circumstances | Example | [OPUS TED2020 · line 548](#corpus-editions) |  |
| in het algemeen | in general | Dictionary | [Wiktionary · in het algemeen](https://en.wiktionary.org/wiki/in_het_algemeen#Dutch) · 139279 |  |
| in het bijzonder | in particular | Dictionary | [Wiktionary · in het bijzonder](https://en.wiktionary.org/wiki/in_het_bijzonder#Dutch) · 19735 |  |
| in ieder geval | in any case, at least | Dictionary | [Wiktionary · in ieder geval](https://en.wiktionary.org/wiki/in_ieder_geval#Dutch) · 16879 |  |
| in plaats van | instead of | Dictionary | [Wiktionary · in plaats van](https://en.wiktionary.org/wiki/in_plaats_van#Dutch) · 13628 |  |
| in principe | in principle | Example | Tatoeba [NL 12330147](https://tatoeba.org/en/sentences/show/12330147) · [EN 6961098](https://tatoeba.org/en/sentences/show/6961098) |  |
| in slaap vallen | to fall asleep | Dictionary | [Wiktionary · in slaap vallen](https://en.wiktionary.org/wiki/in_slaap_vallen#Dutch) · 67597 |  |
| in tegenstelling tot | in contrast to | Dictionary | [Wiktionary · in tegenstelling tot](https://en.wiktionary.org/wiki/in_tegenstelling_tot#Dutch) · 16357 |  |
| in verband met | in connection with, due to | Dictionary | [Wiktionary · in verband met](https://en.wiktionary.org/wiki/in_verband_met#Dutch) · 22456 |  |
| in vergelijking met | compared with | Example | Tatoeba [NL 3409790](https://tatoeba.org/en/sentences/show/3409790) · [EN 279731](https://tatoeba.org/en/sentences/show/279731) |  |
| in één keer | in one go, all at once | Example | [Wiktionary · agent](https://en.wiktionary.org/wiki/agent#Dutch) · 2445 |  |
| in één oogopslag | at a glance | Example | Tatoeba [NL 3037138](https://tatoeba.org/en/sentences/show/3037138) · [EN 3022245](https://tatoeba.org/en/sentences/show/3022245) |  |
| keer op keer | time and again | Dictionary | [Wiktionary · keer op keer](https://en.wiktionary.org/wiki/keer_op_keer#Dutch) · 21974 |  |
| komend weekend | this coming weekend | Example | Tatoeba [NL 9815744](https://tatoeba.org/en/sentences/show/9815744) · [EN 2640858](https://tatoeba.org/en/sentences/show/2640858) |  |
| kunt u dat herhalen | could you repeat that | Example | Tatoeba [NL 1121741](https://tatoeba.org/en/sentences/show/1121741) · [EN 2553620](https://tatoeba.org/en/sentences/show/2553620) |  |
| laat maar zitten | forget it, never mind | Example | [Reverso Context](https://context.reverso.net/translation/dutch-english/laat%2Bmaar%2Bzitten) | Conversational dismissal. Literal uses are possible. |
| lang geleden | long ago | Example | Tatoeba [NL 11556077](https://tatoeba.org/en/sentences/show/11556077) · [EN 3129333](https://tatoeba.org/en/sentences/show/3129333) |  |
| lang niet gezien | long time no see | Example | Tatoeba [NL 466294](https://tatoeba.org/en/sentences/show/466294) · [EN 2862873](https://tatoeba.org/en/sentences/show/2862873) |  |
| langzaam maar zeker | slowly but surely | Dictionary | [Wiktionary · langzaam maar zeker](https://en.wiktionary.org/wiki/langzaam_maar_zeker#Dutch) · 73219 |  |
| let op | pay attention, watch out | Example | Tatoeba [NL 10635882](https://tatoeba.org/en/sentences/show/10635882) · [EN 2039986](https://tatoeba.org/en/sentences/show/2039986) | Imperative instruction. |
| leuk je te ontmoeten | nice to meet you | Example | [OPUS TED2020 · line 71120](#corpus-editions) |  |
| maakt niet uit | it doesn't matter | Dictionary | [Wiktionary · maakt niet uit](https://en.wiktionary.org/wiki/maakt_niet_uit#Dutch) · 16573 |  |
| met andere woorden | in other words | Example | Tatoeba [NL 1056762](https://tatoeba.org/en/sentences/show/1056762) · [EN 953936](https://tatoeba.org/en/sentences/show/953936) |  |
| met betrekking tot | regarding, with respect to | Dictionary | [Wiktionary · met betrekking tot](https://en.wiktionary.org/wiki/met_betrekking_tot#Dutch) · 14442 |  |
| met de auto | by car | Example | Tatoeba [NL 11758817](https://tatoeba.org/en/sentences/show/11758817) · [EN 299019](https://tatoeba.org/en/sentences/show/299019) |  |
| met de bus | by bus | Example | Tatoeba [NL 9234015](https://tatoeba.org/en/sentences/show/9234015) · [EN 2300215](https://tatoeba.org/en/sentences/show/2300215) |  |
| met de fiets | by bicycle | Example | Tatoeba [NL 3484962](https://tatoeba.org/en/sentences/show/3484962) · [EN 11190691](https://tatoeba.org/en/sentences/show/11190691) |  |
| met de pin | by card (using a PIN) | Guide | [Naar Nederland · pin](https://a.storyblok.com/f/304559/x/cfc7136f2e/engels_handleiding-naar-nederland.pdf#page=26) | Payment context. |
| met de trein | by train | Example | Tatoeba [NL 10659970](https://tatoeba.org/en/sentences/show/10659970) · [EN 6532405](https://tatoeba.org/en/sentences/show/6532405) |  |
| met het openbaar vervoer | by public transport | Example | Tatoeba [NL 6541842](https://tatoeba.org/en/sentences/show/6541842) · [EN 3390649](https://tatoeba.org/en/sentences/show/3390649) |  |
| met opzet | on purpose | Dictionary | [Wiktionary · met opzet](https://en.wiktionary.org/wiki/met_opzet#Dutch) · 22094 |  |
| met vriendelijke groet | kind regards | Guide | [The Dutch Online Academy](https://thedutchonlineacademy.com/en/grammar/formal-letters-and-emails) |  |
| met vriendelijke groeten | kind regards | Dictionary | [Wiktionary · met vriendelijke groeten](https://en.wiktionary.org/wiki/met_vriendelijke_groeten#Dutch) · 104896 |  |
| midden in de nacht | in the middle of the night | Example | Tatoeba [NL 10827748](https://tatoeba.org/en/sentences/show/10827748) · [EN 10827744](https://tatoeba.org/en/sentences/show/10827744) |  |
| mijn excuses | my apologies | Example | Tatoeba [NL 7344340](https://tatoeba.org/en/sentences/show/7344340) · [EN 38387](https://tatoeba.org/en/sentences/show/38387) |  |
| min of meer | more or less | Dictionary | [Wiktionary · min of meer](https://en.wiktionary.org/wiki/min_of_meer#Dutch) · 62233 |  |
| na verloop van tijd | over time, after a while | Example | [Wiktionary · vereenzamen](https://en.wiktionary.org/wiki/vereenzamen#Dutch) · 119427 |  |
| naar bed gaan | to go to bed | Example | Tatoeba [NL 850582](https://tatoeba.org/en/sentences/show/850582) · [EN 261411](https://tatoeba.org/en/sentences/show/261411) |  |
| naar huis | home, towards home | Example | Tatoeba [NL 768365](https://tatoeba.org/en/sentences/show/768365) · [EN 2230769](https://tatoeba.org/en/sentences/show/2230769) |  |
| naar mijn mening | in my opinion | Example | [Wiktionary · versterken](https://en.wiktionary.org/wiki/versterken#Dutch) · 13737 |  |
| natuurlijk niet | of course not | Example | Tatoeba [NL 10636416](https://tatoeba.org/en/sentences/show/10636416) · [EN 9932323](https://tatoeba.org/en/sentences/show/9932323) |  |
| neem me niet kwalijk | excuse me, pardon me | Example | Tatoeba [NL 13640921](https://tatoeba.org/en/sentences/show/13640921) · [EN 933733](https://tatoeba.org/en/sentences/show/933733) |  |
| net op tijd | just in time | Example | Tatoeba [NL 12120718](https://tatoeba.org/en/sentences/show/12120718) · [EN 2545035](https://tatoeba.org/en/sentences/show/2545035) |  |
| niet echt | not really | Example | Tatoeba [NL 10327576](https://tatoeba.org/en/sentences/show/10327576) · [EN 3413315](https://tatoeba.org/en/sentences/show/3413315) |  |
| niet meer | no longer, no more | Dictionary | [Wiktionary · niet meer](https://en.wiktionary.org/wiki/niet_meer#Dutch) · 86568 |  |
| niet meer dan | no more than | Example | Tatoeba [NL 12158187](https://tatoeba.org/en/sentences/show/12158187) · [EN 254955](https://tatoeba.org/en/sentences/show/254955) |  |
| niet op voorraad | out of stock | Example | Tatoeba [NL 7893434](https://tatoeba.org/en/sentences/show/7893434) · [EN 7892581](https://tatoeba.org/en/sentences/show/7892581) |  |
| niet per se | not necessarily | Example | [OPUS TED2020 · line 142805](#corpus-editions) |  |
| nog een keer | one more time | Example | Tatoeba [NL 5978708](https://tatoeba.org/en/sentences/show/5978708) · [EN 433729](https://tatoeba.org/en/sentences/show/433729) |  |
| nog maar net | only just, barely | Example | [Wiktionary · wegkomen](https://en.wiktionary.org/wiki/wegkomen#Dutch) · 140940 | The example expresses a narrow margin. |
| nog niet | not yet | Dictionary | [Wiktionary · nog niet](https://en.wiktionary.org/wiki/nog_niet#Dutch) · 11595 |  |
| nog steeds | still, even now | Dictionary | [Wiktionary · nog steeds](https://en.wiktionary.org/wiki/nog_steeds#Dutch) · 9990 |  |
| nog vele jaren | many more years (also a birthday wish) | Guide | [TaalTaal · birthdays](https://www.taaltaal.nl/knowledge/dutch/happy-birthday-in-dutch) | A birthday wish in isolation. Also a literal duration. |
| nooit meer | never again | Example | Tatoeba [NL 7895463](https://tatoeba.org/en/sentences/show/7895463) · [EN 6357561](https://tatoeba.org/en/sentences/show/6357561) |  |
| nu en dan | now and then | Dictionary | [Wiktionary · nu en dan](https://en.wiktionary.org/wiki/nu_en_dan#Dutch) · 133770 |  |
| om de dag | every other day | Example | Tatoeba [NL 10664137](https://tatoeba.org/en/sentences/show/10664137) · [EN 1026665](https://tatoeba.org/en/sentences/show/1026665) |  |
| om de hoek | around the corner, nearby | Example | Tatoeba [NL 1033115](https://tatoeba.org/en/sentences/show/1033115) · [EN 52272](https://tatoeba.org/en/sentences/show/52272) |  |
| om die reden | for that reason | Example | [OPUS TED2020 · line 32118](#corpus-editions) |  |
| om eerlijk te zijn | to be honest | Example | Tatoeba [NL 10633180](https://tatoeba.org/en/sentences/show/10633180) · [EN 10545560](https://tatoeba.org/en/sentences/show/10545560) |  |
| om mee te nemen | to take away, to go | Example | Tatoeba [NL 1405196](https://tatoeba.org/en/sentences/show/1405196) · [EN 263831](https://tatoeba.org/en/sentences/show/263831) |  |
| om precies te zijn | to be precise | Example | [OPUS TED2020 · line 4896](#corpus-editions) |  |
| onder andere | among other things | Dictionary | [Wiktionary · onder andere](https://en.wiktionary.org/wiki/onder_andere#Dutch) · 14390 |  |
| onderweg naar | on the way to | Example | Tatoeba [NL 4677062](https://tatoeba.org/en/sentences/show/4677062) · [EN 2537988](https://tatoeba.org/en/sentences/show/2537988) |  |
| op afspraak | by appointment | Guide | [Taalnest · afspraak](https://taalnest.com/en/dictionary/afspraak/) |  |
| op bezoek gaan | to go for a visit | Example | [OPUS TED2020 · line 91738](#corpus-editions) |  |
| op dat moment | at that moment | Example | Tatoeba [NL 13667091](https://tatoeba.org/en/sentences/show/13667091) · [EN 669936](https://tatoeba.org/en/sentences/show/669936) |  |
| op de een of andere manier | somehow, in one way or another | Example | Tatoeba [NL 12132577](https://tatoeba.org/en/sentences/show/12132577) · [EN 12131701](https://tatoeba.org/en/sentences/show/12131701) |  |
| op de hoogte | aware, informed | Dictionary | [Wiktionary · op de hoogte](https://en.wiktionary.org/wiki/op_de_hoogte#Dutch) · 19826 |  |
| op de hoogte blijven | to stay informed | Guide | [Elon.io](https://elon.io/learn-hardcore-dutch/lexicon/546206/wij-houden-anna-op-de-hoogte-via-de-app.) |  |
| op de hoogte houden | to keep informed | Example | Tatoeba [NL 9321754](https://tatoeba.org/en/sentences/show/9321754) · [EN 9321767](https://tatoeba.org/en/sentences/show/9321767) |  |
| op den duur | in the long run | Dictionary | [Wiktionary · op den duur](https://en.wiktionary.org/wiki/op_den_duur#Dutch) · 24915 |  |
| op dit moment | at the moment | Example | Tatoeba [NL 6015616](https://tatoeba.org/en/sentences/show/6015616) · [EN 10675991](https://tatoeba.org/en/sentences/show/10675991) |  |
| op een gegeven moment | at some point | Example | [OPUS TED2020 · line 77025](#corpus-editions) |  |
| op eigen risico | at one's own risk | Example | [Wiktionary · risico](https://en.wiktionary.org/wiki/risico#Dutch) · 12196 |  |
| op het eerste gezicht | at first sight | Dictionary | [Wiktionary · op het eerste gezicht](https://en.wiktionary.org/wiki/op_het_eerste_gezicht#Dutch) · 23661 |  |
| op het laatste moment | at the last minute | Example | Tatoeba [NL 13654358](https://tatoeba.org/en/sentences/show/13654358) · [EN 13653906](https://tatoeba.org/en/sentences/show/13653906) |  |
| op het moment dat | the moment that, when | Example | Tatoeba [NL 8318298](https://tatoeba.org/en/sentences/show/8318298) · [EN 284186](https://tatoeba.org/en/sentences/show/284186) |  |
| op het nippertje | just in time, in the nick of time | Dictionary | [Wiktionary · op het nippertje](https://en.wiktionary.org/wiki/op_het_nippertje#Dutch) · 135259 |  |
| op je gemak | at ease, comfortable | Example | [OPUS TED2020 · line 156046](#corpus-editions) |  |
| op korte termijn | in the short term | Example | [Wiktionary · termijn](https://en.wiktionary.org/wiki/termijn#Dutch) · 9330 |  |
| op lange termijn | in the long term | Example | [Wiktionary · termijn](https://en.wiktionary.org/wiki/termijn#Dutch) · 9330 |  |
| op loopafstand | within walking distance | Example | Tatoeba [NL 8440131](https://tatoeba.org/en/sentences/show/8440131) · [EN 7324092](https://tatoeba.org/en/sentences/show/7324092) |  |
| op mijn gemak | at ease, comfortable | Example | Tatoeba [NL 7893426](https://tatoeba.org/en/sentences/show/7893426) · [EN 7892599](https://tatoeba.org/en/sentences/show/7892599) |  |
| op reis gaan | to go on a trip | Example | [Wiktionary · wassen](https://en.wiktionary.org/wiki/wassen#Dutch) · 446 |  |
| op tijd | on time, in time | Example | Tatoeba [NL 4509069](https://tatoeba.org/en/sentences/show/4509069) · [EN 2244995](https://tatoeba.org/en/sentences/show/2244995) |  |
| op tijd komen | to arrive on time | Example | [Wiktionary · door](https://en.wiktionary.org/wiki/door#Dutch) · 915 |  |
| op tijd zijn | to be on time | Example | Tatoeba [NL 3039133](https://tatoeba.org/en/sentences/show/3039133) · [EN 279184](https://tatoeba.org/en/sentences/show/279184) |  |
| op vakantie gaan | to go on holiday | Example | Tatoeba [NL 8234529](https://tatoeba.org/en/sentences/show/8234529) · [EN 3562573](https://tatoeba.org/en/sentences/show/3562573) |  |
| op voorraad | in stock | Example | Tatoeba [NL 10539537](https://tatoeba.org/en/sentences/show/10539537) · [EN 5288605](https://tatoeba.org/en/sentences/show/5288605) |  |
| op weg naar | on the way to | Example | Tatoeba [NL 8314048](https://tatoeba.org/en/sentences/show/8314048) · [EN 394774](https://tatoeba.org/en/sentences/show/394774) |  |
| op weg naar huis | on the way home | Example | Tatoeba [NL 9729344](https://tatoeba.org/en/sentences/show/9729344) · [EN 5168521](https://tatoeba.org/en/sentences/show/5168521) |  |
| op zichzelf | in itself, on its own | Example | Tatoeba [NL 4570865](https://tatoeba.org/en/sentences/show/4570865) · [EN 23989](https://tatoeba.org/en/sentences/show/23989) |  |
| op zoek naar | looking for, in search of | Example | Tatoeba [NL 3039107](https://tatoeba.org/en/sentences/show/3039107) · [EN 2547728](https://tatoeba.org/en/sentences/show/2547728) |  |
| openbaar vervoer | public transport | Dictionary | [Wiktionary · openbaar vervoer](https://en.wiktionary.org/wiki/openbaar_vervoer#Dutch) · 113286 |  |
| over een halfuur | in half an hour | Example | [Woordje · halfuur](https://woordje.app/nl/de-of-het/halfuur) |  |
| over het algemeen | generally speaking | Example | Tatoeba [NL 10634579](https://tatoeba.org/en/sentences/show/10634579) · [EN 21802](https://tatoeba.org/en/sentences/show/21802) |  |
| pas geleden | recently | Example | [OPUS TED2020 · line 87258](#corpus-editions) |  |
| pas op | watch out | Example | Tatoeba [NL 10923731](https://tatoeba.org/en/sentences/show/10923731) · [EN 5378111](https://tatoeba.org/en/sentences/show/5378111) | Imperative warning. |
| per ongeluk | by accident | Dictionary | [Wiktionary · per ongeluk](https://en.wiktionary.org/wiki/per_ongeluk#Dutch) · 70744 |  |
| prettig weekend | a nice weekend, have a nice weekend | Example | Tatoeba [NL 3811309](https://tatoeba.org/en/sentences/show/3811309) · [EN 325845](https://tatoeba.org/en/sentences/show/325845) |  |
| prettige feestdagen | happy holidays | Example | Tatoeba [NL 7682273](https://tatoeba.org/en/sentences/show/7682273) · [EN 2044389](https://tatoeba.org/en/sentences/show/2044389) |  |
| rekening houden met | to take into account | Example | [Wiktionary · rekening](https://en.wiktionary.org/wiki/rekening#Dutch) · 11392 |  |
| ruim op tijd | in good time, with time to spare | Dictionary | [Cambridge · in good time](https://dictionary.cambridge.org/nl/woordenboek/engels/in-good-time?topic=early) |  |
| rustig aan | take it easy | Example | Tatoeba [NL 3037259](https://tatoeba.org/en/sentences/show/3037259) · [EN 1722133](https://tatoeba.org/en/sentences/show/1722133) |  |
| slaap lekker | sleep well | Example | Tatoeba [NL 7349276](https://tatoeba.org/en/sentences/show/7349276) · [EN 2111550](https://tatoeba.org/en/sentences/show/2111550) |  |
| smakelijk eten | enjoy your meal | Dictionary | [Wiktionary · smakelijk eten](https://en.wiktionary.org/wiki/smakelijk_eten#Dutch) · 21409 |  |
| sorry daarvoor | sorry about that | Example | [OPUS TED2020 · line 102209](#corpus-editions) |  |
| stap voor stap | step by step | Example | [OPUS TED2020 · line 36043](#corpus-editions) |  |
| steeds opnieuw | again and again | Example | [Wiktionary · het warm water uitvinden](https://en.wiktionary.org/wiki/het_warm_water_uitvinden#Dutch) · 73550 |  |
| stuk voor stuk | each and every one, one by one | Dictionary | [Wiktionary · stuk voor stuk](https://en.wiktionary.org/wiki/stuk_voor_stuk#Dutch) · 139452 |  |
| te huur | for rent | Dictionary | [Wiktionary · te huur](https://en.wiktionary.org/wiki/te_huur#Dutch) · 18393 |  |
| te koop | for sale | Dictionary | [Wiktionary · te koop](https://en.wiktionary.org/wiki/te_koop#Dutch) · 18392 |  |
| te laat | too late, late | Example | Tatoeba [NL 854684](https://tatoeba.org/en/sentences/show/854684) · [EN 1875](https://tatoeba.org/en/sentences/show/1875) |  |
| te laat komen | to arrive late | Example | Tatoeba [NL 8541675](https://tatoeba.org/en/sentences/show/8541675) · [EN 2241545](https://tatoeba.org/en/sentences/show/2241545) |  |
| te laat zijn | to be late | Example | Tatoeba [NL 9710860](https://tatoeba.org/en/sentences/show/9710860) · [EN 6440592](https://tatoeba.org/en/sentences/show/6440592) |  |
| te voet | on foot | Dictionary | [Wiktionary · te voet](https://en.wiktionary.org/wiki/te_voet#Dutch) · 19368 |  |
| te vroeg | too early | Example | Tatoeba [NL 4278652](https://tatoeba.org/en/sentences/show/4278652) · [EN 3636271](https://tatoeba.org/en/sentences/show/3636271) |  |
| telkens weer | time after time | Dictionary | [Wiktionary · telkens weer](https://en.wiktionary.org/wiki/telkens_weer#Dutch) · 20704 |  |
| ten eerste | firstly | Dictionary | [Wiktionary · ten eerste](https://en.wiktionary.org/wiki/ten_eerste#Dutch) · 105722 |  |
| ten hoogste | at most | Guide | [Nouwen · numeral modifiers](https://semantics.uchicago.edu/kennedy/classes/w11/comparatives/docs/nouwen10.pdf#page=36) | For a numerical upper bound. |
| ten koste van | at the expense of | Dictionary | [Wiktionary · ten koste van](https://en.wiktionary.org/wiki/ten_koste_van#Dutch) · 136335 |  |
| ten minste | at least | Dictionary | [Wiktionary · ten minste](https://en.wiktionary.org/wiki/ten_minste#Dutch) · 14425 |  |
| ten opzichte van | relative to, compared with | Dictionary | [Wiktionary · ten opzichte van](https://en.wiktionary.org/wiki/ten_opzichte_van#Dutch) · 15141 |  |
| ten slotte | finally, in conclusion | Dictionary | [Wiktionary · ten slotte](https://en.wiktionary.org/wiki/ten_slotte#Dutch) · 14813 |  |
| ten tweede | secondly | Example | Tatoeba [NL 3037328](https://tatoeba.org/en/sentences/show/3037328) · [EN 3022619](https://tatoeba.org/en/sentences/show/3022619) |  |
| tot dan | see you then | Dictionary | [Wiktionary · tot dan](https://en.wiktionary.org/wiki/tot_dan#Dutch) · 117580 |  |
| tot de volgende keer | until next time | Guide | [Self Study Dutch](https://selfstudydutch.com/greetings-in-dutch/) |  |
| tot en met | up to and including | Dictionary | [Wiktionary · tot en met](https://en.wiktionary.org/wiki/tot_en_met#Dutch) · 14307 | Inclusive range. |
| tot gauw | see you soon | Example | Tatoeba [NL 7949536](https://tatoeba.org/en/sentences/show/7949536) · [EN 32672](https://tatoeba.org/en/sentences/show/32672) |  |
| tot het einde | until the end | Example | Tatoeba [NL 11779565](https://tatoeba.org/en/sentences/show/11779565) · [EN 11779509](https://tatoeba.org/en/sentences/show/11779509) |  |
| tot later | see you later | Example | Tatoeba [NL 4585848](https://tatoeba.org/en/sentences/show/4585848) · [EN 32706](https://tatoeba.org/en/sentences/show/32706) |  |
| tot morgen | until tomorrow, see you tomorrow | Dictionary | [Wiktionary · tot morgen](https://en.wiktionary.org/wiki/tot_morgen#Dutch) · 70623 | A farewell or an endpoint in time. |
| tot nu toe | so far, up to now | Dictionary | [Wiktionary · tot nu toe](https://en.wiktionary.org/wiki/tot_nu_toe#Dutch) · 10907 |  |
| tot op heden | to date, until now | Dictionary | [Wiktionary · tot op heden](https://en.wiktionary.org/wiki/tot_op_heden#Dutch) · 16579 |  |
| tot slot | finally, in closing | Example | [Wiktionary · vuurstaking](https://en.wiktionary.org/wiki/vuurstaking#Dutch) · 117648 |  |
| tot straks | see you later today | Dictionary | [Wiktionary · tot straks](https://en.wiktionary.org/wiki/tot_straks#Dutch) · 29399 |  |
| tot voor kort | until recently | Example | Tatoeba [NL 723858](https://tatoeba.org/en/sentences/show/723858) · [EN 320718](https://tatoeba.org/en/sentences/show/320718) |  |
| tot ziens | goodbye, see you again | Dictionary | [Wiktionary · tot ziens](https://en.wiktionary.org/wiki/tot_ziens#Dutch) · 10290 |  |
| twee keer per week | twice a week | Example | Tatoeba [NL 9004945](https://tatoeba.org/en/sentences/show/9004945) · [EN 9337221](https://tatoeba.org/en/sentences/show/9337221) |  |
| van dag tot dag | from day to day | Example | [Wiktionary · van](https://en.wiktionary.org/wiki/van#Dutch) · 61 |  |
| van de ene op de andere dag | overnight, from one day to the next | Example | [OPUS TED2020 · line 89845](#corpus-editions) |  |
| van harte gefeliciteerd | heartfelt congratulations | Example | [Wiktionary · feliciteren](https://en.wiktionary.org/wiki/feliciteren#Dutch) · 13641 | A birthday is one occasion among others. |
| van nu af aan | from now on | Example | Tatoeba [NL 389863](https://tatoeba.org/en/sentences/show/389863) · [EN 56269](https://tatoeba.org/en/sentences/show/56269) |  |
| van spoor veranderen | to change tracks (railway) | Indirect | [ProRail · switches](https://www.prorail.nl/over-ons/wat-doet-prorail/spoorvernieuwing) · [Wiktionary · spoor](https://en.wiktionary.org/wiki/spoor#Dutch) · [Wiktionary · veranderen](https://en.wiktionary.org/wiki/veranderen#Dutch) | ProRail attests the rail usage. The English gloss is inferred from the components. |
| van tevoren | in advance | Dictionary | [Wiktionary · van tevoren](https://en.wiktionary.org/wiki/van_tevoren#Dutch) · 22077 |  |
| van tijd tot tijd | from time to time | Dictionary | [Wiktionary · van tijd tot tijd](https://en.wiktionary.org/wiki/van_tijd_tot_tijd#Dutch) · 109090 |  |
| vanaf het begin | from the start | Example | Tatoeba [NL 10652258](https://tatoeba.org/en/sentences/show/10652258) · [EN 10610786](https://tatoeba.org/en/sentences/show/10610786) |  |
| vanaf nu | from now on | Example | Tatoeba [NL 1678281](https://tatoeba.org/en/sentences/show/1678281) · [EN 242049](https://tatoeba.org/en/sentences/show/242049) |  |
| vanaf vandaag | starting today | Example | Tatoeba [NL 8560027](https://tatoeba.org/en/sentences/show/8560027) · [EN 434756](https://tatoeba.org/en/sentences/show/434756) |  |
| veel plezier | have fun | Dictionary | [Wiktionary · veel plezier](https://en.wiktionary.org/wiki/veel_plezier#Dutch) · 17012 |  |
| veel sterkte | wishing you strength | Example | [Wiktionary · sterkte](https://en.wiktionary.org/wiki/sterkte#Dutch) · 13735 |  |
| veel succes | good luck | Example | Tatoeba [NL 6910307](https://tatoeba.org/en/sentences/show/6910307) · [EN 54468](https://tatoeba.org/en/sentences/show/54468) |  |
| volgend jaar | next year | Example | Tatoeba [NL 10664311](https://tatoeba.org/en/sentences/show/10664311) · [EN 4666525](https://tatoeba.org/en/sentences/show/4666525) |  |
| volgende week | next week | Example | Tatoeba [NL 846620](https://tatoeba.org/en/sentences/show/846620) · [EN 32557](https://tatoeba.org/en/sentences/show/32557) |  |
| volgens mij | I think, in my view | Dictionary | [Wiktionary · volgens mij](https://en.wiktionary.org/wiki/volgens_mij#Dutch) · 96706 |  |
| voor de deur | at the door, approaching soon | Example | Tatoeba [NL 6986548](https://tatoeba.org/en/sentences/show/6986548) · [EN 279603](https://tatoeba.org/en/sentences/show/279603) | The example illustrates an approaching event. |
| voor de verandering | for a change | Example | Tatoeba [NL 10652229](https://tatoeba.org/en/sentences/show/10652229) · [EN 9999423](https://tatoeba.org/en/sentences/show/9999423) |  |
| voor de zekerheid | just to be sure, as a precaution | Example | [Wiktionary · zekerheid](https://en.wiktionary.org/wiki/zekerheid#Dutch) · 10758 |  |
| voor de zoveelste keer | for the umpteenth time | Example | [Wiktionary · zoveelste](https://en.wiktionary.org/wiki/zoveelste#Dutch) · 68196 |  |
| voor het eerst | for the first time | Example | Tatoeba [NL 10636626](https://tatoeba.org/en/sentences/show/10636626) · [EN 6741942](https://tatoeba.org/en/sentences/show/6741942) |  |
| voor het laatst | last, for the last time | Example | Tatoeba [NL 7303967](https://tatoeba.org/en/sentences/show/7303967) · [EN 1023762](https://tatoeba.org/en/sentences/show/1023762) | The latest occurrence need not be the final one. |
| voor zover ik weet | as far as I know | Example | Tatoeba [NL 597196](https://tatoeba.org/en/sentences/show/597196) · [EN 471363](https://tatoeba.org/en/sentences/show/471363) |  |
| vorige week | last week | Example | Tatoeba [NL 12108241](https://tatoeba.org/en/sentences/show/12108241) · [EN 12107897](https://tatoeba.org/en/sentences/show/12107897) |  |
| vroeg in de ochtend | early in the morning | Example | Tatoeba [NL 11556588](https://tatoeba.org/en/sentences/show/11556588) · [EN 301596](https://tatoeba.org/en/sentences/show/301596) |  |
| vroeg of laat | sooner or later | Example | Tatoeba [NL 4919795](https://tatoeba.org/en/sentences/show/4919795) · [EN 1501370](https://tatoeba.org/en/sentences/show/1501370) |  |
| waar kom je vandaan | where are you from | Dictionary | [Wiktionary · waar kom je vandaan](https://en.wiktionary.org/wiki/waar_kom_je_vandaan#Dutch) · 10304 |  |
| waarom niet | why not | Example | Tatoeba [NL 375864](https://tatoeba.org/en/sentences/show/375864) · [EN 30545](https://tatoeba.org/en/sentences/show/30545) |  |
| wacht even | wait a moment | Example | Tatoeba [NL 6290564](https://tatoeba.org/en/sentences/show/6290564) · [EN 410597](https://tatoeba.org/en/sentences/show/410597) |  |
| wakker worden | to wake up | Dictionary | [Wiktionary · wakker worden](https://en.wiktionary.org/wiki/wakker_worden#Dutch) · 9968 |  |
| wat bedoel je | what do you mean | Example | Tatoeba [NL 3068519](https://tatoeba.org/en/sentences/show/3068519) · [EN 3067425](https://tatoeba.org/en/sentences/show/3067425) |  |
| wat bedoelt u | what do you mean (formal) | Example | [OPUS TED2020 · line 283581](#corpus-editions) |  |
| wat dat betreft | in that respect | Example | Tatoeba [NL 10844225](https://tatoeba.org/en/sentences/show/10844225) · [EN 3736344](https://tatoeba.org/en/sentences/show/3736344) |  |
| wat een gedoe | what a hassle | Guide | [RefugeeHelp](https://www.refugeehelp.nl/en/status-holder/article/100650-useful-short-phrases-how-to-express-your-emotions-in-dutch) |  |
| wat een geluk | how lucky | Example | [OPUS TED2020 · line 278401](#corpus-editions) |  |
| wat een onzin | what nonsense | Example | [Wiktionary · wat](https://en.wiktionary.org/wiki/wat#Dutch) · 1755 |  |
| wat een pech | what bad luck | Dictionary | [Van Dale via Academic · pech](https://translate.academic.ru/pech/nl/en/) · [Wiktionary · pech](https://en.wiktionary.org/wiki/pech#Dutch) |  |
| wat een toeval | what a coincidence | Example | Tatoeba [NL 846478](https://tatoeba.org/en/sentences/show/846478) · [EN 18131](https://tatoeba.org/en/sentences/show/18131) |  |
| wat een verrassing | what a surprise | Example | Tatoeba [NL 377887](https://tatoeba.org/en/sentences/show/377887) · [EN 18893](https://tatoeba.org/en/sentences/show/18893) |  |
| wat fijn | how nice, how lovely | Example | Tatoeba [NL 8475298](https://tatoeba.org/en/sentences/show/8475298) · [EN 8474941](https://tatoeba.org/en/sentences/show/8474941) |  |
| wat is er aan de hand | what is going on, what is wrong | Dictionary | [Wiktionary · wat is er aan de hand](https://en.wiktionary.org/wiki/wat_is_er_aan_de_hand#Dutch) · 11000 |  |
| wat is er gebeurd | what happened | Example | Tatoeba [NL 375821](https://tatoeba.org/en/sentences/show/375821) · [EN 375822](https://tatoeba.org/en/sentences/show/375822) |  |
| wat jammer | what a pity | Example | Tatoeba [NL 854652](https://tatoeba.org/en/sentences/show/854652) · [EN 24885](https://tatoeba.org/en/sentences/show/24885) |  |
| wat kost dat | how much does that cost | Guide | [Smith · PD entry](https://germanic-studies.org/A-pan-Germanic-lexicon-%5Bv.1.0%5D.pdf#page=106) |  |
| wat mij betreft | as far as I'm concerned | Dictionary | [Wiktionary · wat mij betreft](https://en.wiktionary.org/wiki/wat_mij_betreft#Dutch) · 14774 |  |
| wat zeg je | what are you saying, what did you say | Example | Tatoeba [NL 7897989](https://tatoeba.org/en/sentences/show/7897989) · [EN 1140042](https://tatoeba.org/en/sentences/show/1140042) | Can also ask someone to repeat themselves. |
| we zullen zien | we'll see | Example | Tatoeba [NL 1128614](https://tatoeba.org/en/sentences/show/1128614) · [EN 2203796](https://tatoeba.org/en/sentences/show/2203796) |  |
| weet je zeker | are you sure | Example | Tatoeba [NL 8438787](https://tatoeba.org/en/sentences/show/8438787) · [EN 5203264](https://tatoeba.org/en/sentences/show/5203264) |  |
| wel thuis | get home safely | Dictionary | [Wiktionary · wel thuis](https://en.wiktionary.org/wiki/wel_thuis#Dutch) · 143324 |  |
| zo goed mogelijk | as well as possible | Example | [Elon.io](https://elon.io/learn-dutch-3/lexicon/935830/doe-het-zo-goed-mogelijk.) |  |
| zo is het | that's how it is | Example | Tatoeba [NL 752034](https://tatoeba.org/en/sentences/show/752034) · [EN 1216015](https://tatoeba.org/en/sentences/show/1216015) |  |
| zo is het maar net | that's exactly right | Example | Tatoeba [NL 9806901](https://tatoeba.org/en/sentences/show/9806901) · [EN 433490](https://tatoeba.org/en/sentences/show/433490) |  |
| zo meteen | in a moment | Dictionary | [Wiktionary · zo meteen](https://en.wiktionary.org/wiki/zo_meteen#Dutch) · 116870 |  |
| zo nu en dan | every now and then | Example | [Wiktionary · verrassen](https://en.wiktionary.org/wiki/verrassen#Dutch) · 6866 |  |
| zo snel mogelijk | as soon as possible | Example | [Wiktionary · mogelijk](https://en.wiktionary.org/wiki/mogelijk#Dutch) · 7230 |  |
| zo spoedig mogelijk | as soon as possible (formal) | Example | Tatoeba [NL 12109647](https://tatoeba.org/en/sentences/show/12109647) · [EN 8015548](https://tatoeba.org/en/sentences/show/8015548) |  |
| zonder afspraak | without an appointment | Guide | [Taalnest · afspraak](https://taalnest.com/en/dictionary/afspraak/) |  |
| zonder twijfel | without a doubt | Dictionary | [Wiktionary · zonder twijfel](https://en.wiktionary.org/wiki/zonder_twijfel#Dutch) · 72536 |  |
| één keer per dag | once a day | Example | Tatoeba [NL 13487111](https://tatoeba.org/en/sentences/show/13487111) · [EN 7543324](https://tatoeba.org/en/sentences/show/7543324) |  |
