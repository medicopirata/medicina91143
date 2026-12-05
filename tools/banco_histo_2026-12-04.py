#!/usr/bin/env python3
"""Bancos del examen de Histología Especial I (04-02-2027) · 04-12-2026.

Rehace dos programas de la sala de estudio de histo21 con cupos por aparato que siguen el reparto real de los
exámenes de 2018 y 2020 (100 preguntas: digestivo 11, hígado/vesícula/páncreas 11, femenino 12, sangre 12, piel 11,
urinario 11, respiratorio 11, masculino 8, linfoide 7, circulatorio 6):
  · programa-total.json    «Banco teórico»  ≈ 1.000 preguntas de texto (reparto × 10), exámenes de 100.
  · programa-practico.json «Banco práctico» ≈ 1.100 preguntas de imagen (reparto × 11), exámenes de 40.
Las preguntas de exámenes reales y del banco de otros años entran todas (sin repetidas), aunque superen el cupo. Dentro de cada aparato manda la prioridad del origen (exámenes reales > cuestionarios y pruebas > lo que el profesor
dijo que cae > dicho en clase > apuntes > libro/atlas), sin repetidas (mismo enunciado o parecido con la misma respuesta; en el práctico, misma foto y respuesta) y, en el práctico, como mucho
dos preguntas por imagen para cubrir muchas preparaciones. El reparto en exámenes se conserva entre ejecuciones
(las preguntas que ya estaban en un examen se quedan en él). Cada programa lleva el plan por fases hacia el examen.
Después: python3 tools/estudio_validar.py histo21.   Opciones: --informe (solo imprime el déficit por aparato), --nuevo (reparte desde cero sin conservar los exámenes), --fijo (no mete preguntas nuevas salvo las de examen y cuestionario que falten; quita excluidas y repetidas)."""
import glob, json, os, random, re, sys, unicodedata

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CARPETA = os.path.join(R, "estudio", "histo21")
EXAMEN = "2027-02-04"
REPARTO = {"Aparato digestivo": 11, "Hígado, vesícula y páncreas": 11, "Aparato reproductor femenino": 12,
           "Sangre y hemopoyesis": 12, "Sistema tegumentario": 11, "Aparato urinario": 11, "Aparato respiratorio": 11,
           "Aparato reproductor masculino": 8, "Órganos linfoides": 7, "Aparato circulatorio": 6}
# Bancos sin tema en la sala (láminas del libro, guiones) → bloque por el nombre
BLOQUE_POR_NOMBRE = [(r"Tejido sanguíneo|hematopoy|Sangre", "Sangre y hemopoyesis"), (r"circulatorio", "Aparato circulatorio"),
    (r"linfoide", "Órganos linfoides"), (r"respiratorio", "Aparato respiratorio"), (r"Glándulas anejas del digestivo|Hígado|Práctica 6\b|Prácticas 5 y 6", "Hígado, vesícula y páncreas"),
    (r"Tubo digestivo|digestivo|Práctica 5\b", "Aparato digestivo"), (r"urinario|Práctica 7\b", "Aparato urinario"),
    (r"masculino|Prácticas 8 y 9", "Aparato reproductor masculino"), (r"femenino|Prácticas 10 y 11", "Aparato reproductor femenino"),
    (r"tegumentario|Piel|Práctica 12\b", "Sistema tegumentario"), (r"Práctica 2\b", "Aparato circulatorio"), (r"Práctica 3\b", "Órganos linfoides"), (r"Práctica 4\b", "Aparato respiratorio")]


def norma(x):
    x = unicodedata.normalize("NFD", str(x).lower())
    return re.sub(r"[^a-z0-9]+", " ", "".join(c for c in x if unicodedata.category(c) != "Mn")).strip()


def preguntas():
    s = open(os.path.join(R, "plataforma_histologia2.1.html"), encoding="utf-8").read()
    i = s.index("const ALL_QUESTIONS = ") + len("const ALL_QUESTIONS = ")
    return {int(q["id"]): q for q in json.JSONDecoder().raw_decode(s[i:])[0]}


def repetida(q, keep, qs, es_img):
    """¿q repite alguna de keep? Texto: mismo enunciado normalizado con la misma respuesta o con 3 opciones iguales,
    o enunciado parecido (≥ 0,85) con la misma respuesta y 2 opciones iguales. Imagen: misma foto y misma respuesta,
    o mismo enunciado y misma respuesta. (Santi, 04-12-2026: «hay preguntas repetidas»)."""
    import difflib
    s, c, o = norma(q["q"]), norma(q["options"][q["correct"]]), {norma(x) for x in q["options"]}
    for j in keep:
        qj = qs[j]; sj = norma(qj["q"]); cj = norma(qj["options"][qj["correct"]])
        if es_img:
            if (q.get("img") == qj.get("img") or s == sj) and c == cj: return j
            continue
        if s == sj:
            if c == cj or len(o & {norma(x) for x in qj["options"]}) >= 3: return j
        elif c == cj and abs(len(s) - len(sj)) <= 40 and len(o & {norma(x) for x in qj["options"]}) >= 2 \
                and difflib.SequenceMatcher(None, s, sj).ratio() >= 0.85: return j
    return None


def prioridad_texto(q):
    tb = q["topicBase"]; exp = q.get("exp") or ""
    if q.get("caida") or tb.startswith("📝"): return 0            # examen real
    if re.match(r"^(Banco General|Banco Parcial 2|Circulatorio y Sanguíneo|Digestivo|Femenino|Linfático|Masculino|Respiratorio|Tegumentario|Urinario)$", tb): return 1  # Wuolah: exámenes anteriores
    if re.match(r"^🔬 (Cuestionarios? |Test \d|Práctic[oa]: |Recopilación)", tb): return 1   # cuestionarios de Moodle: entran todos (Santi, 05-12-2026)
    if tb.startswith(("🔬", "🎯", "🧪", "💻")): return 2             # otras pruebas
    if q.get("cae"): return 3                                       # el profesor dijo que cae
    if exp.startswith(("🎓", "⭐")): return 4                         # dicho en clase
    if tb.startswith("Apuntes:"): return 5
    return 6                                                        # libro, atlas, resto


def prioridad_imagen(q):
    tb = q["topicBase"]
    if q.get("caida") or tb.startswith(("📝", "🖼️ Figuras de examen")): return 0
    if tb.startswith("🔬"): return 1                                 # cuestionarios de prácticas reales
    if tb.startswith("⭐"): return 2                                 # imágenes clave de clase
    if tb.startswith("📷 Imágenes"): return 3                        # prácticas del profesor
    if tb.startswith("📷 Láminas"): return 4                         # libro de prácticas
    if tb.startswith("Apuntes:"): return 5                          # diapositivas de clase
    return 6                                                        # atlas de compañeros


def main():
    informe = "--informe" in sys.argv
    qs = preguntas()
    temas = {}
    for f in glob.glob(os.path.join(CARPETA, "tema-*.json")):
        t = json.load(open(f, encoding="utf-8")); temas[t["tema"]] = t
    bloque_de = {n: t["bloque"] for n, t in temas.items()}
    primer_tema = {}
    for n in sorted(temas): primer_tema.setdefault(bloque_de[n], n)
    tema_de = {}
    for n in sorted(temas):
        for x in temas[n].get("bateria", []):
            if isinstance(x, int) and x in qs: tema_de.setdefault(x, n)
    huerfanas = {}
    for x, q in qs.items():
        if x in tema_de: continue
        for pat, b in BLOQUE_POR_NOMBRE:
            if re.search(pat, q["topicBase"], re.I):
                tema_de[x] = primer_tema[b]; huerfanas[x] = primer_tema[b]; break
    salida = {}
    for nom, es_img, factor, tam, prio in (("programa-total.json", False, 10, 100, prioridad_texto),
                                           ("programa-practico.json", True, 11, 40, prioridad_imagen)):
        ruta = os.path.join(CARPETA, nom)
        p = json.load(open(ruta, encoding="utf-8")) if os.path.exists(ruta) else {}
        rnd = random.Random("histo21" + nom)
        elegidas, deficit, por_bloque, keep = {}, {}, {}, []
        for b, peso in REPARTO.items():
            cupo = peso * factor
            fuera_ids = {int(x) for x in p.get("fuera", [])}   # revisión 04-12: ids que no entran (repetidas de concepto, rotas)
            cand = [x for x, n in tema_de.items() if bloque_de[n] == b and bool(qs[x].get("img")) == es_img and x not in fuera_ids]
            # --fijo: no entra nada nuevo; solo se quitan las excluidas y las repetidas de lo que ya estaba (tras una revisión)
            if "--fijo" in sys.argv:
                ya = {int(x) for e in p.get("examenes", []) for x in e}
                cand = [x for x in cand if x in ya or prio(qs[x]) <= 1]   # las de examen y cuestionario entran siempre (05-12-2026)
            rnd.shuffle(cand)
            cand.sort(key=lambda x: (prio(qs[x]), 0 if qs[x]["topicBase"].startswith("📝") else 1, 0 if x in (p.get("tema") or {}) else 1))
            por_img, tomadas = {}, []
            for x in cand:
                q = qs[x]
                # Las de exámenes reales y del banco de otros años entran todas (sin repetidas), aunque pasen del cupo;
                # el cupo manda solo para el resto (Santi, 04-12-2026: «todas las que han salido antes en exámenes»)
                if prio(q) > 1 and len(tomadas) >= cupo: break
                if repetida(q, keep, qs, es_img) is not None: continue
                if es_img and prio(q) > 1 and por_img.get(q["img"], 0) >= 2: continue  # el tope de 2 por imagen no vale para las de examen
                keep.append(x)
                if es_img: por_img[q["img"]] = por_img.get(q["img"], 0) + 1
                tomadas.append(x)
            for x in tomadas: elegidas[x] = tema_de[x]
            por_bloque[b] = (len(tomadas), cupo, len(cand))
            if len(tomadas) < cupo: deficit[b] = cupo - len(tomadas)
        print("%s: %d preguntas" % (nom, len(elegidas)))
        for b, (n, cupo, tot) in por_bloque.items():
            print("   %-32s %4d / %4d  (candidatas %d)%s" % (b, n, cupo, tot, "  ← FALTAN %d" % (cupo - n) if n < cupo else ""))
        if informe: continue
        # Reparto en exámenes: lo que ya estaba se queda; lo nuevo, por bloques mezclados al examen más corto
        # --nuevo: reparto desde cero (sin conservar los exámenes anteriores)
        exs = [] if "--nuevo" in sys.argv else [[x for x in e if x in elegidas] for e in p.get("examenes", [])]
        exs = [e for e in exs if e]
        puestas = {x for e in exs for x in e}
        nuevas = [x for x in elegidas if x not in puestas]
        n_ex = max(1, round(len(elegidas) / tam))
        while len(exs) < n_ex: exs.append([])
        cola = []
        por_b = {}
        for x in nuevas: por_b.setdefault(bloque_de[elegidas[x]], []).append(x)
        for b in por_b: rnd.shuffle(por_b[b]); por_b[b].sort(key=lambda x: prio(qs[x]))
        while any(por_b.values()):          # una de cada bloque por vuelta, para mezclar
            for b in list(por_b):
                if por_b[b]: cola.append(por_b[b].pop())
        for x in cola:
            e = min(exs, key=len)
            if len(e) >= tam + 10: e = []; exs.append(e)
            e.append(x)
        p.update({"titulo": "Banco teórico · examen de febrero" if not es_img else "Banco práctico · reconocer al microscopio",
                  "todos": False, "tam": tam, "temas": sorted(temas), "despues": max(temas),
                  "huerfanas": {str(x): n for x, n in huerfanas.items() if x in elegidas},
                  "examenes": exs, "tema": {str(x): elegidas[x] for e in exs for x in e}})
        if not es_img:
            p["intro"] = ("Las %d preguntas de teoría que hay que dominar para el examen del 4 de febrero, repartidas por aparatos "
                          "como reparte la profesora (≈ 10 %% cada uno, piel y urinario incluidos). Primero las de exámenes reales y "
                          "del banco de otros años, luego cuestionarios y lo que dijo en clase que cae, y después los apuntes. "
                          "Exámenes fijos de 100 con todos los aparatos mezclados.") % len(elegidas)
            p["plan"] = {"titulo": "Plan de teoría · las %d preguntas en tres fases" % len(elegidas), "examen": EXAMEN,
                         "simulacro": {"n": 60, "min": 60, "pen": 3, "objetivo": 50, "seguidos": 3},
                         "intro": "Sin reparto por días. Fase 1: los exámenes de 100 en orden, leyendo la explicación de cada fallo. Fase 2: solo lo fallado, lo dudado y lo difícil, hasta cerrarlo. Fase 3: simulacros de 60 preguntas de teoría (la parte teórica del examen son 60 de las 100) con la penalización real, 3 fallos restan 1 acierto, en 60 minutos: tres seguidos con 50 netos o más (eso es un 8,3).",
                         "reglas": ["El examen es un test de hasta 100 preguntas: 60 de teoría y 40 de práctica con imagen; 3 fallos restan 1; hay que sacar 5 para que cuenten los cuestionarios.",
                                    "La profesora reparte casi igual entre los diez aparatos: piel y urinario valen lo mismo que digestivo.",
                                    "Con la penalización, responde si descartas una opción; al azar entre 4 el valor esperado es cero.",
                                    "Cada examen de 100 acaba con cinco líneas en el diario: lo que no sabías es lo que se repasa en la fase 3.",
                                    "El banco práctico va en paralelo: un examen de teoría y una tanda de práctico por sesión."]}
        else:
            p["intro"] = ("Las %d micrografías que hay que reconocer para el examen del 4 de febrero (40 de las 100 preguntas son de imagen), "
                          "repartidas por aparatos como reparte la profesora. Primero las imágenes de los cuestionarios de prácticas y de "
                          "exámenes, luego las de las prácticas y el libro de prácticas del profesor y las de clase, y por último el atlas. "
                          "Como mucho dos preguntas por imagen, para ver muchas preparaciones distintas. Tandas fijas de 40. "
                          "Di qué órgano, qué estructura y qué célula ves antes de mirar las opciones.") % len(elegidas)
            p["plan"] = {"titulo": "Plan de práctico · las %d imágenes en tres fases" % len(elegidas), "examen": EXAMEN,
                         "simulacro": {"n": 40, "min": 40, "pen": 3, "objetivo": 33, "seguidos": 3},
                         "intro": "Fase 1: las tandas de 40 en orden; en cada imagen nombra órgano, estructura y célula antes de mirar las opciones. Fase 2: solo las imágenes falladas o dudadas, hasta cerrarlas. Fase 3: simulacros de 40 imágenes (la parte práctica del examen) con la penalización real, 3 fallos restan 1, en 40 minutos: tres seguidos con 33 netos o más (un 8,3).",
                         "reglas": ["Reconocer antes que recordar: tinción, aumento, epitelio y lo que hay debajo; después el órgano.",
                                    "Las imágenes de los cuestionarios de Moodle y de exámenes son las más parecidas a las del examen: van primero en cada tanda.",
                                    "Con la penalización, responde si descartas una opción; al azar entre 4 el valor esperado es cero.",
                                    "Los cuestionarios de prácticas que faltan (femenino II, tegumentario) se hacen el día de la práctica: valen el 20 %."]}
        json.dump(p, open(ruta, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        print("   → %d exámenes de %s" % (len(exs), "/".join(str(len(e)) for e in exs)))
        salida[nom] = deficit
    if not informe:
        json.dump(salida, open(os.path.join(R, "apuntes_extra", "histo21-banco-deficit-2026-12-04.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)


main()
