import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { itensMenu, janela, tabela as tabelaHtml, moeda, dataBr, escapar, base } from "../../../helpers/acoes_registro.js";

/*
 * Menu "Mais ações" de Créditos de fornecedores (linha da grid e rodapé da prévia). O desktop não tem menu de botão
 * direito nesta tela; as ações são atalhos para o fornecedor e para a baixa de origem, mais o recálculo do saldo
 * (utilitário "Recalcular créditos dos fornecedores" do desktop, permissão 133.01). Sem a permissão de um item
 * (data-aviso-<ação> na .tela) ele aparece e o clique mostra o aviso; a API confere de novo.
 */

/** HTML dos itens do menu para um lançamento (linha da API: codigo, fornecedor, fornecedor_nome, origem). */
export function menuAcoes(r) {
    const grupos = [
        ["Lançamento", [["ver", "fa-eye", "Ver lançamento"], ["alterar", "fa-pen", "Editar histórico"]]],
        ["Fornecedor", [
            ["fornecedor", "fa-truck", "Abrir cadastro do fornecedor"],
            ["extrato", "fa-list-ul", "Extrato deste fornecedor"],
            ["novo", "fa-plus", "Novo lançamento para este fornecedor"],
            ["recalcular", "fa-calculator", "Recalcular saldo do fornecedor"],
        ]],
    ];
    if (r.origem === "baixa") grupos.push(["Origem", [["titulo", "fa-file-invoice-dollar", "Abrir a conta a pagar da baixa"]]]);
    return itensMenu(grupos, { atributo: "acao-credito", codigo: r.codigo });
}

/**
 * Recalcula o saldo do fornecedor pela soma dos lançamentos (POST /credito_fornecedor/recalcular/:fornecedor), depois
 * de mostrar o saldo gravado e o calculado. Devolve true quando gravou.
 */
export async function recalcularSaldo(fornecedor) {
    const consulta = await api_requisicao("GET", `/credito_fornecedor/fornecedor/${fornecedor}`);
    if (!consulta.ok) {
        avisarErroApi(consulta, "Não foi possível consultar o saldo do fornecedor");
        return false;
    }
    const f = consulta.dados;
    const igual = Math.abs(f.diferenca) < 0.005;
    const resposta = await Swal.fire({
        icon: igual ? "info" : "question",
        title: "Recalcular saldo do fornecedor",
        html: `<p class="text-left mb-2"><b>${escapar(f.codigo)} - ${escapar(f.nome)}</b></p>
            <table class="table table-sm text-left mb-2">
                <tr><td>Saldo gravado no cadastro</td><td class="text-right">${moeda(f.saldo)}</td></tr>
                <tr><td>Soma dos ${f.lancamentos} lançamento(s)</td><td class="text-right">${moeda(f.saldo_lancamentos)}</td></tr>
                <tr><td>Diferença</td><td class="text-right ${igual ? "" : "text-danger font-weight-bold"}">${moeda(f.diferenca)}</td></tr>
            </table>
            <p class="text-left small mb-0">${igual
                ? "O saldo gravado já confere com os lançamentos. Recalcular não muda nada."
                : "O saldo gravado passa a ser a soma dos lançamentos (como o \"Recalcular créditos dos fornecedores\" do desktop). A alteração fica no log do fornecedor."}</p>`,
        showCancelButton: true,
        confirmButtonText: "Recalcular",
        cancelButtonText: "Cancelar",
        confirmButtonColor: "#375265",
    });
    if (!resposta.isConfirmed) return false;
    const r = await api_requisicao("POST", `/credito_fornecedor/recalcular/${fornecedor}`, {});
    if (!r.ok) {
        avisarErroApi(r, "Não foi possível recalcular o saldo");
        return false;
    }
    toastr["success"](r.dados.alterado ? `Saldo do fornecedor recalculado: ${moeda(r.dados.saldo)}.` : "O saldo já conferia com os lançamentos.", "Sucesso");
    return true;
}

/** Abre a conta a pagar da baixa (uma só) ou mostra a lista das baixas em que o crédito foi gerado/usado. */
async function abrirTitulo(codigo) {
    const r = await api_requisicao("GET", `/credito_fornecedor/${codigo}`);
    if (!r.ok) return avisarErroApi(r, "Não foi possível consultar o lançamento");
    const baixas = r.dados.baixas || [];
    const titulos = [...new Set(baixas.map((x) => x.titulo).filter(Boolean))];
    if (titulos.length === 1) {
        location.href = `${base()}/financial/payments/view/${titulos[0]}`;
        return;
    }
    const $m = janela("Baixas do lançamento", `Lançamento ${codigo}`, "modal-lg");
    $m.find(".modal-body").html(tabelaHtml(
        [["Conta a pagar"], ["Documento"], ["Baixa"], ["Pago em"], [""]],
        baixas.map((x) => `<tr><td>${escapar(x.titulo)}</td><td>${escapar(x.documento)}</td><td>${escapar(x.cod_baixa)}</td><td>${dataBr(x.data_pagamento)}</td>`
            + `<td class="text-right"><a class="btn btn-sm btn-light border" href="${base()}/financial/payments/view/${escapar(x.titulo)}">Abrir</a></td></tr>`),
        "Nenhuma baixa encontrada.",
    ));
}

/**
 * Liga os cliques do menu (grid e prévia). registro(codigo) devolve a linha da API; filtrarFornecedor(fornecedor, nome)
 * mostra o extrato do fornecedor nesta tela; recarregar() atualiza a grid.
 */
export function ligarAcoes({ registro, filtrarFornecedor, recarregar }) {
    $(document).on("click", "[data-acao-credito]", async function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-credito");
        const codigo = String($(this).data("codigo"));
        // Lançamento fora da página atual (ex.: prévia aberta depois de recarregar a grid): busca na API
        let r = registro(codigo);
        if (!r && !["ver", "alterar", "titulo"].includes(acao)) {
            const d = await api_requisicao("GET", `/credito_fornecedor/${codigo}`);
            if (!d.ok) return avisarErroApi(d, "Não foi possível consultar o lançamento");
            r = { codigo, fornecedor: d.dados.fornecedor, fornecedor_nome: (d.dados.fornecedor_dados || {}).nome || "" };
        }
        r = r || {};
        const url = (caminho) => { location.href = `${base()}/${caminho}`; };
        switch (acao) {
            case "ver": return url(`financial/provider_credits/view/${codigo}`);
            case "alterar": return url(`financial/provider_credits/edit/${codigo}`);
            case "fornecedor": return url(`general/providers/view/${r.fornecedor}`);
            case "novo": return url(`financial/provider_credits/create?fornecedor=${r.fornecedor}`);
            case "extrato": return filtrarFornecedor(r.fornecedor, `${r.fornecedor} - ${r.fornecedor_nome || ""}`);
            case "titulo": return abrirTitulo(codigo);
            case "recalcular":
                if (await recalcularSaldo(r.fornecedor)) recarregar();
                return;
            default:
        }
    });
}
