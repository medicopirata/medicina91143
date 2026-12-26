#!/usr/bin/env python3
"""Cuestionario con todas las preguntas de EXAMEN (bancos 📝) del 1.er parcial de IMI, sin repetir
(Santi, 26-12-2026). Las del 1.er parcial = las que están en estudio/medint/programa-p1.json.
Escribe estudio/medint/tema-207.json en el bloque de los Esquemas maestros: una sección por año
(de la más reciente a la más antigua) con su cuestionario, y la batería con las 729.
Uso: python3 tools/imi_examenes_p1_2026-12-26.py"""
import json, os, re, unicodedata, collections
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
s = open(os.path.join(R, "plataforma_medint.html"), encoding="utf-8").read()
qs = {q["id"]: q for q in json.loads(re.search(r"^const ALL_QUESTIONS = (\[.*?\]);$", s, re.M | re.S).group(1))}
ids = []
def walk(x):
    if isinstance(x, int): ids.append(x)
    elif isinstance(x, list): [walk(y) for y in x]
    elif isinstance(x, dict): [walk(v) for v in x.values()]
p = json.load(open(os.path.join(R, "estudio", "medint", "programa-p1.json"), encoding="utf-8"))
walk(p.get("examenes", p))
def n(x):
    x = unicodedata.normalize("NFKD", (x or "").lower()); x = "".join(c for c in x if not unicodedata.combining(c))
    return re.sub(r"[^a-z0-9]+", " ", x).strip()
visto, unicas = set(), []
for i in sorted(set(ids)):
    q = qs.get(i)
    if not q or not q["topic"].startswith("📝"): continue
    k = n(q["q"]) + "|" + "|".join(sorted(n(o) for o in q["options"]))
    if k in visto: continue
    visto.add(k); unicas.append(q)
por = collections.defaultdict(list)
for q in unicas:
    ys = re.findall(r"(20\d\d)", q["topic"])
    por[min(ys) if ys else "Sin fecha"].append(q)
orden = sorted([y for y in por if y != "Sin fecha"], reverse=True) + (["Sin fecha"] if "Sin fecha" in por else [])
secs, bat = [], []
for j, y in enumerate(orden):
    l = sorted(por[y], key=lambda q: (q["topic"], str(q.get("n") or 0).zfill(5), q["id"]))
    bancos = collections.Counter(q["topic"] for q in l)
    secs.append({"id": "s%d" % (j + 1), "titulo": "Exámenes de " + y if y != "Sin fecha" else "Exámenes sin fecha", "peso": 3,
                 "bloques": [{"tipo": "texto", "md": "%d preguntas sin repetir, de: %s." % (len(l), " · ".join("%s (%d)" % (b.replace("📝 ", ""), c) for b, c in bancos.most_common()))}],
                 "cuestionario": [q["id"] for q in l]})
    bat += [q["id"] for q in l]
t = {"tema": 207, "etiqueta": "Exámenes P1", "corta": "EX", "titulo": "Todas las preguntas de examen del 1.er parcial, sin repetir",
     "bloque": "📋 Esquemas maestros (1.er parcial)", "minutos": len(bat), "peso": 3, "examenesP1": True,
     "intro": "Las **%d preguntas de examen** (exámenes y recuerdos de exámenes; sin los cuestionarios de Moodle) que tratan el temario del 1.er parcial, cada una una sola vez. Van por año, de la más reciente a la más antigua; cada año tiene su cuestionario y aquí arriba está el de todas. Lo que falles entra en tus falladas como cualquier otra." % len(bat),
     "pesoPorQue": " · ".join("%s: %d" % (y, len(por[y])) for y in orden),
     "secciones": secs, "bateria": bat, "esquemas": True}
json.dump(t, open(os.path.join(R, "estudio", "medint", "tema-207.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(len(bat), t["pesoPorQue"])
