/* Catálogo de plataformas de la bitácora de estudio.
 *
 * Para añadir o mover una asignatura basta con editar esta lista: el HTML se
 * genera a partir de ella. Antes las tarjetas estaban escritas a mano en
 * index.html y había que tocar el maquetado para cualquier cambio.
 *
 * Una asignatura sin "archivo" sale como pendiente: se ve en su sitio, pero
 * no enlaza a ninguna parte todavía.
 */
(function () {

  var CATALOGO = [
    {
      curso: "Primero",
      color: "curso1",
      bloques: [
        {
          titulo: "1er Cuatrimestre",
          asignaturas: [
            { nombre: "Índice del cuatrimestre", emoji: "📚",
              archivo: "index primero primer cuatrimestre.html",
              nota: "Anatomía I, Biología, Física y demás recursos" },
          ]
        },
        {
          titulo: "2º Cuatrimestre",
          asignaturas: [
            { nombre: "Anatomía Humana II",      emoji: "🦴", archivo: "plataforma_anatomia2.html",     n: 3656 },
            { nombre: "Anatomía Humana II · II", emoji: "🦴", archivo: "plataforma_anatomia2.1.html",   n: 2220 },
            { nombre: "Bioquímica Médica",       emoji: "🧪", archivo: "plataforma_bioquimica.html",    n: 4981 },
            { nombre: "Bioquímica Médica · II",  emoji: "🧪", archivo: "plataforma_bioquimica.1.html",  n: 1593 },
            { nombre: "Fisiología Humana",       emoji: "🫀", archivo: "plataforma_fisio.html",         n: 3838 },
            { nombre: "Fisiología Humana · II",  emoji: "🫀", archivo: "plataforma_fisio.1.html",       n: 1390 },
            { nombre: "Histología y Embriología",      emoji: "🔬", archivo: "plataforma_histoemb.html",   n: 1337 },
            { nombre: "Histología y Embriología · II", emoji: "🔬", archivo: "plataforma_histoemb.1.html", n: 872 },
            { nombre: "Fichas para rellenar", emoji: "🖼️", archivo: "indice rellenar.html",
              nota: "21 láminas de Anatomía II y Embriología, 612 huecos" },
          ]
        },
      ]
    },
    {
      curso: "Segundo",
      color: "curso2",
      actual: true,
      bloques: [
        {
          titulo: "1er Cuatrimestre",
          asignaturas: [
            { nombre: "Histología Especial I", emoji: "🔬", archivo: "plataforma_histologia2.1.html", n: 9504 },
            { nombre: "Histología Esp. I · Doc Liendre", emoji: "📗", archivo: "plataforma_dlhisto1.html", n: 550,
              nota: "Preguntas de Doc Liendre (Daniel Serrano), aparte de los bancos, por temas" },
            { nombre: "Fisiología Humana I",   emoji: "🫀", archivo: "plataforma_fisio1.html",        n: 6831  },
            { nombre: "Fisiología I · Doc Liendre", emoji: "📗", archivo: "plataforma_dlfisio1.html", n: 866,
              nota: "Preguntas de Doc Liendre (Daniel Serrano), aparte de los bancos, por temas" },
            { nombre: "Anatomía 3",            emoji: "🧠", archivo: "plataforma_anatomia3.html",     n: 5664 },
            { nombre: "Anatomía 3 · Rellenar", emoji: "🖼️", archivo: "rellenar_anatomia3.html",
              nota: "Las imágenes de los apuntes, con los nombres tapados" },
            { nombre: "Anatomía 3 · Doc Liendre", emoji: "📗", archivo: "plataforma_dlanat3.html", n: 946,
              nota: "Preguntas de Doc Liendre (Daniel Serrano), aparte de los bancos, por temas" },
            { nombre: "Técnicas de Diagnóstico Anatómicas", emoji: "🩻", archivo: "plataforma_tecdiag.html", n: 282 },
            { nombre: "Técnicas Diagnósticas · Doc Liendre", emoji: "📗", archivo: "plataforma_dltecdiag.html", n: 440,
              nota: "Preguntas de Doc Liendre (Daniel Serrano), aparte de los bancos, por temas" },
          ]
        },
        {
          titulo: "Anuales",
          asignaturas: [
            { nombre: "Medicina Interna (IMI)", emoji: "🩺", archivo: "plataforma_medint.html",   n: 9363 },
            { nombre: "IMI · Sonidos de auscultación", emoji: "🎧", archivo: "auscultacion_imi.html",
              nota: "33 sonidos cardiacos (39 grabaciones): escúchalos y elige entre 5" },
            { nombre: "Genética Médica",        emoji: "🧬", archivo: "plataforma_genetica.html", n: 1035  },
            { nombre: "Historia de la Medicina", emoji: "📜", archivo: "plataforma_historia.html", n: 72 },
            { nombre: "Fundamentos de Cirugía", emoji: "🔪", archivo: "plataforma_fcirugia.html", n: 94,
              nota: "94 preguntas de Daypo (recopilatorio UCA 2024); el temario de clase, cuando empiece" },
          ]
        },
        {
          titulo: "2º Cuatrimestre",
          asignaturas: [
            { nombre: "Fisiología Humana II",   emoji: "🫁", archivo: "plataforma_fisio2.html",    n: 917  },
            { nombre: "Histología Especial II", emoji: "🧫", archivo: "plataforma_histoesp2.html", n: 1958 },
          ]
        },
      ]
    },
    {
      curso: "Tercero",
      color: "curso4",
      bloques: [
        {
          titulo: "Para el futuro · preguntas de Daypo (red SharkCrew, Medicina UCA)",
          asignaturas: [
            { nombre: "Infecciosas, Autoinmunes y Ap. Locomotor", emoji: "🦠", archivo: "plataforma_infecciosas.html", n: 370,
              nota: "370 · Daypo SharkCrew 2023 (infecciosas y reumatología)" },
            { nombre: "Medicina Física y Rehabilitación", emoji: "🦽", archivo: "plataforma_rehabilitacion.html", n: 295,
              nota: "295 · Daypo 2023 y examen de junio 2024" },
          ]
        },
      ]
    },
    {
      curso: "Cuarto",
      color: "curso5",
      bloques: [
        {
          titulo: "Para el futuro · preguntas de Daypo (red SharkCrew, Medicina UCA)",
          asignaturas: [
            { nombre: "Cardiocirculatorio", emoji: "❤️", archivo: "plataforma_cardiocirc.html", n: 283,
              nota: "283 · cardiología (con ECG e imagen) y cirugía vascular, 2024" },
            { nombre: "Respiratorio", emoji: "🫁", archivo: "plataforma_respiratorio.html", n: 114,
              nota: "114 · neumología, 2025" },
            { nombre: "Oftalmología", emoji: "👁️", archivo: "plataforma_oftalmologia.html", n: 704,
              nota: "704 · 188 con imagen, 2024" },
            { nombre: "Otorrinolaringología", emoji: "👂", archivo: "plataforma_orl.html", n: 47,
              nota: "47 · preguntas de clase 2025" },
            { nombre: "Dermatología", emoji: "🧴", archivo: "plataforma_dermatologia.html", n: 409,
              nota: "409 · 263 con imagen, 2023" },
          ]
        },
      ]
    },
    {
      curso: "Quinto",
      color: "curso6",
      bloques: [
        {
          titulo: "Para el futuro · preguntas de Daypo (red SharkCrew, Medicina UCA)",
          asignaturas: [
            { nombre: "Oncología, Geriatría y Paliativos", emoji: "🧓", archivo: "plataforma_geriatria.html", n: 78,
              nota: "78 · geriatría y paliativos, 2026" },
            { nombre: "Medicina Familiar y Urgencias", emoji: "🏥", archivo: "plataforma_mfyc.html", n: 143,
              nota: "143 · medicina de familia, 2025" },
            { nombre: "Anatomía Patológica Especial", emoji: "🧫", archivo: "plataforma_apesp.html", n: 219,
              nota: "219 · con el examen de junio 2020, 2025" },
          ]
        },
      ]
    },
    {
      curso: "MIR",
      color: "curso3",
      bloques: [
        {
          titulo: "Preguntas oficiales del Ministerio",
          asignaturas: [
            { nombre: "MIR · por bloques", emoji: "🩺", archivo: "plataforma_mir.html", n: 2202,
              nota: "13 exámenes (2014-2026) repartidos por especialidad" },
          ]
        },
      ]
    },
  ];

  function esc(t){
    return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function tarjeta(a, color){
    var pendiente = !a.archivo;
    var pie = pendiente ? "Sin plataforma aún"
            : (a.n ? a.n.toLocaleString("es-ES") + " preguntas" : "Abrir");
    return '<a class="cat-card' + (pendiente ? ' pendiente' : '') + '"'
      + (pendiente ? '' : ' href="' + esc(a.archivo) + '"')
      + ' style="--c: var(--' + color + '-color)">'
      + '<span class="cat-emoji">' + a.emoji + '</span>'
      + '<span class="cat-nom">' + esc(a.nombre) + '</span>'
      + '<span class="cat-pie">' + esc(a.nota || pie) + '</span>'
      + '</a>';
  }

  window.construirCatalogo = function () {
    return CATALOGO.map(function (c) {
      var html = '<div class="course-section">'
        + '<div class="course-title" style="color: var(--' + c.color + '-color);'
        + ' border-left: 6px solid var(--' + c.color + '-color);">' + esc(c.curso)
        + (c.actual ? ' <em class="cat-actual">en curso</em>' : '') + '</div>';
      c.bloques.forEach(function (b) {
        html += '<div class="cat-bloque"><h4>' + esc(b.titulo) + '</h4><div class="cat-grid">'
             + b.asignaturas.map(function (a) { return tarjeta(a, c.color); }).join("")
             + '</div></div>';
      });
      return html + '</div>';
    }).join("");
  };

  window.CATALOGO_ESTUDIO = CATALOGO;
})();
