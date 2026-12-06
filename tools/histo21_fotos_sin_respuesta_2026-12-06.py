#!/usr/bin/env python3
"""Histología · fotos que dejaban ver la respuesta (06-12-2026, pedido por Santi).
Seis capturas de los cuestionarios de prácticas de Moodle traían debajo la zona «Seleccione una» con la
opción marcada; se recortan (archivo «-recorte.jpg»). El esquema de segmentación/peristaltismo del
Kierszenbaum llevaba los dos nombres impresos; se tapan («-sinrotulos.jpg»). Los originales se quedan.
Se buscaron con OCR (Vision de macOS) sobre las 2.863 fotos de la plataforma: texto de Moodle o al
menos dos opciones de la pregunta escritas en su foto. Cambia img en todas las preguntas que usan esas
fotos. Idempotente."""
import json, re, os
F = "plataforma_histologia2.1.html"
CAMBIO = {"histo21_img/cuestionario-practica-%s.jpg" % k: "histo21_img/cuestionario-practica-%s-recorte.jpg" % k
          for k in ["01_04", "04_04", "04_05", "04_19", "06_14", "07_07"]}
CAMBIO["apuntes_img/histo-b5-e3944566.jpg"] = "apuntes_img/histo-b5-e3944566-sinrotulos.jpg"
h = open(F, encoding="utf-8").read()
m = re.search(r"const ALL_QUESTIONS = (\[.*?\]);\n", h, re.S)
qs = json.loads(m.group(1)); n = []
for q in qs:
    if q.get("img") in CAMBIO:
        assert os.path.exists(CAMBIO[q["img"]]); q["img"] = CAMBIO[q["img"]]; n.append(q["id"])
print("preguntas con foto cambiada:", n)
if n:
    h = h[:m.start(1)] + json.dumps(qs, ensure_ascii=False) + h[m.end(1):]
# otras referencias a esas fotos fuera del banco (programas, temas de la sala)
for viejo, nuevo in CAMBIO.items():
    if viejo in h: print("aviso: sigue citada en el html", viejo)
open(F, "w", encoding="utf-8").write(h)
