#!/usr/bin/env python3
"""Histología · 06-12-2026. Monta en la sala el programa «Cuestionario de imágenes · 3 preguntas por imagen»
(estudio/histo21/programa-imagenes3.json) con TODAS las preguntas de los bancos «📷 Cuestionario de imágenes · …
(3 por imagen)», en tandas de 30 (10 imágenes) que mezclan los aparatos y mantienen juntas las tres preguntas de cada
imagen. Va en la sala al lado del «Banco práctico» (después del último tema). Idempotente: el reparto se rehace entero.
Después: python3 tools/estudio_validar.py histo21"""
import glob, json, os, re
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
C = os.path.join(R, "estudio", "histo21")
s = open(os.path.join(R, "plataforma_histologia2.1.html"), encoding="utf-8").read()
i = s.index("const ALL_QUESTIONS = ") + len("const ALL_QUESTIONS = ")
qs = [q for q in json.JSONDecoder().raw_decode(s[i:])[0] if q["topicBase"].startswith("📷 Cuestionario de imágenes")]
temas = {}
for f in glob.glob(os.path.join(C, "tema-*.json")):
    t = json.load(open(f, encoding="utf-8")); temas[t["tema"]] = t["bloque"]
primer = {}
for n in sorted(temas): primer.setdefault(temas[n], n)
MAPA = {"Tejido sanguíneo": "Sangre y hemopoyesis", "Aparato circulatorio": "Aparato circulatorio", "Órganos linfoides": "Órganos linfoides",
        "Aparato respiratorio": "Aparato respiratorio", "Tubo digestivo": "Aparato digestivo", "Glándulas anejas del digestivo": "Hígado, vesícula y páncreas",
        "Aparato urinario": "Aparato urinario", "Reproductor masculino": "Aparato reproductor masculino", "Reproductor femenino": "Aparato reproductor femenino",
        "Sistema tegumentario": "Sistema tegumentario"}
grupos, tema = {}, {}
for q in sorted(qs, key=lambda q: q["id"]):
    bl = re.sub(r"^📷 Cuestionario de imágenes · | \(3 por imagen\)$", "", q["topicBase"])
    n = primer[MAPA[bl]]; tema[q["id"]] = n
    base = max(b for b in (99000, 99600, 100300, 101000) if b <= q["id"])   # inicio del rango de cada ayudante
    k = (bl, q.get("img") or (base, (q["id"] - base) // 3))   # misma foto, o tres ids seguidos sin foto = una imagen
    grupos.setdefault(bl, {}).setdefault(k, []).append(q["id"])
colas = {bl: list(g.values()) for bl, g in grupos.items()}
exs, cur = [], []
while any(colas.values()):
    for bl in list(colas):
        if colas[bl]:
            cur += colas[bl].pop(0)
            if len(cur) >= 30: exs.append(cur); cur = []
if cur: exs.append(cur)
p = {"titulo": "Cuestionario de imágenes · 3 preguntas por imagen", "todos": False, "tam": 30, "temas": sorted(temas), "despues": max(temas),
     "intro": "Un cuestionario único con %d preguntas: tres por cada imagen del atlas de prácticas que pasó Santi el 06-12-2026 (identificación y dos de lo rotulado). Cuando la plataforma tiene una foto equivalente del profesor va con ella; si no, la pregunta describe la preparación con palabras (las fotos del atlas son de Wuolah y no se suben). Tandas de 30 con los aparatos mezclados y las tres preguntas de cada imagen juntas." % len(qs),
     "examenes": exs, "tema": {str(x): tema[x] for e in exs for x in e}}
json.dump(p, open(os.path.join(C, "programa-imagenes3.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("programa-imagenes3.json: %d preguntas en %d tandas" % (len(qs), len(exs)))
