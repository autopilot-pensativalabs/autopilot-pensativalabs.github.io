/* Conta Certa — conversores de unidades.
   Fatores para a unidade-base de cada categoria (SI), com definições exatas onde existem
   (polegada = 0,0254 m; libra = 0,45359237 kg; galão americano = 3,785411784 L etc.). */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.ConvCC = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var CATEGORIAS = {
    comprimento: {
      nome: "Comprimento", base: "m",
      unidades: {
        km: { nome: "quilômetro", f: 1000 },
        m: { nome: "metro", f: 1 },
        cm: { nome: "centímetro", f: 0.01 },
        mm: { nome: "milímetro", f: 0.001 },
        um: { nome: "micrômetro", simbolo: "µm", f: 1e-6 },
        mi: { nome: "milha", f: 1609.344 },
        yd: { nome: "jarda", f: 0.9144 },
        ft: { nome: "pé", f: 0.3048 },
        in: { nome: "polegada", f: 0.0254 },
        nmi: { nome: "milha náutica", f: 1852 }
      }
    },
    massa: {
      nome: "Massa", base: "kg",
      unidades: {
        t: { nome: "tonelada", f: 1000 },
        kg: { nome: "quilograma", f: 1 },
        g: { nome: "grama", f: 0.001 },
        mg: { nome: "miligrama", f: 1e-6 },
        lb: { nome: "libra", f: 0.45359237 },
        oz: { nome: "onça", f: 0.028349523125 },
        arroba: { nome: "arroba (15 kg)", simbolo: "@", f: 15 }
      }
    },
    temperatura: {
      nome: "Temperatura", base: "C",
      unidades: {
        C: { nome: "grau Celsius", simbolo: "°C", para: function (v) { return v; }, de: function (v) { return v; } },
        F: { nome: "grau Fahrenheit", simbolo: "°F", para: function (v) { return (v - 32) * 5 / 9; }, de: function (c) { return c * 9 / 5 + 32; } },
        K: { nome: "kelvin", simbolo: "K", para: function (v) { return v - 273.15; }, de: function (c) { return c + 273.15; } }
      }
    },
    area: {
      nome: "Área", base: "m2",
      unidades: {
        km2: { nome: "quilômetro quadrado", simbolo: "km²", f: 1e6 },
        ha: { nome: "hectare", f: 1e4 },
        m2: { nome: "metro quadrado", simbolo: "m²", f: 1 },
        cm2: { nome: "centímetro quadrado", simbolo: "cm²", f: 1e-4 },
        alqp: { nome: "alqueire paulista", simbolo: "alq. paulista", f: 24200 },
        alqm: { nome: "alqueire mineiro", simbolo: "alq. mineiro", f: 48400 },
        acre: { nome: "acre", f: 4046.8564224 },
        ft2: { nome: "pé quadrado", simbolo: "ft²", f: 0.09290304 }
      }
    },
    volume: {
      nome: "Volume", base: "L",
      unidades: {
        m3: { nome: "metro cúbico", simbolo: "m³", f: 1000 },
        L: { nome: "litro", f: 1 },
        mL: { nome: "mililitro", f: 0.001 },
        galus: { nome: "galão americano", simbolo: "gal (EUA)", f: 3.785411784 },
        galuk: { nome: "galão imperial", simbolo: "gal (UK)", f: 4.54609 },
        floz: { nome: "onça fluida americana", simbolo: "fl oz", f: 0.0295735295625 },
        xic: { nome: "xícara (240 mL)", simbolo: "xícara", f: 0.24 }
      }
    },
    velocidade: {
      nome: "Velocidade", base: "ms",
      unidades: {
        kmh: { nome: "quilômetro por hora", simbolo: "km/h", f: 1000 / 3600 },
        ms: { nome: "metro por segundo", simbolo: "m/s", f: 1 },
        mph: { nome: "milha por hora", simbolo: "mph", f: 0.44704 },
        kn: { nome: "nó", simbolo: "kn", f: 1852 / 3600 }
      }
    },
    tempo: {
      nome: "Tempo", base: "s",
      unidades: {
        ano: { nome: "ano (365 dias)", simbolo: "ano", f: 31536000 },
        semana: { nome: "semana", simbolo: "sem", f: 604800 },
        dia: { nome: "dia", simbolo: "d", f: 86400 },
        h: { nome: "hora", f: 3600 },
        min: { nome: "minuto", f: 60 },
        s: { nome: "segundo", f: 1 },
        ms: { nome: "milissegundo", f: 0.001 }
      }
    },
    dados: {
      nome: "Dados digitais", base: "B",
      unidades: {
        bit: { nome: "bit", simbolo: "bit", f: 0.125 },
        B: { nome: "byte", f: 1 },
        KB: { nome: "quilobyte (1000 B)", f: 1e3 },
        MB: { nome: "megabyte (1000 KB)", f: 1e6 },
        GB: { nome: "gigabyte (1000 MB)", f: 1e9 },
        TB: { nome: "terabyte (1000 GB)", f: 1e12 },
        KiB: { nome: "kibibyte (1024 B)", f: 1024 },
        MiB: { nome: "mebibyte (1024 KiB)", f: 1048576 },
        GiB: { nome: "gibibyte (1024 MiB)", f: 1073741824 },
        TiB: { nome: "tebibyte (1024 GiB)", f: 1099511627776 }
      }
    }
  };

  function simbolo(cat, id) {
    var u = CATEGORIAS[cat].unidades[id];
    return u.simbolo || id;
  }

  function converter(cat, valor, de, para) {
    var c = CATEGORIAS[cat];
    if (!c) throw new Error("categoria inválida: " + cat);
    var ud = c.unidades[de], up = c.unidades[para];
    if (!ud || !up) throw new Error("unidade inválida");
    var v = Number(valor);
    if (!isFinite(v)) return NaN;
    if (ud.para) return up.de(ud.para(v));
    return v * ud.f / up.f;
  }

  /* Formata com até 15 algarismos significativos (sem ruído de ponto flutuante) e até 10 casas decimais. */
  function formatar(v) {
    if (!isFinite(v)) return "—";
    if (v === 0) return "0";
    var abs = Math.abs(v);
    if (abs >= 1e15 || abs < 1e-9) return v.toExponential(6).replace(".", ",");
    var s = Number(v.toPrecision(15));
    return s.toLocaleString("pt-BR", { maximumFractionDigits: 10 });
  }

  return { CATEGORIAS: CATEGORIAS, converter: converter, formatar: formatar, simbolo: simbolo };
});
