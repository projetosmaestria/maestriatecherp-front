import { abrirBusca } from "../../../helpers/modal_busca.js";
import { configBuscaPlanoFinanceiro, textoPlanoFinanceiro, configBuscaCentroCusto, textoCentroCusto } from "../../../helpers/buscas/financeiro.js";
import { configBuscaFornecedor, textoFornecedor } from "../../../helpers/buscas/fornecedor.js";
import { configBuscaCliente, textoCliente } from "../../../helpers/buscas/cliente.js";

/*
 * Buscas da tela de descontos de cheques: conta do desconto (sem caixa, liberada ao usuário), planos financeiros,
 * centro de custo, fornecedor (o banco ou a factoring, busca compartilhada) e cliente dos cheques de entrada (busca
 * compartilhada). ligarBuscas($container, aoMudar) liga os [data-busca] (código escondido + texto + lupa).
 */

export const textoConta = (c) => `${c.codigo} - ${c.nome}${c.banco ? ` (banco ${c.banco}${c.agencia ? `, ag. ${c.agencia}` : ""}${c.conta_corrente ? `, c/c ${c.conta_corrente}` : ""})` : ""}`;

export const BUSCAS = {
    conta: {
        titulo: "Conta do desconto", endpoint: "/desconto_cheque/contas", placeholder: "Nome, banco, agência, conta ou código",
        item: (c) => ({
            titulo: c.nome, subtitulo: [c.banco && `Banco ${c.banco}`, c.agencia && `Ag. ${c.agencia}`, c.conta_corrente && `C/C ${c.conta_corrente}`].filter(Boolean).join(" · "),
            detalhes: [{ icone: "fa-building", texto: c.empresa }, { icone: "fa-hashtag", texto: `cód. ${c.codigo}` }],
        }),
        texto: textoConta,
    },
    plano: { ...configBuscaPlanoFinanceiro(), params: { ativo: "S", tipo: "O" }, texto: textoPlanoFinanceiro },
    centro: { ...configBuscaCentroCusto(), texto: textoCentroCusto },
    fornecedor: { ...configBuscaFornecedor({ titulo: "Fornecedor (o banco ou a factoring)" }), texto: textoFornecedor },
    cliente: { ...configBuscaCliente({ titulo: "Cliente dos cheques de entrada" }), texto: textoCliente },
};

export function definirCampo($c, id, tipo, registro) {
    $c.find(`#${id}`).val(registro ? registro.codigo : "");
    $c.find(`#${id}_texto`).val(registro ? BUSCAS[tipo].texto(registro) : "").removeClass("is-invalid");
}

/** Abre a busca do tipo; aoSelecionar(registro) / aoLimpar() / temValor(). */
export function buscar(tipo, { aoSelecionar, aoLimpar, temValor, titulo }) {
    const cfg = BUSCAS[tipo];
    abrirBusca({ ...cfg, ...(titulo ? { titulo } : {}), aoSelecionar, aoLimpar, temValor });
}

/** Liga as lupas do container. aoMudar(id, registro) roda depois de escolher ou limpar. */
export function ligarBuscas($c, aoMudar = () => {}) {
    $c.on("click", "[data-busca]", function () {
        if ($(this).prop("disabled") || $(this).closest(".desabilitado").length) return;
        const tipo = $(this).data("busca");
        const id = $(this).data("campo");
        buscar(tipo, {
            aoSelecionar: (r) => { definirCampo($c, id, tipo, r); aoMudar(id, r); },
            aoLimpar: () => { definirCampo($c, id, tipo, null); aoMudar(id, null); },
            temValor: () => !!$c.find(`#${id}`).val(),
        });
    });
}
