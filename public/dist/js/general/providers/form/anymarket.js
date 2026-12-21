import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { verificarAnyMarket } from "../../../helpers/anymarket_vinculo.js";

/*
 * Cartão "AnyMarket" do fornecedor (app/Views/general/providers/anymarket.php): códigos da transportadora na AnyMarket
 * (nome da forma de envio do pedido) e estados que ela atende. Como os campos de integração dos cadastros base, só aparece
 * com a AnyMarket ligada em alguma empresa liberada ao usuário (GET /integracao/anymarket/ativa). Lido em
 * GET /integracao/anymarket/transportadora/:id e gravado depois do fornecedor, só quando mudou, em PUT
 * .../transportadora/:id (1014.03, 315.03 ou 433.50; 422 com o código já usado por outra transportadora).
 * Sem a permissão de alterar o cartão continua visível, em leitura, com o caminho da liberação.
 */

const CAMINHO = "Cadastros &gt; Colaboradores &gt; Busque o Vendedor &gt; Coluna de Ações &gt; Permissões de Acesso &gt; Aba Venda e Faturamento &gt; Supervisor &gt; 1014 - Parâmetros das integrações &gt; Marcar Alterar (1014.03) — ou Configurações &gt; 433 - Integrações Maestria ERP &gt; Marcar Integrar Objetos AnyMarket (433.50)";
const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

let ativo = false;
let leitura = true;
let original = "";
let aoAlterar = () => {};

const etiqueta = (codigo) => `<span class="badge badge-light border am-forn-etiqueta mr-1 mb-1" data-codigo="${escapar(codigo)}" style="font-size:.85rem;font-weight:500">
    <span>${escapar(codigo)}</span>${leitura ? "" : `<button type="button" class="btn btn-link btn-sm p-0 ml-1 am-forn-remover" aria-label="Remover o código ${escapar(codigo)}" style="line-height:1"><i class="fas fa-times"></i></button>`}</span>`;

function atuais() {
    return {
        codigos: $(".am-forn-etiqueta").map(function () { return String($(this).data("codigo")); }).get(),
        estados: $(".am-forn-uf:checked").map(function () { return $(this).val(); }).get(),
    };
}
const assinatura = () => JSON.stringify(atuais());

function acrescentar() {
    const $c = $("#am_forn_codigo");
    const codigo = String($c.val() || "").trim();
    if (!codigo) return;
    const ja = $(".am-forn-etiqueta").filter(function () { return String($(this).data("codigo")).toLowerCase() === codigo.toLowerCase(); });
    if (!ja.length) $("#am_forn_etiquetas").append(etiqueta(codigo));
    $c.val("");
    aoAlterar();
}

function preencher(d) {
    $("#am_forn_etiquetas").html((d.codigos || []).map(etiqueta).join(""));
    $(".am-forn-uf").prop("checked", false);
    (d.estados || []).forEach((uf) => $(`#am_forn_uf_${uf}`).prop("checked", true));
    original = assinatura();
}

/**
 * Mostra o cartão com a integração ligada e lê os dados do fornecedor (quando já existe). modo: create | edit | view.
 * Devolve se o cartão ficou visível.
 */
export async function iniciarAnyMarketFornecedor({ modo, codigo = null, alterou = () => {} }) {
    ativo = await verificarAnyMarket();
    if (!ativo) return false;
    aoAlterar = alterou;
    leitura = modo === "view";
    $("#card_anymarket").prop("hidden", false);
    let podeAlterar = true;
    if (codigo) {
        const r = await api_requisicao("GET", `/integracao/anymarket/transportadora/${encodeURIComponent(codigo)}`);
        if (r.ok) { preencher(r.dados); podeAlterar = r.dados.pode_alterar !== false; } else if (r.status === 403) {
            $("#am_forn_aviso").removeClass("d-none").html((r.dados && r.dados.message) || "Sem permissão para consultar o vínculo com a AnyMarket.");
            podeAlterar = false;
        }
    }
    if (!leitura && !podeAlterar) {
        leitura = true;
        $("#am_forn_codigo, #am_forn_adicionar, #am_forn_todos, #am_forn_nenhum, .am-forn-uf").prop("disabled", true);
        $(".am-forn-remover").remove();
        $("#am_forn_aviso").removeClass("d-none").html(`Você não tem permissão para alterar o vínculo com a AnyMarket.<br><small>Solicite a um supervisor a liberação no caminho: ${CAMINHO}</small>`);
    }
    if (!leitura) {
        $("#am_forn_codigo").on("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); acrescentar(); } });
        $("#am_forn_adicionar").on("click", acrescentar);
        $("#am_forn_etiquetas").on("click", ".am-forn-remover", function () { $(this).closest(".am-forn-etiqueta").remove(); aoAlterar(); });
        $("#am_forn_todos").on("click", () => { $(".am-forn-uf").prop("checked", true); aoAlterar(); });
        $("#am_forn_nenhum").on("click", () => { $(".am-forn-uf").prop("checked", false); aoAlterar(); });
    }
    // Abre a seção quando já há vínculo, para ficar à vista
    if (atuais().codigos.length || atuais().estados.length) $("#secao_anymarket").addClass("show");
    return true;
}

/**
 * Grava depois do fornecedor, só quando mudou. Devolve { ok, status, mensagem, erros }.
 */
export async function gravarAnyMarketFornecedor(codigo) {
    if (!ativo || leitura || !codigo) return { ok: true };
    if ($("#am_forn_codigo").val().trim()) acrescentar();
    if (assinatura() === original) return { ok: true };
    const r = await api_requisicao("PUT", `/integracao/anymarket/transportadora/${encodeURIComponent(codigo)}`, atuais());
    if (r.ok) { preencher(r.dados); return { ok: true }; }
    return { ok: false, status: r.status, mensagem: (r.dados && r.dados.message) || "Tente novamente.", erros: (r.dados && r.dados.erros) || [] };
}
