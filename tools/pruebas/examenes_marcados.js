// Prueba del botón «📝 Exámenes marcados» de IMI (06-12-2026):
// NODE_PATH=~/auditoria_medint/higiene/node_modules node tools/pruebas/examenes_marcados.js
const fs = require("fs"), path = require("path");
const { JSDOM } = require("jsdom");
const raiz = path.join(__dirname, "..", "..");
const pag = process.argv[2] || "plataforma_medint.html";
let html = fs.readFileSync(path.join(raiz, pag), "utf8");
html = html.replace(/<script[^>]*src="(acceso|sync)\.js[^"]*"[^>]*><\/script>/g, "")
           .replace(/<script[^>]*src="https:[^"]*"[^>]*><\/script>/g, "");
const errores = [];
const dom = new JSDOM(html, { runScripts: "dangerously", url: "https://medicopirata.github.io/medicina91143/" + pag, pretendToBeVisual: true,
  beforeParse(w) { w.MPSync = { usar() {} }; w.alert = (m) => errores.push("alert: " + m); w.confirm = () => true; w.scrollTo = () => {}; w.Element.prototype.scrollIntoView = () => {};
    w.fetch = () => Promise.resolve({ ok: false, status: 404 });
    w.console.error = (...a) => errores.push(a.join(" ")); } });
const w = dom.window, d = w.document;
function ok(c, m) { if (!c) { console.error("✗ " + m); process.exitCode = 1; } else console.log("✓ " + m); }
(async () => {
  await new Promise((r) => setTimeout(r, 600));
  const A = w.eval("App");
  const bt = d.getElementById("btn-examflag");
  ok(bt && bt.classList.contains("disabled"), "sin marcas el botón está apagado");
  const temas = w.eval("Object.keys(TOPIC_COUNTS)").filter((t) => /^📝 (2021 · Enero|2024 · Enero \(recuerdo\)|2026 · Enero 1er parcial)$/.test(t));
  ok(temas.length === 3, "tres bancos de examen encontrados: " + temas.join(" | "));
  temas.forEach((t) => A.toggleTopicFlag(t, "e", true));
  const esperadas = w.eval("sinRepetidas(ALL_QUESTIONS.filter(q => " + JSON.stringify(temas) + ".includes(q.topic))).length");
  const desc = d.getElementById("examflag-desc").textContent;
  ok(!bt.classList.contains("disabled") && desc.indexOf("3 bancos · " + esperadas + " preguntas") === 0, "cuenta: " + desc);
  // responde mal una
  bt.click();
  let ses = w.eval("State.session");
  ok(ses && ses.questions.length === esperadas, "lanza " + (ses ? ses.questions.length : 0) + " de " + esperadas);
  const q0 = ses.questions[0];
  const malIdx = [0, 1, 2, 3].find((i) => i !== w.eval("dispCorrect(State.session.questions[0])"));
  A.answer(malIdx);
  A.saveSession(); A.goHome();
  const sub = d.getElementById("examflag-sub").textContent;
  ok(/Las que faltan \(\d+\)/.test(sub) && /Las falladas \(1\)/.test(sub), "accesos: " + sub);
  d.querySelectorAll("#examflag-sub [role=button]")[1].click();
  ses = w.eval("State.session");
  ok(ses && ses.questions.length === 1 && ses.questions[0].id === q0.id, "«Las falladas» lanza la que fallé");
  A.toggleTopicFlag(temas[0], "e", false);
  ok(d.getElementById("examflag-desc").textContent.indexOf("2 bancos") === 0, "al desmarcar un banco se actualiza");
  ok(!errores.length, errores.length ? "avisos: " + errores.join(" | ") : "sin avisos");
})();
