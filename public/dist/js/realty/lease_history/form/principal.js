import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { buscarLocacao, nomeLocatario } from "../../../helpers/buscas/locacao.js";
import { escapar, dataBr } from "../../../helpers/acoes_registro.js";

/*
 * Observação do histórico da locação (criar, editar e visualizar), como u_cadastroAuditoriaLocacao.pas:
 *   - locação (número digitado ou busca de locação; das empresas liberadas, em qualquer situação, como o desktop) e o
 *     texto (até 5.000 caracteres);
 *   - usuário, data e hora do registro são os da gravação; a alteração não muda o autor nem a data do registro;
 *   - registro automático (gerado pelo sistema) só é visualizado: não abre em edição;
 *   - o texto escrito no desktop com formatação (RTF) aparece só como texto; se for alterado, é gravado sem ela.
 * A API confere tudo de novo (422 com a lista dos problemas).
 */

const MAX_TEXTO = 5000;
const SITUACAO_LOCACAO = { A: "ativa", I: "inativa", C: "cancelada" };

let modo = "create";
let alterado = false;
let registro = null;
let locacao = null;

const urlBase = () => window.base_url || "";
const leitura = () => modo === "view";
const marcarAlterado = () => { if (!leitura()) alterado = true; };
const inteiro = (seletor) => Number.parseInt($(seletor).val(), 10);

function atualizarContador() {
    const qtd = String($("#mensagem").val() || "").length;
    $("#contador_mensagem").text(`${qtd.toLocaleString("pt-BR")} / ${MAX_TEXTO.toLocaleString("pt-BR")}`).toggleClass("text-danger", qtd > MAX_TEXTO);
}

/** Texto de apoio da locação: locatário, empresa, vigência, imóveis e a situação. */
function desenharLocacao() {
    $("#alerta_locacao").addClass("d-none").text("");
    if (!locacao) return;
    const vigencia = [dataBr(locacao.vigencia_inicial), dataBr(locacao.vigencia_final)].filter(Boolean).join(" a ");
    const imoveis = (locacao.imoveis || []).map((i) => i.nome || `Imóvel ${i.imovel}`).join(", ");
    $("#info_locacao").html(`<b>${escapar(nomeLocatario(locacao))}</b>
        <div class="small text-muted">Empresa ${escapar(locacao.filial)}${locacao.empresa_nome ? ` - ${escapar(locacao.empresa_nome)}` : ""}${vigencia ? ` · vigência ${vigencia}` : ""}${imoveis ? ` · imóveis ${escapar(imoveis)}` : ""}</div>`);
    if (locacao.situacao !== "A") {
        $("#alerta_locacao").removeClass("d-none").text(`A locação está ${SITUACAO_LOCACAO[locacao.situacao] || "inativa"} (a observação pode ser registrada mesmo assim).`);
    }
}

/** Lê a locação digitada ou escolhida (GET /locacao_historico/locacao/:numero). */
async function carregarLocacao() {
    const numero = inteiro("#locacao");
    locacao = null;
    $("#alerta_locacao").addClass("d-none").text("");
    if (!(numero > 0)) {
        $("#info_locacao").html('<span class="text-muted">Digite o número ou busque pelo locatário, imóvel ou empresa.</span>');
        return;
    }
    $("#info_locacao").html('<span class="text-muted">Carregando a locação...</span>');
    const resultado = await api_requisicao("GET", `/locacao_historico/locacao/${numero}`);
    if (!resultado.ok) {
        $("#info_locacao").html("");
        $("#alerta_locacao").removeClass("d-none").text(resultado.status === 404 ? `Locação ${numero} não encontrada nas empresas liberadas para você.` : "Não foi possível carregar a locação agora.");
        return;
    }
    locacao = resultado.dados;
    desenharLocacao();
}

function escolherLocacao() {
    // Busca de locação única do projeto (helpers/buscas/locacao.js): todas as situações, como o desktop
    buscarLocacao({
        titulo: "Locação",
        params: {},
        aoSelecionar: (r) => {
            $("#locacao").val(r.numero).removeClass("is-invalid");
            marcarAlterado();
            carregarLocacao().then(() => $("#mensagem").trigger("focus"));
        },
    });
}

function preencher(r) {
    registro = r;
    $("#locacao").val(r.locacao);
    if (r.locacao_situacao === "X") {
        $("#info_locacao").html('<span class="badge badge-dark">Contrato excluído</span> <span class="small text-muted">O contrato desta locação foi excluído; o histórico dele continua aqui.</span>');
    } else {
        $("#info_locacao").html(`<b>${escapar(r.locatario_nome || `Cliente ${r.locatario}`)}</b>
            <div class="small text-muted">Empresa ${escapar(r.filial)}${r.empresa_nome ? ` - ${escapar(r.empresa_nome)}` : ""}${r.imoveis ? ` · imóveis ${escapar(r.imoveis)}` : ""}</div>`);
    }
    $("#mensagem").val(r.mensagem || "");
    $("#ajuda_formatado").toggleClass("d-none", !r.formatado);
    $("#tipo_texto").html(r.tipo === "M" ? '<span class="badge badge-info">Manual</span>' : '<span class="badge badge-light border">Automático</span>');
    $("#data_texto").text(`${dataBr(r.data) || "—"}${r.hora ? ` às ${r.hora}` : ""}`);
    $("#usuario_texto").text(r.usuario_nome || `Usuário ${r.usuario}`);
    $("#alteracao_texto").text(r.tipo === "M" ? dataBr(r.data_alteracao) || "—" : "—");
    atualizarContador();
    if (r.tipo === "A") {
        $("#aviso_tipo").removeClass("d-none").html('<i class="fas fa-lock mr-1"></i> Registro automático, gerado pelo sistema: só pode ser consultado (não é alterado nem excluído).');
        $("#btn_editar").addClass("disabled").attr("aria-disabled", "true").attr("href", "#").on("click", (e) => e.preventDefault());
    }
}

async function carregar() {
    const resultado = await api_requisicao("GET", "/locacao_historico/" + encodeURIComponent($("#id").val()));
    if (!resultado.ok) {
        await avisarErroApi(resultado, "Não foi possível carregar o registro");
        location.href = `${urlBase()}/realty/lease_history`;
        return false;
    }
    preencher(resultado.dados);
    if (modo === "edit" && registro.tipo === "A") {
        await Swal.fire({ icon: "info", title: "Registro não pode ser alterado", text: "Este registro é automático (gerado pelo sistema): só pode ser consultado." });
        location.href = `${urlBase()}/realty/lease_history/view/${encodeURIComponent($("#id").val())}`;
        return false;
    }
    if (modo === "edit" && registro.locacao_situacao !== "X") await carregarLocacao();
    return true;
}

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const pendentes = [];
    const mesmaExcluida = registro && registro.locacao_situacao === "X" && Number(registro.locacao) === inteiro("#locacao");
    if (!(inteiro("#locacao") > 0)) pendentes.push({ campo: "#locacao", texto: "Locação" });
    else if (!locacao && !mesmaExcluida) pendentes.push({ campo: "#locacao", texto: "Locação não encontrada nas empresas liberadas para você" });
    const texto = String($("#mensagem").val() || "").trim();
    if (!texto) pendentes.push({ campo: "#mensagem", texto: "Observação" });
    else if (texto.length > MAX_TEXTO) pendentes.push({ campo: "#mensagem", texto: `Observação: no máximo ${MAX_TEXTO.toLocaleString("pt-BR")} caracteres` });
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
    if (registro && registro.formatado && $("#mensagem").val() !== registro.mensagem) {
        const r = await Swal.fire({
            icon: "question", title: "Gravar sem a formatação?",
            text: "Este texto foi escrito no SAX desktop com formatação (negrito, cores). Ao gravar, fica só o texto.",
            showCancelButton: true, confirmButtonText: "Gravar", cancelButtonText: "Voltar",
        });
        if (!r.isConfirmed) return;
    }
    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const dados = { locacao: inteiro("#locacao"), mensagem: String($("#mensagem").val() || "").trim() };
    // A API devolve o motivo (403 com o caminho da permissão, 422 com os campos); os dados ficam na tela
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/locacao_historico/" + encodeURIComponent($("#id").val()), dados)
        : await api_requisicao("POST", "/locacao_historico/", dados);
    if (!resultado.ok) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        avisarErroApi(resultado, "Não foi possível salvar a observação");
        return;
    }
    alterado = false;
    const d = resultado.dados || {};
    toastr["success"](modo === "edit" ? "Observação atualizada." : "Observação registrada no histórico.", "Sucesso");
    setTimeout(() => { location.href = `${urlBase()}/realty/lease_history/view/${encodeURIComponent(d.codigo || $("#id").val())}`; }, 600);
}

export function iniciarFormulario(modoTela) {
    modo = modoTela;
    $(async function () {
        if (modo === "create") {
            // Nova observação já com a locação (Mais ações): ?locacao=
            const inicial = String($(".tela").data("locacao") || "");
            if (/^\d+$/.test(inicial)) {
                $("#locacao").val(inicial);
                await carregarLocacao();
            }
            atualizarContador();
        } else {
            iniciarHistorico({ tabela: "locacao_auditoria", registroId: $("#id").val() });
            if (!(await carregar())) return;
        }
        if (leitura()) return;

        $("#btn_buscar_locacao").on("click", escolherLocacao);
        $("#locacao").on("change", () => { marcarAlterado(); carregarLocacao(); });
        $("#locacao").on("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); $("#locacao").trigger("change"); } });
        $("#mensagem").on("input", atualizarContador);

        $("#form-historico").on("input change", marcarAlterado);
        $("#form-historico").on("input change", ".is-invalid", function () { $(this).removeClass("is-invalid"); });
        $("#btn_salvar").on("click", salvar);
        $(window).on("beforeunload", (e) => {
            if (!alterado) return undefined;
            e.preventDefault();
            return "";
        });
        if (modo === "create" && $("#locacao").val()) $("#mensagem").trigger("focus");
        else if (modo === "create") $("#locacao").trigger("focus");
        else $("#mensagem").trigger("focus");
    });
}
