#!/usr/bin/env python3
"""Daypo · séptima vuelta (16-12-2026): búsqueda exhaustiva de bancos de Medicina UCA y carga. Orden de Santi del 15-12-2026.

Mismos criterios que la sexta vuelta (tools/daypo_sexta_2026-12-15.py, de la que se reutilizan el lector del XML,
los filtros y el cotejo): solo clave clara; fuera bromas, claves en duda, imágenes ausentes, opciones de relleno y
opciones repetidas; cotejo >= 0,85 contra la plataforma (y sus hermanas) y entre tests; los [IA] detrás, con
banco «💻 Daypo [IA] · …» y «[IA]» en la fuente; origen en cada pregunta.

- XML de cada test en <origen>/xml/<ntest>.xml (Daypo asps/load.php; clave del autor: 2 = correcta).
- Plataformas que ya existen: un banco por test con tools/imi_cargar_nuevas.py.
- Plataformas nuevas: tools/crear_plataforma.py (plantilla Genética).
- Imágenes a daypo_img/<clave>/ (revisadas a mano en hoja de contacto: ninguna con la opción marcada).
Uso: python3 tools/daypo_septima_2026-12-16.py <origen> [--seco] [--solo clave,clave]
"""
import collections, json, os, re, subprocess, sys, tempfile

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
_src = open(os.path.join(RAIZ, "tools", "daypo_sexta_2026-12-15.py"), encoding="utf-8").read().rsplit("\nmain()", 1)[0]
S = {"__file__": os.path.join(RAIZ, "tools", "daypo_sexta_2026-12-15.py"), "__name__": "sexta"}
exec(compile(_src, "daypo_sexta_2026-12-15.py", "exec"), S)

# Plataformas que se cotejan también (mismas preguntas repartidas en dos archivos, o Doc Liendre)
HERMANAS = {"anatomia2": ["anatomia2.1"], "bioquimica": ["bioquimica.1"], "fisio": ["fisio.1"],
            "histoemb": ["histoemb.1"], "histologia2.1": ["dlhisto1"], "fisio1": ["dlfisio1"],
            "anatomia3": ["dlanat3"], "tecdiag": ["dltecdiag"]}
# Nota del autor que deja la clave en duda (además de las de la sexta vuelta)
S["DUDA"] = re.compile(S["DUDA"].pattern + r"|\by tb\b|tambi[eé]n vale|tambi[eé]n ser[ií]a|tambi[eé]n es correct|"
                       r"\bdudosa\b|no est[aá] clara|mal formulad|\bigual es\b|"
                       r"tambi[eé]n\s+(ven[ií]a|viene|est[aá]|estar[ií]a)\b|tambi[eé]n\s+es\s+(ciert|fals)|"
                       r"\bpone\s+(tmb|tamb|tambi|[a-e]\s+y\s+[a-e]\b|la\s+[a-e]\s+y)|no hay respuesta|por poner|revisar|"
                       r"\bns\b|\bwtf\b|¿no ser[ií]a|^\s*creo\s*$|\btmbn?\b|\btamb\b|tambi[eé]n\s*$|o esta tambi|"
                       r"en internet pone|estaba segur|m[aá]s precisa", re.I)
# Opciones de broma que la sexta no tenía en la lista
S["RELLENO"] = re.compile(S["RELLENO"].pattern + r"|dadle a esta", re.I)
VF = {"verdadero", "falso"}


def dos_opciones(origen, ntest):
    """Fichas de dos opciones que no son Verdadero/Falso: tests a medias (falta el resto de opciones) o
    tarjetas de estudio; la clave no vale como pregunta de examen (lección de la sexta vuelta)."""
    out = set()
    for i, q in enumerate(S["preguntas"](os.path.join(origen, "xml", "%d.xml" % ntest)), 1):
        if len(q["ops"]) <= 2 and set(S["norm"](o) for o in q["ops"]) != VF:
            out.add(i)
    return out

NUEVAS = {  # clave: (título, emoji)
    "anatomia1": ("Anatomía Humana I: Morfología General y Miembros", "💪"),
    "bioestadistica": ("Bioestadística", "📈"),
    "comunicacion": ("Comunicación Médica", "🗣️"),
    "radiologia": ("Radiología", "☢️"),
    "microbiologia": ("Microbiología y Parasitología Médica", "🦠"),
    "endocrino": ("Medicina y Cirugía del Sistema Endocrino, Metabolismo y Nutrición", "🦋"),
}
T = {
    'medint': [
        (643342, 'pato-global.html', 'Examen de Patología UCA («pato global»)', ('ALE BURRUECO Y ROCIO CASTAÑO', 575057), '2022-09-12', False),
        (881337, 'examen-imi-septiembre-2023.html', 'Examen IMI septiembre 2023', ('Anónimo', 656486), '2024-09-01', False),
        (877422, 'bosco-destroyer-digestivo.html', 'Bosco Destroyer · Digestivo', ('Anónimo', 656486), '2024-08-13', False),
        (877403, 'bosco-destroyer-sistema-nervioso.html', 'Bosco Destroyer · Sistema nervioso', ('Anónimo', 656486), '2024-08-13', False),
        (877264, 'bosco-destroyer-metabolismo.html', 'Bosco Destroyer · Metabolismo', ('Anónimo', 656486), '2024-08-12', False),
        (877254, 'bosco-destroyer-sistema-endocrino.html', 'Bosco Destroyer · Sistema endocrino', ('Anónimo', 656486), '2024-08-12', False),
        (877245, 'bosco-destroyer-aparato-urinario.html', 'Bosco Destroyer · Aparato urinario', ('Anónimo', 656486), '2024-08-12', False),
        (1181064, '2-parcial-1-parte-1.html', 'IMI 2.º parcial · 1.ª parte', ('fardita', 772267), '2026-05-23', False),
        (1181065, '2-parcial-2-parte.html', 'IMI 2.º parcial · 2.ª parte', ('fardita', 772267), '2026-05-23', False),
        (1181069, '2-parcial-3-parte.html', 'IMI 2.º parcial · 3.ª parte', ('fardita', 772267), '2026-05-23', False),
    ],
    'genetica': [
        (1186095, 'genetica-examen-2026-parte-1.html', 'Genética examen 2026 · parte 1', ('Yo', 771951), '2026-05-30', False),
        (1186096, 'examen-genetica-2026-parte-2.html', 'Genética examen 2026 · parte 2', ('Yo', 771951), '2026-05-30', False),
        (1181199, 'genetica-parte-2-examen.html', 'Genética examen · vol. 2', ('Yo', 771951), '2026-05-23', False),
        (1188013, 'cuestionario-genetica-enfermedades-hereditarias.html', 'Genética examen enero 2026 · parte 2', ('.', 762936), '2026-06-02', False),
        (1251300, 'genetica-tema-1-2.html', 'Genética tema 1 · introducción', ('hdagcjysgdcj', 734080), '2026-12-07', False),
        (1251309, 'genetica-tema-2-1.html', 'Genética tema 2 · mutaciones', ('vbjhawdgf', 734080), '2026-12-07', False),
        (1251936, 'genetica-tema-3-1.html', 'Genética tema 3 · herencia en las familias', ('hgfbshkv', 734080), '2026-12-08', False),
        (1251942, 'genetica-tema-4-1.html', 'Genética tema 4 · genética de poblaciones', ('gfserhgf', 734080), '2026-12-08', False),
        (1252001, 'genetica-tema-5-1.html', 'Genética tema 5 · enfermedades raras', ('vcjhdsg', 734080), '2026-12-08', False),
        (1252038, 'genetica-tema-6-1.html', 'Genética tema 6 · malformaciones', ('jgskh', 734080), '2026-12-08', False),
        (1252066, 'genetica-tema-7-1.html', 'Genética tema 7 · técnicas diagnósticas', ('hvakhsdgf', 734080), '2026-12-08', False),
        (1252378, 'genetica-tema-8-1.html', 'Genética tema 8 · anomalías cromosómicas', ('hfgvsdjh', 734080), '2026-12-09', False),
        (1252533, 'genetica-tema-9-1.html', 'Genética tema 9 · X frágil y metabolopatías', ('gwygrferjhs', 734080), '2026-12-09', False),
        (1252921, 'genetica-tema-10-1.html', 'Genética tema 10 · hemoglobinopatías', ('ehjhkwfe', 734080), '2026-12-10', False),
        (1252924, 'genetica-tema-11-1.html', 'Genética tema 11 · mitocondriales', ('hsjfd', 734080), '2026-12-10', False),
        (1252926, 'genetica-tema-12-1.html', 'Genética tema 12 · enfermedades comunes', ('hgfhajsdgf', 734080), '2026-12-10', False),
    ],
    'histologia2.1': [
        (944154, 'practicas-urinario.html', 'Prácticas de urinario (imágenes)', ('sss', 670944), '2025-01-24', False),
        (674877, 'diges-histo-i.html', 'Digestivo Histo I', ('YO', 545753), '2023-01-19', False),
    ],
    'fisio2': [
        (1025227, 'fisio-ii-junio-2024.html', 'Fisio II junio 2024', ('.', 687791), '2025-06-23', False),
        (1028652, 'teorico-fisio-ii.html', 'Teórico Fisio II junio 2025', ('x', 670944), '2025-07-01', False),
        (1043662, 'practico-fisio-ii.html', 'Práctico Fisio II junio 2025', ('s', 670944), '2025-08-20', False),
        (863213, 'fisio-tema-1-1.html', 'Fisio II tema 1', ('Titoloren', 545753), '2024-06-19', False),
        (863229, 'fisio-tema-2-2.html', 'Fisio II tema 2', ('Titoloren', 545753), '2024-06-19', False),
        (863245, 'fisio-tema-3-1.html', 'Fisio II tema 3', ('Titoloren', 545753), '2024-06-19', False),
        (1198293, 'fisio-ii-18.html', 'Cuestionario Fisio II', ('fardita', 772267), '2026-06-18', False),
        (1198138, 'fisio2-5.html', 'Test Fisio II', ('fardita', 772267), '2026-06-17', False),
        (1194094, 'preguntas-ia-fisio-ii.html', 'Preguntas IA Fisio II', ('.', 690113), '2026-06-10', True),
    ],
    'fisio': [
        (1022417, 'seminario-1-fisiologia.html', 'Seminario 1 de Fisiología', ('Marco Villanueva', 690113), '2025-06-18', False),
        (1022409, 'seminario-2-fisiologia.html', 'Seminario 2 de Fisiología', ('Marco Villanueva', 690113), '2025-06-17', False),
        (1022394, 'seminario-3-fisiologia.html', 'Seminario 3 de Fisiología', ('Marco Villanueva', 690113), '2025-06-17', False),
        (1022366, 'seminario-5-fisiologia.html', 'Seminario 5 de Fisiología', ('Marco Villanueva', 690113), '2025-06-17', False),
        (1022434, 'practicas-fisiologia-3.html', 'Prácticas de Fisiología', ('Marco Villanueva', 690113), '2025-06-18', False),
    ],
    'historia': [
        (703769, 'historia-medicina-22-23.html', 'Historia de la Medicina 22/23', ('uca', 596315), '2023-04-25', False),
        (1178001, 'historia-medicina-bloque-1-1.html', 'HM Medicina UCA 25/26 · bloque 1', ('lolpicado', 756867), '2026-05-19', False),
        (1178140, 'historia-medicina-bloque-2-1.html', 'HM Medicina UCA 25/26 · bloque 2', ('lolpicado', 756867), '2026-05-19', False),
        (1178171, 'bloque-3-historia-medicina.html', 'Historia de la Medicina Cádiz · bloque 3', ('Miguel.RM', 756950), '2026-05-19', False),
        (1178782, 'bloque-4-historia-medicina-1.html', 'Historia de la Medicina Cádiz · bloque 4', ('Miguel.RM', 756950), '2026-05-20', False),
        (1167450, 'historia-medicina-bloque-1.html', 'Historia · bloque 1 (LOLA)', ('LOLA', 769070), '2026-05-05', False),
        (1168699, 'historia-medicina-bloque-2.html', 'Historia · bloque 2 (LOLA)', ('LOLA', 769070), '2026-05-06', False),
        (1169490, 'preguntas-historia-bloque-3.html', 'Historia · bloque 3 (LOLA)', ('LOLA', 769070), '2026-05-07', False),
        (1170169, 'bloque-4-historia-medicina.html', 'Historia · bloque 4 (LOLA)', ('LOLA', 769070), '2026-05-08', False),
        (1165480, 'historia-medicina-bloque-4.html', 'Historia · bloque 4, medicina contemporánea', ('nea', 768662), '2026-05-01', False),
        (1161652, 'buenitssimo-bloque-1.html', 'Historia · «buenísimo» bloque 1', ('UYH', 767847), '2026-04-25', False),
        (1162253, 'buenitssimo-bloque-2.html', 'Historia · «buenísimo» bloque 2', ('Gianmarco', 767847), '2026-04-26', False),
        (1163283, 'buenittssimo-bloque-3.html', 'Historia · «buenísimo» bloque 3', ('Gaspar', 767847), '2026-04-28', False),
        (1184984, 'buenittsimo-bloque-4.html', 'Historia · «buenísimo» bloque 4', ('Pork;domed;omi', 767847), '2026-05-28', False),
        (1179656, 'hm-1-1.html', 'Historia de la Medicina vol. 1', ('Yo', 771951), '2026-05-21', False),
        (1179662, 'hm-vol-2.html', 'Historia de la Medicina vol. 2', ('Yo', 771951), '2026-05-21', False),
        (1179861, 'hm-3-1.html', 'Historia de la Medicina vol. 3.1', ('Yo', 771951), '2026-05-21', False),
        (1179865, 'hm-vol-3-2.html', 'Historia de la Medicina vol. 3.2', ('Yo', 771951), '2026-05-21', False),
        (1179826, 'hm-vol-4.html', 'Historia de la Medicina vol. 4', ('Yo', 771951), '2026-05-21', False),
        (1179833, 'hm-vol-5.html', 'Historia de la Medicina vol. 5', ('Yo', 771951), '2026-05-21', False),
        (1179836, 'hist-med-vol-6.html', 'Historia de la Medicina vol. 6', ('Yo', 771951), '2026-05-21', False),
    ],
    'anatomia2': [
        (878421, 'anatomia-ii-38.html', 'Anatomía II · todo tronco hasta pulmón', ('ssstm', 670944), '2024-08-18', False),
        (1119992, 'repaso-preguntas-1.html', 'Preguntas de repaso Anatomía II UCA', ('LOLPICADO', 756867), '2026-01-26', False),
    ],
    'histoesp2': [
        (999354, 'trabajos-histo-2-curso-24-25.html', 'Preguntas de los trabajos de Histo II 24/25', ('medicina uca', 719750), '2025-05-17', False),
        (848807, 'preguntas-trabajos-histo-ii-2023-2024.html', 'Preguntas de los trabajos de Histo II 23/24', ('Anónimo', 656486), '2024-05-27', False),
    ],
    'bioquimica': [
        (971344, 'bioquimica-medica-2.html', 'Bioquímica Médica 1.º UCA', ('CEBALLOS', 693484), '2025-03-22', False),
    ],
    'histoemb': [
        (1197738, 'cuestionario-histologia-general.html', 'Histología general (cuestionario)', ('Yo siempkre', 771951), '2026-06-17', False),
        (1192899, 'cuestionario-histologia-embriologia.html', 'Test de histología y embriología', ('.', 762936), '2026-06-08', False),
        (1192891, 'cuestionario-histologia-1.html', 'Test de histología de primero', ('.', 762936), '2026-06-08', False),
        (1192890, 'cuestionario-embriologia-e-histologia-general-grado-medicina.html', 'Test de embriología e histología general', ('.', 762936), '2026-06-08', False),
        (1197735, 'cuestionario-histologia-anatomia-sistema-circulatorio-linfoide-digestivo.html', 'Histología parte 1 · circulatorio, linfoide y digestivo', ('Yo siempre', 771951), '2026-06-17', False),
    ],
    'anatomia1': [
        (546241, 'anatomia-vivero-msuperior.html', 'Miembro superior y examen de febrero 2021', ('Adriana Valverde Benitez', 523590), '2021-06-13', False),
        (546240, 'miembro-inferior-vivero.html', 'Miembro inferior (2021)', ('maria y adriana', 523555), '2021-06-13', False),
        (1195236, 'cuestionario-anatomia-humana-extremidades-superiores.html', 'Extremidades superiores (2026)', ('Homgryj', 771951), '2026-06-12', False),
        (1195238, 'hola-68.html', 'Anatomía I · bloque 2 (2026)', ('Hola', 771951), '2026-06-12', False),
        (1195239, 'hola-71.html', 'Anatomía I · bloque 3 (2026)', ('Hola', 771951), '2026-06-12', False),
        (1195240, 'hola-74.html', 'Anatomía I · bloque 4 (2026)', ('Hola', 771951), '2026-06-12', False),
        (1195241, 'hola-75.html', 'Anatomía I · bloque 5 (2026)', ('Hola', 771951), '2026-06-12', False),
    ],
    'bioestadistica': [
        (581868, 'bioestadistica-13.html', 'Bioestadística (2022)', ('anónimo', 546969), '2022-01-13', False),
    ],
    'comunicacion': [
        (625487, 'comunicacion-medica-2020.html', 'Comunicación médica 2020', ('Trapimed', 565705), '2022-06-13', False),
        (625782, 'comunicacion-medica-bateria.html', 'Comunicación médica · examen', ('trapimed', 565705), '2022-06-14', False),
    ],
    'dermatologia': [
        (728285, 'dermatologia-31.html', 'Dermatología UCA (2023)', ('Ángela', 586939), '2023-06-16', False),
        (1198423, 'derma-junio-22.html', 'Dermatología · examen de junio 2022', ('Antomz', 660298), '2026-06-18', False),
        (1198447, 'derma-junio-24-no-estan-junio-22.html', 'Dermatología · junio 2024 (las que no estaban en 2022)', ('anto', 660298), '2026-06-18', False),
        (1197301, 'derma-global.html', 'Dermatología · Kahoot de repaso', ('anto', 660298), '2026-06-16', False),
        (1197185, 'derma-inflamatorio.html', 'Dermatología · inflamatorias', ('anto', 660298), '2026-06-16', False),
        (1197043, 'derma-ets.html', 'Dermatología · ETS', ('anto', 660298), '2026-06-15', False),
        (1196459, 'derma-infecciosas.html', 'Dermatología · infecciosas (Kahoot)', ('anto', 660298), '2026-06-14', False),
        (1195932, 'derma-tumores.html', 'Dermatología · tumores (Kahoot)', ('anto', 660298), '2026-06-13', False),
    ],
    'trauma': [
        (667495, 'trauma-desde-final.html', 'Traumatología · banco completo (2022)', ('Ancaba', 586939), '2022-12-31', False),
        (1073636, 'imagenes-trauma.html', 'Traumatología · imágenes (última clase de Pepe, 2025)', ('CHELI Y PEPE', 687791), '2025-11-05', False),
        (1055012, 'tema-1-trauma.html', 'Traumatología · Kahoot de Pepe, tema 1 (2025)', ('CHELI Y PEPE', 687791), '2025-09-26', False),
        (1054995, 'tema-2-trauma.html', 'Traumatología · Kahoot de Pepe, tema 2 (2025)', ('CHELI Y PEPE', 687791), '2025-09-26', False),
        (1055007, 'tema-3-trauma.html', 'Traumatología · Kahoot de Pepe, tema 3 (2025)', ('CHELI Y PEPE', 687791), '2025-09-26', False),
        (1056871, 'tema-4-trauma.html', 'Traumatología · Kahoot de Pepe, tema 4 (2025)', ('CHELI Y PEPE', 687791), '2025-10-01', False),
        (1056931, 'tema-5-trauma.html', 'Traumatología · Kahoot de Pepe, tema 5 (2025)', ('CHELI Y PEPE', 687791), '2025-10-01', False),
        (1060617, 'tema-7-truma-tumores.html', 'Traumatología · Kahoot de Pepe, tema 7 (2025)', ('CHELI Y PEPE', 687791), '2025-10-10', False),
        (1060254, 'tema-10-trauma.html', 'Traumatología · Kahoot de Pepe, tema 10 (2025)', ('CHELI Y PEPE', 687791), '2025-10-09', False),
        (1060504, 'tema-13-trauma.html', 'Traumatología · Kahoot de Pepe, tema 13 (2025)', ('CHELI Y PEPE', 687791), '2025-10-10', False),
        (1060614, 'tema-14-trauma.html', 'Traumatología · Kahoot de Pepe, tema 14 (2025)', ('CHELI Y PEPE', 687791), '2025-10-10', False),
        (1060620, 'tema-15-trauma.html', 'Traumatología · Kahoot de Pepe, tema 15 (2025)', ('CHELI Y PEPE', 687791), '2025-10-10', False),
        (1065750, 'tema-19-trauma.html', 'Traumatología · Kahoot de Pepe, tema 19 (2025)', ('CHELI Y PEPE', 687791), '2025-10-21', False),
        (1067380, 'tema-22-trauma.html', 'Traumatología · Kahoot de Pepe, tema 22 (2025)', ('CHELI Y PEPE', 687791), '2025-10-24', False),
        (1065764, 'tema-23-trauma.html', 'Traumatología · Kahoot de Pepe, tema 23 (2025)', ('CHELI Y PEPE', 687791), '2025-10-21', False),
        (1067396, 'tema-25-trauma.html', 'Traumatología · Kahoot de Pepe, tema 25 (2025)', ('CHELI Y PEPE', 687791), '2025-10-24', False),
        (1069522, 'tema-26-trauma.html', 'Traumatología · Kahoot de Pepe, tema 26 (2025)', ('CHELI Y PEPE', 687791), '2025-10-28', False),
        (1069531, 'tema-27-trauma.html', 'Traumatología · Kahoot de Pepe, tema 27 (2025)', ('CHELI Y PEPE', 687791), '2025-10-28', False),
        (1070738, 'tema-28-trauma.html', 'Traumatología · Kahoot de Pepe, tema 28 (2025)', ('CHELI Y PEPE', 687791), '2025-10-30', False),
        (1072491, 'tema-29-trauma.html', 'Traumatología · Kahoot de Pepe, tema 29 (2025)', ('CHELI Y PEPE', 687791), '2025-11-03', False),
        (1073588, 'tema-32-trauma.html', 'Traumatología · Kahoot de Pepe, tema 32 (2025)', ('CHELI Y PEPE', 687791), '2025-11-05', False),
        (1073603, 'tema-33-trauma.html', 'Traumatología · Kahoot de Pepe, tema 33 (2025)', ('CHELI Y PEPE', 687791), '2025-11-05', False),
        (1073613, 'tema-34-35-trauma.html', 'Traumatología · Kahoot de Pepe, tema 34-35 (2025)', ('CHELI Y PEPE', 687791), '2025-11-05', False),
    ],
    'infecciosas': [
        (1024192, '701792.html', 'Infecciosas, autoinmunes y aparato locomotor («preguntas EIA», 2025)', ('medicina', 719750), '2025-06-21', False),
    ],
    'anestesia': [
        (862054, 'anestesia-8.html', 'Anestesia 1 (2024)', ('Titoloren', 545753), '2024-06-17', False),
        (862070, 'anestesia-2-1.html', 'Anestesia 2 (2024)', ('Titoloren', 545753), '2024-06-17', False),
        (862166, 'anestesia-3-1.html', 'Anestesia 3 (2024)', ('Titoloren', 545753), '2024-06-17', False),
    ],
    'preventiva': [
        (1026592, 'preventiva-8.html', 'Preventiva 2025', ('Picheli', 687791), '2025-06-26', False),
        (1046895, 'preven-22.html', 'Test de preventiva (2025) · 1', ('Pepe', 736234), '2025-09-01', False),
        (1046908, 'preven-23.html', 'Test de preventiva (2025) · 2', ('Pepe', 736234), '2025-09-01', False),
    ],
    'radiologia': [
        (951392, 'radio-enero-2025.html', 'Radiología · examen de enero 2025', ('Anónimo', 659024), '2025-02-06', False),
        (1123153, 'recopilatorio-radio.html', 'Radiología · enero 2023 y enero 2024', ('MEDICINA UCA', 719750), '2026-01-31', False),
        (1196245, '2-parcial-radio.html', 'Radiología · 2.º parcial, junio 2021 y junio 2023', ('medicinauca', 719750), '2026-06-14', False),
        (945438, 'radio-parcial-23.html', 'Radiología · parcial 2023', ('anto', 687791), '2025-01-27', False),
    ],
    'microbiologia': [
        (1244682, 'bloque-1-micro-ia.html', 'Microbiología · temas 1-6', ('.', 690113), '2026-11-22', True),
        (1244683, 'bloque-2-micro-ia.html', 'Microbiología · temas 7-10', ('.', 690113), '2026-11-22', True),
        (1244616, 'bloque-3-micro-ia.html', 'Microbiología · grampositivos', ('.', 690113), '2026-11-22', True),
        (1244688, 'bloque-3-micro-ia-1.html', 'Microbiología · temas 11-14', ('.', 690113), '2026-11-22', True),
        (1244697, 'bloque-4-micro-ia.html', 'Microbiología · temas 15-21', ('.', 690113), '2026-11-22', True),
        (1244701, 'bloque-5-micro-ia.html', 'Microbiología · temas 22 y 23', ('.', 690113), '2026-11-22', True),
        (1244707, 'bloque-6-micro-ia.html', 'Microbiología · temas 24-27', ('.', 690113), '2026-11-22', True),
    ],
    'farmacologia': [
        (1244917, 'bloque-1-farma-ia.html', 'Farmacología · temas 1-11', ('.', 690113), '2026-11-22', True),
        (1244920, 'bloque-2-farma-ia.html', 'Farmacología · temas 12-14', ('.', 690113), '2026-11-22', True),
        (1244922, 'bloque-3-farma-ia.html', 'Farmacología · temas 15-17', ('.', 690113), '2026-11-22', True),
        (1244923, 'bloque-4-farma-ia.html', 'Farmacología · temas 18 y 19', ('.', 690113), '2026-11-22', True),
        (1244924, 'bloque-5-farma-ia.html', 'Farmacología · temas 20-27', ('.', 690113), '2026-11-22', True),
    ],
    'farmclin': [
        (1226909, 'tema-1-farma-clinica.html', 'Farmacología clínica · preguntas (2026)', ('Yo', 687791), '2026-10-02', False),
    ],
    'neurologia': [
        (1220192, 'neuro-sep-2025.html', 'Neurología · septiembre 2025', ('yo', 687791), '2026-09-07', False),
        (1216124, 'neuro-2026-1.html', 'Neurología · examen 2026', ('.', 687791), '2026-08-19', False),
        (946026, 'neuro-1-parcial-recap.html', 'Neurología · 1.er parcial, recopilatorio', ('ALEJANDRO', 687791), '2025-01-28', False),
        (1184880, 'palabras-raras-neuro.html', 'Neurología · palabras raras', ('anto', 660298), '2026-05-28', False),
    ],
    'orl': [
        (1125455, 'orl-enero-2026.html', 'ORL · enero 2026', ('YO', 687791), '2026-02-04', False),
        (1125255, 'orl-febrero-2024.html', 'ORL · febrero 2024', ('CHELI', 687791), '2026-02-04', False),
        (1125235, 'orl-junio-2025.html', 'ORL · junio 2025', ('CHELI', 687791), '2026-02-04', False),
        (1124928, 'orl-enero-2025.html', 'ORL · enero 2025', ('cheli', 687791), '2026-02-03', False),
    ],
    'cardiocirc': [
        (1219781, 'cardio-junio-26.html', 'Cardiología · examen de junio 2026', ('anto', 660298), '2026-09-05', False),
        (1219389, 'cardio-septiembre-25.html', 'Cardiología · septiembre 2025', ('anto', 660298), '2026-09-03', False),
        (1219600, 'batiburrillo-cardio.html', 'Cardiología · preguntas de varios exámenes', ('anto', 660298), '2026-09-04', False),
        (1219114, 'sca-scasest.html', 'Cardiología · tema 13, SCASEST', ('anto', 660298), '2026-09-02', False),
        (1220321, 'preguntas-scasest-scacest.html', 'Cardiología · SCASEST y SCACEST de otros exámenes', ('anto', 660298), '2026-09-08', False),
        (1191637, 'cardio-insuficiencia-cardiaca.html', 'Cardiología · insuficiencia cardiaca', ('anto', 660298), '2026-06-07', False),
        (1191635, 'cardio-hipertension.html', 'Cardiología · HTA', ('anto', 660298), '2026-06-07', False),
        (1188893, 'cardio-cardiopatias-congenitas-tumores.html', 'Cardiología · congénitas y tumores', ('Antomz', 660298), '2026-06-03', False),
        (1188387, 'cardio-sca-scasest.html', 'Cardiología · SCA sin elevación del ST', ('anto', 660298), '2026-06-02', False),
        (1188329, 'cardio-pericardio.html', 'Cardiología · pericardio', ('anto', 660298), '2026-06-02', False),
        (1186906, 'cardio-miocardiopatias-1.html', 'Cardiología · miocardiopatías', ('anto', 660298), '2026-05-31', False),
    ],
    'respiratorio': [
        (1195920, 'cirugia-respiratorio.html', 'Cirugía torácica · preguntas de otros años', ('anto', 660298), '2026-06-13', False),
    ],
    'endocrino': [
        (1196260, 'endocrino-cirugia.html', 'Endocrino · cirugía endocrina', ('anto', 660298), '2026-06-14', False),
        (1196111, 'endocrino-rebujito.html', 'Endocrino · preguntas sueltas', ('anto', 660298), '2026-06-13', False),
        (1195880, 'endocrino-desnutricion.html', 'Endocrino · desnutrición', ('anto', 660298), '2026-06-13', False),
        (1195867, 'endocrino-hipoglucemia.html', 'Endocrino · hipoglucemia', ('anto', 660298), '2026-06-13', False),
        (1195862, 'endocrino-lipidos.html', 'Endocrino · lípidos', ('anto', 660298), '2026-06-13', False),
        (1195755, 'endocrino-gonadas-transexuales.html', 'Endocrino · gónadas', ('anto', 660298), '2026-06-12', False),
        (1195127, 'endocrino-obesidad.html', 'Endocrino · obesidad y bariátrica', ('anto', 660298), '2026-06-11', False),
        (1195000, 'endocrino-calcio.html', 'Endocrino · metabolismo del calcio', ('anto', 660298), '2026-06-11', False),
        (1194582, 'endocrino-tiroides-1.html', 'Endocrino · tiroides', ('anto', 660298), '2026-06-10', False),
        (1193740, 'endocrino-nem-tne-sd-poliglandulares.html', 'Endocrino · NEM, TNE y poliglandulares', ('anto', 660298), '2026-06-09', False),
        (1193525, 'endocrino-glandula-adrenal.html', 'Endocrino · glándula adrenal', ('anto', 660298), '2026-06-09', False),
        (1191732, 'endocrino-diabetes.html', 'Endocrino · diabetes', ('anto', 660298), '2026-06-07', False),
    ],
    'oftalmologia': [
        (1181871, 'oftalmo-17-18.html', 'Oftalmología · temas 17 y 18', ('anto', 660298), '2026-05-24', False),
        (1182645, 'oftalmo-19-20.html', 'Oftalmología · temas 19 y 20', ('anto', 660298), '2026-05-25', False),
        (1183717, 'oftalmo-21-22.html', 'Oftalmología · temas 21 y 22', ('anto', 660298), '2026-05-26', False),
        (1184598, 'oftalmo-23-24.html', 'Oftalmología · temas 23 y 24', ('anto', 660298), '2026-05-27', False),
        (1185720, 'oftalmo-25-26.html', 'Oftalmología · temas 25 y 26', ('anto', 660298), '2026-05-29', False),
        (1186778, 'oftalmo-27-28.html', 'Oftalmología · temas 27 y 28', ('anto', 660298), '2026-05-31', False),
        (1188445, 'oftalmo-29-30.html', 'Oftalmología · temas 29 y 30', ('anto', 660298), '2026-06-02', False),
    ],
    'nefrouro': [
        (1184453, 'nefro-preguntas-varias.html', 'Nefrología · preguntas varias', ('anto', 660298), '2026-05-27', False),
        (1183410, 'nefro-microangiopatia.html', 'Nefrología · microangiopatía', ('anto', 660298), '2026-05-26', False),
        (1182504, 'nefro-enf-vasculares-renales.html', 'Nefrología · enfermedades vasculares renales', ('anto', 660298), '2026-05-25', False),
        (1181841, 'nefro-hta-rinon.html', 'Nefrología · HTA y riñón', ('anto', 660298), '2026-05-24', False),
        (1182609, 'uro-preguntas-clasificar.html', 'Urología · preguntas sin clasificar', ('anto', 660298), '2026-05-25', False),
    ],
}
# Revisión a mano (16-12-2026). Además, en cada test se apartan solas las fichas de dos opciones que no son V/F.
EXCLUIR = {
    1196245: {100},       # la foto es el examen impreso con la opción marcada en amarillo
    1198447: {13},        # la foto lleva escritas a mano las respuestas («Chancroide», «liquen plano»…)
    1197301: {53},        # enunciado «xd» con foto de broma
    728285: {51, 64, 78},  # la foto rotula el diagnóstico («Dermatitis seborreica», «Dermatitis atópica infantil»)
    1186906: {1},         # la foto rotula «VI dilatado» y la respuesta es la miocardiopatía dilatada
}
SIN_NOTA = {1197301: {49}}  # nota de broma sobre la foto («que mal rollo da…»); la clave vale


def existe(clave):
    return os.path.exists(os.path.join(RAIZ, "plataforma_%s.html" % clave))


def main():
    a = [x for x in sys.argv[1:] if not x.startswith("--") and not (sys.argv.index(x) > 0 and sys.argv[sys.argv.index(x) - 1] == "--solo")]
    if len(a) != 1: raise SystemExit(__doc__)
    origen, seco = a[0], "--seco" in sys.argv
    solo = set(sys.argv[sys.argv.index("--solo") + 1].split(",")) if "--solo" in sys.argv else None
    excl = {k: set(v) for k, v in EXCLUIR.items()}
    for ts in T.values():
        for t in ts: excl.setdefault(t[0], set()).update(dos_opciones(origen, t[0]))
    S["EXCLUIR"], S["SIN_NOTA"] = excl, SIN_NOTA
    ruta_inf = os.path.join(origen, "informe_carga%s.json" % ("_" + "_".join(sorted(solo)) if solo else ""))
    informe = json.load(open(ruta_inf)) if os.path.exists(ruta_inf) else {}
    for clave in T:
        if solo and clave not in solo: continue
        nueva = clave in NUEVAS
        if nueva and existe(clave) and not seco:
            raise SystemExit("ya existe plataforma_%s.html (no se pisa)" % clave)
        if not nueva and not existe(clave):
            raise SystemExit("falta plataforma_%s.html" % clave)
        cot = S["Cotejo"]()
        antes = 0
        for c in ([clave] if not nueva else []) + HERMANAS.get(clave, []):
            if existe(c):
                for x in S["plataforma"](c):
                    cot.add(x["q"], x.get("options", []))
                    antes += c == clave
        tests = sorted(T[clave], key=lambda t: t[5])  # los [IA] detrás
        print("%s (%d antes)" % (clave, antes))
        por_test = {}
        bs = S["bancos"](clave, tests, origen, cot, por_test, seco)
        n = sum(len(t) for _, t in bs)
        informe[clave] = {"antes": antes, "cargadas": n, "tests": por_test}
        if seco or not n: continue
        with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False, encoding="utf-8") as f:
            if not nueva:
                json.dump({"bancos": [{"banco": b, "preguntas": t} for b, t in bs]}, f, ensure_ascii=False)
            else:
                qs = []
                for b, t in bs:
                    for p in t: p["topicBase"] = b; p["id"] = len(qs) + 1; qs.append(p)
                json.dump(qs, f, ensure_ascii=False)
            tmp = f.name
        if not nueva:
            subprocess.run([sys.executable, os.path.join(RAIZ, "tools", "imi_cargar_nuevas.py"),
                            os.path.join(RAIZ, "plataforma_%s.html" % clave), tmp], check=True)
        else:
            subprocess.run([sys.executable, os.path.join(RAIZ, "tools", "crear_plataforma.py"), clave,
                            NUEVAS[clave][0], NUEVAS[clave][1], tmp], check=True)
        os.unlink(tmp)
    if not seco:
        json.dump(informe, open(ruta_inf, "w"), ensure_ascii=False, indent=1)
    print("TOTAL", sum(v["cargadas"] for k, v in informe.items() if not solo or k in solo))


main()
