# KAMPUS · Sortera supportfrågor med maskininlärning

Ett studentprojekt som föreslår ett ämne för en svensk supportfråga. Modellen väljer mellan **Konto**, **Ansökan**, **Studentpass** och **Rabatt**. Hjälpcentret kombinerar förslaget med en ordsökning i [16 färdiga artiklar](hjalp.json).

## Prova utan installation

1. Öppna [Supportdemo.html](Supportdemo.html) på GitHub, välj **Download raw file** och öppna den sparade filen i webbläsaren. Hela demon fungerar offline, även om du bara laddar ner HTML-filen.
2. Sök på *Jag ser rabatten men hittar inte koden.* Välj **Se hur modellen tolkade frågan** för att se varför den föreslår **Rabatt**.
3. Klicka på **Prova ett misstag**. Modellen tolkar en fråga om kassan som **Studentpass**. Lägg till *Jag behöver en rabattkod.* och välj **Sortera frågan**. Nu föreslår den **Rabatt**.

Använd fiktiva uppgifter. Frågan behandlas lokalt. Demon har ingen koppling till konton eller en databas.

## Metod och resultat

[Träningsprogrammet](trana.py) delar upp ord i teckenföljder på tre till fem tecken, viktar dem med TF-IDF och tränar en logistisk regression. Båda stegen lär sig enbart från de [112 träningsfrågorna](data/traening.csv). [JavaScript](demo.js) använder sedan modellens vikter i webbläsaren.

| Separat test | Rätt kategori | Alltid Konto |
| --- | ---: | ---: |
| [Grundtest](data/test.csv) | 32 av 32 (100 %) | 8 av 32 (25 %) |
| [Svårare frågor](data/utmaning.csv) | 13 av 16 (81,25 %) | 4 av 16 (25 %) |

Alla frågor och etiketter i de tre datamängderna är AI-genererade. Liknande formuleringar förekommer i träning och test. Resultaten gäller kategoriseringen av dessa frågor. Hur väl modellen fungerar på verkliga ärenden är okänt. [Se förslag och facit för alla 48 frågor](resultat.csv).

## Träna om modellen

Kör i projektmappen, gärna i en virtuell Pythonmiljö. Testat med Python 3.14.2 och scikit-learn 1.8.0.

```sh
python -m pip install -r requirements.txt
python trana.py
python -m unittest
```

[Byggskriptet](bygg_demo.py) skriver om `Supportdemo.html` och `resultat.csv` vid träningen. Testerna jämför filerna med testfrågorna och kontrollerar antalet rätt.

## Bild, typsnitt och ikoner

[Illustrationen](media/student.webp) skapades med ImageGen. DM Sans distribueras under [SIL Open Font License 1.1](media/OFL.txt) och Lucides ikoner under [ISC-licensen](ikoner.json). Båda licenstexterna ingår i demon.
