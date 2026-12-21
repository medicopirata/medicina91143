// Prueba sin navegador de la batería por bloques y prácticas de Histología (07-12-2026):
// botón en la portada (primero de «🔁 Repasar») y en la sala (junto a «Hoy te conviene repasar»),
// pantalla con los grupos, «⏭️ Seguir» (40 que faltan, en orden), «❌ Falladas», copias (alias) y #bateria.
// NODE_PATH=~/auditoria_medint/higiene/node_modules node tools/pruebas/bateria_bloques.js
const { JSDOM } = require("jsdom"), fs = require("fs"), path = require("path");
const raiz = path.join(__dirname, "..", ".."), pag = "plataforma_histologia2.1.html";
let html = fs.readFileSync(path.join(raiz, pag), "utf8")
  .replace(/<script[^>]*src="(acceso|sync)\.js[^"]*"[^>]*><\/script>/g, "")
  .replace(/<script[^>]*src="https:[^"]*"[^>]*><\/script>/g, "")
  .replace(/<script src="(entrenador|entrenador_ia|plan_examen|estudio|aspecto)\.js[^"]*"><\/script>/g,
    (m, n) => "<script>" + fs.readFileSync(path.join(raiz, n + ".js"), "utf8").replace(/<\/script>/g, "<\\/script>") + "</script>");
const err = [];
const dom = new JSDOM(html, { runScripts: "dangerously", url: "https://medicopirata.github.io/medicina91143/" + pag, pretendToBeVisual: true,
  beforeParse(w) { w.MPSync = { usar() {} }; w.alert = m => err.push("alert " + m); w.confirm = () => true; w.scrollTo = () => {}; w.Element.prototype.scrollIntoView = () => {};
    w.fetch = u => { const f = path.join(raiz, String(u).split("?")[0]); return Promise.resolve(fs.existsSync(f) ? { ok: true, json: () => Promise.resolve(JSON.parse(fs.readFileSync(f, "utf8"))) } : { ok: false, status: 404 }); };
    w.console.error = (...a) => err.push(a.join(" ")); } });
const w = dom.window, d = w.document;
const ok = (c, m) => { console.log((c ? "✓ " : "✗ ") + m); if (!c) process.exitCode = 1; };
const t = ms => new Promise(r => setTimeout(r, ms));
const bat = JSON.parse(fs.readFileSync(path.join(raiz, "estudio/histo21/bateria.json"), "utf8"));
(async () => {
  await t(2500);
  const A = w.eval("App");
  const total = bat.partes.reduce((a, p) => a + p.grupos.reduce((b, g) => b + g.ids.length, 0), 0);
  const ids = [].concat(...bat.partes.map(p => [].concat(...p.grupos.map(g => g.ids))));
  ok(new Set(ids).size === ids.length, "sin repetidas: " + ids.length + " ids distintos");
  ok(ids.every(id => w.eval("BY_ID.has(" + id + ")")), "todas las preguntas existen en la plataforma");
  // portada: primero del grupo Repasar
  const bt = d.getElementById("btn-bloqprac");
  ok(bt && d.getElementById("bloqprac-desc").textContent.indexOf(total + " preguntas") === 0, "botón en la portada: " + (bt && bt.textContent.slice(0, 120)));
  const due = d.getElementById("btn-spaced");
  ok(bt && due && +bt.style.order < +due.style.order && +bt.style.order > +d.querySelector(".mode-grupo[data-g=repasar]").style.order, "va el primero de «🔁 Repasar» (order " + (bt && bt.style.order) + " < " + (due && due.style.order) + ")");
  // sala: junto al cuadro de repasos
  const sb = d.querySelector('#estudio-home [data-est="bp"]');
  ok(sb && sb.nextElementSibling && sb.nextElementSibling.classList.contains("est-hoy"), "botón en la sala justo encima de «Hoy te conviene repasar»: " + (sb && sb.textContent.slice(0, 90)));
  sb.click(); await t(100);
  const filas = d.querySelectorAll("#estudio-screen .est-pex");
  ok(filas.length === 22, "22 grupos en pantalla (10 bloques + 12 prácticas): " + filas.length);
  // Seguir en la práctica 1
  d.querySelector('#estudio-screen [data-acc="bp"][data-p="1"][data-g="0"][data-v="sig"]').click(); await t(100);
  let s = w.eval("State.session"), g = bat.partes[1].grupos[0];
  ok(s && s.questions.length === 40 && s.questions.every((q, i) => q.id === g.ids[i]), "«Seguir» lanza las 40 primeras de la práctica 1, en orden");
  const q0 = s.questions[0], mal = [0, 1, 2, 3].find(i => i !== w.eval("dispCorrect(State.session.questions[0])"));
  A.answer(mal); A.nextQ();
  A.answer(w.eval("dispCorrect(State.session.questions[1])"));
  A.saveSession(); A.finishQuiz(); await t(50);
  ok(d.getElementById("est-bp-volver"), "al acabar sale «Volver a la batería»");
  d.getElementById("est-bp-volver").click(); await t(100);
  const fl = d.querySelector('#estudio-screen [data-acc="bp"][data-p="1"][data-g="0"][data-v="fall"]');
  ok(fl && /Falladas \(1\)/.test(fl.textContent), "la práctica 1 cuenta 1 fallada");
  const sg = d.querySelector('#estudio-screen .est-pex [data-acc="bp"][data-p="1"][data-g="0"][data-v="sig"]');
  ok(sg && /Seguir \(40\)/.test(sg.textContent), "y ya dice «Seguir»: " + (sg && sg.textContent));
  sg.click(); await t(50); s = w.eval("State.session");
  ok(s.questions[0].id === g.ids[2], "«Seguir» continúa por la 3.ª (las dos hechas ya no salen)");
  w.eval('App.showScreen("home")'); await t(50);
  w.eval("Estudio.bateriaBP()"); await t(100);
  d.querySelector('#estudio-screen [data-acc="bp"][data-p="1"][data-g="0"][data-v="fall"]').click(); await t(50);
  s = w.eval("State.session");
  ok(s.questions.length === 1 && s.questions[0].id === q0.id, "«Falladas» lanza la que fallé");
  // alias: una respondida como copia (quitada por repetida) cuenta como hecha
  const gi = bat.partes[0].grupos.findIndex(x => x.alias && Object.keys(x.alias).length), gA = bat.partes[0].grupos[gi], k = Object.keys(gA.alias)[0];
  const faltan = () => +(/faltan (\d+)/.exec(d.querySelectorAll("#estudio-screen .est-pex-lista")[0].children[gi].textContent) || [])[1];
  w.eval('App.showScreen("home")'); await t(50); w.eval("Estudio.bateriaBP()"); await t(100);
  const f0 = faltan();
  w.eval(`State.data.qs[${gA.alias[k][0]}] = {a:1, c:1, l:1, h:[[Math.floor(Date.now()/1000), 1, 0, 1]]}`);
  w.eval('App.showScreen("home")'); await t(50); w.eval("Estudio.bateriaBP()"); await t(100);
  ok(faltan() === f0 - 1, "responder una copia de " + k + " cuenta como hecha en «" + gA.n + "»: faltan " + f0 + " → " + faltan());
  // portada: chips de seguir
  w.eval('App.showScreen("home"); App.updateHomeStats()'); await t(50);
  const chips = d.querySelectorAll("#bloqprac-sub [data-bpp]");
  ok(chips.length === 2, "dos accesos rápidos en la portada: " + [...chips].map(c => c.textContent).join(" | "));
  chips[0].click(); await t(50); s = w.eval("State.session");
  ok(s && s.questions.length === 40, "el acceso «⏭️ Bloque…» lanza 40");
  ok(!err.length, err.length ? "avisos: " + err.join(" | ") : "sin errores");
  process.exit();
})();
