#!/usr/bin/env python3
"""Daypo · red de SharkCrew (UCA, promoción que empezó en 2020-21): plataformas de cursos futuros. Santi, 14-12-2026.

«Sigue al autor y mira qué tiene interesante… si hay cosas que sean de otras asignaturas ve creando
las plataformas en los cursos correspondientes, estarán para el futuro.»

- Lee el XML de cada test de Daypo (asps/load.php, con la clave del autor: 2 = correcta) bajado a <origen>/xml/.
- Una plataforma nueva por asignatura (tools/crear_plataforma.py, plantilla Genética), un banco por test
  («💻 Daypo · …»), troceado en bloques de 100 si es largo. No toca las plataformas que ya hay.
- No se carga: preguntas que no son de respuesta única, las que el autor deja en duda en su nota
  («no estoy seguro», «anulada», «ni idea», «con dudas»), las que citan una imagen que el test no trae
  y las repetidas dentro de la misma plataforma (mismo enunciado y opciones).
- Explicación: la nota del autor si la hay + el origen (Daypo, test, autor, idu, fecha, n.º de pregunta).
- Imágenes de Daypo (/testimages/…) a daypo_img/<clave>/.
Además, lo nuevo de 1.º-2.º (TDA de Kakiwilly y Esplacnología) va como banco nuevo a su plataforma (tools/imi_cargar_nuevas.py).
Uso: python3 tools/daypo_sharkcrew_2026-12-14.py <origen> [--seco]
"""
import collections, html, json, os, re, subprocess, sys, tempfile, unicodedata

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# clave, título, emoji, [(ntest, url, título real, autor, idu, fecha)]
PLATAFORMAS = [
    ("fcirugia", "Fundamentos de Cirugía", "🔪", [
        (860420, "cirugia-1-5.html", "Cirugía 1 · recopilatorio", "Kakiwilly", 604443, "2024-06-13")]),
    ("infecciosas", "Infecciosas, Autoinmunes y Aparato Locomotor", "🦠", [
        (715164, "shark-crew-and-colaboradores-infecciosas-reumatologia.html", "Infecciosas y Reumatología", "SharkCrew y colaboradores", 500276, "2023-05-22")]),
    ("rehabilitacion", "Medicina Física y Rehabilitación", "🦽", [
        (723155, "rehabilitacion-minipug.html", "Rehabilitación «MINIPUG»", "cuenta anónima", 514639, "2023-06-05"),
        (864984, "rehab-junio-2024.html", "Rehab junio 2024 (examen)", "Kakiwilly", 604443, "2024-06-24")]),
    ("cardiocirc", "Cardiocirculatorio (Medicina y Cirugía)", "❤️", [
        (867452, "patatas-alioli.html", "Cardiología «Patatas con alioli»", "cuenta anónima", 514639, "2024-07-02"),
        (867484, "ensaladilla-rusa.html", "Cirugía vascular «Ensaladilla rusa»", "cuenta anónima", 514639, "2024-07-02")]),
    ("respiratorio", "Respiratorio (Medicina y Cirugía)", "🫁", [
        (1022964, "bocaillo-tortilla.html", "Neumología «Bocaillo de tortilla»", "Kakiwilly", 604443, "2025-06-18")]),
    ("oftalmologia", "Oftalmología", "👁️", [
        (829559, "ojos-pollo.html", "Oftalmología «OJOS DE POLLO»", "cuenta anónima", 514639, "2024-04-23")]),
    ("orl", "Otorrinolaringología", "👂", [
        (940936, "preguntas-clase-ano-2025-orl.html", "ORL · preguntas de clase 2025", "Kakiwilly", 604443, "2025-01-20")]),
    ("dermatologia", "Dermatología", "🧴", [
        (770146, "ay-mi-cuqui.html", "Dermatología y ETS «AY MI CUQUI !!!»", "cuenta anónima", 514639, "2023-11-20")]),
    ("geriatria", "Oncología, Geriatría y Cuidados Paliativos", "🧓", [
        (1195254, "me-muero-1.html", "Geriatría y paliativos «Me muero»", "Kakiwilly", 604443, "2026-06-12")]),
    ("mfyc", "Medicina Familiar y Comunitaria y Urgencias", "🏥", [
        (1014651, "familia-38.html", "Medicina de Familia «FAMILIA»", "Arroyin", 500439, "2025-06-05")]),
    ("apesp", "Anatomía Patológica Especial", "🧫", [
        (1011085, "959831.html", "Anatomía Patológica Especial «APE»", "Arroyin", 500439, "2025-05-31")]),
]
# 1.º y 2.º: solo lo que no estaba ya (cotejo del 14-12-2026), en un banco nuevo de la plataforma que ya existe
EXISTENTES = [
    ("plataforma_tecdiag.html", "tecdiag", (774797, "796768.html", "TDA · examen", "Kakiwilly", 604443, "2023-12-01"), set()),
    ("plataforma_anatomia2.html", "anatomia2", (537267, "esplacnologia-1.html", "Esplacnología · Anatomía II UCA", "lololo", 500456, "2021-05-11"),
     {9, 19, 22, 23}),  # estas cuatro ya están en la plataforma con otra redacción
]
# Preguntas de broma del autor (no son de examen) o con opciones que son imágenes que el test no trae
EXCLUIR = {715164: {1, 338, 378}, 723155: {231, 232}, 770146: {443, 449}}
# Revisión del 14-12-2026 (tras publicar 418c4a5): duda del autor en su nota u opciones, opciones de relleno
# o de broma («Esta no», «NO VALE», «.», memes), fichas de respuesta abierta, opciones que faltan («-», «[...]»)
# y las que el autor marca «REPETIDA» (su gemela ya está)
EXCLUIR_DUDA = {715164: {134, 142, 143, 151, 231, 319, 339, 376, 377},
                723155: {115, 187},
                770146: {327, 337, 383, 385, 388, 400, 401},
                829559: {181, 184, 186, 315, 344, 351, 423, 424, 425, 426, 427, 428, 429, 430, 431, 432, 433, 434, 435, 436, 437, 438, 439, 440, 441, 442, 491, 492},
                867484: {93, 94, 95, 96, 97, 98, 99},
                1011085: {155},
                1014651: {84, 134},
                1022964: {88}}
# Clave firme y coherente, pero la nota del autor lleva palabrotas: se carga sin la nota
SIN_NOTA = {715164: {42}, 770146: {435}, 1022964: {49}, 1195254: {79}}
BLOQUE = 100
DUDA = re.compile(r"no estoy segur|anulad|con dudas|un poco de duda|ni idea|no s[eé] cu[aá]l|no lo s[eé]|hay divisi[oó]n|no se cual", re.I)
IMAGEN = re.compile(r"(?:\ben la|\bla siguiente|\besta|\bde la|\bver)\s+imagen(?!\s+al\s+lado)|imagen\s*(?:n[ºo°]\s*\d|\d|[A-H]\b)|que se muestra|se muestra a continuaci|\bla figura\b|\bla foto(?:grafía)?\b", re.I)


def un(t):
    return html.unescape(re.sub(r"<[^>]+>", "", t or "")).replace("\r", "")


def limpia(t):
    t = un(t)
    t = re.sub(r"(\w)-\n(\w)", r"\1\2", t)          # cortes de línea con guion del PDF original
    t = re.sub(r"\s*\n\s*", " ", t)
    return re.sub(r"[ \t]+", " ", t).strip()


def sin_numero(t):
    t = re.sub(r"^\s*\d+\s*[\.\)]\s*", "", t)
    t = re.sub(r"^Pregunta\s*\(\d+\)\s*:\s*(\(\d+\)\s*)?", "", t)
    return re.sub(r"^Pregunta vinculada a la imagen n[ºo°]?\s*\d+\s*", "", t).strip()


def norm(t):
    t = unicodedata.normalize("NFD", t.lower())
    t = "".join(c for c in t if unicodedata.category(c) != "Mn")
    return re.sub(r"[^a-z0-9]+", " ", t).strip()


def preguntas(ruta):
    s = open(ruta, encoding="utf-8", errors="replace").read()
    for p in s[s.find("<f"):].split("<c><t>")[1:]:
        q = {"tipo": p[:p.find("</t>")]}
        m = re.search(r"<p>(.*?)</p>", p, re.S); q["q"] = limpia(m.group(1)) if m else ""
        m = re.search(r"</p>(?:<b[^>]*>([^<]*)</b>)?<c>([0-9]*)</c>", p)
        q["b"], q["key"] = (m.group(1), m.group(2)) if m else (None, "")
        m = re.search(r"<r>(.*?)</r>", p, re.S)
        q["ops"] = [limpia(o) for o in re.findall(r"<o>(.*?)</o>", m.group(1), re.S)] if m else []
        m = re.search(r"<h>(.*?)</h>", p, re.S); q["h"] = limpia(m.group(1)) if m else ""
        yield q


def baja_imagen(ntest, n, url, destino):
    if os.path.exists(destino) and os.path.getsize(destino) > 500: return True
    r = subprocess.run(["curl", "-s", "-f", "-A", "Mozilla/5.0", "-e", "https://www.daypo.com/" + url, "-o", destino,
                        "https://www.daypo.com/testimages/%d/%d_%s.jpg" % (ntest // 10000, ntest, n)])
    return r.returncode == 0 and os.path.exists(destino) and os.path.getsize(destino) > 500


def filtra(origen, clave, test, cuenta, vistos, seco, saltar=()):
    ntest, url, nombre, autor, idu, fecha = test
    todas = list(preguntas(os.path.join(origen, "xml", "%d.xml" % ntest)))
    cuenta["leidas"] += len(todas)
    buenas = []
    for i, q in enumerate(todas, 1):
        if i in EXCLUIR.get(ntest, ()):
            cuenta["broma del autor o sin la imagen de las opciones"] += 1; continue
        if i in EXCLUIR_DUDA.get(ntest, ()):
            cuenta["duda, relleno o broma (revisión)"] += 1; continue
        if i in saltar:
            cuenta["ya estaba en la plataforma"] += 1; continue
        if q["tipo"] != "0" or len(q["key"]) != len(q["ops"]) or q["key"].count("2") != 1:
            cuenta["sin clave única"] += 1; continue
        if DUDA.search(q["h"]):
            cuenta["clave en duda (nota del autor)"] += 1; continue
        if q["b"] is None and IMAGEN.search(q["q"]):
            cuenta["cita una imagen que el test no trae"] += 1; continue
        enun = sin_numero(q["q"])
        if not enun or any(not o for o in q["ops"]):
            cuenta["enunciado u opción vacíos"] += 1; continue
        if len(set(norm(o) for o in q["ops"])) != len(q["ops"]):
            cuenta["opciones repetidas"] += 1; continue
        firma = norm(enun) + "|" + "|".join(sorted(norm(o) for o in q["ops"]))
        if firma in vistos:
            cuenta["repetida en la plataforma"] += 1; continue
        vistos.add(firma)
        p = {"q": enun, "options": q["ops"], "correct": q["key"].index("2")}
        if q["b"] is not None:
            rel = "daypo_img/%s/%d_%s.jpg" % (clave, ntest, q["b"])
            if not seco:
                os.makedirs(os.path.join(RAIZ, "daypo_img", clave), exist_ok=True)
                if not baja_imagen(ntest, q["b"], url, os.path.join(RAIZ, rel)):
                    cuenta["imagen no descargada"] += 1; continue
            p["img"] = rel
            cuenta["con imagen"] += 1
        partes = []
        if q["h"] and i not in SIN_NOTA.get(ntest, ()): partes.append("Nota del autor del test: " + q["h"])
        partes.append("Fuente: Daypo «%s» (%s, idu %d; red SharkCrew, Medicina UCA), %s, pregunta %d. "
                      "Clave del autor del test." % (nombre, autor, idu, "-".join(reversed(fecha.split("-"))), i))
        p["exp"] = "\n\n".join(partes)
        buenas.append(p)
    return buenas


def main():
    a = [x for x in sys.argv[1:] if not x.startswith("--")]
    if len(a) != 1: raise SystemExit(__doc__)
    origen, seco = a[0], "--seco" in sys.argv
    informe = {}
    for clave, titulo, emoji, tests in PLATAFORMAS:
        destino = os.path.join(RAIZ, "plataforma_%s.html" % clave)
        if os.path.exists(destino) and not seco: raise SystemExit("ya existe %s (no se pisa)" % destino)
        qs, vistos, cuenta = [], set(), collections.Counter()
        for test in tests:
            nombre, fecha = test[2], test[5]
            bloque_nombre = "💻 Daypo · %s (%s)" % (nombre, fecha[:4])
            buenas = filtra(origen, clave, test, cuenta, vistos, seco)
            trozos = [buenas[i:i + BLOQUE] for i in range(0, len(buenas), BLOQUE)] or [[]]
            for k, t in enumerate(trozos):
                banco = bloque_nombre if len(trozos) == 1 else "%s · %d-%d" % (bloque_nombre, k * BLOQUE + 1, k * BLOQUE + len(t))
                for p in t:
                    p["topicBase"] = banco; p["id"] = len(qs) + 1; qs.append(p)
        cuenta["cargadas"] = len(qs)
        informe[clave] = dict(cuenta)
        print(clave, dict(cuenta))
        if seco: continue
        with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False, encoding="utf-8") as f:
            json.dump(qs, f, ensure_ascii=False); tmp = f.name
        subprocess.run([sys.executable, os.path.join(RAIZ, "tools", "crear_plataforma.py"), clave, titulo, emoji, tmp], check=True)
        os.unlink(tmp)
    for archivo, clave, test, saltar in EXISTENTES:
        cuenta = collections.Counter()
        buenas = filtra(origen, clave, test, cuenta, set(), seco, saltar)
        cuenta["cargadas"] = len(buenas)
        informe[archivo] = dict(cuenta)
        print(archivo, dict(cuenta))
        if seco: continue
        banco = "💻 Daypo · %s (%s)" % (test[2], test[5][:4])
        with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False, encoding="utf-8") as f:
            json.dump({"bancos": [{"banco": banco, "preguntas": buenas}]}, f, ensure_ascii=False); tmp = f.name
        subprocess.run([sys.executable, os.path.join(RAIZ, "tools", "imi_cargar_nuevas.py"), os.path.join(RAIZ, archivo), tmp], check=True)
        os.unlink(tmp)
    if not seco:
        json.dump(informe, open(os.path.join(origen, "informe_carga.json"), "w"), ensure_ascii=False, indent=1)


main()
