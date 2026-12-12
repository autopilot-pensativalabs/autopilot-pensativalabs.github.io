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


  /* ---------- Datas (UTC, sem fuso) ---------- */
  function data(s) {
    if (s instanceof Date) return new Date(Date.UTC(s.getUTCFullYear(), s.getUTCMonth(), s.getUTCDate()));
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ""));
    return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])) : null;
  }
  var DIA = 86400000;
  function somaDias(d, n) { return new Date(d.getTime() + n * DIA); }
  function somaMeses(d, n) {
    var y = d.getUTCFullYear(), mo = d.getUTCMonth() + n, dia = d.getUTCDate();
    var ult = new Date(Date.UTC(y, mo + 1, 0)).getUTCDate();
    /* Código Civil art. 132 §3º: sem dia correspondente, o prazo vence no dia imediato (29/02 → 01/03). */
    return dia > ult ? new Date(Date.UTC(y, mo + 1, 1)) : new Date(Date.UTC(y, mo, dia));
  }
  function anosCompletos(ini, fim) {
    var a = 0;
    while (somaMeses(ini, 12 * (a + 1)) <= somaDias(fim, 1)) a++;
    return a;
  }

  /* Aviso prévio proporcional (Lei 12.506/2011): 30 + 3 por ano completo, máximo 90. */
  function diasAviso(anos) { return Math.min(90, 30 + 3 * Math.max(0, Math.floor(anos))); }

  /* Avos de 13º: meses civis de "desde" até "ate" com 15+ dias trabalhados. */
  function avos13(desde, ate) {
    if (!desde || !ate || ate < desde) return 0;
    var n = 0, y = desde.getUTCFullYear(), m = desde.getUTCMonth();
    while (Date.UTC(y, m, 1) <= ate.getTime()) {
      var ini = new Date(Math.max(Date.UTC(y, m, 1), desde.getTime()));
      var fim = new Date(Math.min(Date.UTC(y, m + 1, 0), ate.getTime()));
      if ((fim - ini) / DIA + 1 >= 15) n++;
      m++; if (m > 11) { m = 0; y++; }
    }
    return n;
  }

  /* Avos de férias proporcionais: meses do período aquisitivo em curso + fração acima de 14 dias. */
  function avosFerias(admissao, ate) {
    if (!admissao || !ate || ate < admissao) return 0;
    var inicio = somaMeses(admissao, 12 * anosCompletos(admissao, ate));
    var fimMais1 = somaDias(ate, 1), k = 0;
    while (k < 12 && somaMeses(inicio, k + 1) <= fimMais1) k++;
    var resto = (fimMais1 - somaMeses(inicio, k)) / DIA;
    if (k < 12 && resto >= 15) k++;
    return k;
  }

  /* Rescisão (valores brutos).
     opts: { motivo: "sem_justa"|"pedido"|"acordo"|"justa", admissao, saida, aviso: "indenizado"|"trabalhado"|"cumprido"|"nao_cumprido", feriasVencidas, saldoFgts } */
  function rescisao(salario, opts) {
    opts = opts || {};
    var s = num(salario), adm = data(opts.admissao), sai = data(opts.saida);
    if (!adm || !sai || sai < adm) return { erro: "Informe a data de admissão e uma data de saída igual ou posterior." };
    var motivo = opts.motivo || "sem_justa";
    var aviso = opts.aviso || "indenizado";
    var anos = anosCompletos(adm, sai);
    var dAviso = diasAviso(anos);
    var verbas = [];
    var add = function (cod, nome, valor, detalhe) { verbas.push({ cod: cod, nome: nome, valor: r2(valor), detalhe: detalhe || "" }); };

    var inicioMes = Date.UTC(sai.getUTCFullYear(), sai.getUTCMonth(), 1);
    var ultimoDiaMes = somaDias(sai, 1).getUTCDate() === 1;
    var diasMes = adm.getTime() <= inicioMes && ultimoDiaMes ? 30
      : Math.min(30, (sai - new Date(Math.max(inicioMes, adm.getTime()))) / DIA + 1);
    add("saldo", "Saldo de salário", s / 30 * diasMes, diasMes + " dia(s) trabalhados no mês");

    var diasIndenizados = 0;
    if ((motivo === "sem_justa" || motivo === "acordo") && aviso === "indenizado") {
      var dPagos = motivo === "acordo" ? dAviso / 2 : dAviso;
      diasIndenizados = Math.floor(dPagos);
      add("aviso", "Aviso prévio indenizado", s / 30 * dPagos,
          motivo === "acordo" ? "Metade do aviso de " + dAviso + " dias (" + String(dPagos).replace(".", ",") + " dias)" : dAviso + " dias (30 + 3 por ano completo)");
    }
    var fimProjetado = somaDias(sai, diasIndenizados);
    var anoSaida = sai.getUTCFullYear();

    var a13 = 0, a13Seg = 0, aFer = 0, integrais = 0;
    if (motivo !== "justa") {
      var fimAno = new Date(Date.UTC(anoSaida, 11, 31));
      a13 = avos13(new Date(Math.max(Date.UTC(anoSaida, 0, 1), adm.getTime())), fimProjetado < fimAno ? fimProjetado : fimAno);
      add("13", "13º salário proporcional de " + anoSaida, s / 12 * a13, a13 + "/12");
      if (fimProjetado > fimAno) {
        a13Seg = avos13(new Date(Date.UTC(anoSaida + 1, 0, 1)), fimProjetado);
        if (a13Seg) add("13_seg", "13º salário proporcional de " + (anoSaida + 1), s / 12 * a13Seg, a13Seg + "/12, pela projeção do aviso");
      }
      /* Período aquisitivo que se completa no dia da saída ou durante a projeção do aviso: férias integrais simples. */
      for (var k = 1; somaMeses(adm, 12 * k) <= somaDias(fimProjetado, 1); k++) {
        if (somaDias(somaMeses(adm, 12 * k), -1) >= sai) integrais++;
      }
      if (integrais) {
        add("ferias_int", "Férias integrais", s * integrais, "Período aquisitivo completado " + (diasIndenizados ? "até o fim da projeção do aviso" : "na saída"));
        add("ferias_int_terco", "1/3 sobre férias integrais", s * integrais / 3, "");
      }
      aFer = avosFerias(adm, fimProjetado);
      var fp = s / 12 * aFer;
      add("ferias_prop", "Férias proporcionais", fp, aFer + "/12");
      add("ferias_prop_terco", "1/3 sobre férias proporcionais", fp / 3, "");
    }
    var venc = opts.feriasVencidas === true ? 1 : Math.floor(num(opts.feriasVencidas));
    if (venc) {
      var dobro = venc === 2;
      add("ferias_venc", "Férias vencidas" + (dobro ? " em dobro" : ""), s * (dobro ? 2 : 1), dobro ? "Prazo para tirar já passou (CLT art. 137)" : "1 período completo ainda não tirado");
      add("ferias_venc_terco", "1/3 sobre férias vencidas", s * (dobro ? 2 : 1) / 3, "");
    }
    var proventos = r2(verbas.reduce(function (t, v) { return t + v.valor; }, 0));
    var descontos = [];
    var a13pago = Math.min(num(opts.adiantamento13), s / 12 * a13);
    if (a13pago > 0) descontos.push({ cod: "adiant13", nome: "Adiantamento do 13º já recebido", valor: r2(a13pago), detalhe: "1ª parcela paga antes da saída" });
    if (motivo === "pedido" && aviso === "nao_cumprido") {
      var disponivel = proventos - a13pago;
      var desc = Math.max(0, Math.min(s, disponivel));
      descontos.push({ cod: "aviso_desc", nome: "Aviso prévio não cumprido", valor: r2(desc),
        detalhe: desc < s ? "30 dias, limitado às verbas a receber (CLT art. 477 §5º)" : "30 dias (CLT art. 487 §2º)" });
    }
    var totalDesc = r2(descontos.reduce(function (t, v) { return t + v.valor; }, 0));
    var pctMulta = motivo === "sem_justa" ? 0.4 : motivo === "acordo" ? 0.2 : 0;
    /* FGTS de 8% sobre saldo de salário, aviso indenizado e 13º, que também entra na base da multa. */
    var baseFgtsVerbas = verbas.filter(function (v) { return ["saldo", "aviso", "13", "13_seg"].indexOf(v.cod) >= 0; })
      .reduce(function (t, v) { return t + v.valor; }, 0);
    var fgtsVerbas = r2(baseFgtsVerbas * 0.08);
    var multa = r2((num(opts.saldoFgts) + fgtsVerbas) * pctMulta);
    return {
      motivo: motivo, anos: anos, diasAviso: dAviso, diasIndenizados: diasIndenizados,
      fimProjetado: fimProjetado.toISOString().slice(0, 10), avos13: a13, avos13Seguinte: a13Seg, avosFerias: aFer, feriasIntegrais: integrais, fgtsVerbas: fgtsVerbas,
      verbas: verbas, descontos: descontos, proventos: proventos, totalDescontos: totalDesc,
      liquidoVerbas: r2(proventos - totalDesc), multaFgts: multa, pctMulta: pctMulta,
      saqueFgts: motivo === "sem_justa" ? 1 : motivo === "acordo" ? 0.8 : 0,
      total: r2(proventos - totalDesc + multa)
    };
  }

  /* Férias. opts: { dias (padrão 30), vender (bool), dependentes, media } */
  function ferias(salario, opts) {
    opts = opts || {};
    var s = num(salario) + num(opts.media);
    var dias = opts.dias == null ? 30 : Math.min(30, Math.floor(num(opts.dias)));
    var diasAbono = opts.vender ? Math.floor(dias / 3) : 0;
    var diasGozo = dias - diasAbono;
    var fer = s / 30 * diasGozo, terco = fer / 3;
    var abono = s / 30 * diasAbono, tercoAbono = abono / 3;
    var baseInss = r2(fer + terco);
    var contrib = inss(baseInss).total;
    var rendIr = r2(fer + terco + tercoAbono);
    var ir = irrf(rendIr, { inss: contrib, dependentes: opts.dependentes });
    var bruto = r2(fer + terco + abono + tercoAbono);
    return {
      remuneracao: r2(s), diasGozo: diasGozo, diasAbono: diasAbono,
      ferias: r2(fer), terco: r2(terco), abono: r2(abono), tercoAbono: r2(tercoAbono),
      bruto: bruto, inss: contrib, irrf: ir, liquido: r2(bruto - contrib - ir.imposto)
    };
  }

  /* 13º salário. opts: { meses (1–12), dependentes, media } */
  function decimoTerceiro(salario, opts) {
    opts = opts || {};
    var s = num(salario) + num(opts.media);
    var meses = Math.min(12, Math.floor(num(opts.meses)));
    if (opts.meses == null) meses = 12;
    var bruto = r2(s / 12 * meses);
    var primeira = r2(bruto / 2);
    var contrib = inss(bruto).total;
    var dependentes = Math.floor(num(opts.dependentes));
    var deducao = r2(contrib + dependentes * DEDUCAO_DEPENDENTE);
    var base = r2(Math.max(0, bruto - deducao));
    var t = impostoTabela(base);
    var red = reducao(bruto, t.imposto);
    var imposto = r2(Math.max(0, t.imposto - red));
    return {
      remuneracao: r2(s), meses: meses, bruto: bruto, primeira: primeira,
      inss: contrib, deducao: deducao, base: base, impostoTabela: t.imposto, reducao: red, irrf: imposto,
      segunda: r2(bruto - primeira - contrib - imposto), liquidoTotal: r2(bruto - contrib - imposto)
    };
  }

  /* FGTS. opts: { meses, saldo, aliquota (0,08 ou 0,02) } */
  function fgts(salario, opts) {
    opts = opts || {};
    var s = num(salario), meses = Math.floor(num(opts.meses)), aliq = opts.aliquota != null ? num(opts.aliquota) : 0.08;
    var mensal = r2(s * aliq);
    var sobre13 = r2(s * aliq * meses / 12);
    var sobreTerco = r2(s / 3 * aliq * meses / 12);
    var deposito = r2(mensal * meses + sobre13 + sobreTerco);
    var saldoFinal = r2(num(opts.saldo) + deposito);
    return { mensal: mensal, meses: meses, depositosMensais: r2(mensal * meses), sobre13: sobre13, sobreTerco: sobreTerco,
      depositado: deposito, saldoFinal: saldoFinal, multa40: r2(saldoFinal * 0.4), multa20: r2(saldoFinal * 0.2) };
  }

  /* Seguro-desemprego 2026 (MTE, desde 11/01/2026). */
  var SD_2026 = { faixa1: 2222.17, faixa2: 3703.99, fixo2: 1777.74, teto: 2518.65, minimo: 1621.00 };
  function parcelasSeguro(solicitacao, meses) {
    var m = Math.floor(num(meses)), sol = Math.floor(num(solicitacao)) || 1;
    var minimo = sol === 1 ? 12 : sol === 2 ? 9 : 6;
    if (m < minimo) return 0;
    if (m >= 24) return 5;
    if (m >= 12) return 4;
    return 3;
  }
  function seguroDesemprego(salarios, opts) {
    opts = opts || {};
    var lista = (salarios || []).map(num).filter(function (v) { return v > 0; });
    var media = lista.length ? r2(lista.reduce(function (a, b) { return a + b; }, 0) / lista.length) : 0;
    var parcela;
    if (media <= SD_2026.faixa1) parcela = media * 0.8;
    else if (media <= SD_2026.faixa2) parcela = SD_2026.fixo2 + (media - SD_2026.faixa1) * 0.5;
    else parcela = SD_2026.teto;
    parcela = r2(Math.max(parcela, SD_2026.minimo));
    if (!media) parcela = 0;
    var n = parcelasSeguro(opts.solicitacao, opts.meses);
    return { media: media, parcela: parcela, parcelas: n, total: r2(parcela * n),
      minimoMeses: (Math.floor(num(opts.solicitacao)) || 1) === 1 ? 12 : (Math.floor(num(opts.solicitacao)) === 2 ? 9 : 6) };
  }

  /* Adicional noturno. tipo: "urbano" (20%, hora de 52min30s) | "rural" (25%, hora de 60 min). */
  function adicionalNoturno(salario, jornadaMensal, horasRelogio, tipo) {
    var s = num(salario), j = num(jornadaMensal) || 220, h = num(horasRelogio);
    var rural = tipo === "rural";
    var pct = rural ? 0.25 : 0.20;
    var horas = rural ? h : h * 60 / 52.5;
    var hora = s / j;
    return { valorHora: r2(hora), percentual: pct, horasRelogio: h, horasNoturnas: Math.round(horas * 100) / 100,
      adicionalHora: r2(hora * pct), total: r2(hora * pct * horas), valorHorasComAdicional: r2(hora * (1 + pct) * horas) };
  }

  /* DSR sobre horas extras (Lei 605/1949, Súmula 172 TST). */
  function dsrHorasExtras(salario, jornadaMensal, quantidade, adicional, diasUteis, domingosFeriados) {
    var s = num(salario), j = num(jornadaMensal) || 220, q = num(quantidade), a = num(adicional);
    var du = Math.floor(num(diasUteis)), df = Math.floor(num(domingosFeriados));
    var he = s / j * (1 + a) * q;
    var dsr = du > 0 ? he / du * df : 0;
    return { valorHora: r2(s / j), valorHoraExtra: r2(s / j * (1 + a)), horasExtras: r2(he), dsr: r2(dsr),
      total: r2(he + dsr), diasUteis: du, domingosFeriados: df };
  }

  /* Salário-família 2026 (Portaria Interministerial MPS/MF nº 13/2026, art. 4º). */
  var SF_2026 = { cota: 67.54, limite: 1980.38 };
  function salarioFamilia(remuneracao, filhos) {
    var rem = num(remuneracao), f = Math.max(0, Math.floor(num(filhos)));
    var direito = rem > 0 && rem <= SF_2026.limite;
    return { direito: direito, filhos: f, cota: direito ? SF_2026.cota : 0, total: direito ? r2(SF_2026.cota * f) : 0 };
  }

  /* PLR: tabela exclusiva da Receita Federal vigente desde maio/2025. */
  var PLR_TABELA = [
    { ate: 8214.40, aliquota: 0, deduzir: 0 },
    { ate: 9922.28, aliquota: 0.075, deduzir: 616.08 },
    { ate: 13167.00, aliquota: 0.15, deduzir: 1360.25 },
    { ate: 16380.38, aliquota: 0.225, deduzir: 2347.78 },
    { ate: Infinity, aliquota: 0.275, deduzir: 3166.80 }
  ];
  function impostoPLR(base) {
    var b = num(base);
    for (var i = 0; i < PLR_TABELA.length; i++) {
      if (b <= PLR_TABELA[i].ate) return { faixa: PLR_TABELA[i], imposto: r2(Math.max(0, b * PLR_TABELA[i].aliquota - PLR_TABELA[i].deduzir)) };
    }
  }
  function plr(valor, opts) {
    opts = opts || {};
    var v = num(valor), ant = num(opts.anterior), irAnt = num(opts.irAnterior);
    var irEstimado = false;
    if (ant > 0 && !irAnt) { irAnt = impostoPLR(ant).imposto; irEstimado = true; }
    var t = impostoPLR(v + ant);
    var ir = r2(Math.max(0, t.imposto - irAnt));
    return { valor: v, anterior: ant, baseAnual: r2(v + ant), aliquota: t.faixa.aliquota, deduzir: t.faixa.deduzir,
      impostoAnual: t.imposto, irAnterior: irAnt, irEstimado: irEstimado, ir: ir, liquido: r2(v - ir) };
  }

  /* INSS de autônomo (contribuinte individual) e MEI em 2026. */
  var SALARIO_MINIMO_2026 = 1621.00;
  var DAS_MEI_EXTRA = { comercio: 1, servicos: 5, ambos: 6 };
  function inssAutonomo(tipo, valor, atividade) {
    var v = num(valor), sm = SALARIO_MINIMO_2026, teto = TETO_INSS;
    var base, aliquota, contribuicao, extra = 0, ajuste = "";
    if (tipo === "simplificado") { base = sm; aliquota = 0.11; }
    else if (tipo === "mei") { base = sm; aliquota = 0.05; extra = DAS_MEI_EXTRA[atividade] != null ? DAS_MEI_EXTRA[atividade] : 1; }
    else if (tipo === "prestador") { base = Math.min(v, teto); aliquota = 0.11; if (v > teto) ajuste = "teto"; }
    else { base = Math.min(Math.max(v, sm), teto); aliquota = 0.20; if (v > 0 && v < sm) ajuste = "minimo"; else if (v > teto) ajuste = "teto"; }
    if (tipo === "prestador" && v > 0 && v < sm) ajuste = "complementar";
    contribuicao = r2(base * aliquota);
    return { tipo: tipo || "individual", base: r2(base), aliquota: aliquota, contribuicao: contribuicao, extra: extra,
      guia: r2(contribuicao + extra), ajuste: ajuste };
  }

  /* Hora extra noturna: adicional noturno integra a base da HE (OJ 97 SDI-1 TST). */
  function horaExtraNoturna(salario, jornadaMensal, horasRelogio, adicionalHE, tipo) {
    var s = num(salario), j = num(jornadaMensal) || 220, h = num(horasRelogio), a = num(adicionalHE);
    var rural = tipo === "rural";
    var pn = rural ? 0.25 : 0.20;
    var horas = rural ? h : h * 60 / 52.5;
    var hora = s / j;
    var valor = hora * (1 + pn) * (1 + a);
    return { valorHora: r2(hora), adicionalNoturno: pn, adicionalHE: a, horasRelogio: h, horasConsideradas: Math.round(horas * 100) / 100,
      valorHoraNoturna: r2(hora * (1 + pn)), valorHoraExtraNoturna: r2(valor), total: r2(valor * horas) };
  }

  /* Horas trabalhadas no dia (CLT arts. 58 §1º e 71; Súmula 366 TST). Horários "hh:mm". */
  function minutos(hhmm) {
    var m = /^\s*(\d{1,2})[:h](\d{2})\s*$/.exec(String(hhmm || ""));
    if (!m) return null;
    var h = +m[1], mi = +m[2];
    if (h > 23 || mi > 59) return null;
    return h * 60 + mi;
  }
  function duracao(ini, fim) { var d = fim - ini; return d < 0 ? d + 1440 : d; }
  function lerJornada(txt) {
    var t = String(txt == null ? "" : txt).trim();
    if (t === "") return { min: 480, padrao: true };
    var m = minutos(t);
    if (m != null) return { min: m };
    if (/^\d{1,2}$/.test(t) && +t <= 24) return { min: +t * 60 };
    if (/^\d{3,4}$/.test(t)) { var h = Math.floor(+t / 100), mi = +t % 100; if (h <= 23 && mi <= 59) return { min: h * 60 + mi }; }
    if (/^\d{1,2}[,.]\d{1,2}$/.test(t)) { var d = parseFloat(t.replace(",", ".")); if (d <= 24) return { min: Math.round(d * 60) }; }
    return null;
  }
  function horasTrabalhadas(opts) {
    opts = opts || {};
    var e = minutos(opts.entrada), s = minutos(opts.saida), si = minutos(opts.saidaIntervalo), vi = minutos(opts.voltaIntervalo);
    var j = lerJornada(opts.jornada);
    if (e == null || s == null) return { erro: "Informe a entrada e a saída no formato hh:mm." };
    if (!j) return { erro: "Informe a jornada diária como hh:mm (ex.: 08:48) ou em horas (ex.: 6 ou 8,8)." };
    if (e === s) return { erro: "Entrada e saída estão iguais. Confira os horários." };
    var jornada = j.min;
    var temIntervalo = si != null && vi != null;
    if ((si != null) !== (vi != null)) return { erro: "Informe o início e o fim do intervalo, ou deixe os dois em branco." };
    var trab, intervalo = 0;
    if (temIntervalo) {
      intervalo = duracao(si, vi);
      trab = duracao(e, si) + duracao(vi, s);
      if (duracao(e, si) + intervalo + duracao(vi, s) > 1440) return { erro: "Os horários não formam um único dia de trabalho. Confira a ordem." };
    } else trab = duracao(e, s);
    var saldo = trab - jornada;
    var alertas = [];
    if (trab > 360 && intervalo < 60) alertas.push("Mais de 6 h de trabalho exige intervalo de pelo menos 1 h (CLT, art. 71).");
    else if (trab > 240 && intervalo < 15) alertas.push("Acima de 4 h e até 6 h de trabalho, o intervalo mínimo é de 15 min (CLT, art. 71, §1º).");
    if (intervalo > 120) alertas.push("Intervalo acima de 2 h só vale com acordo escrito ou convenção coletiva (CLT, art. 71).");
    if (saldo > 120) alertas.push("Mais de 2 h extras no dia só em casos excepcionais (CLT, arts. 59 e 61).");
    return { trabalhado: trab, intervalo: intervalo, jornada: jornada, jornadaPadrao: !!j.padrao, saldo: saldo, saldoConsiderado: saldo,
      podeTolerancia: saldo !== 0 && Math.abs(saldo) <= 10, decimal: Math.round(trab / 60 * 100) / 100,
      saldoDecimal: Math.round(saldo / 60 * 100) / 100, alerta: alertas.join(" ") };
  }
  function hhmm(min) {
    var neg = min < 0, m = Math.abs(Math.round(min));
    return (neg ? "-" : "") + Math.floor(m / 60) + ":" + String(m % 60).padStart(2, "0");
  }

  /* Custo de um funcionário CLT para a empresa (provisões mensais + encargos por regime). */
  function custoFuncionario(salario, opts) {
    opts = opts || {};
    var sal = num(salario), regime = opts.regime || "simples";
    var rat = num(opts.rat) > 0 ? num(opts.rat) : 0.02, terc = opts.terceiros != null && isFinite(num(opts.terceiros)) ? num(opts.terceiros) : 0.058;
    // O salário do mês de férias já está no salário mensal; provisiona-se só o 1/3 (12 sal + 13º + 1/3 = 13,33 salários/ano)
    var p13 = sal / 12, pFerias = sal / 36, base = sal + p13 + pFerias;
    var aliq = { fgts: 0.08, inss: 0, rat: 0, terceiros: 0 };
    if (regime === "presumido") { aliq.inss = 0.20; aliq.rat = rat; aliq.terceiros = terc; }
    else if (regime === "anexo4") { aliq.inss = 0.20; aliq.rat = rat; }
    else if (regime === "mei") { aliq.inss = 0.03; }
    var enc = {
      inss: r2(base * aliq.inss), rat: r2(base * aliq.rat), terceiros: r2(base * aliq.terceiros), fgts: r2(base * aliq.fgts)
    };
    if (!(sal > 0)) { sal = 0; p13 = 0; pFerias = 0; base = 0; enc = { inss: 0, rat: 0, terceiros: 0, fgts: 0 }; }
    var vtGasto = sal ? num(opts.vt) : 0, vtDesconto = Math.min(vtGasto, sal * 0.06), vt = r2(Math.max(0, vtGasto - vtDesconto));
    var beneficios = sal ? r2(num(opts.beneficios)) : 0;
    var encargos = r2(enc.inss + enc.rat + enc.terceiros + enc.fgts);
    var total = r2(sal + r2(p13) + r2(pFerias) + encargos + vt + beneficios);
    return { salario: sal, provisao13: r2(p13), provisaoFerias: r2(pFerias), base: r2(base), aliquotas: aliq,
      encargos: enc, totalEncargos: encargos, vt: vt, vtDesconto: r2(vtDesconto), beneficios: beneficios,
      total: total, anual: r2(total * 12), acimaMinimoMEI: regime === "mei" && sal > SALARIO_MINIMO_2026, percentualSobreSalario: sal ? Math.round((total / sal - 1) * 1000) / 10 : 0 };
  }

  /* Salário por hora (v6). modo "mensal" (valor = salário) ou "hora" (valor = hora do horista). */
  function salarioPorHora(valor, horasSemana, modo) {
    var v = Math.max(0, num(valor)), hsInf = num(horasSemana), hs = hsInf, ajuste = "";
    if (!(hs >= 1)) { hs = 44; ajuste = "padrao"; }
    else if (hs > 44) { hs = 44; ajuste = "limite"; }
    var divisor = hs * 5, salario = modo === "hora" ? r2(v * divisor) : v;
    var hora = divisor ? salario / divisor : 0;
    var liq = salario ? salarioLiquido(salario).liquido : 0;
    return { salario: r2(salario), horasSemana: hs, divisor: divisor, hora: r2(hora), dia: r2(salario / 30),
      horaLiquida: r2(liq / divisor), liquido: r2(liq), horaExtra50: r2(hora * 1.5), horaExtra100: r2(hora * 2),
      acimaLimite: ajuste === "limite", ajuste: ajuste, abaixoMinimo: hora > 0 && r2(hora) < r2(SALARIO_MINIMO_2026 / 220) };
  }

  /* Banco de horas (v7). Durações: "35:30", "35h30", "35", "35,5"; vazio = 0. */
  function lerDuracao(txt) {
    var t = String(txt == null ? "" : txt).trim().replace(/\s+/g, "");
    if (t === "") return 0;
    var m = /^(\d{1,4})[:h](\d{2})m?(in)?$/i.exec(t);
    if (m) return +m[2] <= 59 ? +m[1] * 60 + +m[2] : null;
    m = /^(\d{1,4})h?$/i.exec(t) || /^(\d{1,4})[,.](\d)h?$/i.exec(t);
    if (m) return Math.round(parseFloat(m[1] + "." + (m[2] || "0")) * 60);
    return null;
  }
  function bancoHoras(opts) {
    opts = opts || {};
    var cred = lerDuracao(opts.credito), deb = lerDuracao(opts.debito);
    var msg = function (nome, txt) { return /^\s*-/.test(String(txt)) ? nome + ": informe o número sem sinal de menos." : nome + ": use horas:minutos, por exemplo 12:30 (ou 12,5 para doze horas e meia)."; };
    if (cred == null) return { erro: msg("Horas a mais", opts.credito) };
    if (deb == null) return { erro: msg("Horas a menos", opts.debito) };
    var sal = Math.max(0, num(opts.salario)), hs = num(opts.horasSemana);
    var ajuste = "";
    if (!(hs >= 1)) { hs = 44; ajuste = "padrao"; } else if (hs > 44) { hs = 44; ajuste = "limite"; }
    var divisor = hs * 5, hora = sal / divisor, adic = opts.adicional != null && num(opts.adicional) >= 0.5 ? num(opts.adicional) : 0.5;
    var saldo = cred - deb, h = Math.abs(saldo) / 60;
    var r = { credito: cred, debito: deb, saldo: saldo, divisor: divisor, hora: r2(hora), adicional: adic, ajuste: ajuste,
      valorSaldo: saldo > 0 ? r2(h * hora * (1 + adic)) : 0, valorDevido: saldo < 0 ? r2(h * hora) : 0 };
    var ini = data(opts.inicio), acordo = opts.acordo || "individual";
    if (ini) {
      var prazo = acordo === "coletivo" ? somaMeses(ini, 12) : acordo === "mensal" ? new Date(Date.UTC(ini.getUTCFullYear(), ini.getUTCMonth() + 1, 0)) : somaMeses(ini, 6);
      var agora = new Date(), hoje = data(opts.hoje) || new Date(Date.UTC(agora.getFullYear(), agora.getMonth(), agora.getDate()));
      r.prazo = prazo.toISOString().slice(0, 10);
      r.diasRestantes = Math.round((prazo - hoje) / DIA);
      r.vencido = hoje > prazo;
    }
    return r;
  }

  /* Aviso prévio (v8). opts: { admissao, dataAviso, salario, quem: "empresa"|"pedido"|"acordo", forma: "indenizado"|"trabalhado" } */
  function avisoPrevio(opts) {
    opts = opts || {};
    var adm = data(opts.admissao), av = data(opts.dataAviso);
    var real = function (d, txt) { return d && d.toISOString().slice(0, 10) === String(txt); };
    if (!real(adm, opts.admissao) || !real(av, opts.dataAviso) || av < adm) return { erro: "Informe a data de admissão e a data do aviso (datas válidas, aviso igual ou posterior à admissão)." };
    var quem = opts.quem || "empresa", forma = opts.forma || "indenizado", s = Math.max(0, num(opts.salario));
    var anos = anosCompletos(adm, av), dias = quem === "pedido" ? 30 : diasAviso(anos);
    /* Pedido de demissão sem cumprir: nada a receber, sem projeção; a empresa pode descontar o salário dos dias (art. 487, §2º). */
    var naoCumpre = quem === "pedido" && forma !== "trabalhado";
    var diasPagos = naoCumpre ? 0 : quem === "acordo" && forma === "indenizado" ? dias / 2 : dias;
    var fim = naoCumpre ? av : somaDias(av, dias);
    return { anos: anos, dias: dias, diasPagos: diasPagos, fim: fim.toISOString().slice(0, 10), naoCumpre: naoCumpre,
      valor: r2(s / 30 * diasPagos), descontoNaoCumprido: naoCumpre ? r2(s) : 0,
      reducao: forma === "trabalhado" && quem === "empresa", quem: quem, forma: forma, teto: dias === 90 };
  }

  /* Insalubridade e periculosidade (v9). tipo: "ins10"|"ins20"|"ins40"|"peri"|"comparar:ins40" etc. */
  var GRAUS_INSALUBRIDADE = { minimo: 0.10, medio: 0.20, maximo: 0.40 };
  function adicionalRisco(salario, opts) {
    opts = opts || {};
    var s = Math.max(0, num(salario)), base = num(opts.baseInsalubridade) > 0 ? num(opts.baseInsalubridade) : SALARIO_MINIMO_2026;
    var grau = GRAUS_INSALUBRIDADE[opts.grau] != null ? opts.grau : "medio";
    var ins = r2(base * GRAUS_INSALUBRIDADE[grau]), peri = r2(s * 0.30);
    var modo = opts.modo || "insalubridade";
    var escolhido = modo === "periculosidade" ? "periculosidade" : modo === "insalubridade" ? "insalubridade" : (peri >= ins ? "periculosidade" : "insalubridade");
    var adicional = escolhido === "periculosidade" ? peri : ins;
    return { salario: s, baseInsalubridade: base, grau: grau, percentualInsalubridade: GRAUS_INSALUBRIDADE[grau],
      insalubridade: ins, periculosidade: peri, modo: modo, escolhido: escolhido, adicional: adicional,
      total: r2(s + adicional), empate: modo === "comparar" && peri === ins, baseConvencao: num(opts.baseInsalubridade) > 0 };
  }

  /* Rescisão de empregada doméstica (LC 150/2015). opts: como rescisao (motivo sem_justa|pedido|justa) + saldoFundo (3,2%). */
  function rescisaoDomestica(salario, opts) {
    opts = opts || {};
    var motivo = ["sem_justa", "pedido", "justa"].indexOf(opts.motivo) >= 0 ? opts.motivo : "sem_justa";
    var o = {}; for (var k in opts) o[k] = opts[k];
    o.motivo = motivo; o.saldoFgts = 0;
    if (!(num(salario) > 0)) return { erro: "Informe o último salário." };
    var informado = opts.saldoFundo != null && String(opts.saldoFundo).trim() !== "";
    if (informado && !(Number(opts.saldoFundo) >= 0)) return { erro: "O saldo do fundo de 3,2% não pode ser negativo." };
    var r = rescisao(salario, o);
    if (r.erro) return r;
    var s = num(salario), adm = data(opts.admissao), sai = data(opts.saida);
    /* Depósitos de 3,2% só existem a partir da competência 10/2015 (LC 150, art. 34, §7º). */
    var inicioFundo = new Date(Math.max(adm.getTime(), Date.UTC(2015, 9, 1)));
    var inicioMes = new Date(Date.UTC(sai.getUTCFullYear(), sai.getUTCMonth(), 1));
    var inicioAno = new Date(Date.UTC(sai.getUTCFullYear(), 0, 1));
    var contaMeses = function (ini, fim) { var m = 0; while (somaMeses(ini, m + 1) <= fim) m++; return m; };
    var meses = inicioFundo < inicioMes ? contaMeses(inicioFundo, inicioMes) : 0;
    var mesesAnosAnteriores = inicioFundo < inicioAno ? contaMeses(inicioFundo, inicioAno) : 0;
    var mesesTrab = contaMeses(adm, somaDias(sai, 1));
    var venc = opts.feriasVencidas === true ? 1 : Math.floor(num(opts.feriasVencidas));
    var feriasTiradas = Math.max(0, Math.min(r.anos, Math.floor(contaMeses(inicioFundo, inicioMes) / 12)) - venc);
    /* Estimativa: salário de cada mês + 13ºs de anos anteriores + 1/3 das férias já tiradas, tudo pelo salário atual. */
    var fatorEstimado = meses + mesesAnosAnteriores / 12 + feriasTiradas / 3;
    var fundoContrato = informado ? r2(num(opts.saldoFundo)) : r2(0.032 * s * fatorEstimado);
    var baseVerbas = r.verbas.filter(function (v) { return ["saldo", "aviso", "13", "13_seg"].indexOf(v.cod) >= 0; })
      .reduce(function (t, v) { return t + v.valor; }, 0);
    /* Com saldo informado, o 3,2% sobre a 1ª parcela do 13º já está no saldo. */
    var adiant = r.descontos.filter(function (d) { return d.cod === "adiant13"; }).reduce(function (t, d) { return t + d.valor; }, 0);
    if (informado) baseVerbas -= adiant;
    var fundoVerbas = r2(baseVerbas * 0.032);
    r.descontos.forEach(function (d) { if (d.cod === "aviso_desc") d.detalhe = d.detalhe.replace("CLT art. 487 §2º", "LC 150, art. 23, §4º"); });
    var fundo = r2(fundoContrato + fundoVerbas);
    var recebeFundo = motivo === "sem_justa";
    var seguro = motivo === "sem_justa" && mesesTrab >= 15;
    return {
      motivo: motivo, anos: r.anos, diasAviso: r.diasAviso, diasIndenizados: r.diasIndenizados, fimProjetado: r.fimProjetado,
      avos13: r.avos13, avos13Seguinte: r.avos13Seguinte, avosFerias: r.avosFerias, feriasIntegrais: r.feriasIntegrais,
      verbas: r.verbas, descontos: r.descontos, proventos: r.proventos, totalDescontos: r.totalDescontos, liquidoVerbas: r.liquidoVerbas,
      fgtsVerbas: r.fgtsVerbas, mesesFundo: meses, mesesTrabalhados: mesesTrab, fundoEstimado: !informado,
      fundoContrato: fundoContrato, fundoVerbas: fundoVerbas, fundo: fundo, recebeFundo: recebeFundo,
      saqueFgts: recebeFundo, seguro: seguro, parcelasSeguro: seguro ? 3 : 0, valorSeguro: seguro ? SALARIO_MINIMO_2026 : 0,
      total: r2(r.liquidoVerbas + (recebeFundo ? fundo : 0))
    };
  }

  return {
    INSS_2026: INSS_2026, TETO_INSS: TETO_INSS, IRRF_2026: IRRF_2026,
    DEDUCAO_DEPENDENTE: DEDUCAO_DEPENDENTE, DESCONTO_SIMPLIFICADO: DESCONTO_SIMPLIFICADO,
    lerNumero: lerNumero, inss: inss, irrf: irrf, impostoTabela: impostoTabela, reducao: reducao,
    salarioLiquido: salarioLiquido, ganhoIsencao: ganhoIsencao, horasExtras: horasExtras,
    data: data, diasAviso: diasAviso, avos13: avos13, avosFerias: avosFerias, anosCompletos: anosCompletos,
    rescisao: rescisao, ferias: ferias, decimoTerceiro: decimoTerceiro, fgts: fgts,
    SD_2026: SD_2026, parcelasSeguro: parcelasSeguro, seguroDesemprego: seguroDesemprego, adicionalNoturno: adicionalNoturno,
    dsrHorasExtras: dsrHorasExtras, SF_2026: SF_2026, salarioFamilia: salarioFamilia,
    PLR_TABELA: PLR_TABELA, impostoPLR: impostoPLR, plr: plr, SALARIO_MINIMO_2026: SALARIO_MINIMO_2026,
    inssAutonomo: inssAutonomo, horaExtraNoturna: horaExtraNoturna,
    minutos: minutos, lerJornada: lerJornada, horasTrabalhadas: horasTrabalhadas, hhmm: hhmm,
    custoFuncionario: custoFuncionario, salarioPorHora: salarioPorHora, lerDuracao: lerDuracao, bancoHoras: bancoHoras, avisoPrevio: avisoPrevio, adicionalRisco: adicionalRisco, rescisaoDomestica: rescisaoDomestica
  };
});
