/**
 * Interfaz de la calculadora de bidon y gel casero en la guia bidon-gel: monta el
 * formulario en el bloque :::calculadora, recalcula en vivo tras el primer calculo, abre
 * la ficha imprimible y copia el enlace con la pauta. Los calculos y el texto del
 * resultado viven en los modulos puros; aqui solo se lee y se escribe la pagina.
 *
 * Spec: docs/specs/2026-10-03-calculadora-bidon-gel-brand-html.md. Version publica (sin pauta en
 * el enlace) y de cliente: docs/specs/2026-11-26-bidon-gel-web-y-publica.md
 */
(function (global) {
  'use strict';

  const B = global.NduranceBidon;
  const G = global.NduranceGel;
  const P = global.NdurancePresentacion;
  const C = global.NduranceComerciales;
  const E = global.NduranceEnlace;
  const R = global.NduranceResultado;
  const F = global.NduranceFicha;

  const FOTO_BIDON = '<img src="img/bidon-tarjeta-gris-negro.png" alt="" aria-hidden="true">';
  const FOTO_GEL = '<img src="img/softflask-tarjeta-azul.png" alt="" aria-hidden="true">';
  const AVISO_ENLACE = 'Algún dato del enlace no era válido: revisa los campos antes de preparar.';
  // Marca de la tarjeta elegida (spec 2026-11-26-controles-guias-web.md): check blanco sobre magenta.
  const MARCA_ELEGIDA = '<span class="calc-prep-marca" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" ' +
    'stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" focusable="false">' +
    '<polyline points="5 12 10 17 19 7"/></svg></span>';
  // Solo en la version publica: quien llega desde redes no trae los gramos de su pauta. Una linea
  // que lleva a la llamada, donde ya se explica de que depende (Mario, 2026-11-27).
  const AYUDA_GRAMOS = '<p class="calc-ayuda" data-solo-publica hidden>¿No sabes cuántos gramos poner? ' +
    '<a href="#llamada">Cómo saber el tuyo</a></p>';
  const PREFIJO = { bidon: 'cb', gel: 'cg' };
  const ICONO_COMERCIAL = '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="m4 9 2 11h12l2-11H4Zm4 0 4-6 4 6M9 12v5m6-5v5"/></svg>';
  // Campo semantico de los errores del motor -> control visible.
  const CAMPO_ERROR = {
    capacidad: '#cb-ml', concentracion: '#cb-conc', cho: '#cb-cho', nBidones: '#cb-n',
    choGel: '#cg-cho', capacidadGel: '#cg-ml', formatoGel: '#cg-formato', nTomas: '#cg-tomas',
  };
  // Lo que el enlace no aceptaria (erroresEstado) -> control visible y mensaje.
  const CAMPO_ESTADO = {
    bidon: { cho: '#cb-cho', ml: '#cb-ml', n: '#cb-n', ratio: '#cb-ratio', sodio: '#cb-sodio', sodioprod: '#cb-sodioprod', producto: '#cb-producto' },
    gel: { cho: '#cg-cho', tomas: '#cg-tomas', ratio: '#cg-ratio', sodioprod: '#cg-sodioprod' },
  };
  const MENSAJE_ESTADO = {
    cho: 'Introduce una cantidad válida de CHO.',
    ml: 'Introduce una capacidad válida en ml.',
    n: 'El número de bidones debe ser un entero de 1 o más.',
    tomas: `Las tomas deben ser un número entero de 1 a ${P.TOMAS_MAX}.`,
    ratio: 'Indica partes de CHO 1 y CHO 2 que no sumen cero.',
    sodio: 'El sodio no puede ser negativo.',
    sodioprod: 'El sodio del producto no puede ser negativo.',
    producto: 'Selecciona un producto comercial válido.',
  };

  // ---------- Marcado ----------

  const opciones = (pares) => pares.map(([valor, texto]) => `<option value="${valor}">${texto}</option>`).join('');
  const opcionesFuente = () => opciones(B.FUENTES.filter((f) => f.id !== 'bebida-polvo').map((f) => [f.id, f.nombre]));
  const opcionesRatio = () => opciones(P.RATIOS.map((r) => [r, P.ETIQUETAS_RATIO[r]]).concat([['custom', 'Personalizado']]));
  const mayuscula = (texto) => texto.charAt(0).toUpperCase() + texto.slice(1);
  const nota = (texto, id) => `<span class="calc-nota"${id ? ` id="${id}"` : ''}>${texto}</span>`;
  const numero = (id, min, paso, teclado = 'numeric', max = '', ejemplo = '') =>
    `<input id="${id}" type="number" min="${min}"${max === '' ? '' : ` max="${max}"`} step="${paso}" inputmode="${teclado}"` +
    `${ejemplo ? ` placeholder="${ejemplo}"` : ''}>`;
  const campo = (clase, id, etiqueta, control, extra = '', modo = '') =>
    `<div class="calc-campo ${clase}"${modo ? ` data-solo-modo="${modo}"` : ''}>` +
    `<label for="${id}">${etiqueta}</label>${control}${extra}</div>`;

  const ratioLibre = (pre) =>
    `<div class="calc-ratio-libre" id="${pre}-ratio-libre" hidden>` +
    campo('', `${pre}-ra`, 'Partes CHO 1', numero(`${pre}-ra`, 0, 0.1, 'decimal')) +
    campo('', `${pre}-rb`, 'Partes CHO 2', numero(`${pre}-rb`, 0, 0.1, 'decimal')) +
    '</div>';

  function campoRatio(pre) {
    const ayuda = '<details class="calc-ayuda-desplegable calc-ratio-ayuda">' +
      '<summary aria-label="Ver explicación del ratio de carbohidratos">?</summary>' +
      '<div class="calc-ayuda-texto calc-ratio-explicacion">' +
      '<p>El ratio indica la proporción de hidratos que aporta cada carbohidrato.</p>' +
      '<p>Por ejemplo, un ratio 2:1 reparte 60 g de hidratos en 40 g del primero y 20 g del segundo. La calculadora ajusta los gramos de cada ingrediente que debes pesar.</p>' +
      '<p>Mantén el ratio indicado en tu pauta.</p></div></details>';
    const constructor = pre === 'cb' ? campoCasero : campo;
    return constructor('calc-medio', `${pre}-ratio`, 'Ratio CHO 1 : CHO 2',
      `<select id="${pre}-ratio">${opcionesRatio()}</select>`, ratioLibre(pre))
      .replace(/(<label[^>]*>[^<]*<\/label>)/, `<div class="calc-ayuda-cabecera">$1${ayuda}</div>`);
  }

  const sodioProducto = (pre, resumen) =>
    `<details class="calc-avanzado"><summary>${resumen}</summary>` +
    `<input id="${pre}-sodioprod" type="number" min="0" step="10" inputmode="numeric" aria-label="Sodio ya aportado por producto en miligramos">` +
    nota('Sodio que ya aporta el producto elegido, si lo aporta.') + '</details>';

  const ayudaSodio = () => '<details class="calc-ayuda-desplegable calc-sodio-ayuda"><summary aria-label="Ver explicación de los niveles de sodio">?</summary>' +
    '<div class="calc-ayuda-texto calc-sodio-explicacion">' + P.NIVELES_SODIO.map((s) =>
      `<p><strong>${s.nombre} · ${s.mg} mg/L</strong>${s.descripcion}.</p>`).join('') +
    '<p>Personalizado: utiliza la cantidad de tu pauta individual.</p></div></details>';

  function campoSodio(niveles) {
    return '<div class="calc-campo calc-medio calc-sodio-campo">' +
      '<div class="calc-ayuda-cabecera calc-sodio-cabecera"><label for="cb-sodio">Sodio de la bebida</label>' + ayudaSodio() + '</div>' +
      `<select id="cb-sodio">${opciones(niveles)}</select>` +
      '<input id="cb-sodio-libre" type="number" min="0" step="10" inputmode="numeric" value="600" aria-label="Sodio personalizado en mg/L" hidden>' +
      nota('', 'cb-sodio-trad') + '<div data-ingredientes-sueltos>' +
      sodioProducto('cb', 'Sodio ya aportado por producto (opcional)') + '</div></div>';
  }

  const campoCasero = (...args) => campo(...args).replace('<div class=', '<div data-ingredientes-sueltos class=');

  function selectorComercial() {
    return campo('calc-comercial', 'cb-producto', 'Producto comercial',
      `<select id="cb-producto">${opciones(C.PRODUCTOS.map((p) => [p.id, `${p.marca} · ${p.nombre}${p.variante === 'Neutro' ? ' · Neutro' : ''}`]))}</select>`,
      '<p class="calc-producto-info">La mezcla ya viene preparada: los hidratos y el sodio se calculan según el producto.</p>' +
      '<p class="calc-nota" id="cb-producto-datos"></p>' +
      '<button class="calc-comercial-volver" type="button" data-volver-casero>Volver a ingredientes sueltos</button>')
      .replace('<div class=', '<div id="cb-comercial" hidden class=');
  }

  const cola = (textoBoton) =>
    `<button type="button" class="calc-boton" data-calcular>${textoBoton}</button>` +
    `<div class="aviso" data-aviso-enlace hidden><p>${AVISO_ENLACE}</p></div>` +
    '<div class="calc-resultado" data-resultado aria-live="polite" hidden></div>' +
    '<div class="calc-acciones" data-acciones hidden>' +
    '<button type="button" class="calc-boton-secundario" data-imprimir>Imprimir receta</button>' +
    '<button type="button" class="calc-boton-secundario" data-copiar>Copiar enlace</button>' +
    '<span class="calc-estado" role="status" data-estado></span></div>';

  const selectorModo = (etiqueta, modos) =>
    `<div class="selector-objetivos" role="group" aria-label="${etiqueta}">` +
    modos.map(([modo, texto]) => `<button type="button" data-modo="${modo}">${texto}</button>`).join('') + '</div>';

  function htmlBidon() {
    const niveles = P.NIVELES_SODIO.map((s) => [s.mg, `${s.nombre} · ${s.mg} mg/L`]).concat([['custom', 'Personalizado']]);
    return '<section data-bloque="bidon">' +
      selectorModo('Modo de cálculo del bidón', [['cantidad', 'Cantidad de CHO'], ['concentracion', 'Concentración']]) +
      '<div class="calc-panel">' +
      campo('calc-corto', 'cb-cho', 'CHO del bidón (g)', numero('cb-cho', 0, 1, 'numeric', '', 'p. ej. 60'),
        nota('Gramos de hidratos deseados.') + AYUDA_GRAMOS, 'cantidad') +
      campo('calc-corto calc-ancho-movil', 'cb-conc', 'Concentración (%)',
        '<div class="calc-deslizador"><input id="cb-conc" type="range" min="4" max="12" step="0.5" ' +
        'aria-label="Concentración de carbohidratos del bidón, de 4 a 12 por ciento">' +
        '<output for="cb-conc" id="cb-conc-valor"></output></div>',
        nota('Porcentaje de CHO respecto al volumen final del bidón.'), 'concentracion') +
      campo('calc-corto', 'cb-ml', 'Capacidad final (ml)', numero('cb-ml', 100, 10)) +
      campo('calc-corto', 'cb-n', 'Bidones a preparar', numero('cb-n', 1, 1)) +
      campoCasero('calc-medio', 'cb-f1', 'Carbohidrato 1', `<select id="cb-f1">${opcionesFuente()}</select>`) +
      campoCasero('calc-medio', 'cb-f2', 'Carbohidrato 2', `<select id="cb-f2">${opcionesFuente()}</select>`) +
      campoRatio('cb') +
      selectorComercial() + campoSodio(niveles) +
      '<div class="calc-campo calc-comercial-entrada" data-ingredientes-sueltos><button class="calc-comercial-abrir" type="button" ' +
      'aria-controls="cb-comercial" aria-expanded="false" data-usar-comercial>' + ICONO_COMERCIAL + 'Usar un producto comercial</button></div>' +
      '</div>' + cola('Calcular bidón') + '</section>';
  }

  function htmlGel() {
    const formatos = Object.keys(G.FORMATOS_GEL).map((clave) => [clave, mayuscula(G.FORMATOS_GEL[clave].etiqueta)]);
    return '<section data-bloque="gel" hidden>' +
      selectorModo('Modo de cálculo del gel', [['softflask', 'Por softflask'], ['formato', 'Por formato']]) +
      '<div class="calc-panel">' +
      campo('calc-corto', 'cg-cho', 'CHO total del gel (g)', numero('cg-cho', 0, 1, 'numeric', '', 'p. ej. 90'),
        nota('Gramos de hidratos del softflask.') + AYUDA_GRAMOS) +
      campo('calc-corto', 'cg-ml', 'Capacidad del softflask (ml)',
        `<select id="cg-ml">${opciones(P.CAPACIDADES_GEL.map((ml) => [ml, `${ml} ml`]))}</select>`, '', 'softflask') +
      campo('calc-corto', 'cg-formato', 'Formato del gel', `<select id="cg-formato">${opciones(formatos)}</select>`,
        nota('La capacidad necesaria se calcula sola.'), 'formato') +
      campo('calc-corto', 'cg-tomas', 'Tomas por softflask', numero('cg-tomas', 1, 1, 'numeric', P.TOMAS_MAX)) +
      campo('calc-medio', 'cg-f1', 'Carbohidrato 1', `<select id="cg-f1">${opcionesFuente()}</select>`) +
      campo('calc-medio', 'cg-f2', 'Carbohidrato 2', `<select id="cg-f2">${opcionesFuente()}</select>`) +
      campoRatio('cg') +
      campo('calc-medio', 'cg-sodio', 'Sodio por toma (mg)',
        `<select id="cg-sodio">${opciones(P.SODIO_GEL.map((mg) => [mg, `${mg} mg`]))}</select>`,
        nota('El total del softflask se calcula multiplicando por las tomas.') +
        sodioProducto('cg', 'Sodio ya aportado por producto (opcional, total)')) +
      '</div>' + cola('Calcular gel casero') + '</section>';
  }

  function htmlFormulario() {
    // Tarjetas propias, no las baldosas de las guias: guias-web.css las pinta para fondo oscuro.
    const tarjeta = (prep, foto, texto, descripcion) =>
      `<button type="button" class="calc-prep-opcion" data-prep="${prep}">${MARCA_ELEGIDA}` +
      `<span class="calc-prep-foto">${foto}</span><span class="calc-prep-nombre">${texto}</span>` +
      `<span class="calc-prep-desc">${descripcion}</span></button>`;
    return '<p class="calc-pregunta">Empieza eligiendo qué vas a preparar</p>' +
      '<div class="calc-prep" role="group" aria-label="Qué quieres preparar">' +
      tarjeta('bidon', FOTO_BIDON, 'Bidón', 'Bebida con hidratos y sales.') +
      tarjeta('gel', FOTO_GEL, 'Gel casero', 'Mezcla concentrada en un softflask.') + '</div>' +
      htmlBidon() + htmlGel();
  }

  // ---------- Pagina ----------

  const valorNumero = (input) => (input.value.trim() === '' ? NaN : Number(input.value));

  function pulsar(botones, atributo, valor) {
    botones.forEach((boton) => boton.setAttribute('aria-pressed', String(boton.dataset[atributo] === valor)));
  }

  function montar(raiz) {
    if (!raiz) return;
    raiz.innerHTML = htmlFormulario();
    const $ = (selector) => raiz.querySelector(selector);
    const bloques = { bidon: $('[data-bloque="bidon"]'), gel: $('[data-bloque="gel"]') };
    const en = (prep, selector) => bloques[prep].querySelector(selector);
    const calculado = { bidon: false, gel: false };
    const enlace = E.deQuery(global.location.search);
    const inicial = enlace ? enlace.estado : E.estadoPorDefecto();
    // Sin pauta en el enlace, la pagina es la version publica: gramos vacios, ayuda y llamada.
    const publica = !E.traePauta(global.location.search);
    let choPrevio = null;
    let comercial = Boolean(inicial.bidon.producto);

    function leer(prep) {
      const pre = PREFIJO[prep];
      const ratioSel = $(`#${pre}-ratio`).value;
      const ratio = ratioSel === 'custom'
        ? `${Number($(`#${pre}-ra`).value) || 0}:${Number($(`#${pre}-rb`).value) || 0}`
        : ratioSel;
      const comunes = {
        modo: en(prep, '.selector-objetivos [aria-pressed="true"]').dataset.modo,
        cho: valorNumero($(`#${pre}-cho`)),
        f1: $(`#${pre}-f1`).value,
        f2: $(`#${pre}-f2`).value,
        ratio,
        sodioprod: Number($(`#${pre}-sodioprod`).value) || 0,
      };
      if (prep === 'bidon') {
        const sodioSel = $('#cb-sodio').value;
        return {
          ...comunes,
          conc: Number($('#cb-conc').value),
          ml: valorNumero($('#cb-ml')),
          n: valorNumero($('#cb-n')),
          sodio: sodioSel === 'custom' ? Number($('#cb-sodio-libre').value) || 0 : Number(sodioSel),
          producto: comercial ? $('#cb-producto').value : '',
        };
      }
      return {
        ...comunes,
        ml: Number($('#cg-ml').value),
        formato: $('#cg-formato').value,
        tomas: valorNumero($('#cg-tomas')),
        sodio: Number($('#cg-sodio').value),
      };
    }

    function elegirModo(prep, modo) {
      pulsar(bloques[prep].querySelectorAll('.selector-objetivos button'), 'modo', modo);
      bloques[prep].querySelectorAll('[data-solo-modo]').forEach((c) => { c.hidden = c.dataset.soloModo !== modo; });
    }

    function actualizarAyudas(prep) {
      const pre = PREFIJO[prep];
      $(`#${pre}-ratio-libre`).hidden = $(`#${pre}-ratio`).value !== 'custom';
      if (prep !== 'bidon') return;
      const sodioSel = $('#cb-sodio').value;
      $('#cb-sodio-libre').hidden = sodioSel !== 'custom';
      const e = leer('bidon');
      $('#cb-sodio-trad').textContent = P.traduccionSodio(e.sodio, e.ml);
      $('#cb-conc-valor').textContent = `${P.cifra(e.conc, 'concentracion')}%`;
      const producto = C.productoPorId($('#cb-producto').value);
      $('#cb-producto-datos').innerHTML = producto
        ? `${producto.variante}. Por 100 g: ${P.cifra(producto.cho100, 'cho')} g CHO y ${P.cifra(producto.sodio100, 'mg')} mg de sodio. ` +
          `<a href="${producto.fuente}" target="_blank" rel="noopener">Ficha del fabricante</a>. Comprueba que coincide con la etiqueta de tu envase.`
        : '';
    }

    function mostrarIngredientes() {
      bloques.bidon.querySelectorAll('[data-ingredientes-sueltos]').forEach((el) => { el.hidden = comercial; });
      $('#cb-comercial').hidden = !comercial;
      $('[data-usar-comercial]').setAttribute('aria-expanded', String(comercial));
    }

    function cambiarIngredientes(usarComercial) {
      comercial = usarComercial;
      mostrarIngredientes();
      limpiarErrores();
      actualizarAyudas('bidon');
      if (calculado.bidon) calcular('bidon');
      $(comercial ? '#cb-producto' : '#cb-f1').focus();
    }

    function escribir(prep, e) {
      const pre = PREFIJO[prep];
      elegirModo(prep, e.modo);
      $(`#${pre}-cho`).value = e.cho;
      ['f1', 'f2'].forEach((clave) => {
        const control = $(`#${pre}-${clave}`);
        // Conservar pautas ya compartidas sin ofrecer el polvo genérico en nuevas recetas.
        if (e[clave] === 'bebida-polvo') {
          const anterior = new Option(B.fuentePorId('bebida-polvo').nombre, 'bebida-polvo');
          anterior.disabled = true;
          anterior.hidden = true;
          control.add(anterior);
        }
        control.value = e[clave];
      });
      const preset = P.RATIOS.includes(e.ratio);
      const [a, b] = P.partesRatio(e.ratio) || [1, 1];
      $(`#${pre}-ratio`).value = preset ? e.ratio : 'custom';
      $(`#${pre}-ra`).value = preset ? 1 : a;
      $(`#${pre}-rb`).value = preset ? 1 : b;
      $(`#${pre}-sodioprod`).value = e.sodioprod;
      // Con sodio del producto a la vista se entiende por que la sal baja o desaparece.
      $(`#${pre}-sodioprod`).closest('details').open = e.sodioprod > 0;
      if (prep === 'bidon') {
        if (e.producto) $('#cb-producto').value = e.producto;
        mostrarIngredientes();
        $('#cb-conc').value = e.conc;
        $('#cb-ml').value = e.ml;
        $('#cb-n').value = e.n;
        const nivel = P.NIVELES_SODIO.some((s) => s.mg === e.sodio);
        $('#cb-sodio').value = nivel ? String(e.sodio) : 'custom';
        if (!nivel) $('#cb-sodio-libre').value = e.sodio;
      } else {
        $('#cg-ml').value = String(e.ml);
        $('#cg-formato').value = e.formato;
        $('#cg-tomas').value = e.tomas;
        $('#cg-sodio').value = String(e.sodio);
      }
      actualizarAyudas(prep);
    }

    function limpiarErrores() {
      raiz.querySelectorAll('.calc-error').forEach((error) => error.remove());
    }

    /** Errores como { selector, mensaje }: el mensaje va bajo su campo, abriendo el desplegable si lo hay. */
    function pintarErrores(errores) {
      errores.forEach(({ selector, mensaje }) => {
        const control = selector && $(selector);
        if (!control) return;
        const desplegable = control.closest('details');
        if (desplegable) desplegable.open = true;
        control.closest('.calc-campo').insertAdjacentHTML('beforeend', `<p class="calc-error">${mensaje}</p>`);
      });
    }

    function ocultar(prep) {
      const resultado = en(prep, '[data-resultado]');
      resultado.innerHTML = '';
      resultado.hidden = true;
      en(prep, '[data-acciones]').hidden = true;
      en(prep, '[data-estado]').textContent = '';
    }

    /** Calcula con lo que hay en pantalla y pinta el resultado; null si hay errores. */
    function calcular(prep) {
      limpiarErrores();
      // Un "Enlace copiado" de antes del cambio ya no describe lo que hay en pantalla.
      en(prep, '[data-estado]').textContent = '';
      const e = leer(prep);
      // Primero las reglas del enlace: lo que se calcula se tiene que poder compartir.
      const invalidos = E.erroresEstado(prep, e);
      const entrada = prep === 'bidon' ? P.aEntradaBidon(e) : P.aEntradaGel(e);
      const errores = invalidos.length
        ? invalidos.map((clave) => ({ selector: CAMPO_ESTADO[prep][clave], mensaje: MENSAJE_ESTADO[clave] }))
        : (prep === 'bidon' ? B.validarEntrada(entrada) : G.validarGel(entrada))
          .map(({ campo: clave, mensaje }) => ({ selector: CAMPO_ERROR[clave], mensaje }));
      if (errores.length) {
        pintarErrores(errores);
        ocultar(prep);
        return null;
      }
      const r = prep === 'bidon' ? (e.producto ? C.calcular(e) : B.calcularBidon(entrada)) : G.calcularGel(entrada);
      const resultado = en(prep, '[data-resultado]');
      resultado.innerHTML = prep === 'bidon' ? R.htmlResultadoBidon(r, e, { publica }) : R.htmlResultadoGel(r, e);
      resultado.hidden = false;
      en(prep, '[data-acciones]').hidden = prep === 'gel' && !r.viable;
      return { r, e };
    }

    // El boton "Calcular" (y un enlace con pauta) despliega el resultado y baja hasta el.
    // A partir de ahi cada cambio recalcula sin mover la pagina.
    function calcularYMostrar(prep) {
      calculado[prep] = true;
      if (!calcular(prep)) return;
      const avisoEnlace = en(prep, '[data-aviso-enlace]');
      const destino = avisoEnlace.hidden ? en(prep, '.calc-titulo') : avisoEnlace;
      destino.scrollIntoView({ behavior: 'smooth', block: 'start' });
      en(prep, '.calc-titulo').focus({ preventScroll: true });
    }

    // Al superar 60 g de CHO se sugiere 1:0,8 (glucosa:fructosa). Solo al cruzar el umbral
    // y sin pisar un ratio personalizado; el desplegable sigue siendo editable.
    function sugerirRatio() {
      const cho = B.resolverCho(P.aEntradaBidon(leer('bidon')));
      const cruza = (choPrevio === null || choPrevio <= 60) && cho > 60;
      if (cruza && $('#cb-ratio').value !== 'custom') $('#cb-ratio').value = '1:0.8';
      choPrevio = cho;
    }

    function alCambiar(prep, objetivo) {
      if (prep === 'bidon' && !comercial && ['cb-cho', 'cb-ml', 'cb-conc'].includes(objetivo.id)) sugerirRatio();
      actualizarAyudas(prep);
      if (calculado[prep]) calcular(prep);
    }

    function elegirPreparacion(prep) {
      pulsar(raiz.querySelectorAll('[data-prep]'), 'prep', prep);
      Object.keys(bloques).forEach((clave) => {
        bloques[clave].hidden = clave !== prep;
        calculado[clave] = false;
        ocultar(clave);
        en(clave, '[data-aviso-enlace]').hidden = true;
      });
      limpiarErrores();
    }

    function abrirImpresion(prep, documentoHTML) {
      const ventana = global.open('', '_blank');
      if (!ventana) {
        en(prep, '[data-estado]').textContent = 'El navegador ha bloqueado la ventana de impresión. Permite las ventanas emergentes para esta página.';
        return;
      }
      ventana.document.open();
      ventana.document.write(documentoHTML);
      ventana.document.close();
      ventana.focus();
      // Esperar a fotos y fuentes antes de imprimir: la ficha comparte el esquema visual.
      let impreso = false;
      const lanzar = () => {
        if (impreso) return;
        impreso = true;
        ventana.print();
      };
      const imagenes = Array.from(ventana.document.images || []);
      const cargas = imagenes.map((img) => img.complete ? Promise.resolve() : new Promise((resolver) => {
        img.addEventListener('load', resolver, { once: true });
        img.addEventListener('error', resolver, { once: true });
      }));
      const comprobar = () => {
        if (impreso || ventana.closed) return;
        if (imagenes.some((img) => !img.complete || !img.naturalWidth)) {
          en(prep, '[data-estado]').textContent = 'No se han cargado las imágenes de la receta. Espera o vuelve a imprimir.';
          return;
        }
        lanzar();
      };
      // Forzar el cálculo de estilos registra las fuentes inline antes de consultar ready.
      void ventana.document.body.offsetHeight;
      if (ventana.document.fonts && ventana.document.fonts.ready) cargas.push(ventana.document.fonts.ready);
      Promise.all(cargas).then(comprobar);
      setTimeout(comprobar, 8000);
    }

    function imprimir(prep) {
      const calculo = calcular(prep);
      if (!calculo || (prep === 'gel' && !calculo.r.viable)) return;
      // URL absoluta del logo de la cabecera: vale en la pagina servida y en el autocontenido.
      const logoPagina = raiz.ownerDocument.querySelector('.portada-logo');
      const fuentes = Array.from(raiz.ownerDocument.styleSheets).flatMap((hoja) => {
        try {
          return Array.from(hoja.cssRules).filter((regla) => regla.type === 5).map((regla) =>
            regla.cssText.replace(/url\(["']?([^"')]+)["']?\)/g, (_, src) =>
              `url("${new URL(src, hoja.href || global.location.href).href}")`));
        } catch (_) { return []; } // Una hoja externa puede impedir leer sus reglas; hay respaldo local.
      }).join('\n');
      const opciones = { publica, logo: logoPagina ? logoPagina.src : '', baseUrl: global.location.href, fuentes };
      const ficha = prep === 'bidon' ? F.fichaBidon(calculo.r, calculo.e, opciones) : F.fichaGel(calculo.r, calculo.e, opciones);
      abrirImpresion(prep, ficha);
    }

    async function copiarEnlace(prep) {
      const estado = { ...E.estadoPorDefecto(), prep, [prep]: leer(prep) };
      const url = `${global.location.href.split(/[?#]/)[0]}?${E.aQuery(estado)}`;
      const aviso = en(prep, '[data-estado]');
      try {
        await global.navigator.clipboard.writeText(url);
        aviso.textContent = 'Enlace copiado';
      } catch (error) {
        // Sin portapapeles (archivo local o permiso denegado): la URL queda seleccionada.
        aviso.innerHTML = '<input class="calc-enlace" type="text" readonly aria-label="Enlace con la pauta">';
        const campoEnlace = aviso.querySelector('input');
        campoEnlace.value = url;
        campoEnlace.select();
      }
    }

    // ---------- Eventos ----------

    $('[data-usar-comercial]').addEventListener('click', () => cambiarIngredientes(true));
    $('[data-volver-casero]').addEventListener('click', () => cambiarIngredientes(false));

    raiz.querySelectorAll('[data-prep]').forEach((boton) => {
      boton.addEventListener('click', () => elegirPreparacion(boton.dataset.prep));
    });
    Object.keys(bloques).forEach((prep) => {
      bloques[prep].querySelectorAll('.selector-objetivos button').forEach((boton) => {
        boton.addEventListener('click', () => {
          elegirModo(prep, boton.dataset.modo);
          limpiarErrores();
          actualizarAyudas(prep);
          if (calculado[prep]) calcular(prep);
        });
      });
      ['input', 'change'].forEach((tipo) => {
        bloques[prep].addEventListener(tipo, (evento) => alCambiar(prep, evento.target));
      });
      en(prep, '[data-calcular]').addEventListener('click', () => calcularYMostrar(prep));
      en(prep, '[data-imprimir]').addEventListener('click', () => imprimir(prep));
      en(prep, '[data-copiar]').addEventListener('click', () => copiarEnlace(prep));
    });

    // ---------- Estado inicial ----------

    escribir('bidon', inicial.bidon);
    escribir('gel', inicial.gel);
    choPrevio = B.resolverCho(P.aEntradaBidon(inicial.bidon));
    if (publica) {
      // Con 60 g ya puestos, un desconocido se quedaria con esa cifra como si fuera la suya.
      $('#cb-cho').value = '';
      $('#cg-cho').value = '';
      choPrevio = null;
    }
    raiz.ownerDocument.querySelectorAll('[data-solo-publica]').forEach((el) => { el.hidden = !publica; });
    elegirPreparacion(inicial.prep);
    if (enlace && !publica) {
      en(inicial.prep, '[data-aviso-enlace]').hidden = enlace.errores.length === 0;
      calcularYMostrar(inicial.prep);
    }
  }

  global.NduranceCalculadora = { montar };
})(typeof window !== 'undefined' ? window : globalThis);
