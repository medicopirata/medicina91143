#!/usr/bin/env python3
"""Doc Liendre: una plataforma APARTE por asignatura con las preguntas de docliendre.com, por temas. Santi, 08-12-2026.

«Saca las preguntas pero no las mezcles con las que tenemos: crea una batería aparte por temas.»
Daniel Serrano Grosso (autor de Doc Liendre) y Santi se dieron permiso mutuo para usar las
preguntas del otro el 08-12-2026.

- Lee los temas públicos (contenido/22/<asignatura>/temaNN.js, JSON dentro de JS) bajados a <origen>,
  con sus imágenes en <origen>/<asignatura>/img/.
- Una plataforma nueva por asignatura (tools/crear_plataforma.py, plantilla Genética), un banco por tema
  («Tema 07 · Telencéfalo»). No toca las plataformas ni los bancos que ya hay.
- Explicación: la de Doc Liendre + «por qué no» de cada opción falsa + crédito de la imagen + origen.
- Imágenes a docliendre_img/<clave>/.
Uso: python3 tools/docliendre_cargar_2026-12-08.py <origen>
"""
import json, os, glob, shutil, subprocess, sys, tempfile

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASIG = [  # carpeta de Doc Liendre, clave, título, emoji
    ("anatomia-humana-3", "dlanat3", "Anatomía 3 · Doc Liendre", "🧠"),
    ("fisiologia-humana-1", "dlfisio1", "Fisiología I · Doc Liendre", "🫀"),
    ("histologia-especial-1", "dlhisto1", "Histología Esp. I · Doc Liendre", "🔬"),
    ("tecnicas-diagnostico-anatomicas", "dltecdiag", "Técnicas Diagnósticas · Doc Liendre", "🩻"),
]
LETRAS = "ABCDE"


def datos(ruta):
    t = open(ruta, encoding="utf8").read()
    return json.loads(t[t.index("{"):t.rindex("}") + 1])


def explicacion(q):
    partes = [q["explicacion"].strip()]
    pqn = [(LETRAS[j], q["ops"][j], r) for j, r in enumerate(q.get("por_que_no") or []) if r and j != q["ok"]]
    if pqn:
        partes.append("Por qué no: " + " ".join("%s) %s" % (l, r.strip()) for l, _, r in pqn))
    if q.get("imagen", {}).get("credito"):
        partes.append("Imagen: " + q["imagen"]["credito"] + ".")
    partes.append("Fuente: Doc Liendre (Daniel Serrano)" + (" · estilo examen" if q.get("estilo") == "examen" else "") + ".")
    return "\n\n".join(partes)


def main():
    if len(sys.argv) != 2: raise SystemExit(__doc__)
    origen = sys.argv[1]
    for carpeta, clave, titulo, emoji in ASIG:
        destino = os.path.join(RAIZ, "plataforma_%s.html" % clave)
        if os.path.exists(destino): raise SystemExit("ya existe %s (no se pisa)" % destino)
        dimg = os.path.join(RAIZ, "docliendre_img", clave)
        os.makedirs(dimg, exist_ok=True)
        qs, temas = [], 0
        for f in sorted(glob.glob(os.path.join(origen, carpeta, "tema*.js"))):
            d = datos(f)
            temas += 1
            banco = "Tema %02d · %s" % (d["n"], d["titulo"])
            for q in d.get("test", []):
                p = {"id": len(qs) + 1, "topicBase": banco, "q": q["q"].strip(), "options": [o.strip() for o in q["ops"]],
                     "correct": q["ok"], "exp": explicacion(q)}
                if q.get("imagen"):
                    src = os.path.join(origen, carpeta, q["imagen"]["src"])
                    nombre = os.path.basename(src)
                    shutil.copyfile(src, os.path.join(dimg, nombre))
                    p["img"] = "docliendre_img/%s/%s" % (clave, nombre)
                qs.append(p)
        with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False, encoding="utf8") as fh:
            json.dump(qs, fh, ensure_ascii=False)
        subprocess.run([sys.executable, os.path.join(RAIZ, "tools", "crear_plataforma.py"), clave, titulo, emoji, fh.name], check=True)
        os.unlink(fh.name)
        print("  %s: %d preguntas, %d temas, %d con imagen" % (clave, len(qs), temas, sum(1 for q in qs if q.get("img"))))


main()
