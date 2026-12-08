/* ==========================================================================
   TIZA.IA — DATOS BASE Y CONFIGURACIÓN DE ROLES (RBAC)
   ========================================================================== */
(function (global) {
  'use strict';

  const LEGAL_TEMPLATES = [
    {
      id: 'disciplinario',
      category: 'Derecho Educativo & Convivencia Escolar',
      title: 'Proceso Disciplinario Estudiantil (Apertura, Pliego de Cargos y Resolución)',
      desc: 'Expediente formal formativo, preventivo y correctivo conforme a la Ley 115/1994, Ley 1098/2006 y Ley 1620/2013.',
      prompt: 'Necesito estructurar la apertura de un proceso disciplinario estudiantil garantizando el debido proceso (Art. 29 C.P.), el Manual de Convivencia y la Ley 1620 de 2013.',
      docTitle: 'AUTO DE APERTURA — PROCESO DE CONVIVENCIA Y DEBIDO PROCESO ESCOLAR',
      docNorms: 'Ley 115 de 1994 (Art. 87), Ley 1098 de 2006 (Art. 26 y 44), Ley 1620 de 2013 y Decreto 1075 de 2015.'
    },
    {
      id: 'resolucion-rectoral',
      category: 'Actos Administrativos & Rectoría',
      title: 'Resolución Rectoral Institucional (Calendario, Comités o Adopción Normativa)',
      desc: 'Acto administrativo formal expedido por rectoría conforme al Decreto 1075 de 2015 y facultades del Consejo Directivo.',
      prompt: 'Redacte una Resolución Rectoral para conformar o actualizar el Comité Escolar de Convivencia según el Decreto 1075 de 2015.',
      docTitle: 'RESOLUCIÓN RECTORAL No. 042 DE 2026',
      docNorms: 'Ley 115 de 1994 (Art. 142-144), Ley 715 de 2001 (Art. 10) y Decreto 1075 de 2015.'
    },
    {
      id: 'acta-comite',
      category: 'Convivencia Escolar — Ley 1620',
      title: 'Acta del Comité Escolar de Convivencia (Ruta de Atención Integral)',
      desc: 'Registro confidencial de sesión para situaciones Tipo I, II y III con protección de identidad de menores.',
      prompt: 'Genere un modelo de Acta del Comité Escolar de Convivencia para activar la Ruta de Atención Integral ante una situación Tipo II.',
      docTitle: 'ACTA DE SESIÓN EXTRAORDINARIA — COMITÉ ESCOLAR DE CONVIVENCIA',
      docNorms: 'Ley 1620 de 2013 (Art. 12-13, 29-31), Decreto 1965 de 2013 y Ley 1581 de 2012.'
    },
    {
      id: 'derecho-peticion',
      category: 'Gestión Directiva & Atención a Padres',
      title: 'Respuesta a Derecho de Petición Educativo',
      desc: 'Contestación oportuna dentro de los 15 días hábiles conforme a la Ley 1755 de 2015 y el Art. 23 de la Constitución.',
      prompt: 'Necesito responder un derecho de petición de un acudiente solicitando copia de actas y revisión de evaluación académica.',
      docTitle: 'RESPUESTA FORMAL A DERECHO DE PETICIÓN',
      docNorms: 'Artículo 23 C.P., Ley 1755 de 2015 (Términos y reserva legal) y Ley 1581 de 2012.'
    },
    {
      id: 'habeas-data',
      category: 'Protección de Datos & Menores',
      title: 'Autorización de Tratamiento de Datos de Menores y Soporte Probatorio',
      desc: 'Cláusula especial de interés superior del menor y confidencialidad conforme a la Ley 1581 de 2012 y Decreto 1377 de 2013.',
      prompt: 'Redacte un formato de autorización y confidencialidad para tratamiento de datos sensibles de estudiantes menores de edad.',
      docTitle: 'AUTORIZACIÓN ESPECIAL — PROTECCIÓN DE DATOS DE MENORES DE EDAD',
      docNorms: 'Ley 1581 de 2012 (Art. 7), Decreto 1377 de 2013 (Art. 12) y Sentencia C-748 de 2011.'
    }
  ];

  const DEFAULT_CONVERSATIONS = [
    {
      id: 'c1',
      group: 'Últimos 7 días',
      dateLabel: '26 de nov',
      title: 'Situación Tipo II — Convivencia',
      messages: [
        {
          role: 'user',
          text: '¿Qué pasos exige la Ley 1620 de 2013 antes de imponer una acción pedagógica por situación Tipo II?',
          time: '26 de nov · 10:15 a.m.'
        },
        {
          role: 'assistant',
          text: 'De acuerdo con el Decreto 1075 de 2015 (Art. 2.3.5.4.2.9), ante una situación Tipo II la institución debe: 1) Brindar atención inmediata en salud física/mental si aplica, 2) Remitir a las autoridades administrativas si se requiere restablecimiento de derechos, 3) Adoptar medidas de protección para los involucrados dejando constancia escrita, y 4) Informar de manera inmediata a los padres o acudientes garantizando el debido proceso (Art. 29 C.P.).',
          docId: 'acta-comite',
          time: '26 de nov · 10:15 a.m.'
        }
      ]
    },
    { id: 'c2', group: 'Últimos 7 días', dateLabel: '26 de nov', title: 'Revisión Manual de Convivencia', messages: [] },
    { id: 'c3', group: 'Últimos 7 días', dateLabel: '24 de nov', title: 'Derecho de petición matrícula', messages: [] },
    { id: 'c4', group: 'Anteriores', dateLabel: '17 de nov', title: 'Resolución Consejo Directivo', messages: [] },
    { id: 'c5', group: 'Anteriores', dateLabel: '11 de nov', title: 'Ruta de atención ciberacoso', messages: [] },
    { id: 'c6', group: 'Anteriores', dateLabel: '4 de nov', title: 'Protección de datos menores', messages: [] }
  ];

  const ROLE_CONFIG = {
    rector: { label: 'Rector/a', initials: 'RE', canGenerateResolution: true, hint: 'Acceso completo a Resoluciones Rectorales y motor RAG.' },
    coordinador: { label: 'Coordinador/a Académico/a', initials: 'CA', canGenerateResolution: true, hint: 'Acceso a Actas de Convivencia, Procesos Formativos y RAG.' },
    directiva: { label: 'Directivo/a', initials: 'DI', canGenerateResolution: true, hint: 'Acceso a Derechos de Petición, Actos Administrativos y RAG.' },
    docente: { label: 'Docente', initials: 'DO', canGenerateResolution: false, hint: 'Consultas de aula y Ruta de Atención Ley 1620 (sin firma rectoral).' }
  };

  global.TizaData = {
    LEGAL_TEMPLATES,
    DEFAULT_CONVERSATIONS,
    ROLE_CONFIG
  };
})(window);
