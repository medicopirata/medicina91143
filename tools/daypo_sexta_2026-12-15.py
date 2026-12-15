#!/usr/bin/env python3
"""Daypo · sexta vuelta (15-12-2026): Fundamentos de Cirugía y cursos futuros de la UCA. Orden de Santi del 15-12-2026.

«Ok» a cargar Fundamentos de Cirugía y los cursos futuros, con los criterios del 14-12:
solo clave clara; fuera bromas, claves en duda, imágenes ausentes y opciones de relleno (barriendo
también las opciones); origen en cada pregunta; [IA] marcado; cotejo contra lo que ya hay.

- Lee el XML de cada test de Daypo (asps/load.php, clave del autor: 2 = correcta) de <origen>/xml/.
- Plataformas que ya existen: banco nuevo por test con tools/imi_cargar_nuevas.py; se salta lo que
  ya estaba (cotejo por enunciado y opciones, parecido >= 0,85).
- Plataformas nuevas: tools/crear_plataforma.py (plantilla Genética).
- Dentro de cada plataforma, primero los exámenes y recopilatorios reales; los tests [IA] después,
  y de ellos solo lo que no repite algo ya cargado.
- Tests [IA] (Daypo los marca «Generado por IA»): banco «💻 Daypo [IA] · …» y «[IA]» en la fuente.
- Explicación: la nota del autor si la hay + el origen (Daypo, test, autor, idu, fecha, n.º de pregunta).
- Imágenes de Daypo a daypo_img/<clave>/ (revisadas a mano: sin opción marcada).
Uso: python3 tools/daypo_sexta_2026-12-15.py <origen> [--seco]
"""
import collections, difflib, html, json, os, re, subprocess, sys, tempfile, unicodedata

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MARCO = ("Marco Villanueva", 690113)
FARDITA = ("fardita", 772267)
PAULA = ("Paula", 656522)
MEDICO = ("Medicoerrante", 621534)
LAURA = ("Laura Aguile", 657261)
TRAPI = ("Trapimed/medtested", 565705)
# (ntest, url, nombre, (autor, idu), fecha, ia)
T = {
    "fcirugia": [
        (1195147, "fundamentos-cirugia-uca.html", "Fundamentos cirugía UCA", MARCO, "2026-06-11", False),
        (1194637, "preguntas-fundamentos-cirugia.html", "Preguntas fundamentos cirugía", MARCO, "2026-06-11", False),
        (1194042, "fundamentos-cirugia-2021.html", "Fundamentos cirugía 2021", MARCO, "2026-06-10", False),
        (849325, "fundamentos-cirugia-1.html", "Fundamentos de Cirugía · examen 2022-2023", PAULA, "2024-05-27", False),
        (1193611, "fundamentos-cirugia-1-1.html", "Fundamentos cirugía 1", FARDITA, "2026-06-09", True),
        (1193615, "fundamentos-cirugia-2.html", "Fundamentos cirugía 2", FARDITA, "2026-06-09", True),
        (1193623, "fundamentos-cirugia-3.html", "Fundamentos cirugía 3", FARDITA, "2026-06-09", True),
        (1193625, "fundamentos-cirugia-4.html", "Fundamentos cirugía 4", FARDITA, "2026-06-09", True),
        (1193628, "fundamentos-cirugia-5.html", "Fundamentos cirugía 5", FARDITA, "2026-06-09", True)],
    "historia": [(862797, "historia-medicina-23-24.html", "Historia de la Medicina 23/24", LAURA, "2024-06-18", False)],
    "orl": [(1228118, "otorrino-uca-2025-1-parte.html", "Otorrino UCA 2025 · 1.ª parte", MEDICO, "2026-10-06", True),
            (1228121, "otorrino-uca-2025-2-parte.html", "Otorrino UCA 2025 · 2.ª parte", MEDICO, "2026-10-06", True)],
    "cardiocirc": [(1143463, "cardiologia-2025-2026.html", "Cardiología 2025/2026 · recopilatorio", LAURA, "2026-03-16", False)],
    "respiratorio": [(1023029, "fisio-humana-celular.html", "Cirugía torácica («fisio humana y celular»)", TRAPI, "2025-06-18", False)],
    "dermatologia": [(1140780, "derma-terminar.html", "Dermatología · imágenes («derma sin terminar»)", LAURA, "2026-03-09", False)],
    "mfyc": [(1221901, "atencion-primaria-geriatria.html", "Atención Primaria y Geriatría · recopilatorio", LAURA, "2026-09-15", False)],
    "geriatria": [(1115966, "di-mi-nombre.html", "Oncología («Di mi nombre…»)", TRAPI, "2026-01-20", False)],
    "preventiva": [(1198538, "temas-10-16-preventiva.html", "Preventiva · temas 10-16", MEDICO, "2026-06-18", True),
                   (1198500, "tema-7-seguridad-alimentaria.html", "Preventiva · tema 7, seguridad alimentaria", MEDICO, "2026-06-18", True),
                   (1198071, "tema-14-vacunacion.html", "Preventiva · tema 14, vacunación", MEDICO, "2026-06-17", True)],
    "epidemiologia": [(890918, "epidemiologia-24-25.html", "Epidemiología 24/25", LAURA, "2024-10-04", False)],
    "farmacologia": [(1013061, "no-depende-mi.html", "Farmacología («no depende de mí»)", TRAPI, "2025-06-03", False),
                     (1022773, "antiarritmicos-antihipertensivos.html", "Farmacología · antiarrítmicos y antihipertensivos", TRAPI, "2025-06-18", False),
                     (1021698, "macrolidos-sulfamidas.html", "Farmacología · macrólidos y sulfamidas", TRAPI, "2025-06-16", False)],
    "anestesia": [(935301, "anestesia-reanimacion-2024-2025.html", "Anestesia y Reanimación 2024/2025 · recopilatorio", LAURA, "2025-01-11", False)],
    "digestivo": [(1244719, "digestivo-uca-2025.html", "Digestivo UCA 2025", MEDICO, "2026-11-22", True)],
    "nefrouro": [(1070784, "nefrologia-2025-2026.html", "Nefrología 2025/2026 · recopilatorio", LAURA, "2025-10-30", False),
                 (1152369, "urologia-2025-2026.html", "Urología 2025/2026 · recopilatorio", LAURA, "2026-04-07", False),
                 (1230261, "nefro-uca-2023.html", "Nefro UCA 2023", MEDICO, "2026-10-13", True)],
    "trauma": [(1226234, "trauma-uca-2024-1-parte.html", "Trauma UCA 2024 · 1.ª parte", MEDICO, "2026-09-30", True),
               (1226304, "trauma-uca-2024-examen-2-parte.html", "Trauma UCA 2024 · 2.ª parte", MEDICO, "2026-09-30", True)],
    "neurologia": [(1141805, "neurologia-2025-2026.html", "Neurología 2025/2026 · recopilatorio (con preguntas inventadas por la autora)", LAURA, "2026-03-11", False),
                   (1122509, "apatia-abulia-anhedonia.html", "Neurología y neurocirugía («apatía abulia anhedonia»)", TRAPI, "2026-01-29", False),
                   (1122432, "trastornos-psicoticos-va-cosa.html", "Neurología y neurocirugía («de trastornos psicóticos va la cosa»)", TRAPI, "2026-01-29", False)],
    "hematologia": [(1222938, "hematologia-62.html", "Hematología · recopilatorio", LAURA, "2026-09-18", False)],
    "pediatria": [(1222923, "pediatria-i-4.html", "Pediatría I · recopilatorio", LAURA, "2026-09-18", False)],
    "farmclin": [(1127082, "clinicos2024.html", "Farmacología clínica («Clinicos2024»)", TRAPI, "2026-02-07", False),
                 (1123433, "sd-hombre-rojo.html", "Farmacología clínica · antibióticos («Sd hombre rojo»)", TRAPI, "2026-02-01", False)],
}
EXISTENTES = ["fcirugia", "historia", "orl", "cardiocirc", "respiratorio", "dermatologia", "mfyc", "geriatria"]
NUEVAS = {  # clave: (título, emoji)
    "preventiva": ("Medicina Preventiva y Salud Pública", "💉"),
    "epidemiologia": ("Epidemiología", "📊"),
    "farmacologia": ("Farmacología", "💊"),
    "anestesia": ("Anestesia y Reanimación", "😴"),
    "digestivo": ("Medicina y Cirugía del Aparato Digestivo", "🫃"),
    "nefrouro": ("Nefrología y Urología", "🫘"),
    "trauma": ("Traumatología", "🦴"),
    "neurologia": ("Medicina y Cirugía del Sistema Nervioso", "🧠"),
    "hematologia": ("Hematología", "🩸"),
    "pediatria": ("Pediatría", "🧸"),
    "farmclin": ("Farmacología Clínica", "💊"),
}
# Revisión a mano (15-12-2026): broma del autor, duda en la nota («no hay foto(?», «lol»…) o enunciado cortado
EXCLUIR = {
    1194042: {40},        # «YO CREO QUE ES 18%» y enunciado cortado
    1070784: {101, 150},  # «Tengo dudas» · «la tengo que revisar»
    1152369: {117, 149, 272},  # «(?» · «tengo dudas» · «técnicamente es un hidrocele comunicante así que lol»
    1115966: {12},        # «¿Aro no?»
    # Barrido final del 15-12 (opciones): broma «¿Aprobaremos?» · «se me han quedado cojas :)» · fichas de broma
    # («nzi», «nocillo», «los hombres rojos…») · gammagrafía que el test no trae · «derma sin terminar»: desde la 17
    # las opciones son «a», «b)», «c»… (test a medias; la clave no vale)
    1195147: {84}, 1143463: {67, 134, 137}, 1013061: {23, 35, 36}, 1021698: {3},
    1140780: set(range(17, 55)),
    935301: {130},        # «en el archivo pone que tanto la b como la c son correctas»
    890918: {55},         # «Un estudio transversal no puede ser analítico???»
}
SIN_NOTA = {1194042: {35}}  # «¿Quién es este señor?» (la clave por la fórmula de Evans es correcta)
BLOQUE = 100
DUDA = re.compile(r"no estoy segur|anulad|con dudas|tengo dudas|un poco de duda|ni idea|no s[eé] cu[aá]l|no lo s[eé]|"
                  r"no s[eé] si|hay divisi[oó]n|no se cual|creo que|comprobar|tengo que revisar|\(\?|¿aro|\blol\b", re.I)
IMAGEN = re.compile(r"(?:\ben la|\bla siguiente|\besta|\bde la|\bver|\bLa)\s+imagen(?!\s+al\s+lado)|imagen\s*(?:n[ºo°]\s*\d|\d|[A-H]\b)|"
                    r"que se muestra|se muestra a continuaci|\bla figura\b|\bla foto(?:grafía)?\b|\bde la fotograf|\bla siguiente gr[aá]fica|\bobserve la\b", re.I)
RELLENO = re.compile(r"^\W*$|^\s*[a-eA-E]?\s*[\)\.]?\s*$|^(esta|esa) no\b|no vale|jaja|\bxd\b|\blol\b|^esta$|\[\.\.\.\]", re.I)


def un(t):
    return html.unescape(re.sub(r"<[^>]+>", "", t or "")).replace("\r", "")


def limpia(t):
    t = un(t)
    t = re.sub(r"(\w)-\n(\w)", r"\1\2", t)
    t = re.sub(r"\s*\n\s*", " ", t)
    return re.sub(r"[ \t]+", " ", t).strip()


def sin_numero(t):
    t = re.sub(r"^\s*\d+\s*[\.\)\-]\s*", "", t)
    return re.sub(r"^Pregunta\s*\(\d+\)\s*:\s*(\(\d+\)\s*)?", "", t).strip()


def norm(t):
    t = unicodedata.normalize("NFD", str(t).lower())
    t = "".join(c for c in t if unicodedata.category(c) != "Mn")
    t = re.sub(r"^\s*\d+\s*[\.\)\-:]\s*", "", t)
    t = re.sub(r"^\s*[a-e]\s*\)\s*", "", t)
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9ñ]+", " ", t)).strip()


class Cotejo:
    """Lo mismo que el cotejo del 14-12: enunciado parecido (y opciones si el enunciado es corto)."""
    def __init__(self):
        self.items, self.inv, self.df = [], collections.defaultdict(set), collections.Counter()

    def add(self, q, ops):
        i = len(self.items); nq = norm(q); nops = [norm(o) for o in ops]
        self.items.append((nq, nops))
        for w in set((nq + " " + " ".join(nops)).split()): self.df[w] += 1; self.inv[w].add(i)

    def esta(self, q, ops, umbral=0.85):
        nq = norm(q); nops = [norm(o) for o in ops]
        ws = sorted((w for w in set(nq.split()) if len(w) > 2 and self.df.get(w)), key=lambda w: self.df[w])[:8]
        ws += sorted((w for w in set(" ".join(nops).split()) if len(w) > 3 and self.df.get(w)), key=lambda w: self.df[w])[:6]
        cand = collections.Counter(i for w in ws for i in self.inv[w])
        for i, _ in cand.most_common(25):
            eq, eops = self.items[i]
            r = difflib.SequenceMatcher(None, nq, eq).ratio() if nq and eq else 0
            so, se = set(o for o in nops if o), set(o for o in eops if o)
            jo = len(so & se) / max(1, len(so | se))
            if jo < 1 and so and se:
                hit = sum(1 for o in so if any(difflib.SequenceMatcher(None, o, e).ratio() > 0.85 for e in se))
                jo = max(jo, hit / max(len(so), len(se)))
            sc = r if len(nq) >= 60 else r * 0.5 + jo * 0.5
            if r > 0.6 and jo >= 0.5: sc = max(sc, (r + jo) / 2 + 0.1)
            if sc >= umbral: return True
        return False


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


def plataforma(clave):
    s = open(os.path.join(RAIZ, "plataforma_%s.html" % clave), encoding="utf-8").read()
    i = s.index("const ALL_QUESTIONS = ") + len("const ALL_QUESTIONS = ")
    return json.JSONDecoder().raw_decode(s[i:])[0]


def filtra(origen, clave, test, cuenta, cot, seco):
    ntest, url, nombre, (autor, idu), fecha, ia = test
    todas = list(preguntas(os.path.join(origen, "xml", "%d.xml" % ntest)))
    cuenta["leidas"] += len(todas)
    buenas = []
    for i, q in enumerate(todas, 1):
        if i in EXCLUIR.get(ntest, ()):
            cuenta["duda, broma o enunciado cortado (revisión)"] += 1; continue
        if q["tipo"] != "0" or len(q["key"]) != len(q["ops"]) or q["key"].count("2") != 1:
            cuenta["sin clave única"] += 1; continue
        if DUDA.search(q["h"]) and i not in SIN_NOTA.get(ntest, ()):
            cuenta["clave en duda (nota del autor)"] += 1; continue
        if q["b"] is None and IMAGEN.search(q["q"]):
            cuenta["cita una imagen que el test no trae"] += 1; continue
        enun = sin_numero(q["q"])
        if not enun or any(not o for o in q["ops"]):
            cuenta["enunciado u opción vacíos"] += 1; continue
        if any(RELLENO.search(o) for o in q["ops"]):
            cuenta["opción de relleno o broma"] += 1; continue
        if len(set(norm(o) for o in q["ops"])) != len(q["ops"]):
            cuenta["opciones repetidas"] += 1; continue
        generica = q["b"] is not None and len(norm(enun)) < 60  # «Señale lo correspondiente a la imagen»: la foto es la pregunta
        if not generica and cot.esta(enun, q["ops"]):
            cuenta["ya estaba (plataforma u otro test)"] += 1; continue
        cot.add(enun, q["ops"])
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
        partes.append("Fuente: Daypo «%s» (%s, idu %d; Medicina UCA)%s, %s, pregunta %d. Clave del autor del test." % (
            nombre, autor, idu, " [IA]: Daypo lo marca «Generado por IA»" if ia else "",
            "-".join(reversed(fecha.split("-"))), i))
        p["exp"] = "\n\n".join(partes)
        buenas.append(p)
    return buenas


def bancos(clave, tests, origen, cot, cuenta_por_test, seco):
    out = []
    for test in tests:
        cuenta = collections.Counter()
        buenas = filtra(origen, clave, test, cuenta, cot, seco)
        cuenta["cargadas"] = len(buenas)
        cuenta_por_test[test[0]] = dict(cuenta)
        print("  %-8d %-60s %s" % (test[0], test[2][:60], dict(cuenta)))
        base = "💻 Daypo%s · %s (%s)" % (" [IA]" if test[5] else "", test[2], test[4][:4])
        trozos = [buenas[i:i + BLOQUE] for i in range(0, len(buenas), BLOQUE)]
        for k, t in enumerate(trozos):
            out.append((base if len(trozos) == 1 else "%s · %d-%d" % (base, k * BLOQUE + 1, k * BLOQUE + len(t)), t))
    return out


def main():
    a = [x for x in sys.argv[1:] if not x.startswith("--")]
    if len(a) != 1: raise SystemExit(__doc__)
    origen, seco = a[0], "--seco" in sys.argv
    informe = {}
    for clave in EXISTENTES + list(NUEVAS):
        cot = Cotejo()
        if clave in EXISTENTES:
            for x in plataforma(clave): cot.add(x["q"], x.get("options", []))
        elif os.path.exists(os.path.join(RAIZ, "plataforma_%s.html" % clave)) and not seco:
            raise SystemExit("ya existe plataforma_%s.html (no se pisa)" % clave)
        print(clave)
        por_test = {}
        bs = bancos(clave, T[clave], origen, cot, por_test, seco)
        informe[clave] = por_test
        if seco: continue
        with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False, encoding="utf-8") as f:
            if clave in EXISTENTES:
                json.dump({"bancos": [{"banco": b, "preguntas": t} for b, t in bs]}, f, ensure_ascii=False)
            else:
                qs = []
                for b, t in bs:
                    for p in t: p["topicBase"] = b; p["id"] = len(qs) + 1; qs.append(p)
                json.dump(qs, f, ensure_ascii=False)
            tmp = f.name
        if clave in EXISTENTES:
            subprocess.run([sys.executable, os.path.join(RAIZ, "tools", "imi_cargar_nuevas.py"),
                            os.path.join(RAIZ, "plataforma_%s.html" % clave), tmp], check=True)
        else:
            subprocess.run([sys.executable, os.path.join(RAIZ, "tools", "crear_plataforma.py"), clave,
                            NUEVAS[clave][0], NUEVAS[clave][1], tmp], check=True)
        os.unlink(tmp)
    if not seco:
        json.dump(informe, open(os.path.join(origen, "informe_carga.json"), "w"), ensure_ascii=False, indent=1)


main()
