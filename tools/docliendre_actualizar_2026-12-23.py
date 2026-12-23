#!/usr/bin/env python3
"""Doc Liendre: añade las preguntas NUEVAS a las plataformas aparte que ya existen (Santi, 23-12-2026).

Las plataformas de Doc Liendre se crearon el 08-12 con tools/docliendre_cargar_2026-12-08.py.
Daniel ha ampliado los temas; regenerar cambiaría los ids y se perdería el historial de Santi.
Este script solo AÑADE al final de ALL_QUESTIONS:
- una pregunta ya está si coincide el enunciado y las opciones (normalizados), en cualquier banco;
- el banco es el que ya existe con el mismo «Tema NN», o uno nuevo «Tema NN · <título>»;
- ids nuevos desde max+1; TOPIC_COUNTS se suma;
- imágenes a docliendre_img/<clave>/ (si ya hay un archivo con ese nombre y es distinto, se guarda con sufijo).
Uso: python3 tools/docliendre_actualizar_2026-12-23.py <origen> <carpeta-doc-liendre> <clave> [...]
"""
import collections, filecmp, glob, json, os, re, shutil, sys, unicodedata

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(RAIZ, "tools"))
import importlib.util
_spec = importlib.util.spec_from_file_location("dlc", os.path.join(RAIZ, "tools", "docliendre_cargar_2026-12-08.py"))
_src = open(_spec.origin, encoding="utf8").read().replace("\nmain()\n", "\n")
_mod = {"__file__": _spec.origin}
exec(compile(_src, _spec.origin, "exec"), _mod)
explicacion, datos = _mod["explicacion"], _mod["datos"]


def norma(s):
    s = unicodedata.normalize("NFKD", (s or "").lower())
    s = "".join(c for c in s if not unicodedata.combining(c))
    return re.sub(r"\s+", " ", s).strip()


def clave_q(q, ops):
    return (norma(q), tuple(norma(o) for o in ops))


def actualizar(origen, carpeta, clave):
    ruta = os.path.join(RAIZ, "plataforma_%s.html" % clave)
    s = open(ruta, encoding="utf-8").read()
    mq = re.search(r"^const ALL_QUESTIONS = (\[.*?\]);$", s, re.M | re.S)
    qs = json.loads(mq.group(1))
    ya = {clave_q(q["q"], q["options"]) for q in qs}
    bancos = {}
    for q in qs:
        m = re.match(r"Tema (\d+) ", q["topic"])
        if m: bancos.setdefault(int(m.group(1)), q["topic"])
    sig = max(q["id"] for q in qs) + 1
    dimg = os.path.join(RAIZ, "docliendre_img", clave)
    os.makedirs(dimg, exist_ok=True)
    nuevas = []
    for f in sorted(glob.glob(os.path.join(origen, carpeta, "tema*.js"))):
        d = datos(f)
        banco = bancos.get(d["n"]) or "Tema %02d · %s" % (d["n"], d["titulo"])
        for q in d.get("test", []):
            ops = [o.strip() for o in q["ops"]]
            k = clave_q(q["q"].strip(), ops)
            if k in ya: continue
            if not (isinstance(q["ok"], int) and 0 <= q["ok"] < len(ops)): sys.exit("clave fuera de rango: " + q["q"][:70])
            if len(set(map(norma, ops))) != len(ops): continue  # opciones repetidas: no se carga
            ya.add(k)
            p = {"id": sig, "topic": banco, "topicBase": banco, "fileId": sig, "q": q["q"].strip(),
                 "options": ops, "correct": q["ok"], "exp": explicacion(q)}
            if q.get("imagen"):
                src = os.path.join(origen, carpeta, q["imagen"]["src"].lstrip("./"))
                nombre = os.path.basename(src)
                dest = os.path.join(dimg, nombre)
                if os.path.exists(dest) and not filecmp.cmp(src, dest, shallow=False):
                    base, ext = os.path.splitext(nombre); nombre = base + "-v2" + ext
                    dest = os.path.join(dimg, nombre)
                if not os.path.exists(dest): shutil.copyfile(src, dest)
                p["img"] = "docliendre_img/%s/%s" % (clave, nombre)
            nuevas.append(p); sig += 1
    qs += nuevas
    mc = re.search(r"^const TOPIC_COUNTS = (\{.*?\});$", s, re.M | re.S)
    tc = json.loads(mc.group(1))
    for q in nuevas: tc[q["topic"]] = tc.get(q["topic"], 0) + 1
    s = s[:mq.start(1)] + json.dumps(qs, ensure_ascii=False) + s[mq.end(1):]
    mc = re.search(r"^const TOPIC_COUNTS = (\{.*?\});$", s, re.M | re.S)
    s = s[:mc.start(1)] + json.dumps(tc, ensure_ascii=False) + s[mc.end(1):]
    open(ruta, "w", encoding="utf-8").write(s)
    con_img = sum(1 for q in nuevas if q.get("img"))
    print("%s: %d → %d (+%d, %d con imagen; ids %s)" % (clave, len(qs) - len(nuevas), len(qs), len(nuevas), con_img,
          "%d-%d" % (nuevas[0]["id"], nuevas[-1]["id"]) if nuevas else "—"))


if __name__ == "__main__":
    a = sys.argv[1:]
    if len(a) < 3 or len(a) % 2 == 0: sys.exit(__doc__)
    for i in range(1, len(a), 2): actualizar(a[0], a[i], a[i + 1])
