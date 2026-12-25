"""Träna en liten modell för fiktiva KAMPUS-ärenden. Kör med python trana.py."""
from collections import Counter
import csv
from pathlib import Path
import re
import unicodedata

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, confusion_matrix

MAPP = Path(__file__).resolve().parent
KATEGORIER = ["Konto", "Ansökan", "Studentpass", "Rabatt"]
EXEMPEL = [
    "Jag ser rabatten men hittar inte koden.",
    "Jag har glömt mitt lösenord och kan inte logga in.",
    "Hur går det med min ansökan?",
    "Varför har ni spärrat mitt kort?",
    "Det funkar inte, kan ni hjälpa mig?",
]


def forbered(text):
    """Gör texten gemen och ta bort skiljetecken och mycket korta ord."""
    text = unicodedata.normalize("NFC", text).lower()
    return " ".join(re.findall(r"[a-zåäöéü]{3,}", text))


def las_csv(namn):
    with (MAPP / "data" / namn).open(encoding="utf-8-sig", newline="") as fil:
        rader = list(csv.DictReader(fil))
    if not rader or any(not forbered(r["text"]) or r["kategori"] not in KATEGORIER for r in rader):
        raise ValueError(f"Kontrollera text och kategorier i {namn}")
    return [r["text"] for r in rader], [r["kategori"] for r in rader]


def main():
    # 1. Håll isär träning och test. Stoppa om ett meddelande finns flera gånger.
    x_train, y_train = las_csv("traening.csv")
    x_test, y_test = las_csv("test.csv")
    x_svar, y_svar = las_csv("utmaning.csv")
    texter = [forbered(t) for t in x_train + x_test + x_svar]
    if len(set(texter)) != len(texter):
        raise ValueError("Dubblett bland tränings- eller testärendena.")

    # 2. Gör teckenföljder på 3 till 5 tecken till tal. Fit lär enbart från träningen.
    vektor = TfidfVectorizer(preprocessor=forbered, analyzer="char_wb", ngram_range=(3, 5))
    x = vektor.fit_transform(x_train)

    # 3. Modellen lär sig hur starkt olika teckenföljder hör ihop med varje kategori.
    modell = LogisticRegression(C=4, max_iter=500)
    modell.fit(x, y_train)

    # 4. Först nu testar vi på de separata frågorna, utan att träna mer.
    test = vektor.transform(x_test)
    forslag = modell.predict(test)
    ratt = sum(svar == facit for svar, facit in zip(forslag, y_test))
    vanligast = Counter(y_train).most_common(1)[0][0]
    bas = y_test.count(vanligast)
    print("Träningsärenden:", len(x_train), "Testärenden:", len(x_test))
    print(f"Modell: {ratt}/{len(y_test)} rätt ({accuracy_score(y_test, forslag):.1%})")
    print(f"Alltid {vanligast}: {bas}/{len(y_test)} rätt")
    print("Facit på raderna, förslag i kolumnerna:", KATEGORIER)
    print(confusion_matrix(y_test, forslag, labels=KATEGORIER))
    for meddelande, facit, svar in zip(x_test, y_test, forslag):
        if facit != svar:
            print(f"{facit} -> {svar} | {meddelande}")

    # 5. Samma färdiga modell får ett svårare extratest. Inga nya vikter lärs in.
    svara_forslag = modell.predict(vektor.transform(x_svar))
    print("Svårare frågor:", sum(svara_forslag == y_svar), "rätt av", len(y_svar))
    for meddelande, facit, svar in zip(x_svar, y_svar, svara_forslag):
        if facit != svar:
            print(f"{facit} -> {svar} | {meddelande}")

    # 6. Gör en lokal demonstration. Den kräver ingen server eller inloggning.
    from bygg_demo import skapa_demo
    tester = [(x_test, y_test), (x_svar, y_svar)]
    skapa_demo(vektor, modell, x_train, y_train, tester, vanligast, EXEMPEL)


if __name__ == "__main__":
    main()
