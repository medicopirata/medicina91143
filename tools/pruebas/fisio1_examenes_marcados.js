// Prueba de «📝 Exámenes marcados» en Fisiología I (Santi, 12-12-2026: «repaso con todas las que he
// seleccionado, en tandas de 200, mezcladas»):
// NODE_PATH=~/auditoria_medint/higiene/node_modules node tools/pruebas/fisio1_examenes_marcados.js
const fs = require("fs"), path = require("path");
const { JSDOM } = require("jsdom");
const raiz = path.join(__dirname, "..", "..");
const pag = "plataforma_fisio1.html";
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
  await new Promise((r) => setTimeout(r, 800));
  const A = w.eval("App");
  const bt = d.getElementById("btn-examflag");
  ok(!!bt, "existe el botón «Exámenes marcados»");
  if (!bt) return;
  ok(bt.classList.contains("disabled"), "sin marcas el botón está apagado");
  const conteos = w.eval("TOPIC_COUNTS"), temas = []; let n = 0;
  for (const t of Object.keys(conteos)) { if (n > 520) break; temas.push(t); n += conteos[t]; }
  temas.forEach((t) => A.toggleTopicFlag(t, "e", true));
  const esperadas = w.eval("sinRepetidas(ALL_QUESTIONS.filter(q => " + JSON.stringify(temas) + ".includes(q.topic))).length");
  const nT = Math.ceil(esperadas / 200);
  const desc = d.getElementById("examflag-desc").textContent;
  ok(desc.indexOf(temas.length + " bancos · " + esperadas + " preguntas en " + nT + " exámenes") === 0, "cuenta: " + desc);
  const { qs } = A.examFlaggedPool();
  const t1 = A.examFlaggedTandas(qs), t2 = A.examFlaggedTandas(A.examFlaggedPool().qs);
  ok(t1.every((t) => t.length <= 200), "tandas de 200 como mucho: " + t1.map((t) => t.length).join(", "));
  const ids = t1.flat().map((q) => q.id);
  ok(ids.length === esperadas && new Set(ids).size === esperadas, "todas las marcadas, ninguna repetida");
  ok(JSON.stringify(t1.map((t) => t.map((q) => q.id))) === JSON.stringify(t2.map((t) => t.map((q) => q.id))), "mismo reparto mientras no cambien las marcas");
  const bancosT1 = new Set(t1[0].map((q) => q.topic)).size;
  ok(bancosT1 >= Math.min(temas.length, 3), "la tanda 1 mezcla bancos (" + bancosT1 + " de " + temas.length + ")");
  const orden = t1[0].map((q) => temas.indexOf(q.topic));
  ok(orden.some((x, i) => i && x < orden[i - 1]), "no van en el orden de los bancos");
  A.startExamFlagged("t1");
  const sesion = w.eval("State.session.questions.map(q => q.id)");
  ok(sesion.length === t1[1].length && sesion.every((id) => t1[1].some((q) => q.id === id)), "«Examen 2» lanza sus " + t1[1].length + " preguntas");
  ok(JSON.stringify(sesion) !== JSON.stringify(t1[1].map((q) => q.id)), "y las vuelve a barajar al empezar");
  // Falladas + marcadas (🔖) juntas (Santi, 12-12-2026)
  const pool = A.examFlaggedPool().qs, Sq = w.eval("State.data.qs");
  const fall = pool.slice(0, 3), marc = pool.slice(2, 6);   // la 3.ª es fallada y marcada a la vez
  fall.forEach((q) => { Sq[q.id] = Object.assign(Sq[q.id] || {}, { a: 1, c: 0, ck: 0, t: Date.now() }); });
  marc.forEach((q) => { Sq[q.id] = Object.assign(Sq[q.id] || {}, { m: 1 }); });
  const esperFM = new Set(pool.filter((q) => w.eval("isFailed")(Sq[q.id]) || (Sq[q.id] && Sq[q.id].m)).map((q) => q.id));
  A.refreshExamFlagged();
  const chipFM = [...d.querySelectorAll("#examflag-sub [role=button]")].find((c) => c.textContent.includes("Falladas y marcadas"));
  ok(chipFM && chipFM.textContent.includes("(" + esperFM.size + ")"), "botón «Falladas y marcadas (" + esperFM.size + ")»: " + (chipFM ? chipFM.textContent : "no está"));
  A.startExamFlagged("fm");
  const ses = w.eval("State.session.questions.map(q => q.id)");
  ok(ses.length === esperFM.size && ses.every((id) => esperFM.has(id)), "lanza las falladas y las marcadas, sin repetir (" + ses.length + ")");
  // Avance para la Mesa de la oficina (Santi, 13-12-2026): fisio1_study_v1_avance con lo hecho de los exámenes marcados
  const av = JSON.parse(w.localStorage.getItem("fisio1_study_v1_avance") || "null");
  const hechasP = pool.filter((q) => Sq[q.id] && Sq[q.id].a).length;
  ok(av && av.n === pool.length && av.resp === hechasP && av.bien === hechasP - 3 && /^Exámenes marcados/.test(av.titulo), "deja el avance: " + JSON.stringify(av));
  ok(errores.length === 0, "sin errores: " + errores.join(" | "));
})();
