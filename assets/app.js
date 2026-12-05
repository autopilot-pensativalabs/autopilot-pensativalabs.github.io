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
