#!/usr/bin/env python3
"""IMI, 10-12-2026 (Santi: «mete las 370 que faltan»): las preguntas de la MEGA-BATERÍA de Wuolah que son de temas del
1.er parcial y no estaban en el «Repaso de examen · 1.er parcial» entran como huérfanas {id: tema} de
estudio/medint/programa-p1.json. El cotejo PDF → plataforma está en apuntes_extra/medint-megabateria-2026-12-10/cotejo.json
({n, s, ids, enprog}). De cada pregunta del PDF se toma la primera copia de la plataforma que está en la batería de un tema
del parcial. Idempotente. Uso: python3 tools/medint_megabateria_repaso_2026-12-10.py [--prueba]
"""
import glob, json, os, subprocess, sys
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SALA = os.path.join(R, "estudio", "medint")
RUTA = os.path.join(SALA, "programa-p1.json")
p = json.load(open(RUTA, encoding="utf-8"))
P1 = set(p["temas"])
id2t = {}
for f in sorted(glob.glob(os.path.join(SALA, "tema-*.json"))):
    t = json.load(open(f, encoding="utf-8"))
    if t["tema"] in P1:
        for i in t.get("bateria", []):
            if isinstance(i, int): id2t.setdefault(i, t["tema"])
cot = json.load(open(os.path.join(R, "apuntes_extra", "medint-megabateria-2026-12-10", "cotejo.json"), encoding="utf-8"))
dentro = {int(k) for k in p["tema"]}
nuevas = {}
for o in cot:
    if o["s"] < 0.45 or o["enprog"]: continue
    ids = [i for i in o["ids"] if i in id2t]
    if not ids or any(i in dentro for i in o["ids"]): continue
    nuevas.setdefault(str(ids[0]), id2t[ids[0]])
antes = len(p["huerfanas"])
for k, v in nuevas.items(): p["huerfanas"].setdefault(k, v)
print("preguntas del PDF que entran: %d · huérfanas %d → %d" % (len(nuevas), antes, len(p["huerfanas"])))
if "--prueba" in sys.argv: sys.exit()
json.dump(p, open(RUTA, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
subprocess.run([sys.executable, os.path.join(R, "tools", "programa_repaso.py"), "medint", "programa-p1.json"], check=True)
