import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { itensMenu, janela, tabela as tabelaHtml, moeda, dataBr, escapar, base } from "../../../helpers/acoes_registro.js";

/*
 * Menu "Mais ações" de Créditos de clientes (linha da grid e rodapé da prévia). O desktop não tem menu de botão
 * direito nesta tela; as ações são atalhos para o cliente e para a origem do lançamento, mais o recálculo do saldo
 * (utilitário "Recalcular crédito dos clientes" do desktop, permissão 132.01). Sem a permissão de um item
 * (data-aviso-<ação> na .tela) ele aparece e o clique mostra o aviso; a API confere de novo.
 */

/** HTML dos itens do menu para um lançamento (linha da API: codigo, cliente, cliente_nome, origem). */
export function menuAcoes(r) {
    const grupos = [
        ["Lançamento", [["ver", "fa-eye", "Ver lançamento"], ["alterar", "fa-pen", "Editar histórico e característica"]]],
        ["Cliente", [
            ["cliente", "fa-user", "Abrir cadastro do cliente"],
            ["extrato", "fa-list-ul", "Extrato deste cliente"],
            ["novo", "fa-plus", "Novo lançamento para este cliente"],
            ["recalcular", "fa-calculator", "Recalcular saldo do cliente"],
        ]],
    ];
    if (r.origem === "baixa") grupos.push(["Origem", [["titulo", "fa-file-invoice-dollar", "Abrir a conta a receber da baixa"]]]);
    return itensMenu(grupos, { atributo: "acao-credito", codigo: r.codigo });
}

/**
 * Recalcula o saldo do cliente pela soma dos lançamentos (POST /credito_cliente/recalcular/:cliente), depois de
 * mostrar o saldo gravado e o calculado. Devolve true quando gravou.
 */
export async function recalcularSaldo(cliente) {
    const consulta = await api_requisicao("GET", `/credito_cliente/cliente/${cliente}`);
    if (!consulta.ok) {
        avisarErroApi(consulta, "Não foi possível consultar o saldo do cliente");
        return false;
    }
    const c = consulta.dados;
    const igual = Math.abs(c.diferenca) < 0.005;
    const resposta = await Swal.fire({
        icon: igual ? "info" : "question",
        title: "Recalcular saldo do cliente",
        html: `<p class="text-left mb-2"><b>${escapar(c.codigo)} - ${escapar(c.nome)}</b></p>
            <table class="table table-sm text-left mb-2">
                <tr><td>Saldo gravado no cadastro</td><td class="text-right">${moeda(c.saldo)}</td></tr>
                <tr><td>Soma dos ${c.lancamentos} lançamento(s)</td><td class="text-right">${moeda(c.saldo_lancamentos)}</td></tr>
                <tr><td>Diferença</td><td class="text-right ${igual ? "" : "text-danger font-weight-bold"}">${moeda(c.diferenca)}</td></tr>
                <tr><td>Crédito liberado</td><td class="text-right">${moeda(c.liberado)}</td></tr>
            </table>
            <p class="text-left small mb-0">${igual
                ? "O saldo gravado já confere com os lançamentos. Recalcular não muda nada."
                : "O saldo gravado passa a ser a soma dos lançamentos (como o \"Recalcular crédito dos clientes\" do desktop); o crédito liberado não passa do saldo novo. A alteração fica no log do cliente."}</p>`,
        showCancelButton: true,
        confirmButtonText: "Recalcular",
        cancelButtonText: "Cancelar",
        confirmButtonColor: "#375265",
    });
    if (!resposta.isConfirmed) return false;
    const r = await api_requisicao("POST", `/credito_cliente/recalcular/${cliente}`, {});
    if (!r.ok) {
        avisarErroApi(r, "Não foi possível recalcular o saldo");
        return false;
    }
    toastr["success"](r.dados.alterado ? `Saldo do cliente recalculado: ${moeda(r.dados.saldo)}.` : "O saldo já conferia com os lançamentos.", "Sucesso");
    return true;
}

/** Abre a conta a receber da baixa (uma só) ou mostra a lista das baixas em que o crédito foi gerado/usado. */
async function abrirTitulo(codigo) {
    const r = await api_requisicao("GET", `/credito_cliente/${codigo}`);
    if (!r.ok) return avisarErroApi(r, "Não foi possível consultar o lançamento");
    const baixas = r.dados.baixas || [];
    const titulos = [...new Set(baixas.map((x) => x.titulo).filter(Boolean))];
    if (titulos.length === 1) {
        location.href = `${base()}/financial/receipts/view/${titulos[0]}`;
        return;
    }
    const $m = janela("Baixas do lançamento", `Lançamento ${codigo}`, "modal-lg");
    $m.find(".modal-body").html(tabelaHtml(
        [["Conta a receber"], ["Documento"], ["Baixa"], ["Pago em"], [""]],
        baixas.map((x) => `<tr><td>${escapar(x.titulo)}</td><td>${escapar(x.documento)}</td><td>${escapar(x.cod_baixa)}</td><td>${dataBr(x.data_pagamento)}</td>`
            + `<td class="text-right"><a class="btn btn-sm btn-light border" href="${base()}/financial/receipts/view/${escapar(x.titulo)}">Abrir</a></td></tr>`),
        "Nenhuma baixa encontrada.",
    ));
}

/**
 * Liga os cliques do menu (grid e prévia). registro(codigo) devolve a linha da API; filtrarCliente(cliente, nome)
 * mostra o extrato do cliente nesta tela; recarregar() atualiza a grid.
 */
export function ligarAcoes({ registro, filtrarCliente, recarregar }) {
    $(document).on("click", "[data-acao-credito]", async function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-credito");
        const codigo = String($(this).data("codigo"));
        // Lançamento fora da página atual (ex.: prévia aberta depois de recarregar a grid): busca na API
        let r = registro(codigo);
        if (!r && !["ver", "alterar", "titulo"].includes(acao)) {
            const d = await api_requisicao("GET", `/credito_cliente/${codigo}`);
            if (!d.ok) return avisarErroApi(d, "Não foi possível consultar o lançamento");
            r = { codigo, cliente: d.dados.cliente, cliente_nome: (d.dados.cliente_dados || {}).nome || "" };
        }
        r = r || {};
        const url = (caminho) => { location.href = `${base()}/${caminho}`; };
        switch (acao) {
            case "ver": return url(`financial/client_credits/view/${codigo}`);
            case "alterar": return url(`financial/client_credits/edit/${codigo}`);
            case "cliente": return url(`general/clients/view/${r.cliente}`);
            case "novo": return url(`financial/client_credits/create?cliente=${r.cliente}`);
            case "extrato": return filtrarCliente(r.cliente, `${r.cliente} - ${r.cliente_nome || ""}`);
            case "titulo": return abrirTitulo(codigo);
            case "recalcular":
                if (await recalcularSaldo(r.cliente)) recarregar();
                return;
            default:
        }
    });
}
