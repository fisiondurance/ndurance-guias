/**
 * Mezclas comerciales para el bidón. Datos por 100 g de polvo, no por dosis.
 * Spec: docs/specs/2026-12-07-bidon-ayuda-sodio-sales-comerciales.md
 */
(function (global) {
  'use strict';

  const enNode = typeof module !== 'undefined' && module.exports;
  const B = enNode ? require('./calc-bidon.js') : global.NduranceBidon;
  const P = enNode ? require('./presentacion.js') : global.NdurancePresentacion;

  // IDs estables: viajan en los enlaces de los deportistas. Revisar la etiqueta al
  // cambiar de fórmula o sabor; no aplicar a cápsulas, tabletas ni geles.
  const PRODUCTOS = Object.freeze([
    { id: 'hsn-evocarbs-2', marca: 'HSN', nombre: 'EvoCarbs 2.0',
      variante: 'Ficha general del fabricante', cho100: 91, sodio100: 854,
      fuente: 'https://www.hsnstore.com/marcas/sport-series/evocarbs-2-0' },
    { id: '226ers-high-fructose-neutro', marca: '226ERS', nombre: 'High Fructose Energy Drink',
      variante: 'Neutro', cho100: 96.5, sodio100: 556,
      fuente: 'https://www.226ers.com/products/high-fructose-energy-drink-1kg' },
    { id: 'sis-beta-fuel-80', marca: 'SiS', nombre: 'Beta Fuel 80',
      variante: 'Orange / Red Berry / Strawberry & Lime', cho100: 98, sodio100: 0,
      fuente: 'https://www.scienceinsport.com/shop-sis/all-products/beta-fuel-80' },
  ].map((producto) => Object.freeze({ ...producto, revisado: '2026-12-07' })));

  const productoPorId = (id) => PRODUCTOS.find((producto) => producto.id === id) || null;

  function calcular(e) {
    const producto = productoPorId(e.producto);
    if (!producto) throw new RangeError('Selecciona un producto comercial válido.');
    const entrada = P.aEntradaBidon(e);
    const choObjetivo = B.resolverCho(entrada);
    // El sodio depende del polvo que realmente se pesa, ya redondeado a cocina.
    const gramos = Math.round(choObjetivo * 100 / producto.cho100);
    const choReal = gramos * producto.cho100 / 100;
    const sodioProducto = gramos * producto.sodio100 / 100;
    const r = B.calcularBidon({
      ...entrada, modo: 'cantidad', cho: choReal, ratioA: 1, ratioB: 0,
      densidadA: producto.cho100, densidadB: 100, sodioProducto,
    });
    const salRedondeada = Math.round(r.sodio.sal * 10) / 10;
    return {
      ...r,
      fuenteA: { ...r.fuenteA, producto: gramos },
      // La tanda y el resumen emplean la misma sal de cocina que se ve por bidón.
      sodio: { ...r.sodio, sal: salRedondeada, pendiente: salRedondeada * 400 },
      tanda: r.tanda ? { ...r.tanda, productoA: gramos * r.nBidones, sal: salRedondeada * r.nBidones } : null,
      comercial: {
        producto, gramos, choObjetivo, sodioProducto,
        sodioFinal: sodioProducto + salRedondeada * 400,
        exceso: Math.max(0, sodioProducto - r.sodio.objetivo),
      },
    };
  }

  const api = { PRODUCTOS, productoPorId, calcular };
  global.NduranceComerciales = api;
  if (enNode) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
