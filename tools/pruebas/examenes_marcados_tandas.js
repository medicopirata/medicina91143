// Prueba de «📝 Exámenes marcados» con tandas de ~100 (Anatomía III, 09-12-2026):
// NODE_PATH=~/auditoria_medint/higiene/node_modules node tools/pruebas/examenes_marcados_tandas.js [plataforma_anatomia3.html]
const fs = require("fs"), path = require("path");
const { JSDOM } = require("jsdom");
const raiz = path.join(__dirname, "..", "..");
const pag = process.argv[2] || "plataforma_anatomia3.html";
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
  const todos = w.eval("Object.keys(TOPIC_COUNTS)").filter((t) => t.startsWith("📝"));
  const temas = []; let n = 0;
  for (const t of todos) { if (n > 230) break; temas.push(t); n += w.eval("TOPIC_COUNTS")[t]; }
  temas.forEach((t) => A.toggleTopicFlag(t, "e", true));
  const esperadas = w.eval("sinRepetidas(ALL_QUESTIONS.filter(q => " + JSON.stringify(temas) + ".includes(q.topic))).length");
  const nT = Math.ceil(esperadas / 100);
  const desc = d.getElementById("examflag-desc").textContent;
  ok(desc.indexOf(temas.length + " bancos · " + esperadas + " preguntas en " + nT + " exámenes") === 0, "cuenta: " + desc);
  const sub0 = d.getElementById("examflag-sub");
  ok(sub0.style.display === "none", "la lista de exámenes empieza plegada");
  bt.click();
  ok(sub0.style.display === "flex" && !w.eval("State.session && State.session.questions.length"), "al tocar el botón se despliega sin lanzar nada");
  const chips = [...d.querySelectorAll("#examflag-sub [role=button]")].map((c) => c.textContent);
  ok(chips.filter((c) => c.startsWith("▶️ Examen")).length === nT, "botones: " + chips.join(" | "));
  d.querySelectorAll("#examflag-sub [role=button]")[1].click();
  let ses = w.eval("State.session");
  ok(ses && ses.questions.length <= 100 && ses.questions.length >= 50, "el examen 2 lanza " + (ses ? ses.questions.length : 0));
  const q0 = ses.questions[0];
  const malIdx = [0, 1, 2, 3].find((i) => i !== w.eval("dispCorrect(State.session.questions[0])"));
  A.answer(malIdx); A.saveSession(); A.goHome();
  const sub = d.getElementById("examflag-sub").textContent;
  ok(/Examen 2 · 1\//.test(sub) && /Las falladas \(1\)/.test(sub) && /Las que faltan/.test(sub), "tras fallar una: " + sub);
  [...d.querySelectorAll("#examflag-sub [role=button]")].find((c) => /falladas/.test(c.textContent)).click();
  ses = w.eval("State.session");
  ok(ses && ses.questions.length === 1 && ses.questions[0].id === q0.id, "«Las falladas» lanza la que fallé");
  A.goHome();
  [...d.querySelectorAll("#examflag-sub [role=button]")].find((c) => /faltan/.test(c.textContent)).click();
  ses = w.eval("State.session");
  ok(ses && ses.questions.length === Math.min(100, esperadas - 1), "«Las que faltan» lanza " + ses.questions.length);
  A.goHome();
  A.toggleTopicFlag(temas[0], "e", false);
  ok(d.getElementById("examflag-desc").textContent.indexOf((temas.length - 1) + " bancos") === 0, "al desmarcar un banco se actualiza");
  bt.click();
  ok(d.getElementById("examflag-sub").style.display === "none", "al volver a tocarlo se pliega");
  ok(!errores.length, errores.length ? "avisos: " + errores.join(" | ") : "sin avisos");
})();
