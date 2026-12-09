#!/usr/bin/env python3
"""Anatomía III: recopilatorio de los bancos marcados como EXAMEN + los dos repasos del 2.º parcial. Santi, 09-12-2026.

«Un recopilatorio con las preguntas de los exámenes que tenía marcados, además del repaso completo del
segundo parcial y el repaso de examen del 2.º parcial, sin repetir preguntas, mezcladas, con imágenes,
solucionando lo de la b.»

- Bancos marcados: estudio/anat3/marcas-examen-2026-12-09.json (leídos del navegador de Santi el 09-12-2026,
  casilla EXAMEN; 79 bancos).
- + programa-p2-completo.json y programa-p2-caen.json.
- Sin repetidas: misma firma que la plataforma (enunciado, opciones, correcta y foto) y además enunciado +
  correcta + foto iguales.
- Mezcla: cada banco se reparte por igual entre todos los exámenes (orden fijo, semilla 2026), así cada
  examen de ~100 lleva de todos los bancos y de todas las fotos en la misma proporción.
- «barajarOpciones»: estudio.js baraja las opciones al lanzar este programa (la correcta deja de estar en la b).
Escribe estudio/anat3/programa-p2-recopilatorio.json y lo registra en indice.json.
"""
import json, os, re, random, unicodedata, collections
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
E = os.path.join(R, "estudio", "anat3")
html = open(os.path.join(R, "plataforma_anatomia3.html"), encoding="utf8").read()
A = json.loads(re.search(r"const ALL_QUESTIONS = (\[.*?\]);\n", html, re.S).group(1))
BY = {q["id"]: q for q in A}
orden = {q["id"]: k for k, q in enumerate(A)}
marcas = set(json.load(open(os.path.join(E, "marcas-examen-2026-12-09.json"), encoding="utf8")))
P = [json.load(open(os.path.join(E, f), encoding="utf8")) for f in ("programa-p2-completo.json", "programa-p2-caen.json")]

def n(t):
    t = unicodedata.normalize("NFD", t or "")
    t = "".join(c for c in t if unicodedata.category(c) != "Mn").lower()
    return re.sub(r"[^a-z0-9]+", "", t)
def firma1(q): return (n(q["q"]), "|".join(sorted(n(o) for o in q["options"])), n(q["options"][q["correct"]]), q.get("img") or "")
def firma2(q): return (n(q["q"]), n(q["options"][q["correct"]]), q.get("img") or "")

# tema de cada pregunta: el de los programas; si no, el más frecuente de su banco
tema = {}
for p in P + [json.load(open(os.path.join(E, f), encoding="utf8")) for f in ("programa-p1-completo.json", "programa-t12.json")]:
    for k, v in p["tema"].items(): tema.setdefault(int(k), v)
ind = json.load(open(os.path.join(E, "indice.json"), encoding="utf8"))
for e in ind["temas"]:
    for i in json.load(open(os.path.join(E, e["archivo"]), encoding="utf8")).get("bateria", []): tema.setdefault(i, e["tema"])
por_banco = collections.defaultdict(collections.Counter)
for i, t in tema.items():
    if i in BY: por_banco[BY[i]["topic"]][t] += 1

cand = [q["id"] for q in A if q["topic"] in marcas] + [i for p in P for ex in p["examenes"] for i in ex]
vistos1, vistos2, ids, fuera = set(), set(), [], collections.Counter()
for i in sorted(dict.fromkeys(cand), key=lambda i: orden.get(i, 10**9)):
    q = BY.get(i)
    if not q or not isinstance(q.get("correct"), int) or not (0 <= q["correct"] < len(q["options"])):
        fuera["sin clave"] += 1; continue
    if re.match(r"🤖 Propuesta por Claude, no dicha en clase", q.get("exp") or ""):
        fuera["propuestas por Claude (la plataforma las retira, entrenador.js BLOQUEAR)"] += 1; continue
    f1, f2 = firma1(q), firma2(q)
    if f1 in vistos1 or f2 in vistos2:
        fuera["repetidas"] += 1; continue
    vistos1.add(f1); vistos2.add(f2); ids.append(i)
    if i not in tema:
        c = por_banco.get(q["topic"])
        if c: tema[i] = c.most_common(1)[0][0]
sin_tema = [i for i in ids if i not in tema]

# reparto: cada banco por igual entre los exámenes
rnd = random.Random(2026)
bancos = collections.OrderedDict()
for i in ids: bancos.setdefault(BY[i]["topic"], []).append(i)
nex = max(1, round(len(ids) / 200))
examenes = [[] for _ in range(nex)]
k = 0
for b, l in bancos.items():
    l = l[:]; rnd.shuffle(l)
    for i in l:
        examenes[k % nex].append(i); k += 1
for ex in examenes: rnd.shuffle(ex)

nimg = sum(1 for i in ids if BY[i].get("img"))
temas = sorted({tema[i] for i in ids if i in tema})
out = {
    "titulo": "Recopilatorio · exámenes marcados + repasos del 2.º parcial",
    "temas": temas, "despues": 40, "tam": 200, "barajarOpciones": True,
    "intro": ("Las preguntas de los %d bancos que tenías marcados como EXAMEN (09-12-2026), más el «Repaso completo del 2.º parcial» "
              "y el «Repaso de examen · 2.º parcial», sin repetidas: %d preguntas, %d con foto, en %d exámenes de unas %d. "
              "Cada banco está repartido por igual entre todos los exámenes, así que cada uno lleva de todos los temas y de todas las fotos. "
              "Las opciones se barajan cada vez: la correcta ya no está casi siempre en la b.")
             % (len(marcas), len(ids), nimg, nex, round(len(ids) / nex)),
    "examenes": examenes,
    "tema": {str(i): tema[i] for i in ids if i in tema},
}
json.dump(out, open(os.path.join(E, "programa-p2-recopilatorio.json"), "w", encoding="utf8"), ensure_ascii=False, indent=1)
g = {"archivo": "programa-p2-recopilatorio.json", "titulo": out["titulo"], "despues": 40,
     "examenes": [len(e) for e in examenes], "preguntas": len(ids)}
ind["programas"] = [x for x in ind["programas"] if x["archivo"] != g["archivo"]] + [g]
json.dump(ind, open(os.path.join(E, "indice.json"), "w", encoding="utf8"), ensure_ascii=False, indent=1)
print("preguntas %d (fotos %d) en %d exámenes %s; fuera %s; sin tema %d" % (len(ids), nimg, nex, [len(e) for e in examenes], dict(fuera), len(sin_tema)))
b = collections.Counter(BY[i]["correct"] for i in ids); print("posición de la correcta antes de barajar:", dict(sorted(b.items())))
print("ej. examen 1: bancos distintos", len({BY[i]['topic'] for i in examenes[0]}), "fotos", sum(1 for i in examenes[0] if BY[i].get('img')))
