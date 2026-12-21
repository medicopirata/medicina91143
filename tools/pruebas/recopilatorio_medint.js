// IMI (Santi, 13-12-2026): el repaso del 1.er parcial mide el avance de la sala, los 20 exámenes de 100
// se unen de dos en dos (10 de ~200, sin perder los intentos hechos) y el examen al azar es de 200.
// NODE_PATH=~/auditoria_medint/higiene/node_modules node tools/pruebas/recopilatorio_medint.js
const fs = require("fs"), path = require("path");
const { JSDOM } = require("jsdom");
const raiz = path.join(__dirname, "..", "..");
const pag = "plataforma_medint.html", ARCH = "programa-p1.json";
let html = fs.readFileSync(path.join(raiz, pag), "utf8");
html = html.replace(/<script[^>]*src="(acceso|sync)\.js[^"]*"[^>]*><\/script>/g, "")
           .replace(/<script[^>]*src="https:[^"]*"[^>]*><\/script>/g, "")
           .replace(/<script src="(entrenador|entrenador_ia|plan_examen|estudio)\.js[^"]*"><\/script>/g,
                    (m, n) => "<script>" + fs.readFileSync(path.join(raiz, n + ".js"), "utf8").replace(/<\/script>/g, "<\\/script>") + "</script>");
const errores = [];
const prog = JSON.parse(fs.readFileSync(path.join(raiz, "estudio/medint", ARCH), "utf8"));
const todas = [].concat(...prog.examenes);
const t0 = Date.parse("2026-11-30T16:00:00Z");
const dom = new JSDOM(html, { runScripts: "dangerously", url: "https://medicopirata.github.io/medicina91143/" + pag, pretendToBeVisual: true,
  beforeParse(w) { w.MPSync = { usar() {} }; w.alert = (m) => errores.push("alert: " + m); w.confirm = () => true; w.scrollTo = () => {}; w.Element.prototype.scrollIntoView = () => {};
    // intentos como los de Santi: los 8 primeros exámenes de 100 (uno de ellos dos veces) y respuestas desde el 30-11
    const p = {};
    for (let i = 0; i < 8; i++) p[i] = [{ t: t0 + i * 864e5, n: 100, ok: 70 + i, mal: 30 - i }];
    p[1].push({ t: t0 + 20 * 864e5, n: 100, ok: 95, mal: 5 });
    p.fall = [{ t: t0 + 9 * 864e5, n: 50, ok: 30, mal: 20 }];
    w.localStorage.setItem("medint_study_v1_estudio", JSON.stringify({ t: {}, p: { [ARCH]: p } }));
    const qs = {};
    todas.slice(0, 700).forEach((id, k) => { qs[id] = { a: 1, c: 1, h: [[Math.floor(t0 / 1000) + 3600, k % 5 ? 1 : 0]] }; });
    todas.slice(700, 800).forEach((id) => { qs[id] = { a: 1, c: 1, h: [[Math.floor(t0 / 1000) - 30 * 86400, 1]] }; });   // de antes del repaso
    w.localStorage.setItem("medint_study_v1", JSON.stringify({ qs: qs }));
    w.fetch = (url) => { const f = path.join(raiz, String(url).split("?")[0]);
      return Promise.resolve(fs.existsSync(f) ? { ok: true, json: () => Promise.resolve(JSON.parse(fs.readFileSync(f, "utf8"))) } : { ok: false, status: 404 }); };
    w.console.warn = (...a) => errores.push(a.join(" ")); w.console.error = (...a) => errores.push(a.join(" ")); } });
const w = dom.window, d = w.document;
function ok(c, m) { if (!c) { console.error("✗ " + m); process.exitCode = 1; } else console.log("✓ " + m); }
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  await espera(900);
  ok(prog.examenes.length === 10 && prog.examenes.every((e, i) => e.length >= 195 && e.length <= 225 || (i === 9 && e.length === 286)), "10 exámenes de ~200 (el 10 con las 47 de las lecciones del campus, 16-12, y las 21 de la 23B y la L6, 21-12): " + prog.examenes.map((e) => e.length).join(","));
  ok(new Set(todas).size === todas.length && todas.length === 2109, "las mismas " + todas.length + " preguntas, sin repetidas");
  ok(prog.tam === 200 && prog.avance && prog.unidos && prog.unidos.por === 2, "tam 200, avance y unidos de dos en dos");
  const ind = w.Estudio.indice();
  ok(ind.avance === ARCH && ind.programas[0].archivo === ARCH, "el índice mide el avance con el repaso del 1.er parcial");
  w.eval("App.goHome ? App.goHome() : null"); await espera(300);
  const r = w.Estudio.resumen();
  ok(r && r.avance && r.avance.resp === 700, "avance = lo hecho desde el primer examen: " + (r && r.avance ? r.avance.resp + "/" + r.avance.n : "—"));
  const sum = d.querySelector("#estudio-home summary");
  ok(sum && /33% del recopilatorio hecho \(700\/2109\)/.test(sum.textContent), "cabecera: " + (sum ? sum.textContent.slice(0, 170) : "—"));
  const fila = d.querySelector(`#estudio-home [data-est="prog"][data-a="${ARCH}"]`);
  ok(fila && /700\/2109 hechas/.test(fila.textContent) && /4\/10 exámenes/.test(fila.textContent), "fila: " + (fila ? fila.textContent.trim().slice(0, 220) : "—"));
  fila.click(); await espera(400);
  const pan = d.getElementById("estudio-screen");
  const ex = [...pan.querySelectorAll(".est-pex")].map((e) => e.textContent);
  ok(ex.length === 10, "la página enseña 10 exámenes");
  ok(/Examen 1\b.*Último \([^)]*\): 141\/200/.test(ex[0]), "examen 1 = los antiguos 1 y 2 sumados: " + (ex[0] || "").slice(0, 90));
  ok(/Examen 2\b.*Último \([^)]*\): 145\/200/.test(ex[1]), "examen 2 = antiguos 3 y 4: " + (ex[1] || "").slice(0, 90));
  ok(/Examen 4\b.*Último/.test(ex[3]) && !/Último/.test(ex[4]), "hechos los 4 primeros, el 5 sin hacer");
  ok(/sig/.test(pan.querySelectorAll(".est-pex")[4].className), "le toca el examen 5");
  const est = JSON.parse(w.localStorage.getItem("medint_study_v1_estudio") || "{}");
  ok(est.pAntes && est.pAntes[ARCH] && est.pAntes[ARCH]["1"].length === 2, "los intentos de los 20 antiguos se guardan aparte");
  ok(est.p[ARCH].fall && est.p[ARCH].fall.length === 1, "el intento de «falladas» se conserva");
  const baz = pan.querySelector('[data-acc="pex"][data-i="azar"]');
  ok(baz && /al azar de 200/.test(baz.textContent), "botón: " + (baz ? baz.textContent : "—"));
  baz.click(); await espera(100);
  ok(w.eval("State.session.questions.length") === 200, "el examen al azar trae 200");
  ok(!errores.length, errores.length ? "avisos: " + errores.slice(0, 3).join(" | ") : "sin avisos");
})();
