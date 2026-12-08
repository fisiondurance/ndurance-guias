/**
 * Resultado de la calculadora de bidon y gel casero como HTML: resumen, ingredientes en
 * filas con su medida casera, tablas del gel, pasos y avisos. Funciones puras: reciben el
 * resultado del motor y el estado de la pantalla y devuelven texto.
 *
 * Spec: docs/specs/2026-10-03-calculadora-bidon-gel-brand-html.md
 */
(function (global) {
  'use strict';

  const enNode = typeof module !== 'undefined' && module.exports;
  const bidon = enNode ? require('./calc-bidon.js') : global.NduranceBidon;
  const p = enNode ? require('./presentacion.js') : global.NdurancePresentacion;
  const { cifra } = p;

  const NIVEL_TEXTO = Object.freeze({
    suave: 'suave', estandar: 'estándar', cargado: 'cargado', muy_concentrado: 'muy concentrado',
  });
  const AVISO_CONCENTRADO = 'Bidón muy concentrado: puede causar molestias digestivas. Añade más agua o reparte la ingesta en tomas más pequeñas.';
  const AVISO_DENSO = 'Gel muy denso: cuesta disolver y tomar. Prueba con más agua o reparte la toma.';
  // Los cuartos de cucharada son mas gruesos que el gramo: la medida casera no sustituye a la bascula.
  const BASCULA = 'Las medidas caseras son orientativas: la báscula manda.';
  const CIERRE_GEL = 'Este gel es concentrado: tómalo con agua y pruébalo en entrenamientos antes de la competición. El softflask no sustituye la hidratación: bebe agua aparte según tu pauta. Prepáralo el día de uso; sin conservantes no aguanta.';

  // Cierre de la version publica: quien llega desde redes no tiene pauta que mandar
  // (spec 2026-11-26-bidon-gel-web-y-publica.md, postura de Mario sobre el intestino entrenado).
  const CIERRE_PUBLICO = 'Pruébalo antes en entrenamientos. El intestino también se entrena: no tomes por primera vez una cantidad alta el día de la competición.';
  // Phosphor «flask», peso regular: copia de brand_html/assets/iconos/flask.svg (nota con icono, seccion 10).
  const ICONO_CIERRE = '<svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="currentColor"><path d="M221.69,199.77,160,96.92V40h8a8,8,0,0,0,0-16H88a8,8,0,0,0,0,16h8V96.92L34.31,199.77A16,16,0,0,0,48,224H208a16,16,0,0,0,13.72-24.23ZM110.86,103.25A7.93,7.93,0,0,0,112,99.14V40h32V99.14a7.93,7.93,0,0,0,1.14,4.11L183.36,167c-12,2.37-29.07,1.37-51.75-10.11-15.91-8.05-31.05-12.32-45.22-12.81ZM48,208l28.54-47.58c14.25-1.74,30.31,1.85,47.82,10.72,19,9.61,35,12.88,48,12.88a69.89,69.89,0,0,0,19.55-2.7L208,208Z"/></svg>';

  function cierreBidon(modo, publica = false) {
    if (publica) return CIERRE_PUBLICO;
    return modo === 'cantidad'
      ? 'La pauta manda: mantén los gramos de CHO indicados. Consúltalo con tu nutricionista si cambias el volumen de líquido, el sodio o la concentración.'
      : 'Prueba siempre la tolerancia en entrenamientos, nunca en competición.';
  }

  /**
   * Lo que hay que pesar, con las cifras ya redondeadas: las mismas en las filas, en los
   * pasos y en la ficha. Con varios bidones, `tanda` redondea el total exacto.
   */
  function ingredientes(resultado, e) {
    const n = resultado.nBidones > 1 ? resultado.nBidones : 0;
    const fila = (tipo, nombre, gramos, casera, extra) => ({
      tipo, nombre, gramos: cifra(gramos, tipo), casera, extra, tanda: n ? cifra(gramos * n, tipo) : '',
    });
    const filas = [];
    if (resultado.comercial) {
      const { producto, gramos } = resultado.comercial;
      filas.push(fila('fuente', producto.nombre, gramos, '', `${producto.marca} · Mezcla comercial`));
    } else [[e.f1, resultado.fuenteA.producto], [e.f2, resultado.fuenteB.producto]].forEach(([id, gramos]) => {
      if (!(gramos > 0)) return;
      const fuente = bidon.fuentePorId(id);
      filas.push(fila('fuente', fuente.nombre, gramos, p.medidaFuente(fuente, gramos), ''));
    });
    if (resultado.sodio.sal > 0) {
      const sodio = `${cifra(resultado.sodio.pendiente, 'mg')} mg de sodio`;
      filas.push(fila('sal', resultado.comercial ? 'Sal adicional' : 'Sal', resultado.sodio.sal, p.medidaSal(resultado.sodio.sal), sodio));
    }
    // Lo que se redondea a 0 no se pesa: ni fila ni "Añade 0 g".
    return filas.filter((f) => f.gramos !== '0');
  }

  function htmlIngredientes(filas, nBidones, conNota = true) {
    if (!filas.length) return '<p class="calc-vacio">Solo agua: no hay nada que pesar.</p>';
    const items = filas.map((f) => {
      const tanda = f.tanda ? `Para ${nBidones} bidones: ${f.tanda} g` : '';
      const detalle = [f.extra, f.casera, tanda].filter(Boolean).join(' · ');
      return '<li><span class="calc-ing-nombre">' + f.nombre +
        (detalle ? `<span class="calc-ing-detalle">${detalle}</span>` : '') +
        `</span><span class="calc-ing-gramos">${f.gramos} g</span></li>`;
    }).join('');
    return `<ul class="calc-ingredientes">${items}</ul>` +
      (conNota ? `<p class="calc-nota">${BASCULA}</p>` : '');
  }

  // Reparto entre fuentes de hidratos: la sal se presenta fuera del bidón.
  // Proporciones del peso que realmente se pide pesar, no de CHO ni de volumen.
  // Se lee la cifra de cocina ya redondeada (incluida la coma decimal española).
  function capasIngredientes(filas) {
    filas = filas.filter((f) => f.tipo === 'fuente');
    const pesos = filas.map((f) => Number(f.gramos.replace(/\./g, '').replace(',', '.')));
    const total = pesos.reduce((suma, peso) => suma + peso, 0);
    if (!(total > 0) || !Number.isFinite(total)) return [];
    return filas.map((f, i) => ({
      fraccion: pesos[i] / total,
      clase: `calc-mezcla-fuente-${i}`,
    }));
  }

  function htmlMezclaIngredientes(filas, nBidones, recipiente = 'bidon') {
    if (!filas.length) return htmlIngredientes(filas, nBidones);
    const fuentes = filas.filter((f) => f.tipo === 'fuente');
    const sal = filas.filter((f) => f.tipo === 'sal');
    const capas = capasIngredientes(filas);
    const bandas = capas.map((c) =>
      `<span class="calc-mezcla-capa ${c.clase}" style="height:${c.fraccion * 100}%"></span>`
    ).join('');
    // Las filas conservan su estructura, cifras, detalles y lectura accesible.
    // Las marcas enlazan visualmente cada fila con su franja, sin duplicar datos.
    let i = 0;
    const ingredientesHtml = fuentes.length ? htmlIngredientes(fuentes, nBidones, false).replace(/<li>/g, () =>
      `<li class="${capas[i++].clase}">`
    ) : '';
    const foto = recipiente === 'gel'
      ? '<img src="img/softflask-base.png" alt="">'
      : '<img src="img/bidon-base.png" alt="" width="887" height="1774">';
    const hidratosHtml = fuentes.length ? '<div class="calc-mezcla">' +
      `<div class="calc-mezcla-foto${recipiente === 'gel' ? ' calc-mezcla-foto-softflask' : ''}" aria-hidden="true">` + foto +
      `<div class="calc-mezcla-capas">${bandas}</div></div>` +
      `<div class="calc-mezcla-ingredientes">${ingredientesHtml}</div></div>` : '';
    const salHtml = sal.length ? '<div class="calc-mezcla calc-mezcla-sal-fila">' +
      '<div class="calc-mezcla-salero" aria-hidden="true"><img src="img/salero.png" alt=""></div>' +
      `<div class="calc-mezcla-ingredientes">${htmlIngredientes(sal, nBidones, false)}</div></div>` : '';
    return '<div class="calc-mezcla-receta">' + hidratosHtml + salHtml +
      `<p class="calc-nota">${BASCULA}</p>` +
      (fuentes.length ? '<p class="calc-mezcla-ayuda">Franjas según el peso de los ingredientes con hidratos, no el nivel de llenado. Pesa con báscula.</p>' : '') + '</div>';
  }

  const titulo = (texto) => `<h2 class="calc-titulo" tabindex="-1">${texto}</h2>`;
  // Caja neutra con filete magenta; `ambar` es para lo que pide cuidado. El cierre va como nota.
  const aviso = (texto, ambar = false) => `<div class="aviso${ambar ? ' aviso-ambar' : ''}"><p>${texto}</p></div>`;
  const cierre = (texto) => `<p class="nota calc-cierre">${ICONO_CIERRE}<span>${texto}</span></p>`;
  const lista = (pasos) => `<ol class="calc-pasos">${pasos.map((paso) => `<li>${paso}</li>`).join('')}</ol>`;

  function pasosBidon(filas, ml) {
    const sal = filas.find((f) => f.tipo === 'sal');
    return [
      'Agua hasta la mitad del bidón.',
      ...filas.filter((f) => f.tipo === 'fuente').map((f) => `Añade ${f.gramos} g de ${f.nombre}.`),
      sal ? `Añade ${sal.gramos} g de sal.` : 'No añadas sal: el sodio ya está cubierto o no está pautado.',
      'Agita fuerte.',
      `Completa con agua hasta ${cifra(ml, 'ml')} ml.`,
      'Vuelve a agitar. Enfría o añade hielo si hace calor.',
    ];
  }

  function pasosGel(capacidad) {
    return [
      'Pon un poco de agua en el fondo del softflask.',
      'Con un embudo, añade directamente al softflask todos los hidratos, la sal indicada en la receta y, si quieres, un saborizante.',
      `Añade el resto del agua hasta completar ${cifra(capacidad, 'ml')} ml de volumen final.`,
      'Cierra el softflask y agita bien para mezclarlo todo.',
    ];
  }

  function htmlResultadoBidon(r, e, opciones = {}) {
    const filas = ingredientes(r, e);
    const nivel = `<span class="calc-nivel calc-nivel-${r.nivel.replace('_', '-')}">${NIVEL_TEXTO[r.nivel]}</span>`;
    const bidones = r.nBidones > 1 ? ` · ${r.nBidones} bidones` : '';
    return [
      titulo('Tu Bidón'),
      `<p class="calc-resumen"><strong>${cifra(r.choTotal, 'cho')} g de CHO</strong> en ${cifra(e.ml, 'ml')} ml · ` +
        `${cifra(r.concentracion, 'concentracion')} % ${nivel}${bidones}</p>`,
      `<div${r.comercial ? ' class="calc-mezcla-comercial"' : ''}>${htmlMezclaIngredientes(filas, r.nBidones)}</div>`,
      r.comercial ? `<p class="calc-nota calc-sodio-resultado">${resumenComercial(r)}</p>` : '',
      r.comercial && r.comercial.exceso > 0 ? aviso(
        `El producto aporta ${cifra(r.comercial.exceso, 'mg')} mg de sodio más que el objetivo seleccionado. No añadas sal.`, true) : '',
      r.aviso ? aviso(AVISO_CONCENTRADO, true) : '',
      lista(pasosBidon(filas, e.ml)),
      cierre(cierreBidon(e.modo, Boolean(opciones.publica))),
    ].join('');
  }

  function resumenComercial(r) {
    const c = r.comercial;
    return `El producto aporta ${cifra(r.choTotal, 'cho')} g de CHO y ${cifra(c.sodioProducto, 'mg')} mg de sodio por bidón. ` +
      `Sodio final: ${cifra(c.sodioFinal, 'mg')} mg por bidón; objetivo: ${cifra(r.sodio.objetivo, 'mg')} mg.`;
  }

  function tablaDatos(cabecera, filas) {
    const th = cabecera.map((celda) => `<th>${celda}</th>`).join('');
    const tr = filas.map((celdas) => `<tr>${celdas.map((celda) => `<td>${celda}</td>`).join('')}</tr>`).join('');
    return `<div class="tabla-envoltorio"><table class="tabla-datos tabla-compacta"><thead><tr>${th}</tr></thead><tbody>${tr}</tbody></table></div>`;
  }

  function resumenGel(r, e) {
    const donde = e.modo === 'formato'
      ? `en un softflask de ${cifra(r.capacidad, 'ml')} ml (agua ≈ ${cifra(r.aguaAprox, 'ml')} ml)`
      : `en ${cifra(r.capacidad, 'ml')} ml`;
    return `<p class="calc-resumen"><strong>${cifra(r.choTotal, 'cho')} g de CHO</strong> ${donde} · ` +
      `${cifra(r.densidad, 'densidad')} g/ml (${r.formato}) · ` +
      `${r.tomas.n} tomas de ${cifra(r.tomas.choPorToma, 'cho')} g</p>`;
  }

  function htmlResultadoGel(r, e) {
    if (!r.viable) {
      return titulo('Tu Gel Casero') + aviso(
        `No cabe: ${cifra(r.densidad, 'densidad')} g de CHO por ml supera lo exprimible. ` +
        'Sube la capacidad del softflask o baja el CHO.',
        true,
      );
    }
    const dosis = r.tomas.filas.map((f) => [
      `Toma ${f.toma}`, `${cifra(f.ml, 'ml')} ml`, `${cifra(f.cho, 'cho')} g`, `${cifra(f.choAcumulado, 'cho')} g`,
    ]);
    return [
      titulo('Tu Gel Casero'),
      resumenGel(r, e),
      htmlMezclaIngredientes(ingredientes(r, e), 1, 'gel'),
      r.avisoBlando ? aviso(AVISO_DENSO, true) : '',
      '<h3>Dosis por División del Softflask</h3>',
      tablaDatos(['Toma', 'ml', 'CHO', 'Acumulado'], dosis),
      lista(pasosGel(r.capacidad)),
      cierre(CIERRE_GEL),
    ].join('');
  }

  const api = {
    NIVEL_TEXTO, AVISO_CONCENTRADO, AVISO_DENSO, BASCULA, CIERRE_PUBLICO, ICONO_CIERRE, cierreBidon,
    ingredientes, capasIngredientes, htmlMezclaIngredientes, pasosBidon, pasosGel, htmlResultadoBidon, htmlResultadoGel, resumenComercial,
  };
  global.NduranceResultado = api;
  if (enNode) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
