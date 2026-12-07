#!/usr/bin/env python3
"""Histología: programa «Cuestionarios de Moodle de prácticas · todos». Santi, 08-12-2026.

«Hazme en la plataforma un cuestionario con todas estas preguntas, ponlas junto a los
cuestionarios de repaso.»

- Junta TODAS las preguntas de los cuestionarios de Moodle de prácticas que hay en la plataforma
  (temas «🔬 Cuestionario Práctica N», «🔬 Cuestionarios de prácticas · más preguntas · …»,
  «🔬 Test N» (cuestionarios 24/25 con respuestas), «🔬 Práctico: …» y «🔬 Práctica: …»).
  No entra «🔬 Recopilación Prácticos» (son exámenes prácticos, no cuestionarios).
- Sin repetidas: misma pregunta y misma respuesta (y foto parecida), o la misma estructura con
  la misma respuesta en la misma foto copiada de dos documentos distintos. Se queda la primera.
- Agrupadas por práctica (1→12, numeración de histo21_bateria_bloques_practicas.py), tandas de
  unas 40 sin partir las preguntas de una misma foto; cada tanda lleva el nombre de su práctica.
- Escribe estudio/histo21/programa-cuestionarios-moodle.json (despues: 26, junto a los demás
  bancos de repaso) y lo registra en indice.json › programas.
Uso: python3 tools/histo21_programa_cuestionarios_moodle_2026-12-08.py
"""
import json, os, re, unicodedata, itertools, math, collections
from PIL import Image

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
EST = os.path.join(RAIZ, "estudio", "histo21")
NUEVO = "programa-cuestionarios-moodle.json"
TAM = 40
html = open(os.path.join(RAIZ, "plataforma_histologia2.1.html"), encoding="utf8").read()
Q = json.loads(re.search(r"const ALL_QUESTIONS = (\[.*?\]);\n", html, re.S).group(1))
indice = json.load(open(os.path.join(EST, "indice.json"), encoding="utf8"))

PRACTICAS = {1: "Tejido sanguíneo", 2: "Aparato circulatorio", 3: "Órganos linfoides", 4: "Aparato respiratorio",
             5: "Aparato digestivo (tubo)", 6: "Glándulas anejas (salivares, hígado y páncreas)", 7: "Aparato urinario",
             8: "Reproductor masculino I (testículo)", 9: "Reproductor masculino II (vías, glándulas anejas y pene)",
             10: "Reproductor femenino I (ovario y trompa)", 11: "Reproductor femenino II (útero, vagina, vulva y mama)",
             12: "Sistema tegumentario (piel)"}
PRAC_TEMA = {1: 1, 2: 3, 3: 5, 4: 8, 5: 10, 6: 13, 7: 25, 8: 15, 9: 17, 10: 21, 11: 23, 12: 26}
TOPICO = re.compile(r"^🔬 (Cuestionario|Test \d|Práctica:|Práctico:)")
GENERICO = {"senale la respuesta correcta", "seleccione una", "indique la respuesta correcta", "la imagen corresponde a"}


def norm(t):
    t = unicodedata.normalize("NFD", t or "")
    t = "".join(c for c in t if unicodedata.category(c) != "Mn").lower()
    return re.sub(r"[^a-z0-9]+", " ", t).strip()


STOP = set("de la el los las en un una y con del a al se que por es su nos".split())


def tok(s):
    return set(norm(s).split()) - STOP


def jac(a, b):
    return len(a & b) / max(1, len(a | b))


def resp(q):
    return norm(q["options"][q["correct"]])


def practica_de(q):
    top = q["topic"]
    m = re.search(r"(?:Cuestionario Práctica|Test) (\d+)", top)
    if m:
        return int(m.group(1))
    txt = norm(q["q"] + " " + q["options"][q["correct"]])
    if "Histología 2" in top or "circulatorio" in top:
        return 2
    if "Respiratorio" in top:
        return 4
    if "Piel" in top or "tegumentario" in top:
        return 12
    if "sanguíneo" in top:
        return 1
    if "linfoides" in top:
        return 3
    if "urinario" in top:
        return 7
    if "Femenino II" in top:
        return 11
    if "femenino" in top.lower():
        return 10 if re.search(r"ovari|folicul|ovocit|lute|albicans|trompa|teca|granulosa|cumulo|pelucida", txt) else 11
    if "asculino" in top:
        pene = re.search(r"pene|cavernos|erecti|uretra|prostat|vesicula seminal|deferente|epididim|eferente|cowper", txt)
        todas = norm(q["q"] + " " + " ".join(q["options"]))  # «el nº 3» solo se entiende con las opciones
        testi = re.search(r"testicul|sertoli|leydig|espermatogon|espermatocit|espermatid|seminifer|mioide|rete testis|tubos rectos|intersticio|albuginea", todas)
        return 8 if testi and not pene else 9
    raise SystemExit("sin práctica: %s %s" % (q["id"], top))


# tema de la sala de cada pregunta (baterías de los temas y bancos)
tema = {}
for e in indice["temas"]:
    for i in json.load(open(os.path.join(EST, e["archivo"]), encoding="utf8")).get("bateria", []):
        tema.setdefault(i, e["tema"])
for f in ("programa-imagenes3", "programa-practico", "programa-total", "programa-piel"):
    p = json.load(open(os.path.join(EST, f + ".json"), encoding="utf8"))
    for k, v in p.get("tema", {}).items():
        tema.setdefault(int(k), v)

L = [q for q in Q if TOPICO.match(q["topic"])
     and isinstance(q.get("correct"), int) and 0 <= q["correct"] < len(q.get("options") or [])]
sin_clave = sum(1 for q in Q if TOPICO.match(q["topic"])) - len(L)

# huella de cada foto
H = {}
for q in L:
    if q.get("img"):
        im = Image.open(os.path.join(RAIZ, q["img"])).convert("L").resize((17, 16))
        p = list(im.getdata())
        H[q["id"]] = [p[r * 17 + c] > p[r * 17 + c + 1] for r in range(16) for c in range(16)]


def dist(a, b):
    if a["id"] in H and b["id"] in H:
        return sum(x != y for x, y in zip(H[a["id"]], H[b["id"]]))
    return None


def origen(q):
    return re.sub(r"(_p\d+.*|-p\d+.*|_\d+.*)$", "", (q.get("img") or "").split("/")[-1])


VF = {"verdadero", "falso"}
quitar = {}
for a, b in itertools.combinations(L, 2):
    if b["id"] in quitar or a["id"] in quitar:
        continue
    ra, rb, d = resp(a), resp(b), dist(a, b)
    if ra != rb:
        continue
    qa, qb = norm(a["q"]), norm(b["q"])
    misma = ((qa == qb and (d is None or d <= 24))
             or (jac(tok(a["q"]), tok(b["q"])) >= 0.75 and d is not None and d <= 24)
             or (ra not in VF and d is not None and d <= 14 and origen(a) != origen(b))
             or (qa == qb and ra not in VF and len(qa) > 25 and qa not in GENERICO))
    if misma:
        quitar[b["id"]] = a["id"]

unicas = [q for q in L if q["id"] not in quitar]
por_prac = collections.defaultdict(list)
for q in unicas:
    por_prac[practica_de(q)].append(q)

RANGO = [r"^🔬 Cuestionario Práctica", r"^🔬 Test", r"^🔬 Práctic", r"^🔬 Cuestionarios de prácticas"]


def rango(q):
    return next(i for i, rx in enumerate(RANGO) if re.match(rx, q["topic"]))


orden = {q["id"]: k for k, q in enumerate(Q)}
examenes, nombres, tema_out, resumen = [], [], {}, []
for p in sorted(por_prac):
    qs = sorted(por_prac[p], key=lambda q: (rango(q), orden[q["id"]]))
    fotos = collections.OrderedDict()
    for q in qs:
        fotos.setdefault(q.get("img") or ("txt", q["id"]), []).append(q["id"])
    n = sum(len(v) for v in fotos.values())
    k = max(1, math.ceil(n / 48))
    meta = math.ceil(n / k)
    tandas, cur = [], []
    for ids in fotos.values():
        if cur and len(cur) + len(ids) > meta and len(tandas) < k - 1:
            tandas.append(cur); cur = []
        cur.extend(ids)
    tandas.append(cur)
    for i, t in enumerate(tandas):
        examenes.append(t)
        nombres.append("Práctica %d · %s%s" % (p, PRACTICAS[p], " (%d/%d)" % (i + 1, len(tandas)) if len(tandas) > 1 else ""))
    for x in (i for t in tandas for i in t):
        tema_out[str(x)] = tema.get(x, PRAC_TEMA[p])
    resumen.append((p, n, len(tandas)))

total = sum(len(e) for e in examenes)
con_foto = sum(1 for e in examenes for i in e if i in H)
lineas = ", ".join("P%d %d" % (p, n) for p, n, _ in resumen)
base = json.load(open(os.path.join(EST, "programa-piel.json"), encoding="utf8"))
nuevo = {
    "titulo": "Cuestionarios de Moodle de prácticas · todos",
    "todos": False,
    "tam": TAM,
    "intro": ("Las %d preguntas de los cuestionarios de Moodle de prácticas de otros años (Wuolah) que hay en la plataforma, "
              "sin repetidas, por prácticas en orden (%s) y en %d tandas: cada tanda es de una sola práctica y las preguntas de "
              "una misma foto van juntas. Son el formato del 20 %% de la nota (cuestionarios del Campus Virtual: test de imágenes, "
              "3 fallos restan 1) y de la parte práctica del examen. %d llevan foto. Las claves son las de los intentos calificados "
              "o comprobadas con la imagen y los apuntes; donde la clave es de un intento sin calificar, lo dice la explicación."
              % (total, lineas, len(examenes), con_foto)),
    "temas": base.get("temas"),
    "despues": 26,
    "examenes": examenes,
    "nombres": nombres,
    "tema": tema_out,
    "repetidas": {str(k): v for k, v in quitar.items()},
}
with open(os.path.join(EST, NUEVO), "w", encoding="utf8") as fh:
    json.dump(nuevo, fh, ensure_ascii=False, indent=1)
g = {"archivo": NUEVO, "titulo": nuevo["titulo"], "despues": 26,
     "examenes": [len(e) for e in examenes], "preguntas": total}
indice["programas"] = [x for x in indice["programas"] if x["archivo"] != NUEVO] + [g]
with open(os.path.join(EST, "indice.json"), "w", encoding="utf8") as fh:
    json.dump(indice, fh, ensure_ascii=False, indent=1)
print("%s: %d preguntas (%d con foto) en %d tandas · %d repetidas fuera · %d sin clave" % (NUEVO, total, con_foto, len(examenes), len(quitar), sin_clave))
for p, n, t in resumen:
    print("  Práctica %2d · %-55s %4d en %d tanda(s)" % (p, PRACTICAS[p], n, t))
