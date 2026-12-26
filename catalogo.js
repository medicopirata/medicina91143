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
            { nombre: "Anatomía Humana II",      emoji: "🦴", archivo: "plataforma_anatomia2.html",     n: 4144 },
            { nombre: "Anatomía Humana II · II", emoji: "🦴", archivo: "plataforma_anatomia2.1.html",   n: 2220 },
            { nombre: "Bioquímica Médica",       emoji: "🧪", archivo: "plataforma_bioquimica.html",    n: 4990 },
            { nombre: "Bioquímica Médica · II",  emoji: "🧪", archivo: "plataforma_bioquimica.1.html",  n: 1593 },
            { nombre: "Fisiología Humana",       emoji: "🫀", archivo: "plataforma_fisio.html",         n: 3858 },
            { nombre: "Fisiología Humana · II",  emoji: "🫀", archivo: "plataforma_fisio.1.html",       n: 1390 },
            { nombre: "Histología y Embriología",      emoji: "🔬", archivo: "plataforma_histoemb.html",   n: 1478 },
            { nombre: "Histología y Embriología · II", emoji: "🔬", archivo: "plataforma_histoemb.1.html", n: 872 },
            { nombre: "Fichas para rellenar", emoji: "🖼️", archivo: "indice rellenar.html",
              nota: "21 láminas de Anatomía II y Embriología, 612 huecos" },
          ]
        },
        {
          titulo: "Preguntas de Daypo (Medicina UCA)",
          asignaturas: [
            { nombre: "Anatomía Humana I", emoji: "💪", archivo: "plataforma_anatomia1.html", n: 421,
              nota: "421 · miembros superior e inferior (2021 y 2026)" },
            { nombre: "Bioestadística", emoji: "📈", archivo: "plataforma_bioestadistica.html", n: 152,
              nota: "152 · batería 2022" },
            { nombre: "Comunicación Médica", emoji: "🗣️", archivo: "plataforma_comunicacion.html", n: 84,
              nota: "84 · 2020 y examen 2022" },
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
            { nombre: "Histología Especial I", emoji: "🔬", archivo: "plataforma_histologia2.1.html", n: 9571 },
            { nombre: "Histología Esp. I · Doc Liendre", emoji: "📗", archivo: "plataforma_dlhisto1.html", n: 792,
              nota: "Preguntas de Doc Liendre (Daniel Serrano), aparte de los bancos, por temas" },
            { nombre: "Fisiología Humana I",   emoji: "🫀", archivo: "plataforma_fisio1.html",        n: 6831  },
            { nombre: "Fisiología I · Doc Liendre", emoji: "📗", archivo: "plataforma_dlfisio1.html", n: 2076,
              nota: "Preguntas de Doc Liendre (Daniel Serrano), aparte de los bancos, por temas" },
            { nombre: "Anatomía 3",            emoji: "🧠", archivo: "plataforma_anatomia3.html",     n: 5699 },
            { nombre: "Anatomía 3 · Rellenar", emoji: "🖼️", archivo: "rellenar_anatomia3.html",
              nota: "Las imágenes de los apuntes, con los nombres tapados" },
            { nombre: "Anatomía 3 · Doc Liendre", emoji: "📗", archivo: "plataforma_dlanat3.html", n: 2073,
              nota: "Preguntas de Doc Liendre (Daniel Serrano), aparte de los bancos, por temas" },
            { nombre: "Técnicas de Diagnóstico Anatómicas", emoji: "🩻", archivo: "plataforma_tecdiag.html", n: 282 },
            { nombre: "Técnicas Diagnósticas · Doc Liendre", emoji: "📗", archivo: "plataforma_dltecdiag.html", n: 440,
              nota: "Preguntas de Doc Liendre (Daniel Serrano), aparte de los bancos, por temas" },
          ]
        },
        {
          titulo: "Anuales",
          asignaturas: [
            { nombre: "Medicina Interna (IMI)", emoji: "🩺", archivo: "plataforma_medint.html",   n: 9955 },
            { nombre: "IMI · Sonidos de auscultación", emoji: "🎧", archivo: "auscultacion_imi.html",
              nota: "33 sonidos cardiacos (39 grabaciones): escúchalos y elige entre 5" },
            { nombre: "Propedéutica Clínica · Doc Liendre", emoji: "📗", archivo: "plataforma_dlproped.html", n: 691,
              nota: "Preguntas de Doc Liendre (Daniel Serrano) de la parte de propedéutica de IMI: exploración, semiología y ECG, por temas" },
            { nombre: "Genética Médica",        emoji: "🧬", archivo: "plataforma_genetica.html", n: 1274  },
            { nombre: "Historia de la Medicina", emoji: "📜", archivo: "plataforma_historia.html", n: 1063 },
            { nombre: "Fundamentos de Cirugía", emoji: "🔪", archivo: "plataforma_fcirugia.html", n: 449,
              nota: "449 de Daypo (UCA: recopilatorio 2024, 2021, examen 2022-23; 151 [IA]); el temario de clase, cuando empiece" },
          ]
        },
        {
          titulo: "2º Cuatrimestre",
          asignaturas: [
            { nombre: "Fisiología Humana II",   emoji: "🫁", archivo: "plataforma_fisio2.html",    n: 1102  },
            { nombre: "Histología Especial II", emoji: "🧫", archivo: "plataforma_histoesp2.html", n: 2158 },
          ]
        },
      ]
    },
    {
      curso: "Tercero",
      color: "curso4",
      bloques: [
        {
          titulo: "Para el futuro · preguntas de Daypo (Medicina UCA)",
          asignaturas: [
            { nombre: "Infecciosas, Autoinmunes y Ap. Locomotor", emoji: "🦠", archivo: "plataforma_infecciosas.html", n: 368,
              nota: "368 · Daypo SharkCrew 2023 y 2025 (infecciosas y reumatología)" },
            { nombre: "Medicina Física y Rehabilitación", emoji: "🦽", archivo: "plataforma_rehabilitacion.html", n: 293,
              nota: "293 · Daypo 2023 y examen de junio 2024" },
            { nombre: "Medicina Preventiva y Salud Pública", emoji: "💉", archivo: "plataforma_preventiva.html", n: 260,
              nota: "260 · exámenes 2025 y [IA] temas 7, 10-16 (2026)" },
            { nombre: "Epidemiología", emoji: "📊", archivo: "plataforma_epidemiologia.html", n: 83,
              nota: "83 · recopilatorio 24/25" },
            { nombre: "Farmacología", emoji: "💊", archivo: "plataforma_farmacologia.html", n: 462,
              nota: "462 · 2025 y [IA] temas 1-27 (2026)" },
            { nombre: "Anestesia y Reanimación", emoji: "😴", archivo: "plataforma_anestesia.html", n: 285,
              nota: "285 · recopilatorio 2024/25 y tests 2024" },
            { nombre: "Radiología", emoji: "☢️", archivo: "plataforma_radiologia.html", n: 202,
              nota: "202 · exámenes 2021-2025 (27 con imagen)" },
            { nombre: "Microbiología y Parasitología", emoji: "🦠", archivo: "plataforma_microbiologia.html", n: 418,
              nota: "418 · [IA] temas 1-27 (2026)" },
          ]
        },
      ]
    },
    {
      curso: "Cuarto",
      color: "curso5",
      bloques: [
        {
          titulo: "Para el futuro · preguntas de Daypo (Medicina UCA)",
          asignaturas: [
            { nombre: "Cardiocirculatorio", emoji: "❤️", archivo: "plataforma_cardiocirc.html", n: 644,
              nota: "644 · cardiología (143 con ECG o imagen) y cirugía vascular, 2024-26" },
            { nombre: "Respiratorio", emoji: "🫁", archivo: "plataforma_respiratorio.html", n: 213,
              nota: "213 · neumología y cirugía torácica, 2025-26" },
            { nombre: "Oftalmología", emoji: "👁️", archivo: "plataforma_oftalmologia.html", n: 740,
              nota: "740 · 201 con imagen, 2024-26" },
            { nombre: "Otorrinolaringología", emoji: "👂", archivo: "plataforma_orl.html", n: 368,
              nota: "368 · exámenes 2024-2026, clase y examen 2025 ([IA])" },
            { nombre: "Dermatología", emoji: "🧴", archivo: "plataforma_dermatologia.html", n: 602,
              nota: "602 · 443 con imagen, 2023-26" },
            { nombre: "Digestivo", emoji: "🫃", archivo: "plataforma_digestivo.html", n: 30,
              nota: "30 · [IA] examen UCA 2025" },
            { nombre: "Nefrología y Urología", emoji: "🫘", archivo: "plataforma_nefrouro.html", n: 496,
              nota: "496 · recopilatorios 2025/26" },
            { nombre: "Traumatología", emoji: "🦴", archivo: "plataforma_trauma.html", n: 817,
              nota: "817 · banco 2022, Kahoots de clase 2025 y [IA] examen UCA 2024" },
            { nombre: "Sistema Nervioso", emoji: "🧠", archivo: "plataforma_neurologia.html", n: 391,
              nota: "391 · neurología y neurocirugía, 2025/26" },
            { nombre: "Endocrino, Metabolismo y Nutrición", emoji: "🦋", archivo: "plataforma_endocrino.html", n: 345,
              nota: "345 · preguntas de exámenes por temas, 2026" },
          ]
        },
      ]
    },
    {
      curso: "Quinto",
      color: "curso6",
      bloques: [
        {
          titulo: "Para el futuro · preguntas de Daypo (Medicina UCA)",
          asignaturas: [
            { nombre: "Oncología, Geriatría y Paliativos", emoji: "🧓", archivo: "plataforma_geriatria.html", n: 140,
              nota: "141 · geriatría, paliativos y oncología, 2026" },
            { nombre: "Medicina Familiar y Urgencias", emoji: "🏥", archivo: "plataforma_mfyc.html", n: 330,
              nota: "330 · medicina de familia y AP, 2025-26" },
            { nombre: "Anatomía Patológica Especial", emoji: "🧫", archivo: "plataforma_apesp.html", n: 218,
              nota: "218 · con el examen de junio 2020, 2025" },
            { nombre: "Hematología", emoji: "🩸", archivo: "plataforma_hematologia.html", n: 50,
              nota: "50 · recopilatorio 2026" },
            { nombre: "Pediatría", emoji: "🧸", archivo: "plataforma_pediatria.html", n: 113,
              nota: "113 · Pediatría I, recopilatorio 2026" },
            { nombre: "Farmacología Clínica", emoji: "💊", archivo: "plataforma_farmclin.html", n: 45,
              nota: "45 · 2024-26" },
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
