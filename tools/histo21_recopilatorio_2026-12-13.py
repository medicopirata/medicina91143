#!/usr/bin/env python3
"""Histología Especial I: recopilatorio de exámenes. Santi, 13-12-2026.

«Con las preguntas de esos cuestionarios y "las que más caen" de todos los temas, un recopilatorio de exámenes;
intenta no repetir preguntas; en bloques de 250 como siempre, con la opción después de hacer las falladas o las
falladas y las marcadas. El avance de histo ponlo en tanto voy de avanzado en la realización de estos test.»

- Cuestionarios: los cinco programas de la sala (Moodle de prácticas, imágenes 3 por imagen, piel, banco práctico
  y banco teórico).
- «Las que más caen» de los 26 temas: las de la batería de cada tema que son de examen o que el profesor dijo que
  caen (mismo criterio que estudio.js examenes() y tools/estudio_validar.py).
- Sin repetidas: misma firma que el recopilatorio de Anatomía III (enunciado, opciones, correcta y foto; y además
  enunciado + correcta + foto).
- Bloques de 250 como mucho, todos del mismo tamaño; cada banco repartido por igual entre todos (semilla 2026).
- «avance»: en indice.json; la sala de Histología mide su % con este recopilatorio (estudio.js).
Escribe estudio/histo21/programa-recopilatorio.json y lo registra el primero en indice.json.
"""
import json, os, re, sys, math, random, unicodedata, collections
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(R, "tools"))
from estudio_validar import de_examen, de_cae
E = os.path.join(R, "estudio", "histo21")
ARCH = "programa-recopilatorio.json"
html = open(os.path.join(R, "plataforma_histologia2.1.html"), encoding="utf8").read()
A = json.loads(re.search(r"const ALL_QUESTIONS = (\[.*?\]);\n", html, re.S).group(1))
BY = {q["id"]: q for q in A}
ind = json.load(open(os.path.join(E, "indice.json"), encoding="utf8"))
FUENTES = [g["archivo"] for g in ind["programas"] if g["archivo"] != ARCH]
P = {f: json.load(open(os.path.join(E, f), encoding="utf8")) for f in FUENTES}
caen = de_examen("histo21") | de_cae("histo21")

def n(t):
    t = unicodedata.normalize("NFD", t or "")
    t = "".join(c for c in t if unicodedata.category(c) != "Mn").lower()
    return re.sub(r"[^a-z0-9]+", "", t)
def firma1(q): return (n(q["q"]), "|".join(sorted(n(o) for o in q["options"])), n(q["options"][q["correct"]]), q.get("img") or "")
def firma2(q): return (n(q["q"]), n(q["options"][q["correct"]]), q.get("img") or "")

tema, cand, origen = {}, [], {}
for f, p in P.items():
    for k, v in p["tema"].items(): tema.setdefault(int(k), v)
    for ex in p["examenes"]:
        for i in ex: cand.append(i); origen.setdefault(i, f)
n_caen = 0
for e in ind["temas"]:
    for i in json.load(open(os.path.join(E, e["archivo"]), encoding="utf8")).get("bateria", []):
        tema.setdefault(i, e["tema"])
        if i in caen: cand.append(i); origen.setdefault(i, "caen"); n_caen += 1

vistos1, vistos2, ids, fuera = set(), set(), [], collections.Counter()
for i in dict.fromkeys(cand):
    q = BY.get(i)
    if not q or not isinstance(q.get("correct"), int) or not (0 <= q["correct"] < len(q["options"])):
        fuera["no está o sin clave"] += 1; continue
    if re.match(r"🤖 Propuesta por Claude, no dicha en clase", q.get("exp") or ""):
        fuera["propuestas por Claude"] += 1; continue
    f1, f2 = firma1(q), firma2(q)
    if f1 in vistos1 or f2 in vistos2:
        fuera["repetidas"] += 1; continue
    vistos1.add(f1); vistos2.add(f2); ids.append(i)

rnd = random.Random(2026)
bancos = collections.OrderedDict()
for i in ids: bancos.setdefault(BY[i]["topic"], []).append(i)
nex = math.ceil(len(ids) / 250)
examenes = [[] for _ in range(nex)]
k = 0
for b, l in bancos.items():
    l = l[:]; rnd.shuffle(l)
    for i in l: examenes[k % nex].append(i); k += 1
for ex in examenes: rnd.shuffle(ex)

por_origen = collections.Counter(origen[i] for i in ids)
nimg = sum(1 for i in ids if BY[i].get("img"))
nom = {g["archivo"]: g["titulo"] for g in ind["programas"]}
out = {
    "titulo": "Recopilatorio de exámenes · cuestionarios + las que más caen",
    "temas": sorted({tema[i] for i in ids if i in tema}), "despues": 26, "tam": 250, "barajarOpciones": True, "avance": True, "desde": "2026-12-13T10:45:56+01:00",
    "intro": ("Todas las preguntas de los cinco cuestionarios de la sala (%s) y las que más caen de los 26 temas "
              "(exámenes de otros años, cuestionarios de Moodle y lo que la profesora dijo que cae), sin repetidas: "
              "%d preguntas, %d con foto, en %d exámenes de unas %d. Cada banco está repartido por igual entre todos los "
              "exámenes, así que cada uno lleva de todos los aparatos, de teoría y de imágenes. Las opciones se barajan cada vez. "
              "Al terminar, «❌ Solo las falladas» o «❌🤔 Falladas y marcadas». El %% de avance de Histología en la sala es "
              "lo que llevas respondido de este recopilatorio.")
             % ("; ".join("%s: %d" % (nom[f], por_origen[f]) for f in FUENTES) + "; solo de «las que más caen»: %d" % por_origen["caen"],
                len(ids), nimg, nex, round(len(ids) / nex)),
    "examenes": examenes,
    "tema": {str(i): tema[i] for i in ids if i in tema},
}
json.dump(out, open(os.path.join(E, ARCH), "w", encoding="utf8"), ensure_ascii=False, indent=1)
g = {"archivo": ARCH, "titulo": out["titulo"], "despues": 26, "examenes": [len(e) for e in examenes], "preguntas": len(ids)}
ind["programas"] = [g] + [x for x in ind["programas"] if x["archivo"] != ARCH]
ind["avance"] = ARCH
json.dump(ind, open(os.path.join(E, "indice.json"), "w", encoding="utf8"), ensure_ascii=False, indent=1)
print("candidatas %d (caen en temas %d) → %d (fotos %d) en %d exámenes %s; fuera %s; por origen %s; sin tema %d"
      % (len(cand), n_caen, len(ids), nimg, nex, [len(e) for e in examenes], dict(fuera), dict(por_origen), sum(1 for i in ids if i not in tema)))
