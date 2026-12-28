import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { itensMenu as montarItens, escapar, base, abrirTelaFiltrada } from "../../../helpers/acoes_registro.js";
import { buscarRecurso, buscarCelula } from "../../routings/form/buscas.js";
import { abrirEngenharia } from "./engenharia.js";
import { etiquetasDaOperacao } from "./etiquetas.js";

/*
 * Menu "Mais ações" de Operações/Apontamentos (botão ▾ da linha, rodapé da prévia e cartão do Kanban), com as ações do
 * menu de contexto da consulta de operações do SAX desktop (u_consultaoperacao: Apont. chão de fábrica, Alterar Recurso,
 * Alterar Célula de Trabalho, Imprimir Etiqueta do Selecionado) e as do painel web (engenharia, transferência,
 * substituição de componente, abrir a OP). Cada item tem a permissão própria (data-aviso-<ação> na .tela); sem ela o
 * item aparece e o clique mostra o aviso. A API confere de novo ao gravar (400.06, 400.07, 1038.03, 424.05).
 */

// Operações já carregadas (grid, Kanban e prévia), pela chave da linha
const registros = new Map();
export function lembrar(op) {
    if (op && op.id) registros.set(String(op.id), { ...(registros.get(String(op.id)) || {}), ...op });
}
export const obter = (id) => registros.get(String(id)) || null;

export function itensMenu(op) {
    return montarItens([
        ["Apontamento", [["apontamento", "fa-barcode", "Abrir apontamento"]]],
        ["Alterar a operação", [["recurso", "fa-cog", "Alterar recurso"], ["celula", "fa-industry", "Alterar célula de trabalho"]]],
        ["Imprimir", [
            ["etiqueta", "fa-tags", "Imprimir etiqueta"],
            ["etiqueta_entrada", "fa-sign-in-alt", "Etiquetas das entradas"],
            ["etiqueta_apontamento", "fa-stopwatch", "Etiquetas dos apontamentos"],
        ]],
        ["Produção", [
            ["engenharia", "fa-sitemap", "Engenharia do produto"],
            ["transferencia", "fa-dolly", "Solicitar transferência"],
            ["substituir", "fa-exchange-alt", "Substituir produto"],
            ["abrir_op", "fa-clipboard-list", "Abrir a ordem de produção"],
        ]],
    ], { atributo: "acao-operacao", codigo: op.id });
}

const tituloOp = (op) => `OP ${escapar(op.producao)} · ${escapar(op.prioridade ? `${op.prioridade}. ` : "")}${escapar(op.operacao || "")}`;

async function trocar(op, { rota, campo, registro, rotulo }) {
    const r = await api_requisicao("POST", `/operacoes/painel/${encodeURIComponent(op.id)}/${rota}`, { [campo]: registro.codigo });
    if (!r.ok) {
        await avisarErroApi(r, `Não foi possível alterar ${rotulo}`);
        return false;
    }
    toastr["success"](r.mensagem || "Alteração gravada.");
    return true;
}

function abrirOp(op) {
    // Listagem de ordens de produção já filtrada pela OP (filtro avançado "Número da ordem")
    abrirTelaFiltrada({
        chave: "ordens_producao",
        rota: "ppcp/production_orders",
        condicao: { op: "E", itens: [{ campo: "codigo", operador: "igual", valor: String(op.producao) }] },
        filtros: { texto: "", situacao: "", filial: "", data_inicial: "", data_final: "" },
    });
}

/**
 * Liga os itens do menu (delegado no documento). depoisDeAlterar(id) recarrega a grid/quadro e a prévia.
 */
export function ligarAcoesOperacao({ depoisDeAlterar }) {
    $(document).on("click", "[data-acao-operacao]", function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-operacao");
        const op = obter($(this).data("codigo"));
        if (!op) return toastr["warning"]("Recarregue a lista e tente de novo.");
        switch (acao) {
            case "apontamento":
                location.href = `${base()}/ppcp/operation_appointment?cod_barras=${encodeURIComponent(op.cod_barras || "")}`;
                break;
            case "recurso":
                buscarRecurso({
                    aoSelecionar: async (registro) => {
                        if (await trocar(op, { rota: "recurso", campo: "recurso_id", registro, rotulo: "o recurso" })) depoisDeAlterar(op.id);
                    },
                });
                break;
            case "celula":
                buscarCelula({
                    aoSelecionar: async (registro) => {
                        if (await trocar(op, { rota: "celula", campo: "celula_id", registro, rotulo: "a célula de trabalho" })) depoisDeAlterar(op.id);
                    },
                });
                break;
            case "etiqueta":
                location.href = `${base()}/ppcp/operation_labels?op=${encodeURIComponent(op.producao)}`;
                break;
            case "etiqueta_entrada":
                etiquetasDaOperacao(op, "ENTRADA", tituloOp(op));
                break;
            case "etiqueta_apontamento":
                etiquetasDaOperacao(op, "APONTAMENTO", tituloOp(op));
                break;
            case "engenharia":
                abrirEngenharia(op.id);
                break;
            case "transferencia":
                abrirEngenharia(op.id, { transferencia: true });
                break;
            case "substituir":
                abrirEngenharia(op.id, { substituir: true });
                break;
            case "abrir_op":
                abrirOp(op);
                break;
            default:
                break;
        }
    });
    return { tituloOp };
}
