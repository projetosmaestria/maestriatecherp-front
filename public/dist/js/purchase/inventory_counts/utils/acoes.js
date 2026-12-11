import { itensMenu, janela, tabela as tabelaHtml } from "../../../helpers/acoes_registro.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { escapar, qtd, moeda, urlBalanco, urlContagem, urlRelatorio, diferencaHtml } from "./comum.js";

/*
 * Ações do balanço (menu "Mais ações" da grid, rodapé da prévia e barra da tela do balanço), como o menu da consulta do
 * desktop (BALANCOS.dfm): contagem (089), recontagem (090), encerrar (088.03), estornar e excluir (088.04) e os
 * relatórios 091–095, pedidos em aberto e lotes; no encerrado, "Criar inventário" (096.02) abre Contábil > Inventários > Novo
 * com o balanço marcado (os "Criar inventário deste balanço" e "retroativo" do desktop). Sem a permissão de um item (data-aviso-<ação> na .tela) ele aparece
 * e o clique mostra o aviso; a API confere de novo.
 */

export const RELATORIOS = [
    ["contagem", "fa-clipboard-list", "Formulário de contagem", "formulario"],
    ["branco", "fa-clipboard", "Formulário de contagem (em branco)", "relatorios"],
    ["acompanhamento", "fa-tasks", "Relatório de acompanhamento", "relatorios"],
    ["diferenca", "fa-not-equal", "Diferença entre contagem e estoque", "diferenca"],
    ["final", "fa-flag-checkered", "Relatório final de balanço", "final"],
    ["pedidos", "fa-shopping-cart", "Pedidos em aberto na abertura", "relatorios"],
    ["lotes", "fa-tags", "Lotes e séries contados", "relatorios"],
];

/** Itens do menu para um balanço (linha da API: codigo, situacao). */
export function menuAcoes(r, { semAbrir = false } = {}) {
    const aberto = r.situacao !== "E";
    const balanco = semAbrir ? [] : [["ver", "fa-eye", "Abrir o balanço", { permissao: "consultar" }]];
    if (aberto) {
        balanco.push(["contagem", "fa-barcode", "Lançar contagem"], ["recontagem", "fa-redo", "Lançar recontagem"],
            ["encerrar", "fa-flag-checkered", "Encerrar balanço"], ["excluir", "fa-trash-alt", "Excluir balanço", { permissao: "cancelar" }]);
    } else {
        balanco.push(["inventario", "fa-clipboard-check", "Criar inventário (Contábil)", { permissao: "inventario" }],
            ["estornar", "fa-undo", "Estornar balanço", { permissao: "cancelar" }]);
    }
    const relatorios = RELATORIOS.filter(([tipo]) => aberto ? tipo !== "final" : tipo !== "branco")
        .map(([tipo, icone, texto, permissao]) => [`rel-${tipo}`, icone, texto, { permissao }]);
    return itensMenu([["Balanço", balanco], ["Relatórios", relatorios]], { atributo: "acao-balanco", codigo: r.codigo });
}

const lista = (itens, vazio, custos) => tabelaHtml(
    [["Produto"], ["Saldo", true], ["Contado", true], ["Separado", true], ["Diferença", true], ...(custos ? [["Valor", true]] : [])],
    itens.map((a) => `<tr><td><div class="grid-titulo">${escapar(a.descricao)}</div><div class="grid-subtitulo">${escapar(a.produto)}${a.referencia ? ` · Ref. ${escapar(a.referencia)}` : ""}${a.aviso ? ` · <span class="text-warning">${escapar(a.aviso)}</span>` : ""}</div></td>
        <td class="text-right">${qtd(a.saldo)} <small class="text-muted">${escapar(a.unidade)}</small></td><td class="text-right">${a.contado ? qtd(a.final) : '<span class="text-muted">não contado</span>'}</td>
        <td class="text-right">${a.separado ? qtd(a.separado) : "—"}</td><td class="text-right">${diferencaHtml(a.diferenca)}</td>${custos ? `<td class="text-right">${moeda(a.valor)}</td>` : ""}</tr>`),
    vazio);

/**
 * Encerramento: prévia (GET /balanco/:id/encerramento) com o que o encerramento fará — produtos com diferença, não
 * contados que serão zerados, divergências e avisos de lotes — e a confirmação (POST /balanco/:id/encerrar).
 */
export async function encerrarBalanco(codigo, aoConcluir) {
    const $m = janela(`Encerrar o balanço ${escapar(codigo)}`, "Confira o que vai mudar no estoque antes de confirmar", "modal-xl");
    const r = await api_requisicao("GET", `/balanco/${codigo}/encerramento`);
    if (!r.ok) {
        $m.modal("hide");
        avisarErroApi(r, "Não foi possível preparar o encerramento");
        return;
    }
    const d = r.dados;
    const custos = !!d.ver_custos;
    const cartao = (titulo, valor, detalhe, cor = "") => `<div class="col-6 col-lg-3 mb-2"><div class="border rounded p-2 h-100"><div class="small text-muted">${titulo}</div>
        <div class="h5 mb-0 ${cor}">${valor}</div>${detalhe ? `<div class="small text-muted">${detalhe}</div>` : ""}</div></div>`;
    const avisos = (d.avisos || []).map((a) => `<li>${escapar(a)}</li>`).join("");
    const divergencias = d.divergentes ? `
        <div class="alert alert-warning mb-2" role="alert">
            <b>${qtd(d.divergentes, 0)} produto(s) com a recontagem diferente da contagem.</b> No encerramento vale a recontagem.
            Para escolher produto a produto, feche esta janela e use "Divergências" na tela do balanço.
            <div class="custom-control custom-checkbox mt-2">
                <input type="checkbox" class="custom-control-input" id="aceitar_divergencias">
                <label class="custom-control-label" for="aceitar_divergencias">Conferi as divergências: encerrar usando a recontagem</label>
            </div>
        </div>` : "";
    $m.find(".modal-body").html(`
        <div class="row">
            ${cartao("Contados", `${qtd(d.contados, 0)} de ${qtd(d.itens, 0)}`, d.nao_contados ? `${qtd(d.nao_contados, 0)} sem contagem` : "todos contados")}
            ${cartao("Entradas", qtd(d.entradas, 0), custos ? moeda(d.valor_entradas) : "produtos com sobra", "text-success")}
            ${cartao("Saídas", qtd(d.saidas, 0), custos ? moeda(d.valor_saidas) : "produtos com falta", "text-danger")}
            ${cartao("Não contados com saldo", qtd(d.zerados, 0), d.zerados ? `ficam com estoque zero${custos ? ` (${moeda(d.valor_zerados)})` : ""}` : "nenhum será zerado", d.zerados ? "text-warning" : "")}
        </div>
        ${divergencias}
        ${avisos ? `<div class="alert alert-light border small"><b>Lotes e séries</b><ul class="mb-0">${avisos}</ul></div>` : ""}
        <p class="ajuda">O encerramento grava um movimento de estoque (tipo Balanço) em cada produto com diferença, para o saldo do setor ficar igual ao contado mais o que está separado em pedidos ainda não faturados. Produtos não contados ficam com saldo zero, como no SAX desktop. O balanço encerrado pode ser estornado enquanto for o último do setor.</p>
        <ul class="nav nav-tabs" role="tablist">
            <li class="nav-item"><a class="nav-link active" data-toggle="tab" href="#enc_dif" role="tab">Com diferença (${qtd(d.com_diferenca, 0)})</a></li>
            <li class="nav-item"><a class="nav-link" data-toggle="tab" href="#enc_zer" role="tab">Serão zerados (${qtd(d.zerados, 0)})</a></li>
            <li class="nav-item"><a class="nav-link" data-toggle="tab" href="#enc_div" role="tab">Divergências (${qtd(d.divergentes, 0)})</a></li>
        </ul>
        <div class="tab-content border border-top-0 p-2">
            <div class="tab-pane fade show active" id="enc_dif" role="tabpanel">${lista(d.lista_diferencas || [], "Nenhum produto com diferença: o estoque do setor já está igual ao contado.", custos)}</div>
            <div class="tab-pane fade" id="enc_zer" role="tabpanel">${lista(d.lista_zerados || [], "Nenhum produto não contado tem saldo.", custos)}</div>
            <div class="tab-pane fade" id="enc_div" role="tabpanel">${lista(d.lista_divergentes || [], "Nenhuma divergência entre contagem e recontagem.", custos)}</div>
        </div>
        ${(d.com_diferenca > 200 || d.zerados > 200) ? '<p class="small text-muted mt-1">As listas mostram até 200 produtos; o relatório "Diferença entre contagem e estoque" traz todos.</p>' : ""}`);
    $m.find(".modal-footer").html(`<button type="button" class="btn btn-outline-secondary" data-dismiss="modal">Cancelar</button>
        <button type="button" class="btn btn-primary" id="btn_confirmar_encerramento"><i class="fas fa-flag-checkered mr-1"></i> Encerrar balanço</button>`);
    $m.find("#btn_confirmar_encerramento").on("click", async function () {
        const aceitar = $m.find("#aceitar_divergencias").is(":checked");
        if (d.divergentes && !aceitar) {
            Swal.fire({ icon: "warning", title: "Divergências", text: "Marque que conferiu as divergências (vale a recontagem) ou resolva-as na tela do balanço antes de encerrar." });
            return;
        }
        const $b = $(this).prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Encerrando…');
        const res = await api_requisicao("POST", `/balanco/${codigo}/encerrar`, { aceitar_divergencias: aceitar });
        if (!res.ok) {
            $b.prop("disabled", false).html('<i class="fas fa-flag-checkered mr-1"></i> Encerrar balanço');
            avisarErroApi(res, "Não foi possível encerrar");
            return;
        }
        $m.modal("hide");
        const avisosFim = (res.dados.avisos || []).map((a) => `<li>${escapar(a)}</li>`).join("");
        await Swal.fire({ icon: "success", title: "Balanço encerrado", html: `${escapar(res.dados.message)}${avisosFim ? `<ul class="text-left small mt-2 mb-0">${avisosFim}</ul>` : ""}`, confirmButtonColor: "#1e1d3f" });
        if (aoConcluir) aoConcluir();
    });
}

/** Estorno do balanço encerrado: desfaz os movimentos e o balanço volta a ficar aberto (POST /balanco/:id/estornar). */
export async function estornarBalanco(codigo, aoConcluir, impedimento = null) {
    if (impedimento) {
        Swal.fire({ icon: "info", title: "Estorno indisponível", html: escapar(impedimento) });
        return;
    }
    const c = await Swal.fire({
        icon: "question",
        title: `Estornar o balanço ${escapar(codigo)}?`,
        html: '<p class="mb-2">Os movimentos de estoque gravados no encerramento serão desfeitos (o saldo de cada produto volta a ser o de antes) e o balanço volta a ficar aberto, com as contagens.</p>',
        input: "textarea",
        inputLabel: "Motivo do estorno",
        inputPlaceholder: "Ex.: encerrado antes de terminar a recontagem",
        inputAttributes: { maxlength: 500, "aria-label": "Motivo do estorno" },
        showCancelButton: true,
        confirmButtonText: "Estornar",
        cancelButtonText: "Cancelar",
        confirmButtonColor: "#1e1d3f",
        inputValidator: (v) => (!String(v || "").trim() ? "Informe o motivo do estorno." : undefined),
    });
    if (!c.isConfirmed) return;
    const res = await api_requisicao("POST", `/balanco/${codigo}/estornar`, { motivo: String(c.value || "").trim() });
    if (!res.ok) {
        avisarErroApi(res, "Não foi possível estornar");
        return;
    }
    await Swal.fire({ icon: "success", title: "Balanço estornado", text: res.dados.message, confirmButtonColor: "#1e1d3f" });
    if (aoConcluir) aoConcluir();
}

/** Exclusão do balanço aberto (DELETE /balanco/:id): apaga as contagens; o estoque não muda. */
export async function excluirBalanco(codigo, aoConcluir) {
    const c = await Swal.fire({
        icon: "warning",
        title: `Excluir o balanço ${escapar(codigo)}?`,
        html: "As contagens e recontagens lançadas serão apagadas. O estoque não muda (o balanço aberto ainda não mexeu nele).",
        showCancelButton: true,
        confirmButtonText: "Excluir",
        cancelButtonText: "Cancelar",
        confirmButtonColor: "#b91c1c",
        focusCancel: true,
    });
    if (!c.isConfirmed) return;
    const res = await api_requisicao("DELETE", `/balanco/${codigo}`);
    if (!res.ok) {
        avisarErroApi(res, "Não foi possível excluir");
        return;
    }
    await Swal.fire({ icon: "success", title: "Balanço excluído", text: res.dados.message, confirmButtonColor: "#1e1d3f" });
    if (aoConcluir) aoConcluir();
}

/** Pergunta o formato (PDF ou planilha) e a ordem e abre o relatório em outra aba. */
export async function abrirRelatorio(codigo, tipo) {
    const nome = (RELATORIOS.find((x) => x[0] === tipo) || [])[2] || "Relatório";
    const ordens = tipo === "pedidos" || tipo === "lotes" ? "" : `
        <label class="d-block text-left small mb-1 mt-2" for="rel_ordem">Ordem</label>
        <select id="rel_ordem" class="form-control">
            <option value="descricao">Descrição do produto</option><option value="local">Local no estoque</option>
            <option value="grupo">Grupo</option><option value="produto">Código</option>${tipo === "diferenca" ? '<option value="diferenca">Maior diferença</option>' : ""}
        </select>
        ${tipo === "diferenca" ? '<div class="custom-control custom-checkbox text-left mt-2"><input type="checkbox" class="custom-control-input" id="rel_todos"><label class="custom-control-label" for="rel_todos">Incluir os produtos sem diferença</label></div>' : ""}`;
    const c = await Swal.fire({
        title: nome,
        html: `<label class="d-block text-left small mb-1" for="rel_formato">Formato</label>
            <select id="rel_formato" class="form-control"><option value="pdf">PDF</option><option value="xlsx">Planilha Excel (XLSX)</option></select>${ordens}`,
        showCancelButton: true,
        confirmButtonText: "Gerar",
        cancelButtonText: "Cancelar",
        confirmButtonColor: "#1e1d3f",
        preConfirm: () => ({ formato: $("#rel_formato").val(), ordem: $("#rel_ordem").val() || "", todos: $("#rel_todos").is(":checked") ? "1" : "" }),
    });
    if (!c.isConfirmed) return;
    const extras = { formato: c.value.formato };
    if (c.value.ordem) extras.ordem = c.value.ordem;
    if (c.value.todos) extras.todos = "1";
    window.open(urlRelatorio(codigo, tipo, extras), "_blank", "noopener");
}

/**
 * Liga os cliques do menu (grid, prévia e tela do balanço). registro(codigo) devolve a linha da API (ou a promessa);
 * aoMudar() roda depois de encerrar, estornar ou excluir.
 */
export function ligarAcoes({ registro, aoMudar, aoExcluir }) {
    $(document).on("click", "[data-acao-balanco]", async function (e) {
        e.preventDefault();
        const acao = String($(this).data("acao-balanco"));
        const codigo = String($(this).data("codigo"));
        if (acao.startsWith("rel-")) return abrirRelatorio(codigo, acao.slice(4));
        switch (acao) {
            case "ver": location.href = urlBalanco(codigo); return;
            case "contagem": location.href = urlContagem(codigo); return;
            case "recontagem": location.href = urlContagem(codigo, "recontagem"); return;
            case "encerrar": return encerrarBalanco(codigo, aoMudar);
            case "inventario": location.href = `${window.base_url || ""}/accounting/inventories/create?balancos=${encodeURIComponent(codigo)}`; return;
            case "estornar": {
                const r = (await registro(codigo)) || {};
                return estornarBalanco(codigo, aoMudar, r.estorno_impedido || null);
            }
            case "excluir": return excluirBalanco(codigo, aoExcluir || aoMudar);
            default:
        }
    });
}

export { avisoPermissao };
