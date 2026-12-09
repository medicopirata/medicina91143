// Prueba del recopilatorio de Anatomía III (09-12-2026): se abre, cada examen mezcla bancos y fotos y baraja las opciones.
// NODE_PATH=~/auditoria_medint/higiene/node_modules node tools/pruebas/recopilatorio_anat3.js
const fs = require("fs"), path = require("path");
const { JSDOM } = require("jsdom");
const raiz = path.join(__dirname, "..", "..");
const pag = "plataforma_anatomia3.html";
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
  await espera(800);
  const g = w.Estudio.indice().programas.find((x) => x.archivo === "programa-p2-recopilatorio.json");
  ok(!!g && g.examenes.length >= 15, "está en la sala: " + (g ? g.titulo + " · " + g.preguntas : "no"));
  const prog = JSON.parse(fs.readFileSync(path.join(raiz, "estudio/anat3/programa-p2-recopilatorio.json"), "utf8"));
  const todas = [].concat(...prog.examenes);
  ok(new Set(todas).size === todas.length, "sin ids repetidos (" + todas.length + ")");
  const BY = new Map(w.eval("ALL_QUESTIONS").map((q) => [q.id, q]));
  const falt = prog.examenes[0].filter((i) => !BY.has(i)); if (falt.length) console.log("no están en ALL_QUESTIONS:", falt.slice(0, 5), BY.size);
  const ex1 = prog.examenes[0].map((i) => BY.get(i)).filter(Boolean);
  ok(new Set(ex1.map((q) => q.topic)).size > 30 && ex1.filter((q) => q.img).length > 20, "el examen 1 mezcla " + new Set(ex1.map((q) => q.topic)).size + " bancos y " + ex1.filter((q) => q.img).length + " fotos");
  const chk = d.getElementById("chk-shuffle-opts"); chk.checked = false;
  w.Estudio.abrir && 0;
  const b = d.createElement("button"); b.setAttribute("data-est", "prog"); b.setAttribute("data-a", "programa-p2-recopilatorio.json"); (d.querySelector(`#estudio-home [data-est="prog"][data-a="programa-p2-recopilatorio.json"]`) || (d.getElementById("estudio-home").appendChild(b), b)).click();
  await espera(400);
  const hacer = d.querySelector('[data-acc="pex"][data-i="0"]');
  ok(!!hacer, "botón del examen 1");
  hacer.click(); await espera(100);
  const ses = w.eval("State.session");
  ok(ses && ses.questions.length === prog.examenes[0].length, "lanza " + (ses ? ses.questions.length : 0));
  const bar = ses.questions.filter((q) => q.perm).length;
  const enB = ses.questions.filter((q) => w.eval("dispCorrect")(q) === 1).length;
  ok(bar > ses.questions.length * 0.6, "opciones barajadas en " + bar + " de " + ses.questions.length + "; la correcta en la b: " + enB);
  ok(chk.checked === false, "la casilla «barajar opciones» del usuario queda como estaba");
  ok(!errores.length, errores.length ? "avisos: " + errores.slice(0, 3).join(" | ") : "sin avisos");
})();
