import { base, itensMenu as montarItens, abrirTelaFiltrada, condicaoEm, consultar } from "../../../helpers/acoes_registro.js";
import { avisarErroApi } from "../../../helpers/api/requisicao.js";
import { nomeFornecedor } from "./listagem.js";
import { encerrarPlano, reabrirOcorrencia } from "./plano.js";

/*
 * Menu "Mais ações" da ocorrência (linha da grid e rodapé da prévia):
 *   - Encerrar plano de ação / Reabrir (1030.06), com as mesmas janelas do formulário;
 *   - Imprimir ocorrência (1030.05): PDF com espaço para as assinaturas, para entregar ao fornecedor;
 *   - do fornecedor: as outras ocorrências, nova ocorrência (1030.02), pedidos de compra (028.01), avaliação (1029.01)
 *     e cadastro (002.01).
 * Sem a permissão o item aparece e o clique mostra o aviso (data-aviso-* da .tela); a API confere de novo.
 */

const ocorrencias = new Map();

export function lembrar(r) {
    if (r && r.id !== undefined) ocorrencias.set(String(r.id), r);
}

export function itensMenu(r) {
    lembrar(r);
    const encerrada = r.situacao === "E";
    return montarItens([
        ["Plano de ação", [
            ["encerrar", "fa-check-circle", "Encerrar plano de ação", { indisponivel: encerrada ? "Esta ocorrência já está encerrada." : "" }],
            ["reabrir", "fa-undo", "Reabrir", { permissao: "encerrar", indisponivel: encerrada ? "" : "Esta ocorrência está aberta." }],
        ]],
        ["Relatórios", [["imprimir", "fa-print", "Imprimir ocorrência (PDF)"]]],
        ["Fornecedor", [
            ["do_fornecedor", "fa-exclamation-triangle", "Ocorrências do fornecedor"],
            ["nova", "fa-plus-circle", "Nova ocorrência para o fornecedor"],
            ["pedidos", "fa-file-invoice-dollar", "Pedidos de compra do fornecedor"],
            ["avaliacao", "fa-star-half-alt", "Avaliação do fornecedor"],
            ["fornecedor", "fa-truck", "Cadastro do fornecedor"],
        ]],
    ], { atributo: "acao-ocorrencia", codigo: r.id });
}

/** aoMudar(id): recarrega a grid e a prévia depois de encerrar ou reabrir; aoFiltrar(r): filtra a própria listagem. */
export function ligarAcoesOcorrencia({ aoMudar, aoFiltrar }) {
    $(document).on("click", "[data-acao-ocorrencia]", async function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-ocorrencia");
        const id = String($(this).data("codigo"));
        const r = ocorrencias.get(id);
        if (!r) return;
        const ir = (rota) => { location.href = `${base()}/${rota}`; };
        if (acao === "encerrar") {
            // O resultado de um encerramento anterior vem preenchido: lido na hora, para não usar o da lista já carregada
            let atual;
            try { atual = await consultar(`/fornecedor_ocorrencia/${encodeURIComponent(id)}`); } catch (erro) { avisarErroApi(erro, "Não foi possível encerrar"); return; }
            if (await encerrarPlano(id, atual.resultado)) aoMudar(id);
        }
        if (acao === "reabrir" && await reabrirOcorrencia(id)) aoMudar(id);
        if (acao === "imprimir") window.open(`${base()}/purchase/supplier_occurrences/imprimir/${encodeURIComponent(id)}`, "_blank", "noopener");
        if (acao === "do_fornecedor") aoFiltrar(r);
        if (acao === "nova") ir(`purchase/supplier_occurrences/create?fornecedor=${encodeURIComponent(r.fornecedor)}`);
        if (acao === "fornecedor") ir(`general/providers/view/${encodeURIComponent(r.fornecedor)}`);
        if (acao === "pedidos") {
            abrirTelaFiltrada({
                chave: "pedidos_compra", rota: "purchase/purchase_orders", condicao: condicaoEm("fornecedor", r.fornecedor, `${r.fornecedor} - ${nomeFornecedor(r)}`),
                filtros: { texto: "", situacao: "", filial: "", data_inicio: "", data_fim: "" },
            });
        }
        if (acao === "avaliacao") {
            // A Avaliação de fornecedores reabre a prévia do último fornecedor guardado na aba
            try { sessionStorage.setItem("painel_detalhe_avaliacao_fornecedor", JSON.stringify({ id: String(r.fornecedor) })); } catch (erro) { /* abre a tela sem a prévia */ }
            ir("purchase/supplier_rating");
        }
    });
}

