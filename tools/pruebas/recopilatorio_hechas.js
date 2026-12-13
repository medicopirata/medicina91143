// Recopilatorio de Histología (Santi, 13-12-2026, tarde): el avance cuenta lo HECHO en el recopilatorio,
// también lo de «🎲 Un examen al azar», y no lo respondido antes en otros bancos.
// NODE_PATH=~/auditoria_medint/higiene/node_modules node tools/pruebas/recopilatorio_hechas.js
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
const prog = JSON.parse(fs.readFileSync(path.join(raiz, "estudio/histo21", ARCH), "utf8"));
const todas = [].concat(...prog.examenes), N = todas.length;
const desde = Date.parse("2026-12-13T10:45:56+01:00") / 1000;
const dom = new JSDOM(html, { runScripts: "dangerously", url: "https://medicopirata.github.io/medicina91143/" + pag, pretendToBeVisual: true,
  beforeParse(w) { w.MPSync = { usar() {} }; w.alert = (m) => errores.push("alert: " + m); w.confirm = () => true; w.scrollTo = () => {}; w.Element.prototype.scrollIntoView = () => {};
    // historial: 300 respondidas ANTES del recopilatorio y 250 (un examen al azar) DESPUÉS, 183 bien
    const qs = {};
    todas.slice(0, 300).forEach((id) => { qs[id] = { a: 1, c: 1, h: [[desde - 86400, 1]] }; });
    todas.slice(1000, 1250).forEach((id, k) => { qs[id] = { a: 1, c: k < 183 ? 1 : 0, h: [[desde + 3600, k < 183 ? 1 : 0]] }; });
    w.localStorage.setItem("histo21_study_v1", JSON.stringify({ qs: qs }));
    w.localStorage.setItem("histo21_study_v1_estudio", JSON.stringify({ t: {}, ph: { [ARCH]: todas.slice(1000, 1250).concat([4452, 91268]) }, phIni: { [ARCH]: 1 }, p: { [ARCH]: { azar: [{ t: (desde + 7200) * 1000, n: 250, ok: 183, mal: 67 }] } } }));
    w.fetch = (url) => { const f = path.join(raiz, String(url).split("?")[0]);
      return Promise.resolve(fs.existsSync(f) ? { ok: true, json: () => Promise.resolve(JSON.parse(fs.readFileSync(f, "utf8"))) } : { ok: false, status: 404 }); };
    w.console.warn = (...a) => errores.push(a.join(" ")); w.console.error = (...a) => errores.push(a.join(" ")); } });
const w = dom.window, d = w.document;
function ok(c, m) { if (!c) { console.error("✗ " + m); process.exitCode = 1; } else console.log("✓ " + m); }
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  await espera(900);
  ok(prog.desde === "siempre", "cuenta también lo hecho antes: " + prog.desde);
  // ya rellenado con la marca antigua (1): debe volver a rellenar con «siempre»
  ok(Object.keys(w.eval("State.data.qs")).length >= 550, "historial de prueba cargado");
  w.eval("App.goHome ? App.goHome() : null"); await espera(300);
  const r = w.Estudio.resumen();
  ok(r && r.avance && r.avance.resp === 550 && r.avance.bien === 483, "avance = todo lo respondido del recopilatorio, también antes: " + (r && r.avance ? r.avance.resp + " hechas, " + r.avance.bien + " bien" : "—"));
  const pct = Math.round(550 * 100 / N);
  const sum = d.querySelector("#estudio-home summary");
  ok(sum && sum.textContent.indexOf(pct + "% del recopilatorio hecho (550/" + N + ")") >= 0, "cabecera: " + (sum ? sum.textContent.slice(0, 170) : "—"));
  const fila = d.querySelector(`#estudio-home [data-est="prog"][data-a="${ARCH}"]`);
  ok(fila && /550\/\d+ hechas/.test(fila.textContent) && !/sin empezar/.test(fila.textContent), "fila del recopilatorio: " + (fila ? fila.textContent.trim().slice(0, 200) : "—"));
  fila.click(); await espera(400);
  const pag2 = d.getElementById("estudio-screen").textContent;
  ok(/Llevas 550 de \d+ hechas/.test(pag2), "página del recopilatorio dice lo hecho: " + (pag2.match(/Llevas[^.]*\./) || ["—"])[0]);
  const baz = d.querySelector('[data-acc="pex"][data-i="azar"]');
  ok(baz && /sin hacer/.test(baz.textContent), "botón del azar: " + (baz ? baz.textContent : "—"));
  // el siguiente al azar trae primero lo que aún no ha hecho aquí
  baz.click(); await espera(100);
  const ses = w.eval("State.session.questions.map(q => q.id)"), hechas = new Set(todas.slice(1000, 1250).concat(todas.slice(0, 300)));
  ok(ses.length >= 240 && ses.every((id) => !hechas.has(id)), "el nuevo examen al azar no repite lo ya hecho (" + ses.length + ")");
  // responder una cuenta al momento, sin terminar el examen
  w.eval("App.answer(0)"); await espera(50);
  const r2 = w.Estudio.resumen();
  ok(r2.avance.resp === 551, "una respondida a medias ya cuenta: " + r2.avance.resp);
  ok(!errores.length, errores.length ? "avisos: " + errores.slice(0, 3).join(" | ") : "sin avisos");
})();
