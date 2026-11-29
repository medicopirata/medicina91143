// Prueba sin navegador de la selección de temas en la sala de estudio (29-11-2026):
// node tools/pruebas/seleccion_temas.js [plataforma.html]  (NODE_PATH=~/auditoria_medint/higiene/node_modules)
// Marca dos temas y un bloque entero, comprueba la barra y lanza las dos sesiones (todas / las que más caen).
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
function marcar(c, v) { c.checked = v; c.dispatchEvent(new w.Event("change", { bubbles: true })); }
(async () => {
  await espera(400);
  const E = w.Estudio, temas = E.indice().temas;
  const home = () => d.getElementById("estudio-home");
  ok(home() && !home().querySelector(".est-selbar"), "sin nada marcado no hay barra");
  const cas = () => home().querySelectorAll('.est-sel[data-sel="tema"]');
  ok(cas().length === temas.length, "una casilla por tema (" + temas.length + ")");
  marcar(cas()[0], true); marcar(cas()[1], true);
  let barra = home().querySelector(".est-selbar");
  ok(barra && /2 temas marcados/.test(barra.textContent), "barra con 2 temas marcados");
  const esp = (temas[0].bateria || 0) + (temas[1].bateria || 0);
  ok(barra && barra.textContent.indexOf("Todas (" + esp + ")") >= 0, "cuenta de todas = " + esp);
  ok(JSON.parse(w.localStorage.getItem(Object.keys(w.localStorage).filter((k) => /_sel$/.test(k))[0])).length === 2, "selección guardada en localStorage");
  // bloque entero
  const bl = home().querySelector('.est-sel[data-sel="bloque"]'), nBl = temas.filter((e) => e.bloque === bl.getAttribute("data-bl")).length;
  marcar(bl, true);
  barra = home().querySelector(".est-selbar");
  const nSel = home().querySelectorAll('.est-sel[data-sel="tema"]:checked').length;
  ok(nSel >= nBl && /temas marcados/.test(barra.textContent) && bl.checked, "marcar el bloque marca sus " + nBl + " temas (marcados: " + nSel + ")");
  marcar(home().querySelector('.est-sel[data-sel="bloque"]'), false);
  ok(home().querySelectorAll('.est-sel[data-sel="tema"]:checked').length === nSel - nBl, "desmarcar el bloque quita solo los suyos");
  marcar(cas()[0], true); marcar(cas()[1], true);
  // lanzar «las que más caen» y «todas»
  const antes = errores.length;
  home().querySelector('[data-est="sel-caen"]') && home().querySelector('[data-est="sel-caen"]').click();
  await espera(300);
  let ses = w.eval("State.session");
  if (home().querySelector('[data-est="sel-caen"]') || ses) ok(ses && ses.mode === "estudio" && ses.questions.length > 0 && ses.questions.length <= esp, "sesión «las que más caen»: " + (ses ? ses.questions.length : 0) + " preguntas");
  w.eval('App.showScreen("home")');
  await espera(100);
  home().querySelector('[data-est="sel-todas"]').click();
  await espera(300);
  ses = w.eval("State.session");
  const ids = new Set(ses ? ses.questions.map((q) => q.id) : []);
  ok(ses && ses.mode === "estudio" && ids.size === ses.questions.length && ses.questions.length <= esp && ses.questions.length > 0, "sesión «todas»: " + (ses ? ses.questions.length : 0) + " preguntas sin repetir");
  w.eval('App.showScreen("home")');
  await espera(100);
  home().querySelector('[data-est="sel-no"]').click();
  ok(!home().querySelector(".est-selbar") && home().querySelectorAll(".est-sel:checked").length === 0, "✖ quita la selección");
  ok(errores.length === antes, errores.length === antes ? "sin avisos" : "avisos: " + errores.slice(antes).join(" | "));
})();
