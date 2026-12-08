import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { configBuscaPlanoFinanceiro } from "../../../helpers/buscas/financeiro.js";
import { configBuscaHistoricoContabil, textoHistoricoContabil } from "../../../helpers/buscas/contabil.js";
import { escapar, moeda, dataBr } from "../../../helpers/acoes_registro.js";
import { itensMenu, ligarAcoes } from "../utils/acoes.js";
import { textoConta, seloSituacao, seloOrigem, linkEditar } from "../utils/listagem.js";
import { textoTitulo } from "../utils/detalhe.js";

/*
 * Cadastro do lote de lançamentos (criar, editar e visualizar), como u_cadastroLoteContabil.pas do desktop, com as
 * correções dos commits c490c7f8c e ed229f98c do desktop:
 *   - empresa (só as liberadas), competência aberta da empresa, data e histórico obrigatórios; ao menos um lançamento;
 *   - lançamento com conta a débito e a crédito diferentes (plano financeiro, só analíticas) e valor maior que zero;
 *     complemento em branco grava a descrição do histórico padrão (ou ".");
 *   - total de conferência opcional, que precisa bater com a soma dos lançamentos;
 *   - lote encerrado ou de competência encerrada não é alterado; o da integração (pagar, receber, arquivo retorno)
 *     é alterado com a 164.06, mantendo o título, a baixa e o tipo de cada lançamento.
 * A API confere tudo de novo (422 com a lista dos problemas, 409 encerrado, 403 sem permissão).
 */

let alterado = false;
let registro = null;
let lancamentos = [];
let editando = null; // índice do lançamento no modal (null = novo)
let competencias = [];
const escolhidos = {}; // conta ou histórico escolhido em cada campo do modal ({ codigo, cod_contabil, nome })

const urlBase = () => window.base_url || "";
const LISTAGEM = () => urlBase() + "/accounting/lots";
const hojeIso = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

/** Valor digitado ("1.234,56", "1234,5" ou "1234.56") em número; NaN se não for valor. */
function lerValor(texto) {
    const t = String(texto ?? "").trim().replace(/^R\$\s*/, "");
    if (!t) return NaN;
    const n = Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
    return Number.isFinite(n) ? Math.round(n * 100) / 100 : NaN;
}
const valorTexto = (v) => (Number.isFinite(v) ? v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "");
const somaLancamentos = () => Math.round(lancamentos.reduce((s, l) => s + (Number(l.valor) || 0), 0) * 100) / 100;

// ---------------------------------------------------------------------------------------------- empresa e competência

async function carregarOpcoes() {
    const r = await api_get("/contabil_lote/opcoes").catch(() => null);
    const empresas = r && Array.isArray(r.empresas) ? r.empresas : [];
    $("#filial").append(empresas.map((e) => $("<option>").val(e.valor).text(e.texto)));
    return { empresas, inicial: r ? Number(r.filial_inicial) || 0 : 0 };
}

/** Competências da empresa no select (encerradas aparecem desabilitadas); devolve a sugerida para o lote novo. */
async function carregarCompetencias(filial, selecionada = null) {
    const $c = $("#competencia").empty();
    competencias = [];
    if (!filial) {
        $c.append($("<option>").val("").text("Escolha a empresa"));
        return 0;
    }
    const r = await api_get("/contabil_lote/competencias", { filial }).catch(() => null);
    competencias = r && Array.isArray(r.data) ? r.data : [];
    if (!competencias.length) {
        $c.append($("<option>").val("").text("Nenhuma competência cadastrada"));
        mostrarAlertaCompetencia("Esta empresa não tem competências cadastradas. Cadastre a competência em Contábil > Competências.");
        return 0;
    }
    $c.append($("<option>").val("").text("Selecione"));
    competencias.forEach((x) => {
        const encerrada = x.situacao === "E";
        const atual = selecionada && Number(selecionada) === x.codigo;
        $c.append($("<option>").val(x.codigo).text(`${x.competencia} - ${x.mes_nome}${encerrada ? " (encerrada)" : ""}`).prop("disabled", encerrada && !atual));
    });
    return Number(r.sugerida) || 0;
}

function mostrarAlertaCompetencia(texto) {
    $("#alerta_competencia").toggleClass("d-none", !texto).text(texto || "");
}

/** Aviso (sem impedir) quando a data do lançamento não é do mês da competência. */
function conferirDataNaCompetencia() {
    const c = competencias.find((x) => String(x.codigo) === String($("#competencia").val()));
    const data = $("#data_lancamento").val();
    if (!c || !data) return mostrarAlertaCompetencia("");
    const [ano, mes] = data.split("-").map(Number);
    mostrarAlertaCompetencia(ano !== c.exercicio || mes !== c.mes
        ? `A data do lançamento (${dataBr(data)}) não é da competência ${c.competencia}. Confira antes de salvar.`
        : "");
}

// ------------------------------------------------------------------------------------------------------ lançamentos

function htmlLancamento(l, i, leitura) {
    const historico = [l.historico_codigo ? `${l.historico_codigo} - ${l.historico_nome || ""}` : "", l.complemento && l.complemento !== "." ? l.complemento : ""].filter(Boolean).join(": ");
    const avisos = [];
    if (l.titulo) avisos.push(`<span class="grid-subtitulo"><i class="fas fa-file-invoice-dollar mr-1"></i>${escapar(textoTitulo(l))}</span>`);
    if (l.lote_exportacao) avisos.push(`<span class="badge badge-light border" title="Lote de exportação ${escapar(l.lote_exportacao)}">Exportado</span>`);
    if (l.id && (l.debito_no_plano === false || l.credito_no_plano === false)) {
        avisos.push('<span class="badge badge-warning" title="A conta não existe mais no plano financeiro: escolha outra para salvar o lote">Conta fora do plano</span>');
    }
    const acoes = leitura ? "" : `
        <div class="btn-group btn-group-sm lote-mvto-acoes">
            <button type="button" class="btn btn-light border" data-lanc-editar="${i}" title="Alterar o lançamento"><i class="fas fa-pen"></i></button>
            <button type="button" class="btn btn-light border" data-lanc-duplicar="${i}" title="Duplicar o lançamento"><i class="far fa-copy"></i></button>
            <button type="button" class="btn btn-light border text-danger" data-lanc-remover="${i}" title="Remover o lançamento"><i class="fas fa-trash-alt"></i></button>
        </div>`;
    return `
        <div class="lote-mvto" data-indice="${i}">
            <div class="lote-mvto-num">${i + 1}</div>
            <div class="lote-mvto-contas">
                <div><span class="lote-dc">D</span>${escapar(textoConta(l.conta_debito) || "—")}</div>
                <div><span class="lote-dc">C</span>${escapar(textoConta(l.conta_credito) || "—")}</div>
            </div>
            <div class="lote-mvto-hist">${escapar(historico) || '<span class="text-muted">Sem histórico</span>'}${avisos.length ? `<div class="lote-mvto-avisos">${avisos.join(" ")}</div>` : ""}</div>
            <div class="lote-mvto-valor">${moeda(l.valor)}</div>
            ${acoes}
        </div>`;
}

function desenharLancamentos(leitura) {
    $("#lista_lancamentos").html(lancamentos.length
        ? lancamentos.map((l, i) => htmlLancamento(l, i, leitura)).join("")
        : `<div class="text-muted py-3 text-center">${leitura ? "Lote sem lançamentos." : 'Nenhum lançamento. Use "Incluir lançamento".'}</div>`);
    const total = somaLancamentos();
    const conferencia = lerValor($("#total_conferencia").val());
    const diferenca = Number.isFinite(conferencia) && conferencia > 0 ? Math.round((conferencia - total) * 100) / 100 : 0;
    $("#total_lancamentos").html(`
        <span>${lancamentos.length} lançamento${lancamentos.length === 1 ? "" : "s"}</span>
        <span>Total <b>${moeda(total)}</b></span>
        ${diferenca ? `<span class="text-warning" title="Diferença entre o total de conferência e a soma dos lançamentos"><i class="fas fa-exclamation-triangle mr-1"></i>Diferença ${moeda(diferenca)}</span>` : ""}`);
}

// Campo de conta / histórico do modal: código no campo oculto, o registro escolhido e o texto no botão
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
        },
        aoLimpar: () => preencherCampo(prefixo, null, ""),
        temValor: () => !!$(`#${prefixo}`).val(),
    });
}

function buscarHistorico() {
    abrirBusca({
        ...configBuscaHistoricoContabil({ titulo: "Histórico padrão" }),
        aoSelecionar: (r) => preencherCampo("lanc_historico", { codigo: Number(r.codigo), nome: r.nome || "" }, textoHistoricoContabil(r)),
        aoLimpar: () => preencherCampo("lanc_historico", null, ""),
        temValor: () => !!$("#lanc_historico").val(),
    });
}

function abrirLancamento(indice = null, base = null) {
    editando = indice;
    const l = indice !== null ? lancamentos[indice] : base;
    $("#titulo_lancamento").text(indice !== null ? `Lançamento ${indice + 1}` : "Novo lançamento");
    preencherCampo("lanc_debito", l && l.conta_debito, l ? textoConta(l.conta_debito) : "");
    preencherCampo("lanc_credito", l && l.conta_credito, l ? textoConta(l.conta_credito) : "");
    preencherCampo("lanc_historico", l && l.historico_codigo ? { codigo: l.historico_codigo, nome: l.historico_nome || "" } : null,
        l && l.historico_codigo ? `${l.historico_codigo} - ${l.historico_nome || ""}` : "");
    $("#lanc_valor").val(l ? valorTexto(l.valor) : "").removeClass("is-invalid");
    $("#lanc_complemento").val(l && l.complemento !== "." ? l.complemento || "" : "");
    // Lançamento da integração: o título e a baixa ficam; só as contas, o valor e o histórico mudam
    const integ = indice !== null && l && l.titulo;
    $("#lanc_integracao").toggleClass("d-none", !integ).html(integ
        ? `<i class="fas fa-link mr-1"></i>Gerado pela integração: ${escapar(textoTitulo(l))}${l.cod_baixa ? ` · baixa ${escapar(l.cod_baixa)}` : ""}. O título e a baixa continuam ligados ao lançamento.`
        : "");
    $("#lanc_salvar_outro").toggleClass("d-none", indice !== null);
    $("#modal_lancamento").modal("show");
}

/** Confere e grava o lançamento do modal na lista; devolve false com a lista do que falta. */
function confirmarLancamento() {
    $("#modal_lancamento .is-invalid").removeClass("is-invalid");
    const debito = Number($("#lanc_debito").val()) || 0;
    const credito = Number($("#lanc_credito").val()) || 0;
    const valor = lerValor($("#lanc_valor").val());
    const pendentes = [];
    if (!debito) pendentes.push({ campo: "#lanc_debito_texto", texto: "Conta a débito" });
    if (!credito) pendentes.push({ campo: "#lanc_credito_texto", texto: "Conta a crédito" });
    if (debito && debito === credito) pendentes.push({ campo: "#lanc_credito_texto", texto: "A conta a débito e a conta a crédito devem ser diferentes" });
    if (!Number.isFinite(valor) || valor <= 0) pendentes.push({ campo: "#lanc_valor", texto: "Valor maior que zero" });
    else if (valor > 99999999.99) pendentes.push({ campo: "#lanc_valor", texto: "Valor até R$ 99.999.999,99" });
    if (pendentes.length) {
        pendentes.forEach((p) => $(p.campo).addClass("is-invalid"));
        Swal.fire({ icon: "warning", title: "Revise o lançamento", html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul>` })
            .then(() => $(pendentes[0].campo).trigger("focus"));
        return false;
    }
    const anterior = editando !== null ? lancamentos[editando] : null;
    const historico = escolhidos.lanc_historico;
    let complemento = $("#lanc_complemento").val().trim();
    // O "." que o desktop grava sem complemento aparece vazio no modal: sem mudança, continua "."
    if (!complemento && anterior && anterior.complemento === ".") complemento = ".";
    const contaDebito = escolhidos.lanc_debito;
    const contaCredito = escolhidos.lanc_credito;
    const novo = {
        ...(anterior || { id: 0, titulo: 0, lote_exportacao: 0 }),
        conta_debito: { ...contaDebito },
        conta_credito: { ...contaCredito },
        debito_no_plano: anterior && contaDebito.codigo === anterior.conta_debito.codigo ? anterior.debito_no_plano : true,
        credito_no_plano: anterior && contaCredito.codigo === anterior.conta_credito.codigo ? anterior.credito_no_plano : true,
        valor,
        historico_codigo: historico ? historico.codigo : 0,
        historico_nome: historico ? historico.nome : "",
        complemento,
    };
    if (editando !== null) lancamentos[editando] = novo;
    else lancamentos.push(novo);
    alterado = true;
    desenharLancamentos(false);
    return true;
}

// --------------------------------------------------------------------------------------------------------- gravação

function lerDados() {
    return {
        filial: $("#filial").val(),
        competencia: $("#competencia").val(),
        data_lancamento: $("#data_lancamento").val(),
        historico: $("#historico").val().trim(),
        total_conferencia: $("#total_conferencia").val().trim(),
        lancamentos: lancamentos.map((l) => ({
            id: l.id || 0,
            conta_debito: l.conta_debito.codigo,
            conta_credito: l.conta_credito.codigo,
            valor: l.valor,
            historico_codigo: l.historico_codigo || 0,
            complemento: l.complemento || "",
        })),
    };
}

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const pendentes = [];
    const d = lerDados();
    if (!d.filial) pendentes.push({ campo: "#filial", texto: "Empresa" });
    if (!d.competencia) pendentes.push({ campo: "#competencia", texto: "Competência" });
    if (!d.data_lancamento) pendentes.push({ campo: "#data_lancamento", texto: "Data do lançamento" });
    if (!d.historico) pendentes.push({ campo: "#historico", texto: "Histórico do lote" });
    if (!lancamentos.length) pendentes.push({ campo: "#btn_incluir_lancamento", texto: "Ao menos um lançamento" });
    const conferencia = lerValor(d.total_conferencia);
    if (d.total_conferencia && (!Number.isFinite(conferencia) || conferencia < 0)) pendentes.push({ campo: "#total_conferencia", texto: "Total de conferência: informe um valor" });
    else if (conferencia > 0 && Math.round(conferencia * 100) !== Math.round(somaLancamentos() * 100)) {
        pendentes.push({ campo: "#total_conferencia", texto: `A soma dos lançamentos (${moeda(somaLancamentos())}) não confere com o total de conferência (${moeda(conferencia)})` });
    }
    if (!pendentes.length) return true;

    pendentes.forEach((p) => $(p.campo).addClass("is-invalid"));
    Swal.fire({
        icon: "warning",
        title: "Revise o lote",
        html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul>`,
    }).then(() => $(pendentes[0].campo).trigger("focus"));
    return false;
}

async function salvar(modo) {
    if (!validar()) return;

    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const dados = lerDados();
    // A API devolve o motivo (403 com o caminho da permissão, 422 com a lista, 409 encerrado); os dados ficam na tela
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/contabil_lote/" + encodeURIComponent($("#id").val()), dados)
        : await api_requisicao("POST", "/contabil_lote/", dados);
    if (!resultado.ok) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        avisarErroApi(resultado, "Não foi possível salvar o lote");
        return;
    }

    alterado = false;
    toastr["success"](modo === "edit" ? `Lote ${resultado.dados.numero} atualizado.` : `Lote ${resultado.dados.numero} cadastrado.`, "Sucesso");
    setTimeout(() => (location.href = `${LISTAGEM()}/view/${encodeURIComponent(resultado.dados.codigo)}`), 600);
}

// ---------------------------------------------------------------------------------------------------- carregamento

function mostrarInformacoes(r) {
    const exportados = Number(r.qtd_exportados) || 0;
    $("#titulo_lote").text(`Lote ${r.numero} · ${r.competencia}`);
    $("#info_situacao").html(seloSituacao(r));
    $("#info_origem").html(seloOrigem(r));
    $("#info_cadastro").text(dataBr(r.data_cadastro) || "—");
    $("#info_alteracao").text(dataBr(r.data_alteracao) || "—");
    $("#info_exportados").text(exportados ? `${exportados} de ${r.qtd_lancamentos} lançamento(s)` : "Nenhum");
    $("#info_recalculo").text(r.data_recalculo ? dataBr(r.data_recalculo) : "—");
    if (r.bloqueio) $("#alerta_bloqueio").removeClass("d-none").html(`<i class="fas fa-lock mr-1"></i>${escapar(r.bloqueio)}`);
    const avisos = [];
    if (r.integracao) {
        avisos.push(`Lote gerado pela integração (${escapar(r.origem_nome)}${r.titulo ? `, título ${escapar(r.titulo)}` : ""}${r.cod_baixa ? `, baixa ${escapar(r.cod_baixa)}` : ""}). `
            + "Alterar exige a permissão de alterar lançamento da integração; o título e a baixa continuam ligados e a alteração fica no histórico. "
            + "Para refazer os lançamentos a partir do financeiro, use Mais ações > Recalcular lote.");
    }
    if (exportados) avisos.push(`${exportados} lançamento(s) já exportado(s) para a contabilidade: os que forem alterados voltam a ficar pendentes de exportação.`);
    if (avisos.length) $("#alerta_integracao").removeClass("d-none").html(avisos.map((a) => `<div><i class="fas fa-info-circle mr-1"></i>${a}</div>`).join(""));
}

async function carregar(modo) {
    const r = await api_requisicao("GET", "/contabil_lote/" + encodeURIComponent($("#id").val()));
    if (!r.ok || !r.dados || r.dados.numero === undefined) {
        Swal.fire({ icon: "error", title: "Lote não encontrado", text: "Ele pode ter sido excluído ou ser de uma empresa não liberada para você." })
            .then(() => (location.href = LISTAGEM()));
        return false;
    }
    registro = r.dados;
    // Encerrado ou de competência encerrada: a edição volta para a visualização com a explicação
    if (modo === "edit" && registro.bloqueio) {
        Swal.fire({ icon: "info", title: "Lote bloqueado", text: registro.bloqueio })
            .then(() => (location.href = `${LISTAGEM()}/view/${encodeURIComponent($("#id").val())}`));
        return false;
    }
    if (modo === "edit" && registro.qtd_lancamentos > (registro.lancamentos || []).length) {
        Swal.fire({ icon: "info", title: "Lote muito grande", text: `O lote tem ${registro.qtd_lancamentos} lançamentos: a tela altera lotes com até ${(registro.lancamentos || []).length}.` })
            .then(() => (location.href = `${LISTAGEM()}/view/${encodeURIComponent($("#id").val())}`));
        return false;
    }

    if (registro.filial && !$(`#filial option[value="${registro.filial}"]`).length) {
        $("#filial").append($("<option>").val(registro.filial).text(`${registro.filial}${registro.empresa_nome ? " - " + registro.empresa_nome : ""}`));
    }
    $("#filial").val(registro.filial ? String(registro.filial) : "");
    await carregarCompetencias(registro.filial, registro.competencia_codigo);
    // Lote antigo sem o código da competência: a de mesmo mês e ano da empresa
    const daCompetencia = competencias.find((c) => c.codigo === registro.competencia_codigo)
        || competencias.find((c) => c.exercicio === registro.exercicio && c.mes === registro.mes);
    if (daCompetencia) $("#competencia").val(String(daCompetencia.codigo));
    else if (modo === "edit") mostrarAlertaCompetencia(`A competência ${registro.competencia} do lote não está cadastrada para a empresa. Escolha a competência.`);
    else $("#competencia").append($("<option>").val("").text(registro.competencia).prop("selected", true));
    $("#data_lancamento").val(registro.data_lancamento || "");
    $("#historico").val(String(registro.historico || "").replace(/\s+/g, " ").trim());
    lancamentos = (registro.lancamentos || []).map((l) => ({ ...l }));
    mostrarInformacoes(registro);
    desenharLancamentos(modo === "view");

    if (modo === "view") {
        $("#menu_mais_acoes").html(itensMenu(registro));
        // Editar: bloqueado (encerrado), sem permissão (alterar; e integração nos lotes gerados por ela) ou o link
        $("#btn_editar").replaceWith(`<a ${linkEditar(registro)} class="btn btn-primary" id="btn_editar"><i class="fas fa-pen mr-1"></i> Editar</a>`);
    }
    return true;
}

export function iniciarFormulario(modo) {
    $(async function () {
        const { empresas, inicial } = await carregarOpcoes();
        if (modo !== "create") {
            iniciarHistorico({ tabela: "contabil_lote", registroId: $("#id").val() });
            if (!(await carregar(modo))) return;
        } else {
            // Novo: a empresa do login com "Exigir a empresa" (ou a única liberada) e a competência sugerida
            const filial = inicial || (empresas.length === 1 ? empresas[0].valor : 0);
            if (filial) {
                $("#filial").val(String(filial));
                const sugerida = await carregarCompetencias(filial);
                if (sugerida) $("#competencia").val(String(sugerida));
            }
            $("#data_lancamento").val(hojeIso());
            desenharLancamentos(false);
        }
        if (modo === "view") {
            // Recálculo pela tela do registro: recarrega depois
            ligarAcoes("#menu_mais_acoes", { registro: () => registro, aoConcluir: () => location.reload() });
            return;
        }

        $("#filial").on("change", async () => {
            const sugerida = await carregarCompetencias($("#filial").val());
            if (sugerida && modo === "create") $("#competencia").val(String(sugerida));
            conferirDataNaCompetencia();
        });
        $("#competencia, #data_lancamento").on("change", conferirDataNaCompetencia);
        $("#total_conferencia").on("input", () => desenharLancamentos(false)).on("blur", function () {
            const v = lerValor($(this).val());
            if (Number.isFinite(v)) $(this).val(valorTexto(v));
        });
        $("#lanc_valor").on("blur", function () {
            const v = lerValor($(this).val());
            if (Number.isFinite(v)) $(this).val(valorTexto(v));
        }).on("keydown", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                if (confirmarLancamento()) $("#modal_lancamento").modal("hide");
            }
        });

        // Lançamentos: incluir, alterar, duplicar e remover
        $("#btn_incluir_lancamento").on("click", () => abrirLancamento());
        $("#lista_lancamentos")
            .on("click", "[data-lanc-editar]", function () { abrirLancamento(Number($(this).attr("data-lanc-editar"))); })
            .on("click", "[data-lanc-duplicar]", function () {
                const l = lancamentos[Number($(this).attr("data-lanc-duplicar"))];
                abrirLancamento(null, { ...l, id: 0, titulo: 0, cod_baixa: 0, lote_exportacao: 0, titulo_info: null });
            })
            .on("click", "[data-lanc-remover]", async function () {
                const i = Number($(this).attr("data-lanc-remover"));
                const l = lancamentos[i];
                const ok = await Swal.fire({
                    icon: "warning",
                    title: `Remover o lançamento ${i + 1}?`,
                    html: `${escapar(textoConta(l.conta_debito))} → ${escapar(textoConta(l.conta_credito))}: <b>${moeda(l.valor)}</b>${l.titulo ? `<p class="small text-muted mt-2 mb-0">Lançamento da integração (${escapar(textoTitulo(l))}).</p>` : ""}<p class="small text-muted mt-2 mb-0">A remoção vale ao salvar o lote.</p>`,
                    showCancelButton: true, confirmButtonText: "Remover", cancelButtonText: "Cancelar", focusCancel: true,
                });
                if (!ok.isConfirmed) return;
                lancamentos.splice(i, 1);
                alterado = true;
                desenharLancamentos(false);
            });
        $("#lanc_debito_buscar, #lanc_debito_texto").on("click", () => buscarConta("lanc_debito", "Conta a débito"));
        $("#lanc_credito_buscar, #lanc_credito_texto").on("click", () => buscarConta("lanc_credito", "Conta a crédito"));
        $("#lanc_historico_buscar, #lanc_historico_texto").on("click", buscarHistorico);
        $("#lanc_salvar").on("click", () => { if (confirmarLancamento()) $("#modal_lancamento").modal("hide"); });
        $("#lanc_salvar_outro").on("click", () => {
            if (!confirmarLancamento()) return;
            // O próximo começa com as mesmas contas e o mesmo histórico (lançamentos parecidos em sequência)
            const ultimo = lancamentos[lancamentos.length - 1];
            abrirLancamento(null, { ...ultimo, id: 0, valor: NaN, complemento: "", titulo: 0 });
            setTimeout(() => $("#lanc_valor").trigger("focus"), 300);
        });
        $("#modal_lancamento").on("shown.bs.modal", () => {
            if (!$("#lanc_debito").val()) $("#lanc_debito_texto").trigger("focus");
            else $("#lanc_valor").trigger("focus");
        });

        $("#form-lote").on("input change", () => (alterado = true));
        // O campo apontado na validação deixa de ficar vermelho quando o usuário o preenche
        $("#form-lote, #modal_lancamento").on("input change", ".is-invalid", function () { $(this).removeClass("is-invalid"); });
        $("#btn_salvar").on("click", () => salvar(modo));
        $(window).on("beforeunload", (e) => {
            if (!alterado) return undefined;
            e.preventDefault();
            return "";
        });
        (modo === "create" && !$("#filial").val() ? $("#filial") : $("#historico")).trigger("focus");
        conferirDataNaCompetencia();
        alterado = false;
    });
}
