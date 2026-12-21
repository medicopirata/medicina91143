/* ❗ Importantes: las preguntas que Santi va señalando como muy importantes.
 *
 * En cada pregunta sale un botón «❗ Importante» junto a «🔖 Marcar» (tecla I),
 * y en la portada, en «🔁 Repasar», el apartado «❗ Importantes» con todas las
 * señaladas de la plataforma. No se mezcla con las 🔖 Marcadas.
 *
 * Dónde se guarda: en el registro de cada pregunta (State.data.qs[id].imp), así
 * que viaja a la nube con el resto del progreso. imp = 1 importante; imp = -1
 * quitada a mano (sirve para desmarcar una de la lista FIJAS).
 *
 * FIJAS: las que Santi manda por el chat de la oficina (captura de pantalla) se
 * apuntan aquí por plataforma e id, y salen como importantes en todos sus
 * dispositivos sin tener que marcarlas. Formato: "plataforma_x.html": [id, …].
 *
 * Se carga en todas las plataformas, antes de aspecto.js.
 */
(function () {
  var FIJAS = {
    // 21-12-2026 · 3439 corte de médula con los tractos descendentes (Diap. P-23), n.º 1 = rafeespinal
    // 21-12-2026 · 98266 Geribaldi, «lo más importante de todo»: anastomosis oftálmica-facial (angular) en el canto interno
    // 21-12-2026 · 97878 el trigémino NO recoge el 1/3 posterior de la lengua (es del IX)
    // 21-12-2026 · 97972 espasmo hemifacial (D3): acúfenos porque la arteria irrita también la parte acústica del VIII
    // 21-12-2026 · 97512-97517 órbita en visión superior (D1 de clase), los 6 números:
    //   1 elevador del párpado · 2 recto superior · 3 oblicuo superior · 4 recto externo · 5 recto interno · 6 glándula lagrimal
    // 21-12-2026 · 1332 núcleos de los hemisferios: el caudado es neoestriado (Junio 2018, Trujillo)
    // 21-12-2026 · 98672-98689 núcleos del tronco (D6 del VII) con los 18 rótulos tapados, una por número
    // 21-12-2026 · 98021 agujero estilomastoideo: por él solo salen las fibras motoras del facial
    // 21-12-2026 · 3660 vía óptica (Diap. O2-53): lesión 5 en el asa de Meyer = cuadrantanopsia superior homónima contralateral
    // 21-12-2026 · 97624 + 98690-98699 médula de 15 números (recopilación Anatomía II), una por número seguro
    // 21-12-2026 · 98020 intermediario de Wrisberg: se reparte en petroso mayor y cuerda del tímpano
    // 21-12-2026 · 98026 ganglio pterigopalatino (n.º 4 del esquema del facial): petroso mayor → lagrimal y nasales
    // 21-12-2026 · 97119-97130 cadena de huesecillos (D1 de clase), los 12 números
    // 21-12-2026 · 97730-97732 + 98700-98706 pared del globo ocular (diap. 7), los 10 números
    "plataforma_anatomia3.html": [97730, 97731, 97732, 98700, 98701, 98702, 98703, 98704, 98705, 98706, 97119, 97120, 97121, 97122, 97123, 97124, 97125, 97126, 97127, 97128, 97129, 97130, 98026, 98020, 97624, 98690, 98691, 98692, 98693, 98694, 98695, 98696, 98697, 98698, 98699, 3660, 98021, 3439, 98266, 97878, 97972, 97512, 97513, 97514, 97515, 97516, 97517, 1332,
      98672, 98673, 98674, 98675, 98676, 98677, 98678, 98679, 98680, 98681, 98682, 98683, 98684, 98685, 98686, 98687, 98688, 98689]
  };

  if (typeof App === "undefined" || typeof ALL_QUESTIONS === "undefined" || typeof State === "undefined") return;
  var pagina = (location.pathname.split("/").pop() || "").toLowerCase();
  var fijas = {};
  (FIJAS[pagina] || []).forEach(function (id) { fijas[id] = 1; });

  function registro(id) { return (State.data && State.data.qs && State.data.qs[id]) || null; }
  function esImportante(id) {
    var r = registro(id), v = r ? r.imp : 0;
    return v === 1 || (!!fijas[id] && v !== -1);
  }
  function lista() { return ALL_QUESTIONS.filter(function (q) { return esImportante(q.id); }); }
  function actual() {
    var s = State.session;
    return s && s.questions ? s.questions[s.currentIdx] : null;
  }

  // ------------------------------------------------------------ estilos
  var css = document.createElement("style");
  css.textContent =
    ".q-imp-btn{background:transparent;border:1px solid var(--border,#2d3f55);color:var(--text2,#94a3b8);border-radius:8px;padding:4px 10px;font-size:.8rem;cursor:pointer;margin-left:6px;white-space:nowrap}" +
    ".q-imp-btn:hover{border-color:#ef4444;color:#fca5a5}" +
    ".q-imp-btn.on{background:rgba(239,68,68,.15);border-color:#ef4444;color:#fca5a5;font-weight:600}" +
    "#btn-importantes{border-color:rgba(239,68,68,.55)}";
  document.head.appendChild(css);

  // ------------------------------------------------------------ botón en la pregunta
  var boton = null;
  function pintarBoton() {
    if (!boton) return;
    var q = actual(), on = !!(q && esImportante(q.id));
    boton.className = "q-imp-btn" + (on ? " on" : "");
    boton.textContent = on ? "❗ Importante ✓" : "❗ Importante";
    boton.title = on ? "Quitar de Importantes (tecla I)" : "Guardar en Importantes (tecla I)";
  }
  function alternar() {
    var q = actual();
    if (!q || typeof getQS !== "function") return;
    var r = getQS(q.id);
    r.imp = esImportante(q.id) ? (fijas[q.id] ? -1 : 0) : 1;
    if (!r.imp) delete r.imp;
    if (typeof touchQS === "function") touchQS(r); else r.t = Date.now();
    if (typeof saveData === "function") saveData();
    pintarBoton();
    pintarPortada();
  }
  var marcar = document.getElementById("q-mark-btn");
  if (marcar) {
    boton = document.createElement("button");
    boton.type = "button";
    boton.id = "q-imp-btn";
    boton.onclick = alternar;
    marcar.parentNode.insertBefore(boton, marcar.nextSibling);
    var texto = document.getElementById("q-text");
    if (texto && window.MutationObserver) {
      new MutationObserver(pintarBoton).observe(texto, { childList: true, characterData: true, subtree: true });
    }
    if (typeof App.renderQuizQuestion === "function") {
      var render = App.renderQuizQuestion;
      App.renderQuizQuestion = function () {
        var r = render.apply(this, arguments);
        try { pintarBoton(); } catch (e) {}
        return r;
      };
    }
    pintarBoton();
  }

  // ------------------------------------------------------------ apartado en la portada
  var modo = null;
  function pintarPortada() {
    if (!modo) return;
    var n = lista().length;
    modo.querySelector(".desc").textContent = n
      ? n + (n === 1 ? " pregunta señalada como muy importante" : " preguntas señaladas como muy importantes")
      : "Todavía ninguna: pulsa «❗ Importante» en una pregunta";
  }
  function empezar() {
    var pool = lista();
    if (!pool.length) { alert("Todavía no hay preguntas importantes. Pulsa «❗ Importante» en cualquier pregunta y aparecerá aquí."); return; }
    var chk = document.getElementById("chk-shuffle");
    if (chk && chk.checked && typeof shuffle === "function") pool = shuffle(pool.slice());
    App.beginSession(pool, "importantes");
  }
  var rejilla = document.querySelector(".mode-grid");
  if (rejilla && !document.getElementById("btn-importantes")) {
    modo = document.createElement("button");
    modo.className = "mode-btn";
    modo.id = "btn-importantes";
    modo.onclick = empezar;
    modo.innerHTML = '<span class="icon">❗</span><span class="title">Importantes</span><span class="desc"></span>';
    var ref = document.getElementById("btn-marked");
    rejilla.insertBefore(modo, ref || null);
    pintarPortada();
  }
  if (typeof App.updateHomeStats === "function") {
    var original = App.updateHomeStats;
    App.updateHomeStats = function () {
      var r = original.apply(this, arguments);
      try { pintarPortada(); } catch (e) {}
      return r;
    };
  }

  // ------------------------------------------------------------ tecla I
  document.addEventListener("keydown", function (e) {
    if (e.key !== "i" && e.key !== "I") return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var t = e.target && e.target.tagName;
    if (t === "INPUT" || t === "TEXTAREA" || t === "SELECT" || (e.target && e.target.isContentEditable)) return;
    if (!boton || !boton.offsetParent) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    alternar();
  }, true);

  window.Importantes = { lista: lista, es: esImportante, alternar: alternar };
})();
