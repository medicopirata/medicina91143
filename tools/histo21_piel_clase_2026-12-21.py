#!/usr/bin/env python3
"""Histología Especial I · la piel tras la clase de diciembre. Santi, 21-12-2026 («actualiza imi, e histo»).

1) Escribe apuntes_extra/histo21-carga-2026-12-21.json: P306-P320 (tipo test de los apuntes) y las correcciones
   (contraste de las 80 de piel con la clase, teca interna con estrella verde, sebácea de los exámenes antiguos).
2) Cambia el nombre del banco del Bloque 10 (ya no está «pendiente de clase»).
Después: python3 tools/carga_apuntes_2026-12-21.py histo21, y
3) con --sala: devuelve la piel a los bancos, saca del práctico y del cuestionario de imágenes las que piden
   identificar Langerhans o Merkel (la profesora dijo que no las pone en las preguntas prácticas), mete P306-P320
   en el tema 26 y en el banco teórico, y pone al día los textos.
"""
import json, os, re, subprocess, sys
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
H = os.path.join(R, "plataforma_histologia2.1.html")
E = os.path.join(R, "estudio", "histo21")
VIEJO = "Apuntes: Bloque 10 — Piel y anejos (teoría de prácticas y libro, pendiente de clase)"
BANCO = "Apuntes: Bloque 10 — Piel y anejos (contrastado con la clase de diciembre)"
IDS = list(range(98100, 98115))
FUERA = [6223, 99886, 99900, 99901, 99920]

def banco_html():
    s = open(H, encoding="utf8").read()
    m = re.search(r"const ALL_QUESTIONS = (\[.*?\]);\n", s, re.S)
    return s, m, json.loads(m.group(1))

TEST = [
 ("La epidermis de la piel gruesa se diferencia de la de la piel fina en que tiene:", ["Estrato basal", "Estrato espinoso", "Estrato lúcido", "Gránulos de queratohialina"], 2,
  "«Piel fina, cuatro estratos y red de baloncesto; piel gruesa, cinco estratos y capa compacta y gruesa»: el quinto es el lúcido.", 1),
 ("Los gránulos de queratohialina, grandes, irregulares, sin membrana e intensamente basófilos, caracterizan al estrato:", ["Basal", "Espinoso", "Granuloso", "Córneo"], 2,
  "Son los «puntitos» oscuros que llenan el citoplasma del estrato granuloso. En el lúcido ya no se ven: queda la eleidina, su producto de degradación.", 0),
 ("Los gránulos de Odland (cuerpos laminares), que vierten lípidos al espacio intercelular y forman una barrera impermeable, aparecen por primera vez en el estrato:", ["Basal", "Espinoso", "Lúcido", "Córneo"], 1,
  "En el «ascensor» de la profesora aparecen en el primer piso, el espinoso, y siguen en el granuloso. Tienen membrana, a diferencia de la queratohialina.", 0),
 ("La capa de Malpighi está formada por:", ["Estratos basal y espinoso", "Estratos espinoso y granuloso", "Estratos granuloso y lúcido", "Dermis papilar y reticular"], 0,
  "Malpighi = estrato basal + estrato espinoso.", 0),
 ("Respecto a los melanocitos, es FALSO que:", ["Derivan de la cresta neural", "Están entre los queratinocitos del estrato basal", "Una persona de piel oscura tiene muchos más melanocitos que una de piel clara en la misma zona", "Transfieren los granos de melanina por citocrinia"], 2,
  "El número de melanocitos es el mismo; cambian la actividad de la tirosinasa y los melanosomas (grandes, numerosos y por todo el citoplasma en la piel oscura). Hay más diferencia entre la areola y el antebrazo de una misma persona.", 0),
 ("La vesícula que contiene tirosinasa y melanina, con la tirosinasa aún activa, se llama:", ["Premelanosoma", "Melanosoma", "Grano de melanina", "Gránulo de Birbeck"], 1,
  "Premelanosoma = solo tirosinasa; melanosoma = tirosinasa y melanina; grano de melanina = solo melanina, con la tirosinasa agotada.", 0),
 ("Las células de la epidermis con gránulos en raqueta de ping-pong (Birbeck) son:", ["Melanocitos", "Células de Merkel", "Células de Langerhans", "Queratinocitos basales"], 2,
  "Son las presentadoras de antígeno del estrato espinoso (2-4 % de las células de la epidermis). La profesora no las pone en las preguntas prácticas; la teoría sí entra.", 0),
 ("Las glándulas sudoríparas apocrinas:", ["Desembocan directamente en la superficie por el poro", "Están por todo el cuerpo, sobre todo en la piel gruesa", "Desembocan en un folículo piloso y se desarrollan en la pubertad", "Tienen secreción holocrina"], 2,
  "Desembocan siempre en un folículo, en zonas con pelo (axila, perianal, escroto, monte de Venus). El poro propio y la abundancia en piel gruesa son de las ecrinas; la secreción holocrina, de las sebáceas.", 1),
 ("El adenómero de la glándula sudorípara ecrina tiene:", ["Células claras, oscuras y mioepiteliales", "Solo células mucosas", "Células basales que acumulan lípidos", "Células intensamente eosinófilas que se decapitan"], 0,
  "Las mioepiteliales lo exprimen «como un limón». En la imagen, donde los núcleos son más negros es conducto y donde todo es más claro es adenómero. Las que se decapitan son las apocrinas.", 0),
 ("Según la profesora, la glándula sebácea es:", ["Tubular simple arrollada merocrina", "Túbulo-alveolar compuesta holocrina", "Alveolar compuesta apocrina", "Tubular compuesta merocrina"], 1,
  "Es su clasificación («siempre cae»): la célula se elimina entera. ⚠️ Muchos libros la llaman alveolar simple ramificada y en el examen de 2020 «túbulo-acinares» era la opción falsa.", 2),
 ("La vaina epitelial interna del folículo piloso:", ["Es la dermis que rodea al folículo", "Es la membrana basal engrosada", "Aparece por debajo de la desembocadura de la glándula sebácea y tiene cutícula, capa de Henle y capa de Huxley", "Se adelgaza hasta una sola hilera de células"], 2,
  "Por encima de la sebácea no hay vaina interna. La dermis que rodea al folículo es el saco fibroso; la membrana basal engrosada, la vítrea; la que se adelgaza a una hilera, la vaina externa.", 1),
 ("La membrana vítrea del pelo es:", ["La vaina epitelial externa", "La membrana basal engrosada", "El saco fibroso", "La cutícula"], 1,
  "De fuera adentro: saco fibroso, membrana vítrea, vaina epitelial externa, vaina epitelial interna y tallo.", 0),
 ("El músculo erector del pelo es de músculo:", ["Esquelético, de la mímica", "Liso, y va del saco fibroso a la dermis papilar", "Cardíaco", "Liso, y va de la dermis reticular a la hipodermis"], 1,
  "Se ve oblicuo. Al contraerse tira del folículo y pone el pelo de punta. Pelo + glándula sebácea + erector = folículo pilosebáceo.", 0),
 ("Se puede encontrar músculo esquelético en la dermis de:", ["Escroto", "Areola", "Cara y cuero cabelludo", "Planta del pie"], 2,
  "Son los músculos de la mímica. En la areola, el pezón y el escroto el músculo de la dermis es liso.", 0),
 ("Las crestas epidérmicas en «dientes de sierra» orientan a:", ["Psoriasis", "Liquen", "Melanoma", "Dermatitis seborreica"], 1,
  "En la psoriasis tienen forma de porra o de bota. La profesora lo adelantó para dermatopatología.", 0),
]
CAE = {1: ("Pregunta que hizo la profesora en la clase de piel (diciembre)", 1), 2: ("«Siempre cae»: la clasificación de la glándula sebácea (clase de piel, diciembre)", 2)}
REF = "Histología 1 › Bloque 10 · Piel y anejos cutáneos"
# de las 80 que había, las que piden algo dicho en la clase
EN_CLASE = [98000, 98002, 98003, 98005, 98007, 98009, 98010, 98012, 98015, 98016, 98017, 98018, 98020, 98021, 98022, 98024, 98029, 98035,
            98037, 98042, 98043, 98044, 98045, 98046, 98050, 98052, 98053, 98055, 98056, 98057, 98060, 98062, 98067, 98068, 98078, 98079]
T0 = "🤖 Propuesta por Claude, no dicha en clase."
T1 = "🤖 Pregunta de Claude; lo que pide se dijo en la clase de piel (diciembre)."
EXTRA = {
 98002: " En clase: 25-30 días.", 98003: " En clase: las mitosis suceden de noche, por eso casi nunca se ven en las biopsias.",
 98007: " En clase: aparecen ya en el estrato espinoso y siguen en el granuloso.",
 98043: " En clase: se adelgaza hasta una sola hilera de células en la parte profunda.",
 98052: " En clase: la excepción que hay que recordar son los tubérculos de Montgomery de la areola, que desembocan directamente en la superficie.",
 98079: " En clase los llamó «caras laterales de los dedos».", 98057: " En clase, en la imagen: núcleos más negros = conducto; más claro = adenómero.",
}

def preparar():
    s, m, qs = banco_html()
    P = {q["id"]: q for q in qs}
    n = 0
    for q in qs:
        if q["topic"] == VIEJO:
            q["topic"] = q["topicBase"] = BANCO; n += 1
    s = s[:m.start(1)] + json.dumps(qs, ensure_ascii=False) + s[m.end(1):]
    s = s.replace(json.dumps(VIEJO, ensure_ascii=False), json.dumps(BANCO, ensure_ascii=False))
    open(H, "w", encoding="utf8").write(s)
    pr = []
    for i, (q, o, c, x, k) in zip(IDS, TEST):
        d = {"id": i, "q": q, "options": o, "correct": c, "exp": x, "g": "B"}
        if k: d["cae"] = {"p": CAE[k][0], "c": "", "r": REF, "f": CAE[k][1]}
        pr.append(d)
    co = []
    for i in EN_CLASE:
        e = P[i]["exp"]; assert e.startswith(T0), i
        d = {"id": i, "exp": T1 + e[len(T0):] + EXTRA.get(i, "")}
        if i == 98007: d["q"] = "¿Qué función cumplen los gránulos de Odland (cuerpos laminares) de la epidermis?"
        if i == 98079: d["options"] = ["Palmas, plantas y caras laterales (internas) de los dedos" if "Palmas" in o else o for o in P[i]["options"]]
        co.append(d)
    co.append({"id": 91631, "q": "La capa señalada con la estrella verde, de células cúbicas con mucho REL y capilares, es",
               "exp": "🖼️ Pregunta con imagen. 🔎 En la imagen: folículo con las dos tecas por fuera de la granulosa. La estrella verde, junto a la granulosa, marca la teca interna, de células cúbicas de citoplasma amplio entre las que se ven hematíes de su red capilar. La estrella amarilla, más afuera, marca la teca externa."})
    co.append({"id": 91632, "q": "La capa señalada con la estrella verde tiene receptores para",
               "exp": "🖼️ Pregunta con imagen. 🔎 En la imagen: la teca interna (estrella verde). Sus células tienen receptores de LH y con ella producen andrógenos, que pasan a la granulosa para convertirse en estrógenos."})
    co.append({"id": 91633, "exp": "🖼️ Pregunta con imagen. 🔎 En la imagen: la teca externa (estrella amarilla), la más superficial de las dos. Es sobre todo colágeno en capas concéntricas con alguna célula muscular lisa, sin la función endocrina de la interna."})
    for i in (268, 696, 1619):
        co.append({"id": i, "exp": P[i]["exp"] + " ⚠️ En la clase de piel (diciembre de 2026) la profesora las clasificó como túbulo-alveolares compuestas holocrinas («siempre cae»): esta clave es la del examen antiguo y choca con lo que dice ahora."})
    json.dump({"nota": "21-12-2026 · Piel tras la clase de diciembre: P306-P320, contraste de las 80 (36 se dijeron en clase, ninguna clave cambia), teca interna = estrella verde.",
               "bancos": [{"banco": BANCO, "preguntas": pr}], "correcciones": co, "siglas": {}},
              open(os.path.join(R, "apuntes_extra", "histo21-carga-2026-12-21.json"), "w", encoding="utf8"), ensure_ascii=False, indent=1)
    print("banco renombrado:", n, "| nuevas", len(pr), "| correcciones", len(co))

def leer(f): return json.load(open(os.path.join(E, f), encoding="utf8"))
def escribir(f, d): json.dump(d, open(os.path.join(E, f), "w", encoding="utf8"), ensure_ascii=False, indent=1)

def sala():
    subprocess.check_call([sys.executable, os.path.join(R, "tools", "histo21_piel_aparte_2026-12-07.py"), "--devolver"])
    ind = leer("indice.json"); progs = {g["archivo"]: g for g in ind["programas"]}
    for f in ("programa-total.json", "programa-practico.json", "programa-imagenes3.json"):
        p = leer(f); antes = sum(map(len, p["examenes"]))
        if f == "programa-total.json":
            for k, i in enumerate(IDS):
                p["examenes"][k % len(p["examenes"])].append(i); p["tema"][str(i)] = 26
        else:
            quita = [i for ex in p["examenes"] for i in ex if i in FUERA]
            p["examenes"] = [[i for i in ex if i not in FUERA] for ex in p["examenes"]]
            for i in quita: p["tema"].pop(str(i), None)
            p["fuera"] = list(p.get("fuera") or []) + quita
            p.setdefault("fuera_por_que", {})
            for i in quita: p["fuera_por_que"][str(i)] = "Langerhans o Merkel: la profesora no las pone en las preguntas prácticas (clase de piel, diciembre)"
            print(f, "fuera", quita)
        ahora = sum(map(len, p["examenes"]))
        x = p["intro"]
        x = re.sub(r"; la piel va aparte, en «Piel y sistema tegumentario · bloque aparte», hasta que se dé la clase", "; la piel ha vuelto el 21-12-2026, dada ya la clase", x)
        x = re.sub(r" ?La piel va aparte, en «Piel y sistema tegumentario · bloque aparte», hasta que se dé la clase\.", " La piel ha vuelto el 21-12-2026, dada ya la clase, sin las de identificar Langerhans o Merkel (la profesora no las pone en las prácticas).", x)
        assert "bloque aparte" not in x, f
        x = re.sub(r"^((?:Las|Un cuestionario único con) )\d+", lambda m: m.group(1) + str(ahora), x)
        p["intro"] = x
        if p.get("plan"):
            for k in ("titulo", "intro"):
                p["plan"][k] = re.sub(r"\b(las) \d+ (preguntas|imágenes)", r"\1 %d \2" % ahora, p["plan"][k]) if k == "titulo" else p["plan"][k]
        escribir(f, p)
        g = progs[f]; g["examenes"] = [len(e) for e in p["examenes"]]; g["preguntas"] = ahora
        if g.get("plan") and p.get("plan"): g["plan"] = p["plan"]
        print(f, antes, "→", ahora, g["examenes"])
    escribir("indice.json", ind)
    t = leer("tema-26.json")
    t["bateria"] += [i for i in IDS if i not in t["bateria"]]
    a, b = t["intro"].index("**La clase teórica"), t["intro"].index("Lo que te llevas:")
    t["intro"] = t["intro"][:a] + ("**La clase de piel ya se ha dado** (última práctica de diciembre) y esta unidad está contrastada con ella. Se construyó con las **130 micrografías de la Práctica 12** (la que más imágenes tiene de todas), la práctica antigua de piel, el Atlas y 19 preguntas de exámenes antiguos. **Reglas de la profesora:** «piel fina, cuatro estratos y red de baloncesto; piel gruesa, cinco estratos y capa compacta y gruesa»; la dermis papilar parece pintada con lápiz fino y la reticular con rotulador; en la ecrina, núcleos más negros = conducto y más claro = adenómero; la sebácea es **túbulo-alveolar compuesta holocrina** («siempre cae»); y **no** preguntará células de Langerhans ni de Merkel en las preguntas prácticas (la teoría sí). ") + t["intro"][b:]
    t["pesoPorQue"] = t["pesoPorQue"].replace(" Pendiente de la clase teórica.", " Clase dada en diciembre de 2026.")
    def cambia(o):
        if isinstance(o, dict): return {k: cambia(v) for k, v in o.items()}
        if isinstance(o, list): return [cambia(v) for v in o]
        if isinstance(o, str):
            o = o.replace("**Palmas, plantas** y caras internas de los dedos", "**Palmas, plantas** y caras laterales de los dedos")
            o = o.replace(" ni ninguna pregunta en la plataforma, y la clase está pendiente.", " y en la clase de diciembre no se explicó.").replace(" Cuando llegue la clase se añadirá aquí (matriz, lecho, lúnula, cutícula).", "")
            o = o.replace("- Sebácea «túbulo-acinar» es **falso**; «alveolar/acinar», cierto.", "- Sebácea: en los exámenes antiguos «túbulo-acinar» era **falso** y «alveolar», cierto; en la clase de diciembre la profesora la llamó **túbulo-alveolar compuesta holocrina** («siempre cae»). Para el examen, la suya.")
        return o
    t["secciones"] = cambia(t["secciones"])
    escribir("tema-26.json", t)

(sala if "--sala" in sys.argv else preparar)()
