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
