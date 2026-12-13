#!/usr/bin/env python3
"""Histología (Santi, 13-12-2026): quita de la plataforma
  · las «🤖 Propuesta por Claude, no dicha en clase» (salvo las de piel y tegumentario, que aún no se han dado),
  · las dos cuya explicación dice que la profesora no lo explicó (355, 1079),
  · todas las de dientes (odontogénesis, esmalte, dentina, ameloblastos…).
Nada se borra: las quitadas se guardan enteras en _antiguo/histo21_preguntas_quitadas_2026-12-13.json.
También se quitan sus ids de estudio/histo21/*.json (temas, batería y programas).
Uso: python3 tools/histo21_quitar_2026-12-13.py [--seco]"""
import json, re, sys, os, glob
RAIZ = os.path.join(os.path.dirname(__file__), "..")
PAG = os.path.join(RAIZ, "plataforma_histologia2.1.html")
ARCH = os.path.join(RAIZ, "_antiguo", "histo21_preguntas_quitadas_2026-12-13.json")
PIEL = re.compile(r"Piel|Práctica 12|tegument", re.I)
DIENTE = re.compile(r"\b(diente|dientes|dental|dentari\w*|dentina\w*|dentinal\w*|esmalte|odonto\w*|amelo\w*|cemento(?! impermeable)\w*|periodont\w*|l[ií]nea neonatal|retzius|tomes|pulpa dental|germen dentario)\b", re.I)
NO_DIENTE = {156, 495, 93465}          # vesícula biliar: «esmalte» o «dental» solo como distractor
NO_EXPLICADA = {355, 1079}

def cargar():
    s = open(PAG, encoding="utf-8").read()
    pre = "const ALL_QUESTIONS = "
    i = s.index(pre) + len(pre)
    qs, fin = json.JSONDecoder().raw_decode(s, i)
    return s, i, i + (fin - i), qs

def es_diente(q):
    t = re.sub(r"dientes? de sierra", "", q["q"] + " " + " ".join(q.get("options") or []) + " " + (q.get("exp") or ""), flags=re.I)
    return q["id"] not in NO_DIENTE and bool(DIENTE.search(t))

def motivo(q):
    if (q.get("exp") or "").startswith("🤖 Propuesta por Claude") and not PIEL.search(q.get("topic", "")): return "propuesta por Claude, no dicha en clase"
    if q["id"] in NO_EXPLICADA: return "la profesora no lo explicó"
    if es_diente(q): return "dientes"
    return None

def podar(x, fuera):
    if isinstance(x, list):
        return [podar(y, fuera) for y in x if not (isinstance(y, int) and not isinstance(y, bool) and y in fuera)]
    if isinstance(x, dict):
        return {k: podar(v, fuera) for k, v in x.items() if not (k.isdigit() and int(k) in fuera)}
    return x

if __name__ == "__main__":
    seco = "--seco" in sys.argv
    s, i, f, qs = cargar()
    assert json.dumps(qs, ensure_ascii=False) == s[i:f], "el formato de ALL_QUESTIONS no es el esperado"
    quitadas = [dict(q, motivoQuitada=m) for q in qs for m in [motivo(q)] if m]
    fuera = {q["id"] for q in quitadas}
    from collections import Counter
    print(len(qs), "preguntas;", len(fuera), "fuera:", dict(Counter(q["motivoQuitada"] for q in quitadas)))
    if seco: sys.exit()
    antes = json.load(open(ARCH, encoding="utf-8")) if os.path.exists(ARCH) else []
    ya = {q["id"] for q in antes}
    json.dump(antes + [q for q in quitadas if q["id"] not in ya], open(ARCH, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    s = s[:i] + json.dumps([q for q in qs if q["id"] not in fuera], ensure_ascii=False) + s[f:]
    open(PAG, "w", encoding="utf-8").write(s)
    for fj in sorted(glob.glob(os.path.join(RAIZ, "estudio", "histo21", "*.json"))):
        if fj.endswith(("indice.json", "siglas.json")): continue
        t = open(fj, encoding="utf-8").read(); d = json.loads(t); d2 = podar(d, fuera)
        if d2 != d:
            compacto = json.dumps(d, ensure_ascii=False, separators=(",", ":")) == t.rstrip("\n")
            nuevo = json.dumps(d2, ensure_ascii=False, separators=(",", ":")) if compacto else json.dumps(d2, ensure_ascii=False, indent=1)
            open(fj, "w", encoding="utf-8").write(nuevo + ("\n" if t.endswith("\n") else ""))
            print("  ", os.path.basename(fj))
