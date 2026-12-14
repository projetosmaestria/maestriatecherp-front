import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { api_get } from "../../../helpers/api/get.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { buscarMidia, textoMidia } from "../../../helpers/buscas/midia.js";
import { buscarCampanha, textoCampanha } from "../../../helpers/buscas/campanha.js";
import { config, base, escapar, dataBr, seloVigencia } from "../utils/config.js";

/*
 * Cadastro de CRM e BI > Cadastros > Mídias, Campanhas e Eventos (um módulo para os três modos e os três tipos).
 * Regras do desktop: descrição obrigatória; evento com mídia obrigatória e, na escolha, só mídias e campanhas ativas;
 * início não pode ser depois do fim (campanha nova: hoje a +1 ano; evento novo: hoje a +1 mês). Registro da
 * integração antiga do Maestria ERP fica só para consulta: na edição só a situação muda (a API confere de novo).
 */

const cfg = config();
let alterado = false;
let rdAtivo = false;
// Card "Padrões para leads" (só evento, visualização e edição): listas da API e se o usuário mexeu nele
let padroesLeads = null;
let padroesAlterados = false;

const hojeIso = (somar = {}) => {
    const d = new Date();
    if (somar.meses) d.setMonth(d.getMonth() + somar.meses);
    if (somar.anos) d.setFullYear(d.getFullYear() + somar.anos);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

// Vigência mostrada ao lado das datas (mesma regra da API)
function atualizarVigencia() {
    const inicio = $("#data_inicial").val();
    const fim = $("#data_final").val();
    if (!$("#vigencia").length) return;
    if (!inicio || !fim) return $("#vigencia").html("");
    const hoje = hojeIso();
    const vigencia = fim < hoje ? "encerrado" : inicio > hoje ? "futuro" : "vigente";
    $("#vigencia").html(seloVigencia({ vigencia }, cfg.artigo));
}

function preencher(r) {
    $("#descricao").val(r.descricao || "");
    $("#ativo").prop("checked", r.ativo !== "N");
    $("#data_cadastro").val(dataBr(r.data_cadastro));
    $("#data_inicial").val(r.data_inicial || "");
    $("#data_final").val(r.data_final || "");
    $("#observacao").val(r.observacao || "");
    if (r.observacao_rtf) $("#ajuda_observacao").text("Texto gravado com formatação no SAX desktop: aqui aparece sem a formatação, que continua lá enquanto o texto não for alterado.");
    $("#descricao_reduzida").val(r.descricao_reduzida || "");
    $("#midia").val(r.midia || "");
    $("#midia_texto").val(r.midia ? textoMidia({ codigo: r.midia, descricao: r.midia_descricao }) + (r.midia_ativa === "N" ? " (inativa)" : "") : "");
    $("#campanha").val(r.campanha || "");
    $("#campanha_texto").val(r.campanha ? textoCampanha({ codigo: r.campanha, descricao: r.campanha_descricao }) + (r.campanha_ativa === "N" ? " (inativa)" : "") : "");
    $("#rdstation_id").val(r.rdstation_id || "");
    // Com a tag gravada, o campo aparece mesmo com a integração desligada (só para consulta)
    if (r.rdstation_id) $("#card_rdstation").removeClass("d-none");
    atualizarVigencia();

    if (Number(r.saxweb_id)) {
        $("#aviso_integracao").removeClass("d-none");
        $(".campo-dado").prop("disabled", true);
        $("#midia_texto, #campanha_texto").prop("disabled", true);
    }
}

function coletar() {
    const dados = { descricao: $("#descricao").val().trim(), ativo: $("#ativo").is(":checked") ? "S" : "N" };
    if (cfg.tipo !== "midia") Object.assign(dados, { data_inicial: $("#data_inicial").val(), data_final: $("#data_final").val() });
    if (cfg.tipo === "campanha") dados.observacao = $("#observacao").val();
    if (cfg.tipo === "evento") {
        Object.assign(dados, { descricao_reduzida: $("#descricao_reduzida").val().trim(), midia: $("#midia").val(), campanha: $("#campanha").val() });
        if (rdAtivo) dados.rdstation_id = $("#rdstation_id").val().trim();
    }
    // Registro da integração antiga: só a situação
    if (!$("#aviso_integracao").hasClass("d-none")) return { ativo: dados.ativo };
    return dados;
}

function validar() {
    const pendentes = [];
    if (!$("#aviso_integracao").hasClass("d-none")) {
        if (cfg.tipo === "evento") validarPadroesLeads(pendentes);
        if (!pendentes.length) return true;
        return avisarPendentes(pendentes);
    }
    $(".is-invalid").removeClass("is-invalid");
    if (!$("#descricao").val().trim()) pendentes.push({ campo: "#descricao", texto: "Descrição" });
    if (cfg.tipo === "evento" && !$("#midia").val()) pendentes.push({ campo: "#midia_texto", texto: "Mídia" });
    if (cfg.tipo === "evento") validarPadroesLeads(pendentes);
    if (cfg.tipo !== "midia") {
        const inicio = $("#data_inicial").val();
        const fim = $("#data_final").val();
        const rotuloFim = cfg.tipo === "evento" ? "Fim" : "Término";
        if (!inicio) pendentes.push({ campo: "#data_inicial", texto: "Início" });
        if (!fim) pendentes.push({ campo: "#data_final", texto: rotuloFim });
        if (inicio && fim && inicio > fim) pendentes.push({ campo: "#data_inicial", texto: `Início depois do ${rotuloFim.toLowerCase()}` });
    }
    if (!pendentes.length) return true;
    return avisarPendentes(pendentes);
}

function avisarPendentes(pendentes) {
    pendentes.forEach((p) => $(p.campo).addClass("is-invalid"));
    Swal.fire({
        icon: "warning",
        title: "Revise os campos",
        html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${p.texto}</li>`).join("")}</ul>`,
    }).then(() => $(pendentes[0].campo).trigger("focus"));
    return false;
}

/* ---------- padrões para leads do evento (usados na importação de leads) ---------- */

function opcoesFases(estrategia, fase) {
    const est = (padroesLeads?.estrategias || []).find((e) => String(e.codigo) === String(estrategia));
    const $fase = $("#pl_fase").empty();
    if (!est) return $fase.append('<option value="">Escolha a estratégia</option>');
    $fase.append('<option value="">Selecione</option>');
    est.fases.forEach((f) => $fase.append(`<option value="${f.codigo}">${escapar(f.descricao || `Fase ${f.codigo}`)}</option>`));
    if (fase) $fase.val(String(fase));
}

async function carregarPadroesLeads(id, modo) {
    if (cfg.tipo !== "evento" || !$("#card_padroes_leads").length) return;
    const r = await api_requisicao("GET", `/crm_evento/${id}/padroes_leads`);
    if (!r.ok || !r.dados) {
        $("#pl_campos").html(`<span class="col-12 text-muted"><i class="fas fa-lock mr-1"></i>${escapar(r.mensagem || "Não foi possível carregar os padrões.")}</span>`);
        $("#pl_estrategia, #pl_fase, #pl_situacao").prop("disabled", true);
        return;
    }
    padroesLeads = r.dados;
    const p = padroesLeads.padroes || {};
    padroesLeads.estrategias.forEach((e) => $("#pl_estrategia").append(`<option value="${e.codigo}">${escapar(e.descricao)}</option>`));
    padroesLeads.situacoes.forEach((x) => $("#pl_situacao").append(`<option value="${x.codigo}">${escapar(x.descricao)}</option>`));
    // Estratégia gravada que o usuário não vê (ou inativa) continua aparecendo pelo nome
    if (p.estrategia && !$(`#pl_estrategia option[value="${p.estrategia}"]`).length) {
        $("#pl_estrategia").append(`<option value="${p.estrategia}">${escapar(p.estrategia_nome || `Estratégia ${p.estrategia}`)}</option>`);
    }
    $("#pl_estrategia").val(p.estrategia ? String(p.estrategia) : "");
    opcoesFases(p.estrategia, p.fase);
    if (p.fase && !$("#pl_fase").val()) $("#pl_fase").append(`<option value="${p.fase}">${escapar(p.fase_nome || `Fase ${p.fase}`)}</option>`).val(String(p.fase));
    $("#pl_situacao").val(p.situacao ? String(p.situacao) : "");

    const marcados = new Set(padroesLeads.padroes ? p.campos : padroesLeads.campos.map((c) => c.chave));
    const leitura = modo === "view";
    $("#pl_campos").html(padroesLeads.campos.map((c) => `
        <div class="col-6 col-md-3">
            <div class="custom-control custom-checkbox">
                <input type="checkbox" class="custom-control-input pl-campo" id="pl_c_${c.chave}" value="${c.chave}" ${marcados.has(c.chave) || c.obrigatorio ? "checked" : ""} ${c.obrigatorio || leitura ? "disabled" : ""}>
                <label class="custom-control-label" for="pl_c_${c.chave}">${escapar(c.rotulo)}${c.obrigatorio ? " <small class=\"text-muted\">(sempre)</small>" : ""}</label>
            </div>
        </div>`).join(""));
    $("#resumo_padroes_leads").text(p.estrategia ? `· ${p.estrategia_nome || "estratégia " + p.estrategia}` : "· sem padrões");
    if (leitura) return;

    $("#pl_estrategia").on("change", function () { opcoesFases($(this).val()); });
    $("#card_padroes_leads").on("change", "select, input", () => { padroesAlterados = true; alterado = true; });
}

function validarPadroesLeads(pendentes) {
    if (!padroesAlterados || !$("#pl_estrategia").val()) return;
    if (!$("#pl_fase").val()) pendentes.push({ campo: "#pl_fase", texto: "Padrões para leads: fase" });
    if (!$("#pl_situacao").val()) pendentes.push({ campo: "#pl_situacao", texto: "Padrões para leads: situação" });
}

async function gravarPadroesLeads(id) {
    if (!padroesAlterados) return true;
    const corpo = {
        estrategia: $("#pl_estrategia").val() || null,
        fase: $("#pl_fase").val() || null,
        situacao: $("#pl_situacao").val() || null,
        campos: $(".pl-campo:checked").map((_, el) => el.value).get(),
    };
    const r = await api_requisicao("PUT", `/crm_evento/${id}/padroes_leads`, corpo);
    if (!r.ok) {
        avisarErroApi(r, "O evento foi salvo, mas os padrões para leads não");
        return false;
    }
    padroesAlterados = false;
    return true;
}

async function salvar(modo) {
    if (!validar()) return;
    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const dados = coletar();
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", `${cfg.api}/${$("#id").val()}`, dados)
        : await api_requisicao("POST", `${cfg.api}/`, dados);
    $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');

    // 403 com o caminho da permissão; 422 com a descrição repetida, datas ou mídia/campanha inativa (mensagens da API)
    if (!resultado.ok) {
        avisarErroApi(resultado, `Não foi possível salvar ${cfg.artigo} ${cfg.singular}`);
        return;
    }
    // Padrões para leads: gravados depois do evento (endpoint próprio); se falhar, fica na tela para corrigir
    if (modo === "edit" && !(await gravarPadroesLeads($("#id").val()))) return;
    alterado = false;
    const nome = cfg.singular.charAt(0).toUpperCase() + cfg.singular.slice(1);
    toastr["success"](modo === "edit" ? `${nome} atualizad${cfg.artigo}.` : `${nome} cadastrad${cfg.artigo}.`, "Sucesso");
    setTimeout(() => (location.href = `${base()}/${cfg.rota}`), 600);
}

// Seção "Eventos da mídia/campanha" (visualização e edição)
async function carregarEventos(id) {
    const $lista = $("#lista_eventos");
    if (!$lista.length) return;
    const aviso = avisoPermissao("eventos");
    if (aviso) {
        $lista.html(`<span class="text-muted"><i class="fas fa-lock mr-1"></i>Sem permissão para consultar eventos.</span>`);
        return;
    }
    const filtro = cfg.tipo === "midia" ? { midia: id } : { campanha: id };
    const resposta = await api_get("/crm_evento/", { ...filtro, situacao: "", limit: 50, colunas: "leads" });
    const lista = resposta && Array.isArray(resposta.data) ? resposta.data : [];
    const total = resposta && resposta.total ? Number(resposta.total) : 0;
    $("#qtd_eventos").text(total ? `· ${total.toLocaleString("pt-BR")}` : "· nenhum");
    if (!lista.length) {
        $lista.html(`<span class="text-muted">Nenhum evento ligado a est${cfg.artigo === "a" ? "a" : "e"} ${cfg.singular}.</span>`);
        return;
    }
    const linhas = lista.map((e) => `
        <tr>
            <td><a href="${base()}/crm/eventos/view/${e.codigo}" class="grid-titulo">${escapar(e.descricao)}</a>
                ${e.descricao_reduzida ? `<div class="grid-subtitulo">${escapar(e.descricao_reduzida)}</div>` : ""}</td>
            <td class="d-none d-md-table-cell">${escapar(cfg.tipo === "midia" ? e.campanha_descricao || "—" : e.midia_descricao || "—")}</td>
            <td class="text-nowrap"><span class="grid-numero">${dataBr(e.data_inicial) || "…"} a ${dataBr(e.data_final) || "…"}</span></td>
            <td class="text-right grid-numero">${(Number(e.col_leads) || 0).toLocaleString("pt-BR")}</td>
            <td>${e.ativo === "N" ? '<span class="badge badge-secondary">Inativo</span>' : seloVigencia(e, "o")}</td>
        </tr>`).join("");
    const mais = total > lista.length
        ? `<a href="#" id="ver_todos_eventos" class="small">Ver todos os ${total.toLocaleString("pt-BR")} eventos na listagem</a>` : "";
    $lista.html(`
        <div class="table-responsive">
            <table class="table table-sm grid-padrao mb-2">
                <thead><tr><th>Evento</th><th class="d-none d-md-table-cell">${cfg.tipo === "midia" ? "Campanha" : "Mídia"}</th><th>Período</th><th class="text-right">Leads</th><th>Situação</th></tr></thead>
                <tbody>${linhas}</tbody>
            </table>
        </div>${mais}`);
}

async function carregar() {
    const id = $("#id").val();
    const resultado = await api_requisicao("GET", `${cfg.api}/${id}`);
    if (!resultado.ok || !resultado.dados || resultado.dados.codigo === undefined) {
        await avisarErroApi(resultado.status ? resultado : { status: 404, mensagem: "Registro não encontrado." }, `${cfg.singular} não disponível`);
        location.href = `${base()}/${cfg.rota}`;
        return;
    }
    preencher(resultado.dados);
    carregarEventos(id);
    $(document).on("click", "#ver_todos_eventos", async (e) => {
        e.preventDefault();
        const { abrirTelaFiltrada, condicaoEm } = await import("../../../helpers/acoes_registro.js");
        abrirTelaFiltrada({ chave: "crm_eventos", rota: "crm/eventos", condicao: condicaoEm(cfg.tipo, id, resultado.dados.descricao), filtros: { situacao: "" } });
    });
}

function ligarBuscas() {
    $("#btn_midia, #midia_texto").on("click", () => {
        if ($("#btn_midia").prop("disabled")) return;
        buscarMidia({
            aoSelecionar: (r) => { $("#midia").val(r.codigo); $("#midia_texto").val(textoMidia(r)).removeClass("is-invalid"); alterado = true; },
        });
    });
    $("#btn_campanha, #campanha_texto").on("click", () => {
        if ($("#btn_campanha").prop("disabled")) return;
        buscarCampanha({
            aoSelecionar: (r) => { $("#campanha").val(r.codigo); $("#campanha_texto").val(textoCampanha(r)); alterado = true; },
            aoLimpar: () => { $("#campanha").val(""); $("#campanha_texto").val(""); alterado = true; },
            temValor: () => !!$("#campanha").val(),
        });
    });
}

export function iniciarFormulario(modo) {
    $(async function () {
        if (cfg.tipo === "evento") {
            const parametros = await api_get("/crm_evento/parametros");
            rdAtivo = !!(parametros && parametros.rdstation);
            if (rdAtivo) $("#card_rdstation").removeClass("d-none");
        }
        $("#data_inicial, #data_final").on("change input", atualizarVigencia);

        if (modo === "create") {
            if (cfg.tipo !== "midia") {
                $("#data_inicial").val(hojeIso());
                $("#data_final").val(hojeIso(cfg.tipo === "evento" ? { meses: 1 } : { anos: 1 }));
                atualizarVigencia();
            }
        } else {
            await carregar();
            await carregarPadroesLeads($("#id").val(), modo);
            iniciarHistorico({ tabela: cfg.tabela, registroId: $("#id").val() });
        }
        if (modo === "view") return;

        ligarBuscas();
        $("#form-cadastro, #ativo").on("input change", () => (alterado = true));
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-cadastro").on("keydown", "input", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                salvar(modo);
            }
        });
        $(window).on("beforeunload", (e) => {
            if (!alterado) return undefined;
            e.preventDefault();
            return "";
        });
        if (modo === "create") $("#descricao").trigger("focus");
    });
}
