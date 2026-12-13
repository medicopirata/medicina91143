// La Mesa y el planificador de la oficina enseñan el avance del recopilatorio (Santi, 13-12-2026):
// portada.js lo saca de _extras/<clave>_estudio.ph y del índice de la sala.
// NODE_PATH=~/auditoria_medint/higiene/node_modules node tools/pruebas/portada_avance.js [ruta de mesa_datos.js]
const fs = require("fs"), path = require("path"), vm = require("vm");
const raiz = path.join(__dirname, "..", "..");
const win = {}; const ctx = vm.createContext({ window: win, Date, Math, JSON, console, document: undefined });
vm.runInContext(fs.readFileSync(path.join(raiz, "portada.js"), "utf8"), ctx);
const mesaDatos = process.argv[2] || path.join(process.env.HOME, "Oficina/web/mesa_datos.js");
vm.runInContext(fs.readFileSync(mesaDatos, "utf8"), ctx);
function ok(c, m) { if (!c) { console.error("✗ " + m); process.exitCode = 1; } else console.log("✓ " + m); }
const ind = JSON.parse(fs.readFileSync(path.join(raiz, "estudio/histo21/indice.json"), "utf8"));
const prog = JSON.parse(fs.readFileSync(path.join(raiz, "estudio/histo21", ind.avance), "utf8"));
const ids = [].concat(...prog.examenes).slice(0, 250), qs = {};
ids.forEach((id, k) => { qs[id] = { a: 1, h: [[1, k < 183 ? 1 : 0]] }; });
const p = { histo21_study_v1: { qs }, _extras: { histo21_study_v1_estudio: { v: JSON.stringify({ t: {}, ph: { [ind.avance]: ids }, pf: { [ind.avance]: ids.slice(183) } }) } } };
const est = win.estadosPortada(p, {}, { histo21: ind }).find((s) => s.a.k === "histo21");
const av = est && est.sala && est.sala.avance;
ok(av && av.resp === 250 && av.bien === 183 && av.n === [].concat(...prog.examenes).length && av.pct === Math.round(25000 / av.n), "portada: " + JSON.stringify(av));
const m = win.MesaDatos.resumir(p, {}, { histo21: ind }).asignaturas.find((a) => a.k === "histo21");
ok(m && m.sala && m.sala.avance && m.sala.avance.pct === av.pct, "mesa.json lleva el avance: " + JSON.stringify(m && m.sala && m.sala.avance));
