#!/usr/bin/env python3
"""Quita los «repasos vencidos» del motor de las plataformas (Santi, 21-12-2026: «no es eficiente»).

Ya no vuelve nada por fecha: solo lo nuevo y lo fallado en la última respuesta. El historial
(qs.h, qs.du…) no se toca. Se puede pasar otra vez: si ya está hecho, no cambia nada.
Uso: python3 tools/quitar_repasos_vencidos.py [plataforma.html …]
"""
import glob, os, re, sys
RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")

# (patrón, sustitución, obligatorio)
CAMBIOS = [
    (r"      <button class=\"mode-btn\" id=\"btn-due\".*?</button>\n", "", True),
    (r"// ¿Toca repasarla hoy\?[^\n]*\n", "", False),
    (r"function isDue\(s\) \{[^\n]*\n", "", True),
    (r"    // Repetición espaciada: cuántas tocan hoy y cuántas están sin empezar\n", "    // Cuántas falladas quedan por arreglar y cuántas están sin empezar\n", False),
    (r"let due = 0, fresh = 0;", "let fall = 0, fresh = 0;", True),
    (r"if \(isDue\(s\)\) due\+\+;", "if (isFailed(s)) fall++;", True),
    (r"State\.due = due; ", "State.fall = fall; ", True),
    (r"\$\{due\} vencidas · ", "${fall} falladas · ", True),
    (r"    document\.getElementById\('due-desc'\)\.textContent = due\n.*?;\n", "", True),
    (r"    document\.getElementById\('btn-due'\)[^\n]*\n", "", True),
    (r"    \} else if \(mode === 'due'\) \{\n[^\n]*\n", "", True),
    (r"  // Sesión del día: 60 % vencidas[^\n]*\n", "  // Sesión del día: 40 % falladas en el último intento y el resto nuevas; lo ya acertado solo rellena\n", False),
    (r"    const due = shuffle\(ALL_QUESTIONS\.filter\(q => isDue\(qs\[q\.id\]\)\)\);\n    const failed = [^\n]*\n",
     "    const failed = shuffle(ALL_QUESTIONS.filter(q => isFailed(qs[q.id])));\n", True),
    (r"    let pool = take\(due, Math\.round\(limit \* 0\.6\)\)\n[^\n]*\n[^\n]*\n",
     "    const rest = shuffle(ALL_QUESTIONS.filter(q => { const s = qs[q.id]; return !isFailed(s) && !isNew(s); }));\n"
     "    let pool = take(failed, Math.round(limit * 0.4));\n    pool = pool.concat(take(fresh, limit - pool.length));\n", True),
    (r"of \[due, failed, fresh\]", "of [failed, fresh, rest]", True),
    # tarjetas
    (r"const due = shuffle\(ALL_QUESTIONS\.filter\(q => isDue\(qs\[q\.id\]\)\)\);", "const failed = shuffle(ALL_QUESTIONS.filter(q => isFailed(qs[q.id])));", False),
    (r"return !isDue\(s\) && !isNew\(s\);", "return !isFailed(s) && !isNew(s);", False),
    (r"due\.concat\(fresh, rest\)", "failed.concat(fresh, rest)", False),
    # estadísticas
    (r"    todo\.push\(due\n.*?\);\n",
     "    todo.push(fall\n      ? `❌ Tienes <strong>${fall}</strong> preguntas falladas por arreglar: empieza por «Solo falladas».`\n"
     "      : `❌ Ninguna fallada pendiente. Buen momento para ${fresh ? `<strong>${fresh.toLocaleString('es')}</strong> preguntas nuevas` : 'un simulacro'}.`);\n", False),
    (r"\{ n: String\(due\), l: 'Vencidas ahora mismo'", "{ n: String(fall), l: 'Falladas por arreglar'", False),
]

def main():
    fs = sys.argv[1:] or sorted(glob.glob(os.path.join(RAIZ, "plataforma_*.html")))
    n = 0
    for f in fs:
        s = open(f, encoding="utf-8", newline="").read()
        if "function isDue(" not in s: continue
        o = s
        for pat, sus, oblig in CAMBIOS:
            s, k = re.subn(pat, lambda m: sus, s, flags=re.S if ".*?" in pat else 0)
            if oblig and not k: sys.exit("%s: no aparece %r" % (f, pat))
        queda = re.findall(r"isDue|btn-due|due-desc|\bdue\b|[Vv]encidas ahora|mode === 'due'", s)
        if queda: sys.exit("%s: queda %r" % (f, queda))
        if len(o) - len(s) > 2500 or len(s) > len(o): sys.exit("%s: cambio de tamaño raro (%d)" % (f, len(o) - len(s)))
        open(f, "w", encoding="utf-8", newline="").write(s); n += 1
    print("plataformas cambiadas:", n)

main()
