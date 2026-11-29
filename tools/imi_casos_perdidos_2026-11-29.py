#!/usr/bin/env python3
"""Aplica apuntes_extra/imi-casos-perdidos-2026-11-29.json a plataforma_medint.html: cambia el enunciado (q) de las
preguntas que remiten a un caso perdido para que el aviso se vea antes de contestar, guarda qAntes la primera vez,
antepone exp_ini a la explicación si se da y marca dudosa. Idempotente. Uso: python3 tools/imi_casos_perdidos_2026-11-29.py [--prueba]"""
import json, os, re, sys
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
H = os.path.join(R, "plataforma_medint.html")
X = json.load(open(os.path.join(R, "apuntes_extra", "imi-casos-perdidos-2026-11-29.json"), encoding="utf-8"))
s = open(H, encoding="utf-8").read()
m = re.search(r"const ALL_QUESTIONS = (\[.*?\]);\n", s, re.S)
qs = json.loads(m.group(1)); por_id = {q["id"]: q for q in qs}
cambios = 0
for c in X["cambios"]:
    q = por_id.get(c["id"])
    if not q: sys.exit("no existe %s" % c["id"])
    if q["q"] != c["q"]:
        q.setdefault("qAntes", q["q"]); q["q"] = c["q"]; cambios += 1
    if c.get("exp_ini") and not q.get("exp", "").startswith(c["exp_ini"]):
        q["exp"] = c["exp_ini"] + "\n\n" + q.get("exp", ""); cambios += 1
    if c.get("dudosa") and not q.get("dudosa"):
        q["dudosa"] = 1; cambios += 1
print("cambios:", cambios)
if "--prueba" in sys.argv or not cambios: sys.exit(0)
nuevo = json.dumps(qs, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/").replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")
s = s[:m.start(1)] + nuevo + s[m.end(1):]
open(H, "w", encoding="utf-8").write(s); print("escrito", H)
