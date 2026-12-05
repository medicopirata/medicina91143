#!/usr/bin/env python3
"""Une los archivos de los revisores (scratchpad histo_work/revision/epo_*/correcciones.json) en
apuntes_extra/histo21-revision-2026-12-05-epo.json (para tools/revision_apuntes_2026-12-04.py) y mete los ids de
«quitar» en la lista «fuera» de los programas de la sala (estudio/histo21/programa-total.json y programa-practico.json).
Las «dudosas» se convierten en correcciones con dudosa=1 y un aviso ⚠️ al final de la explicación. Idempotente."""
import glob, json, os, re
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
S = "/private/tmp/claude-501/-Users-santi/413357e9-9d6f-4407-a8b5-46f0af76d970/scratchpad/histo_work/revision"
h = open(os.path.join(R, "plataforma_histologia2.1.html"), encoding="utf-8").read()
i = h.index("const ALL_QUESTIONS = ") + len("const ALL_QUESTIONS = ")
qs = {int(q["id"]): q for q in json.JSONDecoder().raw_decode(h[i:])[0]}
out = {"nota": "Revisión de epónimos y nombres de estructura del 05-12-2026 (tres revisores); Santi: «es de las glándulas de Brunner, corrige y busca más preguntas con este tipo de errores».", "bancos": [], "correcciones": []}
vistos, quitar, errores = {}, {}, []
for f in sorted(glob.glob(os.path.join(S, "epo_*", "correcciones.json"))):
    nom = os.path.basename(os.path.dirname(f)); d = json.load(open(f, encoding="utf-8"))
    n = 0
    for c in d.get("correcciones", []):
        cid = int(c["id"])
        if cid not in qs: errores.append("%s: id %d no existe" % (nom, cid)); continue
        if cid in vistos: errores.append("%s: id %d ya corregido por %s" % (nom, cid, vistos[cid])); continue
        cc = {"id": cid, "por_que": "%s: %s" % (nom, c.get("por_que", ""))}
        for k in ("q", "options", "correct", "exp", "dudosa"):
            if k in c and c[k] not in (None, ""): cc[k] = c[k]
        if c.get("dudosa") is False: cc.pop("dudosa", None); cc["quitar_dudosa"] = True   # la foto resolvió la duda
        ops = cc.get("options", qs[cid]["options"]); corr = cc.get("correct", qs[cid]["correct"])
        n_ops = 2 if len(qs[cid]["options"]) == 2 and "options" not in cc else 4   # V/F reales de Moodle: 2 opciones
        if len(ops) != n_ops or len(set(ops)) != n_ops: errores.append("%s: %d opciones mal" % (nom, cid)); continue
        if not isinstance(corr, int) or not 0 <= corr < n_ops: errores.append("%s: %d clave mal" % (nom, cid)); continue
        if "exp" in cc and len(cc["exp"]) < 60: errores.append("%s: %d explicación corta" % (nom, cid)); continue
        vistos[cid] = nom; out["correcciones"].append(cc); n += 1
    for dd in d.get("dudosas", []):
        cid = int(dd["id"])
        if cid not in qs or cid in vistos: continue
        exp = qs[cid]["exp"].rstrip()
        aviso = "⚠️ Revisión 04-12-2026: " + dd.get("por_que", "clave no confirmada por las fuentes").strip()
        if aviso not in exp: exp += "\n\n" + aviso
        vistos[cid] = nom; out["correcciones"].append({"id": cid, "exp": exp, "dudosa": True, "por_que": nom + ": dudosa"})
    for qq in d.get("quitar", []):
        cid = int(qq["id"])
        if cid in qs: quitar[cid] = "%s: %s" % (nom, qq.get("por_que", ""))
    print("%-18s %3d correcciones, %2d dudosas, %2d quitar" % (nom, n, len(d.get("dudosas", [])), len(d.get("quitar", []))))
if errores: print("\n".join("✗ " + e for e in errores))
json.dump(out, open(os.path.join(R, "apuntes_extra", "histo21-revision-2026-12-05-epo.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
for nom in ("programa-total.json", "programa-practico.json"):
    ruta = os.path.join(R, "estudio", "histo21", nom); p = json.load(open(ruta, encoding="utf-8"))
    es_img = nom.startswith("programa-practico")
    fuera = sorted({int(x) for x in p.get("fuera", [])} | {c for c in quitar if bool(qs[c].get("img")) == es_img})
    p["fuera"] = fuera; p["fuera_por_que"] = {str(c): quitar[c] for c in fuera if c in quitar}
    json.dump(p, open(ruta, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(nom, "fuera:", len(fuera))
print("total correcciones:", len(out["correcciones"]), "| quitar:", len(quitar))
