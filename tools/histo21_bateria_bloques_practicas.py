#!/usr/bin/env python3
"""Batería de Histología por bloques (teoría) y por prácticas (imágenes). Santi, 07-12-2026.

«Prepárame una batería que incluya todas esas preguntas y déjala a mano y a la vista cerca de
repasos»: al estudiar Histología, PREGUNTAS POR BLOQUES e IMÁGENES POR PRÁCTICAS.

Escribe estudio/histo21/bateria.json, que estudio.js enseña en la sala y en la portada:
  {titulo, intro, tam, partes: [{t, grupos: [{n, ids, alias?}]}]}
- Teoría: todas las preguntas SIN foto, por los 10 bloques del temario.
- Imágenes: todas las preguntas CON foto, por las 12 prácticas.
- Sin repetidas: misma pregunta y misma respuesta (y misma foto) = una sola; las copias quitadas
  quedan en «alias» para que cuente como hecha si se respondió en otro banco.
- Fuera: las que los bancos del examen ya sacaron (lista «fuera» de programa-total/practico),
  las que no tienen clave, y diente y placenta (no entran en el examen; registro 04/05-12-2026),
  salvo que estén en los bancos de la sala (teórico, práctico o cuestionario de imágenes): esas entran todas.
- Orden dentro de cada grupo: exámenes y cuestionarios → clase y apuntes → prácticas, libro y
  cuestionario de imágenes → atlas; las preguntas de una misma foto, juntas.
Uso: python3 tools/histo21_bateria_bloques_practicas.py
"""
import json, re, unicodedata, collections, os
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
EST = os.path.join(RAIZ, "estudio", "histo21")
html = open(os.path.join(RAIZ, "plataforma_histologia2.1.html"), encoding="utf8").read()
Q = json.loads(re.search(r"const ALL_QUESTIONS = (\[.*?\]);\n", html, re.S).group(1))
indice = json.load(open(os.path.join(EST, "indice.json"), encoding="utf8"))

# ---- tema de cada pregunta (baterías de la sala y programas)
tema = {}
for e in indice["temas"]:
    for i in json.load(open(os.path.join(EST, e["archivo"]), encoding="utf8")).get("bateria", []):
        tema.setdefault(i, e["tema"])
fuera, en_bancos = set(), set()
for f in ("programa-imagenes3", "programa-practico", "programa-total"):
    p = json.load(open(os.path.join(EST, f + ".json"), encoding="utf8"))
    for k, v in p["tema"].items():
        tema.setdefault(int(k), v)
    for k, v in (p.get("huerfanas") or {}).items():
        tema.setdefault(int(k), v)
    fuera |= set(p.get("fuera") or [])
    en_bancos |= {i for ex in p["examenes"] for i in ex}

def norm(t):
    t = unicodedata.normalize("NFD", t or "")
    t = "".join(c for c in t if unicodedata.category(c) != "Mn").lower()
    return re.sub(r"[^a-z0-9]+", " ", t).strip()

# ---- bloques (teoría) y prácticas (imágenes)
BLOQUE_TEMA = {}
for e in indice["temas"]:
    BLOQUE_TEMA[e["tema"]] = int(re.match(r"Bloque (\d+)", e["etiqueta"]).group(1))
BLOQUES = {}
for e in indice["temas"]:
    BLOQUES.setdefault(BLOQUE_TEMA[e["tema"]], e["bloque"])
PRACTICAS = {1: "Tejido sanguíneo", 2: "Aparato circulatorio", 3: "Órganos linfoides", 4: "Aparato respiratorio",
             5: "Aparato digestivo (tubo)", 6: "Glándulas anejas (salivares, hígado y páncreas)", 7: "Aparato urinario",
             8: "Reproductor masculino I (testículo)", 9: "Reproductor masculino II (vías, glándulas anejas y pene)",
             10: "Reproductor femenino I (ovario y trompa)", 11: "Reproductor femenino II (útero, vagina, vulva y mama)",
             12: "Sistema tegumentario (piel)"}
PRAC_BLOQUE = {1: 1, 2: 2, 3: 3, 4: 4, 5: 5, 6: 6, 7: 9, 8: 7, 9: 7, 10: 8, 11: 8, 12: 10}
TEMA_PRAC = {1: 1, 2: 1, 3: 2, 4: 2, 5: 3, 6: 3, 7: 3, 8: 4, 9: 4, 10: 5, 11: 5, 12: 5, 13: 6, 14: 6,
             15: 8, 16: 8, 17: 9, 18: 9, 19: 9, 20: 9, 21: 10, 22: 10, 23: 11, 24: 11, 25: 7, 26: 12}
SALIVAR = re.compile(r"saliv|parotid|submandibular|sublingual|semiluna|estriad|intercalar|acino (seroso|mucoso|mixto)|mioepitel")
APARATO = [  # nombre de aparato en el banco → bloque
    (r"sangu|hematop|sangre", 1), (r"circulatori", 2), (r"linf", 3), (r"respirator", 4),
    (r"glandulas anejas del digestivo|higado|pancrea", 6), (r"digestiv", 5), (r"masculin", 7),
    (r"femenin", 8), (r"urinari|rinon", 9), (r"tegument|piel", 10)]
FUERA_TXT = re.compile(r"\bdiente|dentina|esmalte dental|odontoblast|ameloblast|cemento dental|pulpa dental|placenta|sincitiotrofoblast|citotrofoblast|decidua|vellosidades coriales")

def bloque_de(q):
    t = tema.get(q["id"])
    if t:
        return BLOQUE_TEMA[t]
    top = norm(q["topic"])
    m = re.search(r"bloque (\d+)", top)
    if m:
        return int(m.group(1))
    m = re.search(r"practicas? (\d+)", top)
    if m:
        return PRAC_BLOQUE[int(m.group(1))]
    if "tubo digestivo" in top:
        return 5
    for rx, b in APARATO:
        if re.search(rx, top):
            return b
    txt = norm(q["q"])
    for rx, b in [(r"hemoglobin|eritro|leucocit|plaquet", 1), (r"amigdal|timo|bazo|ganglio", 3)] + APARATO:
        if re.search(rx, txt):
            return b
    return None

def practica_de(q):
    top = norm(q["topic"])
    m = re.search(r"practica (\d+)", top)
    if m:
        return int(m.group(1))
    if re.search(r"femenino ii\b", top):
        return 11
    t = tema.get(q["id"])
    txt = norm(q["q"] + " " + (q["options"][q["correct"]] if isinstance(q.get("correct"), int) else ""))
    if "glandulas anejas del digestivo" in top or "glandulas salivales" in top:
        return 6
    if "tubo digestivo" in top:
        return 6 if SALIVAR.search(txt) else 5
    if t:
        p = TEMA_PRAC[t]
        if t == 10 and SALIVAR.search(txt):
            p = 6
        return p
    b = bloque_de(q)
    if b is None:
        return None
    if b == 7:
        return 8 if re.search(r"testicul|sertoli|leydig|espermatogon|espermatocit|espermatid|seminifer|albuginea", txt) else 9
    if b == 8:
        return 10 if re.search(r"ovari|folicul|ovocit|luteo|albicans|trompa|teca|granulosa|cumulo", txt) else 11
    return {1: 1, 2: 2, 3: 3, 4: 4, 5: 5, 6: 6, 9: 7, 10: 12}[b]

def prioridad(q):
    t = q["topic"]
    if t.startswith("📝") or t.startswith("🔬") or t in ("Banco General", "Banco Parcial 2") or not re.match(r"^(Apuntes|📷|🖼️|⭐)", t):
        return 0  # exámenes, cuestionarios de Moodle y bancos de otros años
    if t.startswith("Apuntes: Lo que el profesor") or t.startswith("Apuntes") or t.startswith("⭐") or "Clase" in t:
        return 1  # clase y apuntes
    if t.startswith("📷"):
        return 2  # prácticas, libro de prácticas y cuestionario de imágenes
    return 3      # atlas

def firma(q):
    return (norm(q["q"]), norm(q["options"][q["correct"]]), q.get("img") or "")

orden = {q["id"]: k for k, q in enumerate(Q)}
fuera_n = collections.Counter()
cand = []
for q in Q:
    if not isinstance(q.get("correct"), int) or not (0 <= q["correct"] < len(q.get("options") or [])):
        fuera_n["sin clave"] += 1; continue
    if q["id"] in fuera and q["id"] not in en_bancos:
        fuera_n["fuera de los bancos del examen"] += 1; continue
    if q["id"] not in en_bancos and FUERA_TXT.search(norm(q["q"] + " " + q["options"][q["correct"]])):
        fuera_n["diente o placenta"] += 1; continue
    cand.append(q)

cand.sort(key=lambda q: (prioridad(q), orden[q["id"]]))
vista, alias = {}, collections.defaultdict(list)
unicas = []
for q in cand:
    f = firma(q)
    if f in vista:
        alias[vista[f]].append(q["id"]); fuera_n["repetidas"] += 1; continue
    vista[f] = q["id"]; unicas.append(q)

teo = collections.defaultdict(list); img = collections.defaultdict(list); sin = []
for q in unicas:
    if q.get("img"):
        p = practica_de(q)
        (img[p] if p else sin).append(q)
    else:
        b = bloque_de(q)
        (teo[b] if b else sin).append(q)

def ordenar(qs, foto):
    # prioridad, luego tema, luego orden original; con foto, las de la misma imagen juntas
    qs = sorted(qs, key=lambda q: (prioridad(q), tema.get(q["id"], 99), orden[q["id"]]))
    if not foto:
        return qs
    por_img, out = collections.OrderedDict(), []
    for q in qs:
        por_img.setdefault((prioridad(q), q["img"]), []).append(q)
    for l in por_img.values():
        out.extend(l)
    return out

def grupo(n, qs, foto):
    qs = ordenar(qs, foto)
    g = {"n": n, "ids": [q["id"] for q in qs],
         "origen": [sum(1 for q in qs if prioridad(q) == k) for k in range(4)]}
    al = {str(q["id"]): alias[q["id"]] for q in qs if q["id"] in alias}
    if al:
        g["alias"] = al
    return g

partes = [
    {"t": "📚 Teoría por bloques", "k": "teo",
     "grupos": [grupo("Bloque %d · %s" % (b, BLOQUES[b]), teo[b], False) for b in sorted(teo)]},
    {"t": "🔬 Imágenes por prácticas", "k": "img",
     "grupos": [grupo("Práctica %d · %s" % (p, PRACTICAS[p]), img[p], True) for p in sorted(img)]},
]
total = sum(len(g["ids"]) for pt in partes for g in pt["grupos"])
out = {
    "titulo": "Batería por bloques y prácticas",
    "tam": 40,
    "intro": ("Todas las preguntas de Histología Especial I para el examen del 4 de febrero, sin repetidas: "
              "la **teoría por bloques** (las preguntas sin foto) y las **imágenes por prácticas** (las preguntas con foto: "
              "cuestionario de imágenes, banco práctico, láminas del libro, cuestionarios de Moodle y atlas). "
              "Se recorre bloque a bloque y práctica a práctica: «⏭️ Seguir» te da las 40 siguientes que aún no has hecho, "
              "en orden (primero exámenes y cuestionarios, luego clase y prácticas, y el atlas al final), y «❌ Falladas» "
              "repite las que fallaste la última vez. Cuenta como hecha una pregunta respondida en cualquier modo de la plataforma."),
    "fuera": dict(fuera_n),
    "partes": partes,
}
if sin:
    out["sin_grupo"] = [q["id"] for q in sin]
json.dump(out, open(os.path.join(EST, "bateria.json"), "w", encoding="utf8"), ensure_ascii=False, separators=(",", ":"))
print("total", total, "· fuera", dict(fuera_n), "· sin grupo", len(sin))
for pt in partes:
    print(pt["t"], sum(len(g["ids"]) for g in pt["grupos"]))
    for g in pt["grupos"]:
        print("  %-75s %5d  origen %s" % (g["n"], len(g["ids"]), g["origen"]))
