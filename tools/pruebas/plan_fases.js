// Prueba sin navegador del plan por fases de un programa de repaso (29-11-2026):
// node tools/pruebas/plan_fases.js [plataforma.html]  (NODE_PATH=~/auditoria_medint/higiene/node_modules)
// Comprueba el panel de las tres fases, el simulacro con la penalización real, el aviso de
// «fuera del plan» y que el siguiente examen del programa se lanza sin aviso.
const fs = require("fs"), path = require("path");
const { JSDOM } = require("jsdom");
const raiz = path.join(__dirname, "..", "..");
const pag = process.argv[2] || "plataforma_medint.html";
let html = fs.readFileSync(path.join(raiz, pag), "utf8");
html = html.replace(/<script[^>]*src="(acceso|sync)\.js[^"]*"[^>]*><\/script>/g, "")
           .replace(/<script[^>]*src="https:[^"]*"[^>]*><\/script>/g, "")
           .replace(/<script src="(entrenador|entrenador_ia|plan_examen|estudio)\.js[^"]*"><\/script>/g,
                    (m, n) => "<script>" + fs.readFileSync(path.join(raiz, n + ".js"), "utf8").replace(/<\/script>/g, "<\\/script>") + "</script>");
const errores = [];
const dom = new JSDOM(html, { runScripts: "dangerously", url: "https://medicopirata.github.io/medicina91143/" + pag, pretendToBeVisual: true,
  beforeParse(w) { w.MPSync = { usar() {} }; w.alert = (m) => errores.push("alert: " + m); w.confirm = () => true; w.scrollTo = () => {}; w.Element.prototype.scrollIntoView = () => {};
    w.fetch = (url) => { const f = path.join(raiz, String(url).split("?")[0]);
      return Promise.resolve(fs.existsSync(f) ? { ok: true, json: () => Promise.resolve(JSON.parse(fs.readFileSync(f, "utf8"))) } : { ok: false, status: 404 }); };
    w.console.warn = (...a) => errores.push(a.join(" ")); w.console.error = (...a) => errores.push(a.join(" ")); } });
const w = dom.window, d = w.document;
function ok(c, m) { if (!c) { console.error("✗ " + m); process.exitCode = 1; } else console.log("✓ " + m); }
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  await espera(700);
  const E = w.Estudio, idx = E.indice();
  const g = ((idx && idx.programas) || []).filter((x) => x.plan)[0];
  if (!g) { console.log("· " + pag + " no tiene ningún programa con plan; nada que probar"); return; }
  const prog = JSON.parse(fs.readFileSync(path.join(raiz, "estudio", pag.replace(/^plataforma_(.*)\.html$/, "$1").replace("histologia2.1", "histo21").replace("anatomia3", "anat3"), g.archivo), "utf8"));
  const ids = new Set([].concat(...prog.examenes));
  const sc = prog.plan.simulacro;
  const home = () => d.getElementById("estudio-home");
  const panel = () => home() && home().querySelector(".est-plan");
  ok(panel(), "la portada de la sala tiene el panel del plan");
  ok(panel() && panel().querySelectorAll(".est-fase").length === 3, "tres fases");
  ok(panel() && panel().textContent.indexOf(String(ids.size)) >= 0 && panel().textContent.indexOf("/" + prog.examenes.length) >= 0, "cobertura: " + ids.size + " preguntas y " + prog.examenes.length + " exámenes");
  ok(panel() && /\d+ días/.test(panel().textContent), "días hasta el examen");

  // Simulacro con la penalización real
  const antes = errores.length;
  panel().querySelector('[data-plan="sim"]').click();
  await espera(300);
  let ses = w.eval("State.session");
  ok(ses && ses.exam && ses.penaliza && ses.endsAt > Date.now(), "simulacro: modo examen, con penalización y con tiempo");
  ok(ses && ses.questions.length === sc.n, "simulacro de " + sc.n + " preguntas (" + (ses ? ses.questions.length : 0) + ")");
  ok(ses && ses.questions.every((q) => ids.has(q.id)), "todas las del simulacro están en el programa");
  ok(!d.getElementById("est-fuera"), "el simulacro no dispara el aviso de fuera del plan");
  // Se responde bien la primera, mal la segunda y el resto en blanco
  w.eval("(function(){var s=State.session;var q0=s.questions[0],q1=s.questions[1];s.answers[q0.id]={chosen:0,wasCorrect:true};s.correct=1;s.answers[q1.id]={chosen:0,wasCorrect:false};s.wrong=1;})()");
  w.eval("App.finishQuiz()");
  await espera(200);
  const datos = E._datos();
  const sims = (datos.p[g.archivo] || {}).sim || [];
  ok(sims.length === 1 && sims[0].n === sc.n && sims[0].ok === 1 && sims[0].mal === 1, "el simulacro queda apuntado en el plan (" + JSON.stringify(sims[0] || null) + ")");
  const resEx = d.getElementById("res-exam");
  ok(resEx && /netos/.test(resEx.textContent) && resEx.textContent.indexOf((1 - 1 / sc.pen).toFixed(2).replace(/\.?0+$/, "").replace(".", ",")) >= 0, "la pantalla de resultados enseña la nota neta del parcial: " + (resEx ? resEx.textContent.replace(/\s+/g, " ").slice(0, 160) : ""));
  ok(d.getElementById("est-prog-volver"), "botón para volver al plan");
  w.eval('App.showScreen("home")');
  await espera(100);
  ok(panel() && /1 simulacro/.test(panel().textContent), "el panel cuenta el simulacro hecho");

  // Una sesión fuera del programa avisa; una del programa, no
  w.eval("App.beginSession(ALL_QUESTIONS.filter(function(q){return !" + JSON.stringify([...ids]) + ".includes(q.id)}).slice(0,30),'topic')");
  await espera(150);
  ses = w.eval("State.session");
  const aviso = d.getElementById("est-fuera");
  ok(ses && aviso && /fuera del plan/i.test(aviso.textContent) && /30 de 30/.test(aviso.textContent), "aviso de fuera del plan con la cuenta (30 de 30)");
  aviso && aviso.querySelector('[data-fuera="x"]').click();
  ok(!d.getElementById("est-fuera"), "«Seguir igual» quita el aviso");
  w.eval("App.clearSession ? App.clearSession() : (State.session = null)");
  w.eval('App.showScreen("home")');
  await espera(100);
  panel().querySelector('[data-plan="sig"]').click();
  await espera(300);
  ses = w.eval("State.session");
  ok(ses && !ses.exam && ses.questions.length === prog.examenes[0].length && ses.questions.every((q) => ids.has(q.id)), "«Siguiente examen» lanza el examen 1 del programa (" + (ses ? ses.questions.length : 0) + " preguntas)");
  ok(!d.getElementById("est-fuera"), "sin aviso al hacer el programa");
  ok(errores.length === antes, errores.length === antes ? "sin avisos de consola" : "avisos: " + errores.slice(antes).join(" | "));
})();
