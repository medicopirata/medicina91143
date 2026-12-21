#!/usr/bin/env python3
"""Histología Especial II: 10 claves corregidas según el documento de Wuolah (OK de Santi, 21-12-2026).

Fuente: trabajos de clase de 2024 (8 preguntas) y 1.er parcial / final de junio de 2011 (6 y 107).
Guarda la versión anterior en apuntes_extra/histoesp2-claves-2026-12-21.json. Idempotente.
"""
import json, os, re
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
H = os.path.join(R, "plataforma_histoesp2.html")
J = os.path.join(R, "apuntes_extra", "histoesp2-claves-2026-12-21.json")
# id: (texto con el que empieza la opción correcta, explicación)
C = {
 6: ("La cicatrización conjuntiva", "La glía forma la cicatriz glial (gliosis); la cicatriz conjuntiva perivascular es cosa de los fibroblastos. Sí recapta neurotransmisores, regula el medio iónico (sobre todo el extracelular, captando potasio) y produce lactato a partir de glucosa."),
 50: ("Hay una lesión en el asta anterior", "Es la clave del trabajo: el daño del asta anterior afecta a la motoneurona inferior y paraliza la musculatura de ese segmento. Las opciones de las raíces están al revés: la dorsal lleva fibras aferentes y la ventral, eferentes."),
 57: ("Giro fusiforme", "El giro fusiforme, en la cara inferior del lóbulo temporal, es el área clásica del reconocimiento de caras."),
 107: ("la existencia de una fase endocrina", "El tirocito hace las dos cosas: una fase exocrina, en la que vierte tiroglobulina al coloide, y una endocrina, en la que la recupera, la degrada en el lisosoma y libera T3 y T4 a la sangre. Sí hay control hipofisario: la TSH estimula el proceso."),
 119: ("Por la disminución de los niveles de estrógenos", "Sin estrógenos aumenta la actividad osteoclástica y la pérdida de masa ósea se acelera en los primeros años tras la menopausia."),
 120: ("El enanismo hipofisario", "Es la clave del trabajo. El déficit de GH en el niño da enanismo hipofisario; en el adulto, aumento de grasa visceral, pérdida de masa muscular y ósea y dislipemia. Ojo: también puede dar hipoglucemia, sobre todo en el niño pequeño, pero la opción que dan por buena es la del enanismo."),
 151: ("La exposición a luz brillante", "La luz brillante, a la hora adecuada, ayuda a resincronizar el reloj interno. La crono-dieta no son fármacos: consiste en ajustar los horarios de las comidas."),
 154: ("En comparación al DTI", "Los tiempos de escaneo del HARDI son mayores que los del DTI, porque mide muchas más direcciones de difusión. El resto es cierto: se basa en la relación entre la microestructura del tejido y la dirección de la difusión del agua."),
 155: ("Con las prótesis es imposible", "Es la falsa: las prótesis con retroalimentación sensorial permiten una prensión fina, como coger un huevo sin romperlo."),
 156: ("consiste en una asociación sensorial entre colores y sonido", "La sinestesia grafema-color asocia letras y números con colores, y se cita como el tipo más frecuente. La que asocia sonidos y colores es otra, la cromestesia."),
}
s = open(H, encoding="utf8").read()
m = re.search(r"const ALL_QUESTIONS = (\[.*?\]);\n", s, re.S)
qs = json.loads(m.group(1))
antes = json.load(open(J, encoding="utf8"))["antes"] if os.path.exists(J) else {}
for q in qs:
    if q["id"] not in C:
        continue
    ini, exp = C[q["id"]]
    k = [i for i, o in enumerate(q["options"]) if o.startswith(ini)]
    assert len(k) == 1, q["id"]
    antes.setdefault(str(q["id"]), {"correct": q["correct"], "exp": q["exp"], "options": list(q["options"])})
    if q["id"] == 107:
        q["options"] = [re.sub(r" PARATIROIDES$", "", o) for o in q["options"]]
    q["correct"], q["exp"] = k[0], exp
    print(q["id"], "→", q["options"][k[0]])
assert len(antes) == len(C)
s = s[:m.start(1)] + json.dumps(qs, ensure_ascii=False) + s[m.end(1):]
open(H, "w", encoding="utf8").write(s)
json.dump({"nota": "Claves corregidas según el documento de Wuolah; OK de Santi el 21-12-2026.", "antes": antes},
          open(J, "w", encoding="utf8"), ensure_ascii=False, indent=1)
