import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { buscarImovel } from "../../../helpers/buscas/imovel.js";
import { buscarServico, textoServico } from "../../../helpers/buscas/servico.js";
import { datasDasParcelas } from "../../../helpers/parcelas.js";
import { dataBr, escapar, moeda } from "../../../helpers/acoes_registro.js";
import { motivoFechado, seloSituacao } from "../utils/listagem.js";

/*
 * Lançamento de extra do Shopping (criar, editar e visualizar), no lugar dos dois cadastros do desktop
 * (u_cadastroExtrasCondominio.pas e u_cadastroLotesExtrasCondominio.pas):
 *   - na inclusão, um ou vários boxes, cada um com o seu valor, em uma ou mais parcelas; o valor se repete em cada
 *     parcela, e o total aparece antes de salvar. ?copiar=<código> abre preenchido com os dados de outro extra;
 *   - na alteração, um extra em aberto; a empresa, o lote e a parcela não mudam.
 * A API confere tudo de novo (422 com a lista dos problemas, 409 quando já há lançamento igual).
 */

const MAX_PARCELAS = 120;
const MAX_LANCAMENTOS = 600;
const PARCELAS_NA_PREVIA = 12;
const AJUDA_TIPO = {
    "": "Define em qual ordem de faturamento o extra entra.",
    C: "Entra na ordem de faturamento do condomínio.",
    P: "Entra na ordem de faturamento da publicidade.",
    M: "Não entra nas ordens de faturamento: é faturado à parte, em Mais ações > Faturar extras do box.",
};
const AJUDA_DEB_CRE = { D: "Soma na cobrança do locatário.", C: "Abate da cobrança do locatário." };

let modo = "create";
let alterado = false;
let registro = null;
let empresas = [];
let tipoEscolhido = false;
// Boxes da inclusão: { box, nome, locatario, valor }
let boxes = [];

const urlBase = () => window.base_url || "";
const leitura = () => modo === "view";
const marcarAlterado = () => { if (!leitura()) alterado = true; };
const hoje = () => new Date().toLocaleDateString("sv-SE");
const inteiro = (seletor) => Number(String($(seletor).val() || "").trim() || NaN);
const lerNumero = (v) => Number(String(v || "").replace(",", "."));
const dataValida = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || "");

function atualizarAjudas() {
    $("#ajuda_tipo").text(AJUDA_TIPO[$("#tipo").val()] || "");
    $("#ajuda_deb_cre").text(AJUDA_DEB_CRE[$("#deb_cre").val()] || "");
}

/** A empresa só sugere o tipo (condomínio ou publicidade); o que o usuário escolheu não é trocado. */
function sugerirTipo() {
    if (tipoEscolhido) return;
    const e = empresas.find((x) => String(x.filial) === $("#filial").val());
    $("#tipo").val(e ? e.tipo_sugerido : "").removeClass("is-invalid");
    atualizarAjudas();
}

// ---------------------------------------------------------------- boxes e parcelas (inclusão)

function desenharBoxes() {
    $("#mesmo_valor").toggleClass("d-none", boxes.length < 2);
    if (!boxes.length) {
        $("#lista_boxes").html('<p class="text-muted mb-0">Nenhum box ainda. Use “Adicionar boxes” para escolher um ou vários.</p>');
        return desenharPrevia();
    }
    $("#lista_boxes").html(`<table class="table table-sm grid-padrao mb-0">
        <thead><tr><th>Box</th><th style="width:11rem" class="text-right">Valor (R$)</th><th style="width:3rem"></th></tr></thead>
        <tbody>${boxes.map((b, i) => `<tr>
            <td class="align-middle"><div class="grid-titulo">${escapar(b.nome)}</div><div class="grid-subtitulo">${escapar(b.locatario || "Sem locatário")}</div></td>
            <td><input type="number" class="form-control text-right valor-box" id="valor_box_${i}" data-indice="${i}" min="0.01" max="99999999.99" step="0.01" inputmode="decimal" value="${escapar(b.valor)}" aria-label="Valor do ${escapar(b.nome)}"></td>
            <td class="text-right align-middle"><button type="button" class="btn btn-sm btn-light border btn-retirar-box" data-indice="${i}" title="Retirar ${escapar(b.nome)}"><i class="fas fa-times"></i><span class="sr-only">Retirar</span></button></td>
        </tr>`).join("")}</tbody></table>`);
    return desenharPrevia();
}

function adicionarBoxes() {
    // Busca de imóvel única do projeto (helpers/buscas/imovel.js): só os ativos, marcando vários de uma vez
    buscarImovel({
        titulo: "Adicionar boxes",
        multiplo: {
            rotulo: "Adicionar marcados",
            resumo: (m) => `${m.length} ${m.length === 1 ? "box marcado" : "boxes marcados"}`,
            aoConfirmar: (marcados) => {
                const repetidos = [];
                marcados.forEach((r) => {
                    const nome = r.identificacao || `Box ${r.codigo}`;
                    // Código como veio da busca (com COD_HASHED ele não é um número); a API decodifica
                    if (boxes.some((b) => String(b.box) === String(r.codigo) || b.nome === nome)) { repetidos.push(nome); return; }
                    boxes.push({ box: r.codigo, nome, locatario: r.locatario_nome || "", valor: "" });
                });
                if (repetidos.length) toastr["info"](`Já na lista: ${escapar(repetidos.join(", "))}.`);
                boxes.sort((a, b) => String(a.nome).localeCompare(String(b.nome), "pt-BR", { numeric: true }));
                desenharBoxes();
                marcarAlterado();
            },
        },
    });
}

/** Parcelas e total antes de salvar. */
function desenharPrevia() {
    if (modo !== "create") return;
    const qtd = inteiro("#parcelas");
    $("#dia_vencimento").prop("disabled", !(qtd > 1));
    const primeira = $("#vencimento").val();
    const dia = inteiro("#dia_vencimento");
    const $previa = $("#previa_parcelas");
    if (!dataValida(primeira) || !(Number.isInteger(qtd) && qtd >= 1 && qtd <= MAX_PARCELAS) || (qtd > 1 && !(dia >= 1 && dia <= 31))) { $previa.empty(); return; }
    const soma = boxes.reduce((t, b) => t + (lerNumero(b.valor) > 0 ? lerNumero(b.valor) : 0), 0);
    const credito = $("#deb_cre").val() === "C";
    const datas = datasDasParcelas(primeira, qtd, dia || 1);
    const lancamentos = qtd * boxes.length;
    $previa.html(`
        ${qtd > 1 ? `<div class="mb-2">${datas.slice(0, PARCELAS_NA_PREVIA).map((d, i) => `<span class="badge badge-light border mr-1 mb-1">${i + 1}ª ${dataBr(d)}</span>`).join("")}${qtd > PARCELAS_NA_PREVIA ? `<span class="small text-muted">e mais ${qtd - PARCELAS_NA_PREVIA}, até ${dataBr(datas[qtd - 1])}</span>` : ""}</div>` : ""}
        ${boxes.length ? `<div><b>${lancamentos}</b> ${lancamentos === 1 ? "lançamento" : "lançamentos"}: ${boxes.length} ${boxes.length === 1 ? "box" : "boxes"} × ${qtd} ${qtd === 1 ? "parcela" : "parcelas"}${soma ? ` · ${moeda(soma)} por parcela · total de ${credito ? "créditos" : "débitos"}: <b>${moeda(soma * qtd)}</b>` : ""}</div>` : ""}
        ${lancamentos > MAX_LANCAMENTOS ? `<div class="text-danger">O limite é de ${MAX_LANCAMENTOS} lançamentos por vez. Diminua os boxes ou as parcelas.</div>` : ""}`);
}

// ---------------------------------------------------------------- buscas

function escolherServico() {
    buscarServico({
        titulo: "Serviço",
        aoSelecionar: (s) => {
            $("#servico").val(s.codigo);
            $("#servico_texto").val(textoServico(s)).removeClass("is-invalid");
            marcarAlterado();
        },
    });
}

function trocarBox() {
    buscarImovel({
        titulo: "Box",
        aoSelecionar: (r) => {
            $("#box").val(r.codigo);
            $("#box_texto").val(r.identificacao || `Box ${r.codigo}`).removeClass("is-invalid");
            $("#info_box").text("O locatário é conferido ao salvar.");
            marcarAlterado();
        },
    });
}

// ---------------------------------------------------------------- carregar

function preencherComum(r) {
    $("#servico").val(r.servico || "");
    $("#servico_texto").val(r.servico ? `${r.servico} - ${r.servico_nome}` : "");
    $("#tipo").val(r.tipo);
    $("#deb_cre").val(r.deb_cre === "C" ? "C" : "D");
    atualizarAjudas();
}

function selecionarEmpresa(r) {
    if (!$("#filial option").filter((_, o) => o.value === String(r.filial)).length) $("#filial").append(new Option(`${r.filial} - ${r.empresa_nome}`, r.filial));
    $("#filial").val(String(r.filial));
}

/** Cópia: tudo menos o vencimento, o lote e a observação automática (que é refeita). */
function preencherCopia(r) {
    selecionarEmpresa(r);
    preencherComum(r);
    tipoEscolhido = true;
    const boxValido = r.box_excluido !== "S" && r.box_ativo === "S" && r.tipo_imovel !== "S";
    if (boxValido) boxes = [{ box: r.box, nome: r.box_nome, locatario: r.locatario_nome, valor: r.valor ? r.valor.toFixed(2) : "" }];
    if (!/^Box: .* - parcela: \d+\/\d+/.test(r.observacao)) $("#observacao").val(r.observacao);
    $("#avisos_extra").removeClass("d-none").html(`<i class="fas fa-copy mr-1"></i> Dados copiados do extra ${escapar(r.numero)}. Confira o vencimento antes de salvar.${boxValido ? "" : " O box dele está inativo ou foi excluído e não foi copiado."}`);
    desenharBoxes();
}

function preencher(r) {
    registro = r;
    selecionarEmpresa(r);
    preencherComum(r);
    $(".tela-cabecalho h1 small").text(`nº ${r.numero}`);
    $("#box").val(r.box);
    $("#box_texto").val(r.box_nome);
    $("#info_box").text(r.locatario ? `Locatário atual nesta empresa: ${r.locatario_nome}` : "Sem locação ativa nesta empresa: o extra só será cobrado quando o box tiver uma.");
    $("#valor").val(r.valor.toFixed(2));
    $("#vencimento").val(r.vencimento || "");
    $("#observacao").val(r.observacao);
    $("#situacao_texto").html(seloSituacao(r));
    $("#lote_texto").text(r.lote || "—");
    $("#parcela_texto").text(r.parcela || "—");
    $("#cadastro_texto").text(dataBr(r.data_cadastro) || "—");
    const motivo = motivoFechado(r);
    const avisos = [motivo && `${motivo} Não pode ser alterado nem excluído.`, !r.vencimento && "Extra antigo, sem vencimento. Informe o vencimento para ele entrar em uma ordem de faturamento, ou exclua se não for mais cobrar."].filter(Boolean);
    $("#avisos_extra").toggleClass("d-none", !avisos.length).html(avisos.map((a) => `<div><i class="fas fa-exclamation-triangle mr-1"></i> ${escapar(a)}</div>`).join(""));
    if (motivo && leitura() && !$("#btn_editar").is("[data-sem-permissao]")) $("#btn_editar").attr({ href: "#", "data-indisponivel": motivo });
}

async function carregarEmpresas() {
    const r = await api_requisicao("GET", "/shp_extra/opcoes");
    const dados = r.ok ? r.dados : { empresas: [], padrao: 0 };
    empresas = dados.empresas;
    empresas.forEach((e) => $("#filial").append(new Option(`${e.filial} - ${e.nome}`, e.filial)));
    return dados.padrao;
}

/** Lê o extra; null (com o aviso) quando não dá. */
async function ler(id) {
    const resultado = await api_requisicao("GET", `/shp_extra/${encodeURIComponent(id)}`);
    if (resultado.ok) return resultado.dados;
    await avisarErroApi(resultado, "Não foi possível carregar o extra");
    return null;
}

// ---------------------------------------------------------------- salvar

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const pendentes = [];
    const falta = (campo, texto) => pendentes.push({ campo, texto });
    if (!$("#filial").val()) falta("#filial", "Empresa");
    if (!$("#servico").val()) falta("#servico_texto", "Serviço");
    if (!$("#tipo").val()) falta("#tipo", "Tipo de cobrança");
    if (modo === "create") {
        if (!boxes.length) falta("#btn_adicionar_box", "Ao menos um box");
        boxes.forEach((b, i) => { if (!(lerNumero(b.valor) > 0)) falta(`#valor_box_${i}`, `Valor do ${b.nome} (maior que zero)`); });
        if (!dataValida($("#vencimento").val())) falta("#vencimento", "Vencimento da 1ª parcela");
        const qtd = inteiro("#parcelas");
        const dia = inteiro("#dia_vencimento");
        if (!(Number.isInteger(qtd) && qtd >= 1 && qtd <= MAX_PARCELAS)) falta("#parcelas", `Quantidade de parcelas (1 a ${MAX_PARCELAS})`);
        else if (qtd > 1 && !(Number.isInteger(dia) && dia >= 1 && dia <= 31)) falta("#dia_vencimento", "Dia do vencimento das parcelas seguintes (1 a 31)");
        else if (qtd * boxes.length > MAX_LANCAMENTOS) falta("#parcelas", `São ${qtd * boxes.length} lançamentos; o limite por vez é ${MAX_LANCAMENTOS}`);
    } else {
        if (!$("#box").val()) falta("#box_texto", "Box");
        if (!(lerNumero($("#valor").val()) > 0)) falta("#valor", "Valor (maior que zero)");
        if (!dataValida($("#vencimento").val())) falta("#vencimento", "Vencimento");
    }
    if (!pendentes.length) return true;
    pendentes.forEach((p) => $(p.campo).filter("input, select").addClass("is-invalid"));
    Swal.fire({
        icon: "warning",
        title: "Revise os campos",
        html: `<ul class="text-left mb-0" style="max-height:260px;overflow:auto">${pendentes.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul>`,
    }).then(() => $(pendentes[0].campo).trigger("focus"));
    return false;
}

function dadosDaTela() {
    const dados = {
        filial: Number($("#filial").val()), servico: $("#servico").val(), tipo: $("#tipo").val(), deb_cre: $("#deb_cre").val(),
        vencimento: $("#vencimento").val(), observacao: $("#observacao").val().trim(),
    };
    if (modo === "edit") return { ...dados, box: $("#box").val(), valor: lerNumero($("#valor").val()) };
    const parcelas = inteiro("#parcelas");
    return { ...dados, itens: boxes.map((b) => ({ box: b.box, valor: lerNumero(b.valor) })), parcelas, ...(parcelas > 1 ? { dia_vencimento: inteiro("#dia_vencimento") } : {}) };
}

async function salvar() {
    if (!validar()) return;
    const dados = dadosDaTela();
    const enviar = (extra = {}) => (modo === "edit"
        ? api_requisicao("PUT", `/shp_extra/${encodeURIComponent($("#id").val())}`, { ...dados, ...extra })
        : api_requisicao("POST", "/shp_extra/", { ...dados, ...extra }));
    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const restaurarBotao = () => $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
    let resultado = await enviar();
    if (!resultado.ok && resultado.status === 409 && resultado.dados && resultado.dados.confirmar) {
        const segue = await Swal.fire({
            icon: "warning", title: "Lançamento repetido?", text: resultado.mensagem,
            showCancelButton: true, confirmButtonText: "Gravar assim mesmo", cancelButtonText: "Voltar",
        });
        if (!segue.isConfirmed) { restaurarBotao(); return; }
        resultado = await enviar({ confirmar: "S" });
    }
    if (!resultado.ok) {
        restaurarBotao();
        avisarErroApi(resultado, "Não foi possível salvar o extra");
        return;
    }
    alterado = false;
    const d = resultado.dados;
    const titulo = modo === "edit" ? `Extra ${d.numero} atualizado` : `${d.quantidade} ${d.quantidade === 1 ? "extra lançado" : "extras lançados"} no lote ${d.lote}`;
    const voltar = () => { location.href = `${urlBase()}/realty/shopping_extras${modo === "create" && d.quantidade === 1 ? `/view/${encodeURIComponent(d.codigos[0])}` : ""}`; };
    if ((d.avisos || []).length) {
        await Swal.fire({ icon: "info", title: titulo, html: `<ul class="text-left mb-0">${d.avisos.map((a) => `<li>${escapar(a)}</li>`).join("")}</ul>` });
        voltar();
        return;
    }
    toastr["success"](titulo + ".", "Sucesso");
    setTimeout(voltar, 600);
}

// ---------------------------------------------------------------- início

function ligarInclusao() {
    $("#btn_adicionar_box").on("click", adicionarBoxes);
    $("#lista_boxes").on("click", ".btn-retirar-box", function () {
        boxes.splice(Number($(this).data("indice")), 1);
        desenharBoxes();
        marcarAlterado();
    });
    $("#lista_boxes").on("input", ".valor-box", function () {
        boxes[Number($(this).data("indice"))].valor = $(this).val();
        desenharPrevia();
    });
    $("#btn_valor_todos").on("click", () => {
        const valor = $("#valor_todos").val();
        if (!(lerNumero(valor) > 0)) { $("#valor_todos").addClass("is-invalid").trigger("focus"); return; }
        boxes.forEach((b) => { b.valor = valor; });
        desenharBoxes();
        marcarAlterado();
    });
    $("#vencimento").on("change", () => {
        // O dia das parcelas seguintes acompanha o da primeira até o usuário escolher outro
        const v = $("#vencimento").val();
        if (dataValida(v) && !$("#dia_vencimento").data("escolhido")) $("#dia_vencimento").val(Number(v.slice(8, 10)));
    });
    $("#dia_vencimento").on("input", function () { $(this).data("escolhido", true); });
    $("#vencimento, #parcelas, #dia_vencimento, #deb_cre").on("input change", desenharPrevia);
    $("#filial").on("change", sugerirTipo);
}

export function iniciarFormulario(modoTela) {
    modo = modoTela;
    $(async function () {
        atualizarAjudas();
        const padrao = await carregarEmpresas();
        if (modo === "create") {
            $("#vencimento").val(hoje());
            $("#dia_vencimento").val(Number(hoje().slice(8, 10)));
            const copiar = $("#copiar").val();
            const origem = copiar ? await ler(copiar) : null;
            if (origem) preencherCopia(origem);
            else {
                if (padrao) $("#filial").val(String(padrao));
                sugerirTipo();
                desenharBoxes();
            }
            ligarInclusao();
        } else {
            const r = await ler($("#id").val());
            if (!r) { location.href = `${urlBase()}/realty/shopping_extras`; return; }
            if (modo === "edit" && motivoFechado(r)) {
                await Swal.fire({ icon: "info", title: "Extra não pode ser alterado", text: motivoFechado(r) });
                location.href = `${urlBase()}/realty/shopping_extras/view/${encodeURIComponent($("#id").val())}`;
                return;
            }
            preencher(r);
            iniciarHistorico({ tabela: "shp_extras", registroId: r.numero });
        }
        if (leitura()) return;

        $("#btn_buscar_servico, #servico_texto").on("click", escolherServico);
        $("#btn_buscar_box, #box_texto").on("click", trocarBox);
        $("#tipo").on("change", () => { tipoEscolhido = true; atualizarAjudas(); });
        $("#deb_cre").on("change", atualizarAjudas);
        $("#form-extra").on("input change", marcarAlterado);
        $("#form-extra").on("input change", ".is-invalid", function () { $(this).removeClass("is-invalid"); });
        $("#btn_salvar").on("click", salvar);
        $(window).on("beforeunload", (e) => {
            if (!alterado) return undefined;
            e.preventDefault();
            return "";
        });
        $(modo === "create" ? "#filial" : "#valor").trigger("focus");
    });
}
