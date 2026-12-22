import { criarDesenho, SEMAFORO, ORDEM } from "./utils/blocos.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { avisoPermissao } from "../../helpers/permissao.js";
import { escapar, dataBr, base } from "../../helpers/acoes_registro.js";
import { verDarf } from "../darf_cbs/darf.js";
import { avisarContratoCbs } from "../../helpers/cbs_licenca.js";

/*
 * Contábil e Escrita > Painel da CBS (1064.01). Semáforo por empresa (filial liberada ao usuário) com os motivos e os
 * blocos de cada tela da CBS, segundo o que as buscas já trouxeram da Receita (o painel não consulta a Receita).
 * Dados em GET /painel_cbs (API, docs/fiscal/painel_cbs.md); alertas por e-mail em PUT /painel_cbs/email e
 * POST /painel_cbs/email/teste. Os atalhos gravam o filtro da tela de destino no
 * sessionStorage (mesma chave e formato que a própria tela usa) e a abrem.
 */

const CHAVE_FILTROS = "painel_cbs_filtros";
const PADRAO = { empresa: "", semaforo: "" };
/** Telas de destino: chave dos filtros, chave do filtro avançado (limpo ao abrir filtrada) e aviso de permissão (.tela). */
const TELAS = {
    "accounting/cbs_debits": { filtros: "debitos_cbs_filtros", avancado: "debitos_cbs_filtro_avancado", aviso: "debitos" },
    "accounting/ibs_cbs_credits": { filtros: "creditos_ibscbs_filtros", avancado: "creditos_ibscbs_filtro_avancado", aviso: "creditos" },
    "accounting/ibs_cbs_credits/configuracao": { aviso: "configurar" },
    "accounting/cbs_payments": { filtros: "pagamentos_cbs_filtros", avancado: "pagamentos_cbs_filtro_avancado", aviso: "pagamentos" },
};

let dados = null;
let atalhos = [];

const lerSalvo = () => { try { return JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null"); } catch (e) { return null; } };
const lerFiltros = () => ({ empresa: String($("#filtro_empresa").val() || ""), semaforo: String($("#filtro_semaforo").val() || "") });
function guardarFiltros() {
    try { sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltros())); } catch (e) { /* armazenamento indisponível */ }
}

const negado = (aviso) => {
    const texto = aviso && avisoPermissao(aviso);
    if (texto) Swal.fire({ icon: "error", title: "Acesso Negado", html: texto, confirmButtonColor: "#06afa8" });
    return !!texto;
};

/** Abre a tela de destino já filtrada: grava o filtro dela (e limpa o filtro avançado) antes de navegar. */
function abrirTela({ link, filtro }) {
    const rota = String(link || "").replace(/^https?:\/\/[^/]+/, "").replace(/^\/+/, "");
    if (!rota) return;
    const tela = TELAS[rota.split("?")[0]] || null;
    if (tela && negado(tela.aviso)) return;
    if (filtro && tela && tela.filtros) {
        try {
            sessionStorage.setItem(tela.filtros, JSON.stringify(filtro));
            sessionStorage.removeItem(tela.avancado);
        } catch (e) { /* armazenamento indisponível: abre sem o filtro */ }
    }
    window.location.href = `${base()}/${rota}`;
}

function desenharIndicadores() {
    const r = (dados && dados.resumo) || {};
    const atual = $("#filtro_semaforo").val();
    const cartao = (chave, valor, detalhe) => {
        const s = SEMAFORO[chave];
        return `<button type="button" class="indicador cbs-indicador ${s.classe}${atual === chave ? " ativo" : ""}" data-semaforo="${chave}" aria-pressed="${atual === chave}">
            <span class="indicador-rotulo"><i class="fas ${s.icone}" aria-hidden="true"></i>${s.plural}</span>
            <span class="indicador-valor">${dados ? Number(valor || 0).toLocaleString("pt-BR") : "—"}</span><span class="indicador-detalhe">${detalhe}</span></button>`;
    };
    $("#indicadores").html([
        cartao("CRITICO", r.criticos, "Empresas com risco de perder prazo ou valor"),
        cartao("ATENCAO", r.atencao, "Empresas com pontos a conferir"),
        cartao("EM_DIA", r.em_dia, "Empresas sem pendências"),
    ].join(""));
}

function desenharEmpresas() {
    if (!dados) return;
    const f = lerFiltros();
    const empresas = (dados.empresas || [])
        .filter((e) => (!f.empresa || String(e.filial) === f.empresa) && (!f.semaforo || e.semaforo === f.semaforo))
        .sort((a, b) => (ORDEM[a.semaforo] ?? 9) - (ORDEM[b.semaforo] ?? 9) || String(a.nome || "").localeCompare(String(b.nome || ""), "pt-BR"));
    atalhos = [];
    const desenhar = criarDesenho(atalhos);
    const dias = dados.parametros && dados.parametros.dias_credito_travado;
    $("#empresas").html(empresas.length
        ? empresas.map((e) => desenhar({ ...e, parametros_dias: dias })).join("")
        : `<div class="card"><div class="card-body text-center text-muted py-5"><i class="fas fa-traffic-light fa-2x mb-2 d-block" aria-hidden="true"></i>${(dados.empresas || []).length ? "Nenhuma empresa nesta situação." : "Nenhuma empresa liberada para você."}</div></div>`);
    const total = (dados.empresas || []).length;
    const partes = [
        f.empresa && `Empresa: ${$("#filtro_empresa option:selected").text()}`,
        f.semaforo && `Situação: ${SEMAFORO[f.semaforo].rotulo}`,
        dados.gerado_em && `Atualizado em ${dataBr(dados.gerado_em)}`,
    ].filter(Boolean);
    $("#resumo_filtros").html(`${empresas.length === total ? `${total} empresa${total === 1 ? "" : "s"}` : `${empresas.length} de ${total} empresas`}${partes.length ? `<span class="text-muted"> · ${escapar(partes.join(" · "))}</span>` : ""}`);
}

const CAMINHO_PARAMETRO = "Parâmetros > Empresas > Parâmetros da empresa > Contábil: alertas da CBS";
const CAMINHO_MEU_EMAIL = "Cadastros > Colaboradores > editar o seu cadastro > E-mail";

/**
 * Cartão "Alertas por e-mail" (docs/fiscal/email_alertas_cbs.md da API, decisões 4 e 11): o interruptor pessoal e o
 * e-mail de teste. Desabilitado, com a explicação, quando a empresa não ligou o envio ou o cadastro não tem e-mail.
 */
function desenharEmail() {
    const e = dados && dados.email;
    if (!e) { $("#cartao_email").prop("hidden", true); return; }
    let ajuda;
    let habilitado = false;
    if (e.sem_script) ajuda = "O envio dos alertas por e-mail ainda não está disponível nesta empresa (falta a atualização do banco). Fale com o suporte da MaestriaTech.";
    else if (!e.meu_email) ajuda = `O seu cadastro não tem e-mail. Preencha em ${CAMINHO_MEU_EMAIL} para receber os alertas por e-mail.`;
    else if (!e.empresa_ligado) ajuda = `A empresa ainda não ligou o envio dos alertas da CBS por e-mail. Quem configura liga em ${CAMINHO_PARAMETRO}. Os alertas continuam no sino.`;
    else {
        habilitado = true;
        ajuda = e.receber
            ? `Os alertas chegam em ${e.meu_email}: os críticos na hora, o resumo diário das 08:00 quando houver novidade, o crédito travado das segundas-feiras e o fechamento do período. Eles continuam no sino.`
            : `Desligado: os alertas ficam só no sino. Ligue para recebê-los também em ${e.meu_email}.`;
    }
    $("#receber_email").prop("checked", habilitado && !!e.receber).prop("disabled", !habilitado);
    $("#ajuda_email").text(ajuda);
    $("#btnTesteEmail").prop("disabled", !!e.sem_script || !e.meu_email)
        .attr("title", e.meu_email ? `Envia um e-mail de teste para ${e.meu_email}` : "O seu cadastro não tem e-mail");
    $("#cartao_email").prop("hidden", false);
}

async function gravarEmail() {
    const receber = $("#receber_email").is(":checked");
    const r = await api_requisicao("PUT", "/painel_cbs/email", { receber });
    if (!r.ok) {
        $("#receber_email").prop("checked", !receber);
        avisarErroApi(r, "Alertas por e-mail");
        return;
    }
    dados.email = (r.dados && r.dados.data) || { ...dados.email, receber };
    desenharEmail();
    toastr.success(receber ? "Você passa a receber os alertas da CBS por e-mail." : "Os alertas da CBS ficam só no sino para você.");
}

async function testarEmail() {
    const r = await api_requisicao("POST", "/painel_cbs/email/teste", {});
    if (!r.ok) {
        if (r.status === 422 || r.status === 502) {
            Swal.fire({ icon: "warning", title: "O e-mail de teste não saiu", text: r.mensagem || "Não foi possível enviar o e-mail de teste.", confirmButtonColor: "#06afa8" });
        } else avisarErroApi(r, "E-mail de teste");
        return;
    }
    const d = (r.dados && r.dados.data) || {};
    Swal.fire({ icon: "success", title: "E-mail de teste enviado", text: `Enviado para ${d.enviado_para || "o seu e-mail"} pela conta de ${d.conta || "e-mail"} da empresa. Se não chegar em alguns minutos, confira a caixa de spam.`, confirmButtonColor: "#1e1d3f" });
}

async function carregar() {
    const r = await api_requisicao("GET", "/painel_cbs");
    if (!r.ok) {
        const texto = r.status === 403 ? (r.mensagem || "Você não tem permissão para consultar o painel da CBS.") : "Não foi possível carregar o painel da CBS agora.";
        $("#empresas").html(`<div class="alert alert-warning"><i class="fas fa-exclamation-triangle mr-1"></i>${r.status === 403 ? texto : escapar(texto)} <button type="button" class="btn btn-link p-0 align-baseline" id="btnTentarDeNovo">Tentar de novo</button></div>`);
        if (r.status !== 403) avisarErroApi(r, "Painel da CBS");
        return;
    }
    dados = (r.dados && r.dados.data) || r.dados || {};
    const atual = $("#filtro_empresa").val() || (lerSalvo() || {}).empresa || "";
    $("#filtro_empresa").find("option:not(:first)").remove();
    (dados.empresas || []).slice().sort((a, b) => Number(a.filial) - Number(b.filial))
        .forEach((e) => $("#filtro_empresa").append(`<option value="${escapar(e.filial)}">${escapar(`${String(e.filial).padStart(2, "0")} - ${e.nome || ""}`)}</option>`));
    $("#filtro_empresa").val($(`#filtro_empresa option[value="${CSS.escape(String(atual))}"]`).length ? atual : "");
    desenharIndicadores();
    desenharEmpresas();
    desenharEmail();
}

$(function () {
    avisarContratoCbs();
    const salvo = { ...PADRAO, ...(lerSalvo() || {}) };
    $("#filtro_semaforo").val(salvo.semaforo);
    desenharIndicadores();
    $("#empresas").html(`<div class="card"><div class="card-body text-center text-muted py-5"><i class="fas fa-spinner fa-spin mr-1" aria-hidden="true"></i>Carregando o painel…</div></div>`);
    carregar();

    const aplicar = () => { guardarFiltros(); desenharIndicadores(); desenharEmpresas(); };
    $("#filtro_empresa, #filtro_semaforo").on("change", aplicar);
    $("#btnLimparFiltros").on("click", () => { $("#filtro_empresa").val(PADRAO.empresa); $("#filtro_semaforo").val(PADRAO.semaforo); aplicar(); });
    $("#btnAtualizar").on("click", carregar);
    $("#receber_email").on("change", gravarEmail);
    $("#btnTesteEmail").on("click", testarEmail);
    $("#indicadores").on("click", "[data-semaforo]", function () {
        const s = String($(this).data("semaforo"));
        $("#filtro_semaforo").val($("#filtro_semaforo").val() === s ? "" : s);
        aplicar();
    });
    $("#empresas")
        .on("click", "#btnTentarDeNovo", carregar)
        .on("click", "[data-atalho]", function (e) {
            e.preventDefault();
            const a = atalhos[Number($(this).data("atalho"))];
            if (a) abrirTela(a);
        })
        .on("click", "[data-darf]", function (e) {
            e.preventDefault();
            verDarf($(this).data("darf"));
        });
});
