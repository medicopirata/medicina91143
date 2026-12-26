#!/usr/bin/env python3
"""Anatomía III: un cuestionario con TODAS las preguntas de exámenes de otros años del 2.º parcial, sin repetir
(Santi, 26-12-2026). Del 2.º parcial = las que la sala reparte a sus 14 temas (vías, pares craneales, ojo, oído,
masticadores y mímicos, neuroimagen) en programa-p2-completo, programa-p2-caen, programa-p2-recopilatorio y los
propios temas. De examen = lo que el entrenador da por examen o recopilación de años anteriores (bancos 📝 sin kahoots,
talleres ni seminarios, y las que llevan `caida`). Repetidas fuera: misma foto, enunciado ≥0,9, al menos la mitad de
las opciones iguales y la misma respuesta. Ids elegidos (id → tema) en tools/anat3_examenes_p2_2026-12-26.json.
Escribe estudio/anat3/tema-100.json: una sección por tema con su cuestionario y la batería con todas.
Uso: python3 tools/anat3_examenes_p2_2026-12-26.py && python3 tools/estudio_validar.py anat3"""
import json, os, re, collections
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
s = open(os.path.join(R, "plataforma_anatomia3.html"), encoding="utf-8").read()
qs = {q["id"]: q for q in json.loads(re.search(r"^const ALL_QUESTIONS = (\[.*?\]);$", s, re.M | re.S).group(1))}
sel = {int(k): v for k, v in json.load(open(os.path.join(R, "tools", "anat3_examenes_p2_2026-12-26.json"))).items() if int(k) in qs}
tit = {t["tema"]: t["titulo"] for t in json.load(open(os.path.join(R, "estudio", "anat3", "indice.json"), encoding="utf-8"))["temas"]}
por = collections.defaultdict(list)
for i, t in sel.items(): por[t].append(i)
secs, bat = [], []
for j, t in enumerate(sorted(por)):
    l = sorted(por[t], key=lambda i: (qs[i]["topic"], str(qs[i].get("n") or 0).zfill(5), i))
    bancos = collections.Counter(re.sub(r"^\S+\s+", "", qs[i]["topic"]) for i in l)
    foto = sum(1 for i in l if qs[i].get("img"))
    secs.append({"id": "s%d" % (j + 1), "titulo": "Tema %d · %s" % (t, tit.get(t, "")), "peso": 3,
                 "bloques": [{"tipo": "texto", "md": "%d preguntas sin repetir%s. De: %s." % (len(l), " (%d con foto)" % foto if foto else "", " · ".join("%s (%d)" % (b, c) for b, c in bancos.most_common()))}],
                 "cuestionario": l})
    bat += l
foto = sum(1 for i in bat if qs[i].get("img"))
t = {"tema": 100, "etiqueta": "Exámenes P2", "corta": "EX", "titulo": "Todas las preguntas de exámenes de otros años del 2.º parcial, sin repetir",
     "bloque": "📝 Exámenes de otros años", "minutos": len(bat), "peso": 3, "esquemas": True,
     "cuesTitulo": "Examen con todas las preguntas de otros años del 2.º parcial", "cuesTexto": "todas las de exámenes y recopilaciones de exámenes de otros años de la materia del 2.º parcial, cada una una sola vez",
     "intro": "Las **%d preguntas de exámenes de otros años** de la materia del 2.º parcial (29-01-2027), cada una una sola vez (%d con foto): exámenes de Anatomía II, de cabeza y de neuro, y las recopilaciones de exámenes (Rosety, «2.º parcial»). Sin kahoots, talleres ni pruebas de clase. Aquí arriba está el cuestionario de todas; abajo, uno por tema. Lo que falles entra en tus falladas como cualquier otra." % (len(bat), foto),
     "pesoPorQue": " · ".join("T%s: %d" % (re.search(r"\d+", x["titulo"]).group(0), len(x["cuestionario"])) for x in secs), "secciones": secs, "bateria": bat}
open(os.path.join(R, "estudio", "anat3", "tema-100.json"), "w", encoding="utf-8").write(json.dumps(t, ensure_ascii=False, indent=1))
print(len(bat), "preguntas ·", t["pesoPorQue"])
