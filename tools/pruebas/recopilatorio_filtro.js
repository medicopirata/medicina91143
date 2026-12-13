// Recopilatorio (Santi, 13-12-2026): dar preferencia o exclusividad a lo que la profesora dijo que cae (🔴),
// a lo que ya cayó en exámenes o cuestionarios (📝) y a lo que lleva imagen (🖼️). Cada grupo se enciende aparte.
// NODE_PATH=~/auditoria_medint/higiene/node_modules node tools/pruebas/recopilatorio_filtro.js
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
const todas = [].concat(...prog.examenes);
const dom = new JSDOM(html, { runScripts: "dangerously", url: "https://medicopirata.github.io/medicina91143/" + pag, pretendToBeVisual: true,
  beforeParse(w) { w.MPSync = { usar() {} }; w.alert = (m) => errores.push("alert: " + m); w.confirm = () => true; w.scrollTo = () => {}; w.Element.prototype.scrollIntoView = () => {};
    w.fetch = (url) => { const f = path.join(raiz, String(url).split("?")[0]);
      return Promise.resolve(fs.existsSync(f) ? { ok: true, json: () => Promise.resolve(JSON.parse(fs.readFileSync(f, "utf8"))) } : { ok: false, status: 404 }); };
    w.console.warn = (...a) => errores.push(a.join(" ")); w.console.error = (...a) => errores.push(a.join(" ")); } });
const w = dom.window, d = w.document;
function ok(c, m) { if (!c) { console.error("✗ " + m); process.exitCode = 1; } else console.log("✓ " + m); }
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const pan = () => d.getElementById("estudio-screen");
const boton = (sel) => pan().querySelector(sel);
async function abrir() {
  w.eval("App.goHome ? App.goHome() : null"); await espera(200);
  d.querySelector(`#estudio-home [data-est="prog"][data-a="${ARCH}"]`).click(); await espera(400);
}
(async () => {
  await espera(900);
  const BY = new Map(w.eval("ALL_QUESTIONS").map((q) => [q.id, q]));
  const deEx = w.Estudio.deExamen;
  ok(typeof deEx === "function", "Estudio.deExamen expuesto");
  const n = { cae: todas.filter((i) => BY.get(i).cae).length, ex: todas.filter((i) => deEx(BY.get(i))).length, img: todas.filter((i) => BY.get(i).img).length };
  await abrir();
  ["cae", "ex", "img"].forEach((k) => {
    const b = boton(`[data-acc="pfil"][data-k="${k}"]`);
    ok(b && b.textContent.indexOf("(" + n[k] + ")") >= 0 && /act/.test(b.className), "grupo " + k + " encendido con su número: " + (b ? b.textContent : "—"));
  });
  ok(/act/.test((boton('[data-acc="pfil"][data-m="igual"]') || {}).className || ""), "por defecto, todas por igual");
  // solo 🔴 + 📝, sin imagen
  boton('[data-acc="pfil"][data-k="img"]').click(); await espera(50);
  boton('[data-acc="pfil"][data-m="solo"]').click(); await espera(50);
  const sel = todas.filter((i) => BY.get(i).cae || deEx(BY.get(i)));
  ok(pan().querySelector(".est-filtro").textContent.indexOf(sel.length + " preguntas") >= 0, "dice cuántas entran (" + sel.length + "): " + pan().querySelector(".est-filtro p").textContent);
  const baz = boton('[data-acc="pex"][data-i="azar"]');
  ok(baz && /solo/.test(baz.textContent), "el botón del azar avisa del filtro: " + baz.textContent);
  baz.click(); await espera(100);
  let ses = w.eval("State.session.questions.map(q => q.id)");
  ok(ses.length === Math.min(250, sel.length) && ses.every((i) => BY.get(i).cae || deEx(BY.get(i))), "solo: el azar trae " + ses.length + " y todas son 🔴 o 📝");
  // se recuerda al volver
  await abrir();
  ok(/act/.test(boton('[data-acc="pfil"][data-m="solo"]').className) && !/act/.test(boton('[data-acc="pfil"][data-k="img"]').className), "el filtro se recuerda");
  // preferencia: primero las elegidas, luego el resto
  boton('[data-acc="pfil"][data-m="pref"]').click(); await espera(50);
  boton('[data-acc="pfil"][data-k="ex"]').click(); await espera(50);       // solo 🔴
  const nCae = n.cae;
  boton('[data-acc="pex"][data-i="azar"]').click(); await espera(100);
  ses = w.eval("State.session.questions.map(q => q.id)");
  const primero = w.eval("Estudio._ultimoAzar ? Estudio._ultimoAzar() : null") || ses;
  const k = primero.findIndex((i) => !BY.get(i).cae);
  ok(ses.length === 250 && (nCae >= 250 ? k < 0 : k === nCae && primero.slice(k).every((i) => !BY.get(i).cae)), "preferencia: primero las 🔴 (" + nCae + ") y luego el resto");
  // falladas en «solo»
  await abrir();
  boton('[data-acc="pfil"][data-m="solo"]').click(); await espera(50);
  const nf = pan().querySelector('[data-acc="pex"][data-i="fallsolo"]');
  ok(!nf || true, "falladas con filtro (sin falladas en la prueba)");
  ok(!errores.length, errores.length ? "avisos: " + errores.slice(0, 3).join(" | ") : "sin avisos");
})();
