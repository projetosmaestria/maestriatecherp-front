import { campoDeBusca } from "../../helpers/mala_direta/filtros.js";
import { configBuscaPlanoFinanceiro, configBuscaCentroCusto, textoPlanoFinanceiro, textoCentroCusto } from "../../helpers/buscas/financeiro.js";
import { buscaDe, opcoesDe } from "../comum.js";

/*
 * Dados do pagamento do lote (view copyright_commissions/pagamento), usados em "Nova comissão" (prefixo co) e em
 * "Finalizar lote" (prefixo fl): vencimento, competência, tipo de pagamento, plano financeiro e centro de custo.
 */

const OBRIGATORIOS = { vencimento: "o vencimento", tipo_pagamento: "o tipo de pagamento", plano: "o plano financeiro", centro_custo: "o centro de custo" };

export function camposDePagamento(prefixo, tipos) {
    const $campo = (nome) => $(`#filtro_${prefixo}_${nome}`);
    const mostrarBusca = (nome, codigo, descricao) => {
        $campo(nome).val(codigo || "");
        $campo(`${nome}_texto`).val(codigo ? `${codigo} - ${descricao || ""}` : "");
        $(`#btnLimpar_${prefixo}_${nome}`).toggleClass("d-none", !codigo);
    };
    $campo("tipo_pagamento").append(opcoesDe(tipos));
    campoDeBusca({ nome: `${prefixo}_plano`, buscar: buscaDe(configBuscaPlanoFinanceiro()), texto: textoPlanoFinanceiro });
    campoDeBusca({ nome: `${prefixo}_centro_custo`, buscar: buscaDe(configBuscaCentroCusto()), texto: textoCentroCusto });
    // Digitar só os números: 012027 vira 01/2027
    $campo("competencia").on("input", function () {
        const n = this.value.replace(/\D/g, "").slice(0, 6);
        this.value = n.length > 2 ? `${n.slice(0, 2)}/${n.slice(2)}` : n;
    });

    const ler = () => Object.fromEntries(["vencimento", "competencia", "tipo_pagamento", "plano", "centro_custo"].map((nome) => [nome, String($campo(nome).val() || "").trim()]));
    return {
        ler,
        preencher: (d = {}) => {
            $campo("vencimento").val(d.vencimento || "");
            $campo("competencia").val(d.competencia || "");
            $campo("tipo_pagamento").val(d.tipo_pagamento || "");
            mostrarBusca("plano", d.plano, d.plano_nome);
            mostrarBusca("centro_custo", d.centro_custo, d.centro_custo_nome);
        },
        /** O que falta preencher ("" quando nada). */
        falta: () => {
            const valores = ler();
            const vazio = Object.keys(OBRIGATORIOS).find((nome) => !valores[nome]);
            if (vazio) return `Informe ${OBRIGATORIOS[vazio]}.`;
            return valores.competencia && !/^(0[1-9]|1[0-2])\/\d{4}$/.test(valores.competencia) ? "Informe a competência como mm/aaaa." : "";
        },
    };
}
