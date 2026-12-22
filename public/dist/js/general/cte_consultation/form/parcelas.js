import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { moeda } from "../../../helpers/acoes_registro.js";
import { arred, digitos } from "./numeros.js";
import { criarLinhas } from "./linhas.js";

/*
 * Parcelas do frete (viram os recebimentos do tomador ao gravar). São refeitas sozinhas quando o total ou a emissão muda,
 * até o usuário mexer numa parcela; depois disso só pelo botão "Gerar parcelas".
 */
export function criarParcelas({ total, emissao, tipos, somenteLeitura = false, aoMudar }) {
    let manual = false;
    let ativo = false;
    let espera = null;
    let pedido = 0;
    let ultima = "";
    let forma = { parcelas: 0, dias_primeira: 0, intervalo: 0 };
    let forcado = false;

    const linhas = criarLinhas({
        container: "#lista_parcelas", vazio: "Informe o valor do frete para gerar as parcelas.", somenteLeitura,
        colunas: [
            { campo: "vencimento", titulo: "Vencimento", tipo: "data", classes: "col-6 col-md-3" },
            { campo: "valor", titulo: "Valor (R$)", tipo: "numero", classes: "col-6 col-md-3" },
            { campo: "tipo", titulo: "Tipo de recebimento", tipo: "select", classes: "col-10 col-md-5", opcoes: tipos },
        ],
        aoMudar: () => { manual = true; resumo(); aoMudar(); },
    });

    const soma = () => arred(linhas.itens().reduce((s, x) => s + (Number(x.valor) || 0), 0));
    function resumo() {
        const n = linhas.itens().length;
        const diferenca = arred(total() - soma());
        $("#resumo_parcelas").toggleClass("text-danger", n > 0 && diferenca !== 0)
            .text(!n ? "" : diferenca ? `As parcelas somam ${moeda(soma())}: ${diferenca > 0 ? "faltam" : "sobram"} ${moeda(Math.abs(diferenca))} para o total do frete.` : `${n} parcela${n === 1 ? "" : "s"}, ${moeda(soma())}.`);
    }

    async function gerar(avisar) {
        const c = {
            total: total(), base: emissao(), forma: $("#forma").val() || 0, quantidade: digitos($("#forma_quantidade").val()) || 1, dias: digitos($("#forma_dias").val()) || 0,
            intervalo: digitos($("#forma_intervalo").val()) || 0, tipo: $("#forma_tipo").val() || 0,
        };
        if (!(c.total > 0) || !c.base) {
            if (avisar) toastr["warning"]("Informe a emissão e o valor do frete antes de gerar as parcelas.");
            else { linhas.definir([]); resumo(); }
            return;
        }
        const chave = JSON.stringify(c);
        if (!avisar && chave === ultima) return;
        ultima = chave;
        const meu = ++pedido;
        const r = await api_requisicao("POST", "/consulta_cte/cadastro/parcelas", c, { silencioso: true });
        if (meu !== pedido) return;
        if (!r.ok) { ultima = ""; if (avisar) avisarErroApi(r, "Gerar as parcelas"); return; }
        manual = false;
        forma = r.dados.forma;
        linhas.definir(r.dados.parcelas.map((x) => ({ vencimento: x.vencimento, valor: x.valor, tipo: x.tipo || "" })));
        resumo();
        if (forcado || avisar) aoMudar();
        forcado = false;
    }

    function agendar() {
        if (!ativo || somenteLeitura) return;
        if (manual) { resumo(); return; }
        clearTimeout(espera);
        espera = setTimeout(() => gerar(false), 400);
    }

    const camposForma = () => {
        const daForma = !!$("#forma").val();
        $("#forma_quantidade, #forma_dias, #forma_intervalo").prop("disabled", daForma);
    };

    $("#forma").on("change", () => { camposForma(); manual = false; forcado = true; agendar(); });
    $("#forma_quantidade, #forma_dias, #forma_intervalo, #forma_tipo").on("change", () => { manual = false; forcado = true; agendar(); });
    $("#btn_parcelas").on("click", () => gerar(true));

    return {
        agendar,
        itens: () => (ativo ? linhas.itens() : []),
        forma: () => forma,
        /** Liga ou desliga conforme a transação gera financeiro. */
        ativar(sim) {
            ativo = sim;
            $("#sem_financeiro").toggleClass("d-none", sim);
            $("#grupo_parcelas").toggleClass("d-none", !sim);
            agendar();
        },
        ativo: () => ativo,
        /** Forma e tipo padrão do tomador, sem trocar o que já foi escolhido. */
        padroes(p) {
            let mudou = false;
            for (const [seletor, valor] of [["#forma", p.forma_pagamento], ["#forma_tipo", p.tipo_recebimento]]) {
                if (valor && !$(seletor).val() && $(`${seletor} option[value="${valor}"]`).length) { $(seletor).val(String(valor)); mudou = true; }
            }
            if (mudou) { camposForma(); agendar(); }
        },
        definir(parcelas, f) {
            manual = true;
            forma = f;
            linhas.definir(parcelas);
            $("#forma_quantidade").val(f.parcelas || 1);
            $("#forma_dias").val(f.dias_primeira);
            $("#forma_intervalo").val(f.intervalo);
            if (parcelas[0]) $("#forma_tipo").val(String(parcelas[0].tipo));
            resumo();
        },
        pendencias() {
            if (!ativo) return [];
            const itens = linhas.itens();
            if (!itens.length) return total() > 0 ? ["Parcelas do frete"] : []; // sem frete: complemento só de imposto
            const p = [];
            if (linhas.marcarInvalidos((x) => [["vencimento", !x.vencimento || x.vencimento < emissao()], ["valor", !(x.valor > 0)], ["tipo", !Number(x.tipo)]].filter(([, ruim]) => ruim).map(([c]) => c))) {
                p.push("Vencimento (a partir da emissão), valor e tipo de recebimento de cada parcela");
            }
            if (soma() !== arred(total())) p.push(`Soma das parcelas (${moeda(soma())}) igual ao total do frete (${moeda(total())})`);
            return p;
        },
    };
}
