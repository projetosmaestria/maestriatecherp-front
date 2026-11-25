import { abrirBusca } from "../../helpers/modal_busca.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { escapar, dataBr, base } from "../../helpers/acoes_registro.js";
import {
    camposRecibo, camposEmail, ligarReferencia, definirReferenciaPadrao, lerRecibo, confirmarEnvio, postarEnvio,
} from "../../helpers/recibo_proprietario.js";

/*
 * Imobiliária > Recibos > Relatório recibo do proprietário (desktop: TFRM_RelRepasseAlugueis). Página única:
 *   - Ordem de repasse: empresa (só as liberadas; com o parâmetro "Exigir empresa" em Sim, abre com a do login) e a
 *     ordem pela busca (GET /recibo_proprietario/ordens: prévias e faturadas), com descrição, mês, situação e o aviso
 *     de ordem não faturada (o recibo sai, mas a emissão não é gravada);
 *   - Recibo: campos de helpers/recibo_proprietario.js (data do pagamento obrigatória, tipo de pessoa, proprietário da
 *     ordem ou todos, data de faturamento e referência com "Restaurar texto padrão"); opções em
 *     GET /recibo_proprietario/ordem/:ordem/opcoes;
 *   - E-mail (recolhível): modelo, mensagem e quem fica de fora por não ter e-mail válido.
 * "Gerar PDF" abre o recibo em outra aba (Owner_receipt_report::recibo, que grava a emissão com a ordem faturada) e
 * "Enviar por e-mail" manda um e-mail por proprietário (Owner_receipt_report::enviar). ?ordem=&proprietario= na URL
 * abre a tela já preenchida.
 */

const $tela = $("#tela_relatorio_recibo");
const CORES = { F: "success", P: "info", A: "warning", C: "secondary" };
const lista = (v) => (Array.isArray(v) ? v : []);
const qtd = (n) => Number(n || 0).toLocaleString("pt-BR");
const dataValida = (d) => /^\d{4}-\d{2}-\d{2}/.test(String(d || "")) && !/^0000/.test(String(d));

let ordem = null; // { codigo, numero, descricao, filial, empresa_nome, situacao, situacao_nome, mes_referencia, data_refer_fatur }
let proprietarios = [];
let carregando = 0;

/* ---------- consulta à API ---------- */

async function consultar(url) {
    const r = await api_requisicao("GET", url);
    if (!r.ok) throw r;
    return r.dados || {};
}

/* ---------- ordem ---------- */

function desenharOrdem() {
    if (!ordem) {
        $("#ordem_texto").val("");
        $("#ordem_info").addClass("d-none").empty();
        return;
    }
    $("#ordem_texto").val(`${ordem.numero} - ${ordem.descricao || ""}`);
    const detalhes = [
        ordem.mes_referencia ? `Mês de referência <b>${escapar(ordem.mes_referencia)}</b>` : "",
        ordem.filial ? `Empresa <b>${escapar(`${ordem.filial}${ordem.empresa_nome ? ` - ${ordem.empresa_nome}` : ""}`)}</b>` : "",
        dataValida(ordem.data_refer_fatur) ? `Faturamento <b>${dataBr(ordem.data_refer_fatur)}</b>` : "",
    ].filter(Boolean);
    const faturada = ordem.situacao === "F";
    $("#ordem_info").removeClass("d-none").html(`
        <div class="d-flex flex-wrap align-items-center" style="gap:.5rem .75rem">
            <span class="badge badge-${CORES[ordem.situacao] || "secondary"}" id="ordem_situacao">${escapar(ordem.situacao_nome || ordem.situacao)}</span>
            ${detalhes.map((d) => `<span class="small text-muted">${d}</span>`).join("")}
        </div>
        ${faturada ? "" : `<div class="alert alert-warning small mt-2 mb-0" id="aviso_nao_faturada" role="status"><i class="fas fa-info-circle mr-1" aria-hidden="true"></i>Ordem não faturada: o recibo sai, mas a emissão não é gravada (só a de ordem faturada fica registrada, como no SAX desktop).</div>`}`);
}

function limparOrdem() {
    ordem = null;
    proprietarios = [];
    desenharOrdem();
    $("#rc_data_faturamento").val("");
    definirReferenciaPadrao("");
    desenharProprietarios();
}

/** Lê as opções da ordem (proprietários do tipo de pessoa escolhido) e preenche a tela. */
async function carregarOrdem(codigo, { proprietario = 0, nova = true } = {}) {
    const vez = ++carregando;
    const tipo = nova ? "0" : $("#rc_tipo_pessoa").val() || "0";
    let d;
    try {
        d = await consultar(`/recibo_proprietario/ordem/${encodeURIComponent(codigo)}/opcoes?tipo_pessoa=${encodeURIComponent(tipo)}`);
    } catch (r) {
        if (vez !== carregando) return;
        avisarErroApi(r, "Não foi possível carregar a ordem de repasse");
        return;
    }
    if (vez !== carregando) return;
    const anterior = $("#rc_proprietario").val() || "";
    ordem = d.ordem || null;
    proprietarios = lista(d.proprietarios);
    if (nova) {
        // Como o desktop ao trocar de ordem: tipo de pessoa "Todos", faturamento e referência da ordem
        $("#rc_tipo_pessoa").val("0");
        $("#rc_data_faturamento").val(String(d.data_faturamento || "").slice(0, 10));
        definirReferenciaPadrao(d.referencia || "");
        if (ordem && ordem.filial) {
            if (!$(`#empresa option[value="${ordem.filial}"]`).length) {
                $("#empresa").append(new Option(`${ordem.filial}${ordem.empresa_nome ? ` - ${ordem.empresa_nome}` : ""}`, ordem.filial));
            }
            $("#empresa").val(String(ordem.filial));
        }
    }
    desenharOrdem();
    $("#ordem_texto").toggleClass("is-invalid", !ordem);
    // Ordem nova: proprietário só o da URL (como o desktop, que recarrega a lista); recarga da mesma ordem mantém o escolhido
    desenharProprietarios(proprietario ? String(proprietario) : (nova ? "" : anterior));
}

/* ---------- proprietários ---------- */

function opcaoProprietario(p) {
    const extras = [
        p.email_valido ? "" : "sem e-mail válido",
        dataValida(p.data_emissao_recibo) ? `emitido em ${dataBr(p.data_emissao_recibo)}` : "",
        dataValida(p.data_envio_email) ? `enviado em ${dataBr(p.data_envio_email)}` : "",
    ].filter(Boolean);
    return `<option value="${escapar(p.proprietario)}">${escapar(`${p.proprietario} - ${p.nome || ""}`)}${extras.length ? ` (${escapar(extras.join(", "))})` : ""}</option>`;
}

function desenharProprietarios(escolhido = "") {
    const $s = $("#rc_proprietario");
    if (!ordem) {
        $s.html('<option value="">Escolha a ordem primeiro</option>').prop("disabled", true);
        $("#rc_resumo").text("");
        desenharSemEmail();
        return;
    }
    $s.prop("disabled", false).html(`<option value="">Todos (${qtd(proprietarios.length)})</option>${proprietarios.map(opcaoProprietario).join("")}`);
    $s.val(escolhido && proprietarios.some((p) => String(p.proprietario) === String(escolhido)) ? String(escolhido) : "");
    const semEmail = proprietarios.filter((p) => !p.email_valido).length;
    $("#rc_resumo").html(proprietarios.length
        ? `${qtd(proprietarios.length)} proprietário(s) com recibo nesta ordem${semEmail ? ` · <span class="text-warning">${qtd(semEmail)} sem e-mail válido</span>` : ""}`
        : "Nenhum proprietário desta ordem tem recibo no filtro (só entram os proprietários com taxa de administração na pré-nota).");
    desenharSemEmail();
}

/** Proprietários do filtro (um escolhido ou todos). */
function alvo() {
    const escolhido = $("#rc_proprietario").val() || "";
    return escolhido ? proprietarios.filter((p) => String(p.proprietario) === String(escolhido)) : proprietarios;
}

function desenharSemEmail() {
    const sem = alvo().filter((p) => !p.email_valido);
    $("#aviso_sem_email").html(!ordem || !sem.length ? "" : `
        <div class="alert alert-warning small mb-0">
            <i class="fas fa-exclamation-triangle mr-1" aria-hidden="true"></i>${sem.length === 1 ? "Este proprietário não tem" : `${qtd(sem.length)} proprietários não têm`} e-mail válido no cadastro e
            ${sem.length === 1 ? "fica" : "ficam"} de fora do envio:
            <ul class="mb-0 mt-1 pl-3">${sem.map((p) => `<li>${escapar(`${p.proprietario} - ${p.nome || ""}`)}</li>`).join("")}</ul>
        </div>`);
}

function avisarNfse() {
    const p = alvo();
    if (p.length === 1 && p[0].nfse_gerada && window.toastr) toastr.info("Já foi gerada NFS-e desta ordem para este proprietário.");
}

/* ---------- validação e ações ---------- */

function validar() {
    const pendentes = [];
    $tela.find(".is-invalid").removeClass("is-invalid");
    const pendente = (sel, texto, foco = sel) => { pendentes.push({ foco, texto }); $(sel).addClass("is-invalid"); };
    if (!ordem) pendente("#ordem_texto", "Ordem de repasse", "#btn_buscar_ordem");
    if (!$("#rc_data_pagamento").val()) pendente("#rc_data_pagamento", "Data do pagamento");
    if (!pendentes.length) return true;
    Swal.fire({ icon: "warning", title: "Revise os campos", html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul>` })
        .then(() => $(pendentes[0].foco).trigger("focus"));
    return false;
}

async function gerarPdf() {
    if (!validar()) return;
    const { modelo, mensagem, ...p } = lerRecibo();
    if (!proprietarios.length) {
        Swal.fire({ icon: "info", title: "Nada a imprimir", text: "Nenhum proprietário desta ordem tem recibo no filtro escolhido." });
        return;
    }
    if (!p.proprietario) {
        const ok = await Swal.fire({
            icon: "question", title: `Gerar o recibo de todos os proprietários (${qtd(proprietarios.length)})?`,
            text: "Nenhum proprietário foi escolhido: o PDF sai com um recibo para cada proprietário do filtro.",
            showCancelButton: true, confirmButtonText: "Gerar PDF", cancelButtonText: "Voltar",
        });
        if (!ok.isConfirmed) return;
    }
    const params = new URLSearchParams(Object.fromEntries(Object.entries(p).filter(([, v]) => v !== "" && v !== "0")));
    window.open(`${base()}/realty/owner_receipt_report/recibo/${encodeURIComponent(ordem.codigo)}?${params}`, "_blank", "noopener");
    // Ordem faturada: a emissão é gravada ao gerar o PDF; atualiza as datas na lista
    if (ordem.situacao === "F") setTimeout(() => ordem && carregarOrdem(ordem.codigo, { nova: false }), 4000);
}

async function enviar() {
    if (!validar()) return;
    const p = lerRecibo();
    const destino = alvo();
    if (!destino.length) {
        Swal.fire({ icon: "info", title: "Nada a enviar", text: "Nenhum proprietário com recibo no filtro escolhido." });
        return;
    }
    if (!(await confirmarEnvio(destino.map((x) => ({ codigo: x.proprietario, nome: x.nome, email_valido: x.email_valido }))))) return;
    await postarEnvio(`${base()}/realty/owner_receipt_report/enviar/${encodeURIComponent(ordem.codigo)}`, {
        proprietarios: p.proprietario ? [Number(p.proprietario)] : [],
        data_pagamento: p.data_pagamento, tipo_pessoa: Number(p.tipo_pessoa) || 0,
        data_faturamento: p.data_faturamento, referencia: p.referencia,
        modelo: p.modelo, mensagem: p.mensagem,
    }, $("#btn_enviar"));
    if (ordem) carregarOrdem(ordem.codigo, { nova: false });
}

function buscarOrdem() {
    abrirBusca({
        titulo: "Selecionar ordem de repasse",
        endpoint: "/recibo_proprietario/ordens",
        params: () => ({ filial: $("#empresa").val() || "" }),
        placeholder: "Número, descrição, proprietário ou box",
        filtros: [{
            nome: "situacao", rotulo: "Situação", padrao: "",
            opcoes: [
                { valor: "", texto: "Prévias e faturadas" }, { valor: "F", texto: "Faturadas" }, { valor: "P", texto: "Prévias" }, { valor: "todas", texto: "Todas" },
            ],
        }],
        item: (r) => ({
            codigo: r.numero,
            titulo: r.descricao || `Ordem ${r.numero}`,
            subtitulo: `${r.filial}${r.empresa_nome ? ` - ${r.empresa_nome}` : ""}`,
            detalhes: [
                { icone: "fa-calendar-alt", texto: r.mes_referencia ? `Referência ${r.mes_referencia}` : "" },
                { icone: "fa-file-invoice-dollar", texto: dataValida(r.data_refer_fatur) ? `Faturamento ${dataBr(r.data_refer_fatur)}` : "" },
                { icone: "fa-users", texto: r.qtd_proprietarios ? `${qtd(r.qtd_proprietarios)} proprietário(s) no filtro` : "" },
            ],
            selo: { texto: r.situacao_nome || r.situacao, cor: CORES[r.situacao] || "secondary" },
        }),
        aoSelecionar: (r) => carregarOrdem(r.codigo),
        aoLimpar: limparOrdem,
        temValor: () => !!ordem,
    });
}

/* ---------- início ---------- */

async function iniciar() {
    $("#area_recibo").html(camposRecibo({ comProprietario: true, comTipoPessoa: true, comRestaurar: true }));
    if (window.iniciarSegmentos) window.iniciarSegmentos($("#area_recibo").get(0));
    ligarReferencia($tela);
    desenharProprietarios();

    let opcoes = {};
    try { opcoes = await consultar("/recibo_proprietario/opcoes"); } catch (r) { avisarErroApi(r, "Não foi possível carregar as empresas e os modelos de e-mail"); }
    lista(opcoes.empresas).forEach((e) => $("#empresa").append(new Option(`${e.filial} - ${e.nome}`, e.filial)));
    if (Number(opcoes.filial_inicial)) $("#empresa").val(String(opcoes.filial_inicial));
    $("#area_email").prepend(camposEmail({ modelos: lista(opcoes.modelos_email) }));

    $("#btn_buscar_ordem").on("click", buscarOrdem);
    $("#ordem_texto").on("click keydown", (e) => { if (e.type === "click" || e.key === "Enter" || e.key === "F2") { e.preventDefault(); buscarOrdem(); } });
    $("#empresa").on("change", () => {
        // A ordem precisa ser da empresa escolhida (como o desktop)
        if (ordem && $("#empresa").val() && String(ordem.filial) !== String($("#empresa").val())) limparOrdem();
    });
    $tela.on("change", "#rc_tipo_pessoa", () => { if (ordem) carregarOrdem(ordem.codigo, { nova: false }); });
    $tela.on("change", "#rc_proprietario", () => { desenharSemEmail(); avisarNfse(); });
    $tela.on("input change", "#rc_data_pagamento", function () { if ($(this).val()) $(this).removeClass("is-invalid"); });
    $("#btn_gerar").on("click", gerarPdf);
    $("#btn_enviar").on("click", enviar);

    const ordemUrl = Number($tela.data("ordem")) || 0;
    if (ordemUrl) await carregarOrdem(ordemUrl, { proprietario: Number($tela.data("proprietario")) || 0 });
    $(ordemUrl ? "#rc_data_pagamento" : "#btn_buscar_ordem").trigger("focus");
}

iniciar();
