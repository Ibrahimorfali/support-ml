"""Kontrollera att HTML-demon och CSV-rapporten visar samma testresultat."""
import csv
import json
from pathlib import Path
import re
import unittest

MAPP = Path(__file__).resolve().parent


class TestDemo(unittest.TestCase):
    def test_resultat(self):
        html = (MAPP / "Supportdemo.html").read_text(encoding="utf-8")
        self.assertNotRegex(html, r"\{\{[A-Za-z]+\}\}")
        data = re.search(r'<script id="data" type="application/json">(.*?)</script>', html, re.S)
        self.assertIsNotNone(data)
        modell = json.loads(data.group(1))
        self.assertEqual(len(modell["training"]), 112)
        grupper = {"Grundtest": ("test.csv", 32, 32), "Svårare frågor": ("utmaning.csv", 16, 13)}
        self.assertEqual([g["name"] for g in modell["tests"]], list(grupper))

        rapport = []
        for grupp in modell["tests"]:
            namn = grupp["name"]
            filnamn, antal, antal_ratt = grupper[namn]
            with (MAPP / "data" / filnamn).open(encoding="utf-8-sig", newline="") as fil:
                facit = list(csv.DictReader(fil))
            self.assertEqual(len(facit), antal)
            ratt = 0
            for rad, fall in zip(grupp["rows"], facit, strict=True):
                self.assertEqual((rad["text"], rad["label"]), (fall["text"], fall["kategori"]))
                poang = rad["score"]
                self.assertAlmostEqual(sum(poang), 1.0)
                self.assertEqual(rad["guess"], modell["labels"][poang.index(max(poang))])
                korrekt = rad["guess"] == rad["label"]
                ratt += korrekt
                rapport.append([namn, rad["text"], rad["label"], rad["guess"], "Ja" if korrekt else "Nej"])
            self.assertEqual(ratt, antal_ratt)

        with (MAPP / "resultat.csv").open(encoding="utf-8-sig", newline="") as fil:
            self.assertEqual(list(csv.reader(fil, delimiter=";"))[1:], rapport)
