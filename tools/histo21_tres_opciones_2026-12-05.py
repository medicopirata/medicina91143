#!/usr/bin/env python3
"""Histología · 05-12-2026. Las 26 preguntas que quedaban con tres opciones (copias «desdobladas» de preguntas de examen
con varias respuestas válidas) recuperan las cuatro opciones, la clave y la explicación de su gemela de cuatro opciones
ya revisada; 61, 877 y 702 (gemelas de cuatro opciones con la clave contraria a la clase o al examen) se alinean también.
Santi (05-12-2026): «esta pregunta tiene una mala corrección, arréglalo poniendo una opción de todas son correctas».
Guarda optionsAntes/correctAntes/expAntes la primera vez. Idempotente."""
import json, re, sys
F = "plataforma_histologia2.1.html"
h = open(F, encoding="utf-8").read(); m = re.search(r"const ALL_QUESTIONS = (\[.*?\]);\n", h, re.S)
qs = json.loads(m.group(1)); by = {int(q["id"]): q for q in qs}
COPIA = {15: 1424, 441: 1424, 6336: 180, 477: 6335, 6337: 6335, 487: 148, 6338: 148, 1471: 148, 6354: 148, 541: 30, 598: 6356,
         1677: 6356, 701: 1556, 710: 1544, 6341: 1544, 6355: 1544, 61: 1544, 6342: 75, 6343: 762, 6344: 400, 970: 1733, 6345: 1733,
         1011: 1621, 6346: 1621, 6352: 1621, 702: 1621, 1066: 386, 877: 148}
MANUAL = {6351: {"options": ["Lobulillo renal", "Pirámide de Ferrein (rayo medular)", "Pirámide de Malpighi", "Columna de Bertin"], "correct": 1,
                 "exp": "🔬 Cuestionario de prácticas (práctica 7). La zona delimitada es una banda radial de túbulos rectos y conductos colectores que asciende desde la base de la pirámide medular por la corteza, sin corpúsculos: el rayo medular o pirámide de Ferrein, eje del lobulillo renal. La pirámide de Malpighi es toda la pirámide medular y la columna de Bertin es la corteza que se mete entre pirámides. ⚠️ Antes esta copia tenía solo tres opciones (revisión 05-12-2026)."}}
n = 0
for i, j in COPIA.items():
    q, t = by[i], by[j]
    if q["options"] == t["options"] and q["correct"] == t["correct"]: continue
    if "optionsAntes" not in q: q["optionsAntes"] = q["options"]; q["correctAntes"] = q["correct"]; q["expAntes"] = q["exp"]
    q["options"] = list(t["options"]); q["correct"] = t["correct"]
    q["exp"] = t["exp"].rstrip() + "\n\n⚠️ Esta copia tenía otras opciones o otra clave (ver gemela %d); unificada el 05-12-2026 con la versión revisada." % j
    q.pop("dudosa", None); n += 1
for i, c in MANUAL.items():
    q = by[i]
    if q["options"] == c["options"]: continue
    if "optionsAntes" not in q: q["optionsAntes"] = q["options"]; q["correctAntes"] = q["correct"]; q["expAntes"] = q["exp"]
    q.update(c); n += 1
print(n, "cambiadas")
if n and "--prueba" not in sys.argv:
    s = json.dumps(qs, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/").replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")
    open(F, "w", encoding="utf-8").write(h[:m.start(1)] + s + h[m.end(1):]); print("guardado")
