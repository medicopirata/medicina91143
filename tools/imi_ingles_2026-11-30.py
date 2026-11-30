#!/usr/bin/env python3
"""IMI · preguntas en inglés del 1.er parcial de marzo de 2010 (n.º 61-64 del examen, repetidas en febrero de 2013).
Están dos veces en la plataforma: 97022-97025 (carga de exámenes del 19-11, clave de la plantilla oficial de 2013)
y 98685/98686/98688/98689 (recursos de compañeros, Parte H del 13-11). Dos de las copias de Parte H tenían clave
distinta. Aquí se alinean con la plantilla oficial (se guarda correctAntes) y se añade a las ocho una traducción
al español en la explicación. Idempotente. --prueba solo comprueba."""
import re, json, sys
PRUEBA = '--prueba' in sys.argv
F = 'plataforma_medint.html'
TRAD = {
 (97022, 98688): "Si tiene un paciente con taponamiento cardíaco agudo, ¿qué signos presentará? a) Pulso rápido. b) Pulso paradójico. c) Latido de la punta impalpable. d) Todas falsas. e) Todas ciertas.",
 (97023, 98685): "Las sibilancias suelen ser consecuencia de: a) Obstrucción aguda o crónica al flujo aéreo, por ejemplo asma. b) EPOC. c) Secundarias a una combinación con espasmo del músculo bronquial. d) Son correctas a, b y c. e) Solo son correctas a y b.",
 (97024, 98686): "El edema intersticial se caracteriza por: a) Líneas B de Kerley en la radiografía de tórax. b) El corazón está moderadamente agrandado. c) La salida de líquido al intersticio ocurre cuando la presión capilar supera la presión oncótica del plasma, de 25 mmHg. d) Todas son correctas. e) Solo son correctas a y c.",
 (97025, 98689): "Mujer de 72 años sin enfermedades importantes, con 3 síncopes en 2 semanas y, en los últimos 2 días, disnea y tos con esputo espumoso blanco. Afebril, PA 135/90, sin edemas. Radiografía: borde cardíaco izquierdo prominente en la zona del ventrículo izquierdo, el resto de cavidades normales, edema pulmonar marcado. Colesterol 170 mg/dl. ¿Diagnóstico más probable? a) Fiebre reumática aguda. b) Estenosis mitral. c) Aneurisma aórtico aterosclerótico. d) Estenosis aórtica calcificada. e) Endocarditis infecciosa.",
}
NOTA = "🇬🇧 En el examen de marzo de 2010 (n.º 61-64) y en el de febrero de 2013 estas cuatro preguntas venían en inglés tal cual; se conserva el original. Traducción: "
CLAVES = {
 98686: (3, "La plantilla oficial del 1.er parcial de febrero de 2013 (pregunta 88) da «todas son correctas»: el edema intersticial cardiogénico cursa con líneas B de Kerley, con un corazón moderadamente agrandado (dilatación de cavidades izquierdas) y aparece cuando la presión capilar supera la presión oncótica del plasma (~25 mmHg); las tres frases salen del mismo párrafo del Harrison sobre el edema intersticial.\n\n✏️ Clave corregida con la plantilla oficial del examen (antes «Only correct a and c», la marca del recurso de compañeros). Es la misma pregunta que la 97024."),
 98689: (1, "La plantilla oficial del 1.er parcial de febrero de 2013 (pregunta 89) marca «estenosis mitral», y es también lo que marcó el alumno del examen de 2010: el profesor interpreta el edema agudo de pulmón con esputo espumoso en una mujer mayor, con colesterol normal y sin antecedentes, como la descompensación de una estenosis mitral.\n\n⚠️ Por libro (el caso es de Robbins) la respuesta sería la estenosis aórtica calcificada: síncopes en una anciana con ventrículo izquierdo prominente y el resto de cavidades normales, mientras que la estenosis mitral dilata la aurícula izquierda y respeta el ventrículo. Antes la plataforma marcaba esa opción; en el examen la clave fue «mitral».\n\n✏️ Clave ajustada a la plantilla oficial del examen. Es la misma pregunta que la 97025."),
}
h = open(F, encoding='utf-8').read()
m = re.search(r'const ALL_QUESTIONS = (\[.*?\]);\n', h, re.S)
qs = json.loads(m.group(1)); byid = {q['id']: q for q in qs}
cambios = 0
for ids, trad in TRAD.items():
    for i in ids:
        q = byid[i]
        if i in CLAVES and q['correct'] != CLAVES[i][0]:
            q['correctAntes'] = q['correct']; q['correct'] = CLAVES[i][0]; q['exp'] = CLAVES[i][1]; cambios += 1
            print(f"{i}: clave {q['correctAntes']} → {q['correct']}")
        if NOTA not in q['exp']:
            q['exp'] = q['exp'].rstrip() + "\n\n" + NOTA + trad; cambios += 1
            print(f"{i}: traducción añadida")
print(cambios, 'cambios', '(prueba, no se guarda)' if PRUEBA else '')
if cambios and not PRUEBA:
    s = json.dumps(qs, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/').replace('\u2028', '\\u2028').replace('\u2029', '\\u2029')
    h = h[:m.start(1)] + s + h[m.end(1):]
    open(F, 'w', encoding='utf-8').write(h); print('guardado')
