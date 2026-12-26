#!/usr/bin/env python3
"""Histología Especial I: un cuestionario con TODAS las preguntas de exámenes de otros años, sin repetir (Santi, 26-12-2026).
Son las que tools/banco_histo_2026-12-04.py da por examen: exámenes reales (bancos 📝, «🖼️ Figuras de examen» y las que
llevan `caida`) y los bancos de Wuolah de exámenes anteriores (Banco General, Banco Parcial 2 y los de cada aparato).
No entran las que la revisión del 04-12 dejó fuera (lista «fuera» de estudio/histo21/programa-total.json).
Repetidas fuera: enunciado ≥0,9 de parecido, al menos la mitad de las opciones iguales y la misma respuesta (así caen
también las «desdobladas» de 3 opciones). Los ids elegidos están en tools/histo_examenes_otros_anos_2026-12-26.json.
Escribe estudio/histo21/tema-100.json: una sección por examen real y por aparato, cada una con su cuestionario, y la
batería con todas. Uso: python3 tools/histo_examenes_otros_anos_2026-12-26.py && python3 tools/estudio_validar.py histo21"""
import json, os, re, collections
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
s = open(os.path.join(R, "plataforma_histologia2.1.html"), encoding="utf-8").read()
qs = {q["id"]: q for q in json.loads(re.search(r"^const ALL_QUESTIONS = (\[.*?\]);$", s, re.M | re.S).group(1))}
ids = [i for i in json.load(open(os.path.join(R, "tools", "histo_examenes_otros_anos_2026-12-26.json"))) if i in qs]
def real(q): return bool(q.get("caida")) or q["topicBase"].startswith(("📝", "🖼️ Figuras de examen"))
def seccion(q):
    tb = q["topicBase"]
    if real(q):
        return "Examen real · " + re.sub(r"^\S+\s+", "", tb) if tb.startswith(("📝", "🖼️")) else "Examen real · otras que cayeron"
    return "Otros años (Wuolah) · " + ("Banco general y parcial 2" if tb.startswith("Banco") else tb)
por = collections.defaultdict(list)
for i in ids: por[seccion(qs[i])].append(i)
def orden(k):
    y = re.findall(r"(20\d\d)", k)
    return (0 if k.startswith("Examen real") else 1, "otras" in k, -int(y[0]) if y else 0, k)
secs, bat = [], []
for j, k in enumerate(sorted(por, key=orden)):
    l = sorted(por[k], key=lambda i: (qs[i]["topic"], str(qs[i].get("n") or 0).zfill(5), i))
    secs.append({"id": "s%d" % (j + 1), "titulo": k, "peso": 3,
                 "bloques": [{"tipo": "texto", "md": "%d preguntas sin repetir." % len(l)}], "cuestionario": l})
    bat += l
nr = sum(1 for i in bat if real(qs[i]))
t = {"tema": 100, "etiqueta": "Exámenes", "corta": "EX", "titulo": "Todas las preguntas de exámenes de otros años, sin repetir",
     "bloque": "📝 Exámenes de otros años", "minutos": len(bat), "peso": 3, "esquemas": True,
     "cuesTitulo": "Examen con todas las preguntas de otros años", "cuesTexto": "todas las de exámenes de otros años, cada una una sola vez",
     "intro": "Las **%d preguntas de exámenes de otros años** de Histología Especial I, cada una una sola vez: %d de exámenes reales (2011, 2018, 2019, 2020 y los «Examen Histología») y %d de los bancos de exámenes anteriores de Wuolah, por aparatos. Son de teoría (sin foto). Aquí arriba está el cuestionario de todas; abajo, uno por examen y por aparato. Lo que falles entra en tus falladas como cualquier otra." % (len(bat), nr, len(bat) - nr),
     "pesoPorQue": " · ".join("%s: %d" % (x["titulo"], len(x["cuestionario"])) for x in secs), "secciones": secs, "bateria": bat}
open(os.path.join(R, "estudio", "histo21", "tema-100.json"), "w", encoding="utf-8").write(json.dumps(t, ensure_ascii=False, indent=1))
print(len(bat), "preguntas ·", t["pesoPorQue"])
