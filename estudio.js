/* Modo estudio: la «sala de estudio» de la plataforma.
 *
 * Cada tema se estudia por apartados cortos: una pregunta real antes de leer
 * (no cuenta: prepara la memoria), la explicación con cuadros y esquemas, lo
 * que cae en examen marcado (🔥 peso, 🎯 así lo preguntan, ⚠️ trampa) y una
 * comprobación al acabar. Al final del tema, un cuadro para rellenar, un
 * «explícalo sin mirar» y la batería de preguntas del tema, que va por el
 * motor de siempre (cuenta para el avance, los repasos y el plan).
 *
 * No toca nada de lo que hay: añade su cuadro en la portada y su pantalla.
 * Los temas viven en estudio/<clave>/tema-NN.json (formato en
 * tools/estudio_instrucciones.md); si la plataforma no tiene carpeta, no hace nada.
 * Guarda en STORAGE_KEY + "_estudio" (sincronizado entre dispositivos).
 *
 * Se carga después del motor:  <script src="estudio.js"></script>
 */
(function () {
  "use strict";
  if (typeof App === "undefined" || typeof State === "undefined" || typeof ALL_QUESTIONS === "undefined") return;

  var CLAVE = STORAGE_KEY.replace(/_study_v\d+$/, "");
  var K = STORAGE_KEY + "_estudio";
  var CARPETA = "estudio/" + CLAVE + "/";
  var indice = null, temas = {}, vista = null;

  // ------------------------------------------------------------------ estado
  // { t: { "7": { paso, resp: {clave: 0|1}, huecos: {i: 0|1}, expl: {i: 0|1|2}, ini, fin } } }
  function leer() { try { var d = JSON.parse(localStorage.getItem(K) || "{}"); return d && typeof d === "object" ? d : {}; } catch (e) { return {}; } }
  var _d = leer();
  if (!_d.t) _d.t = {};
  function guardar() { try { localStorage.setItem(K, JSON.stringify(_d)); } catch (e) {} }
  // Temas marcados en la portada para hacer juntos sus preguntas (Santi, 29-11-2026)
  function leerSel() { try { var a = JSON.parse(localStorage.getItem(K + "_sel") || "[]"); return Array.isArray(a) ? a.map(Number) : []; } catch (e) { return []; } }
  function guardarSel(a) { try { localStorage.setItem(K + "_sel", JSON.stringify(a)); } catch (e) {} }
  // Días con actividad en la sala (_d.dias["AAAA-MM-DD" local] = {a: acciones, t: [temas]}),
  // para que la racha, el ritmo del plan y la IA sepan que también se estudia leyendo
  function claveHoy(d) { d = d || new Date(); var x = new Date(d.getTime() - d.getTimezoneOffset() * 60000); return x.toISOString().slice(0, 10); }
  function marcarDia(n) {
    if (!_d.dias) _d.dias = {};
    var k = claveHoy(), x = _d.dias[k] || (_d.dias[k] = { a: 0, t: [] });
    x.a++;
    if (n != null && x.t.indexOf(n) < 0) x.t.push(n);
    var ks = Object.keys(_d.dias).sort();
    while (ks.length > 400) delete _d.dias[ks.shift()];
  }
  // La primera vez se reconstruye lo que se pueda de antes con las fechas que ya se guardaban
  function sembrarDias() {
    if (_d.diasIni) return;
    if (!_d.dias) _d.dias = {};
    var pon = function (t, n) {
      if (!t) return;
      var k = claveHoy(new Date(t)), x = _d.dias[k] || (_d.dias[k] = { a: 0, t: [] });
      x.a++;
      if (n != null && x.t.indexOf(n) < 0) x.t.push(n);
    };
    Object.keys(_d.t || {}).forEach(function (n) {
      var s = _d.t[n]; n = +n;
      pon(s.ini, n); pon(s.fin, n); pon(s.vis, n);
      (s.vueltas || []).forEach(function (v) { pon(v.t, n); });
    });
    Object.keys(_d.p || {}).forEach(function (a) { Object.keys(_d.p[a] || {}).forEach(function (k) { (_d.p[a][k] || []).forEach(function (y) { pon(y.t, null); }); }); });
    _d.diasIni = 1;
  }
  sembrarDias();
  function diaSala(k) { var x = (_d.dias || {})[k]; return x && x.a ? x : null; }
  function est(n) { return _d.t[n] || (_d.t[n] = { paso: 0, resp: {}, huecos: {}, expl: {} }); }

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function md(s) {
    var lineas = esc(s).split(/\n/), out = [], lista = false;
    lineas.forEach(function (l) {
      var m = l.match(/^\s*[-•]\s+(.*)/);
      if (m) { if (!lista) { out.push("<ul>"); lista = true; } out.push("<li>" + inl(m[1]) + "</li>"); return; }
      if (lista) { out.push("</ul>"); lista = false; }
      if (l.trim()) out.push("<p>" + inl(l) + "</p>");
    });
    if (lista) out.push("</ul>");
    return out.join("");
  }
  function inl(s) { return s.replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/(^|[^*])\*([^*\s][^*]*?)\*/g, "$1<i>$2</i>"); }
  // Nombre de un tema en pantalla: «Tema 7» o, si el índice trae etiqueta, «Lección 6» (corta: «L6»)
  function nombre(e) { return e.etiqueta || "Tema " + e.tema; }
  function corto(e) { return e.corta || "T" + e.tema; }
  function fuego(p) { p = p || 0; return p ? "🔥".repeat(p) : "·"; }
  function norma(x) { return String(x).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9⁺⁻₀-₉]+/g, " ").trim(); }

  // ------------------------------------------------------------------ datos
  function pedir(ruta) {
    return fetch(CARPETA + ruta, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
  }
  function cargarIndice() {
    return pedir("indice.json").then(function (d) { indice = d; return d; });
  }
  // Diccionario de siglas de la asignatura (estudio/<clave>/siglas.json): {"PAM": "presión arterial media", …}
  var siglas = null;
  function cargarSiglas() {
    if (siglas) return Promise.resolve(siglas);
    return pedir("siglas.json").then(function (d) { siglas = d || {}; return siglas; }, function () { siglas = {}; return siglas; });
  }
  function cargarTema(n) {
    if (temas[n]) return Promise.resolve(temas[n]);
    var e = (indice.temas || []).filter(function (x) { return x.tema === n; })[0];
    return pedir(e.archivo).then(function (t) { temas[n] = t; return t; });
  }

  // Pasos de un tema: intro · un paso por apartado · rellenar · explícalo · batería
  function pasos(t) {
    var p = [{ k: "intro" }];
    t.secciones.forEach(function (s, i) { p.push({ k: "sec", i: i }); });
    if (t.rellenar && !Array.isArray(t.rellenar)) t.rellenar = [t.rellenar];
    if (t.rellenar && t.rellenar.length) p.push({ k: "rellenar" });
    if (t.explicalo && t.explicalo.length) p.push({ k: "explicalo" });
    p.push({ k: "fin" });
    return p;
  }

  // Lo que se sabe de la batería, con lo que el motor ya apunta de cada pregunta
  function dominioBateria(ids) {
    var hechas = 0, bien = 0, ultima = 0;
    (ids || []).forEach(function (id) {
      var s = State.data.qs && State.data.qs[id];
      if (!s || !s.a) return;
      hechas++;
      var ult = Array.isArray(s.h) && s.h.length ? s.h[s.h.length - 1] : null;
      if (ult ? ult[1] : s.c >= s.a / 2) bien++;
      if (ult && ult[0] * 1000 > ultima) ultima = ult[0] * 1000;
    });
    return { n: (ids || []).length, hechas: hechas, bien: bien, ultima: ultima };
  }

  // Cuánto lleva hecho de un tema, de 0 a 1: la lectura pesa la mitad y la batería la otra mitad
  function avanceTema(e) {
    var s = _d.t[e.tema];
    if (!s) return 0;
    var tot = (e.secciones || 1) + 3, lectura = s.fin ? 1 : Math.min(1, (s.paso || 0) / tot);
    var b = s.bat, bat = b && b.n ? Math.min(1, b.bien / (b.n * 0.8)) : 0;
    return lectura * 0.5 + bat * 0.5;
  }
  // Repaso espaciado del tema: el intervalo crece con lo bien que va la batería (2, 3, 6, 12 o 20 días)
  function intervaloTema(e) {
    var s = _d.t[e.tema], b = s && s.bat;
    if (!b || !b.n || !b.hechas) return 2;
    var p = b.bien / b.n;
    return p >= 0.8 && b.hechas >= b.n * 0.8 ? 20 : p >= 0.7 ? 12 : p >= 0.5 ? 6 : p >= 0.3 ? 3 : 2;
  }
  // Días que faltan para repasar el tema (0 o menos: toca hoy); null si aún no se ha leído
  function proximoRepaso(e) {
    var s = _d.t[e.tema];
    if (!s || !s.fin) return null;
    return intervaloTema(e) - diasSinTocar(e);
  }
  // Días desde que se estudió o se hizo la batería por última vez (para el repaso espaciado)
  function diasSinTocar(e) {
    var s = _d.t[e.tema];
    if (!s || !s.fin) return 0;
    var ult = Math.max(s.fin, (s.bat && s.bat.ultima) || 0);
    return Math.floor((Date.now() - ult) / 864e5);
  }

  // Lo que ha cambiado desde la última vez que se abrió el tema. El índice trae
  // «mod» (cuándo cambió el contenido) y «nov» (los últimos cambios, con las
  // huellas de los apartados que entraron o se retocaron); lo saca
  // tools/estudio_validar.py del historial de git. Un tema que nunca se ha abierto
  // no se marca: entero es nuevo.
  function ultimaVisita(n) { var s = _d.t[n]; return s ? s.vis || Math.max(s.ini || 0, s.fin || 0) : 0; }
  function cambiada(e) { var v = ultimaVisita(e.tema); return !!(v && e.mod && e.mod > v); }
  // Índices de los apartados nuevos o retocados después de «desde»
  function novedades(e, desde) {
    var hs = {};
    (e.nov || []).forEach(function (c) { if (c.t > desde) (c.s || []).forEach(function (x) { hs[x] = 1; }); });
    return (e.sh || []).map(function (x, i) { return hs[x] ? i : -1; }).filter(function (i) { return i >= 0; });
  }
  function diaMes(ms) { var d = new Date(ms); return d.getDate() + "/" + (d.getMonth() + 1); }
  var cambiosVistos = {};   // lo que había cambiado al abrir cada tema, mientras dure la página

  function estadoTema(e) {
    var s = _d.t[e.tema], b = s && s.bat;
    if (!s || (!s.paso && !s.fin)) return { txt: "Sin empezar", cls: "nada" };
    if (!s.fin) return { txt: "Leyendo · apartado " + Math.max(1, Math.min(s.paso, e.secciones)) + "/" + e.secciones, cls: "curso" };
    var pr = proximoRepaso(e), cuando = pr <= 0 ? "" : " · repaso " + (pr === 1 ? "mañana" : "en " + pr + " días");
    if (pr !== null && pr <= 0 && (b && b.hechas)) return { txt: "🔁 Toca repasar (hace " + diasSinTocar(e) + " días) · batería " + b.bien + "/" + b.n + " bien", cls: "hecho repasar" + (b.n && b.hechas >= b.n * 0.8 && b.bien >= b.hechas * 0.8 ? " dominado" : "") };
    if (b && b.n && b.hechas >= b.n * 0.8 && b.bien >= b.hechas * 0.8) return { txt: "Dominado" + cuando, cls: "dominado" };
    if (b && b.hechas) return { txt: "Estudiado · batería " + b.bien + "/" + b.n + " bien" + cuando, cls: "hecho" };
    return { txt: "Estudiado · falta la batería", cls: "hecho" };
  }

  // ------------------------------------------------------------------ portada
  function pintarPortada() {
    if (!indice) return;
    var ancla = document.getElementById("plan-ex") || document.querySelector(".mode-grid");
    if (!ancla) return;
    var caja = document.getElementById("estudio-home");
    if (!caja) {
      caja = document.createElement("details");
      caja.id = "estudio-home";
      try { caja.open = localStorage.getItem(K + "_abierto") !== "0"; } catch (e) { caja.open = true; }
      caja.addEventListener("toggle", function () { try { localStorage.setItem(K + "_abierto", caja.open ? "1" : "0"); } catch (e) {} });
      ancla.parentNode.insertBefore(caja, ancla);
      caja.addEventListener("click", function (ev) {
        var b = ev.target.closest("[data-est]");
        if (!b) return;
        ev.preventDefault();
        var n = +b.getAttribute("data-n");
        var acc = b.getAttribute("data-est");
        if (acc === "prog") abrirPrograma(b.getAttribute("data-a"));
        else if (acc === "plan") accionPlan(b);
        else if (acc === "abrir") abrir(n);
        else if (acc === "rapido") abrirRapido(null);
        else if (acc === "bp") abrirBP();
        else if (acc === "rep") repasoInteligente(n);
        else if (acc === "tutor") Tutor.abrir(null);
        else if (acc === "sel-todas" || acc === "sel-caen") bateriaVarios(acc === "sel-caen");
        else if (acc === "sel-no") { guardarSel([]); pintarPortada(); }
        else bateria(n, acc === "bat-ex");
      });
      caja.addEventListener("change", function (ev) {
        var c = ev.target.closest(".est-sel");
        if (!c) return;
        var sel = leerSel(), ns = c.getAttribute("data-sel") === "bloque"
          ? (indice.temas || []).filter(function (e) { return e.bloque === c.getAttribute("data-bl"); }).map(function (e) { return e.tema; })
          : [+c.getAttribute("data-n")];
        ns.forEach(function (n) { var i = sel.indexOf(n); if (c.checked && i < 0) sel.push(n); if (!c.checked && i >= 0) sel.splice(i, 1); });
        guardarSel(sel);
        pintarPortada();
      });
    }
    var lista = indice.temas || [];
    lista.forEach(function (e) {
      var s = _d.t[e.tema];
      if (s && temas[e.tema]) s.bat = dominioBateria(temas[e.tema].bateria);
    });
    var hechos = lista.filter(function (e) { return _d.t[e.tema] && _d.t[e.tema].fin; }).length;
    var nCamb = lista.filter(cambiada).length;
    var sig = lista.filter(function (e) { return !(_d.t[e.tema] && _d.t[e.tema].fin); })[0];
    var bloques = [];
    lista.forEach(function (e) { if (bloques.indexOf(e.bloque) < 0) bloques.push(e.bloque); });
    var cuenta = { dominado: 0, hecho: 0, curso: 0, nada: 0 }, pct = 0, minTot = 0, minHechos = 0, batN = 0, batHechas = 0, batBien = 0;
    lista.forEach(function (e) {
      var c = estadoTema(e).cls.split(" ")[0], s = _d.t[e.tema];
      cuenta[c]++;
      pct += avanceTema(e);
      minTot += e.minutos || 0;
      if (s && s.fin) minHechos += e.minutos || 0;
      if (s && s.bat) { batN += s.bat.n; batHechas += s.bat.hechas; batBien += s.bat.bien; }
    });
    pct = lista.length ? Math.round(pct * 100 / lista.length) : 0;
    var av = avancePrograma(), pctTxt = av ? av.pct + "% del recopilatorio hecho (" + av.resp + "/" + av.n + ")" : pct + "%";
    if (av) pct = av.pct;
    var h = '<summary><b>📖 Sala de estudio</b> <span class="sub">· estudia los temas uno a uno, sabiendo qué cae · ' + hechos + "/" + lista.length + " estudiados · " + pctTxt + (nCamb ? ' · <span class="est-nuevo">🆕 ' + nCamb + (nCamb === 1 ? " lección cambiada" : " lecciones cambiadas") + "</span>" : "") + "</span></summary>";
    h += '<div class="est-cuerpo">';
    h += '<div class="est-prog"><div class="est-prog-barra">' + ["dominado", "hecho", "curso"].map(function (c) {
      return cuenta[c] ? '<div class="' + c + '" style="width:' + (cuenta[c] * 100 / lista.length) + '%"></div>' : "";
    }).join("") + "</div>";
    h += '<div class="est-prog-ley"><span><i class="dominado"></i>' + cuenta.dominado + " dominados</span><span><i class=\"hecho\"></i>" + cuenta.hecho + " estudiados</span><span><i class=\"curso\"></i>" + cuenta.curso + " a medias</span><span><i></i>" + cuenta.nada + " sin empezar</span></div>";
    h += '<div class="est-prog-num"><div><b>' + pct + "%</b><span>" + (av ? "del recopilatorio hecho · " + av.bien + " sin fallar nunca" : "de la asignatura") + "</span></div><div><b>" + Math.round(minHechos / 60 * 10) / 10 + "/" + Math.round(minTot / 60) + " h</b><span>de lectura</span></div>" +
      (batN ? "<div><b>" + batBien + "/" + batN + "</b><span>baterías bien (" + batHechas + " hechas)</span></div>" : "") + "</div></div>";
    if (sig) {
      var ss = _d.t[sig.tema];
      h += '<button class="est-sig" data-est="abrir" data-n="' + sig.tema + '">▶️ ' + (ss && ss.paso ? "Seguir con" : "Estudiar") + " " + (sig.etiqueta || "el Tema " + sig.tema) + " · " + esc(sig.titulo) + ' <span class="sub">(' + (sig.minutos || "?") + " min)</span></button>";
    }
    planes.forEach(function (x) { h += planHTML(x, false); });
    // Enlaces privados de la sala (26-12-2026): p. ej. los casos del Sisinio y del Robbins, que viven en la oficina
    // de Santi (Tailscale, con su clave) y no en este repo público porque son texto literal de los libros.
    (indice.enlaces || []).forEach(function (l) { h += '<a class="est-sig est-rap" href="' + esc(l.url) + '" target="_blank" rel="noopener" style="display:block;text-decoration:none">' + esc(l.t) + (l.sub ? ' <span class="sub">' + esc(l.sub) + '</span>' : '') + '</a>'; });
    if (rapido && rapido.temas) h += '<button class="est-sig est-rap" data-est="rapido">⚡ Repaso rápido · el 80/20 de ' + Object.keys(rapido.temas).length + ' temas <span class="sub">(lo que resuelve la mayoría de las preguntas, para la semana del examen)</span></button>';
    h += botonSalaBP();
    h += cuadroRepasos(lista);
    h += '<p class="est-ayuda">Un tema por sesión: lee por apartados, responde antes y después de cada uno, y termina con la batería del tema. 🔥 = cuánto cae en examen · 📝 = las que más caen (exámenes de otros años y lo que el profesor dijo que cae).</p>';
    if (window.Entrenador && window.Entrenador.fuentesHTML) h += window.Entrenador.fuentesHTML();
    var sel = leerSel().filter(function (n) { return lista.some(function (e) { return e.tema === n; }); });
    bloques.forEach(function (bl) {
      var delBloque = lista.filter(function (e) { return e.bloque === bl; });
      var todosMarc = delBloque.every(function (e) { return sel.indexOf(e.tema) >= 0; });
      h += '<div class="est-bloque"><div class="est-bloque-t"><label class="est-sel-l" title="Marcar todos los temas de este bloque"><input type="checkbox" class="est-sel" data-sel="bloque" data-bl="' + esc(bl) + '"' + (todosMarc ? " checked" : "") + "></label>" + esc(bl) + "</div>";
      delBloque.forEach(function (e) {
        var st = estadoTema(e), s = _d.t[e.tema];
        var av = Math.round(avanceTema(e) * 100);
        h += '<div class="est-fila ' + st.cls + '"><label class="est-sel-l" title="Marcar este tema para hacer sus preguntas junto con otros"><input type="checkbox" class="est-sel" data-sel="tema" data-n="' + e.tema + '"' + (sel.indexOf(e.tema) >= 0 ? " checked" : "") + "></label>" +
          '<button class="est-tema" data-est="abrir" data-n="' + e.tema + '"><span class="n">' + esc(corto(e)) + "</span> " + esc(e.titulo) +
          '<span class="meta">' + (cambiada(e) ? '<span class="est-nuevo" title="Ha cambiado desde que la abriste el ' + diaMes(ultimaVisita(e.tema)) + '">🆕 Cambiada el ' + diaMes(e.mod) + "</span> · " : "") + '<span title="Peso en examen">' + fuego(e.peso) + "</span> · " + (e.minutos || "?") + " min · " + st.txt + "</span>" +
          '<span class="est-mini" title="' + av + '% del tema (lectura y batería)"><span style="width:' + av + '%"></span></span></button>' +
          '<button class="est-bat" data-est="bat" data-n="' + e.tema + '" title="Batería de preguntas del tema">🎯 ' + (e.bateria || "") + "</button>" +
          ((e.caen || e.examen) ? '<button class="est-bat ex" data-est="bat-ex" data-n="' + e.tema + '" title="Las que más caen: exámenes de otros años y lo que el profesor dijo que cae">📝 ' + (e.caen || e.examen) + "</button>" : "") + "</div>";
        h += filasPrograma(e.tema);
      });
      h += "</div>";
    });
    if (sel.length) {
      var nTodas = 0, nCaen = 0;
      lista.forEach(function (e) { if (sel.indexOf(e.tema) >= 0) { nTodas += e.bateria || 0; nCaen += e.caen || e.examen || 0; } });
      h += '<div class="est-selbar"><span><b>' + sel.length + (sel.length === 1 ? " tema marcado" : " temas marcados") + "</b></span>" +
        '<button class="est-bat" data-est="sel-todas" title="Todas las preguntas de los temas marcados, en una sola tirada: primero las de examen">🎯 Todas (' + nTodas + ")</button>" +
        (nCaen ? '<button class="est-bat ex" data-est="sel-caen" title="Solo las que más caen de los temas marcados: exámenes de otros años y lo que el profesor dijo que cae">📝 Las que más caen (' + nCaen + ")</button>" : "") +
        '<button class="est-bat" data-est="sel-no" title="Quitar la selección">✖</button></div>';
    }
    h += "</div>";
    caja.innerHTML = h;
  }
  // Preguntas de varios temas marcados en una sola sesión (todas o solo las que más caen)
  function bateriaVarios(soloExamen) {
    var sel = leerSel();
    if (!sel.length) return;
    Promise.all(sel.map(cargarTema)).then(function (ts) {
      var visto = {}, qs = [];
      ts.forEach(function (t) {
        (soloExamen ? examenes(t) : t.bateria || []).forEach(function (id) { var q = BY_ID.get(id); if (q && !visto[id]) { visto[id] = 1; qs.push(q); } });
      });
      if (!qs.length) return alert("Los temas marcados aún no tienen preguntas de ese tipo.");
      vista = null;
      document.getElementById("estudio-screen") && document.getElementById("estudio-screen").classList.add("hidden");
      temaBateria = sel.length === 1 ? sel[0] : null;
      App.beginSession(porPrioridad(qs), "estudio");
      botonTutorQuiz();
    });
  }

  // ------------------------------------------------------------------ repaso rápido (80/20)
  // estudio/<clave>/rapido.json: {titulo?, intro?, temas: {n: {t30, puntos:[{txt, ids}], recordar[], examen[], cifras:[[t,dato,qué]]}}}
  // Una página con el 20 % de cada tema que resuelve la mayoría de las preguntas (Santi, 06-12-2026).
  var rapido = null;
  function cargarRapido() { return pedir("rapido.json").then(function (d) { rapido = d; return d; }).catch(function () { rapido = null; }); }
  function idsRapido(f) { var v = {}, l = []; (f.puntos || []).forEach(function (p) { (p.ids || []).forEach(function (id) { if (!v[id] && BY_ID.has(id)) { v[id] = 1; l.push(id); } }); }); return l; }
  function abrirRapido(n) {
    vista = { rapido: true, n: n };
    mostrar(true);
    pintar();
    if (n != null) { var d = document.getElementById("rap-" + n); if (d) { d.open = true; d.scrollIntoView(); } }
  }
  function pintarRapido() {
    var ets = (indice.temas || []).filter(function (e) { return rapido.temas[e.tema]; });
    var todas = [];
    ets.forEach(function (e) { idsRapido(rapido.temas[e.tema]).forEach(function (id) { if (todas.indexOf(id) < 0) todas.push(id); }); });
    var h = '<div class="est-pag est-rap-pag"><div class="est-top"><button class="est-salir" data-acc="salir">← Salir</button><div class="est-tit">⚡ ' + esc(rapido.titulo || "Repaso rápido · el 80/20 de cada tema") + "</div></div>";
    h += md(rapido.intro || "Cada tema en una ficha: **el tema en 30 segundos**, los puntos que resuelven la mayoría de las preguntas de examen (con las preguntas que los comprueban), cómo recordarlo, cómo lo pregunta el profesor y las cifras. Para la semana del examen, después de haber estudiado los temas.");
    h += '<div class="est-botones"><button data-acc="rq" data-n="all">▶️ Todas las preguntas del 80/20 (' + todas.length + ')</button>' + botonesSeguir(todas, "del 80/20") + '<button data-acc="rtodos">📖 Desplegar todos</button></div>';
    ets.forEach(function (e) {
      var f = rapido.temas[e.tema], ids = idsRapido(f);
      h += '<details class="est-rap" id="rap-' + e.tema + '"' + (vista.n === e.tema ? " open" : "") + '><summary><span class="n">' + esc(corto(e)) + "</span> " + esc(e.titulo) + ' <span class="sub">' + fuego(e.peso) + "</span></summary>";
      if (f.t30) h += '<div class="est-caja asi"><b>🗺️ El tema en 30 segundos</b>' + md(f.t30) + "</div>";
      if (f.puntos && f.puntos.length) h += '<div class="est-rap-b"><b>⚡ Lo que más se pregunta</b><ol>' + f.puntos.map(function (p) {
        var v = (p.ids || []).filter(function (id) { return BY_ID.has(id); });
        return "<li>" + md(p.txt) + (v.length ? ' <button class="est-mini-b" data-acc="rq" data-ids="' + v.join(",") + '">✓ Comprobar (' + v.length + ")</button>" : "") + "</li>";
      }).join("") + "</ol></div>";
      if (f.recordar && f.recordar.length) h += '<div class="est-rap-b"><b>💡 Para recordarlo</b><ul>' + f.recordar.map(function (x) { return "<li>" + md(x) + "</li>"; }).join("") + "</ul></div>";
      if (f.examen && f.examen.length) h += '<div class="est-rap-b"><b>🎯 En el examen</b><ul>' + f.examen.map(function (x) { return "<li>" + md(x) + "</li>"; }).join("") + "</ul></div>";
      if (f.cifras && f.cifras.length) h += '<div class="est-rap-b"><b>🔢 Cifras</b><table class="est-rap-t"><tr><th>Término</th><th>Dato</th><th>Qué es</th></tr>' + f.cifras.map(function (r) { return "<tr><td>" + esc(r[0]) + "</td><td><b>" + esc(r[1]) + "</b></td><td>" + esc(r[2] || "") + "</td></tr>"; }).join("") + "</table></div>";
      h += '<div class="est-botones">' + (ids.length ? '<button data-acc="rq" data-n="' + e.tema + '">▶️ Las preguntas de esta ficha (' + ids.length + ")</button>" + botonesSeguir(ids, "") : "") + '<button data-acc="rabrir" data-n="' + e.tema + '">📖 Abrir el tema completo</button></div></details>';
    });
    h += '<div class="est-botones"><button data-acc="salir">← Salir</button></div></div>';
    pantalla().innerHTML = h;
  }
  // 06-12-2026 (Santi): seguir con las que faltan y repetir las falladas de una lista de preguntas.
  // «Falladas» = la última vez que se respondió, mal; «faltan» = nunca respondidas.
  function botonesSeguir(ids, de) {
    var fall = [], falt = [];
    ids.forEach(function (id) { var r = ultimaRespuesta(id); if (r === false) fall.push(id); else if (r === null) falt.push(id); });
    var h = "";
    if (falt.length && falt.length < ids.length) h += '<button data-acc="rq" data-ids="' + falt.join(",") + '">⏭️ Las que faltan ' + de + " (" + falt.length + ")</button>";
    if (fall.length) h += '<button data-acc="rq" data-ids="' + fall.join(",") + '">❌ Las falladas ' + de + " (" + fall.length + ")</button>";
    return h;
  }
  function clicRapido(b) {
    var acc = b.getAttribute("data-acc");
    if (acc === "salir") return salir();
    if (acc === "rtodos") { var ds = document.querySelectorAll("#estudio-screen details.est-rap"), abrir2 = [].some.call(ds, function (d) { return !d.open; }); [].forEach.call(ds, function (d) { d.open = abrir2; }); b.textContent = abrir2 ? "📕 Plegar todos" : "📖 Desplegar todos"; return; }
    if (acc === "rabrir") return abrir(+b.getAttribute("data-n"));
    if (acc !== "rq") return;
    var ids, n = b.getAttribute("data-n");
    if (b.getAttribute("data-ids")) ids = b.getAttribute("data-ids").split(",").map(Number);
    else if (n === "all") { ids = []; Object.keys(rapido.temas).forEach(function (k) { idsRapido(rapido.temas[k]).forEach(function (id) { if (ids.indexOf(id) < 0) ids.push(id); }); }); }
    else ids = idsRapido(rapido.temas[n] || {});
    var qs = ids.map(function (id) { return BY_ID.get(id); }).filter(Boolean);
    if (!qs.length) return alert("Esta ficha aún no tiene preguntas.");
    vista = null;
    var panEst = document.getElementById("estudio-screen"); if (panEst) panEst.classList.add("hidden");
    temaBateria = n && n !== "all" ? +n : null;
    App.beginSession(porPrioridad(qs), "estudio");
    botonTutorQuiz();
  }

  // ------------------------------------------------------------------ pantalla
  function pantalla() {
    var p = document.getElementById("estudio-screen");
    if (!p) {
      p = document.createElement("div");
      p.id = "estudio-screen";
      p.className = "hidden";
      var home = document.getElementById("home-screen");
      home.parentNode.insertBefore(p, home.nextSibling);
      p.addEventListener("click", clic);
      p.addEventListener("input", function (ev) {
        if (ev.target.matches(".est-hueco")) ev.target.classList.remove("ok", "mal");
        // Lo que escribe en «explícalo» se guarda, para que no se pierda al corregir o al volver
        if (ev.target.matches(".est-expl textarea") && vista) { var s = est(vista.n); (s.explTxt = s.explTxt || {})[ev.target.getAttribute("data-i")] = ev.target.value; guardar(); }
      });
    }
    return p;
  }
  function mostrar(si) {
    var p = pantalla();
    ["home-screen", "quiz-screen", "results-screen"].forEach(function (id) { var x = document.getElementById(id); if (x && si) x.classList.add("hidden"); });
    p.classList.toggle("hidden", !si);
    if (si) window.scrollTo(0, 0);
  }
  var show0 = App.showScreen;
  App.showScreen = function () { var p = document.getElementById("estudio-screen"); if (p) p.classList.add("hidden"); var r = show0.apply(this, arguments); botonTutorQuiz(); return r; };

  // Botón del tutor mientras se hacen las preguntas de la batería (o el repaso) de un tema:
  // la pantalla de preguntas es la del motor, fuera de la sala, y no tenía forma de abrirlo.
  // Al abrirlo desde aquí, el tutor ya sabe de qué tema es y deja escrita la pregunta en curso.
  var temaBateria = null;
  function botonTutorQuiz() {
    var b = document.getElementById("est-tutor-quiz"), qz = document.getElementById("quiz-screen");
    var ses = State.session, en = temaBateria !== null && ses && ses.mode === "estudio" && qz && !qz.classList.contains("hidden");
    if (!en) { if (b) b.classList.add("hidden"); return; }
    if (!b) {
      b = document.createElement("button");
      b.id = "est-tutor-quiz"; b.className = "est-flota";
      b.title = "Tutor con IA de este tema: pregúntale por la pregunta que estás haciendo";
      b.textContent = "💬 Tutor";
      b.addEventListener("click", function () {
        var ses = State.session, q = ses && ses.questions && ses.questions[ses.currentIdx];
        Tutor.abrir(temaBateria === "prog" ? temaDePrograma(q) : temaBateria, q ? "Explícame esta pregunta: «" + q.q + "» (opciones: " + q.options.join(" / ") + "). " : "");
      });
      document.body.appendChild(b);
    }
    b.classList.remove("hidden");
  }

  function abrir(n, paso) {
    cargarTema(n).then(function (t) {
      var s = est(n), e = (indice.temas || []).filter(function (x) { return x.tema === n; })[0] || {};
      if (!cambiosVistos[n] && cambiada(e)) { var desde = ultimaVisita(n); cambiosVistos[n] = { desde: desde, mod: e.mod, secs: novedades(e, desde) }; }
      if (!s.ini) s.ini = Date.now();
      s.vis = Date.now(); marcarDia(n); guardar();
      vista = { n: n, t: t, pasos: pasos(t), cambios: cambiosVistos[n] || null };
      if (typeof paso === "number") s.paso = paso;
      if (s.paso >= vista.pasos.length) s.paso = vista.pasos.length - 1;
      mostrar(true);
      pintar();
    }).catch(function (e) { console.warn("estudio", e); alert("No se ha podido cargar el tema. Revisa la conexión."); });
  }
  function salir() { vista = null; mostrar(false); App.goHome(); }

  // Empezar de cero las preguntas del tema (previas, comprobaciones, huecos y explícalo) para
  // volver a hacerlo sin ver lo que respondió antes. Lo hecho no se pierde: queda sumado en
  // s.vueltas, y lo que cuenta en la portada (tema estudiado, batería, repasos) no se toca.
  function respondidas(s) { return Object.keys(s.resp || {}).filter(function (c) { return /^(pre|com):\d+:\d+$/.test(c); }); }
  function reiniciar(n) {
    var s = est(n), cl = respondidas(s), hu = Object.keys(s.huecos || {});
    (s.vueltas = s.vueltas || []).push({ t: Date.now(), n: cl.length, ok: cl.filter(function (c) { return s.resp[c]; }).length,
      hu: hu.length, huOk: hu.filter(function (j) { return s.huecos[j]; }).length });
    s.resp = {}; s.huecos = {}; s.expl = {};
    delete s.explTxt; delete s.explIA;
    Object.keys(s).forEach(function (k) { if (/^leer\d+$/.test(k)) delete s[k]; });
    s.paso = 0;
    guardar();
  }
  function botonReiniciar(s) {
    if (!respondidas(s).length && !Object.keys(s.huecos || {}).length && !Object.keys(s.expl || {}).length) return "";
    return '<button class="est-reini" data-acc="reini" title="Borra tus respuestas de este tema para volver a hacerlo. Lo estudiado sigue contando.">🔄 Hacer el tema otra vez desde cero</button>';
  }
  function textoVueltas(s) {
    var v = s.vueltas || [];
    if (!v.length) return "";
    var u = v[v.length - 1];
    return '<p class="est-ayuda">🔄 Vuelta ' + (v.length + 1) + " a este tema. La anterior (" + diaMes(u.t) + "): " + u.ok + "/" + u.n + " preguntas bien" + (u.hu ? " · " + u.huOk + "/" + u.hu + " huecos" : "") + ".</p>";
  }

  function irPaso(i) {
    var s = est(vista.n);
    s.paso = Math.max(0, Math.min(i, vista.pasos.length - 1));
    guardar();
    pintar();
    window.scrollTo(0, 0);
  }

  // ----- preguntas dentro del estudio
  function pregunta(ref, clave, etiqueta) {
    var q = typeof ref === "number" ? BY_ID.get(ref) : ref;
    if (!q) return "";
    var s = est(vista.n), r = s.resp[clave], hecha = r !== undefined;
    var orden = q.options.map(function (_, i) { return i; });
    var h = '<div class="est-q' + (hecha ? " hecha" : "") + '" data-clave="' + esc(clave) + '">';
    var deExamen = q.topicBase && (/^📝/.test(q.topicBase) || /Examen/.test(q.topicBase));
    h += '<div class="est-q-et">' + etiqueta + (deExamen ? " · 📝 " + esc(q.topicBase.replace(/^📝\s*/, "")) : q.caida ? " · 📝 cayó en " + esc(q.caida.join(", ")) : /^🎯/.test(q.topicBase || "") ? " · 🎯 Kahoot / clase" : "") +
      (q.cae ? ' · <span class="est-cae" title="' + esc(q.cae.p || "") + '">🔴 el profesor dijo que cae</span>' : "") + "</div>";
    if (q.img) h += '<img class="est-img" src="' + esc(q.img) + '" alt="" loading="lazy">';
    h += '<div class="est-q-txt">' + esc(q.q) + "</div>";
    orden.forEach(function (i) {
      var cls = "";
      if (hecha) cls = i === q.correct ? " ok" : (s.resp[clave + "_o"] === i ? " mal" : " apag");
      h += '<button class="est-op' + cls + '" data-q="' + esc(clave) + '" data-o="' + i + '"' + (hecha ? " disabled" : "") + ">" + "abcdefgh"[i] + ") " + esc(q.options[i]) + "</button>";
    });
    if (hecha) h += '<div class="est-exp">' + (r ? "✅ " : "❌ ") + esc(q.exp || "") + "</div>";
    return h + "</div>";
  }
  function refDe(clave) {
    var t = vista.t, m = clave.split(":");
    if (m[0] === "pre" || m[0] === "com") {
      var s = t.secciones[+m[1]], arr = m[0] === "pre" ? s.previa : s.comprueba;
      return arr[+m[2]];
    }
    return null;
  }

  // ----- bloques de contenido
  function bloque(b) {
    switch (b.tipo) {
      case "texto": return '<div class="est-txt">' + md(b.md) + "</div>";
      case "clave": return '<div class="est-caja clave"><b>💡 La idea</b>' + md(b.md) + "</div>";
      case "asi": return '<div class="est-caja asi"><b>🎯 Así lo preguntan</b>' + md(b.md) + "</div>";
      case "libro": return '<div class="est-caja libro"><b>📗 ' + esc(b.titulo || "Qué dice el Sisinio") + '</b>' + md(b.md) + "</div>";
      case "trampa": return '<div class="est-caja trampa"><b>⚠️ Trampa</b>' + md(b.md) + "</div>";
      case "porque": return '<details class="est-caja porque"><summary><b>🤔 ' + esc(b.pregunta) + '</b> <span class="sub">(piénsalo antes de abrir)</span></summary>' + md(b.respuesta) + "</details>";
      case "formula": return '<div class="est-formula"><div class="expr">' + esc(b.expr) + "</div>" + (b.md ? md(b.md) : "") + "</div>";
      case "img": return '<figure class="est-fig"><img class="est-img" src="' + esc(b.src) + '" alt="" loading="lazy">' + (b.pie ? "<figcaption>" + esc(b.pie) + "</figcaption>" : "") + "</figure>";
      case "cuadro":
        var h = '<div class="est-cuadro">' + (b.titulo ? '<div class="est-cuadro-t">' + esc(b.titulo) + "</div>" : "") + '<div class="est-scroll"><table><thead><tr>';
        b.cab.forEach(function (c) { h += "<th>" + inl(esc(c)) + "</th>"; });
        h += "</tr></thead><tbody>";
        b.filas.forEach(function (f) { h += "<tr>" + f.map(function (c, i) { return (i ? "<td>" : "<th>") + inl(esc(c)) + (i ? "</td>" : "</th>"); }).join("") + "</tr>"; });
        return h + "</tbody></table></div></div>";
      case "parejas":
        return '<div class="est-parejas">' + (b.titulo ? '<div class="est-cuadro-t">' + esc(b.titulo) + "</div>" : "") + '<div class="sub">Piensa la pareja y toca para comprobar.</div>' +
          b.pares.map(function (x) { return '<div class="par"><span class="izq">' + inl(esc(x[0])) + '</span><button class="der" data-acc="par">' + inl(esc(x[1])) + "</button></div>"; }).join("") + "</div>";
      case "cifras":
        return '<div class="est-cifras">' + (b.titulo ? '<div class="est-cuadro-t">' + esc(b.titulo) + "</div>" : "") + '<div class="rej">' +
          b.items.map(function (x) { return '<div class="cifra"><b>' + inl(esc(x[0])) + "</b><span>" + inl(esc(x[1])) + "</span></div>"; }).join("") + "</div></div>";
      case "flujo":
        if (b.ramas) return '<div class="est-flujo">' + (b.titulo ? '<div class="est-cuadro-t">' + esc(b.titulo) + "</div>" : "") + (b.pasos && b.pasos.length ? '<div class="pasos">' + b.pasos.map(function (p) { return '<div class="paso">' + inl(esc(p)) + "</div>"; }).join('<div class="flecha">↓</div>') + '<div class="flecha">↙ ↘</div></div>' : "") +
          '<div class="ramas">' + b.ramas.map(function (r) { return '<div class="pasos">' + (r.titulo ? '<div class="rama-t">' + esc(r.titulo) + "</div>" : "") + r.pasos.map(function (p) { return '<div class="paso">' + inl(esc(p)) + "</div>"; }).join('<div class="flecha">↓</div>') + "</div>"; }).join("") + "</div></div>";
        return '<div class="est-flujo">' + (b.titulo ? '<div class="est-cuadro-t">' + esc(b.titulo) + "</div>" : "") + '<div class="pasos">' +
          b.pasos.map(function (p) { return '<div class="paso">' + inl(esc(p)) + "</div>"; }).join('<div class="flecha">↓</div>') + "</div></div>";
      case "bucle":
        var ps = [["Estímulo", b.estimulo], ["Sensor", b.sensor], ["Centro", b.centro], ["Efector", b.efector], ["Respuesta", b.respuesta]].filter(function (x) { return x[1] && x[1] !== "—"; });
        return '<div class="est-flujo bucle">' + (b.titulo ? '<div class="est-cuadro-t">' + esc(b.titulo) + "</div>" : "") + '<div class="pasos">' +
          ps.map(function (x) { return '<div class="paso"><span class="rol">' + x[0] + "</span>" + inl(esc(x[1])) + "</div>"; }).join('<div class="flecha">↓</div>') +
          '</div><div class="vuelta">↺ retroalimentación ' + esc(b.signo || "negativa") + ": la respuesta corrige el estímulo</div></div>";
    }
    return "";
  }

  // ----- lo que ha cambiado desde la última visita
  function esNueva(i) { return !!(vista && vista.cambios && vista.cambios.secs.indexOf(i) >= 0); }
  function cajaCambios(p) {
    var c = vista.cambios;
    if (!c) return "";
    var t = vista.t, enlaces = c.secs.map(function (i) {
      return '<button class="est-mini-b" data-acc="ir" data-i="' + (i + 1) + '">' + (i + 1) + ". " + esc(t.secciones[i] ? t.secciones[i].titulo : "") + "</button>";
    }).join(" ");
    if (p.k !== "intro") return c.secs.length ? '<div class="est-nuevo-caja corta">🆕 Cambiado desde tu última visita: ' + enlaces + "</div>" : "";
    return '<div class="est-nuevo-caja"><b>🆕 Esta lección ha cambiado</b> el ' + diaMes(c.mod) + " (la abriste por última vez el " + diaMes(c.desde) + "). " +
      (c.secs.length ? "Apartados nuevos o retocados:<div class=\"est-botones\">" + enlaces + "</div>" : "El cambio está en la introducción o en el cierre del tema.") + "</div>";
  }

  // ----- pintar el paso actual
  function pintar() {
    if (!vista) return;
    if (vista.rapido) return pintarRapido();
    if (vista.prog) return pintarPrograma();
    if (vista.bp) return pintarBP();
    var t = vista.t, s = est(vista.n), p = vista.pasos[s.paso], tot = vista.pasos.length;
    var h = '<div class="est-top"><button class="est-salir" data-acc="salir">← Salir</button><div class="est-tit">' + esc(nombre(t)) + " · " + esc(t.titulo) + "</div>" +
      '<div class="est-barra"><div style="width:' + Math.round(s.paso * 100 / (tot - 1)) + '%"></div></div>' +
      '<div class="est-donde">' + (p.k === "sec" ? "Apartado " + (p.i + 1) + " de " + t.secciones.length : p.k === "intro" ? "Inicio" : p.k === "rellenar" ? "Rellenar" : p.k === "explicalo" ? "Explícalo" : "Batería") + " · " + Math.round(s.paso * 100 / (tot - 1)) + "% del tema</div>" +
      '<div class="est-migas">' + vista.pasos.map(function (x, i) {
        var nom = x.k === "intro" ? "Inicio" : x.k === "sec" ? (i) + "" : x.k === "rellenar" ? "✍️" : x.k === "explicalo" ? "🗣️" : "🎯";
        var ok = x.k === "sec" ? notaSeccion(s, t, x.i) : null;
        var nueva = x.k === "sec" && esNueva(x.i);
        return '<button class="miga' + (i === s.paso ? " act" : i < s.paso || s.fin ? " vista" : "") + (ok === 1 ? " bien" : ok === 0 ? " floja" : "") + (nueva ? " nueva" : "") + '" data-acc="ir" data-i="' + i + '" title="' + esc(x.k === "sec" ? t.secciones[x.i].titulo + (nueva ? " · 🆕 cambiado desde tu última visita" : "") + (ok === 1 ? " · comprobación bien" : ok === 0 ? " · falló alguna comprobación" : "") : "") + '">' + nom + (ok === 1 ? "✓" : "") + "</button>";
      }).join("") + "</div></div>";
    h += '<div class="est-pag">';
    h += cajaCambios(p);
    if (p.k === "intro") {
      h += "<h2>" + esc(nombre(t)) + " · " + esc(t.titulo) + "</h2>" + '<div class="est-meta">' + fuego(t.peso) + " · unos " + (t.minutos || "?") + " min · " + t.secciones.length + " apartados</div>";
      h += md(t.intro);
      h += textoVueltas(s);
      if (t.pesoPorQue) h += '<div class="est-caja asi"><b>🔥 Qué cae de este tema</b>' + md(t.pesoPorQue) + "</div>";
      var cc = cuentaCae(t);
      if (cc.n) h += '<div class="est-caja cae"><b>📝 Lo que más cae, en preguntas</b><p>' +
        [cc.ex ? cc.ex + " de exámenes de otros años" + (cc.rep ? " (" + cc.rep + " repetidas en varias convocatorias)" : "") : "", cc.cae ? "🔴 " + cc.cae + " sobre lo que el profesor dijo que cae" : ""].filter(Boolean).join(" · ") +
        ". " + (cc.sinVer === cc.n ? "Aún no has hecho ninguna." : "Te faltan " + cc.sinVer + " por ver y fallas " + cc.falladas + ".") + "</p>" +
        '<div class="est-botones"><button data-acc="bat-ex">▶️ Hacer primero las que más caen (' + cc.n + ")</button></div></div>";
      if (rapido && rapido.temas && rapido.temas[vista.n]) h += '<div class="est-caja est-rap-caja"><b>⚡ Repaso rápido</b><p>El 20 % de este tema que resuelve la mayoría de las preguntas, en una página: para repasar la víspera.</p><div class="est-botones"><button data-acc="rapido">⚡ Ver el 80/20 de este tema</button></div></div>';
      h += cajaConfusiones(confusionesTema(vista.n), true);
      if (t.esquemas) h += cajaEsquemas(t);
      h += '<ol class="est-indice">' + t.secciones.map(function (x, i) { var ok = notaSeccion(s, t, i); return '<li><button data-acc="ir" data-i="' + (i + 1) + '">' + esc(x.titulo) + "</button> " + fuego(x.peso) + (esNueva(i) ? ' <span class="est-nuevo">🆕 cambiado</span>' : "") + (ok === 1 ? ' <span class="est-ok">✓ hecho</span>' : ok === 0 ? ' <span class="est-flojo">✓ hecho · repásalo</span>' : "") + "</li>"; }).join("") + "</ol>";
      if (s.notas && s.notas.length) h += '<details class="est-caja notas" open><summary><b>🗂️ Tus notas del tutor</b> <span class="sub">(' + s.notas.length + ")</span></summary>" + s.notas.map(function (x, i) { return '<div class="est-nota">' + pintarRespuesta(x) + '<button class="est-mini-b" data-acc="borra-nota" data-i="' + i + '">Quitar</button></div>'; }).join("") + "</details>";
      h += '<div class="est-caja clave"><b>Cómo se usa</b><ul><li>En cada apartado, primero una pregunta real <b>antes de leer</b>: respóndela aunque no la sepas (no cuenta; así lo retienes mejor).</li><li>Lee con calma y abre los 🤔 solo después de pensarlos.</li><li>Al final del apartado, la comprobación. Al final del tema, el cuadro para rellenar, el «explícalo» y la batería.</li></ul></div>';
      h += '<button class="est-sigue" data-acc="ir" data-i="1">Empezar →</button>';
      h += botonReiniciar(s);
    } else if (p.k === "sec") {
      var sec = t.secciones[p.i], previas = sec.previa || [], pend = previas.some(function (_, j) { return s.resp["pre:" + p.i + ":" + j] === undefined; });
      h += '<div class="est-meta">Apartado ' + (p.i + 1) + " de " + t.secciones.length + ' · <span title="Peso en examen">' + fuego(sec.peso) + "</span></div><h2>" + esc(sec.titulo) + (esNueva(p.i) ? ' <span class="est-nuevo">🆕 cambiado desde tu última visita</span>' : "") + "</h2>";
      if (sec.pesoPorQue) h += '<div class="est-peso">🔥 ' + esc(sec.pesoPorQue) + "</div>";
      h += cajaConfusiones(confusionesTema(vista.n).filter(function (c) { return c.sala.i === p.i; }), false);
      if (previas.length) {
        h += '<div class="est-previa"><div class="est-sec-t">🧩 Antes de leer <span class="sub">(no cuenta: respóndela aunque no la sepas)</span></div>';
        previas.forEach(function (r, j) { h += pregunta(r, "pre:" + p.i + ":" + j, "Pregunta previa"); });
        h += "</div>";
      }
      if (pend && !s["leer" + p.i]) {
        h += '<div class="est-velo">Responde la pregunta previa para abrir el apartado. <button data-acc="velo" data-i="' + p.i + '">Abrir sin responder</button></div>';
      } else {
        h += '<div class="est-lectura">' + (sec.bloques || []).map(bloque).join("") + "</div>";
        if (sec.cuestionario && sec.cuestionario.length) h += cajaCuestionario(sec, p.i);
        var com = sec.comprueba || [];
        if (com.length) {
          h += '<div class="est-comprueba"><div class="est-sec-t">✅ Comprueba que lo tienes</div>';
          com.forEach(function (r, j) { h += pregunta(r, "com:" + p.i + ":" + j, "Comprobación"); });
          h += "</div>";
        }
        h += '<button class="est-sigue" data-acc="ir" data-i="' + (s.paso + 1) + '">' + (p.i + 1 < t.secciones.length ? "Siguiente apartado →" : "Terminar la lectura →") + "</button>";
      }
    } else if (p.k === "rellenar") {
      var k = 0;
      h += "<h2>✍️ Rellena sin mirar</h2><p class=\"est-ayuda\">Escribe lo que falta. Recordar cuesta más que releer, y por eso funciona.</p>";
      t.rellenar.forEach(function (r) {
      h += '<div class="est-cuadro"><div class="est-cuadro-t">' + esc(r.titulo || "") + '</div><div class="est-scroll"><table><thead><tr>' + r.cab.map(function (c) { return "<th>" + esc(c) + "</th>"; }).join("") + "</tr></thead><tbody>";
      r.filas.forEach(function (f) {
        h += "<tr>" + f.map(function (c, i) {
          var tag = i ? "td" : "th";
          if (c && typeof c === "object") { var j = k++, v = s.huecos[j]; return "<" + tag + '><input class="est-hueco' + (v === 1 ? " ok" : v === 0 ? " mal" : "") + '" data-j="' + j + '" data-h="' + esc(c.h) + '" autocomplete="off" spellcheck="false">' + (v === 0 ? '<span class="sol">' + esc(c.h) + "</span>" : "") + "</" + tag + ">"; }
          return "<" + tag + ">" + inl(esc(c)) + "</" + tag + ">";
        }).join("") + "</tr>";
      });
      h += "</tbody></table></div></div>";
      });
      h += '<div class="est-botones"><button data-acc="corregir">Comprobar</button><button data-acc="soluciones">Ver soluciones</button></div>';
      h += '<button class="est-sigue" data-acc="ir" data-i="' + (s.paso + 1) + '">Seguir →</button>';
    } else if (p.k === "explicalo") {
      h += '<h2>🗣️ Explícalo sin mirar</h2><p class="est-ayuda">Respóndelo en voz alta o por escrito, y solo después mira la respuesta modelo y puntúate con sinceridad.</p>';
      var ia = window.EntrenadorIA && EntrenadorIA.conectada();
      if (ia) h += '<p class="est-ayuda">🧠 Si lo escribes, la IA te lo corrige como en un examen: qué tienes, qué te falta (primero lo que cae) y qué está mal.</p>';
      t.explicalo.forEach(function (x, i) {
        var v = s.expl[i], cor = (s.explIA || {})[i], txt = (s.explTxt || {})[i] || "";
        h += '<div class="est-expl"><div class="est-q-txt">' + esc(x.pide) + '</div><textarea rows="' + (ia ? 5 : 3) + '" data-i="' + i + '" placeholder="Tu explicación' + (ia ? "" : " (opcional)") + '…">' + esc(txt) + "</textarea>";
        if (ia) h += '<div class="est-botones"><button data-acc="corrige" data-i="' + i + '"' + (corrigiendo[i] ? " disabled" : "") + ">" + (corrigiendo[i] ? "Corrigiendo…" : cor ? "🧠 Corregir otra vez" : "🧠 Corrígemelo") + "</button></div>";
        if (cor) h += pintarCorreccion(cor);
        h += '<details' + (v !== undefined || cor ? " open" : "") + '><summary>Ver la respuesta modelo</summary>' + md(x.modelo) +
          '<div class="est-botones">' + ["❌ No me salía", "〰️ A medias", "✅ Lo tenía"].map(function (nm, j) { return '<button class="' + (v === j ? "act" : "") + '" data-acc="expl" data-i="' + i + '" data-v="' + j + '">' + nm + "</button>"; }).join("") + "</div></details></div>";
      });
      h += '<button class="est-sigue" data-acc="ir" data-i="' + (s.paso + 1) + '">Seguir →</button>';
    } else {
      var claves = Object.keys(s.resp).filter(function (c) { return /^(pre|com):\d+:\d+$/.test(c); });
      var com2 = claves.filter(function (c) { return c.indexOf("com") === 0; }), comOk = com2.filter(function (c) { return s.resp[c]; }).length;
      var hu = Object.keys(s.huecos), huOk = hu.filter(function (j) { return s.huecos[j]; }).length;
      var bat = dominioBateria(t.bateria), ex = examenes(t);
      h += "<h2>🎯 Tema leído</h2>";
      h += '<div class="est-res"><div><b>' + comOk + "/" + com2.length + "</b><span>comprobaciones</span></div><div><b>" + huOk + "/" + hu.length + "</b><span>huecos</span></div><div><b>" + bat.bien + "/" + bat.n + "</b><span>batería bien</span></div></div>";
      h += '<p class="est-ayuda">Ahora la batería del tema: todas sus preguntas reales (exámenes, Kahoot, clase y Guyton). Lo que falles volverá en el entrenador y en el plan de examen. Mejor hoy mismo, con el tema fresco.</p>';
      h += '<div class="est-botones grande"><button class="est-sigue" data-acc="bat">▶️ Batería del tema (' + t.bateria.filter(function (id) { return BY_ID.has(id); }).length + ")</button>" + (ex.length ? '<button data-acc="bat-ex">📝 Solo las de examen (' + ex.length + ")</button>" : "") + "</div>";
      var rt = repasoTema(t);
      h += '<div class="est-botones"><button data-acc="rep">🎯 Repaso inteligente (' + Math.min(20, rt.lista.length) + ')</button><button data-acc="tutor">💬 Pregúntale al tutor</button></div>';
      h += '<p class="est-ayuda">Repaso inteligente: primero lo que has fallado, lo que te toca por repaso espaciado y lo que acertaste dudando; después lo que no has visto. ' +
        (proximoRepaso({ tema: vista.n }) !== null ? "Próximo repaso de este tema: " + textoRepaso(proximoRepaso({ tema: vista.n })) + "." : "Repasa este tema dentro de 2–3 días con la batería (sin releer): recordar espaciado es lo que fija.") + "</p>";
      h += '<div class="est-botones"><button data-acc="ir" data-i="0">↺ Volver al inicio del tema</button><button data-acc="salir">← Salir</button></div>';
      h += botonReiniciar(s);
      if (!s.fin) { s.fin = Date.now(); guardar(); }
    }
    h += "</div>";
    h += '<button class="est-flota" data-acc="tutor" title="Tutor con IA: tablas, explicaciones, repasos y preguntas de este tema">💬 Tutor</button>';
    h += '<button class="est-flota siglas-b" data-acc="siglas" title="Siglas de este tema y su significado">🔤 Siglas</button><aside id="est-siglas"></aside>';
    pantalla().innerHTML = h;
    cargarSiglas().then(pintarSiglas);
  }

  // ----- ventana de siglas: a la derecha del texto (en pantalla ancha), fija mientras se lee.
  // Arriba, las siglas del apartado que se está leyendo, por orden de aparición; debajo, las del resto del tema.
  function textoDe(x, acc) {
    if (typeof x === "string") acc.push(x);
    else if (Array.isArray(x)) x.forEach(function (y) { textoDe(y, acc); });
    else if (x && typeof x === "object") Object.keys(x).forEach(function (k) { if (k !== "bateria" && k !== "src") textoDe(x[k], acc); });
    return acc;
  }
  function siglasEn(txt) {
    var out = [];
    Object.keys(siglas || {}).forEach(function (sg) {
      var re = new RegExp("(^|[^\\wÁÉÍÓÚÑáéíóúñ])" + sg.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?![\\wÁÉÍÓÚÑáéíóúñ])");
      var m = re.exec(txt);
      if (m) out.push([m.index, sg]);
    });
    return out.sort(function (a, b) { return a[0] - b[0]; }).map(function (x) { return x[1]; });
  }
  function pintarSiglas() {
    var box = document.getElementById("est-siglas");
    if (!box || !vista) return;
    if (!siglas || !Object.keys(siglas).length) { box.innerHTML = ""; box.classList.add("vacia"); return; }
    var pag = document.querySelector("#estudio-screen .est-pag");
    var aqui = siglasEn(pag ? pag.textContent : "");
    var cache = vista.siglasTema || (vista.siglasTema = siglasEn(textoDe(vista.t, []).join("\n")));
    var resto = cache.filter(function (x) { return aqui.indexOf(x) < 0; });
    var fila = function (sg) { return '<div class="sg"><b>' + esc(sg) + "</b><span>" + esc(siglas[sg]) + "</span></div>"; };
    var plegado = false; try { plegado = localStorage.getItem(K + "_siglas_resto") === "0"; } catch (e) {}
    var h = '<div class="sg-top"><b>🔤 Siglas</b><button class="sg-x" data-acc="siglas" title="Cerrar">✕</button></div><div class="sg-cuerpo">';
    h += '<div class="sg-t">En lo que estás leyendo</div>' + (aqui.length ? aqui.map(fila).join("") : '<div class="sub">Aquí no sale ninguna sigla.</div>');
    if (resto.length) h += '<details class="sg-resto"' + (plegado ? "" : " open") + '><summary class="sg-t">Resto del tema (' + resto.length + ")</summary>" + resto.map(fila).join("") + "</details>";
    box.innerHTML = h + "</div>";
    box.classList.remove("vacia");
    var d = box.querySelector(".sg-resto");
    if (d) d.addEventListener("toggle", function () { try { localStorage.setItem(K + "_siglas_resto", d.open ? "1" : "0"); } catch (e) {} });
  }

  // Un apartado está hecho cuando se han respondido sus comprobaciones: 1 si todas bien, 0 si falló alguna, null si no
  function notaSeccion(s, t, i) {
    var com = t.secciones[i].comprueba || [];
    if (!com.length) return null;
    var r = com.map(function (_, j) { return s.resp["com:" + i + ":" + j]; });
    if (r.some(function (x) { return x === undefined; })) return null;
    return r.every(function (x) { return x === 1; }) ? 1 : 0;
  }

  // Cuestionarios de Moodle de prácticas (de otros años y de este) y recopilaciones de prácticos: preguntas reales,
  // cuentan como «las que más caen» (Santi, 05-12-2026)
  var RE_CUESTIONARIO = /^🔬 (Cuestionarios? |Test \d|Práctic[oa]: |Recopilación)/;
  function deExamen(q) { return !!q && (/^📝/.test(q.topicBase) || /Examen/.test(q.topicBase) || RE_CUESTIONARIO.test(q.topicBase) || !!(q.caida && q.caida.length) || (window.Entrenador && Entrenador.origen(q).tipo === "examen")); }
  // Las que más caen: las de exámenes de otros años y las de lo que el profesor dijo en clase que se pregunta
  function examenes(t) {
    return (t.bateria || []).filter(function (id) { var q = BY_ID.get(id); return q && (deExamen(q) || q.cae); });
  }
  // Cuánto vale una pregunta para el examen (1 = entrenamiento normal): el mismo peso que usa el plan
  function valor(q) {
    if (window.PlanExamen && PlanExamen.factor) { try { return PlanExamen.factor(q); } catch (e) {} }
    return deExamen(q) && q.cae ? 2.2 : deExamen(q) || q.cae ? 1.9 : /^🎯/.test(q.topicBase || "") ? 1.6 : 1;
  }
  // Orden de una batería: primero lo que cayó en examen y además dijo que cae, luego examen o «cae»,
  // luego lo que puso el profesor y al final el resto; dentro de cada grupo, al azar
  function porPrioridad(qs) {
    return shuffle(qs).map(function (q, i) { return [q, i, Math.round(valor(q) * 4)]; }).sort(function (a, b) {
      return b[2] - a[2] || a[1] - b[1];
    }).map(function (x) { return x[0]; });
  }
  function bateria(n, soloExamen) {
    cargarTema(n).then(function (t) {
      var ids = soloExamen ? examenes(t) : t.bateria;
      var qs = ids.map(function (id) { return BY_ID.get(id); }).filter(Boolean);
      if (!qs.length) return alert("Este tema aún no tiene batería.");
      vista = null;
      document.getElementById("estudio-screen") && document.getElementById("estudio-screen").classList.add("hidden");
      temaBateria = n;
      App.beginSession(porPrioridad(qs), "estudio");
      botonTutorQuiz();
    });
  }
  // 📋 Esquemas maestros (IMI, 25-12-2026, Santi): cada tabla lleva su cuestionario, por cada
  // concepto la mejor pregunta real de examen y una nueva de aprendizaje, en ese orden. Se hace
  // con el motor normal: lo que falla va a falladas y cuenta en la mesa como cualquier otra.
  // data-v: «" "» todo en orden · «falt» las que faltan · «mal» las falladas.
  function filtraCues(ids, v) {
    var qsd = State.data.qs || {};
    return ids.filter(function (id) {
      var x = qsd[id];
      if (v === "falt") return !x || !x.a;
      if (v === "mal") { if (!x || !x.a) return false; var u = Array.isArray(x.h) && x.h.length ? x.h[x.h.length - 1] : null; return u ? u[1] !== 1 : x.l === 0; }
      return true;
    });
  }
  function lanzarCuestionario(ids, v) {
    var qs = filtraCues(ids || [], v).map(function (id) { return BY_ID.get(id); }).filter(Boolean);
    if (!qs.length) return alert(v === "mal" ? "No tienes falladas aquí." : v === "falt" ? "Ya las has hecho todas." : "Este cuestionario está vacío.");
    vista = null;
    document.getElementById("estudio-screen") && document.getElementById("estudio-screen").classList.add("hidden");
    App.beginSession(qs, "estudio");
    botonTutorQuiz();
  }
  function botonesCues(ids, acc, extra) {
    var d = dominioBateria(ids), mal = filtraCues(ids, "mal").length, falt = filtraCues(ids, "falt").length;
    return '<div class="est-botones"><button class="est-sigue" data-acc="' + acc + '"' + extra + ' data-v="">▶️ Cuestionario (' + ids.length + ")</button>" +
      (falt && falt < ids.length ? '<button data-acc="' + acc + '"' + extra + ' data-v="falt">⏭️ Las que faltan (' + falt + ")</button>" : "") +
      (mal ? '<button data-acc="' + acc + '"' + extra + ' data-v="mal">❌ Las falladas (' + mal + ")</button>" : "") + "</div>" +
      '<div class="est-meta">' + d.hechas + " hechas · " + d.bien + " bien · " + mal + " falladas</div>";
  }
  function cajaCuestionario(sec, i) {
    var ex = sec.cuestionario.filter(function (id) { var q = BY_ID.get(id); return q && !/^📋/.test(q.topic || ""); }).length;
    return '<div class="est-caja cae"><b>📝 Cuestionario de esta tabla</b><p>' + ex + " de exámenes anteriores o Moodle y " + (sec.cuestionario.length - ex) +
      " nuevas para aprender el concepto (🤖), concepto a concepto y en el orden de la tabla.</p>" + botonesCues(sec.cuestionario, "cues", ' data-i="' + i + '"') + "</div>";
  }
  var esqTodos = null;
  function temasEsquemas() { return (indice && indice.temas || []).filter(function (e) { return /Esquemas maestros/.test(e.bloque || ""); }); }
  function cuestionarioEsquemas(v) {
    Promise.all(temasEsquemas().map(function (e) { return cargarTema(e.tema); })).then(function (ts) {
      var ids = [];
      ts.filter(function (t) { return !t.examenesP1; }).forEach(function (t) { (t.bateria || []).forEach(function (id) { if (ids.indexOf(id) < 0) ids.push(id); }); });
      lanzarCuestionario(ids, v);
    });
  }
  function cajaEsquemas(t) {
    var h = '<div class="est-caja cae"><b>📝 ' + esc(t.cuesTitulo || "Cuestionario de todo el bloque") + '</b><p>' + t.bateria.length + " preguntas: " + esc(t.cuesTexto || "las de todas sus tablas") + ".</p>" + botonesCues(t.bateria, "cues-blq", "") + "</div>";
    // Un tema con cuestionario que no es de los Esquemas maestros (p. ej. «Exámenes de otros años» de Genética) no lleva la caja de los esquemas
    if (!/Esquemas maestros/.test(t.bloque || "")) return h;
    h += '<div class="est-caja clave"><b>📋 Todos los esquemas</b><div class="est-botones">' + temasEsquemas().map(function (e) { return '<button data-acc="esq-ir" data-n="' + e.tema + '"' + (t.tema === e.tema ? " disabled" : "") + ">" + esc(e.etiqueta || "") + " · " + esc(e.titulo || "") + "</button>"; }).join("") +
      '</div><div class="est-botones"><button data-acc="cues-todo" data-v="">▶️ Todos los esquemas</button><button data-acc="cues-todo" data-v="falt">⏭️ Las que faltan</button><button data-acc="cues-todo" data-v="mal">❌ Las falladas</button></div></div>';
    return h;
  }

  // Lo que cae de un tema, contado: exámenes (y cuántas repetidas), lo que dijo el profesor y cuántas fallas
  function cuentaCae(t) {
    var c = { ex: 0, rep: 0, cae: 0, falladas: 0, sinVer: 0, n: 0 }, qs = State.data.qs || {};
    examenes(t).forEach(function (id) {
      var q = BY_ID.get(id), s = qs[id];
      c.n++;
      if (deExamen(q)) { c.ex++; if (window.Entrenador && (Entrenador.origen(q).veces || 1) > 1) c.rep++; }
      if (q.cae) c.cae++;
      if (!s || !s.a) c.sinVer++;
      else { var h = Array.isArray(s.h) && s.h.length ? s.h[s.h.length - 1] : null; if (h ? h[1] !== 1 : s.l === 0) c.falladas++; }
    });
    return c;
  }

  function corregirHuecos(revelar) {
    var s = est(vista.n);
    document.querySelectorAll("#estudio-screen .est-hueco").forEach(function (inp) {
      var j = inp.getAttribute("data-j"), sol = inp.getAttribute("data-h"), v = norma(inp.value);
      if (revelar) { if (s.huecos[j] !== 1) s.huecos[j] = 0; return; }
      if (!v) return;
      var ok = v === norma(sol) || (v.length >= 4 && (norma(sol).indexOf(v) >= 0 || v.indexOf(norma(sol)) >= 0)) ||
        norma(sol).split(/ o | \/ /).some(function (alt) { return alt && v === alt.trim(); });
      s.huecos[j] = ok ? 1 : 0;
    });
    guardar();
    var vals = {};
    document.querySelectorAll("#estudio-screen .est-hueco").forEach(function (inp) { vals[inp.getAttribute("data-j")] = inp.value; });
    pintar();
    document.querySelectorAll("#estudio-screen .est-hueco").forEach(function (inp) { var j = inp.getAttribute("data-j"); if (vals[j]) inp.value = vals[j]; else if (revelar) inp.value = inp.getAttribute("data-h"); });
  }

  function clic(ev) {
    var b = ev.target.closest("button");
    if (!b || !vista) return;
    if (vista.rapido) return clicRapido(b);
    if (vista.prog) return clicPrograma(b);
    if (vista.bp) return clicBP(b);
    if (b.getAttribute("data-acc") === "rapido") return abrirRapido(vista.n);
    var s = est(vista.n);
    marcarDia(vista.n);
    if (b.hasAttribute("data-o")) {
      var clave = b.getAttribute("data-q"), o = +b.getAttribute("data-o"), ref = refDe(clave);
      var q = typeof ref === "number" ? BY_ID.get(ref) : ref;
      if (!q || s.resp[clave] !== undefined) return;
      s.resp[clave] = o === q.correct ? 1 : 0;
      s.resp[clave + "_o"] = o;
      guardar();
      var y = window.scrollY;
      pintar();
      window.scrollTo(0, y);
      return;
    }
    var acc = b.getAttribute("data-acc");
    if (acc === "siglas") { var sg = document.getElementById("est-siglas"); if (sg) sg.classList.toggle("abierta"); return; }
    if (acc === "reini") {
      // Dos toques, sin ventana de confirmación: el primero pregunta, el segundo borra
      if (!b.classList.contains("seguro")) { b.classList.add("seguro"); b.textContent = "¿Seguro? Toca otra vez: se borran tus respuestas de este tema (lo estudiado sigue contando)"; return; }
      reiniciar(vista.n); pintar(); window.scrollTo(0, 0); return;
    }
    if (acc === "salir") salir();
    else if (acc === "ir") irPaso(+b.getAttribute("data-i"));
    else if (acc === "velo") { s["leer" + b.getAttribute("data-i")] = 1; guardar(); pintar(); }
    else if (acc === "corregir") corregirHuecos(false);
    else if (acc === "soluciones") corregirHuecos(true);
    else if (acc === "expl") { s.expl[b.getAttribute("data-i")] = +b.getAttribute("data-v"); guardar(); var y2 = window.scrollY; pintar(); window.scrollTo(0, y2); }
    else if (acc === "par") b.classList.add("vista");
    else if (acc === "bat") bateria(vista.n, false);
    else if (acc === "cues") lanzarCuestionario(vista.t.secciones[+b.getAttribute("data-i")].cuestionario, b.getAttribute("data-v"));
    else if (acc === "cues-blq") lanzarCuestionario(vista.t.bateria, b.getAttribute("data-v"));
    else if (acc === "esq-ir") { abrir(+b.getAttribute("data-n"), 0); }
    else if (acc === "cues-todo") cuestionarioEsquemas(b.getAttribute("data-v"));
    else if (acc === "rep") repasoInteligente(vista.n);
    else if (acc === "tutor") Tutor.abrir(vista.n);
    else if (acc === "borra-nota") { (s.notas || []).splice(+b.getAttribute("data-i"), 1); guardar(); pintar(); }
    else if (acc === "bat-ex") bateria(vista.n, true);
    else if (acc === "corrige") corregirExplicalo(+b.getAttribute("data-i"));
    else if (acc === "conf-ir") irPaso(+b.getAttribute("data-i") + 1);
    else if (acc === "conf-ok") { if (window.PlanExamen && PlanExamen.resolver) PlanExamen.resolver(+b.getAttribute("data-t")); var y3 = window.scrollY; pintar(); window.scrollTo(0, y3); }
  }

  // ------------------------------------------------------------------ programa de repaso
  // Un apartado de la sala hecho solo de preguntas (estudio/<clave>/programa-NN.json, lo
  // rehace tools/programa_repaso.py): las que más caen de unos temas y las preguntas de examen
  // huérfanas de esos temas, repartidas en exámenes fijos de unas 100 con los temas mezclados.
  // Los exámenes son fijos para ver cómo mejora la nota al repetirlos. Cada intento se guarda
  // en _d.p[archivo][nº de examen] = [{t, n, ok, mal}]; «fall» son todas las que ha fallado alguna vez
  // en el programa (_d.pf[archivo]) más las que marcó con «🤔 Dudo» o «🎲 Adivino» aunque las
  // acertara (_d.pm[archivo]; Santi, 28-11-2026), y «azar» uno al azar. Lo que se responde cuenta en el motor como cualquier otra pregunta.
  var programas = {}, progActivo = null;
  if (!_d.p) _d.p = {};
  function cargarPrograma(a) {
    if (programas[a]) return Promise.resolve(programas[a]);
    return pedir(a).then(function (p) { migrarUnidos(a, p); programas[a] = p; return p; });
  }
  // programa.unidos = {de, por} (IMI, Santi 13-12-2026): los «de» exámenes antiguos se unieron de «por» en «por».
  // Una vez por programa, los intentos antiguos se guardan en _d.pAntes[archivo] (no se pierde nada) y cada
  // examen nuevo recibe la suma de los intentos de los suyos, emparejados en orden (1.º con 1.º…), si los hizo todos.
  function migrarUnidos(a, p) {
    var u = p.unidos;
    if (!u || !u.por || !u.de) return;
    if (!_d.pu) _d.pu = {};
    var marca = u.de + "/" + u.por;
    if (_d.pu[a] === marca) return;
    var x = _d.p[a] || {}, antes = {};
    Object.keys(x).forEach(function (k) { if (/^\d+$/.test(k)) { antes[k] = x[k]; delete x[k]; } });
    if (!_d.pAntes) _d.pAntes = {};
    _d.pAntes[a] = antes;
    for (var j = 0; j * u.por < u.de; j++) {
      var grupo = [], n = Infinity;
      for (var k = j * u.por; k < (j + 1) * u.por && k < u.de; k++) { var l = antes[k] || []; grupo.push(l); n = Math.min(n, l.length); }
      var nuevos = [];
      for (var i = 0; i < n; i++) {
        var y = { t: 0, n: 0, ok: 0, mal: 0 };
        grupo.forEach(function (l) { y.t = Math.max(y.t, l[i].t); y.n += l[i].n || 0; y.ok += l[i].ok || 0; y.mal += l[i].mal || 0; });
        nuevos.push(y);
      }
      if (nuevos.length) x[j] = nuevos;
    }
    if (Object.keys(x).length) _d.p[a] = x;
    _d.pu[a] = marca; guardar();
  }
  function intentos(a, ex) { var x = (_d.p || {})[a]; return (x && x[ex]) || []; }
  function temaDePrograma(q) {
    var a = progActivo && progActivo.a, p = a && programas[a];
    return (p && q && p.tema[q.id]) || null;
  }
  function filasPrograma(n) {
    return ((indice && indice.programas) || []).filter(function (g) { return g.despues === n; }).map(function (g) {
      var hechos = g.examenes.filter(function (_, i) { return intentos(g.archivo, i).length; }).length;
      var ult = [];
      g.examenes.forEach(function (_, i) { var l = intentos(g.archivo, i); if (l.length) ult.push(l[l.length - 1]); });
      var ok = ult.reduce(function (a, x) { return a + x.ok; }, 0), tot = ult.reduce(function (a, x) { return a + x.n; }, 0);
      var av = indice.avance === g.archivo ? avancePrograma() : null;
      var estado = av ? av.resp + "/" + av.n + " hechas (" + av.pct + " %)" + (av.resp ? " · " + av.bien + " sin fallar" : "") + " · " + hechos + "/" + g.examenes.length + " exámenes"
        : hechos ? hechos + "/" + g.examenes.length + " hechos · " + Math.round(ok * 100 / (tot || 1)) + "% bien" : "sin empezar";
      return '<div class="est-fila prog' + (hechos === g.examenes.length ? " dominado" : hechos ? " curso" : "") + '"><button class="est-tema" data-est="prog" data-a="' + esc(g.archivo) + '"><span class="n">📋</span> ' + esc(g.titulo) +
        '<span class="meta">Solo preguntas · ' + g.examenes.length + " exámenes de ~" + Math.round(g.preguntas / g.examenes.length) + " · " + g.preguntas + " preguntas · " +
        estado + "</span></button></div>";
    }).join("");
  }
  function abrirPrograma(a) {
    cargarPrograma(a).then(function (p) {
      vista = { prog: a, p: p };
      mostrar(true);
      pintar();
    }).catch(function (e) { console.warn("estudio", e); alert("No se ha podido cargar el programa. Revisa la conexión."); });
  }
  function ultimaRespuesta(id) {
    var s = State.data.qs && State.data.qs[id];
    if (!s || !s.a) return null;
    var h = Array.isArray(s.h) && s.h.length ? s.h[s.h.length - 1] : null;
    return h ? h[1] === 1 : s.l !== 0;
  }
  function todasPrograma(p) { return [].concat.apply([], p.examenes); }
  // Quita de una lista guardada (hechas, falladas, marcadas) las preguntas que ya no están en el programa
  // (Histología, 13-12-2026: se quitaron las de dientes y las no dadas en clase). Devuelve la misma lista.
  function podarPrograma(l, p) {
    if (!p._ids) { p._ids = {}; todasPrograma(p).forEach(function (id) { p._ids[id] = 1; }); }
    var antes = l.length;
    for (var i = l.length - 1; i >= 0; i--) if (!p._ids[l[i]]) l.splice(i, 1);
    if (l.length !== antes) guardar();
    return l;
  }
  // Todas las que ha fallado alguna vez haciendo este programa (_d.pf[archivo]), aunque luego
  // las acierte. La primera vez se rellena con lo que tenía fallado y con los fallos del
  // historial desde un día antes del primer examen apuntado.
  function desdePrimerExamen(a) {
    var t0 = Infinity, x = _d.p[a] || {};
    Object.keys(x).forEach(function (k) { (x[k] || []).forEach(function (r) { t0 = Math.min(t0, r.t); }); });
    return (t0 - 864e5) / 1000;
  }
  function falladasPrograma(a, p) {
    if (!_d.pf) _d.pf = {};
    if (!_d.pfIni) _d.pfIni = {};
    var l = _d.pf[a] || (_d.pf[a] = []);
    if (!_d.pfIni[a]) {
      var t0 = desdePrimerExamen(a);
      todasPrograma(p).forEach(function (id) {
        var s = State.data.qs && State.data.qs[id];
        var mal = ultimaRespuesta(id) === false || (s && Array.isArray(s.h) && s.h.some(function (h) { return h[1] !== 1 && h[0] >= t0; }));
        if (mal && l.indexOf(id) < 0) l.push(id);
      });
      _d.pfIni[a] = 1; guardar();
    }
    return podarPrograma(l, p);
  }
  // Las que marcó con «🤔 Dudo» o «🎲 Adivino» (confianza 2 o 3 en el historial) haciendo este
  // programa, aunque las acertara. La primera vez se rellena con el historial desde un día antes
  // del primer examen apuntado.
  function marcadasPrograma(a, p) {
    if (!_d.pm) _d.pm = {};
    if (!_d.pmIni) _d.pmIni = {};
    var l = _d.pm[a] || (_d.pm[a] = []);
    if (!_d.pmIni[a]) {
      var t0 = desdePrimerExamen(a);
      todasPrograma(p).forEach(function (id) {
        var s = State.data.qs && State.data.qs[id];
        if (s && Array.isArray(s.h) && s.h.some(function (h) { return (h[3] === 2 || h[3] === 3) && h[0] >= t0; }) && l.indexOf(id) < 0) l.push(id);
      });
      _d.pmIni[a] = 1; guardar();
    }
    return podarPrograma(l, p);
  }
  // Falladas y marcadas con duda, juntas y sin repetir: lo que repasa «❌ Repasar…»
  // (13-12-2026) también las marcadas con 🔖 en la plataforma mientras sigan marcadas
  function marcadasBM(p) { return todasPrograma(p).filter(function (id) { var s = State.data.qs && State.data.qs[id]; return !!(s && s.m); }); }
  function repasarPrograma(a, p) {
    var f = falladasPrograma(a, p), m = marcadasPrograma(a, p).concat(marcadasBM(p));
    var out = f.slice();
    m.forEach(function (id) { if (out.indexOf(id) < 0) out.push(id); });
    return out;
  }
  // Avance de la asignatura medido con un recopilatorio (indice.avance; Histología, Santi 13-12-2026):
  // lo respondido de él, de 0 a 100. null si no hay o aún no se ha cargado (lo carga y repinta).
  function avancePrograma() {
    var a = indice && indice.avance;
    if (!a) return null;
    var p = programas[a];
    if (!p) { cargarPrograma(a).then(function () { pintarPortada(); }).catch(function () {}); return null; }
    // «bien» = hechas que nunca ha fallado en el programa (la última respuesta casi siempre es buena: el motor repite las falladas)
    var todas = todasPrograma(p), hechas = hechasPrograma(a, p), fall = falladasPrograma(a, p), bien = 0;
    hechas.forEach(function (id) { if (fall.indexOf(id) < 0) bien++; });
    return { archivo: a, titulo: p.titulo, n: todas.length, resp: hechas.length, bien: bien, pct: todas.length ? Math.round(hechas.length * 100 / todas.length) : 0 };
  }
  // Las preguntas del programa que ha respondido DENTRO de él (cualquier examen, «al azar», falladas…),
  // aunque no termine el examen (_d.ph[archivo]; Santi, 13-12-2026). La primera vez se rellena con el
  // historial desde programa.desde (o desde un día antes del primer examen apuntado).
  function hechasPrograma(a, p) {
    if (!_d.ph) _d.ph = {};
    if (!_d.phIni) _d.phIni = {};
    var l = _d.ph[a] || (_d.ph[a] = []);
    // programa.desde = "siempre" (Histología, Santi 13-12-2026): cuenta también lo respondido antes en otros bancos.
    // Si cambia «desde», se vuelve a rellenar (sin quitar nada de lo ya apuntado).
    var marca = p.desde || "1";
    if (_d.phIni[a] !== marca) {
      var t0 = p.desde === "siempre" ? -Infinity : p.desde ? Date.parse(p.desde) / 1000 : desdePrimerExamen(a);
      todasPrograma(p).forEach(function (id) {
        var s = State.data.qs && State.data.qs[id];
        if (s && Array.isArray(s.h) && s.h.some(function (h) { return h[0] >= t0; }) && l.indexOf(id) < 0) l.push(id);
      });
      _d.phIni[a] = marca; guardar();
    }
    return podarPrograma(l, p);
  }
  function apuntarHecha(a, id) {
    if (!_d.ph) _d.ph = {};
    var l = _d.ph[a] || (_d.ph[a] = []);
    if (l.indexOf(id) < 0) { l.push(id); guardar(); }
  }
  function apuntarFallo(a, id) {
    if (!_d.pf) _d.pf = {};
    var l = _d.pf[a] || (_d.pf[a] = []);
    if (l.indexOf(id) < 0) { l.push(id); guardar(); }
  }
  function apuntarMarca(a, id) {
    if (!_d.pm) _d.pm = {};
    var l = _d.pm[a] || (_d.pm[a] = []);
    if (l.indexOf(id) < 0) { l.push(id); guardar(); }
  }
  // Filtro del repaso (Santi, 13-12-2026): preferencia («pref») o exclusividad («solo») para lo que la profesora
  // dijo que cae (🔴 q.cae), lo que ya cayó en exámenes o cuestionarios (📝 deExamen) y lo que lleva imagen (🖼️ q.img).
  // Cada grupo se enciende aparte; vale para el examen al azar y, en «solo», también para las falladas.
  // _d.pfil[archivo] = {cae, ex, img, modo: "igual" | "pref" | "solo"}
  function filtroPrograma(a) {
    if (!_d.pfil) _d.pfil = {};
    return _d.pfil[a] || (_d.pfil[a] = { cae: 1, ex: 1, img: 1, modo: "igual" });
  }
  function entraFiltro(q, f) { return !!q && ((f.cae && !!q.cae) || (f.ex && deExamen(q)) || (f.img && !!q.img)); }
  function filtrarIds(a, ids) {
    var f = filtroPrograma(a);
    return f.modo === "solo" ? ids.filter(function (id) { return entraFiltro(BY_ID.get(id), f); }) : ids;
  }
  var ultimoAzar = null;
  // Al azar, pero primero lo que aún no ha hecho en este programa (lo nunca visto antes que nada),
  // luego lo que falló y al final el resto (Santi, 13-12-2026: que el azar haga avanzar el recopilatorio)
  function azarPrograma(p, a) {
    var hechas = a ? hechasPrograma(a, p) : [], f = a ? filtroPrograma(a) : { modo: "igual" };
    var pool = a ? filtrarIds(a, todasPrograma(p)) : todasPrograma(p);
    var l = shuffle(pool).map(function (id) {
      var r = ultimaRespuesta(id), k = hechas.indexOf(id) < 0 ? (r === null ? 0 : 1) : r === false ? 2 : 3;
      if (f.modo === "pref" && !entraFiltro(BY_ID.get(id), f)) k += 4;      // primero las elegidas
      return [id, k];
    });
    l.sort(function (x, y) { return x[1] - y[1]; });
    return (ultimoAzar = l.slice(0, p.tam || 100).map(function (x) { return x[0]; }));
  }
  // Por defecto corrige cada pregunta; el simulacro (corrige al final) hay que elegirlo
  function comoExamen() { try { return localStorage.getItem(K + "_prog_corr") === "examen"; } catch (e) { return false; } }
  function nota(x) { return Math.round(x.ok * 100 / (x.n || 1)); }
  function pintarPrograma() {
    var a = vista.prog, p = vista.p, ex = comoExamen();
    var porTema = {};
    Object.keys(p.tema).forEach(function (id) { porTema[p.tema[id]] = (porTema[p.tema[id]] || 0) + 1; });
    var ets = {};
    (indice.temas || []).forEach(function (e) { ets[e.tema] = e; });
    var todas = todasPrograma(p), vistas = 0, bien = 0;
    todas.forEach(function (id) { var r = ultimaRespuesta(id); if (r !== null) { vistas++; if (r) bien++; } });
    var hechasP = hechasPrograma(a, p).length, faltan = todas.length - hechasP;
    var fall = repasarPrograma(a, p), nFall = falladasPrograma(a, p).length, nMarc = fall.length - nFall, sig = -1, yaBien = fall.filter(function (id) { return ultimaRespuesta(id) === true; }).length;
    p.examenes.forEach(function (_, i) { if (sig < 0 && !intentos(a, i).length) sig = i; });
    var h = '<div class="est-top"><button class="est-salir" data-acc="salir">← Salir</button><div class="est-tit">📋 ' + esc(p.titulo) + "</div></div>";
    h += '<div class="est-pag"><h2>📋 ' + esc(p.titulo) + "</h2>";
    h += '<div class="est-meta">' + todas.length + " preguntas · " + p.examenes.length + " exámenes · " + vistas + " respondidas alguna vez · " + bien + " bien la última vez</div>";
    h += '<div class="est-meta"><b>Llevas ' + hechasP + " de " + todas.length + " hechas aquí (" + Math.round(hechasP * 100 / (todas.length || 1)) + " %)</b>, contando los exámenes al azar y los que dejas a medias · quedan " + faltan + " sin hacer.</div>";
    if (p.intro) h += '<div class="est-txt">' + md(p.intro) + "</div>";
    if (planDe(a)) h += planHTML(planDe(a), true);
    h += '<div class="est-prog-temas">' + p.temas.map(function (n) {
      return '<span title="' + esc(ets[n] ? ets[n].titulo : "") + '">' + esc(ets[n] ? corto(ets[n]) : "T" + n) + " · " + (porTema[n] || 0) + "</span>";
    }).join("") + "</div>";
    // Avisos del profesor para este examen (programa.avisos: título, cita, texto y preguntas de cada uno)
    if (Array.isArray(p.avisos) && p.avisos.length) {
      h += '<div class="est-avisos"><h3>' + esc(p.avisosTitulo || "🔴 Lo que el profesor avisó en clase") + "</h3>";
      if (p.avisosIntro) h += '<div class="est-txt">' + md(p.avisosIntro) + "</div>";
      var todasAv = [];
      p.avisos.forEach(function (av, k) {
        var ids = (av.ids || []).filter(function (id) { return BY_ID.has(id); }), v = 0, b = 0;
        ids.forEach(function (id) { var r = ultimaRespuesta(id); if (r !== null) { v++; if (r) b++; } todasAv.push(id); });
        var l = intentos(a, "av" + k), u = l[l.length - 1];
        h += '<div class="est-av' + (u ? (nota(u) >= 80 ? " bien" : nota(u) >= 50 ? " medio" : " flojo") : "") + '"><div class="est-pex-t"><b>' + (k + 1) + ". " + esc(av.titulo) + "</b>" +
          (av.cita ? '<div class="est-cita">' + esc(av.cita) + "</div>" : "") + (av.md ? '<div class="est-av-txt">' + md(av.md) + "</div>" : "") +
          '<span class="meta">' + ids.length + " preguntas · " + v + " respondidas · " + b + " bien la última vez" + (u ? " · último intento (" + diaMes(u.t) + "): " + u.ok + "/" + u.n : "") + "</span></div>" +
          '<button data-acc="pex" data-i="av' + k + '">' + (u ? "🔁 Repetir" : "▶️ Practicar") + "</button></div>";
      });
      var lt = intentos(a, "avtodos");
      h += '<div class="est-botones"><button data-acc="pex" data-i="avtodos">🔴 Todas las de los avisos (' + todasAv.length + ")" + (lt.length ? " · última vez " + lt[lt.length - 1].ok + "/" + lt[lt.length - 1].n : "") + "</button></div></div>";
    }
    h += '<div class="est-prog-modo"><button data-acc="pmodo" data-v="cada" class="' + (ex ? "" : "act") + '">✅ Corrigiendo cada pregunta (con tutor)</button>' +
      '<button data-acc="pmodo" data-v="examen" class="' + (ex ? "act" : "") + '">📝 Como en el examen: corrige al final</button></div>';
    h += '<p class="est-ayuda">' + (ex ? "📝 Modo examen: no verás si aciertas ni la explicación hasta terminar; al acabar, «🔍 Revisar respuestas» te las enseña todas."
      : "✅ Cada pregunta se corrige al responderla y sale su explicación.") + "</p>";
    h += '<div class="est-pex-lista">';
    p.examenes.forEach(function (ids, i) {
      var l = intentos(a, i), u = l[l.length - 1], mejor = l.reduce(function (m, x) { return Math.max(m, nota(x)); }, 0);
      h += '<div class="est-pex' + (u ? (nota(u) >= 80 ? " bien" : nota(u) >= 50 ? " medio" : " flojo") : "") + (i === sig ? " sig" : "") + '"><div class="est-pex-t"><b>Examen ' + (i + 1) + (p.nombres && p.nombres[i] ? " · " + esc(p.nombres[i]) : "") + "</b> · " + ids.length + " preguntas" +
        '<span class="meta">' + (u ? "Último (" + diaMes(u.t) + "): " + u.ok + "/" + u.n + " · " + nota(u) + "%" + (l.length > 1 ? " · mejor " + mejor + "% · " + l.length + " veces" : "") : i === sig ? "▶️ Te toca este" : "Sin hacer") + "</span></div>" +
        '<button data-acc="pex" data-i="' + i + '">' + (u ? "🔁 Repetir" : "▶️ Hacer") + "</button></div>";
    });
    h += "</div>";
    var fil = filtroPrograma(a), nG = { cae: 0, ex: 0, img: 0 }, elegidas = 0, elegHechas = 0, hechSet = {};
    hechasPrograma(a, p).forEach(function (id) { hechSet[id] = 1; });
    todas.forEach(function (id) { var q = BY_ID.get(id); if (!q) return; if (q.cae) nG.cae++; if (deExamen(q)) nG.ex++; if (q.img) nG.img++; if (entraFiltro(q, fil)) { elegidas++; if (hechSet[id]) elegHechas++; } });
    var nadaFil = !fil.cae && !fil.ex && !fil.img;
    h += '<div class="est-filtro"><div class="est-sec-t">🎯 Qué preguntas: dar preferencia o solo estas</div><div class="est-prog-modo">' +
      [["cae", "🔴 La profesora dijo que cae"], ["ex", "📝 Ya cayó en exámenes o cuestionarios"], ["img", "🖼️ Con imagen"]].map(function (g) {
        return '<button data-acc="pfil" data-k="' + g[0] + '" class="' + (fil[g[0]] ? "act" : "") + '">' + (fil[g[0]] ? "☑ " : "☐ ") + g[1] + " (" + nG[g[0]] + ")</button>";
      }).join("") + '</div><div class="est-prog-modo">' +
      [["igual", "Todas por igual"], ["pref", "⬆️ Primero estas"], ["solo", "🎯 Solo estas"]].map(function (m) {
        return '<button data-acc="pfil" data-m="' + m[0] + '" class="' + (fil.modo === m[0] ? "act" : "") + '">' + m[1] + "</button>";
      }).join("") + "</div>" +
      '<p class="est-ayuda">' + (nadaFil ? "No has marcado ningún grupo: entran todas." : elegidas + " preguntas con lo marcado (se cuentan una vez aunque estén en varios grupos) · llevas " + elegHechas + " hechas · quedan " + (elegidas - elegHechas) + ". ") +
      (fil.modo === "solo" ? "El examen al azar y las falladas traen solo estas." : fil.modo === "pref" ? "El examen al azar trae primero estas (antes las que no has hecho) y completa con el resto." : "Ahora no cambia nada: elige «Primero estas» o «Solo estas».") +
      " Los exámenes numerados no cambian: tienen siempre las mismas preguntas.</p></div>";
    var nAzar = Math.min(fil.modo === "solo" && !nadaFil ? elegidas : todas.length, p.tam || 100), notaFil = fil.modo === "solo" && !nadaFil ? ", solo 🎯" : fil.modo === "pref" && !nadaFil ? ", primero 🎯" : "";
    var lf = intentos(a, "fall"), lz = intentos(a, "azar");
    h += '<div class="est-botones">' + (nFall ? '<button data-acc="pex" data-i="fallsolo">❌ Solo las falladas (' + nFall + ")</button>" : "") +
      (fall.length ? '<button data-acc="pex" data-i="fall">❌🔖 Falladas y marcadas (' + fall.length + (nMarc ? " · " + nFall + " falladas y " + nMarc + " marcadas 🤔🎲🔖" : "") + (yaBien ? " · " + yaBien + " ya acertadas después" : "") + ")</button>" : "") +
      '<button data-acc="pex" data-i="azar">🎲 Un examen al azar de ' + nAzar + (faltan ? " (primero las sin hacer" + notaFil + ")" : " (primero lo fallado" + notaFil + ")") + "</button></div>";
    h += diarioHTML(a);
    if (lf.length || lz.length) h += '<p class="est-ayuda">' + [lf.length ? "Falladas, la última vez: " + lf[lf.length - 1].ok + "/" + lf[lf.length - 1].n : "", lz.length ? "Al azar, la última vez: " + lz[lz.length - 1].ok + "/" + lz[lz.length - 1].n : ""].filter(Boolean).join(" · ") + "</p>";
    h += '<p class="est-ayuda">Cada examen tiene siempre las mismas preguntas, en otro orden cada vez, para que veas cómo sube la nota al repetirlo. Lo que respondes aquí cuenta para el avance, los repasos y el plan como cualquier otra pregunta. «❌ Repasar…» junta las que has fallado alguna vez en este repaso y las que marcaste con «🤔 Dudo» o «🎲 Adivino», aunque las acertaras.</p>';
    h += '<div class="est-botones"><button data-acc="salir">← Salir</button></div></div>';
    var pan = pantalla();
    pan.innerHTML = h;
  }
  function clicPrograma(b) {
    var acc = b.getAttribute("data-acc"), p = vista.p, a = vista.prog;
    if (acc === "salir") return salir();
    if (acc === "pfil") {
      var f = filtroPrograma(a), k = b.getAttribute("data-k"), m = b.getAttribute("data-m");
      if (k) f[k] = f[k] ? 0 : 1;
      if (m) f.modo = m;
      guardar(); return pintar();
    }
    if (acc === "pmodo") { try { localStorage.setItem(K + "_prog_corr", b.getAttribute("data-v")); } catch (e) {} return pintar(); }
    if (acc === "plan") return accionPlan(b);
    if (acc !== "pex") return;
    lanzarPrograma(a, p, b.getAttribute("data-i"));
  }
  // Lanza un examen del programa (nº), «fall», «azar», «avtodos» o «avN» con el modo de corrección elegido
  function lanzarPrograma(a, p, i) {
    var ids;
    if (i === "fall") ids = filtrarIds(a, repasarPrograma(a, p).slice());
    else if (i === "fallsolo") ids = filtrarIds(a, falladasPrograma(a, p).slice());
    else if (i === "azar") ids = azarPrograma(p, a);
    else if (i === "avtodos") ids = [].concat.apply([], (p.avisos || []).map(function (av) { return av.ids || []; }));
    else if (/^av\d+$/.test(i)) ids = (p.avisos && p.avisos[+i.slice(2)] && p.avisos[+i.slice(2)].ids) || [];
    else ids = p.examenes[+i];
    var qs = (ids || []).map(function (id) { return BY_ID.get(id); }).filter(Boolean);
    if (!qs.length) return alert("No hay preguntas para este examen.");
    var ex = comoExamen(), pen = document.getElementById("exam-pen");
    progActivo = { a: a, ex: i, ids: qs.map(function (q) { return q.id; }) };
    _d.pAct = progActivo; guardar();
    vista = null;
    var panEst = document.getElementById("estudio-screen"); if (panEst) panEst.classList.add("hidden");
    temaBateria = ex ? null : "prog";
    // programa.barajarOpciones (09-12-2026, Santi): se barajan siempre las opciones, para que la correcta
    // no caiga casi siempre en la b (las preguntas hechas desde los apuntes la tenían ahí la mitad de las veces).
    var chkO = p.barajarOpciones && document.getElementById("chk-shuffle-opts"), antesO = chkO && chkO.checked;
    if (chkO) chkO.checked = true;
    try {
      App.beginSession(shuffle(qs), ex ? "exam" : "estudio", ex ? { exam: true, penaliza: !!(pen && pen.checked) } : undefined);
    } finally { if (chkO) chkO.checked = antesO; }
    botonTutorQuiz();
  }
  // Cada fallo (y cada «🤔 Dudo» / «🎲 Adivino») dentro del programa queda apuntado para «❌ Repasar…»
  var resp0 = App.answer;
  App.answer = function () {
    var ses = State.session, q = ses && ses.questions && ses.questions[ses.currentIdx], ya = q && ses.answers && ses.answers[q.id];
    var r = resp0.apply(this, arguments);
    try {
      var act = progActivo || _d.pAct, x = q && !ya && ses.answers[q.id];
      if (act && x && act.ids.indexOf(q.id) >= 0) {
        apuntarHecha(act.a, q.id);
        if (!x.wasCorrect) apuntarFallo(act.a, q.id);
        if (x.conf === 2 || x.conf === 3) apuntarMarca(act.a, q.id);
      }
    } catch (e) { console.warn("estudio", e); }
    return r;
  };
  // Al acabar un examen del programa se apunta la nota (si la sesión es la que se empezó aquí)
  var fin0 = App.finishQuiz;
  App.finishQuiz = function () {
    var ses = State.session, act = progActivo || _d.pAct;
    var r = fin0.apply(this, arguments);
    var vuelta = document.getElementById("est-prog-volver"), fuera = document.getElementById("est-fuera"), diario = document.getElementById("est-plan-diario");
    if (vuelta) vuelta.remove();
    if (fuera) fuera.remove();
    if (diario) diario.remove();
    try {
      // (el motor quita las repetidas al empezar, así que puede traer alguna menos)
      if (act && ses && ses.questions && ses.questions.length && ses.questions.length >= act.ids.length * 0.8 && ses.questions.every(function (q) { return act.ids.indexOf(q.id) >= 0; })) {
        if (!_d.p) _d.p = {};
        var x = _d.p[act.a] || (_d.p[act.a] = {});
        (x[act.ex] = x[act.ex] || []).push({ t: Date.now(), n: ses.questions.length, ok: ses.correct, mal: ses.wrong });
        if (x[act.ex].length > 30) x[act.ex].shift();
        progActivo = null; delete _d.pAct; guardar();
        if (temaBateria === "prog") temaBateria = null;
        try { pintarPortada(); } catch (e2) {}
        var res = document.getElementById("results-screen"), pl = planDe(act.a);
        if (res) {
          vuelta = document.createElement("button");
          vuelta.id = "est-prog-volver"; vuelta.className = "btn btn-primary";
          vuelta.textContent = pl ? "📋 Volver al plan" : "📋 Volver al programa de repaso";
          vuelta.style.margin = "12px auto"; vuelta.style.display = "block";
          vuelta.addEventListener("click", function () { vuelta.remove(); abrirPrograma(act.a); });
          res.insertBefore(vuelta, res.firstChild);
        }
        if (pl) resultadoPlan(pl, act, ses);
      }
    } catch (e) { console.warn("estudio", e); }
    return r;
  };

  // ------------------------------------------------------------------ batería por bloques y prácticas
  // estudio/<clave>/bateria.json (en Histología lo hace tools/histo21_bateria_bloques_practicas.py):
  // {titulo, intro, tam, partes: [{t, k, grupos: [{n, ids, alias?: {id: [copias]}}]}]}.
  // Santi, 07-12-2026: «prepárame una batería que incluya todas esas preguntas y déjala a mano y a la
  // vista cerca de repasos» (preguntas por bloques e imágenes por prácticas). Se recorre grupo a grupo:
  // «⏭️ Seguir» lanza las siguientes que faltan (nunca respondidas, en el orden del archivo, de tam en tam)
  // y «❌ Falladas», las que la última vez salieron mal. Una pregunta cuenta como hecha si se respondió
  // en cualquier modo, ella o una copia suya quitada por repetida (alias).
  var bp = null, bpActiva = false;
  function cargarBP() {
    if (bp) return Promise.resolve(bp);
    return pedir("bateria.json").then(function (d) { bp = d && Array.isArray(d.partes) ? d : null; return bp; }, function () { bp = null; return null; });
  }
  // true (bien), false (mal) o null (nunca), mirando la pregunta y sus copias: manda la respuesta más reciente
  function estadoBP(id, alias) {
    var mejor = null, tMejor = -1;
    [id].concat(alias || []).forEach(function (x) {
      var r = ultimaRespuesta(x);
      if (r === null) return;
      var s = State.data.qs[x], h = Array.isArray(s.h) && s.h.length ? s.h[s.h.length - 1] : null, t = h ? h[0] : 0;
      if (t >= tMejor) { tMejor = t; mejor = r; }
    });
    return mejor;
  }
  function cuentaBP(g) {
    var c = { n: g.ids.length, bien: 0, mal: 0, falt: [], fall: [] }, al = g.alias || {};
    g.ids.forEach(function (id) {
      var r = estadoBP(id, al[id]);
      if (r === null) c.falt.push(id); else if (r) c.bien++; else { c.mal++; c.fall.push(id); }
    });
    return c;
  }
  function cuentaParteBP(pt) {
    var c = { n: 0, bien: 0, mal: 0, falt: 0, sig: -1, fall: [] };
    pt.grupos.forEach(function (g, j) {
      var x = cuentaBP(g);
      c.n += x.n; c.bien += x.bien; c.mal += x.mal; c.falt += x.falt.length; c.fall = c.fall.concat(x.fall);
      if (c.sig < 0 && x.falt.length) c.sig = j;
    });
    return c;
  }
  function cuentaTotalBP() {
    var t = { n: 0, falt: 0, mal: 0 };
    (bp ? bp.partes : []).forEach(function (pt) { var c = cuentaParteBP(pt); t.n += c.n; t.falt += c.falt; t.mal += c.mal; });
    return t;
  }
  function abrirBP() {
    cargarBP().then(function (d) {
      if (!d) return alert("Esta asignatura aún no tiene batería por bloques y prácticas.");
      vista = { bp: true };
      mostrar(true);
      pintar();
    });
  }
  function barraBP(c) {
    return '<span class="est-mini" style="display:block;margin-top:6px" title="' + c.bien + " bien · " + c.mal + " falladas · " + (c.n - c.bien - c.mal) + ' sin hacer"><span style="width:' + Math.round((c.bien + c.mal) * 100 / (c.n || 1)) + '%"></span></span>';
  }
  function pintarBP() {
    var tam = bp.tam || 40, tot = cuentaTotalBP();
    var h = '<div class="est-top"><button class="est-salir" data-acc="salir">← Salir</button><div class="est-tit">🧩 ' + esc(bp.titulo) + "</div></div>";
    h += '<div class="est-pag"><h2>🧩 ' + esc(bp.titulo) + "</h2>";
    h += '<div class="est-meta">' + tot.n + " preguntas sin repetidas · faltan " + tot.falt + " · falladas " + tot.mal + "</div>";
    if (bp.intro) h += '<div class="est-txt">' + md(bp.intro) + "</div>";
    bp.partes.forEach(function (pt, i) {
      var c = cuentaParteBP(pt);
      h += '<h3 style="margin-top:22px">' + esc(pt.t) + ' <span class="sub">· ' + c.n + " preguntas · faltan " + c.falt + " · falladas " + c.mal + "</span></h3>";
      h += '<div class="est-botones">' + (c.sig >= 0 ? '<button data-acc="bp" data-p="' + i + '" data-g="' + c.sig + '" data-v="sig">⏭️ Seguir donde lo dejé · ' + esc(pt.grupos[c.sig].n) + "</button>" : "") +
        (c.fall.length ? '<button data-acc="bp" data-p="' + i + '" data-v="fallp">❌ Todas las falladas de ' + esc(pt.t.replace(/^\S+\s/, "").toLowerCase()) + " (" + c.fall.length + ")</button>" : "") + "</div>";
      h += '<div class="est-pex-lista">';
      pt.grupos.forEach(function (g, j) {
        var x = cuentaBP(g), hechas = x.bien + x.mal, pc = hechas ? Math.round(x.bien * 100 / hechas) : 0;
        h += '<div class="est-pex' + (!x.falt.length ? (pc >= 80 ? " bien" : pc >= 50 ? " medio" : " flojo") : "") + (j === c.sig ? " sig" : "") + '"><div class="est-pex-t"><b>' + esc(g.n) + "</b> · " + x.n + " preguntas" +
          '<span class="meta">' + (hechas ? hechas + " hechas · " + pc + "% bien · " : "") + "faltan " + x.falt.length + " · falladas " + x.mal + "</span>" + barraBP(x) + "</div>" +
          '<div class="est-botones" style="margin:0">' +
          (x.falt.length ? '<button data-acc="bp" data-p="' + i + '" data-g="' + j + '" data-v="sig">⏭️ ' + (x.falt.length < x.n ? "Seguir" : "Empezar") + " (" + Math.min(tam, x.falt.length) + ")</button>" : "") +
          (x.mal ? '<button data-acc="bp" data-p="' + i + '" data-g="' + j + '" data-v="fall">❌ Falladas (' + x.mal + ")</button>" : "") +
          (!x.falt.length ? '<button data-acc="bp" data-p="' + i + '" data-g="' + j + '" data-v="azar">🎲 ' + Math.min(tam, x.n) + " al azar</button>" : "") +
          "</div></div>";
      });
      h += "</div>";
    });
    h += '<p class="est-ayuda">«⏭️ Seguir» da las ' + tam + " siguientes que nunca has respondido, en orden y sin repetir; con ⏸ Pausar sales y luego sigues. «❌ Falladas» son las que la última vez respondiste mal (en cualquier modo); al acertarlas salen de la lista. Lo que respondes aquí cuenta para el avance, los repasos y el plan como cualquier otra pregunta.</p>";
    h += '<div class="est-botones"><button data-acc="salir">← Salir</button></div></div>';
    pantalla().innerHTML = h;
  }
  function lanzarBP(p, g, v) {
    var pt = bp.partes[p], ids = [], tam = bp.tam || 40, gr = g != null && pt ? pt.grupos[g] : null;
    if (v === "fallp") pt.grupos.forEach(function (x) { ids = ids.concat(cuentaBP(x).fall); });
    else if (v === "sig") ids = cuentaBP(gr).falt.slice(0, tam);
    else if (v === "fall") ids = cuentaBP(gr).fall;
    else if (v === "azar") ids = shuffle(gr.ids.slice()).slice(0, tam);
    var qs = ids.map(function (id) { return BY_ID.get(id); }).filter(Boolean);
    if (!qs.length) return alert("No quedan preguntas de ese tipo en este grupo.");
    vista = null;
    var panEst = document.getElementById("estudio-screen"); if (panEst) panEst.classList.add("hidden");
    temaBateria = null; bpActiva = true;
    // «Seguir» va en orden: las preguntas de una misma foto salen juntas
    App.beginSession(v === "sig" ? qs : shuffle(qs), "estudio");
    botonTutorQuiz();
  }
  function clicBP(b) {
    var acc = b.getAttribute("data-acc");
    if (acc === "salir") return salir();
    if (acc !== "bp") return;
    var g = b.getAttribute("data-g");
    lanzarBP(+b.getAttribute("data-p"), g === null ? null : +g, b.getAttribute("data-v"));
  }
  // Al acabar una tanda, un botón para volver a la batería
  var finBP0 = App.finishQuiz;
  App.finishQuiz = function () {
    var r = finBP0.apply(this, arguments);
    try {
      var vb = document.getElementById("est-bp-volver"); if (vb) vb.remove();
      var res = document.getElementById("results-screen");
      if (bpActiva && res) {
        bpActiva = false;
        vb = document.createElement("button");
        vb.id = "est-bp-volver"; vb.className = "btn btn-primary";
        vb.textContent = "🧩 Volver a la batería por bloques y prácticas";
        vb.style.margin = "12px auto"; vb.style.display = "block";
        vb.addEventListener("click", function () { vb.remove(); abrirBP(); });
        res.insertBefore(vb, res.firstChild);
      }
    } catch (e) { console.warn("estudio", e); }
    return r;
  };
  // Botón en la sala, junto a «🔁 Hoy te conviene repasar»
  function botonSalaBP() {
    if (!bp) return "";
    var t = cuentaTotalBP(), nb = bp.partes.map(function (pt) { return pt.grupos.length + " " + pt.t.replace(/^\S+\s/, "").replace(/^(\S+).*por (\S+)$/, "$2"); }).join(" y ");
    return '<button class="est-sig est-bp" data-est="bp">🧩 Batería por bloques y prácticas · ' + t.n + ' preguntas <span class="sub">(' + esc(nb) + " · faltan " + t.falt + " · falladas " + t.mal + ")</span></button>";
  }
  // Botón en la portada, el primero del grupo «🔁 Repasar» (aspecto.js lo coloca)
  function botonPortadaBP() {
    if (!bp) return;
    var rej = document.querySelector(".mode-grid");
    if (!rej) return;
    var bt = document.getElementById("btn-bloqprac");
    if (!bt) {
      bt = document.createElement("button");
      bt.className = "mode-btn accent"; bt.id = "btn-bloqprac";
      bt.innerHTML = '<span class="icon">🧩</span><span class="title">Batería por bloques y prácticas</span><span class="desc" id="bloqprac-desc"></span><span class="desc" id="bloqprac-sub" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px"></span>';
      bt.addEventListener("click", function (ev) {
        var c = ev.target.closest("[data-bpp]");
        if (c) { ev.stopPropagation(); return lanzarBP(+c.getAttribute("data-bpp"), +c.getAttribute("data-g"), "sig"); }
        abrirBP();
      });
      var hoy = document.getElementById("btn-today");
      rej.insertBefore(bt, hoy ? hoy.nextElementSibling : null);
    }
    var t = cuentaTotalBP(), txt = t.n + " preguntas sin repetidas · faltan " + t.falt + " · falladas " + t.mal;
    var d = document.getElementById("bloqprac-desc"); if (d && d.textContent !== txt) d.textContent = txt;
    var sub = document.getElementById("bloqprac-sub"), chips = bp.partes.map(function (pt, i) {
      var c = cuentaParteBP(pt);
      return c.sig >= 0 ? '<span role="button" tabindex="0" class="discard" style="opacity:1" data-bpp="' + i + '" data-g="' + c.sig + '">⏭️ ' + esc(pt.grupos[c.sig].n.split(" · ")[0]) + "</span>" : "";
    }).join("");
    if (sub && sub.innerHTML !== chips) sub.innerHTML = chips;
  }

  // ------------------------------------------------------------------ plan por fases
  // Un programa de repaso puede llevar un plan hacia el examen (programa.plan: examen,
  // simulacro {n, min, pen, objetivo, seguidos}, intro, reglas). No va por días: tres fases
  // con su avance (cobertura · cierre · simulacros), un simulacro con la penalización real del
  // examen (pen fallos restan 1 acierto) y un aviso cuando una sesión se sale del programa.
  // Los simulacros se apuntan en _d.p[archivo].sim; el diario en _d.pn[archivo][examen]. Santi, 29-11-2026.
  var planes = [];
  function cargarPlanes() {
    return Promise.all(((indice && indice.programas) || []).filter(function (g) { return g.plan; }).map(function (g) {
      return cargarPrograma(g.archivo).then(function (p) {
        if (p.plan && !planDe(g.archivo)) planes.push({ a: g.archivo, p: p, ids: new Set(todasPrograma(p)) });
      }).catch(function (e) { console.warn("estudio", e); });
    }));
  }
  function planDe(a) { return planes.filter(function (x) { return x.a === a; })[0] || null; }
  function diasHasta(f) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(f || "")); if (!m) return null;
    var hoy = new Date(); hoy.setHours(0, 0, 0, 0);
    return Math.round((new Date(+m[1], +m[2] - 1, +m[3]) - hoy) / 864e5);
  }
  function simConf(x) { var c = x.p.plan.simulacro || {}; return { n: c.n || 40, min: c.min || 50, pen: c.pen || 3, objetivo: c.objetivo || 36, seguidos: c.seguidos || 3 }; }
  function netos(r, pen) { return Math.round((r.ok - r.mal / pen) * 100) / 100; }
  function coma(n) { return String(Math.round(n * 100) / 100).replace(".", ","); }
  function estadoPlan(x) {
    var a = x.a, p = x.p, todas = todasPrograma(p), vistas = 0, bien = 0;
    todas.forEach(function (id) { var r = ultimaRespuesta(id); if (r !== null) { vistas++; if (r) bien++; } });
    var hechos = 0, sig = -1;
    p.examenes.forEach(function (_, i) { if (intentos(a, i).length) hechos++; else if (sig < 0) sig = i; });
    var rep = repasarPrograma(a, p), pend = rep.filter(function (id) { return ultimaRespuesta(id) !== true; });
    var dif = todas.filter(function (id) { var s = State.data.qs && State.data.qs[id]; return s && s.d === 3 && rep.indexOf(id) < 0; });
    var sc = simConf(x), sims = intentos(a, "sim"), racha = 0;
    for (var i = sims.length - 1; i >= 0; i--) { if (netos(sims[i], sc.pen) >= sc.objetivo) racha++; else break; }
    var notas = 0; Object.keys((_d.pn || {})[a] || {}).forEach(function (k) { notas += (_d.pn[a][k] || []).length; });
    return { total: todas.length, vistas: vistas, bien: bien, hechos: hechos, sig: sig, nEx: p.examenes.length, rep: rep.length, pend: pend.length, dif: dif.length, sc: sc, sims: sims, racha: racha, notas: notas, dias: diasHasta(p.plan.examen) };
  }
  function barra(v, t, cls) { return '<span class="est-fase-b"><span class="' + (cls || "") + '" style="width:' + Math.max(0, Math.min(100, Math.round(v * 100 / (t || 1)))) + '%"></span></span>'; }
  function planHTML(x, enPrograma) {
    var e = estadoPlan(x), pl = x.p.plan, sc = e.sc, a = esc(x.a);
    var fase = e.hechos < e.nEx ? 1 : (e.pend + e.dif) > 0 && e.racha < sc.seguidos ? 2 : 3;
    var ult = e.sims.length ? e.sims[e.sims.length - 1] : null;
    var h = '<div class="est-plan' + (enPrograma ? " en-prog" : "") + '" data-a="' + a + '"><div class="est-plan-t"><b>🎯 ' + esc(pl.titulo || "Plan hacia el examen") + "</b>" +
      '<span class="sub">' + (e.dias === null ? "" : e.dias > 1 ? "quedan " + e.dias + " días (" + esc(pl.examen) + ")" : e.dias === 1 ? "mañana es el examen" : e.dias === 0 ? "hoy es el examen" : "examen pasado") + "</span></div>";
    if (!enPrograma && pl.intro) h += '<div class="sub est-plan-intro">' + esc(pl.intro) + "</div>";
    // Fase 1 · cobertura
    h += '<div class="est-fase' + (fase === 1 ? " act" : e.hechos >= e.nEx ? " hecha" : "") + '"><div class="est-fase-c"><b>1 · Cobertura</b> <span class="sub">' + e.hechos + "/" + e.nEx + " exámenes hechos · " + e.vistas + "/" + e.total + " preguntas respondidas · " + e.bien + " bien la última vez</span>" + barra(e.vistas, e.total, "cob") + "</div>" +
      (e.sig >= 0 ? '<button data-est="plan" data-acc="plan" data-plan="sig" data-a="' + a + '">▶️ Examen ' + (e.sig + 1) + "</button>" : '<button data-est="plan" data-acc="plan" data-plan="abrir" data-a="' + a + '">🔁 Repetir</button>') + "</div>";
    // Fase 2 · cierre
    h += '<div class="est-fase' + (fase === 2 ? " act" : fase === 3 ? " hecha" : "") + '"><div class="est-fase-c"><b>2 · Cierre</b> <span class="sub">' + e.pend + " por cerrar de " + e.rep + " falladas o marcadas" + (e.dif ? " · " + e.dif + " difíciles" : "") + (e.notas ? " · 📓 " + e.notas + " notas" : "") + "</span>" + barra(e.rep - e.pend, e.rep, "cie") + "</div>" +
      (e.rep ? '<button data-est="plan" data-acc="plan" data-plan="fall" data-a="' + a + '">❌ Cerrar (' + e.pend + ")</button>" : "") + "</div>";
    // Fase 3 · simulacros
    h += '<div class="est-fase' + (fase === 3 ? " act" : "") + (e.racha >= sc.seguidos ? " hecha" : "") + '"><div class="est-fase-c"><b>3 · Simulacros</b> <span class="sub">' + (e.sims.length ? e.sims.length + (e.sims.length === 1 ? " simulacro" : " simulacros") + " · último " + coma(netos(ult, sc.pen)) + " netos de " + ult.n + " (" + ult.ok + " bien, " + ult.mal + " mal, " + (ult.n - ult.ok - ult.mal) + " en blanco)" : "ninguno todavía") +
      " · objetivo " + sc.objetivo + "+ netos " + sc.seguidos + " veces seguidas: " + e.racha + "/" + sc.seguidos + "</span>" + barra(e.racha, sc.seguidos, "sim") + "</div>" +
      '<button data-est="plan" data-acc="plan" data-plan="sim" data-a="' + a + '">⏱️ Simulacro ' + sc.n + "</button></div>";
    if (!enPrograma) h += '<div class="est-botones"><button data-est="plan" data-acc="plan" data-plan="abrir" data-a="' + a + '">📋 Abrir el programa</button></div>';
    if (Array.isArray(pl.reglas) && pl.reglas.length) h += '<details class="est-plan-reglas"><summary>Reglas del plan</summary><ol>' + pl.reglas.map(function (r) { return "<li>" + esc(r) + "</li>"; }).join("") + "</ol></details>";
    return h + "</div>";
  }
  function accionPlan(b) {
    var a = b.getAttribute("data-a"), x = planDe(a), que = b.getAttribute("data-plan");
    if (!x) return abrirPrograma(a);
    if (que === "abrir") return abrirPrograma(a);
    if (que === "sim") return simulacroPlan(x);
    var e = estadoPlan(x), i = que === "fall" ? "fall" : e.sig >= 0 ? String(e.sig) : "azar";
    if (que === "fall" && !e.rep) return alert("No hay nada que cerrar: ni fallos ni marcadas con duda en el programa.");
    if (vista && vista.prog !== a) vista = null;
    lanzarPrograma(a, x.p, i);
  }
  // Simulacro del plan: n preguntas del programa, con la penalización real y el tiempo del examen.
  // Primero las de examen y las que caen, lo no visto y lo fallado; evita repetir el simulacro anterior.
  function simulacroPlan(x) {
    var sc = simConf(x), a = x.a, prev = ((_d.psim || {})[a]) || [];
    var pool = todasPrograma(x.p).map(function (id) { return BY_ID.get(id); }).filter(function (q) {
      return q && Number.isInteger(typeof effCorrectOrig === "function" ? effCorrectOrig(q) : q.correct) && q.options && q.options.length >= 2 && !q.dudosa;
    });
    if (!pool.length) return alert("No hay preguntas para el simulacro.");
    var l = pool.map(function (q) {
      var w = (deExamen(q) || q.cae) ? 3 : 1, r = ultimaRespuesta(q.id);
      w *= r === false ? 2.5 : r === null ? 2 : 1;
      if (prev.indexOf(q.id) >= 0 && pool.length > sc.n * 2) w *= 0.15;
      return [q, Math.pow(Math.random(), 1 / w)];
    }).sort(function (p, q) { return q[1] - p[1]; }).slice(0, sc.n).map(function (y) { return y[0]; });
    if (!_d.psim) _d.psim = {};
    _d.psim[a] = l.map(function (q) { return q.id; });
    progActivo = { a: a, ex: "sim", ids: _d.psim[a].slice() };
    _d.pAct = progActivo; guardar();
    vista = null;
    var pan = document.getElementById("estudio-screen"); if (pan) pan.classList.add("hidden");
    temaBateria = null;
    App.beginSession(shuffle(l), "exam", { exam: true, penaliza: true, endsAt: sc.min ? Date.now() + sc.min * 60000 : 0 });
  }
  // Al acabar algo del plan: la nota neta del simulacro (como corrige el examen) o el diario del examen
  function resultadoPlan(x, act, ses) {
    var caja = document.getElementById("res-exam"), res = document.getElementById("results-screen");
    if (!res) return;
    if (act.ex === "sim") {
      var sc = simConf(x), r = { n: ses.questions.length, ok: ses.correct, mal: ses.wrong }, nt = netos(r, sc.pen);
      var sobre10 = Math.max(0, Math.round(nt * 100 / r.n) / 10);
      var div = document.createElement("div");
      div.className = "est-plan-nota";
      div.innerHTML = "<b>Como corrige el parcial</b> (" + sc.pen + " fallos restan 1 acierto): " + r.ok + " − " + r.mal + "/" + sc.pen + " = <b>" + coma(nt) + " netos</b> de " + r.n + " · " + coma(sobre10) + "/10 · " + (nt >= sc.objetivo ? "✅ objetivo cumplido" : "objetivo " + sc.objetivo + " netos");
      if (caja) { caja.classList.remove("hidden"); caja.appendChild(div); } else res.insertBefore(div, res.firstChild);
      return;
    }
    if (!/^\d+$/.test(String(act.ex))) return;
    var d = document.createElement("div");
    d.className = "est-plan-diario"; d.id = "est-plan-diario";
    d.innerHTML = '<b>📓 Lo que no sabía</b> <span class="sub">(cinco líneas; es lo que repasarás en la fase 3)</span><textarea rows="4" placeholder="Qué conceptos me han pillado en este examen…"></textarea><button type="button">Guardar en el diario</button>';
    d.querySelector("button").addEventListener("click", function () {
      var txt = d.querySelector("textarea").value.trim(); if (!txt) return;
      if (!_d.pn) _d.pn = {};
      var y = _d.pn[act.a] || (_d.pn[act.a] = {});
      (y[act.ex] = y[act.ex] || []).push({ t: Date.now(), txt: txt.slice(0, 2000) });
      guardar();
      d.innerHTML = '<b>📓 Guardado en el diario del examen ' + (+act.ex + 1) + "</b>";
    });
    var v = document.getElementById("est-prog-volver");
    if (v && v.parentNode === res) res.insertBefore(d, v.nextSibling); else res.insertBefore(d, res.firstChild);
  }
  // Diario del programa (para pintarPrograma): notas por examen, de la más reciente a la más antigua
  function diarioHTML(a) {
    var y = (_d.pn || {})[a]; if (!y) return "";
    var l = [];
    Object.keys(y).forEach(function (k) { (y[k] || []).forEach(function (n) { l.push({ ex: +k, t: n.t, txt: n.txt }); }); });
    if (!l.length) return "";
    l.sort(function (p, q) { return q.t - p.t; });
    return '<details class="est-plan-reglas"><summary>📓 Diario: lo que no sabía (' + l.length + ")</summary>" + l.map(function (n) { return '<div class="est-diario-n"><span class="sub">Examen ' + (n.ex + 1) + " · " + diaMes(n.t) + "</span><div>" + esc(n.txt).replace(/\n/g, "<br>") + "</div></div>"; }).join("") + "</details>";
  }
  // Aviso cuando una sesión se sale del programa de un plan vigente (más de la mitad de las preguntas fuera)
  function avisoFuera(ses) {
    var viejo = document.getElementById("est-fuera"); if (viejo) viejo.remove();
    if (!ses || !ses.questions || ses.questions.length < 5) return;
    var x = planes.filter(function (y) { var d = diasHasta(y.p.plan.examen); return d !== null && d >= 0; })[0];
    if (!x) return;
    var fuera = ses.questions.filter(function (q) { return !x.ids.has(q.id); }).length;
    if (fuera * 2 <= ses.questions.length) return;
    var qz = document.getElementById("quiz-screen"); if (!qz) return;
    var d = document.createElement("div");
    d.id = "est-fuera"; d.className = "est-fuera";
    d.innerHTML = "⚠️ <b>Fuera del plan</b> (" + esc(x.p.plan.titulo || x.p.titulo) + "): " + fuera + " de " + ses.questions.length + " preguntas de esta sesión no entran el " + esc(x.p.plan.examen) + ". " +
      '<button type="button" data-fuera="ir">📋 Ir al plan</button><button type="button" data-fuera="x">Seguir igual</button>';
    d.addEventListener("click", function (ev) {
      var b = ev.target.closest("[data-fuera]"); if (!b) return;
      d.remove();
      if (b.getAttribute("data-fuera") === "ir") { try { App.clearSession && App.clearSession(); } catch (e) {} App.goHome(); abrirPrograma(x.a); }
    });
    qz.insertBefore(d, qz.firstChild);
  }
  var begin0 = App.beginSession;
  App.beginSession = function () {
    var r = begin0.apply(this, arguments);
    try { avisoFuera(State.session); } catch (e) { console.warn("estudio", e); }
    return r;
  };
  var home0 = App.goHome;
  App.goHome = function () { var v = document.getElementById("est-fuera"); if (v) v.remove(); return home0.apply(this, arguments); };

  // ------------------------------------------------------------------ repaso inteligente
  // Sin IA: ordena las preguntas de la batería de un tema por lo que más conviene repasar.
  function puntoRepaso(id) {
    var q = BY_ID.get(id), s = State.data.qs && State.data.qs[id];
    if (!q) return null;
    var ex = deExamen(q) || !!q.cae, v = valor(q);
    var p = 0, por = "";
    if (!s || !s.a) { p = 0.5 * v * v; por = "nueva"; }
    else {
      var h = Array.isArray(s.h) && s.h.length ? s.h[s.h.length - 1] : null, ok = h ? h[1] === 1 : s.l !== 0;
      if (!ok) { p += 5; por = "fallada"; if (h && h[3] === 1) { p += 2; por = "fallada con seguridad"; } }
      if (ok && h && (h[3] === 2 || h[3] === 3)) { p += 1.5; por = por || "acertada dudando"; }
    }
    if (s && s.a) p *= v;
    return { q: q, p: p, por: por, ex: !!ex, cae: !!q.cae };
  }
  function repasoTema(t) {
    var l = (t.bateria || []).map(puntoRepaso).filter(function (x) { return x && x.p > 0; });
    l.sort(function (a, b) { return b.p - a.p; });
    var c = { fallos: 0, fallosEx: 0, dudosas: 0, nuevas: 0 };
    l.forEach(function (x) { if (/fallada/.test(x.por) && x.ex) c.fallosEx++; if (/fallada/.test(x.por)) c.fallos++; else if (x.por === "acertada dudando") c.dudosas++; else if (x.por === "nueva") c.nuevas++; });
    return { lista: l, c: c };
  }
  function repasoInteligente(n, cuantas) {
    cargarTema(n).then(function (t) {
      var l = repasoTema(t).lista.slice(0, cuantas || 20).map(function (x) { return x.q; });
      if (!l.length) return alert("No hay nada que repasar en este tema ahora mismo.");
      vista = null;
      var p = document.getElementById("estudio-screen"); if (p) p.classList.add("hidden");
      temaBateria = n;
      App.beginSession(shuffle(l), "estudio");
      botonTutorQuiz();
    });
  }
  function textoRepaso(d) { return d <= 0 ? "hoy" : d === 1 ? "mañana" : "en " + d + " días"; }
  // Qué temas conviene repasar ya, con el motivo, de más a menos urgente
  function queRepasar(lista) {
    var r = [];
    (lista || (indice && indice.temas) || []).forEach(function (e) {
      var s = _d.t[e.tema], t = temas[e.tema];
      if (!s || !s.ini || !t) return;
      var rt = repasoTema(t), pr = proximoRepaso(e), mot = [], p = 0;
      if (s.fin && !(s.bat && s.bat.hechas)) { p += 8; mot.push("aún no has hecho la batería"); }
      if (pr !== null && pr <= 0) { p += 6 + Math.min(10, -pr); mot.push("le toca repaso espaciado (hace " + diasSinTocar(e) + " días)"); }
      if (!s.fin) { p += 3; mot.push("lo dejaste a medias"); }
      if (rt.c.fallos) { p += rt.c.fallos * 0.6 + rt.c.fallosEx * 0.6; mot.push(rt.c.fallos + " falladas" + (rt.c.fallosEx ? " (" + rt.c.fallosEx + " de las que caen)" : "")); }
      var cf = confusionesTema(e.tema).length;
      if (cf) { p += 4 * cf; mot.push(cf + (cf === 1 ? " confusión pendiente" : " confusiones pendientes")); }
      p *= 1 + (e.peso || 0) * 0.15;
      if (p > 0) r.push({ e: e, p: p, mot: mot, rt: rt, pr: pr });
    });
    r.sort(function (a, b) { return b.p - a.p; });
    return r;
  }
  function cuadroRepasos(lista) {
    var r = queRepasar(lista);
    var h = '<div class="est-hoy"><div class="est-hoy-t"><b>🔁 Hoy te conviene repasar</b><button class="est-mini-b" data-est="tutor" data-n="0">💬 Tutor</button></div>';
    if (!r.length) return h + '<div class="sub">Cuando hayas estudiado algún tema, aquí te diré cuál repasar y cuándo.</div></div>';
    r.slice(0, 3).forEach(function (x) {
      h += '<div class="est-hoy-f"><span><b>' + esc(nombre(x.e)) + "</b> · " + esc(x.e.titulo) + '<span class="sub"> — ' + esc(x.mot.join(", ")) + "</span></span>" +
        '<button class="est-mini-b" data-est="rep" data-n="' + x.e.tema + '">🎯 ' + Math.min(20, x.rt.lista.length) + "</button></div>";
    });
    var prox = (lista || []).map(function (e) { return { e: e, d: proximoRepaso(e) }; }).filter(function (x) { return x.d !== null && x.d > 0; }).sort(function (a, b) { return a.d - b.d; })[0];
    if (prox) h += '<div class="sub">📅 Siguiente repaso programado: ' + esc(corto(prox.e)) + " " + textoRepaso(prox.d) + ".</div>";
    return h + "</div>";
  }

  // ------------------------------------------------------------------ confusiones de la IA
  // Las que ha diagnosticado la IA (tras una sesión o al corregir un «explícalo») y no están resueltas,
  // con el apartado de la sala donde se explica. Viven en el plan de examen (plan_examen.js).
  function confusionesTema(n) {
    if (!(window.PlanExamen && PlanExamen.confusiones)) return [];
    try { return PlanExamen.confusiones().filter(function (c) { return c.sala && c.sala.n === n && c.e !== "resuelta"; }); } catch (e) { return []; }
  }
  function cajaConfusiones(l, conEnlace) {
    if (!l.length) return "";
    return '<div class="est-caja confus"><b>🧠 ' + (l.length === 1 ? "Una confusión tuya pendiente" : l.length + " confusiones tuyas pendientes") + (conEnlace ? " en este tema" : " en este apartado") + "</b>" +
      l.map(function (c) {
        var t = (vista && vista.t && vista.t.secciones[c.sala.i]) ? vista.t.secciones[c.sala.i].titulo : "";
        return '<div class="est-conf"><b>' + esc(c.idea) + "</b>" + (c.regla ? '<div class="regla">Regla: ' + esc(c.regla) + "</div>" : "") +
          '<div class="sub">' + (c.de === "explícalo" ? "Al corregir tu «explícalo»" : "Tras una sesión de test") + " · " + new Date(c.t).toLocaleDateString("es") + " · " + esc(c.txt) + "</div>" +
          '<div class="est-botones">' + (conEnlace && t ? '<button data-acc="conf-ir" data-i="' + c.sala.i + '">📖 ' + esc(t) + "</button>" : "") +
          '<button data-acc="conf-ok" data-t="' + c.t + '">✓ Ya lo tengo claro</button></div></div>';
      }).join("") + "</div>";
  }

  // ----- dónde se explica algo en la sala: el apartado que más palabras poco corrientes comparte con ello
  function palabrasDe(x) { return norma(x).match(/[a-z]{5,}/g) || []; }
  var _ixs = null, _ixsN = -1;
  function indiceSecciones() {
    var cargados = Object.keys(temas).length;
    if (_ixs && _ixsN === cargados) return _ixs;
    var secs = [], df = new Map();
    (indice && indice.temas || []).forEach(function (e) {
      var t = temas[e.tema];
      if (!t) return;
      var bat = new Set(t.bateria || []);
      t.secciones.forEach(function (sec, i) {
        var set = new Set(palabrasDe(sec.titulo + " " + sec.titulo + " " + textoDe(sec.bloques || [], []).join(" ")));
        set.forEach(function (w) { df.set(w, (df.get(w) || 0) + 1); });
        secs.push({ n: e.tema, i: i, tit: nombre(e) + " · " + sec.titulo, set: set, bat: bat });
      });
    });
    _ixs = { secs: secs, df: df }; _ixsN = cargados;
    return _ixs;
  }
  function mejorSeccion(texto, ids, soloTema) {
    var ix = indiceSecciones(), N = ix.secs.length || 1, q = new Set(palabrasDe(texto)), mejor = null;
    ix.secs.forEach(function (sc) {
      if (soloTema != null && sc.n !== soloTema) return;
      var p = 0, comun = 0;
      q.forEach(function (w) { if (sc.set.has(w)) { p += Math.log(1 + N / ix.df.get(w)); comun++; } });
      if (comun < 2) return;
      p = p / Math.sqrt(15 + sc.set.size);
      if ((ids || []).some(function (id) { return sc.bat.has(id); })) p *= 2.5;
      if (!mejor || p > mejor.p) mejor = { n: sc.n, i: sc.i, tit: sc.tit, p: p };
    });
    return mejor;
  }
  // Para entrenador_ia.js: el apartado de la sala de cada confusión diagnosticada (o null)
  function ubicar(items, ids) {
    var listo = indice ? Promise.resolve(indice) : cargarIndice();
    return listo.then(function () {
      return Promise.all((indice.temas || []).map(function (e) { return cargarTema(e.tema).catch(function () { return null; }); }));
    }).then(function () {
      return (items || []).map(function (x) {
        if (!x || !x.idea) return null;
        var m = mejorSeccion([x.idea, x.regla, x.apuntes, x.por_que].join(" "), x.ids || ids);
        return m ? { n: m.n, i: m.i, tit: m.tit } : null;
      });
    });
  }
  // Las preguntas de la batería que más se parecen a una idea (para seguir si la confusión se resuelve)
  function parecidas(t, texto, tope) {
    var q = new Set(palabrasDe(texto));
    return (t.bateria || []).map(function (id) {
      var x = BY_ID.get(id); if (!x) return null;
      var comun = 0; new Set(palabrasDe(x.q + " " + (x.options[x.correct] || ""))).forEach(function (w) { if (q.has(w)) comun++; });
      return comun >= 2 ? [comun, id] : null;
    }).filter(Boolean).sort(function (a, b) { return b[0] - a[0]; }).slice(0, tope).map(function (x) { return x[1]; });
  }

  // ------------------------------------------------------------------ «explícalo» corregido por la IA
  var corrigiendo = {};
  var SISTEMA_CORRIGE = [
    "Eres el profesor que corrige a Santiago, estudiante de 2.º de Medicina (Universidad de Cádiz), en su sala de estudio. Le has pedido que explique algo sin mirar, como una pregunta de desarrollo, y ahora corriges lo que ha escrito.",
    "RECIBES: la pregunta, la respuesta modelo (sacada de sus apuntes), lo que ha escrito él, los apartados más cercanos de sus APUNTES DE CLASE y lo que el profesor dijo que cae en ese tema.",
    "CÓMO CORRIGES. Compara sus ideas con las de la respuesta modelo, no sus palabras: no le quites nota por redacción, orden o sinónimos; sí por imprecisiones de concepto. Si escribe algo correcto que no está en la modelo pero sí en los apuntes, cuenta a su favor. En «falta», pon primero lo que el profesor dijo que cae o lo que se pregunta en examen, y di que es eso. En «errores», lo que afirma mal, con la corrección según los apuntes. Si un error muestra una CONFUSIÓN de concepto (no un simple olvido), descríbela en «confusion» con una regla corta para distinguirlo; si no la hay, null. Nivel: 2 si tiene las ideas clave y nada mal; 1 si le faltan ideas importantes o hay algún error menor; 0 si no contesta lo que se pide o tiene errores de concepto graves. Nota de 0 a 10 como en un examen de desarrollo.",
    "REGLAS. Solo hechos de la respuesta modelo y de los apuntes; si los apuntes y otra fuente chocan, mandan los apuntes de clase. Frases cortas y concretas, sin ánimos ni relleno. Todo en español.",
    'FORMATO: responde SOLO con JSON: {"nivel":0,"nota":0,"bien":["idea que tiene"],"falta":["idea que falta"],"errores":["lo que dice mal → lo correcto"],"confusion":{"idea":"la confusión, en una frase","regla":"cómo distinguirlo"},"consejo":"qué releer, una frase"}'
  ].join("\n\n");
  function pintarCorreccion(c) {
    var niv = ["❌ No te salía", "〰️ A medias", "✅ Lo tenías"][c.nivel] || "";
    var lista = function (tit, l, cls) { return l && l.length ? '<div class="' + cls + '"><b>' + tit + "</b><ul>" + l.map(function (x) { return "<li>" + inl(esc(x)) + "</li>"; }).join("") + "</ul></div>" : ""; };
    return '<div class="est-corr"><div class="est-corr-t">🧠 Corrección' + (typeof c.nota === "number" ? " · <b>" + c.nota + "/10</b>" : "") + " · " + niv + '<span class="sub"> · ' + new Date(c.t).toLocaleDateString("es") + "</span></div>" +
      lista("✅ Lo que tienes", c.bien, "bien") + lista("➕ Lo que te falta", c.falta, "falta") + lista("⚠️ Lo que está mal", c.errores, "mal") +
      (c.confusion && c.confusion.idea ? '<div class="conf"><b>🧩 Confusión:</b> ' + esc(c.confusion.idea) + (c.confusion.regla ? "<br>Regla: " + esc(c.confusion.regla) : "") + '<br><span class="sub">Apuntada en tus confusiones: la verás en el apartado donde se explica y en «Hoy te conviene repasar».</span></div>' : "") +
      (c.consejo ? '<div class="sub">📖 ' + esc(c.consejo) + "</div>" : "") + "</div>";
  }
  function repintar() { var y = window.scrollY; pintar(); window.scrollTo(0, y); }
  function corregirExplicalo(i) {
    if (!vista || !(window.EntrenadorIA && EntrenadorIA.conectada())) return;
    var n = vista.n, t = vista.t, x = t.explicalo[i], s = est(n), txt = String((s.explTxt || {})[i] || "").trim();
    if (!txt) return alert("Escribe primero tu explicación: la IA corrige lo que escribas.");
    if (corrigiendo[i]) return;
    corrigiendo[i] = true; repintar();
    var cae = [], vistas = {};
    examenes(t).forEach(function (id) { var q = BY_ID.get(id); if (q && q.cae && !vistas[q.cae.p]) { vistas[q.cae.p] = 1; cae.push(q.cae.p); } });
    EntrenadorIA.trozos([x.pide + " " + x.modelo, t.titulo + " " + x.pide], 8).then(function (ap) {
      var u = ["ASIGNATURA: " + document.title, "TEMA: " + nombre(t) + " · " + t.titulo,
        t.pesoPorQue ? "QUÉ CAE DE ESTE TEMA (según su sala de estudio): " + t.pesoPorQue : "",
        cae.length ? "LO QUE EL PROFESOR DIJO QUE CAE EN ESTE TEMA:\n- " + cae.slice(0, 15).join("\n- ") : "",
        "PREGUNTA: " + x.pide, "RESPUESTA MODELO:\n" + x.modelo, "LO QUE HA ESCRITO SANTIAGO:\n" + txt,
        ap && ap.length ? "APUNTES DE CLASE MÁS CERCANOS:\n\n" + ap.join("\n\n---\n\n") : ""];
      return EntrenadorIA.llamar(SISTEMA_CORRIGE, u.filter(Boolean).join("\n\n"));
    }).then(function (res) {
      var j; try { var m = String(res.txt).match(/\{[\s\S]*\}/); j = JSON.parse(m ? m[0] : res.txt); } catch (e) { throw new Error("la IA no ha devuelto una corrección legible"); }
      var arr = function (v) { return Array.isArray(v) ? v.map(String).slice(0, 8) : []; };
      var nivel = [0, 1, 2].indexOf(+j.nivel) >= 0 ? +j.nivel : 1;
      var cor = { t: Date.now(), nivel: nivel, nota: isFinite(+j.nota) ? Math.max(0, Math.min(10, Math.round(+j.nota * 10) / 10)) : null,
        bien: arr(j.bien), falta: arr(j.falta), errores: arr(j.errores), consejo: String(j.consejo || ""), txt: txt.slice(0, 3000) };
      var prev = (s.explIA || {})[i];
      if (j.confusion && j.confusion.idea && window.PlanExamen && PlanExamen.recordar) {
        cor.confusion = { idea: String(j.confusion.idea), regla: String(j.confusion.regla || "") };
        var texto = x.pide + " " + cor.confusion.idea + " " + cor.confusion.regla, sec = mejorSeccion(texto, [], n);
        PlanExamen.recordar([{ idea: cor.confusion.idea, regla: cor.confusion.regla, prioridad: nivel === 0 ? "alta" : "media", de: "explícalo",
          sala: sec ? { n: n, i: sec.i, tit: sec.tit } : null, ids: parecidas(t, texto, 6) }], []);
        var ult = PlanExamen.confusiones().slice(-1)[0]; if (ult) cor.ct = ult.t;
      }
      // Si antes le salió una confusión y ahora lo explica bien, queda resuelta
      if (nivel === 2 && prev && prev.ct && window.PlanExamen && PlanExamen.resolver) PlanExamen.resolver(prev.ct);
      (s.explIA = s.explIA || {})[i] = cor;
      s.expl[i] = nivel;
      guardar();
    }).catch(function (e) { alert("No se ha podido corregir: " + (e && e.message || e)); })
      .then(function () { corrigiendo[i] = false; if (vista && vista.n === n) repintar(); });
  }

  // ------------------------------------------------------------------ tutor con IA
  // Panel lateral para hablar con la IA sobre el tema que estás estudiando (o sobre la asignatura):
  // tablas, explicaciones, qué y cuándo repasar, y preguntas (de la batería o nuevas) para practicar.
  // Usa la clave de la IA de la plataforma (entrenador_ia.js); sin ella, funciona la parte local.
  var K_CHAT = K + "_chat";
  function leerChat() { try { return JSON.parse(localStorage.getItem(K_CHAT) || "{}") || {}; } catch (e) { return {}; } }
  function guardarChat(c) { try { localStorage.setItem(K_CHAT, JSON.stringify(c)); } catch (e) {} }
  function pintarTabla(tb) {
    if (!tb || !Array.isArray(tb.filas) || !tb.filas.length) return "";
    var cols = Array.isArray(tb.columnas) ? tb.columnas : [];
    return '<div class="est-cuadro">' + (tb.titulo ? '<div class="est-cuadro-t">' + esc(tb.titulo) + "</div>" : "") + '<div class="est-scroll"><table>' +
      (cols.length ? "<thead><tr>" + cols.map(function (c) { return "<th>" + inl(esc(c)) + "</th>"; }).join("") + "</tr></thead>" : "") + "<tbody>" +
      tb.filas.map(function (f) { return "<tr>" + (Array.isArray(f) ? f : [f]).map(function (c, i) { return (i ? "<td>" : "<th>") + inl(esc(c)) + (i ? "</td>" : "</th>"); }).join("") + "</tr>"; }).join("") + "</tbody></table></div></div>";
  }
  function pintarRespuesta(r) { return (r.md ? md(r.md) : "") + (r.tablas || []).map(pintarTabla).join(""); }

  var Tutor = (function () {
    var n = null, ocupado = false;
    function clave() { return n === null ? "general" : "t" + n; }
    function panel() {
      var p = document.getElementById("est-tutor");
      if (!p) {
        p = document.createElement("div"); p.id = "est-tutor"; p.className = "hidden";
        document.body.appendChild(p);
        p.addEventListener("click", clicTutor);
        p.addEventListener("keydown", function (ev) { if (ev.key === "Enter" && !ev.shiftKey && ev.target.id === "est-tutor-in") { ev.preventDefault(); enviar(); } });
      }
      return p;
    }
    function abrir(tema, borrador) {
      n = tema === 0 ? null : tema;
      var go = function () { pintarT(); panel().classList.remove("hidden"); var i = document.getElementById("est-tutor-in"); if (i) { if (borrador && !i.disabled && !i.value) i.value = borrador; i.focus(); } };
      if (n !== null && !temas[n]) cargarTema(n).then(go); else go();
    }
    function cerrar() { panel().classList.add("hidden"); }
    function conIA() { return window.EntrenadorIA && EntrenadorIA.conectada(); }
    function pintarT() {
      var c = leerChat()[clave()] || [], e = n !== null ? (indice.temas || []).filter(function (x) { return x.tema === n; })[0] : null;
      var h = '<div class="tu-top"><b>💬 Tutor</b> <span class="sub">' + (e ? esc(nombre(e)) + " · " + esc(e.titulo) : "toda la asignatura") + '</span><button class="tu-x" data-tu="cerrar">✕</button></div>';
      h += '<div class="tu-chips">' + [
        ["rep", "🎯 Repaso inteligente"], ["que", "🔁 ¿Qué repaso y cuándo?"],
        ["p:Hazme una tabla comparativa de ", "📊 Hazme una tabla de…"], ["p:Explícame ", "🤔 Explícame…"],
        ["p:Hazme preguntas para repasar ", "📝 Preguntas de…"], ["p:Elige las preguntas que más me convenga repasar ahora y escríbeme alguna nueva sobre lo que más fallo", "🧠 Las que más me convengan"]
      ].filter(function (x) { return n !== null || x[0] !== "rep"; }).map(function (x) { return '<button data-tu="' + esc(x[0]) + '">' + x[1] + "</button>"; }).join("") + "</div>";
      h += '<div class="tu-log">';
      if (!c.length) h += '<div class="tu-msg ia">' + (n !== null ? "Pregúntame lo que quieras de este tema: te hago una tabla, te lo explico de otra forma, te digo qué repasar o te preparo preguntas." : "Puedo decirte qué repasar y cuándo, explicarte algo de la asignatura o prepararte preguntas.") +
        (conIA() ? "" : '<br><span class="sub">Para hablar conmigo, conecta la IA en la portada (🧠 Entrenador con IA). Sin ella funcionan el repaso inteligente y «¿qué repaso?».</span>') + "</div>";
      c.forEach(function (m, i) {
        if (m.yo) { h += '<div class="tu-msg yo">' + esc(m.yo) + "</div>"; return; }
        h += '<div class="tu-msg ia">' + pintarRespuesta(m) +
          (m.ids && m.ids.length ? '<button class="tu-go" data-tu="hacer" data-i="' + i + '">▶️ Hacer estas ' + m.ids.length + " preguntas" + (m.nuevas ? " (" + m.nuevas + " nuevas)" : "") + "</button>" : "") +
          (n !== null && (m.md || (m.tablas && m.tablas.length)) ? '<button class="est-mini-b" data-tu="nota" data-i="' + i + '">📌 Guardar en el tema</button>' : "") + "</div>";
      });
      if (ocupado) h += '<div class="tu-msg ia sub">Pensando…</div>';
      h += "</div>";
      h += '<div class="tu-in"><textarea id="est-tutor-in" rows="2" placeholder="' + (conIA() ? "Escribe tu pregunta…" : "Conecta la IA para escribirme") + '"' + (conIA() ? "" : " disabled") + "></textarea><button data-tu=\"enviar\"" + (conIA() && !ocupado ? "" : " disabled") + ">Enviar</button></div>" +
        (c.length ? '<button class="tu-borra" data-tu="borrar">Borrar la conversación</button>' : "");
      var p = panel(); p.innerHTML = h;
      var log = p.querySelector(".tu-log"); if (log) log.scrollTop = log.scrollHeight;
    }
    function añadir(m) { var c = leerChat(), k = clave(); (c[k] = c[k] || []).push(m); if (c[k].length > 30) c[k] = c[k].slice(-30); guardarChat(c); }
    function clicTutor(ev) {
      var b = ev.target.closest("[data-tu]"); if (!b) return;
      var a = b.getAttribute("data-tu");
      if (a === "cerrar") return cerrar();
      if (a === "enviar") return enviar();
      if (a === "borrar") { var c = leerChat(); delete c[clave()]; guardarChat(c); return pintarT(); }
      if (a === "rep") { cerrar(); return repasoInteligente(n); }
      if (a === "que") { añadir({ yo: "¿Qué repaso y cuándo?" }); añadir(respuestaLocalRepaso()); return pintarT(); }
      if (a.indexOf("p:") === 0) { var i = document.getElementById("est-tutor-in"); if (i && !i.disabled) { i.value = a.slice(2); i.focus(); } else alert("Conecta la IA en la portada para pedir esto."); return; }
      var m = (leerChat()[clave()] || [])[+b.getAttribute("data-i")];
      if (a === "hacer" && m) { var qs = m.ids.map(function (id) { return BY_ID.get(id); }).filter(Boolean); if (!qs.length) return; cerrar(); vista = null; var sc = document.getElementById("estudio-screen"); if (sc) sc.classList.add("hidden"); temaBateria = n === null ? 0 : n; App.beginSession(qs, "estudio"); return botonTutorQuiz(); }
      if (a === "nota" && m && n !== null) { var s = est(n); (s.notas = s.notas || []).push({ t: Date.now(), md: m.md || "", tablas: m.tablas || [] }); guardar(); b.textContent = "✓ Guardado"; b.disabled = true; if (vista && vista.n === n) { var y = window.scrollY; pintar(); window.scrollTo(0, y); } }
    }
    function respuestaLocalRepaso() {
      var lista = indice.temas || [], r = queRepasar(lista), out = [];
      if (n !== null) {
        var e = lista.filter(function (x) { return x.tema === n; })[0], rt = temas[n] ? repasoTema(temas[n]) : null, pr = proximoRepaso(e);
        out.push("**" + nombre(e) + "**: " + (pr === null ? "aún no lo has terminado de leer; acaba la lectura y haz la batería." : "próximo repaso " + textoRepaso(pr) + " (intervalo de " + intervaloTema(e) + " días según cómo va tu batería)."));
        if (rt) out.push("En su batería: " + rt.c.fallos + " falladas, " + rt.c.dudosas + " acertadas dudando y " + rt.c.nuevas + " sin ver. El «🎯 Repaso inteligente» te pone primero las falladas.");
      }
      if (r.length) { out.push("**Lo más urgente de la asignatura:**"); r.slice(0, 5).forEach(function (x) { out.push("- " + nombre(x.e) + " · " + x.e.titulo + ": " + x.mot.join(", ")); }); }
      else out.push("Aún no hay temas estudiados que repasar.");
      var prox = lista.map(function (e) { return { e: e, d: proximoRepaso(e) }; }).filter(function (x) { return x.d !== null && x.d > 0; }).sort(function (a, b) { return a.d - b.d; }).slice(0, 4);
      if (prox.length) { out.push("**Próximos repasos programados:**"); prox.forEach(function (x) { out.push("- " + nombre(x.e) + ": " + textoRepaso(x.d)); }); }
      return { md: out.join("\n") };
    }
    var SISTEMA_TUTOR = [
      "Eres el tutor personal de Santiago, estudiante de 2.º de Medicina (Universidad de Cádiz), dentro de su «sala de estudio». Está estudiando un tema (o la asignatura entera) y te pide ayuda: tablas, explicaciones, qué y cuándo repasar, o preguntas para practicar. Su objetivo es sacar la mejor nota en exámenes tipo test.",
      "RECIBES: el tema que está estudiando tal como está escrito en su sala (apartados, ideas clave, trampas, «así lo preguntan»), los apartados más cercanos de sus APUNTES DE CLASE (lo que manda), su estado (preguntas falladas, pendientes de repaso, acertadas dudando, con su texto), lo que le toca repasar en la asignatura, su plan de examen y la conversación hasta ahora.",
      "CÓMO RESPONDER. Concreto y útil para el examen; sin ánimos ni relleno. Si pide una TABLA, haz una tabla comparativa corta (como mucho 7 filas y 5 columnas, celdas de pocas palabras). Si pide que le EXPLIQUES algo, explícalo de otra forma que la de los apuntes (causa → efecto, un ejemplo, una regla para no confundirse), en pocas frases, y di qué suelen preguntar de ello. Si pregunta QUÉ o CUÁNDO repasar, usa su estado y el repaso programado que recibes. Si pide PREGUNTAS, elige ids de las listas que recibes (las que más le convengan: falladas, pendientes y de examen primero) y, si te lo pide o hace falta para atacar una confusión, escribe preguntas nuevas.",
      "REGLAS. Usa solo hechos de sus apuntes y del material que recibes; si no basta, dilo. Si los apuntes y otra fuente chocan, mandan los apuntes de clase (y si es una asignatura donde manda la clave del test, dilo así). Las preguntas nuevas: cuatro opciones, una correcta, sin imágenes, distractores verosímiles, explicación que diga por qué. Todo en español.",
      'FORMATO: responde SOLO con JSON: {"md":"tu respuesta en markdown sencillo (**negrita**, listas con - )","tablas":[{"titulo":"","columnas":["",""],"filas":[["",""]]}],"ids":[ids de preguntas de la plataforma para practicar, solo de las listas recibidas],"nuevas":[{"q":"","opciones":["","","",""],"correcta":0,"explicacion":""}]}. Deja vacío lo que no uses. Como mucho 25 ids y 8 nuevas.'
    ].join("\n\n");
    function resumenTema(t) {
      var out = ["TEMA EN LA SALA: " + nombre(t) + " · " + t.titulo + " (peso " + (t.peso || 0) + "/3). " + (t.pesoPorQue || "")];
      t.secciones.forEach(function (sec, i) {
        var txt = (sec.bloques || []).map(function (b) {
          if (b.md) return b.md; if (b.tipo === "cuadro") return (b.titulo || "") + ": " + b.filas.map(function (f) { return f.join(" | "); }).join(" ; ");
          if (b.tipo === "flujo") return (b.titulo || "") + ": " + (b.pasos || []).join(" → ");
          if (b.tipo === "parejas") return (b.titulo || "") + ": " + b.pares.map(function (x) { return x[0] + " → " + x[1]; }).join(" ; ");
          if (b.tipo === "cifras") return (b.titulo || "") + ": " + b.items.map(function (x) { return x[0] + " = " + x[1]; }).join(" ; ");
          if (b.tipo === "porque") return b.pregunta + " " + b.respuesta;
          return "";
        }).join("\n");
        out.push("## " + (i + 1) + ". " + sec.titulo + " (peso " + (sec.peso || 0) + ")\n" + txt.slice(0, 2500));
      });
      return out.join("\n\n").slice(0, 16000);
    }
    function lineaQ(x) { return "#" + x.q.id + " [" + (x.por || "") + (x.ex ? ", de examen" : "") + "] " + String(x.q.q).slice(0, 180) + " → " + String(x.q.options[x.q.correct] || "").slice(0, 70); }
    function enviar() {
      var i = document.getElementById("est-tutor-in"), txt = i && i.value.trim();
      if (!txt || ocupado || !conIA()) return;
      i.value = "";
      var hist = (leerChat()[clave()] || []).slice(-8);
      añadir({ yo: txt }); ocupado = true; pintarT();
      var t = n !== null ? temas[n] : null, rt = t ? repasoTema(t) : null, r = queRepasar(indice.temas || []);
      var cand = rt ? rt.lista.slice(0, 70) : [];
      if (!t) r.slice(0, 4).forEach(function (x) { cand = cand.concat(x.rt.lista.slice(0, 15)); });
      var consultas = [txt, (t ? t.titulo + " " : "") + txt];
      (EntrenadorIA.trozos ? EntrenadorIA.trozos(consultas, 10) : Promise.resolve([])).then(function (ap) {
        var u = ["ASIGNATURA: " + document.title, "PETICIÓN: " + txt];
        if (hist.length) u.push("CONVERSACIÓN PREVIA:\n" + hist.map(function (m) { return m.yo ? "Santiago: " + m.yo : "Tutor: " + String(m.md || "").slice(0, 800); }).join("\n"));
        if (t) u.push(resumenTema(t));
        if (rt) u.push("SU ESTADO EN ESTE TEMA: " + rt.c.fallos + " falladas, " + rt.c.dudosas + " acertadas dudando, " + rt.c.nuevas + " sin ver. Próximo repaso del tema: " + (proximoRepaso({ tema: n }) === null ? "aún no lo ha terminado de leer" : textoRepaso(proximoRepaso({ tema: n }))) + ".");
        u.push("QUÉ LE TOCA REPASAR EN LA ASIGNATURA:\n" + (r.slice(0, 6).map(function (x) { return "- " + nombre(x.e) + " · " + x.e.titulo + ": " + x.mot.join(", "); }).join("\n") || "(nada todavía)"));
        if (window.PlanExamen && PlanExamen.contexto) { try { u.push(PlanExamen.contexto()); } catch (e) {} }
        u.push("PREGUNTAS DE LA PLATAFORMA QUE PUEDES PROPONER (las primeras son las que más le convienen):\n" + cand.map(lineaQ).join("\n"));
        if (ap && ap.length) u.push("APUNTES DE CLASE MÁS CERCANOS:\n\n" + ap.join("\n\n---\n\n"));
        return EntrenadorIA.llamar(SISTEMA_TUTOR, u.join("\n\n"));
      }).then(function (res) {
        var j; try { var m = String(res.txt).match(/\{[\s\S]*\}/); j = JSON.parse(m ? m[0] : res.txt); } catch (e) { j = { md: res.txt }; }
        var validos = new Set(cand.map(function (x) { return x.q.id; })), ids = (Array.isArray(j.ids) ? j.ids : []).map(Number).filter(function (id) { return validos.has(id) || BY_ID.has(id); }).slice(0, 25);
        var tema = t ? (BY_ID.get((t.bateria || [])[0]) || {}).topicBase : "";
        var nuevas = EntrenadorIA.guardarNuevas ? EntrenadorIA.guardarNuevas(Array.isArray(j.nuevas) ? j.nuevas.slice(0, 8) : [], tema) : [];
        añadir({ md: String(j.md || ""), tablas: Array.isArray(j.tablas) ? j.tablas.slice(0, 4) : [], ids: ids.concat(nuevas), nuevas: nuevas.length });
      }).catch(function (e) { añadir({ md: "⚠️ No he podido responder: " + (e && e.message || e) }); })
        .then(function () { ocupado = false; pintarT(); });
    }
    return { abrir: abrir, cerrar: cerrar };
  })();

  // ------------------------------------------------------------------ estilos
  var css = document.createElement("style");
  css.textContent = [
    "#estudio-home{background:var(--surface);border:1px solid var(--accent);border-radius:var(--radius);padding:12px 16px;margin:0 0 18px}",
    "#estudio-home summary{cursor:pointer;color:var(--text)} #estudio-home .sub,#estudio-screen .sub{color:var(--text2);font-size:.82rem;font-weight:400}",
    ".est-cuerpo{margin-top:10px} .est-ayuda{color:var(--text2);font-size:.85rem;margin:8px 0}",
    ".est-fila.prog .est-tema{border-left:3px solid var(--warning);background:linear-gradient(90deg,rgba(245,158,11,.10),var(--surface2) 60%)}",
    ".est-plan{margin:12px 0;padding:12px 14px;border:1px solid var(--accent2,var(--accent));border-radius:10px;background:var(--surface2)} .est-plan.en-prog{background:var(--surface)}",
    ".est-plan-t{display:flex;flex-wrap:wrap;justify-content:space-between;gap:6px;align-items:baseline;margin-bottom:6px} .est-plan-intro{margin:0 0 8px}",
    ".est-fase{display:flex;gap:8px;align-items:center;padding:7px 10px;margin:5px 0;border:1px solid var(--border);border-left:3px solid var(--border);border-radius:8px;background:var(--surface)} .est-plan.en-prog .est-fase{background:var(--surface2)}",
    ".est-fase.act{border-left-color:var(--accent)} .est-fase.hecha{border-left-color:var(--success)} .est-fase-c{flex:1;min-width:0} .est-fase-c .sub{display:block;margin-top:2px}",
    ".est-fase-b{display:block;height:5px;margin-top:6px;border-radius:3px;background:var(--border);overflow:hidden} .est-fase-b span{display:block;height:100%;background:var(--accent)} .est-fase-b .cie{background:var(--warning)} .est-fase-b .sim{background:var(--success)}",
    ".est-fase button,.est-plan .est-botones button{background:var(--surface2);border:1px solid var(--border);border-radius:8px;color:var(--text);padding:7px 12px;cursor:pointer;white-space:nowrap} .est-fase button:hover{border-color:var(--accent)} .est-fase.act button{background:var(--accent);color:#04120c;border-color:var(--accent);font-weight:700}",
    ".est-rap{margin:8px 0;padding:10px 12px;border:1px solid var(--border);border-radius:var(--radius);background:var(--surface)} .est-rap summary{cursor:pointer;font-weight:700} .est-rap summary .n{color:var(--accent)} .est-rap-b{margin:10px 0} .est-rap-b ol,.est-rap-b ul{margin:6px 0;padding-left:22px} .est-rap-b li{margin:4px 0} .est-rap-t{border-collapse:collapse;width:100%;font-size:.88rem} .est-rap-t td,.est-rap-t th{border:1px solid var(--border);padding:4px 6px;text-align:left;vertical-align:top} .est-sig.est-rap{background:linear-gradient(90deg,#f59e0b,#ea580c);color:#111}",
    ".est-plan-reglas{margin-top:8px;font-size:.86rem;color:var(--text2)} .est-plan-reglas summary{cursor:pointer} .est-plan-reglas ol{margin:6px 0 0;padding-left:20px} .est-diario-n{margin:6px 0;padding:6px 8px;border-left:2px solid var(--border)}",
    ".est-plan-nota{margin-top:10px;font-size:.9rem;color:var(--text)} .est-plan-diario{margin:10px auto;max-width:640px;text-align:left;font-size:.9rem} .est-plan-diario textarea{display:block;width:100%;margin:6px 0;background:var(--surface2);color:var(--text);border:1px solid var(--border);border-radius:8px;padding:8px;font:inherit}",
    ".est-plan-diario button{background:var(--surface2);border:1px solid var(--border);border-radius:8px;color:var(--text);padding:6px 12px;cursor:pointer}",
    ".est-fuera{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:0 0 10px;padding:9px 12px;border:1px solid var(--warning);border-radius:10px;background:var(--surface2);font-size:.9rem} .est-fuera button{background:var(--surface);border:1px solid var(--border);border-radius:8px;color:var(--text);padding:5px 10px;cursor:pointer}",
    ".est-prog-temas{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0} .est-prog-temas span{background:var(--surface2);border:1px solid var(--border);border-radius:999px;padding:2px 9px;font-size:.78rem;color:var(--text2)}",
    ".est-prog-modo{display:flex;flex-wrap:wrap;gap:6px;margin:12px 0} .est-prog-modo button{flex:1;min-width:200px;background:var(--surface2);border:1px solid var(--border);border-radius:8px;color:var(--text);padding:8px 10px;cursor:pointer}",
    ".est-filtro{background:var(--surface);border:1px solid var(--border);border-radius:var(--radius);padding:10px 14px;margin:14px 0} .est-filtro .est-prog-modo{margin:8px 0}",
    ".est-prog-modo button.act{border-color:var(--accent);box-shadow:inset 0 0 0 1px var(--accent);font-weight:600}",
    ".est-pex{display:flex;gap:8px;align-items:center;background:var(--surface2);border:1px solid var(--border);border-left:3px solid var(--border);border-radius:8px;padding:9px 12px;margin-bottom:6px}",
    ".est-pex-t{flex:1;min-width:0} .est-pex-t .meta{display:block;font-size:.78rem;color:var(--text2);margin-top:2px}",
    ".est-avisos{margin:14px 0 6px;padding:12px 14px;border:1px solid var(--danger);border-radius:10px;background:var(--surface2)} .est-avisos h3{margin:0 0 6px;font-size:1.02rem}",
    ".est-av{display:flex;gap:8px;align-items:flex-start;background:var(--surface);border:1px solid var(--border);border-left:3px solid var(--danger);border-radius:8px;padding:9px 12px;margin-bottom:8px} .est-av button{background:var(--surface2);border:1px solid var(--border);border-radius:8px;color:var(--text);padding:7px 12px;cursor:pointer;white-space:nowrap} .est-av.bien{border-left-color:var(--success)} .est-av.medio{border-left-color:var(--warning)} .est-av.flojo{border-left-color:var(--danger)} .est-cita{font-size:.84rem;color:var(--text2);font-style:italic;margin:3px 0 4px} .est-av-txt{font-size:.86rem;line-height:1.45} .est-av-txt p{margin:4px 0} .est-av-txt ul{margin:4px 0 4px 18px;padding:0}",
    ".est-pex button{background:var(--surface);border:1px solid var(--border);border-radius:8px;color:var(--text);padding:7px 12px;cursor:pointer;white-space:nowrap} .est-pex button:hover{border-color:var(--accent)}",
    ".est-pex.sig{border-left-color:var(--accent)} .est-pex.bien{border-left-color:var(--success)} .est-pex.medio{border-left-color:var(--warning)} .est-pex.flojo{border-left-color:var(--danger)}",
    ".est-sig{width:100%;text-align:left;background:var(--accent);color:#04120c;border:0;border-radius:8px;padding:12px 14px;font-weight:700;cursor:pointer;font-size:.95rem}",
    ".est-bloque{margin-top:12px} .est-bloque-t{font-size:.75rem;text-transform:uppercase;letter-spacing:.06em;color:var(--text2);margin-bottom:6px}",
    ".est-sel-l{display:flex;align-items:center;padding:0 2px;cursor:pointer} .est-sel{width:18px;height:18px;accent-color:var(--accent);cursor:pointer;margin:0} .est-bloque-t{display:flex;align-items:center;gap:8px}",
    ".est-selbar{position:sticky;bottom:8px;z-index:5;display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:12px;padding:10px 12px;background:var(--surface);border:1px solid var(--accent);border-radius:10px;box-shadow:0 4px 18px rgba(0,0,0,.35)} .est-selbar .est-bat{min-width:0;padding:8px 12px}",
    ".est-fila{display:flex;gap:6px;margin-bottom:6px} .est-tema{flex:1;text-align:left;background:var(--surface2);border:1px solid var(--border);border-radius:8px;padding:9px 12px;color:var(--text);cursor:pointer}",
    ".est-tema:hover,.est-bat:hover{border-color:var(--accent)} .est-tema .n{color:var(--accent2);font-weight:700} .est-tema .meta{display:block;font-size:.75rem;color:var(--text2);margin-top:2px}",
    ".est-bat{background:var(--surface2);border:1px solid var(--border);border-radius:8px;color:var(--text);padding:0 10px;cursor:pointer;white-space:nowrap}",
    ".est-bat{min-width:66px} .est-bat.ex{color:var(--warning)} @media (max-width:600px){.est-bat{padding:0 7px;font-size:.85rem}}",
    ".est-fila.hecho .est-tema{border-left:3px solid var(--warning)} .est-fila.dominado .est-tema{border-left:3px solid var(--success)} .est-fila.curso .est-tema{border-left:3px solid var(--accent)}",
    "#estudio-screen{max-width:820px;margin:0 auto;padding:0 16px 60px;line-height:1.6}",
    // Pantalla ancha: el texto a la izquierda y el lado derecho para la ventana de siglas y el tutor (que ya no tapa lo que se lee).
    "@media (min-width:1100px){#estudio-screen{max-width:min(780px,calc(100vw - 500px));margin:0 0 0 max(32px,calc((100vw - 780px - 500px)/2))} #est-siglas:not(.vacia){display:flex} .est-flota.siglas-b{display:none}}",
    "#est-siglas{display:none;position:fixed;top:60px;right:24px;bottom:72px;width:380px;z-index:15;flex-direction:column;background:var(--surface);border:1px solid var(--border);border-radius:var(--radius);box-shadow:0 4px 18px rgba(0,0,0,.18);font-size:.88rem;line-height:1.4}",
    "#est-siglas .sg-top{display:flex;align-items:center;justify-content:space-between;padding:10px 14px;border-bottom:1px solid var(--border)} #est-siglas .sg-x{display:none;background:none;border:0;color:var(--text2);font-size:1rem;cursor:pointer}",
    "#est-siglas .sg-cuerpo{overflow-y:auto;padding:6px 14px 12px} #est-siglas .sg-t{font-size:.72rem;text-transform:uppercase;letter-spacing:.06em;color:var(--text2);margin:10px 0 4px;cursor:default} #est-siglas summary.sg-t{cursor:pointer}",
    "#est-siglas .sg{display:grid;grid-template-columns:minmax(52px,auto) 1fr;gap:10px;padding:5px 0;border-bottom:1px dashed var(--border)} #est-siglas .sg:last-child{border-bottom:0} #est-siglas .sg b{color:var(--accent2);font-weight:700;white-space:nowrap} #est-siglas .sg span{color:var(--text)}",
    ".est-flota.siglas-b{right:128px;background:var(--surface2);color:var(--text);border:1px solid var(--border)}",
    "@media (max-width:1099px){#est-siglas.abierta:not(.vacia){display:flex;left:12px;right:12px;width:auto;top:auto;bottom:70px;max-height:60vh;z-index:25} #est-siglas .sg-x{display:block}}",
    ".est-top{position:sticky;top:0;background:var(--bg);padding:10px 0 8px;z-index:5;border-bottom:1px solid var(--border)}",
    ".est-salir{background:none;border:1px solid var(--border);color:var(--text2);border-radius:6px;padding:4px 10px;cursor:pointer;float:right}",
    ".est-tit{font-weight:700;color:var(--accent2);font-size:.95rem;padding-right:90px} .est-barra{height:4px;background:var(--border);border-radius:2px;margin:8px 0 6px;overflow:hidden} .est-barra div{height:100%;background:var(--accent)}",
    ".est-migas{display:flex;gap:4px;flex-wrap:wrap} .miga{min-width:28px;height:24px;border-radius:12px;border:1px solid var(--border);background:var(--surface);color:var(--text2);font-size:.75rem;cursor:pointer;padding:0 6px}",
    ".miga.vista{border-color:var(--accent);color:var(--text)} .miga.act{background:var(--accent);color:#04120c;border-color:var(--accent);font-weight:700}",
    ".est-pag h2{color:var(--text);font-size:1.35rem;margin:18px 0 6px;line-height:1.3} .est-pag p{margin:8px 0} .est-pag ul,.est-pag ol{margin:6px 0 6px 22px}",
    ".est-meta{color:var(--text2);font-size:.82rem;margin-top:14px} .est-peso{background:rgba(245,158,11,.1);border:1px solid rgba(245,158,11,.35);border-radius:8px;padding:6px 10px;font-size:.82rem;color:var(--text);margin:8px 0}",
    ".est-indice button{background:none;border:0;color:var(--accent2);cursor:pointer;font-size:.95rem;text-align:left;padding:2px 0}",
    ".est-sec-t{font-weight:700;margin:14px 0 6px}",
    ".est-previa,.est-comprueba{background:var(--surface);border:1px solid var(--border);border-radius:var(--radius);padding:10px 14px;margin:14px 0}",
    ".est-velo{border:1px dashed var(--border);border-radius:8px;padding:14px;color:var(--text2);text-align:center;margin:14px 0} .est-velo button{margin-left:8px;background:none;border:1px solid var(--border);color:var(--text2);border-radius:6px;padding:3px 8px;cursor:pointer}",
    ".est-q{margin:10px 0 14px} .est-q-et{font-size:.72rem;color:var(--text2);text-transform:uppercase;letter-spacing:.05em} .est-q-txt{font-weight:600;margin:4px 0 8px}",
    ".est-op{display:block;width:100%;text-align:left;background:var(--surface2);border:1px solid var(--border);border-radius:8px;padding:8px 12px;margin:5px 0;color:var(--text);cursor:pointer;font-size:.92rem;line-height:1.4}",
    ".est-op:hover:not([disabled]){border-color:var(--accent)} .est-op.ok{border-color:var(--success);background:rgba(34,197,94,.15)} .est-op.mal{border-color:var(--danger);background:rgba(239,68,68,.15)} .est-op.apag{opacity:.55}",
    ".est-exp{font-size:.88rem;background:var(--surface2);border-radius:8px;padding:8px 12px;margin-top:6px;color:var(--text)}",
    ".est-lectura{margin-top:10px} .est-txt{margin:10px 0}",
    ".est-caja{border-radius:var(--radius);padding:10px 14px;margin:12px 0;border:1px solid var(--border);background:var(--surface)} .est-caja>b:first-child{display:block;margin-bottom:2px}",
    ".est-caja.clave{border-left:4px solid var(--accent)} .est-caja.asi{border-left:4px solid #60a5fa;background:rgba(96,165,250,.08)} .est-caja.trampa{border-left:4px solid var(--danger);background:rgba(239,68,68,.07)}",
    ".est-caja.libro{border-left:4px solid #34d399;background:rgba(52,211,153,.07)}",
    ".est-caja.porque{border-left:4px solid #a78bfa} .est-caja.porque summary{cursor:pointer}",
    ".est-formula{text-align:center;margin:14px 0;background:var(--surface);border:1px solid var(--border);border-radius:var(--radius);padding:10px 14px} .est-formula .expr{font-family:ui-monospace,Menlo,monospace;font-size:1.15rem;color:var(--accent2);font-weight:700}",
    ".est-formula p{color:var(--text2);font-size:.88rem}",
    ".est-cuadro{margin:14px 0} .est-cuadro-t{font-weight:700;font-size:.9rem;margin-bottom:6px;color:var(--text)} .est-scroll{overflow-x:auto;-webkit-overflow-scrolling:touch}",
    ".est-cuadro table{border-collapse:collapse;width:100%;font-size:.86rem;min-width:420px} .est-cuadro th,.est-cuadro td{border:1px solid var(--border);padding:6px 8px;vertical-align:top;text-align:left}",
    ".est-cuadro thead th{background:var(--surface2);color:var(--accent2)} .est-cuadro tbody th{background:var(--surface);font-weight:600}",
    ".est-flujo{margin:14px 0;background:var(--surface);border:1px solid var(--border);border-radius:var(--radius);padding:10px 14px} .est-flujo .pasos{display:flex;flex-direction:column;align-items:center}",
    ".est-flujo .paso{background:var(--surface2);border:1px solid var(--border);border-radius:8px;padding:6px 12px;text-align:center;max-width:520px;width:100%;font-size:.9rem} .est-flujo .flecha{color:var(--accent);font-weight:700;line-height:1.2}",
    ".est-flujo .rol{display:block;font-size:.68rem;text-transform:uppercase;letter-spacing:.06em;color:var(--text2)} .est-flujo .vuelta{text-align:center;color:#a78bfa;font-size:.82rem;margin-top:6px}",
    ".est-fig{margin:12px 0;text-align:center} .est-img{max-width:100%;border-radius:8px;margin:6px 0} .est-fig figcaption{color:var(--text2);font-size:.8rem}",
    ".est-hueco{width:100%;min-width:90px;background:var(--bg);border:1px solid var(--border);border-radius:6px;color:var(--text);padding:5px 7px;font-size:.86rem}",
    ".est-hueco.ok{border-color:var(--success);background:rgba(34,197,94,.12)} .est-hueco.mal{border-color:var(--danger);background:rgba(239,68,68,.1)} .est-cuadro .sol{display:block;color:var(--success);font-size:.78rem;margin-top:2px}",
    ".est-expl{background:var(--surface);border:1px solid var(--border);border-radius:var(--radius);padding:10px 14px;margin:12px 0} .est-expl textarea{width:100%;background:var(--bg);color:var(--text);border:1px solid var(--border);border-radius:6px;padding:6px 8px;font:inherit;font-size:.88rem}",
    ".est-expl summary{cursor:pointer;color:var(--accent2);margin-top:6px}",
    ".est-botones{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0} .est-botones button{background:var(--surface2);border:1px solid var(--border);color:var(--text);border-radius:8px;padding:8px 12px;cursor:pointer}",
    ".est-botones button.act{border-color:var(--accent);background:rgba(16,185,129,.15)} .est-botones.grande button{font-size:1rem;padding:12px 16px}",
    ".est-sigue{display:block;margin:22px 0 0 auto;background:var(--accent);color:#04120c;border:0;border-radius:8px;padding:11px 18px;font-weight:700;cursor:pointer;font-size:.95rem}",
    ".est-botones .est-sigue{margin:0}",
    ".est-res{display:flex;gap:10px;margin:14px 0} .est-res div{flex:1;background:var(--surface);border:1px solid var(--border);border-radius:var(--radius);padding:12px;text-align:center}",
    ".est-res b{display:block;font-size:1.5rem;color:var(--accent2)} .est-res span{font-size:.75rem;color:var(--text2)}",
    ".est-parejas,.est-cifras{margin:14px 0;background:var(--surface);border:1px solid var(--border);border-radius:var(--radius);padding:10px 14px}",
    ".est-parejas .par{display:flex;gap:8px;align-items:stretch;margin:6px 0} .est-parejas .izq{flex:1;padding:6px 8px;background:var(--surface2);border-radius:6px;font-size:.9rem}",
    ".est-parejas .der{flex:1;text-align:left;border:1px dashed var(--border);border-radius:6px;background:var(--bg);color:transparent;text-shadow:0 0 8px var(--text2);cursor:pointer;font-size:.9rem;padding:6px 8px}",
    ".est-parejas .der.vista{color:var(--text);text-shadow:none;border-style:solid;border-color:var(--accent)}",
    ".est-cifras .rej{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px} .est-cifras .cifra{background:var(--surface2);border-radius:8px;padding:8px 10px}",
    ".est-cifras .cifra b{display:block;color:var(--accent2);font-size:1.05rem} .est-cifras .cifra span{font-size:.8rem;color:var(--text2)}",
    ".est-flujo .ramas{display:flex;gap:10px;flex-wrap:wrap} .est-flujo .ramas>.pasos{flex:1;min-width:200px} .est-flujo .rama-t{font-weight:700;font-size:.82rem;color:var(--accent2);margin-bottom:4px}",
    ".est-prog{background:var(--surface2);border-radius:8px;padding:10px 12px;margin:0 0 10px} .est-prog-barra{display:flex;height:10px;border-radius:5px;background:var(--border);overflow:hidden}",
    ".est-prog-barra .dominado,.est-prog-ley i.dominado{background:var(--success)} .est-prog-barra .hecho,.est-prog-ley i.hecho{background:var(--warning)} .est-prog-barra .curso,.est-prog-ley i.curso{background:var(--accent)}",
    ".est-prog-ley{display:flex;flex-wrap:wrap;gap:4px 12px;font-size:.75rem;color:var(--text2);margin-top:6px} .est-prog-ley i{display:inline-block;width:9px;height:9px;border-radius:2px;background:var(--border);margin-right:4px;vertical-align:-1px}",
    ".est-prog-num{display:flex;gap:8px;margin-top:8px} .est-prog-num div{flex:1;text-align:center} .est-prog-num b{display:block;color:var(--accent2);font-size:1.1rem} .est-prog-num span{font-size:.72rem;color:var(--text2)}",
    ".est-mini{display:block;height:4px;background:var(--border);border-radius:2px;margin-top:6px;overflow:hidden} .est-mini span{display:block;height:100%;background:var(--accent)}",
    ".est-fila.dominado .est-mini span{background:var(--success)} .est-fila.repasar .est-tema{border-left-color:#60a5fa}",
    ".est-donde{font-size:.75rem;color:var(--text2);margin-bottom:6px} .miga.bien{border-color:var(--success);color:var(--success)} .miga.floja{border-color:var(--warning);color:var(--warning)}",
    ".est-ok{color:var(--success);font-size:.78rem} .est-flojo{color:var(--warning);font-size:.78rem}",
    ".est-hoy{background:var(--surface2);border:1px solid #a78bfa55;border-radius:8px;padding:10px 12px;margin:0 0 10px}",
    ".est-hoy-t{display:flex;justify-content:space-between;align-items:center;margin-bottom:6px} .est-hoy-f{display:flex;justify-content:space-between;gap:8px;align-items:center;padding:4px 0;border-top:1px solid var(--border);font-size:.86rem}",
    ".est-mini-b{background:var(--surface);border:1px solid var(--border);color:var(--text);border-radius:6px;padding:3px 9px;cursor:pointer;font-size:.8rem;white-space:nowrap}",
    ".est-flota{position:fixed;right:16px;bottom:16px;z-index:20;background:#7c3aed;color:#fff;border:0;border-radius:22px;padding:10px 16px;font-weight:700;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.35)}",
    ".est-caja.notas{border-left:4px solid #a78bfa} .est-nota{border-top:1px solid var(--border);padding-top:6px;margin-top:6px}",
    "#est-tutor{position:fixed;top:0;right:0;bottom:0;width:min(440px,100vw);z-index:30;background:var(--bg);border-left:1px solid #a78bfa;display:flex;flex-direction:column;box-shadow:-6px 0 20px rgba(0,0,0,.35)}",
    "#est-tutor-quiz.hidden{display:none} #est-tutor.hidden{display:none} .tu-top{padding:12px 14px;border-bottom:1px solid var(--border);display:flex;gap:8px;align-items:center} .tu-top .sub{flex:1;font-size:.8rem;color:var(--text2)}",
    ".tu-x{background:none;border:0;color:var(--text2);font-size:1.1rem;cursor:pointer} .tu-chips{display:flex;flex-wrap:wrap;gap:6px;padding:8px 14px;border-bottom:1px solid var(--border)}",
    ".tu-chips button{background:var(--surface2);border:1px solid var(--border);color:var(--text);border-radius:14px;padding:4px 10px;font-size:.78rem;cursor:pointer} .tu-chips button:hover{border-color:#a78bfa}",
    ".tu-log{flex:1;overflow-y:auto;padding:10px 14px;font-size:.88rem;line-height:1.5} .tu-msg{margin:8px 0;padding:8px 10px;border-radius:10px} .tu-msg.yo{background:#7c3aed22;margin-left:30px}",
    ".tu-msg.ia{background:var(--surface);border:1px solid var(--border)} .tu-msg .est-cuadro table{min-width:0} .tu-msg p{margin:4px 0} .tu-msg ul{margin:4px 0 4px 18px}",
    ".tu-go{display:block;margin:8px 0 4px;background:#7c3aed;color:#fff;border:0;border-radius:8px;padding:7px 12px;cursor:pointer;font-weight:600}",
    ".tu-in{display:flex;gap:8px;padding:10px 14px;border-top:1px solid var(--border)} .tu-in textarea{flex:1;background:var(--surface2);color:var(--text);border:1px solid var(--border);border-radius:8px;padding:6px 8px;font:inherit;font-size:16px;resize:none}",
    ".tu-in button{background:#7c3aed;color:#fff;border:0;border-radius:8px;padding:0 14px;cursor:pointer} .tu-in button[disabled]{opacity:.5} .tu-borra{background:none;border:0;color:var(--text2);font-size:.75rem;cursor:pointer;margin:0 14px 10px;text-align:left}",
    ".est-cae{color:#f87171;font-weight:700;text-transform:none;letter-spacing:0}",
    ".est-reini{display:block;margin:14px auto 0;background:none;border:1px dashed var(--border);color:var(--text2,var(--text));border-radius:8px;padding:8px 14px;cursor:pointer} .est-reini.seguro{border-color:#f87171;color:#f87171;font-weight:700}",
    ".est-nuevo{color:#38bdf8;font-weight:700} .est-nuevo-caja{border:1px solid #38bdf8;background:rgba(56,189,248,.08);border-radius:8px;padding:10px 12px;margin:10px 0} .est-nuevo-caja.corta{padding:6px 10px;font-size:.9em}",
    ".est-nuevo-caja .est-mini-b{margin:4px 4px 0 0;white-space:normal;text-align:left} .miga.nueva{box-shadow:inset 0 -3px 0 #38bdf8}",
    ".est-caja.cae{border-left:4px solid #f87171;background:rgba(248,113,113,.07)} .est-caja.confus{border-left:4px solid #a78bfa;background:rgba(167,139,250,.08)}",
    ".est-conf{border-top:1px solid var(--border);padding-top:8px;margin-top:8px} .est-conf:first-of-type{border-top:0;margin-top:4px;padding-top:0} .est-conf .regla{color:var(--accent);font-size:.9rem} .est-conf .est-botones{margin:6px 0 0}",
    ".est-corr{background:rgba(167,139,250,.08);border:1px solid #a78bfa66;border-radius:8px;padding:8px 12px;margin:8px 0;font-size:.9rem} .est-corr-t{margin-bottom:4px} .est-corr ul{margin:2px 0 6px 20px}",
    ".est-corr .falta b{color:var(--warning)} .est-corr .mal b{color:var(--danger)} .est-corr .bien b{color:var(--success)} .est-corr .conf{margin:6px 0;padding:6px 8px;border-radius:6px;background:var(--surface)}",
    "@media (max-width:600px){#estudio-screen{padding:0 12px 50px}.est-pag h2{font-size:1.15rem}.est-res b{font-size:1.2rem}}"
  ].join("\n");
  document.head.appendChild(css);

  // ------------------------------------------------------------------ la sala, para «qué hacer hoy»
  // Lo que pasa en la sala resumido para el resto de la plataforma: lo hecho hoy, el tema a
  // medias, lo que toca repasar, el siguiente sin empezar y cómo va el repaso de examen. Lo
  // pintan «🎯 Qué hacer hoy» de las estadísticas y el plan de examen de la portada
  // (#plan-sala), y plan_examen.js se lo pasa en texto al entrenador y a su IA.
  // Si se prepara un parcial, solo cuentan los temas de ese parcial. El parcial de un tema es el
  // de la mayoría de su batería, con el mismo reparto que usan el entrenador y el plan.
  var parcialMemo = {};
  function parcialObjetivo() { var P = window.PlanExamen, o = P && P.objetivo ? P.objetivo() : "final"; return o === "p1" ? 1 : o === "p2" ? 2 : 0; }
  function parcialTema(e) {
    var En = window.Entrenador, t = temas[e.tema];
    if (!En || !En.parcialDe || !t) return 0;
    var a = En.ambito(), firma = e.tema + JSON.stringify(a.mapa || {});
    if (parcialMemo[firma] !== undefined) return parcialMemo[firma];
    var c = {};
    (t.bateria || []).forEach(function (id) { var q = BY_ID.get(id); if (q) { var p = En.parcialDe(q, a); if (p) c[p] = (c[p] || 0) + 1; } });
    var mejor = 0;
    Object.keys(c).forEach(function (p) { if (!mejor || c[p] > c[mejor]) mejor = +p; });
    return (parcialMemo[firma] = mejor);
  }
  function entraTema(e) { var n = parcialObjetivo(); if (!n) return true; var p = parcialTema(e); return !p || p === n; }
  function resumenSala() {
    if (!indice) return null;
    var todos = indice.temas || [], l = todos.filter(entraTema), d0 = new Date(); d0.setHours(0, 0, 0, 0); d0 = d0.getTime();
    var np = parcialObjetivo();
    var r = { avance: avancePrograma(), total: l.length, fuera: todos.length - l.length, parcial: np, estudiados: 0, hoy: [], medias: [], siguiente: null, repasar: queRepasar(l).slice(0, 3), programas: [], dias: [] };
    for (var i = 13; i >= 0; i--) { var dd = new Date(); dd.setDate(dd.getDate() - i); var x = diaSala(claveHoy(dd)); if (x) r.dias.push({ k: claveHoy(dd), a: x.a, t: x.t }); }
    l.forEach(function (e) {
      var s = _d.t[e.tema];
      if (!s || (!s.paso && !s.fin)) { if (!r.siguiente) r.siguiente = e; return; }
      if (s.fin) r.estudiados++; else r.medias.push(e);
      var q = [];
      if (s.fin >= d0) q.push("terminado de leer");
      else if (!s.fin && (s.vis || 0) >= d0) q.push("leyendo, apartado " + Math.max(1, Math.min(s.paso, e.secciones)) + "/" + e.secciones);
      else if ((s.vis || 0) >= d0) q.push("repasado");
      if (s.bat && s.bat.ultima >= d0) q.push("batería " + s.bat.bien + "/" + s.bat.n + " bien");
      if (q.length) r.hoy.push(nombre(e) + " (" + q.join(", ") + ")");
    });
    (indice.programas || []).forEach(function (g) {
      var tras = todos.filter(function (e) { return e.tema === g.despues; })[0];
      if (tras && !entraTema(tras)) return;
      var hechos = 0, sig = -1, ult = null, hoy = 0;
      g.examenes.forEach(function (_, i) {
        var x = intentos(g.archivo, i);
        if (x.length) { hechos++; var u = x[x.length - 1]; if (!ult || u.t > ult.t) ult = { i: i, t: u.t, ok: u.ok, n: u.n }; x.forEach(function (y) { if (y.t >= d0) hoy++; }); }
        else if (sig < 0) sig = i;
      });
      ["fall", "azar"].forEach(function (k) { intentos(g.archivo, k).forEach(function (y) { if (y.t >= d0) hoy++; }); });
      r.programas.push({ g: g, hechos: hechos, sig: sig, ult: ult, hoy: hoy, fall: ((_d.pf || {})[g.archivo] || []).length, marc: ((_d.pm || {})[g.archivo] || []).filter(function (id) { return ((_d.pf || {})[g.archivo] || []).indexOf(id) < 0; }).length });
    });
    return r;
  }
  // En texto, para el plan de examen y la IA del entrenador
  function salaTexto() {
    var r = resumenSala();
    if (!r || !r.total) return "";
    var porN = {};
    (indice.temas || []).forEach(function (e) { porN[e.tema] = e; });
    var o = ["SALA DE ESTUDIO (temas escritos para leer, con comprobaciones y batería; leer y hacer las comprobaciones también es estudiar, aunque no sume preguntas en el historial): " +
      r.estudiados + " de " + r.total + " temas estudiados" + (r.parcial ? " del " + r.parcial + (r.parcial === 1 ? ".er" : ".º") + " parcial, que es lo único que entra en lo que prepara" + (r.fuera ? " (los " + r.fuera + " temas del otro parcial no entran y no se cuentan aquí)" : "") : "") + "."];
    if (r.parcial) o.push("Temas de la sala que entran en el " + (r.parcial === 1 ? "1.er" : "2.º") + " parcial: " + (indice.temas || []).filter(entraTema).map(function (e) { return nombre(e) + " (" + e.titulo + ")"; }).join("; ") + ".");
    o.push(r.hoy.length ? "Hoy en la sala: " + r.hoy.join("; ") + "." : "Hoy aún no ha pasado por la sala.");
    o.push(r.dias.length ? "Días con estudio en la sala en las dos últimas semanas: " + r.dias.map(function (x) { return x.k.slice(5) + " (" + x.t.map(function (n) { return porN[n] ? nombre(porN[n]) : "repaso de examen"; }).join(", ") + ")"; }).join("; ") + "." : "No ha usado la sala en las dos últimas semanas.");
    if (r.medias.length) o.push("A medias: " + r.medias.map(function (e) { return nombre(e) + " (" + e.titulo + ")"; }).join("; ") + ".");
    if (r.repasar.length) o.push("Le toca repasar en la sala: " + r.repasar.map(function (x) { return nombre(x.e) + " — " + x.mot.join(", "); }).join("; ") + ".");
    if (r.siguiente) o.push("Siguiente tema sin empezar: " + nombre(r.siguiente) + " (" + r.siguiente.titulo + ").");
    r.programas.forEach(function (x) {
      o.push("Repaso de examen «" + x.g.titulo + "»: " + x.hechos + " de " + x.g.examenes.length + " exámenes hechos" +
        (x.ult ? ", el último (examen " + (x.ult.i + 1) + ") " + x.ult.ok + "/" + x.ult.n : "") + (x.sig >= 0 ? ", le toca el examen " + (x.sig + 1) : "") +
        (x.fall ? ", " + x.fall + " falladas en él para repasar" : "") + (x.marc ? ", " + x.marc + " marcadas con duda" : "") + (x.hoy ? ", hoy ha hecho " + x.hoy : "") + ".");
    });
    return o.join("\n");
  }
  // Las mismas cosas como filas con botón
  function salaFilas() {
    var r = resumenSala();
    if (!r || !r.total) return [];
    var f = [], b = function (acc, v, txt) { return ' <button class="est-mini-b" data-sala="' + acc + '" data-v="' + esc(String(v)) + '">' + txt + "</button>"; };
    f.push("📖 Sala de estudio: <strong>" + r.estudiados + "/" + r.total + "</strong> temas estudiados" + (r.parcial ? " del " + r.parcial + (r.parcial === 1 ? ".er" : ".º") + " parcial" : "") + (r.hoy.length ? ". Hoy: " + esc(r.hoy.slice(0, 4).join("; ")) + (r.hoy.length > 4 ? " y " + (r.hoy.length - 4) + " más" : "") : ". Hoy aún no has entrado") + ".");
    r.medias.slice(0, 2).forEach(function (e) { f.push("📖 Tienes a medias <strong>" + esc(nombre(e)) + "</strong> · " + esc(e.titulo) + b("tema", e.tema, "▶️ Seguir")); });
    r.repasar.forEach(function (x) { f.push("🔁 Repasa <strong>" + esc(nombre(x.e)) + "</strong>: " + esc(x.mot.join(", ")) + b("rep", x.e.tema, "🎯 Repaso")); });
    if (!r.medias.length && r.siguiente) f.push("🆕 Siguiente tema por estudiar: <strong>" + esc(nombre(r.siguiente)) + "</strong> · " + esc(r.siguiente.titulo) + b("tema", r.siguiente.tema, "▶️ Empezar"));
    r.programas.forEach(function (x) {
      var g = x.g;
      f.push("📋 <strong>" + esc(g.titulo) + "</strong>: " + x.hechos + "/" + g.examenes.length + " exámenes" + (x.ult ? " · último " + x.ult.ok + "/" + x.ult.n : "") +
        (x.sig >= 0 ? " · te toca el " + (x.sig + 1) : "") + (x.fall ? " · " + x.fall + " falladas para repasar" : "") + (x.marc ? " · " + x.marc + " con duda" : "") + b("prog", g.archivo, "📋 Abrir"));
    });
    return f;
  }
  function pintarSalaPlan() {
    var c = document.getElementById("plan-sala");
    if (!c) return;
    var f = salaFilas();
    c.innerHTML = f.length ? '<ul class="todo-list">' + f.map(function (x) { return "<li>" + x + "</li>"; }).join("") + "</ul>" : "";
  }
  // La racha cuenta también los días de sala (el motor solo mira las preguntas respondidas)
  if (typeof window.streakDays === "function") window.streakDays = function () {
    var d = State.data.daily || {}, n = 0;
    for (var i = 0; ; i++) {
      var t = new Date(Date.now() - i * 864e5), k = t.toISOString().slice(0, 10);
      if ((d[k] && d[k].n > 0) || diaSala(claveHoy(t))) n++;
      else if (i > 0) break;
    }
    return n;
  };
  var ins0 = App.renderInsights;
  if (ins0) App.renderInsights = function () {
    var r = ins0.apply(this, arguments);
    try {
      var ul = document.getElementById("stats-todo"); if (ul) ul.insertAdjacentHTML("beforeend", salaFilas().map(function (x) { return "<li>" + x + "</li>"; }).join(""));
      // En «Últimos 7 días», 📖 en los días con sala
      document.querySelectorAll("#stats-trend .bar").forEach(function (b) {
        var k = (b.getAttribute("title") || "").slice(0, 10), x = diaSala(k);
        if (!x) return;
        b.setAttribute("title", b.getAttribute("title") + " · 📖 sala: " + x.t.length + (x.t.length === 1 ? " tema" : " temas"));
        var bb = b.querySelector("b"); if (bb) bb.textContent = (bb.textContent ? bb.textContent + " " : "") + "📖";
        if (parseFloat(b.style.height) < 12) b.style.height = "12%";
      });
    } catch (e) { console.warn("estudio", e); }
    return r;
  };
  document.addEventListener("click", function (ev) {
    var b = ev.target.closest && ev.target.closest("[data-sala]");
    if (!b) return;
    var acc = b.getAttribute("data-sala"), v = b.getAttribute("data-v"), st = document.getElementById("stats-panel");
    if (st) st.classList.add("hidden");
    if (acc === "tema") abrir(+v);
    else if (acc === "rep") repasoInteligente(+v);
    else if (acc === "prog") abrirPrograma(v);
  });

  // ------------------------------------------------------------------ arranque
  var stats0 = App.updateHomeStats;
  App.updateHomeStats = function () {
    stats0.apply(this, arguments);
    try { pintarPortada(); pintarSalaPlan(); botonPortadaBP(); } catch (e) { console.warn("estudio", e); }
  };
  // Enlaces directos desde la portada de la bitácora:
  //   #estudio=9 (tema 9) · #estudio=9.2 (tema 9, apartado 3) · #repaso=9 · #estudio (la sala) · #entrenador
  //   #bateria (batería por bloques y prácticas, 07-12-2026)
  function irPorEnlace() {
    var m = String(location.hash).match(/^#(estudio|repaso|entrenador|bateria)(?:=(\d+)(?:\.(\d+))?)?$/);
    if (!m) return;
    try { history.replaceState(null, "", location.pathname + location.search); } catch (e) {}
    if (m[1] === "entrenador") { if (window.Entrenador && Entrenador.abrir) Entrenador.abrir(); return; }
    if (m[1] === "bateria") return abrirBP();
    if (!indice) return;
    var n = m[2] != null ? +m[2] : null, e = n != null && (indice.temas || []).filter(function (x) { return x.tema === n; })[0];
    if (m[1] === "repaso" && e) return repasoInteligente(n);
    if (m[1] === "estudio" && e) return abrir(n, m[3] != null ? +m[3] + 1 : undefined);
    var caja = document.getElementById("estudio-home");
    if (caja) { caja.open = true; caja.scrollIntoView({ behavior: "smooth" }); }
  }
  // ⏸ Pausar (06-12-2026, Santi): salir del test sin terminarlo. La sesión ya se guarda tras cada
  // respuesta; aquí se guarda también la posición y se vuelve a la portada, donde «Continuar» la retoma.
  (function botonPausa() {
    var bar = document.querySelector("#quiz-screen .quiz-actions");
    if (!bar || document.getElementById("est-pausa")) return;
    var b = document.createElement("button");
    b.id = "est-pausa"; b.className = "btn btn-outline btn-sm"; b.textContent = "⏸ Pausar";
    b.title = "Salir sin terminar: la sesión queda guardada y se sigue con «Continuar» en la portada";
    b.addEventListener("click", function () {
      if (!State.session) return;
      App.saveSession();
      var f = document.getElementById("est-fuera"); if (f) f.remove();
      App.goHome();
      if (App.refreshResumeCard) App.refreshResumeCard();
      botonTutorQuiz();
      var c = document.getElementById("btn-resume"); if (c && c.scrollIntoView) c.scrollIntoView({ block: "center" });
    });
    var fin = bar.querySelector("[onclick*=finishQuiz]");
    bar.insertBefore(b, fin || null);
  })();

  cargarIndice().then(function () {
    // Se cargan en segundo plano los temas empezados, para saber cómo va su batería
    var hayParc = !!parcialObjetivo();
    (indice.temas || []).forEach(function (e) { if (_d.t[e.tema] || hayParc) cargarTema(e.tema).then(function () { pintarPortada(); pintarSalaPlan(); }).catch(function () {}); });
    pintarPortada(); pintarSalaPlan();
    cargarPlanes().then(function () { if (planes.length) { pintarPortada(); if (vista) pintar(); } });
    cargarRapido().then(function () { if (rapido) pintarPortada(); });
    cargarBP().then(function () { if (bp) { pintarPortada(); botonPortadaBP(); } });
    setTimeout(irPorEnlace, 300);
  }).catch(function () { /* esta plataforma aún no tiene sala de estudio */ });

  if (window.MPSync && typeof MPSync.usar === "function") {
    try { MPSync.usar({ clave: K, modo: "reciente", alCambiar: function () { _d = leer(); if (!_d.t) _d.t = {}; sembrarDias(); try { pintarPortada(); if (vista) pintar(); } catch (e) {} } }); } catch (e) {}
  }

  // Para el plan de examen: bancos de los temas que la sala tiene a medias (1) o como siguiente (2),
  // sacados de las baterías ya cargadas (banco mayoritario de cada tema)
  function bancosSala() {
    var r = resumenSala(), m = new Map();
    function marca(e, v) {
      var t = e && temas[e.tema]; if (!t || !t.bateria) return;
      var c = new Map();
      t.bateria.forEach(function (id) { var q = BY_ID.get(id); if (q) c.set(q.topicBase, (c.get(q.topicBase) || 0) + 1); });
      c.forEach(function (n, b) { if (n >= 3 && (m.get(b) || 0) < v) m.set(b, v); });
    }
    if (r.siguiente) marca(r.siguiente, 2);
    (r.medias || []).forEach(function (e) { marca(e, 1); });
    return m;
  }
  window.Estudio = { deExamen: deExamen, _ultimoAzar: function () { return ultimoAzar; }, abrir: abrir, bateria: bateria, bancosSala: bancosSala, repaso: repasoInteligente, queRepasar: queRepasar, resumen: resumenSala, texto: salaTexto, diaSala: diaSala, entraTema: entraTema, filas: salaFilas, pintarPlan: pintarSalaPlan, tutor: Tutor, ubicar: ubicar, bateriaBP: abrirBP, indice: function () { return indice; }, _datos: function () { return _d; } };
})();
