#!/usr/bin/env python3
"""Revisión de claves de IMI (07-12-2026), pedida por Santi: «muchas preguntas tienen claves de corrección
diferentes». Alcance: repaso rápido 80/20, plan del 1.er parcial y bancos de examen marcados (1705 preguntas).
Lee apuntes_extra/medint-revision-claves-2026-12-07.json (lista de {id, clave_actual, clave_propuesta,
seguridad, motivo, fuente, origen}) y aplica:
- origen «oficial» (plantilla de la cátedra) o «campus» (corrección de Moodle): la clave NO se toca; se anota
  la discrepancia en la explicación y se marca dudosa;
- origen «alumnos» o «propia»: se pone nuestra clave (guardando correctAntes), se anota la incidencia; si la
  seguridad es media, además dudosa;
- misma clave propuesta (pregunta ambigua): dudosa y nota;
- las copias exactas (mismo enunciado y mismas opciones) en cualquier banco se igualan a la decisión (las
  oficiales o del campus solo reciben la nota).
Idempotente: las notas llevan la marca «(revisión 07-12-2026)» y no se repiten.
"""
import json, os, re, sys, unicodedata
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
H = os.path.join(R, "plataforma_medint.html")
J = os.path.join(R, "apuntes_extra", "medint-revision-claves-2026-12-07.json")
MARCA = "(revisión 07-12-2026)"
L = "abcdefgh"
PRUEBA = "--prueba" in sys.argv


def norma(t):
    t = unicodedata.normalize("NFKD", (t or "").lower())
    t = "".join(c for c in t if not unicodedata.combining(c))
    return re.sub(r"\W+", " ", t).strip()


def origen(t):
    if "plantilla oficial" in t: return "oficial"
    if t.startswith("💻") or "(Moodle)" in t: return "campus"
    if t.startswith("Apuntes:") or t.startswith("Bloque "): return "propia"
    return "alumnos"


def firma(q):
    return norma(q["q"]) + "~" + "|".join(sorted(norma(o) for o in q["options"]))


def nota(q, txt):
    if MARCA in q["exp"]:  # quita solo la nota de esta revisión, no las anteriores
        q["exp"] = "\n\n⚠️ ".join(t for t in q["exp"].split("\n\n⚠️ ") if MARCA not in t)
    q["exp"] = q["exp"].rstrip() + "\n\n⚠️ " + txt


def main():
    s = open(H, encoding="utf-8").read()
    m = re.search(r"const ALL_QUESTIONS = (\[.*?\]);\n", s, re.S)
    qs = json.loads(m.group(1))
    B = {q["id"]: q for q in qs}
    por_firma = {}
    for q in qs:
        por_firma.setdefault(firma(q), []).append(q)
    X = json.load(open(J, encoding="utf-8"))
    cuenta = {"cambiada": 0, "discrepancia": 0, "dudosa": 0, "copias": 0}
    hechas = set()
    for r in X:
        q = B.get(r["id"])
        if not q:
            print("id inexistente", r["id"]); continue
        o = origen(q["topic"])
        ia, ip = L.index(r["clave_actual"]), L.index(r["clave_propuesta"])
        if ia >= len(q["options"]) or ip >= len(q["options"]):
            print("letra fuera de rango", r["id"]); continue
        if q["correct"] != ia and not (q.get("correctAntes") is not None and MARCA in q["exp"]):
            print("la clave ya no es la que vio el revisor", r["id"]); continue
        txt_p = q["options"][ip]
        motivo = r["motivo"].strip().rstrip(".") + "."
        if ip == ia:
            nota(q, "Pregunta dudosa %s: %s" % (MARCA, motivo)); q["dudosa"] = 1; cuenta["dudosa"] += 1
            grupo = [q]
        elif o in ("oficial", "campus"):
            quien = "la plantilla oficial" if o == "oficial" else "la corrección del campus"
            nota(q, "Discrepancia %s: aquí se deja la clave de %s («%s»), que es la que puntúa. Nuestra lectura sería «%s»: %s"
                 % (MARCA, quien, q["options"][ia], txt_p, motivo))
            q["dudosa"] = 1; cuenta["discrepancia"] += 1
            grupo = [q]
        else:
            if "correctAntes" not in q: q["correctAntes"] = q["correct"]
            antes = q["options"][q["correctAntes"]]
            q["correct"] = ip
            de = "la corrección de alumnos" if o == "alumnos" else "nuestra versión anterior"
            nota(q, "Incidencia %s: %s daba «%s»; se marca «%s»: %s" % (MARCA, de, antes, txt_p, motivo))
            if r.get("seguridad") == "media": q["dudosa"] = 1
            cuenta["cambiada"] += 1
            grupo = [q]
        hechas.add(q["id"])
        # copias exactas en otros bancos
        if ip != ia and o not in ("oficial", "campus"):
            for c in por_firma[firma(q)]:
                if c["id"] == q["id"] or c["id"] in hechas: continue
                oc = origen(c["topic"])
                k = next(i for i, op in enumerate(c["options"]) if norma(op) == norma(txt_p))
                if c["correct"] == k: continue
                if oc in ("oficial", "campus"):
                    nota(c, "Discrepancia %s: se deja la clave oficial («%s»); en la copia de los apuntes revisada se marca «%s»: %s"
                         % (MARCA, c["options"][c["correct"]], txt_p, motivo)); c["dudosa"] = 1
                else:
                    if "correctAntes" not in c: c["correctAntes"] = c["correct"]
                    antes = c["options"][c["correctAntes"]]
                    c["correct"] = k
                    nota(c, "Incidencia %s: esta copia daba «%s»; se iguala a la revisada «%s»: %s" % (MARCA, antes, txt_p, motivo))
                hechas.add(c["id"]); cuenta["copias"] += 1
    for q in qs:
        assert 0 <= q["correct"] < len(q["options"])
    print(cuenta)
    if PRUEBA: return
    s = s[:m.start(1)] + json.dumps(qs, ensure_ascii=False) + s[m.end(1):]
    open(H, "w", encoding="utf-8").write(s)


main()
