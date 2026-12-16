/**
 * Vista de recetas de la guia de alimentos: el deportista marca cada receta como «Quiero probarla»
 * o «La quiero siempre» y se las envia a Mario por WhatsApp. El enlace abre el mensaje ya escrito
 * para elegir el contacto, asi que no publica ningun numero.
 *
 * Las marcas se guardan solo en el navegador del deportista (almacenamiento local), nunca en un
 * servidor. Si el navegador no deja guardar, la pagina funciona igual sin recordarlas. Una receta
 * con dos comidas sale en las dos pestañas con el mismo data-id y sus marcas van a la par.
 *
 * Spec: docs/specs/2026-12-08-recetas-guia-desde-ezfood.md
 */
(function (global) {
  "use strict";

  const CLAVE = "ndurance-recetas-guia";
  const MARCAS = ["probar", "siempre"];

  function normalizar(texto) {
    return String(texto)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();
  }

  function coincide(texto, consulta) {
    return normalizar(texto).includes(normalizar(consulta));
  }

  /** Estado nuevo: pulsar la marca activa la quita; pulsar la otra la sustituye. */
  function alternar(estado, id, marca) {
    const nuevo = Object.assign({}, estado);
    if (nuevo[id] === marca) delete nuevo[id];
    else nuevo[id] = marca;
    return nuevo;
  }

  /** Marcas guardadas que siguen en la guia. Lo que no encaja se descarta en silencio. */
  function cargar(almacen, idsValidos) {
    try {
      const crudo = almacen ? almacen.getItem(CLAVE) : null;
      if (!crudo) return {};
      const datos = JSON.parse(crudo);
      if (!datos || typeof datos !== "object" || Array.isArray(datos)) return {};
      const estado = {};
      Object.keys(datos).forEach((id) => {
        if (idsValidos.has(id) && MARCAS.includes(datos[id])) estado[id] = datos[id];
      });
      return estado;
    } catch (error) {
      return {};
    }
  }

  function guardar(almacen, estado) {
    try {
      if (almacen) almacen.setItem(CLAVE, JSON.stringify(estado));
    } catch (error) {
      // Navegador en privado o almacenamiento bloqueado: se sigue sin guardar.
    }
  }

  function lista(elegidas) {
    return elegidas.map((r) => `- ${r.nombre} (${r.comidas})`).join("\n");
  }

  function mensaje(elegidas) {
    const probar = elegidas.filter((r) => r.marca === "probar");
    const siempre = elegidas.filter((r) => r.marca === "siempre");
    const partes = [];
    if (probar.length) partes.push(`Hola Mario!! Me gustaría probar estas recetas:\n${lista(probar)}`);
    if (siempre.length) {
      partes.push(
        probar.length
          ? `Y estas las quiero tener siempre:\n${lista(siempre)}`
          : `Hola Mario!! Estas recetas las quiero tener siempre:\n${lista(siempre)}`,
      );
    }
    return partes.join("\n\n");
  }

  function enlace(elegidas) {
    return `https://wa.me/?text=${encodeURIComponent(mensaje(elegidas))}`;
  }

  function contador(cuantas) {
    return cuantas === 1 ? "1 elegida" : `${cuantas} elegidas`;
  }

  /** Texto del buscador: una receta de dos comidas sale bajo las dos pero cuenta una vez. */
  function resultados(ids) {
    const cuantas = new Set(ids).size;
    if (cuantas === 0) return "Sin resultados";
    return cuantas === 1 ? "1 resultado" : `${cuantas} resultados`;
  }

  function almacenDelNavegador() {
    try {
      return global.localStorage || null;
    } catch (error) {
      return null;
    }
  }

  function montar(raiz, almacen) {
    if (!raiz) return;
    if (almacen === undefined) almacen = almacenDelNavegador();
    const pestanas = Array.from(raiz.querySelectorAll("[data-pestana]"));
    const grupos = Array.from(raiz.querySelectorAll("[data-grupo]"));
    const filas = Array.from(raiz.querySelectorAll("[data-fila]"));
    const recetas = Array.from(raiz.querySelectorAll(".receta"));
    const buscar = raiz.querySelector("[data-recetas-buscar]");
    const estado = raiz.querySelector("[data-recetas-estado]");
    const barra = raiz.querySelector("[data-recetas-barra]");
    const cuenta = raiz.querySelector("[data-recetas-contador]");
    const enviar = raiz.querySelector("[data-recetas-enviar]");
    const borrar = raiz.querySelector("[data-recetas-borrar]");
    let activa = pestanas.length ? pestanas[0].dataset.pestana : "";
    let marcas = cargar(almacen, new Set(recetas.map((r) => r.dataset.id)));

    /** Recetas marcadas, una vez cada una, en el orden en que salen en la guia. */
    function elegidas() {
      const vistas = new Set();
      const salida = [];
      recetas.forEach((r) => {
        const id = r.dataset.id;
        if (marcas[id] && !vistas.has(id)) {
          vistas.add(id);
          salida.push({ nombre: r.dataset.nombre, comidas: r.dataset.comidas, marca: marcas[id] });
        }
      });
      return salida;
    }

    function pintar() {
      const consulta = buscar ? buscar.value : "";
      const buscando = consulta.trim() !== "";
      const visibles = [];
      recetas.forEach((receta) => {
        const texto = receta.querySelector(".receta-texto");
        receta.hidden = buscando && !coincide(texto ? texto.textContent : "", consulta);
      });
      filas.forEach((fila) => {
        fila.hidden = buscando && !fila.querySelector(".receta:not([hidden])");
      });
      grupos.forEach((grupo) => {
        const hay = grupo.querySelector(".receta:not([hidden])");
        // Al buscar se mira en todas las comidas, no solo en la de la pestaña.
        grupo.hidden = buscando ? !hay : grupo.dataset.grupo !== activa;
        grupo.classList.toggle("buscando", buscando);
        if (!grupo.hidden) {
          grupo.querySelectorAll(".receta:not([hidden])").forEach((r) => visibles.push(r.dataset.id));
        }
      });
      pestanas.forEach((p) => {
        p.setAttribute("aria-pressed", String(!buscando && p.dataset.pestana === activa));
      });
      if (estado) {
        estado.textContent = buscando ? resultados(visibles) : "";
      }
    }

    function pintarMarcas() {
      recetas.forEach((r) => {
        const marca = marcas[r.dataset.id];
        r.classList.toggle("elegida", Boolean(marca));
        r.querySelectorAll("[data-marca]").forEach((b) => {
          b.setAttribute("aria-pressed", String(b.dataset.marca === marca));
        });
      });
      const actuales = elegidas();
      barra.hidden = actuales.length === 0;
      if (actuales.length) {
        cuenta.textContent = contador(actuales.length);
        enviar.href = enlace(actuales);
      }
    }

    function cambiar(nuevas) {
      marcas = nuevas;
      guardar(almacen, marcas);
      pintarMarcas();
    }

    pestanas.forEach((p) =>
      p.addEventListener("click", () => {
        activa = p.dataset.pestana;
        if (buscar) buscar.value = "";
        pintar();
      }),
    );
    if (buscar) buscar.addEventListener("input", pintar);
    recetas.forEach((r) =>
      r.querySelectorAll("[data-marca]").forEach((b) =>
        b.addEventListener("click", () => cambiar(alternar(marcas, r.dataset.id, b.dataset.marca))),
      ),
    );
    if (borrar) borrar.addEventListener("click", () => cambiar({}));
    pintar();
    pintarMarcas();
  }

  const api = { CLAVE, coincide, alternar, cargar, guardar, mensaje, enlace, contador, resultados, montar };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.NduranceRecetas = api;
})(typeof window !== "undefined" ? window : globalThis);
