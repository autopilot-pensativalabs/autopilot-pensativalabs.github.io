/* Conta Certa — interface. Tudo roda no seu navegador; nada é enviado. */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var brl = function (v) { return (v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }); };
  var pct = function (v) { return (v * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + "%"; };
  var lerNumero = CalcCLT.lerNumero;
  function linha(nome, detalhe, valor, classe) {
    return "<tr><td>" + nome + (detalhe ? "<small>" + detalhe + "</small>" : "") + "</td><td class=\"v " + classe + "\">" + brl(valor) + "</td></tr>";
  }
  function ligar(ids, fn) {
    ids.forEach(function (id) { var el = $(id); if (el) { el.addEventListener("input", fn); el.addEventListener("change", fn); } });
    fn();
  }

  var ferramentas = {
    salario: function () {
      ligar(["bruto", "dependentes", "pensao", "outros"], function () {
        var r = CalcCLT.salarioLiquido(lerNumero($("bruto").value), {
          dependentes: lerNumero($("dependentes").value),
          pensao: lerNumero($("pensao").value),
          outros: lerNumero($("outros").value)
        });
        var ir = r.irrf;
        var detIr = ir.base > 0
          ? "Base " + brl(ir.base) + (ir.usaSimplificado ? " (desconto simplificado)" : "") +
            (ir.reducao > 0 ? " · redução Lei 15.270: " + brl(ir.reducao) : "")
          : "Isento";
        var rows = linha("Salário bruto", "", r.bruto, "prov") +
          linha("INSS", r.inss.teto ? "Limitado ao teto de " + brl(CalcCLT.TETO_INSS) : "Progressivo por faixa", r.inss.total, "desc") +
          linha("IRRF", detIr, ir.imposto, "desc");
        if (r.pensao) rows += linha("Pensão alimentícia", "", r.pensao, "desc");
        if (r.outros) rows += linha("Outros descontos", "", r.outros, "desc");
        $("verbas").innerHTML = rows;
        $("t-prov").textContent = brl(r.bruto);
        $("t-desc").textContent = brl(r.descontos);
        $("liquido").textContent = brl(r.liquido);
      });
    },

    inss: function () {
      ligar(["bruto"], function () {
        var r = CalcCLT.inss(lerNumero($("bruto").value));
        var rows = r.faixas.map(function (f) {
          return linha("Faixa " + f.faixa + " · " + pct(f.aliquota), "Sobre " + brl(f.parcela), f.valor, "desc");
        }).join("");
        $("verbas").innerHTML = rows || linha("Sem contribuição", "", 0, "desc");
        var bruto = lerNumero($("bruto").value);
        $("t-prov").textContent = brl(bruto);
        $("t-desc").textContent = bruto > 0 ? pct(r.total / bruto) : "0%";
        $("liquido").textContent = brl(r.total);
      });
    },

    isencao: function () {
      ligar(["bruto", "dependentes"], function () {
        var g = CalcCLT.ganhoIsencao(lerNumero($("bruto").value), { dependentes: lerNumero($("dependentes").value) });
        $("verbas").innerHTML =
          linha("IR pela tabela (sem a redução)", "Base " + brl(g.detalhe.base), g.semReducao, "desc") +
          linha("Redução da Lei 15.270/2025", "", g.detalhe.reducao, "prov") +
          linha("IR retido em 2026", "", g.comReducao, "desc");
        $("t-prov").textContent = brl(g.ganhoMensal);
        $("t-desc").textContent = brl(g.comReducao);
        $("liquido").textContent = brl(g.ganhoAnual);
      });
    },

    horas: function () {
      ligar(["bruto", "jornada", "qtd", "adicional", "outro"], function () {
        var sel = $("adicional").value;
        $("campo-outro").hidden = sel !== "outro";
        var adic = sel === "outro" ? lerNumero($("outro").value) / 100 : parseFloat(sel);
        var r = CalcCLT.horasExtras(lerNumero($("bruto").value), lerNumero($("jornada").value), lerNumero($("qtd").value), adic);
        $("verbas").innerHTML =
          linha("Valor da hora normal", "Salário ÷ " + (lerNumero($("jornada").value) || 220) + " h", r.valorHora, "prov") +
          linha("Valor da hora extra", "Hora normal + " + pct(adic), r.valorHoraExtra, "prov") +
          "<tr><td>Horas extras no mês</td><td class=\"v\">" + (r.quantidade || 0).toLocaleString("pt-BR") + " h</td></tr>";
        $("liquido").textContent = brl(r.total);
      });
    },

    rescisao: function () {
      function atualizar() {
        var motivo = $("motivo").value;
        var selAviso = $("aviso");
        var opcoes = motivo === "pedido" ? [["cumprido", "Cumprido (trabalhado)"], ["nao_cumprido", "Não cumprido (descontado)"]]
          : motivo === "justa" ? [] : [["indenizado", "Indenizado (pago sem trabalhar)"], ["trabalhado", "Trabalhado"]];
        var atual = selAviso.value;
        var chave = opcoes.map(function (o) { return o[0]; }).join();
        if (selAviso.dataset.chave !== chave) {
          selAviso.innerHTML = opcoes.map(function (o) { return "<option value=\"" + o[0] + "\">" + o[1] + "</option>"; }).join("");
          selAviso.dataset.chave = chave;
          if (chave.indexOf(atual) >= 0 && atual) selAviso.value = atual;
        }
        $("campo-aviso").hidden = motivo === "justa";
        var r = CalcCLT.rescisao(lerNumero($("bruto").value), {
          motivo: motivo, admissao: $("admissao").value, saida: $("saida").value, aviso: selAviso.value,
          feriasVencidas: lerNumero($("vencidas").value), saldoFgts: lerNumero($("saldofgts").value),
          adiantamento13: lerNumero($("adiant13").value)
        });
        if (r.erro) {
          $("verbas").innerHTML = "<tr><td colspan=\"2\">" + r.erro + "</td></tr>";
          $("t-prov").textContent = "—"; $("t-desc").textContent = "—"; $("liquido").textContent = "—";
          $("info").textContent = "";
          return;
        }
        var rows = r.verbas.map(function (v) { return linha(v.nome, v.detalhe, v.valor, "prov"); }).join("") +
          r.descontos.map(function (v) { return linha(v.nome, v.detalhe, v.valor, "desc"); }).join("");
        if (r.pctMulta) rows += linha("Multa do FGTS (" + pct(r.pctMulta) + ")", "Depositada na conta do FGTS, não paga no termo de rescisão", r.multaFgts, "prov");
        $("verbas").innerHTML = rows;
        $("t-prov").textContent = brl(r.proventos);
        $("t-desc").textContent = brl(r.totalDescontos);
        $("liquido").textContent = brl(r.total);
        var saque = r.saqueFgts === 1 ? "Pode sacar todo o saldo do FGTS." : r.saqueFgts ? "Pode sacar até 80% do saldo do FGTS." : "Não pode sacar o FGTS por este motivo.";
        var avisoTxt = motivo === "pedido" ? " · aviso de 30 dias" : motivo === "justa" ? " · sem aviso prévio" : " · aviso de " + r.diasAviso + " dias";
        $("info").textContent = r.anos + " ano(s) completo(s) de casa" + avisoTxt +
          (r.diasIndenizados ? " · contrato projetado até " + r.fimProjetado.split("-").reverse().join("/") : "") + ". " + saque;
      }
      ligar(["bruto", "motivo", "admissao", "saida", "aviso", "vencidas", "adiant13", "saldofgts"], atualizar);
    },

    domestica: function () {
      function atualizar() {
        var motivo = $("motivo").value;
        var selAviso = $("aviso");
        var opcoes = motivo === "pedido" ? [["cumprido", "Cumprido (trabalhado)"], ["nao_cumprido", "Não cumprido (descontado)"]]
          : motivo === "justa" ? [] : [["indenizado", "Indenizado (pago sem trabalhar)"], ["trabalhado", "Trabalhado"]];
        var atual = selAviso.value;
        var chave = opcoes.map(function (o) { return o[0]; }).join();
        if (selAviso.dataset.chave !== chave) {
          selAviso.innerHTML = opcoes.map(function (o) { return "<option value=\"" + o[0] + "\">" + o[1] + "</option>"; }).join("");
          selAviso.dataset.chave = chave;
          if (chave.indexOf(atual) >= 0 && atual) selAviso.value = atual;
        }
        $("campo-aviso").hidden = motivo === "justa";
        var r = CalcCLT.rescisaoDomestica(lerNumero($("bruto").value), {
          motivo: motivo, admissao: $("admissao").value, saida: $("saida").value, aviso: selAviso.value,
          feriasVencidas: lerNumero($("vencidas").value), saldoFundo: $("saldofundo").value.trim() === "" ? null : lerNumero($("saldofundo").value),
          adiantamento13: lerNumero($("adiant13").value)
        });
        if (r.erro) {
          $("verbas").innerHTML = "<tr><td colspan=\"2\">" + r.erro + "</td></tr>";
          $("t-prov").textContent = "—"; $("t-desc").textContent = "—"; $("liquido").textContent = "—";
          $("info").textContent = ""; $("rotulo-final").textContent = "Total a receber";
          return;
        }
        var rows = r.verbas.map(function (v) { return linha(v.nome, v.detalhe, v.valor, "prov"); }).join("") +
          r.descontos.map(function (v) { return linha(v.nome, v.detalhe, v.valor, "desc"); }).join("");
        var origem = (r.fundoEstimado ? "Estimativa de " + r.mesesFundo + " mês(es) de depósitos" + (r.mesesFundo && CalcCLT.data($("admissao").value) < CalcCLT.data("2015-10-01") ? ", só desde 10/2015" : "") : "Saldo informado") + " + 3,2% das verbas da rescisão";
        if (r.recebeFundo) rows += linha("Fundo de 3,2% (no lugar da multa)", origem + ". Sacado com o FGTS", r.fundo, "prov");
        $("verbas").innerHTML = rows;
        $("t-prov").textContent = brl(r.proventos);
        $("t-desc").textContent = brl(r.totalDescontos);
        $("liquido").textContent = brl(r.total);
        $("rotulo-final").textContent = r.recebeFundo ? "Total com o fundo de 3,2%" : "Total a receber";
        var avisoTxt = motivo === "pedido" ? " · aviso de 30 dias" : motivo === "justa" ? " · sem aviso prévio" : " · aviso de " + r.diasAviso + " dias";
        var fundoTxt = r.recebeFundo ? " Pode sacar o FGTS e o fundo de 3,2%." : " Não saca o FGTS; o fundo de 3,2% (" + brl(r.fundo) + (r.fundoEstimado ? ", estimado" : "") + ") volta para o empregador.";
        var seguroTxt = motivo !== "sem_justa" ? " Sem seguro-desemprego." : r.seguro ? " Seguro-desemprego: até 3 parcelas de " + brl(r.valorSeguro) + "."
          : " Seguro-desemprego: exige 15 meses como doméstica nos últimos 24 (este contrato tem " + r.mesesTrabalhados + " meses; outros empregos domésticos também contam).";
        $("info").textContent = r.anos + " ano(s) completo(s) de trabalho" + avisoTxt +
          (r.diasIndenizados ? " · contrato projetado até " + r.fimProjetado.split("-").reverse().join("/") : "") + "." + fundoTxt + seguroTxt;
      }
      ligar(["bruto", "motivo", "admissao", "saida", "aviso", "vencidas", "adiant13", "saldofundo"], atualizar);
    },

    ferias: function () {
      ligar(["bruto", "media", "dias", "vender", "dependentes"], function () {
        var r = CalcCLT.ferias(lerNumero($("bruto").value), {
          media: lerNumero($("media").value), dias: $("dias").value.trim() === "" ? 30 : lerNumero($("dias").value),
          vender: $("vender").checked, dependentes: lerNumero($("dependentes").value)
        });
        var ir = r.irrf;
        var rows = linha("Férias (" + r.diasGozo + " dias)", "", r.ferias, "prov") + linha("1/3 constitucional", "", r.terco, "prov");
        if (r.diasAbono) rows += linha("Abono pecuniário (" + r.diasAbono + " dias vendidos)", "Sem INSS e sem IR", r.abono, "prov") +
          linha("1/3 sobre o abono", "Sem INSS", r.tercoAbono, "prov");
        rows += linha("INSS", "Sobre férias + 1/3", r.inss, "desc") +
          linha("IRRF", ir.imposto > 0 || ir.impostoTabela > 0 ? "Base " + brl(ir.base) + (ir.usaSimplificado ? " (desconto simplificado)" : "") + (ir.reducao > 0 ? " · redução Lei 15.270: " + brl(ir.reducao) : "") : "Isento", ir.imposto, "desc");
        $("verbas").innerHTML = rows;
        $("t-prov").textContent = brl(r.bruto);
        $("t-desc").textContent = brl(r.inss + ir.imposto);
        $("liquido").textContent = brl(r.liquido);
      });
    },

    decimo: function () {
      ligar(["bruto", "media", "meses", "dependentes"], function () {
        var m = $("meses").value;
        var r = CalcCLT.decimoTerceiro(lerNumero($("bruto").value), {
          media: lerNumero($("media").value), meses: m === "" ? 12 : lerNumero(m), dependentes: lerNumero($("dependentes").value)
        });
        $("verbas").innerHTML =
          linha("13º salário bruto", r.meses + "/12 de " + brl(r.remuneracao), r.bruto, "prov") +
          linha("1ª parcela (até 30 de novembro)", "Metade do bruto, sem descontos", r.primeira, "prov") +
          linha("INSS", "Sobre o 13º inteiro, cobrado na 2ª parcela", r.inss, "desc") +
          linha("IRRF", r.irrf > 0 || r.impostoTabela > 0 ? "Base " + brl(r.base) + (r.reducao > 0 ? " · redução Lei 15.270: " + brl(r.reducao) : "") : "Isento", r.irrf, "desc");
        $("t-prov").textContent = brl(r.primeira);
        $("t-desc").textContent = brl(r.liquidoTotal);
        $("liquido").textContent = brl(r.segunda);
      });
    },

    fgts: function () {
      ligar(["bruto", "meses", "saldo", "aliquota"], function () {
        var r = CalcCLT.fgts(lerNumero($("bruto").value), {
          meses: lerNumero($("meses").value), saldo: lerNumero($("saldo").value), aliquota: parseFloat($("aliquota").value)
        });
        $("verbas").innerHTML =
          linha("Depósito mensal", "", r.mensal, "prov") +
          linha("Depósitos de " + r.meses + " mes(es)", "", r.depositosMensais, "prov") +
          linha("FGTS do 13º", "Proporcional aos meses", r.sobre13, "prov") +
          linha("FGTS do 1/3 de férias", "Proporcional aos meses", r.sobreTerco, "prov") +
          linha("Multa de 40% (dispensa sem justa causa)", "Sobre o saldo estimado", r.multa40, "prov") +
          linha("Multa de 20% (acordo)", "Sobre o saldo estimado", r.multa20, "prov");
        $("t-prov").textContent = brl(r.depositado);
        $("t-desc").textContent = brl(r.saldoFinal + r.multa40);
        $("liquido").textContent = brl(r.saldoFinal);
      });
    },

    seguro: function () {
      ligar(["s1", "s2", "s3", "solicitacao", "mesestrab"], function () {
        var r = CalcCLT.seguroDesemprego([lerNumero($("s1").value), lerNumero($("s2").value), lerNumero($("s3").value)], {
          solicitacao: lerNumero($("solicitacao").value), meses: lerNumero($("mesestrab").value)
        });
        $("verbas").innerHTML =
          linha("Média dos salários", "", r.media, "prov") +
          linha("Valor de cada parcela", r.parcela === CalcCLT.SD_2026.teto ? "Teto de 2026" : r.parcela === CalcCLT.SD_2026.minimo ? "Piso: salário mínimo" : "", r.parcela, "prov") +
          "<tr><td>Número de parcelas" + (r.parcelas ? "" : "<small>Sem direito: são exigidos pelo menos " + r.minimoMeses + " meses trabalhados para esta solicitação</small>") + "</td><td class=\"v\">" + r.parcelas + "</td></tr>";
        $("t-prov").textContent = brl(r.parcela);
        $("t-desc").textContent = String(r.parcelas);
        $("liquido").textContent = brl(r.total);
      });
    },

    noturno: function () {
      ligar(["bruto", "jornada", "horasnot", "tipo"], function () {
        var tipo = $("tipo").value;
        var r = CalcCLT.adicionalNoturno(lerNumero($("bruto").value), lerNumero($("jornada").value), lerNumero($("horasnot").value), tipo === "urbano" ? "urbano" : "rural");
        var fmtH = function (h) { return (h || 0).toLocaleString("pt-BR", { maximumFractionDigits: 2 }) + " h"; };
        $("verbas").innerHTML =
          linha("Valor da hora normal", "Salário ÷ " + (lerNumero($("jornada").value) || 220) + " h", r.valorHora, "prov") +
          "<tr><td>Horas noturnas consideradas<small>" + (tipo === "urbano" ? fmtH(r.horasRelogio) + " no relógio × 60 ÷ 52,5 (hora noturna reduzida)" : "Sem hora reduzida no trabalho rural") + "</small></td><td class=\"v\">" + fmtH(r.horasNoturnas) + "</td></tr>" +
          linha("Adicional por hora (" + pct(r.percentual) + ")", "", r.adicionalHora, "prov") +
          linha("Horas noturnas com adicional", "Hora normal + " + pct(r.percentual) + ", vezes as horas consideradas", r.valorHorasComAdicional, "prov");
        $("liquido").textContent = brl(r.total);
      });
    },

    dsr: function () {
      ligar(["bruto", "jornada", "qtd", "adicional", "uteis", "domingos"], function () {
        var r = CalcCLT.dsrHorasExtras(lerNumero($("bruto").value), lerNumero($("jornada").value), lerNumero($("qtd").value),
          parseFloat($("adicional").value), lerNumero($("uteis").value), lerNumero($("domingos").value));
        $("verbas").innerHTML =
          linha("Valor da hora extra", "Hora normal de " + brl(r.valorHora) + " + adicional", r.valorHoraExtra, "prov") +
          linha("Horas extras do mês", "", r.horasExtras, "prov") +
          linha("DSR sobre as horas extras", r.diasUteis > 0 ? "Horas extras ÷ " + r.diasUteis + " dias úteis × " + r.domingosFeriados + " domingos e feriados" : "Informe os dias úteis do mês", r.dsr, "prov");
        $("t-prov").textContent = brl(r.horasExtras);
        $("t-desc").textContent = brl(r.dsr);
        $("liquido").textContent = brl(r.total);
      });
    },

    familia: function () {
      ligar(["bruto", "filhos"], function () {
        var rem = lerNumero($("bruto").value);
        var r = CalcCLT.salarioFamilia(rem, lerNumero($("filhos").value));
        var lim = brl(CalcCLT.SF_2026.limite);
        $("verbas").innerHTML = !rem ? "<tr><td>Informe a remuneração mensal</td><td class=\"v\">—</td></tr>" : r.direito
          ? linha("Cota por filho", "Filho até 14 anos ou inválido", CalcCLT.SF_2026.cota, "prov") +
            "<tr><td>Filhos considerados</td><td class=\"v\">" + r.filhos + "</td></tr>"
          : "<tr><td>Sem direito<small>O salário-família é pago a quem recebe até " + lim + " por mês</small></td><td class=\"v\">—</td></tr>";
        $("liquido").textContent = brl(r.total);
      });
    },

    plr: function () {
      ligar(["bruto", "anterior", "irant"], function () {
        var r = CalcCLT.plr(lerNumero($("bruto").value), { anterior: lerNumero($("anterior").value), irAnterior: lerNumero($("irant").value) });
        var det = r.aliquota ? "Base anual " + brl(r.baseAnual) + " × " + pct(r.aliquota) + " − " + brl(r.deduzir) : "Isento até " + brl(CalcCLT.PLR_TABELA[0].ate) + " no ano";
        var rows = linha("PLR recebida agora", "", r.valor, "prov") +
          linha("Imposto sobre a PLR do ano", det, r.impostoAnual, "desc");
        if (r.irAnterior) rows += linha("IR já retido em PLR anterior", r.irEstimado ? "Estimado pela tabela; informe o valor real se souber" : "Abatido do imposto do ano", r.irAnterior, "prov");
        rows += linha("IR desta parcela", "", r.ir, "desc");
        $("verbas").innerHTML = rows;
        $("t-prov").textContent = brl(r.valor);
        $("t-desc").textContent = brl(r.ir);
        $("liquido").textContent = brl(r.liquido);
      });
    },

    autonomo: function () {
      function mostrar() {
        var tipo = $("tipo").value;
        $("campo-valor").hidden = tipo === "simplificado" || tipo === "mei";
        $("campo-atividade").hidden = tipo !== "mei";
      }
      ligar(["tipo", "bruto", "atividade"], function () {
        mostrar();
        var tipo = $("tipo").value;
        var r = CalcCLT.inssAutonomo(tipo, lerNumero($("bruto").value), $("atividade").value);
        var nota = r.ajuste === "minimo" ? "Abaixo do salário mínimo: a contribuição mínima é sobre " + brl(r.base)
          : r.ajuste === "teto" ? "Limitado ao teto de " + brl(CalcCLT.TETO_INSS)
          : r.ajuste === "complementar" ? "Abaixo do salário mínimo: é preciso complementar a contribuição por conta própria"
          : (tipo === "individual" && !lerNumero($("bruto").value)) ? "Informe quanto recebe; sem valor, vale o mínimo" : "";
        var nomes = { individual: "Contribuição de 20%", simplificado: "Plano simplificado (11% do salário mínimo)",
          prestador: "Retenção de 11% pela empresa", mei: "INSS do MEI (5% do salário mínimo)" };
        var rows = linha("Base de cálculo", nota, r.base, "prov") + linha(nomes[tipo] || nomes.individual, "", r.contribuicao, "desc");
        if (r.extra) rows += linha(r.extra === 1 ? "ICMS" : r.extra === 5 ? "ISS" : "ICMS + ISS", "Valor fixo do DAS", r.extra, "desc");
        $("verbas").innerHTML = rows;
        $("liquido").textContent = brl(r.guia);
        $("rotulo-final").textContent = tipo === "prestador" ? "Retido pela empresa no mês" : "Total da guia no mês";
      });
    },

    henoturna: function () {
      ligar(["bruto", "jornada", "horas", "adicional", "tipo"], function () {
        var tipo = $("tipo").value === "urbano" ? "urbano" : "rural";
        var r = CalcCLT.horaExtraNoturna(lerNumero($("bruto").value), lerNumero($("jornada").value), lerNumero($("horas").value), parseFloat($("adicional").value), tipo);
        var fmtH = function (h) { return (h || 0).toLocaleString("pt-BR", { maximumFractionDigits: 2 }) + " h"; };
        $("verbas").innerHTML =
          linha("Valor da hora normal", "", r.valorHora, "prov") +
          linha("Hora noturna", "Hora normal + " + pct(r.adicionalNoturno), r.valorHoraNoturna, "prov") +
          linha("Hora extra noturna", "Hora noturna + " + pct(r.adicionalHE), r.valorHoraExtraNoturna, "prov") +
          "<tr><td>Horas consideradas<small>" + (tipo === "urbano" ? fmtH(r.horasRelogio) + " no relógio × 60 ÷ 52,5" : "Sem hora reduzida no trabalho rural") + "</small></td><td class=\"v\">" + fmtH(r.horasConsideradas) + "</td></tr>";
        $("liquido").textContent = brl(r.total);
      });
    },

    custo: function () {
      ligar(["bruto", "regime", "rat", "terceiros", "vt", "beneficios"], function () {
        var regime = $("regime").value, tercTxt = $("terceiros").value.trim();
        $("campo-rat").hidden = !(regime === "presumido" || regime === "anexo4");
        $("campo-terc").hidden = regime !== "presumido";
        var r = CalcCLT.custoFuncionario(lerNumero($("bruto").value), { regime: regime, rat: parseFloat($("rat").value),
          terceiros: tercTxt === "" ? null : lerNumero(tercTxt) / 100,
          vt: lerNumero($("vt").value), beneficios: lerNumero($("beneficios").value) });
        var a = r.aliquotas, rows = linha("Salário", "", r.salario, "prov") +
          linha("Provisão do 13º", "1/12 do salário", r.provisao13, "desc") +
          linha("Provisão do 1/3 de férias", "O salário do mês de férias já está no salário mensal", r.provisaoFerias, "desc");
        if (regime === "simples") rows += "<tr><td>INSS patronal, RAT e terceiros<small>Já pagos na guia do Simples (DAS)</small></td><td class=\"v\">—</td></tr>";
        if (a.inss) rows += linha("INSS patronal (" + pct(a.inss) + ")", "Sobre salário, 13º e férias", r.encargos.inss, "desc");
        if (a.rat) rows += linha("RAT (" + pct(a.rat) + ")", "Seguro de acidente de trabalho", r.encargos.rat, "desc");
        if (a.terceiros) rows += linha("Terceiros (" + pct(a.terceiros) + ")", "Sistema S, salário-educação, Incra", r.encargos.terceiros, "desc");
        rows += linha("FGTS (8%)", "Sobre salário, 13º e férias", r.encargos.fgts, "desc");
        if (r.vt) rows += linha("Vale-transporte (parte da empresa)", "Desconto de até 6% do salário: " + brl(r.vtDesconto), r.vt, "desc");
        if (r.beneficios) rows += linha("Outros benefícios", "", r.beneficios, "desc");
        $("verbas").innerHTML = rows;
        $("t-prov").textContent = brl(r.salario);
        $("t-desc").textContent = brl(r.total - r.salario);
        $("liquido").textContent = brl(r.total);
        $("nota-custo").textContent = r.salario
          ? (r.acimaMinimoMEI ? "Atenção: o empregado do MEI só pode receber 1 salário mínimo (" + brl(CalcCLT.SALARIO_MINIMO_2026) + ") ou o piso da categoria. " : "") +
            r.percentualSobreSalario.toLocaleString("pt-BR") + "% acima do salário. No ano: " + brl(r.anual) + " (12 salários + 13º + 1/3 de férias, com encargos). Não inclui FAP, desoneração da folha, rescisão nem convenção coletiva."
          : "Informe o salário.";
      });
    },

    porhora: function () {
      var NOTA_HORA = "Valores brutos, exceto a hora líquida (sem dependentes nem outros descontos). Adicionais fixos, como noturno e insalubridade, entram na base da hora extra.";
      ligar(["modo", "bruto", "semana"], function () {
        var modo = $("modo").value;
        $("rotulo-valor").textContent = modo === "hora" ? "Valor da hora" : "Salário bruto mensal";
        $("rotulo-final").textContent = modo === "hora" ? "Salário mensal (média)" : "Salário por hora";
        var r = CalcCLT.salarioPorHora(lerNumero($("bruto").value), lerNumero($("semana").value), modo);
        var rows = (modo === "hora" ? linha("Salário mensal (média)", "Hora × " + r.divisor + ", já com o descanso semanal; muda conforme domingos, feriados e faltas", r.salario, "prov")
            : linha("Hora bruta", "Salário ÷ " + r.divisor, r.hora, "prov")) +
          linha("Hora líquida (média)", "Após INSS e IR: líquido de " + brl(r.liquido) + " ÷ " + r.divisor + "; horas extras têm desconto maior", r.horaLiquida, "prov") +
          linha("Valor do dia", "Salário ÷ 30", r.dia, "prov") +
          linha("Hora extra de 50%", "", r.horaExtra50, "prov") +
          linha("Hora em dobro (100%)", "Domingo ou feriado trabalhado sem folga (Lei 605, art. 9º) ou se a convenção prever", r.horaExtra100, "prov");
        $("verbas").innerHTML = rows;
        $("t-prov").textContent = r.divisor.toLocaleString("pt-BR") + " h/mês";
        $("t-desc").textContent = brl(r.horaLiquida);
        $("liquido").textContent = brl(modo === "hora" ? r.salario : r.hora);
        $("nota-hora").textContent = (r.ajuste === "limite" ? "Usando 44 h: a CLT limita a jornada normal a 44 horas por semana; o que passar disso é hora extra (use a calculadora de horas extras). "
            : r.ajuste === "padrao" ? "Horas por semana vazias ou inválidas: usando 44 h. " : "") +
          (r.abaixoMinimo ? "Atenção: hora abaixo do mínimo de R$ 7,37 (salário mínimo de R$ 1.621 ÷ 220). Na jornada parcial vale o mínimo proporcional. " : "") +
          NOTA_HORA;
      });
    },

    banco: function () {
      ligar(["bruto", "credito", "debito", "semana", "adicional", "acordo", "inicio"], function () {
        var r = CalcCLT.bancoHoras({ salario: lerNumero($("bruto").value), credito: $("credito").value, debito: $("debito").value,
          horasSemana: lerNumero($("semana").value), adicional: parseFloat($("adicional").value), acordo: $("acordo").value, inicio: $("inicio").value });
        var H = CalcCLT.hhmm, linhaH = function (nome, det, val) { return "<tr><td>" + nome + (det ? "<small>" + det + "</small>" : "") + "</td><td class=\"v\">" + val + "</td></tr>"; };
        if (r.erro) { $("verbas").innerHTML = linhaH(r.erro, "", "—"); $("t-prov").textContent = "—"; $("t-desc").textContent = "—"; $("liquido").textContent = "—"; return; }
        var rows = linhaH("Saldo do banco", r.saldo > 0 ? "A empresa deve compensar com folgas" : r.saldo < 0 ? "Saldo negativo: horas a compensar" : "Banco zerado", H(r.saldo)) +
          linha("Valor da hora", "Salário ÷ " + r.divisor + (r.ajuste === "limite" ? " (acima de 44 h: usando 44 h)" : r.ajuste === "padrao" ? " (horas por semana inválidas ou vazias: usando 44 h)" : ""), r.hora, "prov");
        if (r.saldo > 0) rows += linha("Se for pago como hora extra", (r.saldo / 60).toLocaleString("pt-BR", { maximumFractionDigits: 2 }) + " h × hora + " + pct(r.adicional), r.valorSaldo, "prov");
        if (r.saldo < 0) rows += linha("Valor das horas devidas", "Sem adicional. Desconto na rescisão só se o acordo previr, e é contestado na Justiça", r.valorDevido, "desc");
        if (r.prazo) {
          var p = r.prazo.split("-").reverse().join("/");
          rows += linhaH("Prazo para compensar", r.vencido ? (r.saldo > 0 ? "Venceu: em regra, as horas a mais não compensadas devem ser pagas como extras (art. 59, §2º)" : r.saldo < 0 ? "Venceu: horas a menos não compensadas no prazo, em geral, não podem mais ser cobradas; confira o acordo" : "Período encerrado") : r.diasRestantes === 0 ? "Vence hoje" : "Faltam " + r.diasRestantes + " dias", p);
        }
        $("verbas").innerHTML = rows;
        $("t-prov").textContent = H(r.credito);
        $("t-desc").textContent = H(r.debito);
        $("liquido").textContent = H(r.saldo);
      });
    },

    aviso: function () {
      ligar(["admissao", "dataaviso", "bruto", "quem", "forma"], function () {
        var pedido = $("quem").value === "pedido", op = $("forma").options;
        op[0].textContent = pedido ? "Não vou cumprir" : "Indenizado (sem trabalhar)";
        op[1].textContent = pedido ? "Vou cumprir (trabalhar)" : "Trabalhado";
        var r = CalcCLT.avisoPrevio({ admissao: $("admissao").value, dataAviso: $("dataaviso").value, salario: lerNumero($("bruto").value),
          quem: $("quem").value, forma: $("forma").value });
        var txt = function (nome, det, val) { return "<tr><td>" + nome + (det ? "<small>" + det + "</small>" : "") + "</td><td class=\"v\">" + val + "</td></tr>"; };
        if (r.erro) { $("verbas").innerHTML = txt(r.erro, "", "—"); $("t-prov").textContent = "—"; $("t-desc").textContent = "—"; $("liquido").textContent = "—"; return; }
        var fim = r.fim.split("-").reverse().join("/");
        var rows = txt("Dias de aviso", r.quem === "pedido" ? "Pedido de demissão: 30 dias" : "30 + 3 × " + r.anos + (r.anos === 1 ? " ano" : " anos") + (r.teto ? " (máximo de 90)" : ""), r.dias + " dias") +
          (r.naoCumpre ? txt("Saída", "Sem cumprir o aviso, o contrato termina na data do aviso", fim)
            : txt("Último dia do aviso", r.forma === "indenizado" ? "Data de saída na carteira (projeção do aviso)" : "Último dia de trabalho", fim));
        if (r.quem === "acordo" && r.forma === "indenizado") rows += txt("Dias pagos no acordo", "Metade do aviso (CLT, art. 484-A)", String(r.diasPagos).replace(".", ",") + " dias");
        if (!r.naoCumpre) rows += linha(r.forma === "indenizado" ? "Valor do aviso indenizado" : "Salário dos dias de aviso", "Salário ÷ 30 × " + String(r.diasPagos).replace(".", ","), r.valor, "prov");
        if (r.reducao) rows += txt("Redução de jornada", "Você escolhe: sair 2 horas mais cedo por dia ou faltar 7 dias corridos (fixos, mesmo com aviso maior), sem desconto", "—");
        if (r.naoCumpre) rows += linha("Desconto se não cumprir", "A empresa pode descontar o salário dos dias não trabalhados, ou dispensar você do aviso", r.descontoNaoCumprido, "desc");
        $("verbas").innerHTML = rows;
        $("t-prov").textContent = r.anos + (r.anos === 1 ? " ano" : " anos");
        $("t-desc").textContent = fim;
        $("liquido").textContent = brl(r.valor);
        var nota = !lerNumero($("bruto").value) ? "Informe o salário para ver o valor. "
          : r.naoCumpre ? "Quem pede demissão e não cumpre o aviso não recebe valor de aviso. "
          : r.forma === "indenizado" ? "Sobre o aviso indenizado incide FGTS, mas não INSS nem imposto de renda. O aviso indenizado conta como tempo de serviço: entra no 13º, nas férias e no FGTS até " + fim + ". "
          : "Sobre o salário dos dias de aviso trabalhado incidem INSS, IR e FGTS normalmente. ";
        if (r.quem === "acordo") nota += r.forma === "indenizado" ? "No acordo, contar a projeção pelo prazo inteiro é um entendimento comum, não regra expressa da lei. " : "No acordo, a lei não trata da redução de jornada no aviso trabalhado. ";
        $("nota-aviso").textContent = nota + "Use o salário com a média de horas extras e outras variáveis.";
      });
    },

    risco: function () {
      ligar(["bruto", "modo", "grau", "baseins"], function () {
        var modo = $("modo").value;
        $("campo-grau").hidden = modo === "periculosidade";
        $("campo-base").hidden = modo === "periculosidade";
        var r = CalcCLT.adicionalRisco(lerNumero($("bruto").value), { modo: modo, grau: $("grau").value, baseInsalubridade: lerNumero($("baseins").value) });
        var detIns = pct(r.percentualInsalubridade) + " de " + brl(r.baseInsalubridade) + (r.baseConvencao ? " (base da convenção)" : " (salário mínimo 2026)");
        var rows = linha("Salário-base", "", r.salario, "prov");
        if (modo === "comparar") {
          rows += linha("Insalubridade" + (r.escolhido === "insalubridade" && !r.empate ? " ← maior" : ""), detIns, r.insalubridade, "prov") +
            linha("Periculosidade" + (r.escolhido === "periculosidade" && !r.empate ? " ← maior" : ""), "30% do salário-base", r.periculosidade, "prov");
        } else if (modo === "periculosidade") rows += linha("Periculosidade", "30% do salário-base", r.periculosidade, "prov");
        else rows += linha("Insalubridade", detIns, r.insalubridade, "prov");
        $("verbas").innerHTML = rows;
        $("t-prov").textContent = brl(r.salario);
        $("t-desc").textContent = brl(r.adicional);
        $("liquido").textContent = brl(r.total);
        var semSal = !r.salario && modo !== "insalubridade";
        if (semSal) { $("t-desc").textContent = "—"; $("liquido").textContent = "—"; }
        $("nota-risco").textContent = (semSal ? "Informe o salário-base. "
            : modo === "comparar" ? (r.empate ? "Os dois dão o mesmo valor. " : "Não se acumulam: vale o maior, " + r.escolhido + ". ") : "") +
          (r.baseConvencao && r.baseInsalubridade < CalcCLT.SALARIO_MINIMO_2026 && modo !== "periculosidade" ? "Atenção: a base informada é menor que o salário mínimo; confira a convenção. " : "") +
          "Valor bruto: INSS e IR incidem sobre o adicional, que também entra nas horas extras, 13º, férias e FGTS. O direito e o grau dependem de laudo técnico (NR-15 e NR-16).";
      });
    },

    ponto: function () {
      ligar(["entrada", "saidaint", "voltaint", "saida", "jornadadia"], function () {
        var r = CalcCLT.horasTrabalhadas({ entrada: $("entrada").value, saidaIntervalo: $("saidaint").value,
          voltaIntervalo: $("voltaint").value, saida: $("saida").value, jornada: $("jornadadia").value });
        var H = CalcCLT.hhmm, dec = function (v) { return v.toLocaleString("pt-BR", { maximumFractionDigits: 2 }) + " h"; };
        var linhaH = function (nome, det, val) { return "<tr><td>" + nome + (det ? "<small>" + det + "</small>" : "") + "</td><td class=\"v\">" + val + "</td></tr>"; };
        if (r.erro) { $("verbas").innerHTML = linhaH(r.erro, "", "—"); $("t-prov").textContent = "—"; $("t-desc").textContent = "—"; $("liquido").textContent = "—"; return; }
        var saldoTxt = r.saldo > 0 ? "Hora extra" : r.saldo < 0 ? "Falta" : "Sem saldo";
        var det = r.podeTolerancia ? "Pode não contar se nenhuma marcação passou de 5 min do horário (tolerância da CLT)" : (r.saldo ? dec(Math.abs(r.saldoDecimal)) : "");
        var rows = linhaH("Horas trabalhadas", dec(r.decimal), H(r.trabalhado)) +
          linhaH("Intervalo", "", H(r.intervalo)) +
          linhaH("Jornada contratada", r.jornadaPadrao ? "Campo vazio: usando 8 h" : "", H(r.jornada)) +
          linhaH(saldoTxt + " no dia", det, H(r.saldo));
        if (r.alerta) rows += linhaH("Atenção", r.alerta, "—");
        $("verbas").innerHTML = rows;
        $("t-prov").textContent = H(r.trabalhado);
        $("t-desc").textContent = H(r.intervalo);
        $("liquido").textContent = (r.saldo > 0 ? "+" : "") + H(r.saldo);
      });
    },

    conversor: function () {
      var cat = document.querySelector("main").dataset.categoria;
      var C = ConvCC.CATEGORIAS[cat];
      var ids = Object.keys(C.unidades);
      function atualizar() {
        var v = lerNumero($("valor").value);
        var de = $("de").value, para = $("para").value;
        var res = ConvCC.converter(cat, v, de, para);
        $("res").innerHTML = ConvCC.formatar(res) + " <small>" + ConvCC.simbolo(cat, para) + "</small>";
        $("frase").textContent = ConvCC.formatar(v) + " " + C.unidades[de].nome + " = " + ConvCC.formatar(res) + " " + C.unidades[para].nome;
        var abaixo = cat === "temperatura" && ConvCC.converter(cat, v, de, "K") < 0;
        if (abaixo) $("frase").textContent = "Esse valor está abaixo do zero absoluto (0 K = −273,15 °C) e não existe fisicamente.";
        $("todas").innerHTML = ids.map(function (id) {
          return "<tr><td>" + C.unidades[id].nome + "</td><td class=\"v\">" + ConvCC.formatar(ConvCC.converter(cat, v, de, id)) + " " + ConvCC.simbolo(cat, id) + "</td></tr>";
        }).join("");
      }
      $("trocar").addEventListener("click", function () {
        var a = $("de").value; $("de").value = $("para").value; $("para").value = a; atualizar();
      });
      ligar(["valor", "de", "para"], atualizar);
    }
  };

  var main = document.querySelector("main[data-ferramenta]");
  if (main && ferramentas[main.dataset.ferramenta]) ferramentas[main.dataset.ferramenta]();
})();
