import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { buscarFornecedor, textoFornecedor } from "../../../helpers/buscas/fornecedor.js";
import { buscarServico, textoServico } from "../../../helpers/buscas/servico.js";

/*
 * Cadastro do lançamento extra do proprietário (criar, editar e visualizar), como u_cadastroExtrasContratoAdm.pas:
 *   - proprietário (fornecedor), imóvel (os imóveis ativos de que ele é sócio, das empresas liberadas), serviço, data de
 *     referência, débito ou crédito, valor e observação obrigatórios;
 *   - o imóvel precisa de contrato de administração ativo com o proprietário no repasse (o aviso aparece ao escolher);
 *   - a observação é sugerida com o serviço e o mês da referência e acompanha a troca de serviço ou de data, a menos
 *     que o usuário tenha escrito outra;
 *   - "Lançar também nos meses seguintes" (só na inclusão) grava um lançamento por mês até dezembro;
 *   - lançamento em prévia ou faturado na ordem de repasse não é alterado.
 * A API confere tudo de novo (422 com a lista dos problemas).
 */

const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const SITUACOES = {
    A: '<span class="badge badge-warning">Em aberto</span>',
    P: '<span class="badge badge-info">Prévia</span>',
    F: '<span class="badge badge-success">Faturado</span>',
    C: '<span class="badge badge-secondary">Cancelado</span>',
};

let modo = "create";
let alterado = false;
let registro = null;
let imoveis = [];
let servicoNome = "";
let observacaoSugerida = "";

const urlBase = () => window.base_url || "";
const leitura = () => modo === "view";
const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const dataBr = (iso) => (iso && /^\d{4}-\d{2}-\d{2}/.test(iso) ? iso.slice(0, 10).split("-").reverse().join("/") : "");
const marcarAlterado = () => { if (!leitura()) alterado = true; };
const hoje = () => new Date().toLocaleDateString("sv-SE");
const mesAno = (iso) => (/^\d{4}-\d{2}/.test(iso || "") ? `${MESES[Number(iso.slice(5, 7)) - 1]}/${iso.slice(0, 4)}` : "");

/** Observação sugerida "<serviço> Mês <mês>/<ano>": troca só se o usuário não escreveu outra. */
function sugerirObservacao() {
    const ref = $("#referencia").val();
    $("#nome_mes").text(mesAno(ref));
    if (leitura() || !servicoNome || !ref) return;
    const atual = $("#observacao").val().trim();
    const nova = `${servicoNome} Mês ${mesAno(ref)}`;
    if (!atual || atual === observacaoSugerida) $("#observacao").val(nova);
    observacaoSugerida = nova;
}

function atualizarAjudaReplicar() {
    const ref = $("#referencia").val();
    if (!ref) return;
    const mes = Number(ref.slice(5, 7));
    $("#ajuda_replicar").text(mes === 12
        ? "A referência é de dezembro: só este mês será gravado."
        : `Grava um lançamento por mês (dia 1), de ${MESES[mes - 1].toLowerCase()} até dezembro de ${ref.slice(0, 4)}, com a observação de cada mês. Meses que já têm este lançamento ficam de fora.`);
}

/** Aviso do imóvel escolhido: sem contrato de administração ativo ou proprietário fora do repasse. */
function desenharImovel() {
    const im = imoveis.find((i) => String(i.codigo) === String($("#imovel").val()));
    $("#alerta_imovel, #info_contrato").addClass("d-none");
    if (!im) return;
    if (!im.contrato) {
        $("#alerta_imovel").removeClass("d-none").text("O imóvel não tem contrato de administração ativo: o lançamento não pode ser gravado.");
    } else if (im.no_repasse !== "S") {
        $("#alerta_imovel").removeClass("d-none").text(`O proprietário não está na lista de repasse do contrato de administração ${im.contrato} deste imóvel.`);
    } else {
        $("#info_contrato").removeClass("d-none").html(`Contrato de administração <a href="${urlBase()}/realty/administration_contracts/view/${encodeURIComponent(im.contrato)}" target="_blank" rel="noopener">${escapar(im.contrato)}</a> · empresa ${escapar(im.filial)}`);
    }
}

/** Imóveis do proprietário (como o combo do desktop); `selecionar`: imóvel a deixar escolhido. */
async function carregarImoveis(selecionar = 0) {
    const proprietario = $("#proprietario").val();
    const $sel = $("#imovel").empty();
    imoveis = [];
    if (!proprietario) { $sel.append(new Option("Escolha antes o proprietário", "")); desenharImovel(); return; }
    $sel.append(new Option("Carregando...", ""));
    const resposta = await api_get("/contrato_adm_extra/imoveis", { proprietario, incluir: selecionar || "" }).catch(() => null);
    imoveis = resposta && Array.isArray(resposta.data) ? resposta.data : [];
    $sel.empty();
    if (!imoveis.length) {
        $sel.append(new Option("Nenhum imóvel ativo deste proprietário nas empresas liberadas para você", ""));
    } else {
        if (imoveis.length > 1 || !selecionar) $sel.append(new Option("Escolha o imóvel", ""));
        imoveis.forEach((i) => $sel.append(new Option(`${i.nome || `Imóvel ${i.codigo}`} (cód. ${i.codigo})${i.ativo === "N" ? " - inativo" : ""}${!i.contrato ? " - sem contrato ativo" : ""}`, i.codigo)));
        // Com um só imóvel, já vem escolhido (o desktop escolhe o primeiro)
        const alvo = selecionar || (imoveis.length === 1 ? imoveis[0].codigo : "");
        $sel.val(String(alvo));
    }
    desenharImovel();
}

function escolherProprietario() {
    // Busca de fornecedor única do projeto (helpers/buscas/fornecedor.js)
    buscarFornecedor({
        titulo: "Proprietário (fornecedor)",
        aoSelecionar: (r) => {
            $("#proprietario").val(r.codigo);
            $("#proprietario_texto").val(textoFornecedor(r));
            $("#proprietario_texto").removeClass("is-invalid");
            marcarAlterado();
            carregarImoveis().then(() => $("#imovel").trigger("focus"));
        },
    });
}

function escolherServico() {
    // Busca de serviço única do projeto (helpers/buscas/servico.js)
    buscarServico({
        titulo: "Serviço",
        aoSelecionar: (s) => {
            $("#servico").val(s.codigo);
            $("#servico_texto").val(textoServico(s));
            $("#servico_texto").removeClass("is-invalid");
            servicoNome = String(s.descricao || "").trim();
            marcarAlterado();
            sugerirObservacao();
            $("#referencia").trigger("focus");
        },
    });
}

function preencher(r) {
    registro = r;
    $("#proprietario").val(r.proprietario);
    $("#proprietario_texto").val(textoFornecedor({ codigo: r.proprietario, nome_fantasia: r.proprietario_fantasia, razao_social: r.proprietario_nome }));
    $("#servico").val(r.servico);
    $("#servico_texto").val(`${r.servico} - ${r.servico_nome}`);
    servicoNome = r.servico_nome || "";
    $("#referencia").val(r.referencia || "");
    $("#nome_mes").text(mesAno(r.referencia));
    $("#deb_cre").val(r.deb_cre);
    $("#valor").val(Number(r.valor || 0).toFixed(2));
    $("#observacao").val(r.observacao || "");
    // A observação gravada é do usuário: a troca de data ou serviço não a substitui
    observacaoSugerida = "";
    $("#situacao_texto").html(SITUACOES[r.situacao] || escapar(r.situacao));
    $("#contrato_texto").html(r.contrato ? `<a href="${urlBase()}/realty/administration_contracts/view/${encodeURIComponent(r.contrato)}">${escapar(r.contrato)}</a>${r.contrato_ativo === "S" ? "" : ' <span class="badge badge-secondary">Inativo</span>'}` : "—");
    $("#ordem_texto").text(r.ordem || "—");
    $("#cadastro_texto").text(dataBr(r.data_cadastro) || "—");
    $("#alteracao_texto").text(dataBr(r.data_alteracao) || "—");
    if (r.situacao === "P" || r.situacao === "F") {
        $("#aviso_situacao").removeClass("d-none").html(`<i class="fas fa-lock mr-1"></i> ${r.situacao === "F" ? `Lançamento faturado na ordem de repasse ${escapar(r.ordem)}` : `Lançamento na prévia da ordem de repasse ${escapar(r.ordem)}`}: não pode ser alterado nem excluído.`);
        $("#btn_editar").addClass("disabled").attr("aria-disabled", "true").attr("href", "#").on("click", (e) => e.preventDefault());
    }
}

async function carregar() {
    const resultado = await api_requisicao("GET", "/contrato_adm_extra/" + encodeURIComponent($("#id").val()));
    if (!resultado.ok) {
        await avisarErroApi(resultado, "Não foi possível carregar o lançamento");
        location.href = `${urlBase()}/realty/administration_extras`;
        return false;
    }
    preencher(resultado.dados);
    if (modo === "edit" && (registro.situacao === "P" || registro.situacao === "F")) {
        await Swal.fire({ icon: "info", title: "Lançamento já está na ordem de repasse", text: "Lançamento em prévia ou faturado não pode ser alterado." });
        location.href = `${urlBase()}/realty/administration_extras/view/${encodeURIComponent($("#id").val())}`;
        return false;
    }
    if (leitura()) {
        $("#imovel").empty().append(new Option(`${registro.imovel_nome || `Imóvel ${registro.imovel}`} (cód. ${registro.imovel})`, registro.imovel));
    } else {
        await carregarImoveis(registro.imovel);
    }
    return true;
}

const lerValor = () => Number(String($("#valor").val() || "").replace(",", "."));

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const pendentes = [];
    if (!$("#proprietario").val()) pendentes.push({ campo: "#proprietario_texto", texto: "Proprietário" });
    const im = imoveis.find((i) => String(i.codigo) === String($("#imovel").val()));
    if (!$("#imovel").val()) pendentes.push({ campo: "#imovel", texto: "Imóvel" });
    else if (im && !im.contrato) pendentes.push({ campo: "#imovel", texto: "O imóvel não tem contrato de administração ativo" });
    else if (im && im.no_repasse !== "S") pendentes.push({ campo: "#imovel", texto: "O proprietário não está na lista de repasse do contrato do imóvel" });
    if (!$("#servico").val()) pendentes.push({ campo: "#servico_texto", texto: "Serviço" });
    if (!$("#referencia").val()) pendentes.push({ campo: "#referencia", texto: "Data de referência" });
    const valor = lerValor();
    if (!(valor > 0)) pendentes.push({ campo: "#valor", texto: "Valor (maior que zero)" });
    else if (valor > 99999999.99) pendentes.push({ campo: "#valor", texto: "Valor: no máximo 99.999.999,99" });
    if (!$("#observacao").val().trim()) pendentes.push({ campo: "#observacao", texto: "Observação" });
    if (!pendentes.length) return true;

    pendentes.forEach((p) => $(p.campo).addClass("is-invalid"));
    Swal.fire({
        icon: "warning",
        title: "Revise os campos",
        html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul>`,
    }).then(() => $(pendentes[0].campo).trigger("focus"));
    return false;
}

async function salvar() {
    if (!validar()) return;
    const replicar = modo === "create" && $("#replicar").is(":checked");
    if (replicar) {
        const ref = $("#referencia").val();
        const r = await Swal.fire({
            icon: "question", title: "Lançar até dezembro?",
            text: `Será gravado um lançamento por mês, de ${ref.slice(5, 7)}/${ref.slice(0, 4)} até 12/${ref.slice(0, 4)}.`,
            showCancelButton: true, confirmButtonText: "Gravar", cancelButtonText: "Voltar",
        });
        if (!r.isConfirmed) return;
    }
    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const dados = {
        proprietario: Number($("#proprietario").val()),
        imovel: Number($("#imovel").val()),
        servico: Number($("#servico").val()),
        referencia: $("#referencia").val(),
        deb_cre: $("#deb_cre").val(),
        valor: lerValor(),
        observacao: $("#observacao").val().trim(),
        replicar: replicar ? "S" : "N",
    };
    // A API devolve o motivo (403 com o caminho da permissão, 422 com os campos); os dados ficam na tela
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/contrato_adm_extra/" + encodeURIComponent($("#id").val()), dados)
        : await api_requisicao("POST", "/contrato_adm_extra/", dados);
    if (!resultado.ok) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        avisarErroApi(resultado, "Não foi possível salvar o lançamento");
        return;
    }

    alterado = false;
    const d = resultado.dados || {};
    const avisos = d.avisos || [];
    const qtd = Array.isArray(d.registros) ? d.registros.length : 1;
    const voltar = () => (location.href = `${urlBase()}/realty/administration_extras${modo === "edit" || qtd > 1 ? "" : d.codigo ? `/view/${encodeURIComponent(d.codigo)}` : ""}`);
    const titulo = modo === "edit" ? "Lançamento atualizado" : qtd > 1 ? `${qtd} lançamentos gravados` : `Lançamento ${d.codigo} cadastrado`;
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
            $("#referencia").val(hoje());
            $("#nome_mes").text(mesAno(hoje()));
            atualizarAjudaReplicar();
        } else {
            iniciarHistorico({ tabela: "contrato_adm_extras", registroId: $("#id").val() });
            if (!(await carregar())) return;
        }
        if (leitura()) return;

        $("#btn_buscar_proprietario, #proprietario_texto").on("click", escolherProprietario);
        $("#btn_buscar_servico, #servico_texto").on("click", escolherServico);
        $("#imovel").on("change", desenharImovel);
        $("#referencia").on("change input", () => { sugerirObservacao(); atualizarAjudaReplicar(); });

        $("#form-extra").on("input change", marcarAlterado);
        $("#form-extra").on("input change", ".is-invalid", function () { $(this).removeClass("is-invalid"); });
        $("#btn_salvar").on("click", salvar);
        $(window).on("beforeunload", (e) => {
            if (!alterado) return undefined;
            e.preventDefault();
            return "";
        });
        if (modo === "create") $("#btn_buscar_proprietario").trigger("focus");
        else $("#valor").trigger("focus");
    });
}
