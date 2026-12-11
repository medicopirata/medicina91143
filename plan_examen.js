/* Plan de examen: la estrategia global hasta el día del examen.
 *
 * El entrenador decide pregunta a pregunta dentro de una sesión; esto mira el
 * curso entero. Sabe cuántos días faltan, cuánto pesa cada tema, cuánto
 * dominas de cada uno y a qué ritmo vas, y con eso:
 *   · reparte lo que queda en semanas hasta el examen (cobertura,
 *     consolidación y repaso final),
 *   · dice qué toca hoy y si vas por delante o por detrás,
 *   · le pasa al entrenador cuánto vale cada pregunta y qué temas son los de
 *     esta semana, para que la sesión siga el plan,
 *   · recuerda lo que va pasando (una foto diaria de la preparación y las
 *     confusiones que ha visto la IA, con si siguen o ya están resueltas) y se
 *     lo da a la IA para que no empiece de cero cada vez.
 *
 * Cuánto vale cada pregunta depende de su origen y lo decide el usuario:
 * exámenes de otros años, lo que dan los profesores, lo deducido de sus
 * pistas, apuntes, entrenamiento… Se calcula todo al vuelo sobre
 * ALL_QUESTIONS, así que cargar apuntes nuevos no obliga a regenerar nada.
 *
 * Guarda en STORAGE_KEY + "_plan" (sincronizado entre dispositivos):
 *   pesos, fecha (si se cambia a mano), diario {día: foto}, confus [..],
 *   estrategia (la última revisión de la IA).
 *
 * Se carga después de entrenador.js y entrenador_ia.js.
 */
(function () {
  "use strict";
  if (typeof App === "undefined" || typeof State === "undefined" || typeof ALL_QUESTIONS === "undefined") return;

  var CLAVE = STORAGE_KEY.replace(/_study_v\d+$/, "");
  var K_PLAN = STORAGE_KEY + "_plan";
  var DIA = 86400000;

  // Primera convocatoria de 2027 (la bitácora deja las fechas buenas en mp_examenes)
  var FECHAS = { medint: "2027-01-15", genetica: "2027-01-20", fisio1: "2027-01-25", anat3: "2027-01-29",
                 histoesp2: "2027-02-01", fisio2: "2027-02-02", histo21: "2027-02-04" };

  // Parciales (solo en las asignaturas que los tienen). Anatomía 3: «1.er parcial: viernes 27 o
  // lunes 30 de noviembre, a las 8:00»; el 2.º, el día del examen de enero. IMI es anual: el 1.º
  // en enero y el 2.º en junio (sin fecha todavía: la pone el usuario)
  var PARCIALES = { anat3: { 1: "2026-11-27", 2: "2027-01-29" }, medint: { 1: "2027-01-15", 2: null } };
  var NOM_OBJ = { final: "examen final", p1: "1.er parcial", p2: "2.º parcial" };

  // ------------------------------------------------------------ orígenes
  var ORIGENES = [
    { k: "examen",   nom: "📝 Exámenes de otros años",          sub: "preguntas que cayeron en una convocatoria",        def: 3 },
    { k: "repetida", nom: "🔁 Extra por cada examen en que se repite", sub: "si cayó en varios, suma esto por cada uno más", def: 0.75, extra: true },
    { k: "cae",      nom: "🔴 Lo que el profesor dijo que cae", sub: "preguntas sobre algo que dijo en clase que se pregunta", def: 3 },
    { k: "profesor", nom: "🎯 Las que dan los profesores",       sub: "dichas en clase, Kahoot, seminarios, campus, ⭐ imágenes que marcó", def: 2.5 },
    { k: "pistas",   nom: "📌 Sacadas de sus pistas",            sub: "construidas con lo que dijo que cae",             def: 2 },
    { k: "tarea",    nom: "🧩 Tareas y guiones de los talleres", sub: "lo que se rellena y entrega en las prácticas",    def: 2 },
    { k: "vueltas",  nom: "🔁 Vueltas a lo que cae",            sub: "4 preguntas nuevas por cada una de examen o de tarea", def: 2 },
    { k: "recop",    nom: "📚 Recopilaciones sin convocatoria",  sub: "probablemente de examen, sin confirmar",          def: 1.8 },
    { k: "clase",    nom: "📓 Resto de los apuntes de clase",    sub: "",                                                 def: 1.3 },
    { k: "entreno",  nom: "🏋️ Bancos de entrenamiento",          sub: "baterías por temas, atlas e imágenes",             def: 1 },
    { k: "refuerzo", nom: "🤖 Escritas por Claude",              sub: "refuerzo y atlas: no dichas por el profesor",      def: 0.6 },
    { k: "ia",       nom: "🧠 A tu medida (IA)",                 sub: "escritas para una confusión tuya",                def: 1.2 }
  ];
  var POR_K = {};
  ORIGENES.forEach(function (o) { POR_K[o.k] = o; });

  // Bancos sacados de las tareas de prácticas: guiones, tareas del campus, preguntas de los talleres
  var TAREA = /gui[oó]n|guiones|\btareas?\b|^📝 Talleres? ·/i;
  function tipoDe(q) {
    if (q.ia) return "ia";
    if (q.de) return "vueltas";   // vuelta a una pregunta de examen o de tarea (loquecae.js)
    var e = q.exp || "", E = window.Entrenador, o = E ? E.origen(q) : { tipo: "entreno" };
    if (o.tipo === "examen") return "examen";
    if (q.cae) return "cae";
    if (TAREA.test(q.topicBase) && !/^(⭐|🖼️)/.test(q.topicBase)) return "tarea";
    if (o.tipo === "profesor" || o.tipo === "oficial" || /^(🎓 Dicha en clase|⭐ En clase)/.test(e)) return "profesor";
    if (/^📌 Deducida de sus pistas/.test(e)) return "pistas";
    if (o.tipo === "recop") return "recop";
    if (/^🤖/.test(e)) return "refuerzo";
    if (o.tipo === "clase") return "clase";
    return "entreno";
  }

  // ------------------------------------------------------------- almacén
  function leer() {
    var d = null;
    try { d = JSON.parse(localStorage.getItem(K_PLAN) || "null"); } catch (e) {}
    d = d || {};
    if (!d.pesos) d.pesos = {};
    ORIGENES.forEach(function (o) { if (typeof d.pesos[o.k] !== "number") d.pesos[o.k] = o.def; });
    if (!d.diario) d.diario = {};
    if (!Array.isArray(d.confus)) d.confus = [];
    return d;
  }
  var _d = leer();
  // Anatomía 3: el examen del 27 de noviembre es solo del 1.er parcial. Hasta ese día se prepara
  // el 1.er parcial aunque antes se hubiera elegido otra cosa (una vez; luego manda lo que elija)
  function fijarP1() {
    if (CLAVE === "anat3" && !_d.p1Fijo && diasHasta(PARCIALES.anat3[1]) >= 0) { _d.objetivo = "p1"; _d.p1Fijo = 1; guardar(); }
  }
  fijarP1();
  // Anatomía 3: lo primero, los exámenes de otros años, lo que el profesor dio como pista o dijo que
  // cae, las imágenes de sus presentaciones (⭐, «profesor») y sus tareas; lo demás, detrás (una vez:
  // luego manda lo que se mueva en «Qué pesa más para ti»)
  // Escalonados para que el peso distinga de verdad (con todos a 3, el 57 % del parcial tenía el máximo)
  var PESOS_ASIG = { anat3: { examen: 4, cae: 3.5, pistas: 3, tarea: 3, profesor: 2.5, recop: 1.8, clase: 1, entreno: 0.7, refuerzo: 0.4 } }, PESOS_V = 2;
  function fijarPesos() {
    var pa = PESOS_ASIG[CLAVE];
    if (pa && _d.pesosAsig !== PESOS_V) { for (var k in pa) _d.pesos[k] = pa[k]; _d.pesosAsig = PESOS_V; guardar(); }
  }
  fijarPesos();
  function guardar() {
    _wT = 0;
    var dias = Object.keys(_d.diario).sort();
    if (dias.length > 240) dias.slice(0, dias.length - 240).forEach(function (k) { delete _d.diario[k]; });
    if (_d.confus.length > 60) _d.confus = _d.confus.slice(-60);
    try { localStorage.setItem(K_PLAN, JSON.stringify(_d)); } catch (e) {}
  }

  // ------------------------------------------------------------- objetivo
  function conParciales() { var E = window.Entrenador; return !!(PARCIALES[CLAVE] || (E && E.hayParciales && E.hayParciales())); }
  function fechaParcial(n) { return (_d.fParc || {})[n] || (PARCIALES[CLAVE] || {})[n] || null; }
  // Lo que se prepara ahora: el examen final o uno de los parciales. Pasado el 1.º, se pasa solo al 2.º
  function objetivo() {
    if (!conParciales()) return "final";
    var o = _d.objetivo || (PARCIALES[CLAVE] ? "p1" : "final");
    if (o === "p1") { var d = diasHasta(fechaParcial(1)); if (d != null && d < 0) o = "p2"; }
    return o;
  }
  function nParcial() { var o = objetivo(); return o === "p1" ? 1 : o === "p2" ? 2 : 0; }
  function entraEnObjetivo(q) {
    var n = nParcial(), E = window.Entrenador;
    if (!n || !E || !E.parcialDe) return true;
    return E.parcialDe(q, E.ambito()) === n;
  }

  // ------------------------------------------------------------- fecha
  function fechaObjetivo() { var n = nParcial(); return n ? fechaParcial(n) : fechaExamen(); }
  function fechaExamen() {
    if (_d.fecha) return _d.fecha;
    try {
      var ex = JSON.parse(localStorage.getItem("mp_examenes") || "{}")[STORAGE_KEY];
      if (ex && ex.convocatoria === "junio" && ex.junio) return ex.junio;
      if (ex && ex.fecha) return ex.fecha;
    } catch (e) {}
    return FECHAS[CLAVE] || null;
  }
  function hoy0() { var d = new Date(); d.setHours(0, 0, 0, 0); return d; }
  function diasHasta(iso) { return iso ? Math.round((new Date(iso + "T00:00:00") - hoy0()) / DIA) : null; }
  var MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  function fmt(d) { return d.getDate() + " " + MESES[d.getMonth()]; }
  function fmtIso(iso) { return fmt(new Date(iso + "T00:00:00")); }
  function claveDia(d) { var x = new Date(d.getTime() - d.getTimezoneOffset() * 60000); return x.toISOString().slice(0, 10); }

  // ------------------------------------------------------------- pesos
  var _w = null, _wN = 0, _wV = "", _wT = 0;
  function firmaPesos() { return JSON.stringify(_d.pesos) + objetivo() + JSON.stringify((window.Entrenador && window.Entrenador.ambito().mapa) || {}); }
  function pesos() {
    // La parte cara de la firma (objetivo y reparto de temas, que lee localStorage) se mira como
    // mucho una vez por segundo; los pesos, siempre
    var pz = JSON.stringify(_d.pesos);
    if (_w && _wN === ALL_QUESTIONS.length && Date.now() - _wT < 1000 && _wV.indexOf(pz) === 0) return _w;
    var v = firmaPesos();
    _wT = Date.now();
    if (_w && _wN === ALL_QUESTIONS.length && _wV === v) return _w;
    _w = new Map(); _wN = ALL_QUESTIONS.length; _wV = v;
    var E = window.Entrenador;
    ALL_QUESTIONS.forEach(function (q) {
      var t = tipoDe(q), w = entraEnObjetivo(q) ? _d.pesos[t] : 0;
      if (t === "examen" && w > 0) {
        var veces = E ? (E.origen(q).veces || 1) : 1;
        w += Math.min(3, _d.pesos.repetida * (veces - 1));
        // Cayó en examen y además el profesor dijo que cae: lo más seguro de todo
        if (q.cae) w += _d.pesos.repetida;
      }
      _w.set(q.id, { tipo: t, w: Math.max(0, w) });
    });
    return _w;
  }
  function peso(q) { var x = pesos().get(q.id); return x ? x.w : 1; }
  // Para el entrenador: cuánto más (o menos) que una pregunta normal de entrenamiento
  function factor(q) { var w = peso(q); return w <= 0 ? 0 : 0.55 + 0.45 * w; }

  // ------------------------------------------------------------- medir
  function temaReal(q) { var E = window.Entrenador; return (E && E.temaDe(q)) || q.topicBase; }
  function saber(q) {
    var E = window.Entrenador, s = (State.data.qs || {})[q.id];
    return E ? E.saber(s) : (s && s.a ? (s.c / s.a) : null);
  }

  // Bancos que mezclan temas: cuentan en la preparación, pero el plan prefiere repartir por temas de verdad
  var MEZCLA = /bater[ií]a|recopilaci|banco general|simulacro|mezcla|miscel/i;

  // Los bancos de imágenes de un tema (⭐ Imágenes clave, 🖼️ Más imágenes) cuentan con su tema de
  // apuntes: si no, copan el plan como si fueran temas aparte y la semana sale solo de imágenes
  var _canon = new Map();
  function canon(t) {
    if (_canon.has(t)) return _canon.get(t);
    var E = window.Entrenador, c = t;
    if (/^(⭐|🖼️)/.test(t) && E && E.familia) c = E.familia(t).filter(function (u) { return u.indexOf("Apuntes:") === 0; })[0] || t;
    _canon.set(t, c);
    return c;
  }
  // Preparación (Santi, 11-12-2026: «que dé importancia a las que más caen»): el 60 % sale de lo que domina de las
  // importantes (peso 2 o más: examen, lo que dijo que cae, profesores, pistas, tareas) y el 40 % de todo, ponderado;
  // así los miles de preguntas de entrenamiento no tapan a las que caen.
  function mezclaPrep(t) {
    var todo = t.w ? t.sab / t.w : 0;
    return t.impW ? 0.6 * (t.impSab / t.impW) + 0.4 * todo : todo;
  }
  // Lo de cada tema y el total, todo ponderado por el peso de cada pregunta
  function medir() {
    var E = window.Entrenador, dados = E ? E.temasDados() : new Set(), W = pesos();
    var temas = new Map(), tot = { w: 0, sab: 0, vistoW: 0, n: 0, sinVer: 0, sinVerImp: 0, exN: 0, exDom: 0, impN: 0, impDom: 0, impW: 0, impSab: 0 };
    ALL_QUESTIONS.forEach(function (q) {
      var x = W.get(q.id); if (!x || x.w <= 0) return;
      if (typeof effCorrectOrig === "function" && effCorrectOrig(q) == null) return;
      var td = E ? E.temaDe(q) : q.topicBase, t = canon(td || q.topicBase), k = saber(q), imp = x.w >= 2;
      var m = temas.get(t);
      if (!m) { m = { tema: t, w: 0, sab: 0, n: 0, sinVer: 0, sinVerImp: 0, fallos: 0, exFall: 0, dado: dados.has(t) || /^(Apuntes:|⭐)/.test(t), mezcla: !td, tipos: {} }; temas.set(t, m); }
      m.w += x.w; m.n++; m.tipos[x.tipo] = (m.tipos[x.tipo] || 0) + 1;
      tot.w += x.w; tot.n++;
      if (k == null) { m.sinVer++; tot.sinVer++; if (imp) { m.sinVerImp++; tot.sinVerImp++; } }
      else {
        m.sab += x.w * k; tot.sab += x.w * k; tot.vistoW += x.w;
        if (k === 0) { m.fallos++; if (x.tipo === "examen") m.exFall++; }
      }
      if (x.tipo === "examen") { tot.exN++; if (k != null && k >= 0.6) tot.exDom++; }
      if (imp) { tot.impN++; tot.impW += x.w; if (k != null) tot.impSab += x.w * k; if (k != null && k >= 0.6) tot.impDom++; }
    });
    temas.forEach(function (m) {
      m.dominio = m.w ? m.sab / m.w : 0;
      // Lo que queda por ganar en el tema; lo ya dado en clase va antes
      m.prio = (m.w - m.sab) * (m.dado ? 1.5 : 1) * (m.mezcla || MEZCLA.test(m.tema) ? 0.4 : 1);
    });
    tot.prep = mezclaPrep(tot);
    tot.cob = tot.w ? tot.vistoW / tot.w : 0;
    return { temas: temas, tot: tot };
  }

  // Nuevas al día que llevas de verdad: preguntas cuyo primer intento cae en los últimos 14 días
  function ritmo() {
    var qs = State.data.qs || {}, desde = Date.now() / 1000 - 14 * 86400, nuevas = 0;
    for (var id in qs) {
      var h = qs[id] && qs[id].h;
      if (Array.isArray(h) && h.length && h[0][0] >= desde && (qs[id].a || 0) <= h.length) nuevas++;
    }
    var daily = State.data.daily || {}, resp = 0, dias = 0, diasSala = 0, soloSala = 0, d = hoy0();
    for (var i = 0; i < 14; i++) {
      var k = claveDia(new Date(d.getFullYear(), d.getMonth(), d.getDate() - i)), n = (daily[k] || {}).n || 0, sala = diaSala(k);
      resp += n; if (n || sala) dias++; if (sala) diasSala++; if (sala && !n) soloSala++;
    }
    return { nuevasDia: nuevas / 14, respDia: resp / 14, diasActivos: dias, diasSala: diasSala, soloSala: soloSala };
  }
  // Lo que se ha hecho en la sala de estudio ese día (leer y comprobar también es estudiar)
  function diaSala(k) { var E = window.Estudio; return E && E.diaSala ? E.diaSala(k) : null; }
  function vencidasHoy() {
    var n = 0, ap = 0, qs = State.data.qs || {}, E = window.Entrenador;
    ALL_QUESTIONS.forEach(function (q) {
      if (!(typeof isDue === "function" && isDue(qs[q.id]) && peso(q) > 0)) return;
      if (E && E.aparcada && E.aparcada(q, qs[q.id])) ap++; else n++;
    });
    return { n: n, aparcadas: ap };
  }

  // ------------------------------------------------------------- el plan
  // Fases según los días que quedan: primero verlo todo, luego afianzar, al final repaso de alto rendimiento
  var FASES = {
    cobertura:     { nom: "Fase 1 · Cobertura", txt: "Ver todo lo que pesa al menos una vez, empezando por lo que cae en examen y lo dado en clase. Los repasos, al día.", cuota: { nuevo: 0.5, repaso: 0.32, fallo: 0.18 } },
    consolidacion: { nom: "Fase 2 · Consolidación", txt: "Ya casi nada nuevo: cerrar los temas flojos, los fallos y las acertadas con dudas. Un simulacro por semana.", cuota: { nuevo: 0.22, repaso: 0.46, fallo: 0.32 } },
    final:         { nom: "Fase 3 · Repaso final", txt: "Solo lo que más puntúa: preguntas de examen falladas o dudadas, fallos yendo seguro y simulacros cronometrados. Nada nuevo los dos últimos días.", cuota: { nuevo: 0.08, repaso: 0.5, fallo: 0.42 } }
  };
  var CONSOLIDA = 21, FINAL = 7, TOPE_TARDE = 80;
  function faseDe(dias) { return dias > CONSOLIDA ? "cobertura" : dias > FINAL ? "consolidacion" : "final"; }

  function plan() {
    var iso = fechaObjetivo(), dias = diasHasta(iso);
    var med = medir(), r = ritmo(), out = { fecha: iso, dias: dias, med: med, ritmo: r, semanas: [], objetivo: objetivo() };
    if (dias == null || dias < 0) return out;
    out.fase = faseDe(dias);
    var diasCob = Math.max(1, dias - CONSOLIDA);
    out.necAll = Math.ceil(med.tot.sinVer / diasCob);
    out.necImp = Math.ceil(med.tot.sinVerImp / diasCob);
    // Objetivo diario de nuevas: verlo todo si es razonable; si no, como mínimo lo importante.
    // Pasada la cobertura, si aún queda lo importante sin ver (un parcial a pocos días, o se va
    // con retraso) se sigue viendo, repartido hasta dos días antes del examen: lo nuevo que pesa
    // no se deja sin ver porque la fase se llame consolidación. Los dos últimos días, nada nuevo.
    var diasTarde = Math.max(1, dias - 2), objTarde = dias > 2 ? Math.min(Math.ceil(med.tot.sinVerImp / diasTarde), TOPE_TARDE) : 0;
    out.objNuevas = out.fase === "cobertura" ? Math.min(out.necAll, Math.max(out.necImp, 60)) : objTarde;
    out.tarde = out.fase !== "cobertura" && out.objNuevas > 0;
    var vh = vencidasHoy();
    out.vencidas = vh.n; out.aparcadas = vh.aparcadas;
    out.vaBien = r.nuevasDia >= out.objNuevas * 0.9;

    // Reparto por semanas: los temas por lo que queda por ganar, llenando la capacidad de cada semana
    // Primero lo ya dado en clase, después el resto del temario; los bancos que mezclan temas, al final
    function grupo(m) { return m.mezcla || MEZCLA.test(m.tema) ? 2 : m.dado ? 0 : 1; }
    // Lo que la sala de estudio tiene a medias o como siguiente tema va primero: plan y sala dicen lo mismo
    var sala = window.Estudio && window.Estudio.bancosSala ? window.Estudio.bancosSala() : new Map();
    function enSala(m) { var E = window.Entrenador, f = E && E.familia ? E.familia(m.tema) : [m.tema], v = 0; f.forEach(function (t) { v = Math.max(v, sala.get(t) || 0); }); return v; }
    var orden = Array.from(med.temas.values()).filter(function (m) { return m.sinVer > 0; })
      .sort(function (a, b) { return grupo(a) - grupo(b) || enSala(b) - enSala(a) || b.prio - a.prio; });
    var pend = orden.map(function (m) { return { tema: m.tema, quedan: m.sinVer, m: m }; });
    var inicio = hoy0(), examen = new Date(iso + "T00:00:00");
    var flojos = Array.from(med.temas.values()).filter(function (m) { return m.n >= 4 && m.n - m.sinVer >= 4 && m.dominio < 0.55; })
      .sort(function (a, b) { return (b.w - b.sab) - (a.w - a.sab); });
    // Se avanza por fechas de calendario (setDate): sumar 7×24 h se descuadra con el cambio de hora
    for (var ini = new Date(inicio); ini < examen; ini = new Date(ini.getFullYear(), ini.getMonth(), ini.getDate() + 7)) {
      var fin6 = new Date(ini.getFullYear(), ini.getMonth(), ini.getDate() + 6), finEx = new Date(examen.getFullYear(), examen.getMonth(), examen.getDate() - 1);
      var fin = fin6 < finEx ? fin6 : finEx;
      var dIni = Math.round((examen - ini) / DIA), fase = faseDe(dIni);
      var s = { ini: claveDia(ini), fin: claveDia(fin), txtFechas: fmt(ini) + (fin > ini ? "–" + fmt(fin) : ""), fase: fase, temas: [], nuevas: 0 };
      var diasSem = Math.round((fin - ini) / DIA) + 1;
      // Capacidad de nuevas: los días de cobertura al ritmo del plan; los de consolidación, a un
      // ritmo menor (hasta 25/día, lo importante); en el repaso final, nada nuevo. Antes solo
      // contaban los de cobertura y, a 21 días o menos del examen, las semanas salían vacías.
      // Si hoy ya no es cobertura, los días hasta dos antes del examen van al ritmo de hoy (lo importante que falta).
      var cap = 0;
      for (var j = 0; j < diasSem; j++) {
        var dj = dIni - j, fj = faseDe(dj);
        cap += dj <= 2 ? 0 : fj === "cobertura" ? Math.max(out.objNuevas, 1) : out.fase !== "cobertura" ? out.objNuevas : fj === "consolidacion" ? Math.min(Math.max(out.objNuevas, 1), 25) : 0;
      }
      while (cap > 0 && pend.length) {
        var p = pend[0], toma = Math.min(p.quedan, cap);
        s.temas.push({ tema: p.tema, n: toma });
        s.nuevas += toma; p.quedan -= toma; cap -= toma;
        if (!p.quedan) pend.shift();
      }
      if (fase === "consolidacion") s.foco = flojos.slice(0, 5).map(function (m) { return m.tema; });
      out.semanas.push(s);
    }
    out.sinPlan = pend.reduce(function (a, p) { return a + p.quedan; }, 0);
    out.flojos = flojos;
    out.prioridades = Array.from(med.temas.values()).sort(function (a, b) { return b.prio - a.prio; }).slice(0, 10);
    return out;
  }

  var _plan = null, _planT = 0;
  function planCache() {
    if (!_plan || Date.now() - _planT > 15000) { _plan = plan(); _planT = Date.now(); }
    return _plan;
  }
  function invalidar() { _plan = null; }

  // Temas que el plan pone esta semana (el entrenador les da preferencia a sus nuevas)
  function temasSemana() {
    var p = planCache(), set = new Set();
    var s = p.semanas && p.semanas[0];
    var E = window.Entrenador;
    // Con el tema, sus bancos hermanos (las imágenes del tema cuentan como de esta semana)
    if (s) s.temas.forEach(function (t) { set.add(t.tema); if (E && E.familia) E.familia(t.tema).forEach(function (u) { set.add(u); }); });
    var e = _d.estrategia, k = claveDia(hoy0());
    if (e && Array.isArray(e.semanas)) e.semanas.forEach(function (w) {
      if (w && w.desde <= k && k <= w.hasta && Array.isArray(w.temas)) w.temas.forEach(function (t) { if (BY_TOPIC.has(t)) set.add(t); });
    });
    return set;
  }
  // Si aún falta ver lo importante, las sesiones normales dejan más sitio a lo nuevo que la fase sola
  var CUOTA_TARDE = { nuevo: 0.4, repaso: 0.36, fallo: 0.24 };
  function cuota() { var p = planCache(); return p.fase ? (p.tarde ? CUOTA_TARDE : FASES[p.fase].cuota) : null; }

  // ------------------------------------------------------------- memoria
  // Una foto por día: preparación, cobertura y preguntas de examen dominadas
  function foto() {
    var m = medir().tot, k = claveDia(hoy0());
    var f = { p: Math.round(m.prep * 1000) / 10, c: Math.round(m.cob * 1000) / 10, ex: m.exDom, exN: m.exN, imp: m.impDom, impN: m.impN, o: objetivo() };
    if (JSON.stringify(f) !== JSON.stringify(_d.diario[k])) { _d.diario[k] = f; guardar(); }   // solo si cambia: no subir a la nube en cada pintada
    return f;
  }
  function fotoHace(n) {
    var k = claveDia(new Date(hoy0().getFullYear(), hoy0().getMonth(), hoy0().getDate() - n)), dias = Object.keys(_d.diario).sort(), r = null;
    for (var i = 0; i < dias.length; i++) if (dias[i] <= k) r = _d.diario[dias[i]];
    return r && (r.o || "final") === objetivo() ? r : null;   // no comparar un parcial con el final
  }

  // Confusiones que ha visto la IA, con las preguntas que las delataron
  function recordar(diag, ids) {
    if (!Array.isArray(diag)) return;
    var t = Date.now();
    diag.forEach(function (x, k) {
      if (!x || !x.idea) return;
      var c = { t: t + k, idea: String(x.idea).slice(0, 300), regla: String(x.regla || "").slice(0, 300), pr: String(x.prioridad || ""), ids: (Array.isArray(x.ids) ? x.ids : ids || []).slice(0, 30) };
      // Dónde se explica en la sala de estudio ({n: tema, i: apartado, tit}) y de dónde salió (sesión o «explícalo»)
      if (x.sala && x.sala.n != null) c.sala = { n: x.sala.n, i: x.sala.i, tit: String(x.sala.tit || "").slice(0, 120) };
      if (x.de) c.de = String(x.de);
      _d.confus.push(c);
    });
    guardar();
  }
  // ¿Sigue? Mira lo que ha respondido de esas preguntas desde que se diagnosticó
  function estadoConfusion(c) {
    if (c.res) return { e: "resuelta", txt: "resuelta: la explicaste bien después" };
    var qs = State.data.qs || {}, ok = 0, mal = 0, desde = c.t / 1000;
    (c.ids || []).forEach(function (id) {
      var h = qs[id] && qs[id].h;
      if (!Array.isArray(h)) return;
      h.forEach(function (x) { if (x[0] > desde) { if (x[1] === 1 && x[3] !== 3) ok++; else mal++; } });
    });
    if (mal) return { e: "sigue", txt: "sigue: " + mal + " fallo" + (mal > 1 ? "s" : "") + " desde entonces" };
    if (ok >= 2) return { e: "resuelta", txt: "resuelta: " + ok + " aciertos desde entonces" };
    return { e: "pendiente", txt: "sin comprobar todavía" };
  }

  // Lo que la IA necesita saber de él para no empezar de cero cada vez
  function contexto() {
    var p = planCache(), t = p.med.tot, h7 = fotoHace(7), h30 = fotoHace(30), out = [];
    if (p.fase) {
      out.push("PLAN DE EXAMEN: prepara el " + NOM_OBJ[p.objetivo] + ", el " + fmtIso(p.fecha) + " (faltan " + p.dias + " días) · " + FASES[p.fase].nom + "." +
        (p.objetivo !== "final" ? " Solo cuenta la materia de ese parcial; lo demás no entra." : "") +
        (p.objetivo === "p1" && fechaParcial(2) ? " Después, el 2.º parcial el " + fmtIso(fechaParcial(2)) + "." : ""));
      out.push("Preparación ponderada" + (p.objetivo !== "final" ? " del " + NOM_OBJ[p.objetivo] : "") + ": " + Math.round(t.prep * 100) + " %" + (h7 ? " (hace 7 días " + Math.round(h7.p) + " %)" : "") + (h30 ? " (hace 30 días " + Math.round(h30.p) + " %)" : "") +
        " · cobertura " + Math.round(t.cob * 100) + " % · preguntas de examen dominadas " + t.exDom + " de " + t.exN + "." +
        (p.objetivo !== "final" ? " Todas estas cifras salen SOLO de las " + t.n + " preguntas que entran en el " + NOM_OBJ[p.objetivo] + " (la asignatura tiene " + ALL_QUESTIONS.length + "); el resto no cuenta." : ""));
      var rt = ritmo();   // al vuelo: la sala puede haber cargado después de calcular el plan
      out.push("Ritmo: " + Math.round(rt.nuevasDia) + " nuevas/día en las dos últimas semanas (" + rt.diasActivos + " de 14 días con estudio" + (rt.diasSala ? ", " + rt.diasSala + " de ellos en la sala de estudio" + (rt.soloSala ? " y " + rt.soloSala + " solo leyendo en la sala, sin preguntas" : "") : "") + "); el plan pide " + p.objNuevas + "/día.");
      var s = p.semanas[0];
      if (s && s.temas.length) out.push("Temas del plan para esta semana: " + s.temas.map(function (x) { return x.tema; }).join("; ") + ".");
    }
    out.push("PESOS QUE ÉL HA ELEGIDO para cada origen de pregunta: " + ORIGENES.map(function (o) { return o.nom.replace(/^\S+\s/, "") + " " + _d.pesos[o.k]; }).join(" · ") + ".");
    var conf = _d.confus.slice(-15).map(function (c) {
      var st = estadoConfusion(c);
      return "· [" + new Date(c.t).toLocaleDateString("es") + ", " + st.txt + "] " + c.idea + (c.regla ? " — regla: " + c.regla : "");
    });
    if (conf.length) out.push("CONFUSIONES QUE YA DIAGNOSTICASTE EN SESIONES ANTERIORES (con lo que ha pasado después):\n" + conf.join("\n"));
    var sala = window.Estudio && window.Estudio.texto ? window.Estudio.texto() : "";
    if (sala) out.push(sala);
    var e = _d.estrategia;
    if (e && e.resumen) out.push("TU ÚLTIMA ESTRATEGIA (" + new Date(e.t).toLocaleDateString("es") + "): " + e.resumen);
    return out.join("\n");
  }

  // ------------------------------------------------------- estrategia con IA
  var SISTEMA_ESTRATEGIA = [
    "Eres el entrenador personal de Santiago, estudiante de 2.º de Medicina (Universidad de Cádiz). Prepara un examen tipo test y quiere la nota más alta posible. Ahora no corriges una sesión: revisas su ESTRATEGIA GLOBAL hasta el examen.",
    "RECIBES: los días que faltan y la fase; su preparación ponderada y cómo ha evolucionado; su ritmo real; la lista de TEMAS con lo que pesa cada uno (según el origen de sus preguntas y los pesos que él ha elegido), su dominio, lo que le queda por ver y sus fallos (sobre todo en preguntas que cayeron en examen); el reparto por semanas que propone la plataforma; las confusiones diagnosticadas antes y si siguen; y las pistas de examen generales de sus apuntes.",
    "QUÉ HACES. 1) Un diagnóstico de dónde está respecto al examen, con números, en dos o tres frases. 2) Un plan por semanas desde hoy hasta el examen: para cada semana, el objetivo concreto, los temas (nombres EXACTOS de la lista) y cuántas preguntas nuevas y de repaso al día. Respeta las fases: cobertura primero, consolidación en las tres últimas semanas, repaso final en la última; pero si la cobertura de lo importante es baja y quedan pocos días (un parcial cercano), lo primero es verlo: sigue pidiendo nuevas de lo que más pesa hasta dos días antes, aunque la fase diga consolidación, y dilo en alertas; ajusta el reparto de la plataforma si ves algo mejor (p. ej. adelantar lo que más cae en examen, juntar temas que se confunden, dejar margen para el temario que aún no se ha dado). 3) Las prioridades: los temas donde más nota se juega y por qué. 4) Alertas: lo que pone en riesgo la nota (ritmo insuficiente, temas de mucho peso sin empezar, confusiones que no se resuelven). 5) Qué hacer hoy, en una o dos frases.",
    "LA SALA DE ESTUDIO. Además de las preguntas, estudia en una sala con los temas escritos para leer (con comprobaciones y una batería de preguntas por tema) y unos «repasos de examen» en exámenes fijos de ~100. Recibes cuántos temas lleva estudiados, qué ha hecho hoy allí, lo que tiene a medias, lo que le toca repasar, el siguiente sin empezar y cómo va cada repaso de examen. Tenlo en cuenta en el plan y sobre todo en «hoy»: si tiene un tema a medias o que repasar en la sala, o le toca un examen del repaso, díselo con el nombre exacto; no le mandes leer lo que ya ha estudiado.",
    "SI PREPARA UN PARCIAL: todas las cifras, temas y pesos que recibes son SOLO de la materia de ese parcial (lo demás no entra y no existe para ti). Di en el resumen de qué parcial hablas y no hables nunca de la asignatura entera ni de temas que no estén en la lista.",
    "REGLAS. Sé concreto y realista con su ritmo; si no llega a todo, di qué sacrificar (lo de menos peso) en vez de pedirle lo imposible. Nada de ánimos ni generalidades. Todo en español.",
    'FORMATO: responde SOLO con JSON: {"resumen":"","semanas":[{"desde":"AAAA-MM-DD","hasta":"AAAA-MM-DD","objetivo":"","temas":["nombre exacto"],"nuevas_dia":0,"repasos_dia":0}],"prioridades":[{"tema":"nombre exacto","por_que":""}],"alertas":[""],"hoy":""}'
  ].join("\n\n");

  function revisarConIA() {
    var ia = window.EntrenadorIA;
    if (!ia || !ia.conectada() || typeof ia.llamar !== "function") return Promise.reject(new Error("La IA no está conectada: pon la clave en «✍️ O plantea otra cosa», dentro de este mismo plan."));
    var p = plan(), t = p.med.tot;
    if (!p.fase) return Promise.reject(new Error("Pon antes la fecha del examen."));
    var filas = Array.from(p.med.temas.values()).sort(function (a, b) { return b.w - a.w; }).slice(0, 60).map(function (m) {
      return "· " + m.tema + " | peso " + Math.round(m.w * 100 / t.w * 10) / 10 + " % | dominio " + Math.round(m.dominio * 100) + " % | sin ver " + m.sinVer + "/" + m.n +
        " | falladas " + m.fallos + (m.exFall ? " (" + m.exFall + " de examen)" : "") + (m.dado ? " | dado en clase" : " | aún sin apuntes de clase");
    });
    var sem = p.semanas.map(function (s) {
      return "· " + s.ini + " a " + s.fin + " (" + FASES[s.fase].nom + "): " + (s.temas.length ? s.temas.map(function (x) { return x.tema + " (" + x.n + ")"; }).join("; ") : (s.foco ? "repaso de flojos: " + s.foco.join("; ") : "repaso"));
    });
    var daily = State.data.daily || {}, hist = [];
    for (var i = 20; i >= 0; i--) { var k = claveDia(new Date(hoy0().getFullYear(), hoy0().getMonth(), hoy0().getDate() - i)), x = daily[k] || {}, sl = diaSala(k); hist.push(k.slice(5) + ": " + (x.n || 0) + (x.n ? " (" + Math.round((x.ok || 0) * 100 / x.n) + " % bien)" : "") + (sl ? " + sala (" + sl.t.length + (sl.t.length === 1 ? " tema" : " temas") + ")" : "")); }
    return (ia.apuntes ? ia.apuntes() : Promise.resolve(null)).then(function (ap) {
      var pistas = ia.pistasGenerales ? ia.pistasGenerales(ap, 7000) : "";
      var usuario = "ASIGNATURA: " + document.title + "\nHOY: " + claveDia(hoy0()) + "\nPREPARA: el " + NOM_OBJ[p.objetivo] + " (los temas que siguen son solo los que entran en él)\n\n" + contexto() +
        "\n\nRESPUESTAS POR DÍA (últimos 21 días):\n" + hist.join(" · ") +
        "\n\nTEMAS (ordenados por peso):\n" + filas.join("\n") +
        "\n\nREPARTO POR SEMANAS QUE PROPONE LA PLATAFORMA:\n" + sem.join("\n") +
        (p.sinPlan ? "\n(Al ritmo del plan quedan " + p.sinPlan + " preguntas sin ver que no caben antes del examen" + (p.tarde ? "; de ellas, importantes: " + p.med.tot.sinVerImp + " sin ver en total" : ", casi todas de poco peso") + ".)" : "") +
        (pistas ? "\n\nPISTAS DE EXAMEN DE SUS APUNTES:\n" + pistas : "");
      return ia.llamar(SISTEMA_ESTRATEGIA, usuario);
    }).then(function (r) {
      var txt = r.txt, a = txt.indexOf("{"), b = txt.lastIndexOf("}");
      if (a < 0 || b <= a) throw new Error("La IA no ha devuelto una estrategia legible.");
      var e = JSON.parse(txt.slice(a, b + 1));
      e.t = Date.now(); e.fase = p.fase; e.o = p.objetivo; e.sala = 1;
      _d.estrategia = e; guardar(); invalidar();
      return e;
    });
  }
  function estrategiaVieja() {
    var e = _d.estrategia, p = planCache();
    return !e || !e.sala || Date.now() - e.t > 7 * DIA || (p.fase && e.fase !== p.fase) || (e.o || "final") !== objetivo();
  }

  // ------------------------------------------------------------- interfaz
  var css = document.createElement("style");
  css.textContent =
    "#plan-ex{margin:14px 0 0;border:1px solid #38bdf8;border-radius:12px;background:var(--surface);padding:12px 16px;font-size:.86rem}" +
    "#plan-ex>summary{cursor:pointer;font-weight:700;font-size:.95rem}#plan-ex .sub{color:var(--text2);font-size:.8rem}" +
    "#plan-ex .kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:8px;margin:10px 0}" +
    "#plan-ex .kpi{background:var(--surface2);border-radius:8px;padding:8px 10px}#plan-ex .kpi b{display:block;font-size:1.25rem;color:var(--text)}#plan-ex .kpi span{font-size:.74rem;color:var(--text2)}" +
    "#plan-ex h4{margin:14px 0 6px;font-size:.82rem;color:var(--text2);font-weight:600;text-transform:uppercase;letter-spacing:.03em}" +
    "#plan-ex .sem{border-top:1px solid var(--border);padding:6px 0;display:flex;gap:10px}#plan-ex .sem .f{width:92px;flex:none;color:var(--text2);font-size:.78rem}#plan-ex .sem .c{flex:1;min-width:0}" +
    "#plan-ex .sem.ahora{background:rgba(56,189,248,.08);border-radius:6px;padding-left:6px}" +
    "#plan-ex .tag{display:inline-block;font-size:.7rem;padding:1px 6px;border-radius:9px;margin-right:4px;background:var(--surface2);color:var(--text2)}" +
    "#plan-ex .tag.cobertura{color:#38bdf8}#plan-ex .tag.consolidacion{color:#fbbf24}#plan-ex .tag.final{color:#f87171}" +
    "#plan-ex .peso{display:flex;gap:8px;align-items:center;padding:4px 0;border-top:1px solid var(--border)}#plan-ex .peso .n{flex:1;min-width:0}#plan-ex .peso input{width:110px}#plan-ex .peso .v{width:34px;text-align:right;font-variant-numeric:tabular-nums}" +
    "#plan-ex button{background:#0284c7;color:#fff;border:0;border-radius:6px;padding:6px 12px;font-size:.84rem;cursor:pointer;margin:4px 6px 0 0}#plan-ex button.sec{background:none;color:var(--text2);border:1px solid var(--border)}" +
    "#plan-ex .pr{display:flex;gap:8px;padding:4px 0;border-top:1px solid var(--border);cursor:pointer}#plan-ex .pr:hover{color:var(--accent)}#plan-ex .pr .n{flex:1;min-width:0}#plan-ex .pr .x{color:var(--text2);font-size:.76rem;white-space:nowrap}" +
    "#plan-ex .alerta{color:#f87171}#plan-ex li{margin:3px 0 3px 18px}#plan-ex input[type=date]{background:var(--surface2);color:var(--text);border:1px solid var(--border);border-radius:6px;padding:3px 6px}" +
    ".plan-brief{border-left:3px solid #38bdf8;background:var(--surface2);border-radius:0 8px 8px 0;padding:8px 10px;margin:0 0 10px;font-size:.84rem}";
  document.head.appendChild(css);

  function pct(x) { return Math.round(x * 100) + " %"; }
  function flecha(ahora, antes) {
    if (antes == null) return "";
    var d = Math.round((ahora - antes) * 10) / 10;
    return d > 0 ? ' <span style="color:#34d399">▲ ' + d + "</span>" : d < 0 ? ' <span style="color:#f87171">▼ ' + (-d) + "</span>" : ' <span class="sub">=</span>';
  }

  function sparkline() {
    var obj = objetivo(), dias = Object.keys(_d.diario).sort().filter(function (k) { return (_d.diario[k].o || "final") === obj; }).slice(-60);
    if (dias.length < 2) return "";
    var v = dias.map(function (k) { return _d.diario[k].p; }), max = Math.max.apply(null, v.concat([10])), W = 260, H = 40;
    var pts = v.map(function (y, i) { return (i * W / (v.length - 1)).toFixed(1) + "," + (H - 2 - y / max * (H - 4)).toFixed(1); }).join(" ");
    return '<svg viewBox="0 0 ' + W + " " + H + '" width="100%" height="' + H + '" preserveAspectRatio="none" style="max-width:360px;display:block;margin-top:4px"><polyline fill="none" stroke="#38bdf8" stroke-width="2" points="' + pts + '"/></svg>' +
      '<span class="sub">Preparación ponderada día a día desde el ' + fmtIso(dias[0]) + "</span>";
  }

  // Lo que se enseña antes de empezar una sesión del entrenador y arriba de la primera pregunta
  function brief() {
    var p = planCache();
    if (!p.fase) return "";
    var s = p.semanas[0], t = p.med.tot;
    var temas = s && s.temas.length ? s.temas.slice(0, 3).map(function (x) { return "«" + esc(x.tema) + "»"; }).join(", ") : "";
    var e = _d.estrategia, nq = nuevasQuedan(p);
    return '<div class="plan-brief">📅 <b>Plan de examen</b> · ' + (p.objetivo !== "final" ? "<b>" + NOM_OBJ[p.objetivo] + "</b> · " : "") + 'faltan <b>' + p.dias + " días</b> · " + FASES[p.fase].nom +
      " · preparación " + pct(t.prep) + "<br>Hoy toca: " + (nq ? "<b>" + nq + " nuevas</b>" + (temas ? " (" + temas + ")" : "") + " y " : "") +
      "<b>" + p.vencidas + " repasos</b>." + (p.fase === "cobertura" ? (p.vaBien ? " Vas al ritmo." : " Vas por detrás: llevas " + Math.round(p.ritmo.nuevasDia) + " nuevas al día.") : "") +
      (e && e.hoy && !estrategiaVieja() ? '<br><span class="sub">🧠 La IA: ' + esc(e.hoy) + "</span>" : "") + salaBreve() + "</div>";
  }
  // Las nuevas que quedan hoy (descontadas las ya hechas) y las ya hechas
  function nuevasQuedan(p) { var E = window.Entrenador; return E && E.nuevasHoy ? E.nuevasHoy().quedan : p.objNuevas; }
  function nuevasHechasHoy() { var E = window.Entrenador; return E && E.nuevasHoy ? E.nuevasHoy().hechas : 0; }
  // «🏁 Sesión completa de hoy»: todo lo que pide el plan hoy y lo que haga falta para cerrar los fallos
  function botonCompleta(p) {
    var E = window.Entrenador;
    if (!E || !E.empezarCompleta || !p.fase) return "";
    var nv = E.nuevasHoy(), at = E.atraso ? E.atraso() : { n: 0 }, f = [];
    if (nv.quedan) f.push(nv.quedan + " nuevas" + (nv.hechas ? " (ya llevas " + nv.hechas + " de " + nv.obj + ")" : ""));
    // Los repasos tienen tope por día (los más atrasados y que más pesan, primero); el resto va en lo atrasado
    var rep = E.topeVenc ? Math.min(p.vencidas, Math.max(0, E.topeVenc(nv.obj, "hoy") - (E.repasosHoy ? E.repasosHoy() : 0))) : p.vencidas, repFuera = p.vencidas - rep;
    f.push(rep + " repasos vencidos" + (repFuera ? " (de " + p.vencidas + ": los más atrasados y que más pesan)" : ""));
    var tot = nv.quedan + rep;
    return '<div style="margin:6px 0 4px"><button id="plan-completa" style="font-size:1rem;padding:10px 20px;margin:0;background:#7c3aed;color:#fff">🏁 Sesión completa de hoy · ' + tot + " preguntas</button>" +
      (at.n || repFuera ? ' <button id="plan-atrasado" style="font-size:1rem;padding:10px 20px;margin:0">⏪ Hoy + lo atrasado · ' + (nv.quedan + p.vencidas + at.n) + "</button>" : "") +
      '<br><span class="sub">Hoy: ' + f.join(" + ") + (at.n || repFuera ? ". Atrasado: " + [at.n ? at.n + " nuevas que el plan pedía en " + (at.dias === 1 ? "un día" : at.dias + " días") + " de la última semana y no hiciste" : "", repFuera ? "los otros " + repFuera + " repasos vencidos" : ""].filter(Boolean).join(" y ") : "") +
      ". Más lo que falles, con preguntas de la misma idea hasta acertarlas; al final, rondas con las falladas hasta acertarlas todas, y si quieres, un poco más. No acaba hasta terminarlo (puedes parar y seguir luego)." +
      (p.aparcadas ? " Aparcados hasta después del examen: " + p.aparcadas + " repasos de poco peso vencidos hace más de una semana." : "") + "</span></div>";
  }
  // Una línea de la sala de estudio para el resumen del entrenador
  function salaBreve() {
    var r = window.Estudio && window.Estudio.resumen ? window.Estudio.resumen() : null;
    if (!r || !r.total) return "";
    var o = [r.estudiados + "/" + r.total + " temas estudiados"];
    if (r.medias.length) o.push("a medias " + r.medias.map(function (e) { return e.etiqueta || "Tema " + e.tema; }).join(", "));
    if (r.repasar.length) o.push("repasar " + r.repasar.map(function (x) { return x.e.etiqueta || "Tema " + x.e.tema; }).join(", "));
    r.programas.forEach(function (x) { if (x.sig >= 0 || x.fall) o.push("repaso de examen: " + (x.sig >= 0 ? "te toca el " + (x.sig + 1) : "todos hechos") + (x.fall ? ", " + x.fall + " falladas" : "")); });
    return '<br><span class="sub">📖 Sala: ' + esc(o.join(" · ")) + (r.hoy.length ? " · hoy: " + esc(r.hoy.slice(0, 3).join("; ")) + (r.hoy.length > 3 ? " y " + (r.hoy.length - 3) + " más" : "") : "") + "</span>";
  }

  function pintar() {
    var rejilla = document.querySelector(".mode-grid");
    if (!rejilla) return;
    var caja = document.getElementById("plan-ex");
    if (!caja) {
      caja = document.createElement("details");
      caja.id = "plan-ex";
      try { caja.open = localStorage.getItem(K_PLAN + "_abierto") !== "0"; } catch (e) { caja.open = true; }
      caja.addEventListener("toggle", function () {
        try { localStorage.setItem(K_PLAN + "_abierto", caja.open ? "1" : "0"); } catch (e) {}
        var sp = caja.querySelector("summary .sub"); if (sp) sp.textContent = "(pulsa para " + (caja.open ? "plegar" : "ver el plan y «Hacer lo de hoy»") + ")";
      });
      rejilla.parentNode.insertBefore(caja, rejilla.nextSibling);
    }
    invalidar();
    // El entrenador con IA va dentro del plan («o plantea otra cosa»): se saca antes de repintar y se vuelve a meter
    var cajaIA = document.getElementById("ia-caja");
    if (cajaIA) cajaIA.remove();
    // El cuadro del entrenador prepara el mismo parcial que el plan
    var E = window.Entrenador;
    if (conParciales() && E && E.fijarParcial) {
      var quiere = nParcial() ? [nParcial()] : [1, 2], tiene = E.ambito().parciales || [];
      if (quiere.join() !== tiene.slice().sort().join()) E.fijarParcial(nParcial());
    }
    var p = planCache(), t = p.med.tot, f = foto(), h7 = fotoHace(7);
    var obj = objetivo(), fin = fechaExamen();
    var h = "<summary>🧭 Mi entrenador · plan de examen" + (obj !== "final" ? " · " + NOM_OBJ[obj] : "") + (p.fase ? " · faltan " + p.dias + " días · " + FASES[p.fase].nom : "") +
      ' <span class="sub">(pulsa para ' + (caja.open ? "plegar" : "ver el plan y «Hacer lo de hoy»") + ")</span></summary>";
    h += '<div style="margin:10px 0 4px"><button id="plan-ir" style="font-size:1rem;padding:10px 20px;margin:0">▶️ Hacer lo de hoy</button>' +
      (p.fase ? ' <span class="sub">una tanda de 30 siguiendo el plan, solo ' + (obj === "final" ? "del temario" : "del " + NOM_OBJ[obj]) + " (la sesión completa de abajo hace todo lo del día)</span>" : ' <span class="sub">abre el entrenador</span>') + "</div>" + botonCompleta(p) + '<div id="plan-sala"></div><div id="ia-sitio"></div>';
    if (conParciales()) {
      var n1 = BY_PARC(1), n2 = BY_PARC(2);
      h += '<div class="objs" style="margin-top:8px"><b>Qué preparo:</b> ' +
        [["p1", "1.er parcial", n1], ["p2", "2.º parcial", n2], ["final", "Examen final (todo)", 0]].map(function (o) {
          var f = o[0] === "final" ? fin : fechaParcial(o[0] === "p1" ? 1 : 2);
          return '<label style="margin-right:12px;white-space:nowrap"><input type="radio" name="plan-obj" value="' + o[0] + '"' + (obj === o[0] ? " checked" : "") + "> " + o[1] +
            ' <span class="sub">(' + (f ? fmtIso(f) : "sin fecha") + (o[2] ? " · " + o[2].toLocaleString("es") + " preguntas" : "") + ")</span></label>";
        }).join("") + "</div>";
    }
    h += '<p class="sub" style="margin-top:6px">' + (obj === "final" ? "Examen" : NOM_OBJ[obj].charAt(0).toUpperCase() + NOM_OBJ[obj].slice(1)) + ": " + (p.fecha ? "<b>" + fmtIso(p.fecha) + "</b>" : "sin fecha") +
      ' · <label>cambiar <input type="date" id="plan-fecha" value="' + (p.fecha || "") + '"></label>' +
      (obj === "final" && _d.fecha ? ' <a href="#" id="plan-fecha-x">usar la de la bitácora</a>' : "") +
      (obj !== "final" ? ' · <a href="#" id="plan-mapa">ajustar qué temas entran en cada parcial</a>' : "") + "</p>";
    if (!p.fase) { caja.innerHTML = h + "<p>Pon la fecha " + (obj === "final" ? "del examen" : "del " + NOM_OBJ[obj]) + " para que pueda planificar.</p>"; meterIA(cajaIA); enganchar(caja); if (window.Estudio && window.Estudio.pintarPlan) try { window.Estudio.pintarPlan(); } catch (e) {} return; }
    h += '<div class="kpis">' +
      '<div class="kpi"><b>' + pct(t.prep) + flecha(f.p, h7 && h7.p) + '</b><span>preparación ponderada' + (obj !== "final" ? " · " + NOM_OBJ[obj] + " (" + t.n + " preguntas)" : "") + (h7 ? " (vs. hace 7 días)" : "") + "</span></div>" +
      '<div class="kpi"><b>' + t.exDom + " / " + t.exN + '</b><span>preguntas de examen dominadas</span></div>' +
      '<div class="kpi"><b>' + t.impDom + " / " + t.impN + '</b><span>importantes dominadas (examen, profesores, pistas)</span></div>' +
      '<div class="kpi"><b>' + pct(t.cob) + '</b><span>cobertura ponderada</span></div>' +
      '<div class="kpi"><b>' + nuevasHechasHoy() + " / " + p.objNuevas + '</b><span>nuevas hoy: hechas / pide el plan (media de 14 días: ' + Math.round(p.ritmo.nuevasDia) + ")</span></div>" +
      "</div>" + sparkline();
    h += "<p><b>" + FASES[p.fase].nom + ".</b> " + FASES[p.fase].txt +
      (p.tarde ? ' <span class="alerta">Pero aún te falta ver lo importante</span> (' + p.med.tot.sinVerImp + " preguntas que pesan sin ver): hasta dos días antes el plan sigue pidiendo " + p.objNuevas + " nuevas al día, lo que más pesa primero." : "") + "</p>";
    var nq = nuevasQuedan(p);
    h += "<p>Hoy: " + (nq ? "<b>" + nq + " nuevas</b>" + (nq < p.objNuevas ? " (de " + p.objNuevas + ")" : "") + " y " : p.objNuevas ? "las <b>" + p.objNuevas + " nuevas</b> ya hechas y " : "") + "<b>" + p.vencidas + " repasos</b>. " +
      (p.fase === "cobertura" ? (p.vaBien ? "Vas al ritmo que pide el plan." : '<span class="alerta">Vas por detrás:</span> para ver todo lo importante antes de la consolidación hacen falta ' + p.necImp + " nuevas al día; para verlo todo, " + p.necAll + ".") : "") +
      " El entrenador sigue este plan: temas de la semana, lo que más pesa y los repasos que tocan.</p>";

    // Estrategia de la IA
    var e = _d.estrategia;
    h += "<h4>🧠 Estrategia de la IA</h4>";
    if (e) {
      h += "<p>" + esc(e.resumen || "") + ' <span class="sub">(' + new Date(e.t).toLocaleDateString("es") + (estrategiaVieja() ? ", conviene revisarla" : "") + ")</span></p>";
      if (e.hoy) h += "<p><b>Hoy:</b> " + esc(e.hoy) + "</p>";
      if (Array.isArray(e.alertas) && e.alertas.length) h += "<ul>" + e.alertas.map(function (a) { return '<li class="alerta">' + esc(a) + "</li>"; }).join("") + "</ul>";
      if (Array.isArray(e.prioridades) && e.prioridades.length) h += "<ul>" + e.prioridades.slice(0, 6).map(function (x) { return "<li><b>" + esc(x.tema || "") + "</b> — " + esc(x.por_que || "") + "</li>"; }).join("") + "</ul>";
    } else {
      h += '<p class="sub">Todavía no la ha revisado. ' + (window.EntrenadorIA && window.EntrenadorIA.conectada() ? "Se hace sola al acabar una sesión del entrenador, o pulsa el botón." : "Conecta la IA (pon la clave en «✍️ O plantea otra cosa», más arriba) para que la revise.") + "</p>";
    }
    h += '<button id="plan-ia">' + (e ? "Revisar la estrategia con la IA" : "Pedir a la IA una estrategia") + '</button><span id="plan-ia-est" class="sub"></span>';

    // Semanas
    var semIA = e && Array.isArray(e.semanas) ? e.semanas : [];
    h += "<h4>Semana a semana</h4>";
    h += p.semanas.map(function (s, i) {
      var w = semIA.filter(function (x) { return x && x.desde <= s.fin && x.hasta >= s.ini; })[0];
      var cont = w && w.objetivo ? "<b>" + esc(w.objetivo) + "</b>" + (Array.isArray(w.temas) && w.temas.length ? '<br><span class="sub">' + w.temas.map(esc).join(" · ") + "</span>" : "") +
        (w.nuevas_dia || w.repasos_dia ? '<br><span class="sub">' + (w.nuevas_dia || 0) + " nuevas y " + (w.repasos_dia || 0) + " repasos al día</span>" : "") :
        s.temas.length ? "Nuevas: " + s.temas.slice(0, 6).map(function (x) { return esc(x.tema) + ' <span class="sub">(' + x.n + ")</span>"; }).join(" · ") + (s.temas.length > 6 ? " y " + (s.temas.length - 6) + " temas más" : "") :
        s.fase === "consolidacion" ? "Cerrar lo flojo" + (s.foco && s.foco.length ? ": " + s.foco.map(esc).join(" · ") : "") + ". Simulacro el fin de semana." :
        s.fase === "final" ? "Preguntas de examen falladas o dudadas, fallos yendo seguro, simulacros cronometrados. Los dos últimos días, solo repaso." : "Repasos y lo que se haya dado nuevo en clase.";
      return '<div class="sem' + (i === 0 ? " ahora" : "") + '"><div class="f">' + s.txtFechas + '<br><span class="tag ' + s.fase + '">' + FASES[s.fase].nom.split(" · ")[1] + "</span></div><div class=\"c\">" + cont + "</div></div>";
    }).join("");
    if (p.sinPlan) h += '<p class="sub">Al ritmo del plan, ' + p.sinPlan + " preguntas se quedan sin ver" + (p.tarde ? " (el plan mete primero lo que más pesa)" : ", casi todas de poco peso") + ". Si subes el ritmo, entran.</p>";

    // Prioridades
    h += "<h4>Dónde más nota te juegas</h4>";
    h += p.prioridades.map(function (m) {
      return '<div class="pr" data-tema="' + esc(m.tema) + '"><span class="n">' + esc(m.tema) + '</span><span class="x">' + Math.round(m.w * 1000 / t.w) / 10 + " % del peso · dominio " + pct(m.dominio) +
        (m.sinVer ? " · " + m.sinVer + " sin ver" : "") + (m.exFall ? " · " + m.exFall + " de examen falladas" : "") + "</span></div>";
    }).join("");

    // Confusiones
    if (_d.confus.length) {
      var abiertas = _d.confus.slice().reverse().map(function (c) { return [c, estadoConfusion(c)]; }).filter(function (x) { return x[1].e !== "resuelta"; }).slice(0, 8);
      var resueltas = _d.confus.filter(function (c) { return estadoConfusion(c).e === "resuelta"; }).length;
      h += "<h4>Lo que el entrenador recuerda de ti</h4>";
      h += abiertas.length ? "<ul>" + abiertas.map(function (x) { return "<li><b>" + esc(x[0].idea) + '</b> <span class="sub">(' + new Date(x[0].t).toLocaleDateString("es") + ", " + x[1].txt + ")</span>" + (x[0].regla ? '<br><span class="sub">Regla: ' + esc(x[0].regla) + "</span>" : "") + "</li>"; }).join("") + "</ul>" : "<p>Ninguna confusión abierta.</p>";
      if (resueltas) h += '<p class="sub">' + resueltas + " confusiones ya resueltas.</p>";
    }

    // Pesos
    var W = pesos(), cuenta = {};
    W.forEach(function (x) { cuenta[x.tipo] = (cuenta[x.tipo] || 0) + 1; });
    h += "<details style=\"margin-top:12px\"><summary style=\"cursor:pointer;font-weight:600\">⚖️ Qué pesa más para ti</summary>" +
      '<p class="sub">Cuánto vale cada pregunta según de dónde sale. Mueve el valor y el plan y el entrenador se reajustan. Con 0, ese tipo de pregunta no entra en el plan ni en el entrenador.</p>' +
      ORIGENES.map(function (o) {
        return '<div class="peso"><span class="n">' + o.nom + (o.extra ? "" : ' <span class="sub">(' + (cuenta[o.k] || 0).toLocaleString("es") + ")</span>") + (o.sub ? '<br><span class="sub">' + o.sub + "</span>" : "") + "</span>" +
          '<input type="range" min="0" max="5" step="0.25" data-k="' + o.k + '" value="' + _d.pesos[o.k] + '"><span class="v">' + _d.pesos[o.k] + "</span></div>";
      }).join("") + '<button class="sec" id="plan-pesos-def">Volver a los de serie</button></details>';
    caja.innerHTML = h;
    meterIA(cajaIA);
    enganchar(caja);
    if (window.Estudio && window.Estudio.pintarPlan) try { window.Estudio.pintarPlan(); } catch (e) {}
  }

  function meterIA(cajaIA) {
    var sitio = document.getElementById("ia-sitio");
    if (!sitio) return;
    if (cajaIA) sitio.appendChild(cajaIA);
    else if (window.EntrenadorIA && window.EntrenadorIA.pintarPortada) try { window.EntrenadorIA.pintarPortada(); } catch (e) {}
  }
  // Cuántas preguntas entran en cada parcial (con los pesos y el reparto de temas actuales)
  function BY_PARC(n) {
    var E = window.Entrenador;
    if (!E || !E.parcialDe) return 0;
    var a = E.ambito(), c = 0;
    ALL_QUESTIONS.forEach(function (q) { if (E.parcialDe(q, a) === n) c++; });
    return c;
  }

  function enganchar(caja) {
    var fe = document.getElementById("plan-fecha");
    if (fe) fe.onchange = function () {
      var n = nParcial();
      if (n) { _d.fParc = _d.fParc || {}; _d.fParc[n] = fe.value || null; } else _d.fecha = fe.value || null;
      guardar(); pintar();
    };
    caja.querySelectorAll('input[name="plan-obj"]').forEach(function (r) {
      r.onchange = function () {
        _d.objetivo = r.value; guardar(); invalidar();
        if (window.Entrenador && window.Entrenador.fijarParcial) window.Entrenador.fijarParcial(nParcial());
        pintar();
      };
    });
    var ir = document.getElementById("plan-ir");
    if (ir) ir.onclick = function () { var E = window.Entrenador; if (E) (E.empezarPlan || E.abrir)(); };
    var comp = caja.querySelector("#plan-completa");
    if (comp) comp.onclick = function () { var E = window.Entrenador; if (E && E.empezarCompleta) E.empezarCompleta(); };
    var atr = caja.querySelector("#plan-atrasado");
    if (atr) atr.onclick = function () { var E = window.Entrenador; if (E && E.empezarCompleta) E.empezarCompleta("atrasado"); };
    var pm = document.getElementById("plan-mapa");
    if (pm) pm.onclick = function (ev) {
      ev.preventDefault();
      if (!window.Entrenador) return;
      window.Entrenador.abrir();
      var d = document.querySelector("#coach-ambito details"); if (d) d.open = true;
    };
    var fx = document.getElementById("plan-fecha-x");
    if (fx) fx.onclick = function (ev) { ev.preventDefault(); _d.fecha = null; guardar(); pintar(); };
    var bia = document.getElementById("plan-ia");
    if (bia) bia.onclick = function () {
      var est = document.getElementById("plan-ia-est");
      bia.disabled = true; est.textContent = " Pensando la estrategia…";
      revisarConIA().then(function () { pintar(); }).catch(function (e) { bia.disabled = false; est.textContent = " " + (e.message || e); });
    };
    caja.oninput = function (ev) {
      var el = ev.target;
      if (!el || el.type !== "range") return;
      el.nextSibling.textContent = el.value;
    };
    caja.onchange = function (ev) {
      var el = ev.target;
      if (!el || el.type !== "range") return;
      _d.pesos[el.getAttribute("data-k")] = +el.value; guardar(); invalidar();
      var abierto = el.closest("details");
      pintar();
      if (abierto) { var d = caja.querySelector("details"); if (d) d.open = true; }
    };
    var def = document.getElementById("plan-pesos-def");
    if (def) def.onclick = function () { var pa = PESOS_ASIG[CLAVE] || {}; ORIGENES.forEach(function (o) { _d.pesos[o.k] = o.k in pa ? pa[o.k] : o.def; }); guardar(); invalidar(); pintar(); };
    caja.onclick = function (ev) {
      var f = ev.target.closest ? ev.target.closest(".pr") : null;
      if (f && window.Entrenador) window.Entrenador.especifico(f.getAttribute("data-tema"));
    };
  }

  // Al acabar una sesión del entrenador: cómo va el día respecto al plan
  function cierre() {
    invalidar();
    var p = planCache();
    if (!p.fase) return "";
    var f = foto(), h7 = fotoHace(7), hoy = (State.data.daily || {})[claveDia(hoy0())] || { n: 0 };
    var qs = State.data.qs || {}, desde = hoy0().getTime() / 1000, nuevasHoy = 0;
    for (var id in qs) { var h = qs[id] && qs[id].h; if (Array.isArray(h) && h.length && h[0][0] >= desde && (qs[id].a || 0) <= h.length) nuevasHoy++; }
    return '<div class="plan-brief" style="margin-top:10px">📅 <b>Plan de examen</b> · hoy llevas ' + hoy.n + " respuestas y " + nuevasHoy + " nuevas" +
      (p.objNuevas ? " de las " + p.objNuevas + " que pide el plan" : "") + ". Preparación " + f.p + " %" + (h7 ? flecha(f.p, h7.p) + " en una semana" : "") +
      ". Faltan " + p.dias + " días.</div>";
  }

  // ------------------------------------------------------- engancharse al motor
  var fin0 = App.finishQuiz;
  App.finishQuiz = function () {
    var sess = State.session, esCoach = sess && sess.mode === "coach";
    fin0.apply(this, arguments);
    try {
      var vieja = document.getElementById("plan-cierre");
      if (vieja) vieja.remove();
      if (!sess) return;
      var c = cierre();
      if (!c) return;
      var div = document.createElement("div"); div.id = "plan-cierre"; div.innerHTML = c;
      var ancla = document.getElementById("coach-res") || document.getElementById("res-exam");
      if (ancla) ancla.parentNode.insertBefore(div, ancla.nextSibling);
      // La estrategia se revisa sola una vez por semana (o al cambiar de fase)
      if (esCoach && window.EntrenadorIA && window.EntrenadorIA.conectada() && estrategiaVieja()) revisarConIA().catch(function (e) { console.warn("plan: estrategia", e); });
    } catch (e) { console.warn("plan", e); }
  };

  // «🎯 Qué hacer hoy» de las estadísticas: si se prepara un parcial, las vencidas, las nuevas,
  // los fallos con seguridad y el tema flojo salen solo de su materia
  var ins0 = App.renderInsights;
  if (ins0) App.renderInsights = function () {
    var r = ins0.apply(this, arguments);
    try {
      var n = nParcial(), ul = document.getElementById("stats-todo");
      if (!n || !ul) return r;
      var qs = State.data.qs || {}, due = 0, fresh = 0, sure = 0, por = {};
      ALL_QUESTIONS.forEach(function (q) {
        if (!entraEnObjetivo(q)) return;
        var s = qs[q.id];
        if (typeof isDue === "function" && isDue(s)) due++; else if (typeof isNew === "function" && isNew(s)) fresh++;
        if (typeof isSureFail === "function" && isSureFail(s)) sure++;
        if (s && s.a) { var t = por[q.topic] || (por[q.topic] = { c: 0, a: 0 }); t.c += s.c; t.a += s.a; }
      });
      var peor = null, pp = 101;
      Object.keys(por).forEach(function (t) { if (por[t].a >= 10) { var x = Math.round(por[t].c * 100 / por[t].a); if (x < pp) { pp = x; peor = t; } } });
      var f = fechaParcial(n), nom = NOM_OBJ[objetivo()];
      var li = [
        "📅 Preparas el <strong>" + nom + "</strong>" + (f ? " (" + fmtIso(f) + ", faltan " + diasHasta(f) + " días)" : "") + ": todo lo de aquí abajo es solo de su materia.",
        (function () {
          // «Repaso vencido» no filtra por parcial: lo de hoy, solo de su materia, es la sesión completa del plan
          var nq = nuevasQuedan(planCache());
          return (due ? "⏰ Tienes <strong>" + due + "</strong> preguntas vencidas del " + nom : "⏰ Nada vencido hoy del " + nom) +
            (nq ? (due ? " y " : ". Hoy tocan ") + "<strong>" + nq + "</strong> nuevas" : fresh ? "" : ". Buen momento para un simulacro") +
            ((due || nq) ? ": hazlo con «🏁 Sesión completa de hoy» (entrenador), que solo coge el " + nom + "." : ".");
        })(),
        sure ? "😰 <strong>" + sure + "</strong> del " + nom + " las fallaste creyendo que las sabías: son las más rentables." : "😰 Ningún fallo con seguridad pendiente en el " + nom + ".",
        peor ? "🔻 Tu tema más flojo del " + nom + " es <strong>" + esc(peor) + "</strong> (" + pp + " % de aciertos)." : "🔻 Aún no hay datos suficientes por tema en el " + nom + " (necesitas 10 intentos en alguno)."
      ];
      ul.innerHTML = li.map(function (x) { return "<li>" + x + "</li>"; }).join("");
    } catch (e) { console.warn("plan", e); }
    return r;
  };

  var stats0 = App.updateHomeStats;
  App.updateHomeStats = function () {
    stats0.apply(this, arguments);
    try { pintar(); contadoresPortada(); } catch (e) { console.warn("plan", e); }
  };
  // «Sesión del día» y «Repaso vencido» del motor cuentan toda la asignatura; si se prepara un parcial,
  // se dice cuántas son de él (y cuántas quedan aparcadas), para que todos los números cuadren con el plan
  function contadoresPortada() {
    var n = nParcial(), td = document.getElementById("today-desc"), dd = document.getElementById("due-desc");
    if (!n || !td || !dd) return;
    var qs = State.data.qs || {}, E = window.Entrenador, due = 0, fresh = 0, ap = 0;
    ALL_QUESTIONS.forEach(function (q) {
      if (!entraEnObjetivo(q)) return;
      var s = qs[q.id];
      if (isDue(s)) { if (E && E.aparcada && E.aparcada(q, s)) ap++; else due++; } else if (isNew(s)) fresh++;
    });
    var nom = NOM_OBJ[objetivo()], resto = (State.due || 0) - due - ap;
    var hoy = (State.data.daily || {})[claveDia(hoy0())] || { n: 0 };
    td.innerHTML = due + " vencidas y " + fresh.toLocaleString("es") + " nuevas del " + nom + (resto > 0 ? " (+" + resto + " vencidas del resto)" : "") + " · hoy " + hoy.n + (td.querySelector(".streak") ? " " + td.querySelector(".streak").outerHTML : "");
    dd.textContent = due ? due + " del " + nom + " te tocan hoy" + (ap ? " (" + ap + " aparcadas)" : "") + (resto > 0 ? " · este botón mezcla también las " + resto + " del resto" : "") : "Nada vencido del " + nom;
  }
  try { pintar(); } catch (e) { console.warn("plan", e); }

  if (window.MPSync && typeof MPSync.usar === "function") {
    try { MPSync.usar({ clave: K_PLAN, modo: "reciente", alCambiar: function () { _d = leer(); fijarP1(); fijarPesos(); invalidar(); try { pintar(); } catch (e) {} } }); } catch (e) {}
  }

  // Para la sala de estudio: las confusiones con su estado, y marcar una como resuelta
  function confusiones() { return _d.confus.map(function (c) { var st = estadoConfusion(c); return { t: c.t, idea: c.idea, regla: c.regla, pr: c.pr, sala: c.sala, de: c.de, e: st.e, txt: st.txt }; }); }
  function resolver(t) { _d.confus.forEach(function (c) { if (c.t === t) c.res = Date.now(); }); guardar(); }
  function fijarObjetivo(o) { if (NOM_OBJ[o] && o !== objetivo()) { _d.objetivo = o; guardar(); invalidar(); } }
  window.PlanExamen = { objetivo: objetivo, fijarObjetivo: fijarObjetivo, entra: entraEnObjetivo, plan: planCache, peso: peso, factor: factor, tipo: tipoDe, temasSemana: temasSemana, cuota: cuota, contexto: contexto,
                        recordar: recordar, confusiones: confusiones, resolver: resolver, brief: brief, revisarConIA: revisarConIA, foto: foto, pintar: pintar, _datos: function () { return _d; } };
})();
