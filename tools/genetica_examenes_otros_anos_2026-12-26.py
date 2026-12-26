#!/usr/bin/env python3
"""Genética: un cuestionario con TODAS las preguntas de exámenes de otros años, sin repetir (Santi, 26-12-2026).
Las preguntas de examen son:
  · los bancos 📝 de la plataforma (recopilaciones de exámenes de Wuolah) y los «💻 Daypo · Genética examen …» (2026);
  · las preguntas de la plataforma emparejadas (enunciado ≥0,75 y respuesta correcta ≥0,7 de parecido) con los Daypo
    de exámenes reales de la UCA: «Genética - SharkCrew» (359, exámenes hasta 2022) y «Genética repaso» de Kakiwilly
    (febrero 2022 y 2023, 97). El emparejamiento se hizo fuera del repo; aquí solo quedan los ids
    (tools/genetica_examenes_otros_anos_2026-12-26.json).
Se quitan las repetidas (enunciado ≥0,92 y misma respuesta). Escribe estudio/genetica/tema-100.json: una sección por
origen, cada una con su cuestionario, y la batería con todas. Lo fallado entra en las falladas normales.
Uso: python3 tools/genetica_examenes_otros_anos_2026-12-26.py && python3 tools/estudio_validar.py genetica"""
import json, os, re, collections
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
s = open(os.path.join(R, "plataforma_genetica.html"), encoding="utf-8").read()
qs = {q["id"]: q for q in json.loads(re.search(r"^const ALL_QUESTIONS = (\[.*?\]);$", s, re.M | re.S).group(1))}
lista = json.load(open(os.path.join(R, "tools", "genetica_examenes_otros_anos_2026-12-26.json"), encoding="utf-8"))
GRUPOS = [  # (título, cómo se reconoce el origen); cada pregunta va al primero que encaje
    ("Exámenes de 2026", lambda o: "Daypo · Genética examen" in o),
    ("Febrero de 2022 y 2023", lambda o: o.startswith("Kakiwilly")),
    ("Exámenes hasta 2022 (recopilación SharkCrew)", lambda o: o.startswith("SharkCrew")),
    ("Recopilaciones de exámenes de Wuolah", lambda o: True),
]
por = collections.OrderedDict((g[0], []) for g in GRUPOS)
for x in lista:
    q = qs.get(x["id"])
    if not q or not isinstance(q.get("correct"), int): continue
    for tit, f in GRUPOS:
        if any(f(o) for o in x["o"]): por[tit].append(q["id"]); break
secs, bat = [], []
for j, (tit, ids) in enumerate((k, v) for k, v in por.items() if v):
    ids.sort(key=lambda i: (qs[i]["topic"], str(qs[i].get("n") or 0).zfill(5), i))
    bancos = collections.Counter(re.sub(r"^\S+\s+", "", qs[i]["topic"]) if qs[i]["topic"][0] in "📝💻" else "bancos por temas" for i in ids)
    secs.append({"id": "s%d" % (j + 1), "titulo": tit, "peso": 3,
                 "bloques": [{"tipo": "texto", "md": "%d preguntas sin repetir. Están en la plataforma en: %s." % (len(ids), " · ".join("%s (%d)" % (b, c) for b, c in bancos.most_common()))}],
                 "cuestionario": ids})
    bat += ids
cuenta = " · ".join("%s: %d" % (s_["titulo"], len(s_["cuestionario"])) for s_ in secs)
t = {"tema": 100, "etiqueta": "Exámenes", "corta": "EX", "titulo": "Todas las preguntas de exámenes de otros años, sin repetir",
     "bloque": "📝 Exámenes de otros años", "minutos": len(bat), "peso": 3, "esquemas": True,
     "cuesTitulo": "Examen con todas las preguntas de otros años", "cuesTexto": "todas las de exámenes de otros años, cada una una sola vez",
     "intro": "Las **%d preguntas de exámenes de otros años** de Genética, cada una una sola vez: los exámenes de 2026 (Daypo), febrero de 2022 y 2023, la recopilación de exámenes hasta 2022 (SharkCrew) y las recopilaciones de Wuolah. Aquí arriba está el cuestionario de todas; abajo, uno por origen. Lo que falles entra en tus falladas como cualquier otra." % len(bat),
     "pesoPorQue": cuenta, "secciones": secs, "bateria": bat}
open(os.path.join(R, "estudio", "genetica", "tema-100.json"), "w", encoding="utf-8").write(json.dumps(t, ensure_ascii=False, indent=1))
print(len(bat), "preguntas ·", cuenta)
