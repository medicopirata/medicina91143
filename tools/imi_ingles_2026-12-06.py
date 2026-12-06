#!/usr/bin/env python3
"""IMI · las preguntas que seguían en inglés pasan al español en el enunciado y las opciones (06-12-2026).
El 30-11 (tools/imi_ingles_2026-11-30.py) solo se añadió la traducción en la explicación y Santi seguía
viendo la pregunta en inglés al contestar. Ahora se invierte: español delante, el original inglés en la
explicación. Afecta a las 8 del 1.er parcial de marzo de 2010 y a las 5 del cuestionario del vídeo JoVE de
exploración mamaria. Las claves no cambian. Idempotente. --prueba solo comprueba."""
import re, json, sys
PRUEBA = '--prueba' in sys.argv
F = 'plataforma_medint.html'
TAP = ("Si tiene un paciente con taponamiento cardíaco agudo, ¿qué signos presentará?",
       ["Pulso rápido.", "Pulso paradójico.", "Latido de la punta impalpable.", "Todas son falsas.", "Todas son correctas."])
SIB = ("Las sibilancias suelen ser consecuencia de:",
       ["Obstrucción aguda o crónica al flujo aéreo, por ejemplo, asma.", "EPOC.",
        "Secundarias a una combinación con espasmo del músculo bronquial.", "Son correctas a, b y c.", "Solo son correctas a y b."])
EDE = ("El edema intersticial se caracteriza por:",
       ["Líneas B de Kerley en la radiografía de tórax.", "El corazón está moderadamente agrandado.",
        "La salida de líquido al intersticio ocurre cuando la presión capilar supera la presión oncótica del plasma, de 25 mmHg.",
        "Todas son correctas.", "Solo son correctas a y c."])
OPC = ["Fiebre reumática aguda.", "Estenosis mitral.", "Aneurisma aórtico aterosclerótico.", "Estenosis aórtica calcificada.", "Endocarditis infecciosa."]
T = {
 97022: TAP, 98688: TAP, 97023: SIB, 98685: SIB, 97024: EDE, 98686: EDE,
 97025: ("Mujer de 72 años sin enfermedades importantes a lo largo de su vida. Ha tenido 3 episodios de síncope en las últimas 2 semanas. "
         "En los últimos 2 días ha desarrollado disnea y tos con esputo blanco espumoso. En la exploración está afebril, con PA 135/90 mmHg "
         "y sin edemas periféricos. La radiografía de tórax muestra un borde cardíaco izquierdo prominente en la región del ventrículo izquierdo, "
         "sin que el resto de cavidades parezcan prominentes, y edema pulmonar marcado. Colesterol total 170 mg/dl. ¿Cuál es el diagnóstico más probable?", OPC),
 98689: ("Mujer de 72 años sin enfermedades importantes, con 3 síncopes en 2 semanas y, en los últimos 2 días, disnea y tos con esputo blanco espumoso. "
         "PA 135/90; radiografía de tórax: ventrículo izquierdo prominente y edema pulmonar marcado; colesterol 170 mg/dl. ¿Cuál es el diagnóstico más probable?", OPC),
 6766: ("Para palpar el tejido mamario, la paciente debe colocarse inicialmente…",
        ["…en decúbito supino con una almohada bajo las rodillas", "…de pie e inclinada hacia delante", "…sentada", "…en decúbito lateral"]),
 6767: ("¿Dónde se localiza la cola de Spence?",
        ["En el cuadrante inferointerno de la mama", "En el cuadrante superoexterno de la mama", "En el surco submamario", "Justo detrás de la areola"]),
 6768: ("Para explorar la parte inferior de la cola de Spence…",
        ["…se comprime el pezón entre dos dedos", "…se percute la pared torácica lateral", "…se mueven los dedos como un limpiaparabrisas", "…se pide a la paciente que levante los dos brazos"]),
 6769: ("¿Qué parte de la mano se usa para explorar el tejido mamario?",
        ["Los pulpejos de los dedos", "El dorso de la mano", "La punta de los dedos", "El borde cubital de la mano"]),
 6770: ("Al explorar el tejido mamario en movimiento…",
        ["…la paciente debe permanecer en decúbito supino", "…el tejido debe estar fijo a la pared torácica", "…un espejo ayuda a ver el tejido de la cara inferior", "…la retracción de la piel es un hallazgo normal"]),
}
NOTA_VIEJA = re.compile(r"\n*🇬🇧 En el examen de marzo de 2010.*$", re.S)
h = open(F, encoding='utf-8').read()
m = re.search(r'const ALL_QUESTIONS = (\[.*?\]);\n', h, re.S)
qs = json.loads(m.group(1)); byid = {q['id']: q for q in qs}
n = 0
for i, (q_es, ops_es) in T.items():
    q = byid[i]
    if q['q'] == q_es:
        continue
    assert len(ops_es) == len(q['options']), i
    orig = q['q'] + " " + " ".join("%s) %s" % ("abcde"[k], o) for k, o in enumerate(q['options']))
    donde = ("En el examen (marzo de 2010, n.º 61-64, y febrero de 2013) venía en inglés"
             if i > 90000 else "El cuestionario del vídeo JoVE venía en inglés")
    q['exp'] = NOTA_VIEJA.sub("", q['exp']).rstrip() + "\n\n🇬🇧 " + donde + "; aquí va traducida. Original: " + orig
    q['q'], q['options'] = q_es, ops_es
    n += 1
print("traducidas:", n)
if not PRUEBA and n:
    open(F, 'w', encoding='utf-8').write(h[:m.start(1)] + json.dumps(qs, ensure_ascii=False) + h[m.end(1):])
