// Recopilatorio de Histología (Santi, 13-12-2026): bloques de ≤250 sin repetidas; «solo falladas» y «falladas y marcadas»
// (con las 🔖); el % de avance de la sala es lo respondido del recopilatorio.
// NODE_PATH=~/auditoria_medint/higiene/node_modules node tools/pruebas/recopilatorio_histo21.js
const fs = require("fs"), path = require("path");
const { JSDOM } = require("jsdom");
const raiz = path.join(__dirname, "..", "..");
const pag = "plataforma_histologia2.1.html", ARCH = "programa-recopilatorio.json";
let html = fs.readFileSync(path.join(raiz, pag), "utf8");
html = html.replace(/<script[^>]*src="(acceso|sync)\.js[^"]*"[^>]*><\/script>/g, "")
           .replace(/<script[^>]*src="https:[^"]*"[^>]*><\/script>/g, "")
           .replace(/<script src="(entrenador|entrenador_ia|plan_examen|estudio)\.js[^"]*"><\/script>/g,
                    (m, n) => "<script>" + fs.readFileSync(path.join(raiz, n + ".js"), "utf8").replace(/<\/script>/g, "<\\/script>") + "</script>");
const errores = [];
const prog0 = JSON.parse(fs.readFileSync(path.join(raiz, "estudio/histo21", ARCH), "utf8")), todas0 = [].concat(...prog0.examenes);
const dom = new JSDOM(html, { runScripts: "dangerously", url: "https://medicopirata.github.io/medicina91143/" + pag, pretendToBeVisual: true,
  beforeParse(w) {
    // 400 respondidas del recopilatorio después de publicarlo (1 de cada 4 mal) y 3 marcadas con 🔖
    const t0 = Math.floor(Date.now() / 1000), qs0 = {};
    todas0.slice(0, 400).forEach((id, k) => { qs0[id] = { a: 1, c: k % 4 ? 1 : 0, h: [[t0, k % 4 ? 1 : 0]] }; });
    [todas0[1], todas0[2], todas0[500]].forEach((id) => { qs0[id] = Object.assign(qs0[id] || {}, { m: 1 }); });
    w.localStorage.setItem("histo21_study_v1", JSON.stringify({ qs: qs0 }));
    w.MPSync = { usar() {} }; w.alert = (m) => errores.push("alert: " + m); w.confirm = () => true; w.scrollTo = () => {}; w.Element.prototype.scrollIntoView = () => {};
    w.fetch = (url) => { const f = path.join(raiz, String(url).split("?")[0]);
      return Promise.resolve(fs.existsSync(f) ? { ok: true, json: () => Promise.resolve(JSON.parse(fs.readFileSync(f, "utf8"))) } : { ok: false, status: 404 }); };
    w.console.warn = (...a) => errores.push(a.join(" ")); w.console.error = (...a) => errores.push(a.join(" ")); } });
const w = dom.window, d = w.document;
function ok(c, m) { if (!c) { console.error("✗ " + m); process.exitCode = 1; } else console.log("✓ " + m); }
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  await espera(900);
  const ind = w.Estudio.indice();
  ok(ind.programas[0].archivo === ARCH, "el recopilatorio sale el primero: " + ind.programas[0].titulo);
  const prog = JSON.parse(fs.readFileSync(path.join(raiz, "estudio/histo21", ARCH), "utf8"));
  const todas = [].concat(...prog.examenes);
  ok(new Set(todas).size === todas.length, "sin ids repetidos (" + todas.length + ")");
  ok(prog.examenes.every((e) => e.length <= 250), "bloques de 250 como mucho: " + prog.examenes.length + " de ~" + prog.examenes[0].length);
  const BY = new Map(w.eval("ALL_QUESTIONS").map((q) => [q.id, q]));
  ok(todas.every((i) => BY.has(i)), "todas existen en la plataforma");
  // avance: responde 400 del recopilatorio
  const fall = todas.filter((_, k) => k < 400 && k % 4 === 0);            // 100 falladas
  w.Estudio.abrir && w.dispatchEvent(new w.Event("focus"));
  w.eval("App.updateCounts && App.updateCounts()");
  const pctEsp = Math.round(400 * 100 / todas.length);
  const r = w.Estudio.resumen();
  ok(r && r.avance && r.avance.pct === pctEsp, "resumen: avance " + (r && r.avance ? r.avance.pct : "—") + "% (esperado " + pctEsp + ")");
  const b0 = d.createElement("button"); b0.setAttribute("data-est", "prog"); b0.setAttribute("data-a", ARCH);
  (d.querySelector(`#estudio-home [data-est="prog"][data-a="${ARCH}"]`) || (d.getElementById("estudio-home").appendChild(b0), b0)).click();
  await espera(400);
  const bf = d.querySelector('[data-acc="pex"][data-i="fallsolo"]'), bfm = d.querySelector('[data-acc="pex"][data-i="fall"]');
  ok(!!bf && /\(100\)/.test(bf.textContent), "botón «solo las falladas»: " + (bf ? bf.textContent : "no está"));
  ok(!!bfm && /\(103\b/.test(bfm.textContent), "botón «falladas y marcadas» con las 🔖: " + (bfm ? bfm.textContent : "no está"));
  bf.click(); await espera(100);
  let ses = w.eval("State.session.questions.map(q => q.id)");
  ok(ses.length === 100 && ses.every((id) => fall.includes(id)), "solo falladas lanza " + ses.length);
  // sala: el % de la cabecera es el del recopilatorio
  w.eval("App.goHome ? App.goHome() : null");
  await espera(200);
  const sum = d.querySelector("#estudio-home summary");
  ok(sum && sum.textContent.indexOf(pctEsp + "% del recopilatorio") >= 0, "cabecera de la sala: " + (sum ? sum.textContent.slice(0, 160) : "—"));
  ok(!errores.length, errores.length ? "avisos: " + errores.slice(0, 3).join(" | ") : "sin avisos");
})();
