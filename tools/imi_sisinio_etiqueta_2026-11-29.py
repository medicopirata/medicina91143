#!/usr/bin/env python3
"""IMI, 29-11-2026. Las 360 preguntas de autoevaluación del Sisinio (bancos «Apuntes: Sisinio cap. N …»)
llevaban la etiqueta «🎓 Dicha en clase», que es falsa: son del libro, no de las clases. Santi creyó que
se habían colado clases de Anatomía y de Histología en IMI (Brown-Séquard, zonas del centro germinal).
Aquí se les pone la etiqueta «📗 Autoevaluación del Sisinio (libro), no dicha en clase.» (sustituyendo
la antigua o delante de la explicación si no tenían ninguna). Idempotente."""
import json, re, sys
H = 'plataforma_medint.html'
ET_VIEJA = '🎓 Dicha en clase.'
ET_NUEVA = '📗 Autoevaluación del Sisinio (libro), no dicha en clase.'
h = open(H, encoding='utf-8').read()
m = re.search(r'const ALL_QUESTIONS = (\[.*?\]);\n', h, re.S)
qs = json.loads(m.group(1))
camb = 0
for q in qs:
    if not q.get('topic', '').startswith('Apuntes: Sisinio cap.'):
        continue
    e = q.get('exp', '')
    if e.startswith(ET_NUEVA):
        continue
    if e.startswith(ET_VIEJA):
        e = ET_NUEVA + e[len(ET_VIEJA):]
    else:
        e = ET_NUEVA + ' ' + e.lstrip()
    q['exp'] = e; camb += 1
if '--prueba' in sys.argv:
    print('cambiaría', camb); sys.exit()
s = json.dumps(qs, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/').replace('\u2028', '\\u2028').replace('\u2029', '\\u2029')
h = h[:m.start(1)] + s + h[m.end(1):]
open(H, 'w', encoding='utf-8').write(h)
print('cambiadas', camb, 'de', len(qs))
