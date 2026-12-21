// Nada vuelve por fecha (Santi, 21-12-2026): node tools/pruebas/sin_repasos_vencidos.js [plataforma.html …]
// Siembra acertadas con el repaso «vencido» hace un mes y 5 falladas, y comprueba que las sesiones
// solo traen nuevas y falladas, que no queda ni el botón ni el texto, y que el historial no se toca.
const fs = require("fs"), path = require("path");
const { JSDOM } = require("jsdom");
const raiz = path.join(__dirname, "..", "..");
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

async function probar(pag) {
  const html = fs.readFileSync(path.join(raiz, pag), "utf8")
    .replace(/<script[^>]*src="(acceso|sync|sia)\.js[^"]*"[^>]*><\/script>/g, "")
    .replace(/<script[^>]*src="https:[^"]*"[^>]*><\/script>/g, "")
    .replace(/<script src="(entrenador|entrenador_ia|plan_examen|estudio|aspecto)\.js[^"]*"><\/script>/g,
             (m, n) => "<script>" + fs.readFileSync(path.join(raiz, n + ".js"), "utf8").replace(/<\/script>/g, "<\\/script>") + "</script>");
  const err = [], mal = [];
  const w = new JSDOM(html, { runScripts: "dangerously", url: "https://medicopirata.github.io/medicina91143/" + pag, pretendToBeVisual: true,
    beforeParse(w) {
      w.MPSync = { usar() {} }; w.alert = (m) => err.push("alert: " + m); w.confirm = () => true; w.scrollTo = () => {};
      w.Element.prototype.scrollIntoView = () => {};
      w.fetch = (u) => { const f = path.join(raiz, String(u).split("?")[0]);
        return Promise.resolve(fs.existsSync(f) ? { ok: true, json: () => Promise.resolve(JSON.parse(fs.readFileSync(f, "utf8"))) } : { ok: false, status: 404 }); };
      w.console.warn = w.console.error = (...a) => err.push(a.join(" "));
    } }).window;
  const d = w.document, ok = (c, m) => { if (!c) mal.push(m); };
  await espera(700);
  w.eval(`(function(){ var t = today(), s = Math.floor(Date.now()/1000) - 40*86400, n = Math.min(300, Math.floor(ALL_QUESTIONS.length / 2));
    window.__ac = new Set(); window.__fa = new Set();
    ALL_QUESTIONS.slice(0, n + 5).forEach(function (q, i) { var bien = i < n ? 1 : 0;
      State.data.qs[q.id] = { a: 1, c: bien, l: bien, iv: 3, ef: 2.5, du: t - 30, h: [[s, bien, 0, 1, 10]] }; (bien ? __ac : __fa).add(q.id); });
    window.__antes = JSON.stringify(State.data.qs);
    App.goHome(); App.updateHomeStats(); if (App.renderInsights) App.renderInsights(); })()`);
  ok(!d.getElementById("btn-due"), "sigue el botón «Repaso vencido»");
  const c = d.body.cloneNode(true); c.querySelectorAll("script,style").forEach((x) => x.remove());
  ok(!/repasos? vencid|preguntas vencid|\d+ vencidas|vencidas ahora|nada vencido/i.test(c.textContent), "quedan textos de repasos vencidos");
  const td = d.getElementById("today-desc").textContent;
  ok(/^\d+ falladas/.test(td), "texto de la sesión de hoy: " + td);
  ok(w.eval("JSON.stringify(State.data.qs) === __antes"), "se ha tocado el historial");
  w.eval("App.startToday()");
  const cuenta = "({n: State.session.questions.length, ac: State.session.questions.filter(q => __ac.has(q.id)).length, fa: State.session.questions.filter(q => __fa.has(q.id)).length})";
  const r = w.eval(cuenta), hayNuevas = w.eval("ALL_QUESTIONS.length - __ac.size - 5") >= 40;
  ok(r.fa >= 3 && (!hayNuevas || r.ac === 0), "sesión de hoy con " + JSON.stringify(r));
  let e = null;
  if (w.Entrenador) {
    w.eval("App.goHome(); Entrenador.empezar()");
    e = w.eval(cuenta);
    ok(!hayNuevas || e.ac <= Math.ceil(e.n * 0.1), "entrenador con " + JSON.stringify(e));
  }
  ok(!err.length, "avisos: " + err.slice(0, 3).join(" | "));
  console.log((mal.length ? "✗ " : "✓ ") + pag + " · hoy " + JSON.stringify(r) + (e ? " · entrenador " + JSON.stringify(e) : "") + (mal.length ? " · " + mal.join("; ") : ""));
  if (mal.length) process.exitCode = 1;
}

(async () => {
  const l = process.argv.slice(2);
  for (const p of l.length ? l : ["plataforma_medint.html"]) await probar(p);
  process.exit();
})();
