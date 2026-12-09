#!/usr/bin/env python3
"""Revisión de claves dudosas (09-12-2026), pedida por Santi: «corrige, sobre todo con las presentaciones del
profesor, y de genética sí». Lee apuntes_extra/claves-profesor-2026-12-09.json:
[{plataforma, id, tipo: "cambio"|"nota", correct?, q?, exp?, nota?, dudosa?, fuente?}]
- cambio: pone la clave nueva (guarda correctAntes), el enunciado si viene y la explicación nueva.
- nota: no toca la clave; añade la nota «⚠️ …» a la explicación (y dudosa si se indica).
Guarda el antes/después en apuntes_extra/claves-profesor-2026-12-09-antes-despues.json.
Idempotente: las notas llevan «(revisión 09-12-2026)» y no se repiten. Uso: [--prueba]
"""
import json, os, re, sys
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
J = os.path.join(R, "apuntes_extra", "claves-profesor-2026-12-09.json")
S = os.path.join(R, "apuntes_extra", "claves-profesor-2026-12-09-antes-despues.json")
PLAT = {"medint": "plataforma_medint.html", "genetica": "plataforma_genetica.html"}
MARCA = "revisión 09-12-2026"
PRUEBA = "--prueba" in sys.argv


def main():
    X = json.load(open(J, encoding="utf-8"))
    registro = json.load(open(S, encoding="utf-8")) if os.path.exists(S) else []
    ya = {(r["plataforma"], r["id"]) for r in registro}
    for clave, archivo in PLAT.items():
        H = os.path.join(R, archivo)
        s = open(H, encoding="utf-8").read()
        m = re.search(r"const ALL_QUESTIONS = (\[.*?\]);\n", s, re.S)
        qs = json.loads(m.group(1)); B = {q["id"]: q for q in qs}
        for r in [r for r in X if r["plataforma"] == clave]:
            q = B[r["id"]]
            if MARCA in q["exp"]:
                continue
            antes = {"q": q["q"], "correct": q["correct"], "respuesta": q["options"][q["correct"]], "exp": q["exp"]}
            if r["tipo"] == "cambio":
                if "correctAntes" not in q or q["correctAntes"] == r["correct"]:
                    q["correctAntes"] = q["correct"]
                q["correct"] = r["correct"]
                if r.get("q"):
                    q["q"] = r["q"]
                q["exp"] = r["exp"]
            else:
                q["exp"] = q["exp"].rstrip() + "\n\n⚠️ " + r["nota"]
            if r.get("dudosa"):
                q["dudosa"] = 1
            despues = {"q": q["q"], "correct": q["correct"], "respuesta": q["options"][q["correct"]], "exp": q["exp"]}
            if (clave, r["id"]) not in ya:
                registro.append({"plataforma": clave, "id": r["id"], "tipo": r["tipo"], "fuente": r.get("fuente", ""),
                                 "antes": antes, "despues": despues})
            print(clave, r["id"], r["tipo"], "«%s» → «%s»" % (antes["respuesta"][:40], despues["respuesta"][:40]))
        for q in qs:
            assert 0 <= q["correct"] < len(q["options"])
        if not PRUEBA:
            s = s[:m.start(1)] + json.dumps(qs, ensure_ascii=False) + s[m.end(1):]
            open(H, "w", encoding="utf-8").write(s)
    if not PRUEBA:
        json.dump(registro, open(S, "w", encoding="utf-8"), ensure_ascii=False, indent=1)


main()
