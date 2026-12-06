#!/usr/bin/env python3
"""Uso: python3 tools/unir_cargas_2026-12-06.py <histo21|medint>. Une las cargas parciales de los ayudantes (apuntes_extra/histo21-carga-2026-12-04-<nombre>.json) en
apuntes_extra/histo21-carga-2026-12-04.json para tools/carga_apuntes_2026-12-04.py. Quita las preguntas
repetidas entre archivos (mismo enunciado normalizado, o mismo enunciado que ya está en la plataforma) y
avisa de ids repetidos. Idempotente."""
import glob, json, os, re, sys, unicodedata
CL = sys.argv[1]
PLAT = {"histo21": "plataforma_histologia2.1.html", "medint": "plataforma_medint.html"}[CL]
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def norma(s):
    s = unicodedata.normalize("NFKD", (s or "").lower()); s = "".join(c for c in s if not unicodedata.combining(c))
    return re.sub(r"\W+", " ", s).strip()

h = open(os.path.join(R, PLAT), encoding="utf-8").read()
i = h.index("const ALL_QUESTIONS = ") + len("const ALL_QUESTIONS = ")
plat = json.JSONDecoder().raw_decode(h[i:])[0]
ya = {norma(q["q"]) + "|" + (q.get("img") or "") for q in plat}; ids_plat = {int(q["id"]) for q in plat}
out = {"nota": "Carga del 06-12-2026: unión de las cargas de los ayudantes (recursos que pasó Santi el 06-12). Notas de cada parte:\n", "bancos": [], "correcciones": [], "siglas": {}}
bancos, vistos, ids, fuera = {}, set(), set(), []
for f in sorted(glob.glob(os.path.join(R, "apuntes_extra", CL + "-carga-2026-12-06-*.json"))):
    nom = os.path.basename(f)[len(CL + "-carga-2026-12-06-"):-5]
    d = json.load(open(f, encoding="utf-8"))
    out["nota"] += "· %s: %s\n" % (nom, (d.get("nota") or "").strip())
    n_ok = 0
    for b in d.get("bancos", []):
        for p in b.get("preguntas", []):
            k = norma(p.get("q")) + "|" + (p.get("img") or "")
            if k in ya or k in vistos: fuera.append((nom, p.get("id"), p.get("q", "")[:70])); continue
            if p.get("id") in ids or p.get("id") in ids_plat: print("✗ id repetido", nom, p.get("id")); continue
            vistos.add(k); ids.add(p["id"]); bancos.setdefault(b["banco"], []).append(p); n_ok += 1
    out["correcciones"] += d.get("correcciones", [])
    out["siglas"].update(d.get("siglas", {}))
    print("%-14s %4d preguntas, %d correcciones" % (nom, n_ok, len(d.get("correcciones", []))))
out["bancos"] = [{"banco": b, "preguntas": ps} for b, ps in bancos.items()]
json.dump(out, open(os.path.join(R, "apuntes_extra", CL + "-carga-2026-12-06.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("total %d preguntas en %d bancos; %d repetidas fuera" % (sum(len(b["preguntas"]) for b in out["bancos"]), len(out["bancos"]), len(fuera)))
for x in fuera[:40]: print("   repetida:", *x)
