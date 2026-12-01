import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";

/*
 * Conta movimento > seção "Conciliadora (cartões)": cartões da conta com "Integrar com a Conciliadora",
 * produto e meio de captura (listas lidas da Conciliadora pela API, conforme a integração da empresa da conta).
 * Os cartões são cadastrados no SAX desktop; aqui só se gravam os dados da Conciliadora.
 */

const CAMPOS = [
    "fornecedor_conciliadora_id", "plano_financeiro_conciliadora_id", "centro_custo_conciliadora_id",
    "tipo_pagamento_conciliadora_id", "plano_antecipacao_conciliadora_id", "centro_antecipacao_conciliadora_id",
];

let cartoes = null;
let listas = { produtos: [], meios: [] };

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/** Preenche os campos de taxa e antecipação com o que veio de GET /contas_movimento/:id. */
function preencherConciliadora(conta) {
    const descricoes = conta.conciliadora_descricoes || {};
    for (const campo of CAMPOS) {
        const codigo = Number(conta[campo]) || 0;
        $("#" + campo).val(codigo > 0 ? codigo : "");
        $("#" + campo + "-texto").text(codigo > 0 ? descricoes[campo] || String(codigo) : "");
    }
}

/** Campos de taxa e antecipação para o POST/PUT da conta ("" = sem vínculo; a API grava 0). */
function dadosConciliadora() {
    return Object.fromEntries(CAMPOS.map((c) => [c, $("#" + c).val() || ""]));
}

function opcoes(lista, atual, vazio) {
    const itens = [...lista];
    // Código gravado que não está na lista (integração sem acesso ou produto descontinuado): continua visível
    if (atual && !itens.some((i) => i.codigo === atual)) itens.unshift({ codigo: atual, nome: `Código ${atual}` });
    return `<option value="">${vazio}</option>` + itens.map((i) =>
        `<option value="${escapar(i.codigo)}" ${i.codigo === atual ? "selected" : ""}>${escapar(i.nome)}${i.modalidade ? ` (${escapar(i.modalidade)})` : ""}</option>`).join("");
}

function desenhar(leitura) {
    const $alvo = $("#conciliadora_cartoes");
    if (!cartoes.length) {
        $alvo.html('<p class="text-muted">Esta conta não tem cartões cadastrados (o cadastro de cartões é feito no SAX desktop).</p>');
        return;
    }
    const bloqueio = leitura ? "disabled" : "";
    // Uma linha por cartão; no celular os campos empilham com o rótulo de cada um
    const linhas = cartoes.map((c) => `
        <div class="row align-items-center border-bottom py-2 mx-0 cartao-linha" data-codigo="${c.codigo}">
            <div class="col-9 col-md-3 px-1">
                <div class="grid-titulo">${escapar(c.nome)}</div>
                <div class="grid-subtitulo">Cartão ${c.cartao} · ${c.tipo_car === "C" ? "Crédito" : "Débito"}${c.ativo === "N" ? ' · <span class="badge badge-secondary">Inativo</span>' : ""}</div>
            </div>
            <div class="col-3 col-md-1 px-1 text-md-center">
                <div class="custom-control custom-switch">
                    <input type="checkbox" class="custom-control-input cartao-integrar" id="integrar_${c.codigo}" ${c.integrar_conciliadora === "S" ? "checked" : ""} ${bloqueio}>
                    <label class="custom-control-label" for="integrar_${c.codigo}"><span class="d-md-none small">Integrar</span><span class="sr-only">Integrar ${escapar(c.nome)}</span></label>
                </div>
            </div>
            <div class="col-12 col-md-4 px-1 mt-2 mt-md-0">
                <label class="small text-muted mb-0 d-md-none" for="produto_${c.codigo}">Produto na Conciliadora</label>
                <select class="form-control form-control-sm cartao-produto" id="produto_${c.codigo}" aria-label="Produto de ${escapar(c.nome)}" ${bloqueio}>${opcoes(listas.produtos, c.produto_conciliadora_id, "Selecione...")}</select>
            </div>
            <div class="col-12 col-md-4 px-1 mt-2 mt-md-0">
                <label class="small text-muted mb-0 d-md-none" for="meio_${c.codigo}">Meio de captura</label>
                <select class="form-control form-control-sm cartao-meio" id="meio_${c.codigo}" aria-label="Meio de captura de ${escapar(c.nome)}" ${bloqueio}>${opcoes(listas.meios, c.meio_captura_conciliadora_id, "Selecione...")}</select>
            </div>
        </div>`).join("");
    $alvo.html(`
        <div class="row d-none d-md-flex border-bottom mx-0 pb-1 small font-weight-bold text-muted">
            <div class="col-md-3 px-1">Cartão</div><div class="col-md-1 px-1 text-center">Integrar</div>
            <div class="col-md-4 px-1">Produto na Conciliadora</div><div class="col-md-4 px-1">Meio de captura</div>
        </div>
        ${linhas}`);
    atualizarResumo();
}

function atualizarResumo() {
    if (!cartoes) return;
    const integrando = $("#conciliadora_cartoes .cartao-integrar:checked").length;
    $("#conciliadora_resumo").text(cartoes.length ? `(${integrando} de ${cartoes.length} cartões integrados)` : "");
}

async function carregarListas(empresa) {
    if (!empresa) return;
    const [produtos, meios] = await Promise.all([
        api_requisicao("GET", `/empresa/${empresa}/integracao_conciliadora/produtos`),
        api_requisicao("GET", `/empresa/${empresa}/integracao_conciliadora/meios_captura`),
    ]);
    if (produtos.ok && meios.ok) {
        listas = { produtos: produtos.dados.data || [], meios: meios.dados.data || [] };
        $("#conciliadora_aviso_listas").addClass("d-none");
        return;
    }
    const motivo = (produtos.ok ? meios : produtos).mensagem || "Não foi possível carregar os produtos e meios de captura da Conciliadora.";
    $("#conciliadora_aviso_listas").removeClass("d-none").html(
        `${escapar(motivo)} ` +
        `Confira a integração em <a href="${window.base_url || ""}/param/integracoes/conciliadora/${empresa}" target="_blank" rel="noopener">Parâmetros e Configurações &gt; Integrações &gt; Conciliadora</a>.`);
}

/** Carrega os cartões da conta e as listas da Conciliadora da empresa da conta. */
async function carregarCartoes(contaId, empresa, leitura) {
    const resposta = await api_requisicao("GET", `/contas_movimento/${contaId}/cartoes`);
    if (!resposta.ok) {
        $("#conciliadora_cartoes").html('<p class="text-danger">Não foi possível carregar os cartões da conta.</p>');
        return;
    }
    if (resposta.dados.conciliadora_disponivel === false) {
        $("#conciliadora_cartoes").html('<p class="text-muted">Esta base ainda não tem os campos da Conciliadora nos cartões (atualize o SAX desktop).</p>');
        return;
    }
    cartoes = resposta.dados.data || [];
    if (cartoes.length) await carregarListas(empresa);
    desenhar(leitura);
    $("#conciliadora_cartoes").on("change", ".cartao-integrar", atualizarResumo);
}

/** Lista para PUT /contas_movimento/:id/cartoes (null quando os cartões não foram carregados). */
function dadosCartoes() {
    if (!cartoes || !cartoes.length) return null;
    return $("#conciliadora_cartoes .cartao-linha").map(function () {
        const $l = $(this);
        return {
            codigo: Number($l.data("codigo")),
            integrar_conciliadora: $l.find(".cartao-integrar").is(":checked") ? "S" : "N",
            produto_conciliadora_id: $l.find(".cartao-produto").val() || "",
            meio_captura_conciliadora_id: $l.find(".cartao-meio").val() || "",
        };
    }).get();
}

/** Pendências dos cartões para a validação da tela (a API confere de novo). */
function pendenciasCartoes() {
    return (dadosCartoes() || [])
        .filter((c) => c.integrar_conciliadora === "S" && (!c.produto_conciliadora_id || !c.meio_captura_conciliadora_id))
        .map((c) => ({
            id: `integrar_${c.codigo}`,
            mensagem: `Cartão ${escapar(cartoes.find((k) => k.codigo === c.codigo).nome)}: para integrar, escolha o produto e o meio de captura.`,
        }));
}

async function salvarCartoes(contaId) {
    const lista = dadosCartoes();
    if (!lista) return true;
    const resultado = await api_requisicao("PUT", `/contas_movimento/${contaId}/cartoes`, { cartoes: lista });
    if (!resultado.ok) {
        avisarErroApi(resultado, "A conta foi salva, mas não os cartões da Conciliadora");
        return false;
    }
    return true;
}

export { CAMPOS, preencherConciliadora, dadosConciliadora, carregarCartoes, pendenciasCartoes, salvarCartoes };
