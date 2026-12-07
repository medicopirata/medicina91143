#!/usr/bin/env python3
"""Histología: la piel, fuera de los repasos y en un bloque propio. Santi, 07-12-2026.

«En histo en los repasos me estoy encontrando muchas preguntas relacionadas con tegumentario,
piel; sácalas y haz un bloque solo con ellas.»

- Quita las preguntas del tema 26 (Bloque 10 · piel y anejos) de los tres bancos de la sala:
  programa-total (teórico), programa-practico (imágenes) y programa-imagenes3 (cuestionario de
  imágenes). Los exámenes conservan su número y su orden (los intentos se guardan por posición).
- Las guarda en «aparte_piel» de cada programa, para devolverlas cuando se dé la clase
  (python3 tools/histo21_piel_aparte_2026-12-07.py --devolver).
- Crea programa-piel.json: «Piel y sistema tegumentario · bloque aparte», tandas de 40,
  primero la teoría y después las imágenes (las preguntas de una misma foto, juntas).
- Actualiza indice.json (lista de programas de la sala).
"""
import json, os, re, sys

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
EST = os.path.join(RAIZ, "estudio", "histo21")
BANCOS = ["programa-total", "programa-practico", "programa-imagenes3"]
NUEVO = "programa-piel.json"
TAM = 40

html = open(os.path.join(RAIZ, "plataforma_histologia2.1.html"), encoding="utf8").read()
Q = {q["id"]: q for q in json.loads(re.search(r"const ALL_QUESTIONS = (\[.*?\]);\n", html, re.S).group(1))}

def leer(f):
    return json.load(open(os.path.join(EST, f), encoding="utf8"))

def escribir(f, d):
    with open(os.path.join(EST, f), "w", encoding="utf8") as fh:
        json.dump(d, fh, ensure_ascii=False, indent=1)

def cambiar_numero(txt, antes, ahora):
    return re.sub(r"\b%d\b" % antes, str(ahora), txt) if isinstance(txt, str) else txt

def contar(p):
    return sum(len(e) for e in p["examenes"])

def retocar_textos(p, antes, ahora):
    p["intro"] = cambiar_numero(p.get("intro"), antes, ahora)
    if p.get("plan"):
        for k in ("titulo", "intro"):
            p["plan"][k] = cambiar_numero(p["plan"].get(k), antes, ahora)

indice = leer("indice.json")
progs = indice["programas"]

if "--devolver" in sys.argv:
    for b in BANCOS:
        p = leer(b + ".json")
        ap = p.pop("aparte_piel", None)
        if not ap:
            continue
        antes = contar(p)
        for i, ids in ap["por_examen"].items():
            p["examenes"][int(i)].extend(ids)
            for x in ids:
                p["tema"][str(x)] = 26
        retocar_textos(p, antes, contar(p))
        escribir(b + ".json", p)
        for g in progs:
            if g["archivo"] == b + ".json":
                g["examenes"] = [len(e) for e in p["examenes"]]; g["preguntas"] = contar(p)
                if g.get("plan") and p.get("plan"):
                    g["plan"] = p["plan"]
    indice["programas"] = [g for g in progs if g["archivo"] != NUEVO]
    escribir("indice.json", indice)
    print("Piel devuelta a los bancos; programa-piel.json sigue en disco pero fuera del índice.")
    sys.exit(0)

teoria, imagenes = [], []
for b in BANCOS:
    p = leer(b + ".json")
    if p.get("aparte_piel"):
        sys.exit("%s ya tiene la piel aparte; nada que hacer" % b)
    antes = contar(p)
    por_examen = {}
    for i, ex in enumerate(p["examenes"]):
        piel = [x for x in ex if p["tema"].get(str(x)) == 26]
        if piel:
            por_examen[str(i)] = piel
            p["examenes"][i] = [x for x in ex if p["tema"].get(str(x)) != 26]
            for x in piel:
                p["tema"].pop(str(x), None)
                (imagenes if Q[x].get("img") else teoria).append(x)
    n = sum(len(v) for v in por_examen.values())
    p["aparte_piel"] = {"fecha": "2026-12-07", "motivo": "Piel en bloque aparte por orden de Santi (programa-piel.json)", "por_examen": por_examen}
    retocar_textos(p, antes, contar(p))
    escribir(b + ".json", p)
    for g in progs:
        if g["archivo"] == b + ".json":
            g["examenes"] = [len(e) for e in p["examenes"]]; g["preguntas"] = contar(p)
            if g.get("plan") and p.get("plan"):
                g["plan"] = p["plan"]
    print("%-20s %4d → %4d (fuera %d de piel)" % (b, antes, contar(p), n))

def sin_repes(l):
    vistos, out = set(), []
    for x in l:
        if x not in vistos:
            vistos.add(x); out.append(x)
    return out

teoria = sin_repes(teoria)
# imágenes: las de una misma foto, juntas, en el orden en que aparecen
por_foto = {}
for x in sin_repes(imagenes):
    por_foto.setdefault(Q[x]["img"], []).append(x)
imagenes = [x for l in por_foto.values() for x in l]

def tandas(l, tam, foto=False):
    out, cur = [], []
    if not foto:
        return [l[i:i + tam] for i in range(0, len(l), tam)]
    for l2 in por_foto.values():
        if cur and len(cur) + len(l2) > tam:
            out.append(cur); cur = []
        cur.extend(l2)
    if cur:
        out.append(cur)
    return out

ex_teo = tandas(teoria, TAM)
ex_img = tandas(imagenes, TAM, foto=True)
total = len(teoria) + len(imagenes)
base = leer("programa-total.json")
nuevo = {
    "titulo": "Piel y sistema tegumentario · bloque aparte",
    "todos": False,
    "tam": TAM,
    "intro": ("Las %d preguntas de piel que salían mezcladas en los repasos (banco teórico, banco práctico y cuestionario "
              "de imágenes), juntas en un solo bloque: primero %d de teoría en %d tandas y después %d de imagen en %d tandas, "
              "con las preguntas de una misma foto juntas. La clase teórica de piel aún no se ha dado (práctica de tegumentario "
              "el 16-12): cuando se dé, se pueden devolver a los bancos. Epidermis y sus estratos, piel fina y gruesa, "
              "melanocito y Langerhans, dermis papilar y reticular, folículo piloso, glándulas sebáceas, ecrinas y apocrinas."
              % (total, len(teoria), len(ex_teo), len(imagenes), len(ex_img))),
    "temas": base.get("temas"),
    "despues": 26,
    "examenes": ex_teo + ex_img,
    "tema": {str(x): 26 for x in teoria + imagenes},
}
escribir(NUEVO, nuevo)
g = {"archivo": NUEVO, "titulo": nuevo["titulo"], "despues": 26,
     "examenes": [len(e) for e in nuevo["examenes"]], "preguntas": total}
indice["programas"] = [x for x in progs if x["archivo"] != NUEVO] + [g]
escribir("indice.json", indice)
print("programa-piel.json: %d preguntas (%d teoría + %d imagen), %d tandas" % (total, len(teoria), len(imagenes), len(nuevo["examenes"])))
