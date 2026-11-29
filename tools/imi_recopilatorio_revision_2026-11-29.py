#!/usr/bin/env python3
"""IMI, 29-11-2026. Revisión de las 192 preguntas de los bancos «📚 Recursos de compañeros · 1.er parcial» (recopilatorio
del 12-11), pedida por Santi tras ver la del trasudado pleural. Se cruzaron con sus gemelas del resto de la plataforma
(pruebas del campus, exámenes, baterías) y se leyeron una a una. Resultado: una clave cambiada y cinco marcadas dudosas."""
import json, re, sys
H = 'plataforma_medint.html'
CAMBIOS = {
    98568: {"correct": 3, "exp": "El trasudado se produce por desequilibrio de presiones con la pleura sana: aumento de la hidrostática (insuficiencia cardíaca, la causa más frecuente) o descenso de la oncótica (hipoalbuminemia de la cirrosis, del síndrome nefrótico o de la desnutrición). Las cuatro situaciones dan trasudado, así que la respuesta es «todas las anteriores»; la prueba del campus y la batería de respiratorio dan esa misma clave. ⚠️ El recopilatorio del compañero daba la e) (hipoalbuminemia), que deja fuera la insuficiencia cardíaca y haría correctas dos opciones. (Fuente: Recopilatorio IMI; clave corregida el 29-11-2026.)"},
}
DUDOSAS = {
    98582: "partículas finas: el recurso da el movimiento ciliar y el Sisinio asigna las más finas (< 2 µm) al macrófago alveolar",
    98595: "estenosis crónica de una extremidad: la intensidad de la estenosis (Megabatería) y el déficit de riego + dilatación (recurso) son defendibles",
    98554: "muerte súbita en paciente oncológico con dolor torácico y disnea bruscos: el recurso da arritmia maligna, el cuadro apunta a TEP masivo",
    98557: "absceso de pulmón: el recurso da la gingivitis; el Sisinio lo describe como evolución tórpida de una neumonía",
    98532: "lo que describe el enunciado es el lagoftalmos; el recurso lo llama signo de Bell",
}
h = open(H, encoding='utf-8').read()
m = re.search(r'const ALL_QUESTIONS = (\[.*?\]);\n', h, re.S)
qs = json.loads(m.group(1))
n = 0
for q in qs:
    c = CAMBIOS.get(q['id'])
    if c:
        if q['correct'] != c['correct']: q.setdefault('correctAntes', q['correct']); q['correct'] = c['correct']; n += 1
        q['exp'] = c['exp']
    if q['id'] in DUDOSAS and not q.get('dudosa'):
        q['dudosa'] = 1; n += 1
        if '⚠️' not in q.get('exp', ''): q['exp'] = q['exp'].rstrip() + ' ⚠️ ' + DUDOSAS[q['id']] + '.'
if '--prueba' in sys.argv: print('cambiaría', n); sys.exit()
s = json.dumps(qs, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/').replace('\u2028', '\\u2028').replace('\u2029', '\\u2029')
open(H, 'w', encoding='utf-8').write(h[:m.start(1)] + s + h[m.end(1):])
print('cambios', n)
