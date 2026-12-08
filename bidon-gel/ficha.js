/**
 * Ficha de receta imprimible de una pagina, comun a bidon y gel. Devuelve el documento
 * HTML completo; abrirlo en una ventana e imprimirlo es cosa de calculadora.js.
 *
 * Spec: docs/specs/2026-10-03-calculadora-bidon-gel-brand-html.md y, para la seccion 6 del
 * brand book y el cierre publico, docs/specs/2026-11-26-bidon-gel-web-y-publica.md
 */
(function (global) {
  'use strict';

  const enNode = typeof module !== 'undefined' && module.exports;
  const p = enNode ? require('./presentacion.js') : global.NdurancePresentacion;
  const res = enNode ? require('./resultado.js') : global.NduranceResultado;
  const { cifra } = p;

  // El logo llega como URL absoluta (el src del logo de la pagina): asi funciona igual en la
  // pagina servida y en el autocontenido. Sin el, la franja sale sin imagen.
  const franja = (logo) =>
    `<header class="rc-franja">${logo ? `<img src="${logo}" alt="FisioNdurance, Mario Godoy">` : ''}</header>`;
  const caja = (tipo, rotulo, texto) =>
    `<div class="rc-caja rc-caja-${tipo}"><p class="rc-rotulo">${rotulo}</p><p>${texto}</p></div>`;

  function fuentesReceta(opciones) {
    if (opciones.fuentes) return opciones.fuentes;
    return [['Inter', 400, 'Inter-Regular.ttf'], ['Inter', 600, 'Inter-SemiBold.ttf'],
      ['Archivo Narrow', 600, 'ArchivoNarrow-SemiBold.ttf'], ['Archivo Narrow', 700, 'ArchivoNarrow-Bold.ttf']]
      .map(([familia, peso, archivo]) => {
        const src = opciones.baseUrl ? new URL(`fonts/${archivo}`, opciones.baseUrl).href : `fonts/${archivo}`;
        return `@font-face { font-family: '${familia}'; font-weight: ${peso}; src: url('${src}') format('truetype'); }`;
      }).join('\n');
  }

  function documentoReceta({ titulo, ingredientes, extraLinea, aviso, pasos, tabla, params, cierre, logo, fuentes }) {
    return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<title>${titulo} | FisioNdurance</title>
<style>
  ${fuentes}
  /* Brand book 2.2, seccion 6 (documentos A4): franja negra a sangre con el wordmark, titular
     centrado a 28 pt, titulos de seccion a 14 pt, cajas de foco y de aviso con rotulo y pie.
     Filas, pasos y tabla van apretados para que la ficha del gel quepa en una hoja. */
  @page { size: A4; margin: 14mm 0 16mm; }
  @page :first { margin-top: 0; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: 'Inter', system-ui, sans-serif; color: #1F1A1D; background: #FFFFFF; font-size: 11pt; line-height: 1.5; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .rc-franja { min-height: 22mm; padding: 5mm 17mm; background: #111111; }
  .rc-franja img { display: block; height: 12mm; width: auto; }
  .rc-cuerpo { padding: 0 17mm; }
  .rc-titular { margin: 6mm 0 4pt; font-family: 'Archivo Narrow', system-ui, sans-serif; font-weight: 700; font-size: 28pt; line-height: 1; text-align: center; color: #1F1A1D; }
  .rc-seccion { margin: 0; break-inside: avoid; }
  .rc-seccion h2 { margin: 18pt 0 8pt; padding-bottom: 4px; border-bottom: 1pt solid #B71677; font-family: 'Inter', system-ui, sans-serif; font-weight: 600; font-size: 14pt; text-transform: uppercase; color: #B71677; }
  .rc-receta { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 7mm; align-items: start; }
  .rc-receta .rc-seccion { min-width: 0; }
  .calc-mezcla { display: grid; grid-template-columns: 18mm minmax(0, 1fr); gap: 3mm; align-items: center; margin: 0 0 3mm; }
  .calc-mezcla-foto { position: relative; width: 100%; aspect-ratio: 887 / 1774; }
  .calc-mezcla-foto img { display: block; width: 100%; height: auto; }
  .calc-mezcla-capas { position: absolute; left: 20.4%; width: 59.4%; bottom: 1.5%; height: 26%; display: flex; flex-direction: column-reverse; overflow: hidden; border-radius: 0 0 14% 14%; mix-blend-mode: multiply; }
  .calc-mezcla-foto-softflask { aspect-ratio: 2 / 3; }
  .calc-mezcla-foto-softflask .calc-mezcla-capas { left: 30%; width: 40%; bottom: 11%; height: 20%; border-radius: 0 0 20% 20%; }
  .calc-mezcla-fuente-0 { --mezcla-color: #36834A; }
  .calc-mezcla-fuente-1 { --mezcla-color: #E69F00; }
  .calc-mezcla-comercial .calc-mezcla-fuente-0 { --mezcla-color: #B71677; }
  .calc-mezcla-capa { display: block; flex-shrink: 0; background: var(--mezcla-color); opacity: .8; }
  .calc-mezcla-ingredientes { min-width: 0; }
  .calc-ingredientes { list-style: none; padding: 0; margin: 0; }
  .calc-ingredientes li { display: flex; flex-direction: column; gap: 2pt; padding: 4pt 0 4pt 6pt; border-left: 2pt solid var(--mezcla-color); border-bottom: 1px solid #E5E5E5; }
  .calc-ingredientes li + li { margin-top: 4pt; }
  .calc-ing-nombre { font-size: 10pt; font-weight: 600; overflow-wrap: anywhere; }
  .calc-ing-detalle { display: block; font-size: 8pt; font-weight: 400; color: #675E63; }
  .calc-ing-gramos { font: 700 17pt/1.1 'Archivo Narrow', system-ui, sans-serif; color: #1F1A1D; white-space: nowrap; }
  .calc-mezcla-sal-fila .calc-ingredientes li { border-left: none; }
  .calc-mezcla-salero { display: grid; place-items: center; }
  .calc-mezcla-salero img { width: 9mm; height: 12mm; object-fit: contain; }
  .calc-nota, .calc-mezcla-ayuda { margin: 5pt 0 0; font-size: 8pt; line-height: 1.4; color: #675E63; }
  .rc-agua { margin: 8px 0 0; font-size: 10pt; font-weight: 600; color: #1F1A1D; }
  .rc-bascula { margin: 6px 0 0; font-size: 9pt; color: #675E63; }
  .rc-pasos { margin: 0; padding-left: 22px; }
  .rc-pasos li { margin-bottom: 4pt; font-size: 10pt; line-height: 1.4; }
  .rc-tabla { border-collapse: collapse; width: 100%; }
  .rc-tabla th, .rc-tabla td { border-bottom: 1px solid #E5E5E5; padding: 4px 8px; text-align: left; font-size: 10pt; }
  .rc-tabla th { font-weight: 600; font-size: 11pt; color: #1F1A1D; border-bottom: 1.2pt solid #1F1A1D; }
  .rc-tabla tbody tr:nth-child(even) td { background: #F3F3F3; }
  .rc-tabla td:first-child { font-weight: 600; }
  .rc-tabla th:not(:first-child), .rc-tabla td:not(:first-child) { text-align: right; font-variant-numeric: tabular-nums; }
  .rc-caja { margin: 12pt 0 0; padding: 10px 14px; border-left: 1.2mm solid #B71677; background: #F3F3F3; font-size: 10pt; font-variant-numeric: tabular-nums; color: #1F1A1D; break-inside: avoid; }
  .rc-caja p { margin: 0; }
  .rc-caja .rc-rotulo { margin-bottom: 4px; font-weight: 600; font-size: 9pt; text-transform: uppercase; color: #B71677; }
  .rc-caja-aviso { border-left-color: #B45309; }
  .rc-caja-aviso .rc-rotulo { color: #B45309; }
  .rc-cierre { margin: 10pt 0 0; font-size: 9.5pt; color: #675E63; }
  .rc-footer { margin-top: 14px; padding-top: 8px; border-top: 1px solid #E5E5E5; font-size: 7pt; color: #675E63; }
</style>
</head>
<body>
  ${franja(logo)}
  <main class="rc-cuerpo">
  <h1 class="rc-titular">${titulo}</h1>
  <div class="rc-receta">
  <section class="rc-seccion">
    <h2>Ingredientes</h2>
    ${ingredientes}
    ${extraLinea || ''}
  </section>
  <section class="rc-seccion">
    <h2>Preparación</h2>
    <ol class="rc-pasos">${pasos}</ol>
  </section>
  </div>
  ${tabla || ''}
  ${aviso ? caja('aviso', 'Aviso', aviso) : ''}
  ${caja('foco', 'Parámetros', params)}
  <p class="rc-cierre">${cierre}</p>
  <footer class="rc-footer">NDURANCE Nutrition · Mario Godoy</footer>
  </main>
</body>
</html>`;
  }

  function ingredientesVisuales(filas, nBidones, recipiente, opciones) {
    const html = res.htmlMezclaIngredientes(filas, nBidones, recipiente);
    // Una ventana about:blank no debe depender de rutas relativas. El autocontenido
    // ya aporta data URI, que se conservan para imprimir sin conexión.
    if (!opciones.baseUrl) return html;
    return html.replace(/src="([^"]+)"/g, (atributo, src) =>
      `src="${new URL(src, opciones.baseUrl).href}"`);
  }

  const pasosHTML = (pasos) => pasos.map((paso) => `<li>${paso}</li>`).join('');

  function fichaBidon(r, e, opciones = {}) {
    const filas = res.ingredientes(r, e);
    return documentoReceta({
      titulo: 'Receta de bidón',
      ingredientes: `<div${r.comercial ? ' class="calc-mezcla-comercial"' : ''}>` +
        ingredientesVisuales(filas, r.nBidones, 'bidon', opciones) + '</div>',
      extraLinea: `<p class="rc-agua">Agua hasta ${cifra(e.ml, 'ml')} ml.</p>` +
        (r.comercial ? `<p class="rc-bascula">${res.resumenComercial(r)}</p>` : ''),
      aviso: [r.aviso ? res.AVISO_CONCENTRADO : '',
        r.comercial && r.comercial.exceso > 0 ? `El producto supera el objetivo de sodio en ${cifra(r.comercial.exceso, 'mg')} mg. No añadas sal.` : '',
      ].filter(Boolean).join(' '),
      pasos: pasosHTML(res.pasosBidon(filas, e.ml)),
      params: `${cifra(r.choTotal, 'cho')} g CHO · ${cifra(r.concentracion, 'concentracion')}% · ` +
        `${res.NIVEL_TEXTO[r.nivel]} · ` +
        (r.comercial ? `${r.comercial.producto.marca} ${r.comercial.producto.nombre}` : `ratio ${p.textoRatio(e.ratio)}`) +
        ` · ${cifra(e.sodio, 'mg')} mg/L sodio`,
      cierre: res.cierreBidon(e.modo, Boolean(opciones.publica)),
      logo: opciones.logo || '',
      fuentes: fuentesReceta(opciones),
    });
  }

  function fichaGel(r, e, opciones = {}) {
    const dosis = r.tomas.filas.map((f) =>
      `<tr><td>Toma ${f.toma}</td><td>${cifra(f.ml, 'ml')} ml</td><td>${cifra(f.cho, 'cho')} g</td></tr>`).join('');
    const sodioToma = Number(e.sodio) > 0 ? ` · ${cifra(e.sodio, 'mg')} mg sodio/toma` : '';
    const filas = res.ingredientes(r, e);
    return documentoReceta({
      titulo: 'Receta de gel casero',
      ingredientes: ingredientesVisuales(filas, 1, 'gel', opciones),
      extraLinea: `<p class="rc-agua">Softflask de ${cifra(r.capacidad, 'ml')} ml · ${r.formato}.</p>`,
      aviso: r.avisoBlando ? res.AVISO_DENSO : '',
      pasos: pasosHTML(res.pasosGel(r.capacidad)),
      tabla: '<section class="rc-seccion"><h2>Dosis por toma</h2><table class="rc-tabla">' +
        `<thead><tr><th>Toma</th><th>Volumen</th><th>CHO</th></tr></thead><tbody>${dosis}</tbody></table></section>`,
      params: `${cifra(r.choTotal, 'cho')} g CHO · ${r.tomas.n} tomas de ${cifra(r.tomas.choPorToma, 'cho')} g · ` +
        `${r.formato} · ${cifra(r.densidad, 'densidad')} g/ml${sodioToma}`,
      cierre: 'Tómalo siempre con agua: el softflask no sustituye la hidratación. Prepáralo el día de uso; sin conservantes no aguanta. Pruébalo en entrenamientos antes de competir.',
      logo: opciones.logo || '',
      fuentes: fuentesReceta(opciones),
    });
  }

  const api = { fichaBidon, fichaGel };
  global.NduranceFicha = api;
  if (enNode) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
