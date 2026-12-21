// «🏁 Sesión completa» con falladas pendientes: node tools/pruebas/completa_falladas.js [plataforma.html]
// Siembra 100 falladas y 200 acertadas con la fecha de repaso pasada; responde todo bien y comprueba que la
// sesión trae las falladas (con su tope diario), ninguna acertada antigua, y que termina.
const fs = require("fs"), path = require("path");
const { JSDOM } = require("jsdom");
const raiz = path.join(__dirname, "..", ".."), pag = process.argv[2] || "plataforma_genetica.html";
const html = fs.readFileSync(path.join(raiz, pag), "utf8")
  .replace(/<script[^>]*src="(acceso|sync|sia)\.js[^"]*"[^>]*><\/script>/g, "").replace(/<script[^>]*src="https:[^"]*"[^>]*><\/script>/g, "")
  .replace(/<script src="(entrenador|entrenador_ia|plan_examen|estudio)\.js[^"]*"><\/script>/g,
           (m, n) => "<script>" + fs.readFileSync(path.join(raiz, n + ".js"), "utf8").replace(/<\/script>/g, "<\\/script>") + "</script>");
const err = [];
const w = new JSDOM(html, { runScripts: "dangerously", url: "https://medicopirata.github.io/medicina91143/" + pag, pretendToBeVisual: true,
  beforeParse(w) { w.MPSync = { usar() {} }; w.alert = (m) => err.push("alert: " + m); w.confirm = () => true; w.scrollTo = () => {}; w.Element.prototype.scrollIntoView = () => {};
    w.fetch = (u) => { const f = path.join(raiz, String(u).split("?")[0]);
      return Promise.resolve(fs.existsSync(f) ? { ok: true, json: () => Promise.resolve(JSON.parse(fs.readFileSync(f, "utf8"))) } : { ok: false, status: 404 }); };
    w.console.warn = w.console.error = (...a) => err.push(a.join(" ")); } }).window;
const d = w.document, ok = (c, m) => { if (!c) process.exitCode = 1; console.log((c ? "✓ " : "✗ ") + m); };
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  await espera(700);
  w.eval(`(function(){ var t = today(), s = Math.floor(Date.now()/1000) - 40*86400, l = shuffle(ALL_QUESTIONS.filter(q => effCorrectOrig(q) != null && PlanExamen.factor(q) > 0)).slice(0, 300);
    window.__ac = new Set(); window.__fa = new Set();
    l.forEach(function (q, i) { var b = i < 100 ? 0 : 1; State.data.qs[q.id] = { a: 1, c: b, l: b, iv: 3, ef: 2.5, du: t - 30, h: [[s, b, 0, 1, 10]] }; (b ? __ac : __fa).add(q.id); });
    saveData(); App.goHome(); App.updateHomeStats(); })()`);
  const b = d.getElementById("plan-completa");
  ok(b, "botón: " + (b && b.textContent) + " · " + (b && b.parentNode.querySelector(".sub").textContent.slice(0, 160)));
  b.click(); await espera(30);
  const p0 = w.eval("JSON.stringify(State.session.completa.pend)"), nv = JSON.parse(p0).nuevas, tope = Math.max(60, 2 * nv);
  ok(JSON.parse(p0).fall > 0 && JSON.parse(p0).fall <= tope, "pendiente al empezar: " + p0 + " (tope " + tope + ")");
  console.log("  " + d.getElementById("q-coach").textContent.slice(0, 260));
  let guard = 0;
  while (guard++ < 900) {
    w.eval("App.answer(dispCorrect(State.session.questions[State.session.currentIdx]))");
    if (w.eval("State.session.currentIdx >= State.session.questions.length - 1")) break;
    w.eval("App.nextQ()"); await espera(0);
  }
  const r = w.eval("({n: State.session.questions.length, ac: State.session.questions.filter(q => __ac.has(q.id)).length, fa: State.session.questions.filter(q => __fa.has(q.id)).length, fin: State.session.completa.pend.fin})");
  ok(r.fin, "termina: " + JSON.stringify(r));
  ok(r.fa >= Math.min(tope, JSON.parse(p0).fall) - 3, "trae las falladas que tocaban (" + r.fa + ")");
  ok(r.ac <= 3, "acertadas antiguas: " + r.ac);
  ok(!err.length, "sin avisos " + err.slice(0, 3).join(" | "));
  process.exit();
})();
