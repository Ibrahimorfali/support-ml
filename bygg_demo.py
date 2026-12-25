"""Paketering för webbläsaren. Ingen träning sker i denna fil."""
import base64
import csv
import json
import re
from pathlib import Path

MAPP = Path(__file__).resolve().parent


def skapa_demo(vektor, modell, x_train, y_train, tester, vanligast, exempel):
    grupper = []
    with (MAPP / "resultat.csv").open("w", encoding="utf-8-sig", newline="") as fil:
        tabell = csv.writer(fil, delimiter=";", lineterminator="\n")
        tabell.writerow(["Test", "Fråga", "Facit", "Förslag", "Rätt"])
        for namn, (fragor, facit) in zip(["Grundtest", "Svårare frågor"], tester):
            poang = modell.predict_proba(vektor.transform(fragor))
            rader = []
            for fraga, kategori, rad in zip(fragor, facit, poang):
                svar = str(modell.classes_[rad.argmax()])
                tabell.writerow([namn, fraga, kategori, svar, "Ja" if svar == kategori else "Nej"])
                rader.append(dict(text=fraga, label=kategori, guess=svar, score=rad.tolist()))
            grupper.append(dict(name=namn, rows=rader))

    # Spara exakt de tal som behövs för att upprepa modellens beräkning lokalt.
    data = dict(
        labels=modell.classes_.tolist(), features=vektor.get_feature_names_out().tolist(),
        idf=vektor.idf_.tolist(), weights=modell.coef_.tolist(), bias=modell.intercept_.tolist(),
        tests=grupper, baseline=vanligast, examples=exempel,
        training=[dict(text=t, label=k) for t, k in zip(x_train, y_train)],
    )
    data["articles"] = json.loads((MAPP / "hjalp.json").read_text(encoding="utf-8"))
    if len({a["id"] for a in data["articles"]}) != len(data["articles"]):
        raise ValueError("Varje hjälpartikel behöver ett eget id.")
    if {a["cat"] for a in data["articles"]} != set(data["labels"]):
        raise ValueError("Kontrollera ämnena i hjälpcentret.")

    ikonfil = json.loads((MAPP / "ikoner.json").read_text(encoding="utf-8"))
    html = (MAPP / "mall.html").read_text(encoding="utf-8")
    html = html.replace("{{STIL}}", (MAPP / "hjalp.css").read_text(encoding="utf-8"))
    for kod, fil in [("BILD", "student.webp"), ("FONT", "dm-sans.woff2")]:
        innehall = base64.b64encode((MAPP / "media" / fil).read_bytes()).decode("ascii")
        html = html.replace("{{" + kod + "}}", innehall)
    html = html.replace("{{OFL}}", (MAPP / "media" / "OFL.txt").read_text(encoding="utf-8"))
    for namn, innehall in ikonfil["icons"].items():
        html = html.replace("{{" + namn + "}}", innehall)
    html = html.replace("{{LICENS}}", ikonfil["license"])
    html = html.replace("{{KOD}}", (MAPP / "demo.js").read_text(encoding="utf-8"))
    html = html.replace("{{HJALP}}", (MAPP / "hjalp.js").read_text(encoding="utf-8"))
    okanda = set(re.findall(r"\{\{([A-Za-z]+)\}\}", html)) - {"MODELL"}
    if okanda:
        raise ValueError("Saknade resurser " + str(okanda))
    paket = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("<", r"\u003c")
    html = html.replace("{{MODELL}}", paket)
    (MAPP / "Supportdemo.html").write_text(html, encoding="utf-8", newline="\n")
    print("Demo klar. Öppna Supportdemo.html i webbläsaren.")
