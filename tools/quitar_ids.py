#!/usr/bin/env python3
"""Quita preguntas de una plataforma por id, sin renumerar las demás.

Los ids no se tocan (el historial de Santi va por id); TOPIC_COUNTS se
recalcula para los bancos afectados. Se guarda una copia de lo quitado en
~/Oficina/descargas/<fecha>/quitadas_<plataforma>.json (fuera del repo, que es
público; regla 3: nada se borra sin rastro).

Uso:  python3 tools/quitar_ids.py plataforma_x.html <id> [<id> ...]
"""
import collections, datetime, json, os, re, sys

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def main(ruta, ids):
    s = open(ruta, encoding="utf-8").read()
    mq = re.search(r"^const ALL_QUESTIONS = (\[.*?\]);$", s, re.M | re.S)
    qs = json.loads(mq.group(1))
    fuera = [q for q in qs if q["id"] in ids]
    if len(fuera) != len(ids):
        raise SystemExit("ids que no existen: %s" % sorted(ids - {q["id"] for q in fuera}))
    qs = [q for q in qs if q["id"] not in ids]
    mt = re.search(r"^const TOPIC_COUNTS = (\{.*?\});$", s, re.M | re.S)
    tc = json.loads(mt.group(1))
    cuenta = collections.Counter(q.get("topicBase") or q["topic"] for q in qs)
    for q in fuera:
        b = q.get("topicBase") or q["topic"]
        if b in tc:
            if cuenta[b]: tc[b] = cuenta[b]
            else: del tc[b]
    s = s[:mq.start(1)] + json.dumps(qs, ensure_ascii=False) + s[mq.end(1):]
    mt = re.search(r"^const TOPIC_COUNTS = (\{.*?\});$", s, re.M | re.S)
    s = s[:mt.start(1)] + json.dumps(tc, ensure_ascii=False) + s[mt.end(1):]
    open(ruta, "w", encoding="utf-8").write(s)
    d = os.path.expanduser("~/Oficina/descargas/%s" % datetime.date.today().isoformat())
    os.makedirs(d, exist_ok=True)
    copia = os.path.join(d, "quitadas_%s.json" % os.path.basename(ruta).replace(".html", ""))
    previas = json.load(open(copia, encoding="utf-8")) if os.path.exists(copia) else []
    json.dump(previas + fuera, open(copia, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("%s: quitadas %d (%s)" % (os.path.basename(ruta), len(fuera), ", ".join(str(q["id"]) for q in fuera)))


if __name__ == "__main__":
    if len(sys.argv) < 3: raise SystemExit(__doc__)
    main(sys.argv[1], {int(x) for x in sys.argv[2:]})
