import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { buscarLocacao, nomeLocatario } from "../../../helpers/buscas/locacao.js";
import { escapar, dataBr, moeda } from "../../../helpers/acoes_registro.js";
import { SITUACOES, mesReferencia } from "../utils/listagem.js";

/*
 * Cadastro do faturamento de loja (criar, editar e visualizar), como u_cadastrofaturamentoloja.pas:
 *   - locação (número digitado ou busca de locação; só ativas das empresas liberadas) e data de referência;
 *   - mostra o faturamento mínimo, o % sobre o faturamento e o valor de referência da locação; em janeiro, "Calcular
 *     dobrado" (13º: o mínimo conta em dobro), que já vem marcado quando a locação tem o faturamento da loja no 13º
 *     dobrado;
 *   - na inclusão: um lançamento por imóvel da locação com o faturamento informado (e "Repassar" de cada um), todos
 *     gravados juntos; a tela mostra o valor calculado de cada imóvel antes de salvar;
 *   - na alteração: um lançamento (imóvel, faturamento, repassar, somar na base do IR); só em aberto (prévia, faturado
 *     e cancelado só são consultados); em aberto já numa ordem de aluguel pede confirmação;
 *   - faturamento igual já gravado (mesma locação, imóvel, data e valor) pede confirmação.
 * O valor calculado é refeito pela API (422 com a lista dos problemas, 409 para a duplicidade).
 */

let modo = "create";
let alterado = false;
let registro = null;
let locacao = null;
let dobradoTocado = false;

const urlBase = () => window.base_url || "";
const leitura = () => modo === "view";
const marcarAlterado = () => { if (!leitura()) alterado = true; };
const hoje = () => new Date().toLocaleDateString("sv-SE");
const inteiro = (seletor) => Number.parseInt($(seletor).val(), 10);
const numero = (v) => Number(String(v ?? "").replace(",", "."));
const centavos = (v) => Math.round((Number(v) || 0) * 100) / 100;
const percentual = (v) => `${(Number(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;
const emJaneiro = () => /^\d{4}-01-\d{2}$/.test($("#data_refer").val() || "");
const nomeDoImovel = (i) => `${String(i.imovel).padStart(4, "0")} / ${i.nome || `Imóvel ${i.imovel}`}${i.tipo_imovel === "S" ? " (sub-box)" : ""}`;

/** Referência e excedente, com a mesma conta da API (e do desktop). */
function calcular(valor) {
    const minimo = locacao ? locacao.valor_minimo : 0;
    const perc = locacao ? locacao.perc_fatur : 0;
    const dobrado = emJaneiro() && $("#calcular_dobrado").is(":checked");
    const referencia = centavos((minimo * (dobrado ? 2 : 1) * perc) / 100);
    const sobre = centavos(((Number(valor) || 0) * perc) / 100);
    return { referencia, calculado: sobre > referencia ? centavos(sobre - referencia) : 0, dobrado };
}

/** Mês por extenso, 13º (só em janeiro) e o resumo do cálculo da locação. */
function desenharPeriodo() {
    $("#mes_refer").text(mesReferencia($("#data_refer").val()) || "—");
    const janeiro = emJaneiro();
    $("#grupo_dobrado").toggleClass("d-none", !janeiro);
    // Fora de janeiro não há 13º dobrado; em janeiro vem do contrato até o usuário mexer
    if (!janeiro) $("#calcular_dobrado").prop("checked", false);
    else if (!dobradoTocado && !registro && locacao) $("#calcular_dobrado").prop("checked", locacao.fatur_loja_decimo === "D");
    $("#ajuda_dobrado").text(locacao && locacao.fatur_loja_decimo === "D"
        ? "O contrato manda calcular o 13º dobrado: o faturamento mínimo conta em dobro."
        : "O contrato calcula o 13º simples; marque só se for combinado o dobro do mínimo.");
    const { referencia, dobrado } = calcular(0);
    $("#minimo_texto").text(locacao ? moeda(locacao.valor_minimo) : "—");
    $("#percentual_texto").text(locacao ? percentual(locacao.perc_fatur) : "—");
    $("#referencia_texto").text(locacao ? moeda(referencia) : "—");
    $("#referencia_dobro").toggleClass("d-none", !dobrado);
    $("#decimo_texto").text(locacao ? (locacao.fatur_loja_decimo === "D" ? "Dobrado" : "Simples") : "—");
    desenharCalculos();
}

/** Valor calculado de cada imóvel (inclusão) ou do lançamento (alteração), e a soma. */
function desenharCalculos() {
    if (modo === "create") {
        let soma = 0;
        $("#lista_imoveis .linha-imovel").each(function () {
            const valor = numero($(this).find(".valor-imovel").val());
            const { calculado } = calcular(valor);
            if (valor > 0) soma += calculado;
            $(this).find(".calculado-imovel").html(valor > 0
                ? `<span class="grid-numero${calculado > 0 ? "" : " text-muted"}">${moeda(calculado)}</span>`
                : '<span class="grid-subtitulo">—</span>');
        });
        $("#soma_calculado").text(moeda(soma));
        return;
    }
    const valor = numero($("#valor_fatur").val());
    $("#calculado_texto").text(valor > 0 ? moeda(calcular(valor).calculado) : "—");
}

/** Texto de apoio da locação: locatário, empresa, vigência e a situação quando não está ativa. */
function desenharLocacao() {
    $("#alerta_locacao").addClass("d-none").text("");
    if (!locacao) return;
    const vigencia = [dataBr(locacao.vigencia_inicial), dataBr(locacao.vigencia_final)].filter(Boolean).join(" a ");
    $("#info_locacao").html(`<b>${escapar(nomeLocatario(locacao))}</b> · empresa ${escapar(locacao.filial)}${locacao.empresa_nome ? ` - ${escapar(locacao.empresa_nome)}` : ""}${vigencia ? ` · vigência ${vigencia}` : ""}`);
    const mesma = registro && Number(registro.locacao) === Number(locacao.numero);
    const situacao = { I: "inativa", C: "cancelada" }[locacao.situacao];
    if (situacao) {
        $("#alerta_locacao").removeClass("d-none").text(mesma ? `Atenção: a locação está ${situacao}.` : `A locação está ${situacao}: não recebe lançamentos novos.`);
    } else if (!(locacao.perc_fatur > 0)) {
        $("#alerta_locacao").removeClass("d-none").text("A locação não tem \"% sobre o faturamento\" no contrato: o valor calculado fica zero.");
    }
}

/** Inclusão: uma linha por imóvel da locação, com o faturamento, "Repassar" e o valor calculado. */
function desenharImoveis() {
    const $lista = $("#lista_imoveis");
    if (!locacao) { $lista.addClass("text-muted small").text("Escolha antes a locação."); return; }
    if (!locacao.imoveis.length) { $lista.addClass("text-muted small").text("A locação não tem imóvel cadastrado."); return; }
    // Linhas em grade (e não tabela): no celular cada imóvel vira um bloco, sem rolagem para o lado
    const linhas = locacao.imoveis.map((i, n) => `
        <div class="row align-items-center border-bottom py-2 mx-0 linha-imovel" data-imovel="${i.imovel}" data-tipo="${i.tipo_imovel}">
            <div class="col-12 col-md-4 px-1 mb-1 mb-md-0"><label for="valor_imovel_${n}" class="mb-0 nome-imovel">${escapar(nomeDoImovel(i))}</label></div>
            <div class="col-7 col-md-3 px-1"><input type="number" id="valor_imovel_${n}" class="form-control text-right valor-imovel" min="0.01" max="99999999.99" step="0.01" inputmode="decimal" placeholder="Faturamento (R$)"></div>
            <div class="col-5 col-md-2 px-1 text-md-center">
                <div class="custom-control custom-checkbox d-inline-block">
                    <input type="checkbox" class="custom-control-input repassar-imovel" id="repassar_imovel_${n}">
                    <label class="custom-control-label" for="repassar_imovel_${n}">Repassar</label>
                </div>
            </div>
            <div class="col-12 col-md-3 px-1 mt-1 mt-md-0 text-md-right"><span class="d-md-none text-muted small">Valor calculado: </span><span class="calculado-imovel"><span class="grid-subtitulo">—</span></span></div>
        </div>`).join("");
    $lista.removeClass("text-muted small").html(`
        <div class="row d-none d-md-flex border-bottom py-2 mx-0 small text-muted font-weight-bold">
            <div class="col-md-4 px-1">Imóvel</div><div class="col-md-3 px-1 text-right">Faturamento do período (R$)</div>
            <div class="col-md-2 px-1 text-center" title="Repassar o valor calculado ao proprietário do imóvel">Repassar ao proprietário</div><div class="col-md-3 px-1 text-right">Valor calculado</div>
        </div>
        ${linhas}
        <div class="d-flex justify-content-between justify-content-md-end py-2 px-1" style="gap:1rem">
            <span>Soma do valor calculado</span><b id="soma_calculado" class="grid-numero">${moeda(0)}</b>
        </div>`);
    desenharCalculos();
}

/** Alteração: imóveis da locação no select (valor "imóvel|tipo"). */
function desenharSelectImoveis(selecionar = "") {
    const $sel = $("#imovel").empty();
    if (!locacao) { $sel.append(new Option("Escolha antes a locação", "")); return; }
    if (!locacao.imoveis.length) { $sel.append(new Option("A locação não tem imóvel cadastrado", "")); return; }
    if (locacao.imoveis.length > 1 && !selecionar) $sel.append(new Option("Escolha o imóvel", ""));
    locacao.imoveis.forEach((i) => $sel.append(new Option(nomeDoImovel(i), `${i.imovel}|${i.tipo_imovel}`)));
    $sel.val(selecionar || (locacao.imoveis.length === 1 ? `${locacao.imoveis[0].imovel}|${locacao.imoveis[0].tipo_imovel}` : ""));
}

/** Lê a locação digitada ou escolhida (GET /locacao_faturloja/locacao/:numero). */
async function carregarLocacao(selecionar = "") {
    const numeroLocacao = inteiro("#locacao");
    locacao = null;
    $("#alerta_locacao").addClass("d-none").text("");
    $("#info_locacao").text("Carregando a locação...");
    if (numeroLocacao > 0) {
        const resultado = await api_requisicao("GET", `/locacao_faturloja/locacao/${numeroLocacao}`);
        if (resultado.ok) {
            locacao = resultado.dados;
            desenharLocacao();
        } else {
            $("#info_locacao").text("");
            $("#alerta_locacao").removeClass("d-none").text(resultado.status === 404 ? `Locação ${numeroLocacao} não encontrada nas empresas liberadas para você.` : "Não foi possível carregar a locação agora.");
        }
    } else {
        $("#info_locacao").text("Digite o número ou busque pelo locatário, imóvel ou empresa (só locações ativas das empresas liberadas para você).");
    }
    if (modo === "create") desenharImoveis();
    else desenharSelectImoveis(selecionar);
    desenharPeriodo();
}

function escolherLocacao() {
    // Busca de locação única do projeto (helpers/buscas/locacao.js): só as ativas
    buscarLocacao({
        titulo: "Locação",
        aoSelecionar: (r) => {
            $("#locacao").val(r.numero).removeClass("is-invalid");
            marcarAlterado();
            carregarLocacao().then(() => (modo === "create" ? $(".valor-imovel").first() : $("#imovel")).trigger("focus"));
        },
    });
}

function preencher(r) {
    registro = r;
    $("#locacao").val(r.locacao);
    $("#info_locacao").html(`<b>${escapar(r.locatario_nome || `Cliente ${r.locatario}`)}</b> · empresa ${escapar(r.filial)}${r.empresa_nome ? ` - ${escapar(r.empresa_nome)}` : ""}`);
    $("#data_refer").val(r.data_refer || "");
    $("#calcular_dobrado").prop("checked", r.calcular_dobrado === "S");
    $("#valor_fatur").val(Number(r.valor_fatur || 0).toFixed(2));
    $("#repassar").prop("checked", r.repassar === "S");
    $("#soma_base_ir").prop("checked", r.soma_base_ir === "S");
    $("#situacao_texto").html(SITUACOES[r.situacao] || escapar(r.situacao));
    $("#ordem_texto").text(r.ordem || "—");
    $("#repasse_texto").html(SITUACOES[r.situacao_repasse] || "—");
    $("#empresa_texto").text(`${r.filial}${r.empresa_nome ? ` - ${r.empresa_nome}` : ""}`);
    $("#cadastro_texto").text(dataBr(r.data_cadastro) || "—");
    $("#alteracao_texto").text(dataBr(r.data_alteracao) || "—");

    const avisos = {
        F: "Lançamento faturado: não pode ser alterado nem excluído.",
        P: `Lançamento na ordem de faturamento prévia nº ${escapar(r.ordem)}: não pode ser alterado nem excluído. Para mudar o valor, exclua ou cancele a prévia antes.`,
        C: "Lançamento cancelado (a locação foi cancelada ou desativada): não pode ser alterado, mas pode ser excluído.",
    };
    const aviso = avisos[r.situacao] || (r.ordem ? `Lançamento em aberto já na ordem de aluguel nº ${escapar(r.ordem)}.` : "");
    if (aviso) $("#aviso_situacao").removeClass("d-none").html(`<i class="fas fa-${r.situacao === "A" ? "exclamation-triangle" : "lock"} mr-1"></i> ${aviso}`);
    if (r.situacao !== "A") {
        $("#btn_editar").addClass("disabled").attr("aria-disabled", "true").attr("href", "#").on("click", (e) => e.preventDefault());
    }
}

/** Na consulta, os valores gravados no lançamento (a locação pode ter mudado depois). */
function desenharGravado(r) {
    $("#imovel").empty().append(new Option(nomeDoImovel({ imovel: r.imovel, nome: r.imovel_nome, tipo_imovel: r.tipo_imovel }), `${r.imovel}|${r.tipo_imovel}`));
    $("#mes_refer").text(mesReferencia(r.data_refer) || "—");
    $("#grupo_dobrado").toggleClass("d-none", !(r.calcular_dobrado === "S" || /^\d{4}-01-/.test(r.data_refer || "")));
    $("#percentual_texto").text(percentual(r.perc_fatur));
    $("#referencia_texto").text(moeda(r.valor_referencia));
    $("#referencia_dobro").toggleClass("d-none", r.calcular_dobrado !== "S");
    $("#minimo_texto").text(locacao ? `${moeda(locacao.valor_minimo)} (hoje)` : "—");
    $("#decimo_texto").text(locacao ? (locacao.fatur_loja_decimo === "D" ? "Dobrado" : "Simples") : "—");
    $("#calculado_texto").text(moeda(r.valor_calculado));
}

async function carregar() {
    const resultado = await api_requisicao("GET", "/locacao_faturloja/" + encodeURIComponent($("#id").val()));
    if (!resultado.ok) {
        await avisarErroApi(resultado, "Não foi possível carregar o lançamento");
        location.href = `${urlBase()}/realty/store_billings`;
        return false;
    }
    preencher(resultado.dados);
    if (modo === "edit" && registro.situacao !== "A") {
        await Swal.fire({ icon: "info", title: "Lançamento não pode ser alterado", text: $("#aviso_situacao").text().trim() });
        location.href = `${urlBase()}/realty/store_billings/view/${encodeURIComponent($("#id").val())}`;
        return false;
    }
    if (leitura()) {
        const r = await api_requisicao("GET", `/locacao_faturloja/locacao/${registro.locacao}`);
        locacao = r.ok ? r.dados : null;
        desenharGravado(registro);
    } else {
        await carregarLocacao(`${registro.imovel}|${registro.tipo_imovel}`);
    }
    return true;
}

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const pendentes = [];
    if (!(inteiro("#locacao") > 0)) pendentes.push({ campo: "#locacao", texto: "Locação" });
    else if (!locacao) pendentes.push({ campo: "#locacao", texto: "Locação não encontrada nas empresas liberadas para você" });
    else if (locacao.situacao !== "A" && !(registro && Number(registro.locacao) === Number(locacao.numero))) {
        pendentes.push({ campo: "#locacao", texto: `A locação está ${{ I: "inativa", C: "cancelada" }[locacao.situacao] || "inativa"}: não recebe lançamentos novos` });
    }
    if (!$("#data_refer").val()) pendentes.push({ campo: "#data_refer", texto: "Data de referência" });
    const valorOk = (v) => v > 0 && v <= 99999999.99;
    if (modo === "create") {
        const preenchidos = $("#lista_imoveis .linha-imovel").filter(function () { return $(this).find(".valor-imovel").val() !== ""; });
        if (locacao && !preenchidos.length) pendentes.push({ campo: ".valor-imovel:first", texto: "Faturamento do período de pelo menos um imóvel" });
        preenchidos.each(function () {
            const $campo = $(this).find(".valor-imovel");
            if (!valorOk(numero($campo.val()))) pendentes.push({ campo: `#${$campo.attr("id")}`, texto: `${$(this).find(".nome-imovel").text()}: faturamento maior que zero (até 99.999.999,99)` });
        });
    } else {
        if (!$("#imovel").val()) pendentes.push({ campo: "#imovel", texto: "Imóvel da locação" });
        if (!valorOk(numero($("#valor_fatur").val()))) pendentes.push({ campo: "#valor_fatur", texto: "Faturamento do período (maior que zero, até 99.999.999,99)" });
    }
    if (!pendentes.length) return true;

    pendentes.forEach((p) => $(p.campo).addClass("is-invalid"));
    Swal.fire({
        icon: "warning",
        title: "Revise os campos",
        html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul>`,
    }).then(() => $(pendentes[0].campo).first().trigger("focus"));
    return false;
}

/** Itens da inclusão: os imóveis com faturamento informado. */
function itensDaInclusao() {
    return $("#lista_imoveis .linha-imovel").filter(function () { return $(this).find(".valor-imovel").val() !== ""; }).map(function () {
        return {
            imovel: Number($(this).data("imovel")),
            tipo_imovel: String($(this).data("tipo") || "B"),
            valor_fatur: numero($(this).find(".valor-imovel").val()),
            repassar: $(this).find(".repassar-imovel").is(":checked") ? "S" : "N",
        };
    }).get();
}

/** Confirmações antes de gravar: quantidade (inclusão) ou lançamento já numa ordem de aluguel (alteração). */
async function confirmarAntes() {
    if (modo === "create") {
        const itens = itensDaInclusao();
        const soma = itens.reduce((t, i) => t + calcular(i.valor_fatur).calculado, 0);
        const r = await Swal.fire({
            icon: "question",
            title: itens.length > 1 ? `Lançar o faturamento de ${itens.length} imóveis?` : "Lançar o faturamento?",
            html: `Referência ${escapar(dataBr($("#data_refer").val()))} (${escapar(mesReferencia($("#data_refer").val()))}), locação ${escapar(inteiro("#locacao"))}.
                <br>Valor calculado: <b>${moeda(soma)}</b>${soma > 0 ? " (cobrado com o aluguel)" : " — o faturamento não passou do mínimo"}.`,
            showCancelButton: true, confirmButtonText: "Lançar", cancelButtonText: "Voltar",
        });
        return r.isConfirmed;
    }
    if (registro && Number(registro.ordem) > 0) {
        const r = await Swal.fire({
            icon: "warning",
            title: "Lançamento já numa ordem de aluguel",
            html: `Este lançamento já está na ordem de aluguel nº <b>${escapar(registro.ordem)}</b>. A alteração vale para a ordem (se mudar a data de referência para fora do período dela, confira a ordem no SAX desktop). Deseja continuar?`,
            showCancelButton: true, confirmButtonText: "Alterar assim mesmo", cancelButtonText: "Voltar",
        });
        return r.isConfirmed;
    }
    return true;
}

function dadosParaEnviar() {
    const base = {
        locacao: inteiro("#locacao"),
        data_refer: $("#data_refer").val(),
        calcular_dobrado: emJaneiro() && $("#calcular_dobrado").is(":checked") ? "S" : "N",
    };
    if (modo === "create") return { ...base, itens: itensDaInclusao() };
    const [imovel, tipo] = String($("#imovel").val()).split("|");
    return {
        ...base,
        imovel: Number(imovel),
        tipo_imovel: tipo || "B",
        valor_fatur: numero($("#valor_fatur").val()),
        repassar: $("#repassar").is(":checked") ? "S" : "N",
        soma_base_ir: $("#soma_base_ir").is(":checked") ? "S" : "N",
    };
}

const enviar = (dados) => (modo === "edit"
    ? api_requisicao("PUT", "/locacao_faturloja/" + encodeURIComponent($("#id").val()), dados)
    : api_requisicao("POST", "/locacao_faturloja/", dados));

async function salvar() {
    if (!validar()) return;
    if (!(await confirmarAntes())) return;
    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const restaurarBotao = () => $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
    const dados = dadosParaEnviar();
    // A API devolve o motivo (403 com o caminho da permissão, 422 com os campos, 409 com a duplicidade); os dados ficam na tela
    let resultado = await enviar(dados);
    if (!resultado.ok && resultado.status === 409 && resultado.dados && resultado.dados.duplicidade) {
        const r = await Swal.fire({
            icon: "warning", title: "Possível faturamento repetido", text: resultado.mensagem,
            showCancelButton: true, confirmButtonText: "Gravar assim mesmo", cancelButtonText: "Voltar",
        });
        if (!r.isConfirmed) { restaurarBotao(); return; }
        resultado = await enviar({ ...dados, confirmar_duplicidade: "S" });
    }
    if (!resultado.ok) {
        restaurarBotao();
        avisarErroApi(resultado, "Não foi possível salvar o faturamento");
        return;
    }

    alterado = false;
    const d = resultado.dados || {};
    const avisos = d.avisos || [];
    const qtd = Array.isArray(d.registros) ? d.registros.length : 1;
    const voltar = () => (location.href = `${urlBase()}/realty/store_billings${modo === "edit" || qtd > 1 ? "" : d.codigo ? `/view/${encodeURIComponent(d.codigo)}` : ""}`);
    const titulo = modo === "edit" ? "Faturamento atualizado" : qtd > 1 ? `${qtd} lançamentos gravados` : `Lançamento ${d.codigo} gravado`;
    if (avisos.length) {
        await Swal.fire({ icon: "info", title: titulo, html: `<ul class="text-left mb-0">${avisos.map((a) => `<li>${escapar(a)}</li>`).join("")}</ul>` });
        voltar();
        return;
    }
    toastr["success"](titulo + ".", "Sucesso");
    setTimeout(voltar, 600);
}

export function iniciarFormulario(modoTela) {
    modo = modoTela;
    $(async function () {
        if (modo === "create") {
            // Padrão do desktop: referência na data de hoje
            $("#data_refer").val(hoje());
            desenharPeriodo();
        } else {
            iniciarHistorico({ tabela: "locacao_faturloja", registroId: $("#id").val() });
            if (!(await carregar())) return;
        }
        if (leitura()) return;

        $("#btn_buscar_locacao").on("click", escolherLocacao);
        $("#locacao").on("change", () => {
            // O navegador repete o "change" ao sair do campo depois do Enter: a mesma locação não é recarregada
            // (recarregar redesenha a lista de imóveis e apagaria os valores já digitados)
            if (locacao && Number(locacao.numero) === inteiro("#locacao")) return;
            marcarAlterado();
            dobradoTocado = false;
            carregarLocacao();
        });
        $("#locacao").on("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); $("#locacao").trigger("change"); } });
        $("#data_refer").on("change input", desenharPeriodo);
        $("#calcular_dobrado").on("change", () => { dobradoTocado = true; desenharPeriodo(); });
        $("#valor_fatur").on("input change", desenharCalculos);
        $("#lista_imoveis").on("input change", ".valor-imovel", desenharCalculos);

        $("#form-faturamento").on("input change", marcarAlterado);
        $("#form-faturamento").on("input change", ".is-invalid", function () { $(this).removeClass("is-invalid"); });
        $("#btn_salvar").on("click", salvar);
        $(window).on("beforeunload", (e) => {
            if (!alterado) return undefined;
            e.preventDefault();
            return "";
        });
        if (modo === "create") $("#locacao").trigger("focus");
        else $("#valor_fatur").trigger("focus");
    });
}
