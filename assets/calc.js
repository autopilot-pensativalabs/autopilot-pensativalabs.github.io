/* Calcula CLT — motor de cálculo (2026).
   Fontes: Portaria Interministerial MPS/MF nº 13/2026 (INSS);
   Receita Federal — tabela mensal 2026 (Lei 15.191/2025) e redução da Lei 15.270/2025 (IRRF). */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.CalcCLT = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  /* Arredonda a 2 casas (meio para cima), corrigindo o ruído binário (ex.: 1621×0,075 = 121,57499…). */
  var r2 = function (v) { return Math.round(Number((v * 100).toFixed(8))) / 100; };

  var INSS_2026 = [
    { ate: 1621.00, aliquota: 0.075 },
    { ate: 2902.84, aliquota: 0.09 },
    { ate: 4354.27, aliquota: 0.12 },
    { ate: 8475.55, aliquota: 0.14 }
  ];
  var TETO_INSS = 8475.55;

  var IRRF_2026 = [
    { ate: 2428.80, aliquota: 0, deduzir: 0 },
    { ate: 2826.65, aliquota: 0.075, deduzir: 182.16 },
    { ate: 3751.05, aliquota: 0.15, deduzir: 394.16 },
    { ate: 4664.68, aliquota: 0.225, deduzir: 675.49 },
    { ate: Infinity, aliquota: 0.275, deduzir: 908.73 }
  ];
  var DEDUCAO_DEPENDENTE = 189.59;
  var DESCONTO_SIMPLIFICADO = 607.20;
  var LIMITE_ISENCAO = 5000.00;
  var LIMITE_REDUCAO = 7350.00;

  function num(v) {
    var n = Number(v);
    return isFinite(n) && n > 0 ? n : 0;
  }

  /* Lê números no formato brasileiro ou internacional:
     "5.900,50" → 5900,5 · "5900,5" → 5900,5 · "5.900" e "1.234.567" → milhar · "5900.50" e "1.5" → decimal. */
  function lerNumero(txt) {
    if (txt == null) return 0;
    var s = String(txt).trim().replace(/\s|R\$/g, "");
    if (!s) return 0;
    if (s.indexOf(",") >= 0) s = s.replace(/\./g, "").replace(",", ".");
    else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
    var n = parseFloat(s);
    return isFinite(n) ? n : 0;
  }

  /* INSS progressivo, faixa a faixa. */
  function inss(salario) {
    var base = Math.min(num(salario), TETO_INSS);
    var anterior = 0, total = 0, faixas = [];
    for (var i = 0; i < INSS_2026.length; i++) {
      var f = INSS_2026[i];
      var parcela = Math.max(0, Math.min(base, f.ate) - anterior);
      var valor = parcela * f.aliquota;
      faixas.push({ faixa: i + 1, de: anterior, ate: f.ate, aliquota: f.aliquota, parcela: r2(parcela), valor: r2(valor) });
      total += valor;
      anterior = f.ate;
      if (base <= f.ate) break;
    }
    return { base: r2(base), total: r2(total), faixas: faixas, teto: num(salario) > TETO_INSS };
  }

  function impostoTabela(base) {
    if (base <= 0) return { imposto: 0, aliquota: 0, deduzir: 0 };
    for (var i = 0; i < IRRF_2026.length; i++) {
      var f = IRRF_2026[i];
      if (base <= f.ate) {
        return { imposto: r2(Math.max(0, base * f.aliquota - f.deduzir)), aliquota: f.aliquota, deduzir: f.deduzir };
      }
    }
  }

  /* Redução da Lei 15.270/2025 sobre o rendimento tributável bruto do mês. */
  function reducao(rendimento, imposto) {
    if (rendimento <= LIMITE_ISENCAO) return r2(Math.min(312.89, imposto));
    if (rendimento <= LIMITE_REDUCAO) return r2(Math.min(imposto, Math.max(0, 978.62 - 0.133145 * rendimento)));
    return 0;
  }

  /* IRRF mensal 2026. opts: { dependentes, pensao, inss } */
  function irrf(rendimento, opts) {
    opts = opts || {};
    var bruto = num(rendimento);
    var contribInss = opts.inss != null ? num(opts.inss) : inss(bruto).total;
    var dependentes = Math.floor(num(opts.dependentes));
    var pensao = num(opts.pensao);
    var legal = r2(contribInss + dependentes * DEDUCAO_DEPENDENTE + pensao);
    var usaSimplificado = DESCONTO_SIMPLIFICADO > legal;
    var deducao = usaSimplificado ? DESCONTO_SIMPLIFICADO : legal;
    var base = r2(Math.max(0, bruto - deducao));
    var t = impostoTabela(base);
    var red = reducao(bruto, t.imposto);
    return {
      rendimento: r2(bruto),
      deducaoLegal: legal,
      descontoSimplificado: DESCONTO_SIMPLIFICADO,
      usaSimplificado: usaSimplificado,
      deducao: r2(deducao),
      base: base,
      aliquota: t.aliquota,
      deduzirTabela: t.deduzir,
      impostoTabela: t.imposto,
      reducao: red,
      imposto: r2(Math.max(0, t.imposto - red))
    };
  }

  /* Salário líquido 2026. opts: { dependentes, pensao, outros } */
  function salarioLiquido(salario, opts) {
    opts = opts || {};
    var bruto = num(salario);
    var i = inss(bruto);
    var ir = irrf(bruto, { dependentes: opts.dependentes, pensao: opts.pensao, inss: i.total });
    var pensao = num(opts.pensao);
    var outros = num(opts.outros);
    var descontos = r2(i.total + ir.imposto + pensao + outros);
    return {
      bruto: r2(bruto),
      inss: i,
      irrf: ir,
      pensao: r2(pensao),
      outros: r2(outros),
      descontos: descontos,
      liquido: r2(bruto - descontos)
    };
  }

  /* Ganho com a redução da Lei 15.270/2025. */
  function ganhoIsencao(salario, opts) {
    opts = opts || {};
    var ir = irrf(salario, opts);
    return {
      semReducao: ir.impostoTabela,
      comReducao: ir.imposto,
      ganhoMensal: r2(ir.impostoTabela - ir.imposto),
      ganhoAnual: r2((ir.impostoTabela - ir.imposto) * 12),
      detalhe: ir
    };
  }

  /* Horas extras (valor bruto). */
  function horasExtras(salario, jornadaMensal, quantidade, adicional) {
    var s = num(salario), j = num(jornadaMensal) || 220, q = num(quantidade), a = num(adicional);
    var hora = s / j;
    var horaExtra = hora * (1 + a);
    return { valorHora: r2(hora), valorHoraExtra: r2(horaExtra), quantidade: q, total: r2(horaExtra * q) };
  }

  return {
    INSS_2026: INSS_2026, TETO_INSS: TETO_INSS, IRRF_2026: IRRF_2026,
    DEDUCAO_DEPENDENTE: DEDUCAO_DEPENDENTE, DESCONTO_SIMPLIFICADO: DESCONTO_SIMPLIFICADO,
    lerNumero: lerNumero, inss: inss, irrf: irrf, impostoTabela: impostoTabela, reducao: reducao,
    salarioLiquido: salarioLiquido, ganhoIsencao: ganhoIsencao, horasExtras: horasExtras
  };
});
