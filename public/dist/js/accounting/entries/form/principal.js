import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { configBuscaPlanoFinanceiro } from "../../../helpers/buscas/financeiro.js";
import { configBuscaHistoricoContabil, textoHistoricoContabil } from "../../../helpers/buscas/contabil.js";
import { escapar, moeda, dataBr } from "../../../helpers/acoes_registro.js";
import { seloOrigem } from "../../lots/utils/listagem.js";
import { textoConta, complemento, seloSituacao, linkEditar } from "../utils/listagem.js";

/*
 * Lançamento contábil (visualizar e alterar), como u_cadastroMvtoContabil.pas do desktop corrigido (commit 3bd6b633f):
 *   - contas a débito e a crédito diferentes (plano financeiro, só analíticas), valor maior que zero, histórico padrão
 *     e complemento (em branco grava a descrição do histórico padrão, ou ".");
 *   - lançamento encerrado, de lote encerrado ou de competência encerrada não é alterado; o de lote da integração
 *     (pagar, receber, arquivo retorno) é alterado com a 164.06, mantendo o título, a baixa e o tipo;
 *   - o total do lote é refeito e a alteração fica no histórico do lançamento e do lote.
 * A API confere tudo de novo (422 com a lista dos problemas, 409 encerrado, 403 sem permissão).
 */

let alterado = false;
let registro = null;
const escolhidos = {}; // conta ou histórico escolhido em cada campo ({ codigo, cod_contabil, nome })

const urlBase = () => window.base_url || "";
const LISTAGEM = () => urlBase() + "/accounting/entries";
const TIPOS_TITULO = { P: "Título do contas a pagar", R: "Título do contas a receber" };

/** Valor digitado ("1.234,56", "1234,5" ou "1234.56") em número; NaN se não for valor. */
function lerValor(texto) {
    const t = String(texto ?? "").trim().replace(/^R\$\s*/, "");
    if (!t) return NaN;
    const n = Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
    return Number.isFinite(n) ? Math.round(n * 100) / 100 : NaN;
}
const valorTexto = (v) => (Number.isFinite(v) ? v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "");

// Campo de conta / histórico: código no campo oculto, o registro escolhido e o texto no botão
function preencherCampo(prefixo, item, texto) {
    escolhidos[prefixo] = item && item.codigo ? item : null;
    $(`#${prefixo}`).val(item && item.codigo ? item.codigo : "");
    $(`#${prefixo}_texto`).text(texto || "").removeClass("is-invalid");
}

function buscarConta(prefixo, titulo) {
    abrirBusca({
        ...configBuscaPlanoFinanceiro({ titulo, params: { tipo: "O" } }),
        aoSelecionar: (r) => {
            const conta = { codigo: Number(r.codigo), cod_contabil: r.cod_contabil || "", nome: r.nome || "" };
            preencherCampo(prefixo, conta, textoConta(conta));
            alterado = true;
            avisarContas();
        },
        aoLimpar: () => { preencherCampo(prefixo, null, ""); alterado = true; },
        temValor: () => !!$(`#${prefixo}`).val(),
    });
}

function buscarHistorico() {
    abrirBusca({
        ...configBuscaHistoricoContabil({ titulo: "Histórico padrão" }),
        aoSelecionar: (r) => { preencherCampo("historico", { codigo: Number(r.codigo), nome: r.nome || "" }, textoHistoricoContabil(r)); alterado = true; },
        aoLimpar: () => { preencherCampo("historico", null, ""); alterado = true; },
        temValor: () => !!$("#historico").val(),
    });
}

/** Aviso (sem impedir) quando uma conta do lançamento não existe mais no plano financeiro. */
function avisarContas() {
    if (!registro) return;
    const fora = [];
    const debito = escolhidos.debito;
    const credito = escolhidos.credito;
    if (debito && debito.codigo === registro.conta_debito.codigo && registro.debito_no_plano === false) fora.push("a débito");
    if (credito && credito.codigo === registro.conta_credito.codigo && registro.credito_no_plano === false) fora.push("a crédito");
    $("#alerta_contas").toggleClass("d-none", !fora.length)
        .text(fora.length ? `A conta ${fora.join(" e a conta ")} não existe mais no plano financeiro: escolha outra para salvar.` : "");
}

// --------------------------------------------------------------------------------------------------------- gravação

function lerDados() {
    let comp = $("#complemento").val().trim();
    // O "." que o desktop grava sem complemento aparece vazio: sem mudança, continua "."
    if (!comp && registro && String(registro.complemento).trim() === ".") comp = ".";
    return {
        conta_debito: Number($("#debito").val()) || 0,
        conta_credito: Number($("#credito").val()) || 0,
        valor: lerValor($("#valor").val()),
        historico_codigo: Number($("#historico").val()) || 0,
        complemento: comp,
    };
}

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const d = lerDados();
    const pendentes = [];
    if (!d.conta_debito) pendentes.push({ campo: "#debito_texto", texto: "Conta a débito" });
    if (!d.conta_credito) pendentes.push({ campo: "#credito_texto", texto: "Conta a crédito" });
    if (d.conta_debito && d.conta_debito === d.conta_credito) pendentes.push({ campo: "#credito_texto", texto: "A conta a débito e a conta a crédito devem ser diferentes" });
    if (!Number.isFinite(d.valor) || d.valor <= 0) pendentes.push({ campo: "#valor", texto: "Valor maior que zero" });
    else if (d.valor > 99999999.99) pendentes.push({ campo: "#valor", texto: "Valor até R$ 99.999.999,99" });
    if (!pendentes.length) return true;

    pendentes.forEach((p) => $(p.campo).addClass("is-invalid"));
    Swal.fire({
        icon: "warning",
        title: "Revise o lançamento",
        html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul>`,
    }).then(() => $(pendentes[0].campo).trigger("focus"));
    return false;
}

async function salvar() {
    if (!validar()) return;
    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    // A API devolve o motivo (403 com o caminho da permissão, 422 com a lista, 409 encerrado); os dados ficam na tela
    const resultado = await api_requisicao("PUT", "/contabil_lancamento/" + encodeURIComponent($("#id").val()), lerDados());
    if (!resultado.ok) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        avisarErroApi(resultado, "Não foi possível salvar o lançamento");
        return;
    }
    alterado = false;
    toastr[resultado.dados.sem_mudanca ? "info" : "success"](resultado.dados.sem_mudanca
        ? "Nada mudou no lançamento."
        : `Lançamento ${resultado.dados.numero} atualizado. Total do lote refeito.`, resultado.dados.sem_mudanca ? "Sem alteração" : "Sucesso");
    setTimeout(() => (location.href = `${LISTAGEM()}/view/${encodeURIComponent(resultado.dados.codigo)}`), 600);
}

// ---------------------------------------------------------------------------------------------------- carregamento

function htmlOutro(m) {
    const historico = [m.historico_codigo ? `${m.historico_codigo} - ${m.historico_nome || ""}` : "", complemento(m)].filter(Boolean).join(": ");
    const nome = m.atual ? `<b>${m.numero}</b>` : `<a href="${LISTAGEM()}/view/${encodeURIComponent(m.codigo)}" title="Abrir o lançamento ${m.numero}">${m.numero}</a>`;
    return `
        <div class="lote-mvto${m.atual ? " lancamento-atual" : ""}">
            <div class="lote-mvto-num">${nome}</div>
            <div class="lote-mvto-contas">
                <div><span class="lote-dc">D</span>${escapar(textoConta(m.conta_debito) || "—")}</div>
                <div><span class="lote-dc">C</span>${escapar(textoConta(m.conta_credito) || "—")}</div>
            </div>
            <div class="lote-mvto-hist">${escapar(historico) || '<span class="text-muted">Sem histórico</span>'}</div>
            <div class="lote-mvto-valor">${moeda(m.valor)}</div>
            <div></div>
        </div>`;
}

function mostrarInformacoes(r) {
    const lote = r.lote_info || {};
    $("#titulo_lancamento").text(`${r.numero} · lote ${r.lote}`);
    $("#info_lote").text(String(r.lote));
    $("#link_lote").removeClass("d-none").attr("href", `${urlBase()}/accounting/lots/view/${encodeURIComponent(r.lote_codigo)}`);
    $("#info_empresa").text(r.filial ? `${r.filial} - ${r.empresa_nome || ""}` : "Sem empresa");
    $("#info_data").text(dataBr(r.data_lancamento) || "—");
    $("#info_competencia").text(r.lote_competencia && r.lote_competencia !== r.competencia ? `${r.competencia} (lote ${r.lote_competencia})` : r.competencia);
    $("#info_situacao").html(seloSituacao(r));
    $("#info_historico_lote").text(r.lote_historico || "—");
    $("#info_origem").html(seloOrigem(r, { detalhe: false }));
    $("#info_total_lote").text(lote.total !== undefined ? moeda(lote.total) : "—");
    $("#info_exportacao").text(r.lote_exportacao ? `Exportado (lote ${r.lote_exportacao})` : "Pendente");

    if (r.titulo) {
        const t = r.titulo_info || {};
        $("#card_titulo").removeClass("d-none");
        $("#titulo_card_titulo").text(TIPOS_TITULO[r.tipo] || "Título");
        $("#info_titulo").text(String(r.titulo));
        $("#info_documento").text(t.documento || r.documento || "—");
        $("#rotulo_pessoa").text(r.tipo === "P" ? "Fornecedor" : "Cliente");
        $("#info_pessoa").text(t.excluido ? "O título não existe mais no financeiro" : t.pessoa || "—");
        $("#info_vencimento").text(t.vencimento ? dataBr(t.vencimento) : "—");
        $("#info_valor_titulo").text(t.valor !== undefined && !t.excluido ? moeda(t.valor) : "—");
        $("#info_baixa").text(r.cod_baixa ? String(r.cod_baixa) : "—");
        $("#info_tipo").text(r.tipo_nome || "—");
    }

    const outros = Array.isArray(r.lancamentos_lote) ? r.lancamentos_lote : [];
    const qtd = Number(lote.qtd_lancamentos) || outros.length;
    $("#lista_lancamentos").html(outros.map(htmlOutro).join(""));
    $("#total_lancamentos").html(`
        <span>${qtd} lançamento${qtd === 1 ? "" : "s"}${qtd > outros.length ? ` (mostrando ${outros.length}; abra o lote para ver todos)` : ""}</span>
        <span>Total do lote <b>${moeda(lote.total)}</b></span>`);

    if (r.bloqueio) $("#alerta_bloqueio").removeClass("d-none").html(`<i class="fas fa-lock mr-1"></i>${escapar(r.bloqueio)}`);
    const avisos = [];
    if (r.integracao) {
        avisos.push(`Lançamento gerado pela integração (${escapar(r.origem_nome)}${r.titulo ? `, título ${escapar(r.titulo)}` : ""}${r.cod_baixa ? `, baixa ${escapar(r.cod_baixa)}` : ""}). `
            + "Alterar exige a permissão de alterar lançamento da integração; o título e a baixa continuam ligados e a alteração fica no histórico do lançamento e do lote.");
    }
    if (r.lote_exportacao) avisos.push(`Lançamento já exportado para a contabilidade (lote de exportação ${escapar(r.lote_exportacao)}): se for alterado, volta a ficar pendente de exportação.`);
    if (avisos.length) $("#alerta_integracao").removeClass("d-none").html(avisos.map((a) => `<div><i class="fas fa-info-circle mr-1"></i>${a}</div>`).join(""));
}

async function carregar(modo) {
    const r = await api_requisicao("GET", "/contabil_lancamento/" + encodeURIComponent($("#id").val()));
    if (!r.ok || !r.dados || r.dados.numero === undefined) {
        Swal.fire({ icon: "error", title: "Lançamento não encontrado", text: "Ele pode ter sido excluído (com o lote) ou ser de uma empresa não liberada para você." })
            .then(() => (location.href = LISTAGEM()));
        return false;
    }
    registro = r.dados;
    // Encerrado ou de competência encerrada: a edição volta para a visualização com a explicação
    if (modo === "edit" && registro.bloqueio) {
        Swal.fire({ icon: "info", title: "Lançamento bloqueado", text: registro.bloqueio })
            .then(() => (location.href = `${LISTAGEM()}/view/${encodeURIComponent($("#id").val())}`));
        return false;
    }

    preencherCampo("debito", registro.conta_debito.codigo ? registro.conta_debito : null, textoConta(registro.conta_debito));
    preencherCampo("credito", registro.conta_credito.codigo ? registro.conta_credito : null, textoConta(registro.conta_credito));
    preencherCampo("historico", registro.historico_codigo ? { codigo: registro.historico_codigo, nome: registro.historico_nome || "" } : null,
        registro.historico_codigo ? `${registro.historico_codigo} - ${registro.historico_nome || ""}` : "");
    $("#valor").val(valorTexto(registro.valor));
    $("#complemento").val(complemento(registro));
    mostrarInformacoes(registro);
    avisarContas();

    if (modo === "view") {
        // Editar: bloqueado (encerrado), sem permissão (alterar; e integração nos lotes gerados por ela) ou o link
        $("#btn_editar").replaceWith(`<a ${linkEditar(registro)} class="btn btn-primary" id="btn_editar"><i class="fas fa-pen mr-1"></i> Editar</a>`);
    }
    return true;
}

export function iniciarFormulario(modo) {
    $(async function () {
        iniciarHistorico({ tabela: "contabil_lote_mvto", registroId: $("#id").val() });
        if (!(await carregar(modo))) return;
        if (modo === "view") return;

        $("#debito_buscar, #debito_texto").on("click", () => buscarConta("debito", "Conta a débito"));
        $("#credito_buscar, #credito_texto").on("click", () => buscarConta("credito", "Conta a crédito"));
        $("#historico_buscar, #historico_texto").on("click", buscarHistorico);
        $("#valor").on("blur", function () {
            const v = lerValor($(this).val());
            if (Number.isFinite(v)) $(this).val(valorTexto(v));
        }).on("keydown", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                salvar();
            }
        });

        $("#form-lancamento").on("input change", () => (alterado = true));
        // O campo apontado na validação deixa de ficar vermelho quando o usuário o preenche
        $("#form-lancamento").on("input change", ".is-invalid", function () { $(this).removeClass("is-invalid"); });
        $("#btn_salvar").on("click", salvar);
        $(window).on("beforeunload", (e) => {
            if (!alterado) return undefined;
            e.preventDefault();
            return "";
        });
        $("#valor").trigger("focus");
        alterado = false;
    });
}
