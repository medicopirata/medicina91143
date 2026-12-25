#!/usr/bin/env python3
"""Esquemas maestros del 1.er cuatrimestre de IMI en la sala (encargo de Santi, 25-12-2026).

Fuente: IMI_Esquemas_maestros_1er_cuatrimestre_test.pdf (hecho por Claude el 25-12), pasado
a tools/imi_esquemas_2026-12-25/<bloque>.json: por cada tabla, sus filas literales y, por
cada fila (concepto), la mejor pregunta real de examen/Moodle (id) y una pregunta nueva de
aprendizaje.

1. Carga las nuevas en un banco por bloque («📋 Esquemas maestros · …») con
   tools/imi_cargar_nuevas.py (añade al final, idempotente).
2. Escribe estudio/medint/tema-200…206.json: un tema de la sala por bloque, una sección
   por tabla (el cuadro literal) y su «cuestionario» = [banco, nueva] de cada concepto, que
   se lanza con el motor normal (los fallos van a falladas como cualquier otra).
Uso: python3 tools/imi_esquemas_maestros_2026-12-25.py
"""
import json, os, re, subprocess, sys, unicodedata
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(R, "tools", "imi_esquemas_2026-12-25")
HTML = os.path.join(R, "plataforma_medint.html")
BLOQUES = [("0", 200, "Cómo usar los esquemas y casos de Bosco"), ("A", 201, None), ("B", 202, None),
           ("C", 203, None), ("D", 204, None), ("E", 205, None), ("F", 206, None)]
PESO = {"0": 2, "A": 2, "B": 3, "C": 3, "D": 3, "E": 2, "F": 3}

def norma(s):
    s = unicodedata.normalize("NFKD", (s or "").lower())
    return re.sub(r"\s+", " ", "".join(c for c in s if not unicodedata.combining(c))).strip()

def banco_de(X, d):
    return "📋 Esquemas maestros · %s · preguntas de aprendizaje" % ("0. Método y casos" if X == "0" else X + ". " + re.sub(r"^[A-F0]\. ", "", d["titulo"]).split(" (")[0])

datos = {X: json.load(open(os.path.join(D, X + ".json"), encoding="utf-8")) for X, _, _ in BLOQUES}

# 1. Cargar las nuevas
carga = {"bancos": []}
for X, _, _ in BLOQUES:
    d = datos[X]
    ps = []
    for s in d["secciones"]:
        for k in s["conceptos"]:
            n = k.get("nueva")
            if n: ps.append({"q": n["q"], "options": n["options"], "correct": n["correct"], "exp": n["exp"], "g": "C"})
    carga["bancos"].append({"banco": banco_de(X, d), "preguntas": ps})
tmp = os.path.join("/tmp", "imi_esquemas_carga.json")
json.dump(carga, open(tmp, "w", encoding="utf-8"), ensure_ascii=False)
subprocess.run([sys.executable, os.path.join(R, "tools", "imi_cargar_nuevas.py"), HTML, tmp], check=True)

s = open(HTML, encoding="utf-8").read()
qs = json.loads(re.search(r"^const ALL_QUESTIONS = (\[.*?\]);$", s, re.M | re.S).group(1))
por = {(q["topic"], norma(q["q"]), tuple(norma(o) for o in q["options"])): q["id"] for q in qs}
ids = {q["id"] for q in qs}

# 2. Temas de la sala
resumen = []
for X, num, tit0 in BLOQUES:
    d = datos[X]; b = banco_de(X, d)
    titulo = tit0 or re.sub(r"^[A-F0]\. ", "", d["titulo"])
    bateria, secs = [], []
    nc = nb = nn = sin = 0
    for i, sec in enumerate(d["secciones"]):
        bloques = []
        if sec.get("texto"): bloques.append({"tipo": "texto", "md": sec["texto"]})
        bloques.append({"tipo": "cuadro", "titulo": sec["titulo"], "cab": sec["cab"], "filas": sec["filas"]})
        if i == len(d["secciones"]) - 1 and d.get("notas_finales"):
            bloques.append({"tipo": "texto", "md": d["notas_finales"]})
        cues, sinq = [], []
        for k in sec["conceptos"]:
            n = k.get("nueva")
            if not n and not k.get("banco"): continue
            nc += 1
            if k.get("banco"):
                assert k["banco"] in ids, k["banco"]
                cues.append(k["banco"]); nb += 1
            else:
                sin += 1; sinq.append(sec["filas"][k["fila"]][0])
            if n:
                cues.append(por[(b, norma(n["q"]), tuple(norma(o) for o in n["options"]))]); nn += 1
        cues = list(dict.fromkeys(cues))
        if sinq:
            bloques.append({"tipo": "asi", "md": "**Sin pregunta de examen** (solo la nueva): " + " · ".join(sinq)})
        sd = {"id": "s%d" % (i + 1), "titulo": sec["titulo"], "peso": PESO[X], "bloques": bloques}
        if cues:
            sd["cuestionario"] = cues
            bateria += cues
        else:
            sd["sinPreguntas"] = True
        secs.append(sd)
    bateria = list(dict.fromkeys(bateria))
    intro = (d.get("idea") or "") + "\n\nCada tabla lleva al lado su **cuestionario**: por cada concepto (fila), la mejor pregunta real de exámenes anteriores o de Moodle y una pregunta nueva para aprender el concepto (🤖 propuesta por Claude). Lo que falles entra en tus falladas como cualquier otra. 🔁 = repetida en varios exámenes · 🔑 = clave oficial o confirmada en Moodle · ⚠️ = dudosa o con trampa."
    t = {"tema": num, "etiqueta": "Esquemas " + X, "corta": "E" + X, "titulo": titulo,
         "bloque": "📋 Esquemas maestros (1.er parcial)", "minutos": max(10, nc * 2), "intro": intro.strip(),
         "peso": PESO[X], "pesoPorQue": "%d conceptos · %d con pregunta de examen · %d sin ella · %d nuevas." % (nc, nb, sin, nn),
         "secciones": secs, "bateria": bateria, "esquemas": True}
    json.dump(t, open(os.path.join(R, "estudio", "medint", "tema-%d.json" % num), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    resumen.append((X, nc, nb, nn, sin, len(bateria)))
print("bloque conceptos banco nuevas sin_examen bateria")
for r in resumen: print(*r)
print("TOTAL", *[sum(r[i] for r in resumen) for i in range(1, 6)])
