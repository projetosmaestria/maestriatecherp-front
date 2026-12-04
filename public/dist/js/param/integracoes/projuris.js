import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../helpers/historico.js";

/*
 * Parâmetros e Configurações > Integrações > ProJuris — página única no padrão de formulário (molde: Conciliadora).
 * Empresas: as liberadas ao usuário com o ProJuris ativado na Loja de integrações (GET /integracoes/ativas).
 * Grava em PUT /empresa/:id/integracao_projuris; "Testar conexão", "Sincronizar agora" (segundo plano, aviso no sino),
 * títulos que não puderam ser importados (reimportar) e diferenças da conferência (confirmar). O acesso (client ID,
 * client secret, usuário e senha) nunca volta da API: em branco, mantém o atual.
 */

let empresa = null;
let atual = null;
let alterado = false;

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const base = () => window.base_url || "";
const moeda = (v) => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dataBr = (v) => (v ? String(v).slice(0, 10).split("-").reverse().join("/") : "");
const dataHoraBr = (v) => (v ? `${dataBr(v)} ${String(v).slice(11, 16)}` : "");
const SEGREDOS = [["client_id", "possui_client_id", "Client ID"], ["client_secret", "possui_client_secret", "Client secret"], ["usuario", "possui_usuario", "Usuário"], ["senha", "possui_senha", "Senha"]];
const NOMES_ROTINAS = { unidades: "Unidades (centros de custo, projetos e atividades)", clientes: "Clientes", titulos: "Títulos a receber novos", conferencia: "Conferência dos títulos em aberto" };

function estado(c) {
    let selo;
    if (!c.configurado) selo = '<span class="badge badge-secondary">Não configurada</span>';
    else if (c.ativo !== "S") selo = '<span class="badge badge-secondary">Desligada</span>';
    else if (SEGREDOS.some(([, k]) => !c[k])) selo = '<span class="badge badge-warning">Ligada, falta o acesso</span>';
    else selo = '<span class="badge badge-success"><i class="fas fa-check mr-1"></i>Ligada</span>';
    $("#projuris_estado").html(selo);
}

function resumoRotina(tipo, r) {
    if (!r || !r.mensagem) return "";
    if (r.situacao === "F") return escapar(r.mensagem);
    let x;
    try { x = JSON.parse(r.mensagem); } catch (e) { return escapar(r.mensagem); }
    if (tipo === "unidades") return `${x.centros} centro(s) de custo, ${x.projetos} projeto(s), ${x.atividades} atividade(s)`;
    if (tipo === "clientes") return `${x.lidos} lido(s): ${x.incluidos} novo(s), ${x.alterados} atualizado(s)${x.erros && x.erros.length ? `, ${x.erros.length} com erro` : ""}${x.terminou ? "" : " (continua)"}`;
    if (tipo === "titulos") return `${x.lidos} título(s) de ${dataBr(x.de)} a ${dataBr(x.ate)}: ${x.importados} importado(s), ${x.erros} com erro`;
    return `${x.conferidos} conferido(s), ${x.diferencas} diferença(s)`;
}

function preencher(c) {
    atual = c;
    $("#projuris_ativo").prop("checked", c.ativo === "S");
    $("#projuris_automatica").prop("checked", c.automatica === "S");
    for (const [campo, chave, rotulo] of SEGREDOS) {
        $(`#projuris_${campo}`).val("").attr("placeholder", c[chave] ? "•••••• configurado" : "Não configurado").attr("aria-label", rotulo);
    }
    const amb = c.ambiente || {};
    const avisos = [];
    if (!amb.chamadas_liberadas) avisos.push("As chamadas ao ProJuris estão desligadas neste servidor: nada é enviado nem buscado até o suporte da MaestriaTech liberar.");
    else if (!amb.rotina_agendada) avisos.push("A sincronização automática (a cada 10 minutos) está desligada neste servidor: use “Sincronizar agora” e “Enviar” nas pendências.");
    if (amb.chamadas_liberadas && !amb.producao) avisos.push(`Este servidor usa um ProJuris de teste (${escapar(amb.endereco)}).`);
    $("#projuris_ambiente").toggleClass("d-none", !avisos.length).html(avisos.map((a) => `<i class="fas fa-info-circle mr-1"></i>${a}`).join("<br>"));
    const cont = c.contagens || {};
    $("#projuris_contagens [data-cont]").each(function () {
        const v = cont[$(this).data("cont")];
        $(this).text(v === null || v === undefined ? "–" : Number(v).toLocaleString("pt-BR"));
    });
    const rot = c.rotinas || {};
    $("#projuris_rotinas").html(Object.entries(NOMES_ROTINAS).map(([k, nome]) => {
        const r = rot[k];
        const selo = !r ? '<span class="badge badge-light border">Nunca rodou</span>'
            : r.situacao === "E" ? '<span class="badge badge-info"><i class="fas fa-spinner fa-spin mr-1"></i>Rodando</span>'
                : r.situacao === "F" ? '<span class="badge badge-danger">Falhou</span>' : '<span class="badge badge-success">Concluída</span>';
        return `<tr><td>${nome}</td><td class="text-nowrap">${r ? dataHoraBr(r.ultima_execucao) : "—"}</td><td>${selo}</td><td class="small">${resumoRotina(k, r)}</td></tr>`;
    }).join(""));
    estado(c);
    alterado = false;
}

function dadosTela() {
    const d = { ativo: $("#projuris_ativo").is(":checked") ? "S" : "N", automatica: $("#projuris_automatica").is(":checked") ? "S" : "N" };
    for (const [campo] of SEGREDOS) {
        const v = $(`#projuris_${campo}`).val().trim();
        if (v) d[campo] = v;
    }
    return d;
}

function validar(d) {
    const pendencias = [];
    if (d.ativo === "S") {
        for (const [campo, chave, rotulo] of SEGREDOS) {
            if (!d[campo] && !(atual && atual[chave])) pendencias.push([`projuris_${campo}`, `Para ligar, informe ${rotulo === "Senha" ? "a senha" : `o ${rotulo.toLowerCase()}`}`]);
        }
    }
    $("#form_projuris .is-invalid").removeClass("is-invalid");
    if (!pendencias.length) return true;
    pendencias.forEach(([id]) => $("#" + id).addClass("is-invalid"));
    Swal.fire({ icon: "warning", title: "Revise a integração", html: `<ul class="text-left mb-0">${pendencias.map(([, m]) => `<li>${escapar(m)}</li>`).join("")}</ul>` })
        .then(() => $("#" + pendencias[0][0]).trigger("focus"));
    return false;
}

function mostrarResultado(tipo, html) {
    $("#projuris_resultado_teste").removeClass("d-none alert-success alert-warning alert-danger").addClass(`alert-${tipo}`).html(html);
}

async function testar() {
    const d = dadosTela();
    const $botao = $("#btn_projuris_testar").prop("disabled", true);
    mostrarResultado("warning", '<i class="fas fa-spinner fa-spin mr-1"></i> Testando o acesso ao ProJuris...');
    const r = await api_requisicao("POST", `/empresa/${empresa}/integracao_projuris/testar`, d);
    $botao.prop("disabled", false);
    if (!r.ok) {
        $("#projuris_resultado_teste").addClass("d-none");
        return avisarErroApi(r, "Não foi possível testar");
    }
    const t = r.dados;
    if (!t.ok) return mostrarResultado("danger", `<i class="fas fa-times-circle mr-1"></i> ${escapar(t.motivo)}`);
    mostrarResultado("success", `<i class="fas fa-check-circle mr-1"></i> <b>Conectado.</b> ${Number(t.usuarios).toLocaleString("pt-BR")} usuário(s) e ${Number(t.contas).toLocaleString("pt-BR")} conta(s) no ProJuris.` +
        (alterado ? '<br><small>O teste usou os dados da tela. Clique em <b>Salvar</b> para gravá-los.</small>' : ""));
}

async function carregar() {
    const c = await api_requisicao("GET", `/empresa/${empresa}/integracao_projuris`);
    if (!c.ok) {
        $("#projuris_estado").html('<span class="badge badge-danger">Erro ao carregar</span>');
        return avisarErroApi(c, "Não foi possível carregar a integração");
    }
    preencher(c.dados);
}

async function salvar() {
    const d = dadosTela();
    if (!validar(d)) return;
    const $botao = $("#btn_projuris_salvar").prop("disabled", true);
    const r = await api_requisicao("PUT", `/empresa/${empresa}/integracao_projuris`, d);
    $botao.prop("disabled", false);
    if (!r.ok) return avisarErroApi(r, "Não foi possível salvar a integração");
    toastr.success("Integração com o ProJuris salva.");
    await carregar();
    fetch(`${base()}/param/integracoes/menu/renovar`, { method: "POST", credentials: "same-origin" }).catch(() => null);
}

async function sincronizar(tipos, comPeriodo) {
    const corpo = { tipos };
    if (comPeriodo) {
        const hoje = new Date().toISOString().slice(0, 10);
        const { value, isConfirmed } = await Swal.fire({
            title: "Títulos a receber de um período",
            html: `<p class="small text-muted">Pela data de emissão no ProJuris. Os títulos que já estão no Maestria ERP não são importados de novo.</p>
                <div class="d-flex" style="gap:.5rem"><input type="date" id="sinc_de" class="form-control" value="${hoje}" aria-label="De"><input type="date" id="sinc_ate" class="form-control" value="${hoje}" aria-label="Até"></div>`,
            showCancelButton: true, confirmButtonText: "Sincronizar", cancelButtonText: "Cancelar",
            preConfirm: () => {
                const de = $("#sinc_de").val(); const ate = $("#sinc_ate").val();
                if (!de || !ate || de > ate) { Swal.showValidationMessage("Informe a data inicial e a final (a inicial antes da final)."); return false; }
                return { de, ate };
            },
        });
        if (!isConfirmed) return;
        Object.assign(corpo, value);
    }
    const r = await api_requisicao("POST", `/empresa/${empresa}/integracao_projuris/sincronizar`, corpo);
    if (!r.ok) return avisarErroApi(r, "Não foi possível sincronizar");
    toastr.info(r.dados.message || "Sincronização iniciada.");
    setTimeout(carregar, 3000);
}

// ---------------------------------------------------------------------------- listas

function marcarTodos(idTodos, idCorpo, idBotao) {
    $(`#${idTodos}`).on("change", function () { $(`#${idCorpo} input[type=checkbox]`).prop("checked", this.checked); atualizarBotao(idCorpo, idBotao); });
    $(`#${idCorpo}`).on("change", "input[type=checkbox]", () => atualizarBotao(idCorpo, idBotao));
}
function atualizarBotao(idCorpo, idBotao) {
    const n = $(`#${idCorpo} input[type=checkbox]:checked`).length;
    const $b = $(`#${idBotao}`);
    if ($b.is("[data-sem-permissao]")) return;
    $b.prop("disabled", !n).find(".qtd").remove();
    if (n) $b.append(`<span class="qtd"> (${n})</span>`);
}
const marcados = (idCorpo) => $(`#${idCorpo} input[type=checkbox]:checked`).map(function () { return Number($(this).val()); }).get();

async function carregarErros() {
    const situacao = $("#erros_situacao").val();
    const r = await api_requisicao("GET", `/projuris/titulos_erro?empresa=${empresa}&situacao=${situacao}&length=200`);
    const $c = $("#lista_titulos_erro");
    if (!r.ok) { $c.html('<tr><td colspan="6" class="text-danger">Não foi possível carregar.</td></tr>'); return; }
    const lista = r.dados.data || [];
    $("#erros_todos").prop("checked", false);
    $c.html(lista.length ? lista.map((e) => `<tr>
        <td><input type="checkbox" value="${e.id}" aria-label="Selecionar"${situacao !== "P" ? " disabled" : ""}></td>
        <td><div class="grid-titulo">${escapar(e.identificador || e.projuris_id)}</div><div class="grid-subtitulo">Título ${e.projuris_id}${e.parcela_id ? `, parcela ${e.parcela_id}` : ""}</div></td>
        <td class="grid-numero text-nowrap">${e.valor ? moeda(e.valor) : "—"}</td><td class="text-nowrap">${dataBr(e.vencimento) || "—"}</td>
        <td class="small">${escapar(e.motivo)}</td><td class="text-nowrap small">${dataHoraBr(e.ultima)}${e.tentativas > 1 ? `<br><span class="text-muted">${e.tentativas} tentativas</span>` : ""}</td></tr>`).join("")
        : `<tr><td colspan="6" class="text-muted">${situacao === "P" ? "Nenhum título pendente: tudo o que veio do ProJuris foi importado." : "Nenhum título resolvido."}</td></tr>`);
    atualizarBotao("lista_titulos_erro", "btn_reprocessar_titulos");
}

async function carregarDiferencas() {
    const situacao = $("#diferencas_situacao").val();
    const r = await api_requisicao("GET", `/projuris/diferencas?empresa=${empresa}&situacao=${situacao}&length=200`);
    const $c = $("#lista_diferencas");
    if (!r.ok) { $c.html('<tr><td colspan="5" class="text-danger">Não foi possível carregar.</td></tr>'); return; }
    const lista = r.dados.data || [];
    $("#diferencas_todos").prop("checked", false);
    $c.html(lista.length ? lista.map((d) => `<tr>
        <td><input type="checkbox" value="${d.id}" aria-label="Selecionar"${situacao !== "P" ? " disabled" : ""}></td>
        <td><a href="${base()}/financial/accounts_receivable?codigo=${d.titulo}" class="grid-titulo">${escapar(d.documento || d.titulo)}</a><div class="grid-subtitulo">${escapar(d.cliente_nome || "")} · título ${d.titulo}</div></td>
        <td><span class="badge badge-warning">${escapar(d.tipo_nome)}</span></td>
        <td class="small">${escapar(d.detalhe)}${d.observacao ? `<br><span class="text-muted">${escapar(d.observacao)}</span>` : ""}</td>
        <td class="text-nowrap small">${dataHoraBr(d.detectada_em)}${d.confirmada_em ? `<br><span class="text-muted">confirmada ${dataHoraBr(d.confirmada_em)}</span>` : ""}</td></tr>`).join("")
        : `<tr><td colspan="5" class="text-muted">${situacao === "P" ? "Nenhuma diferença a conferir." : "Nada aqui."}</td></tr>`);
    atualizarBotao("lista_diferencas", "btn_confirmar_diferencas");
}

async function reprocessarTitulos() {
    const ids = marcados("lista_titulos_erro");
    if (!ids.length) return;
    const $b = $("#btn_reprocessar_titulos").prop("disabled", true);
    const r = await api_requisicao("POST", "/projuris/titulos_erro/reprocessar", { ids });
    $b.prop("disabled", false);
    if (!r.ok) return avisarErroApi(r, "Não foi possível importar");
    toastr.success(r.dados.message);
    carregarErros(); carregar();
}

async function confirmarDiferencas() {
    const ids = marcados("lista_diferencas");
    if (!ids.length) return;
    const { value, isConfirmed } = await Swal.fire({
        title: `Confirmar ${ids.length} diferença(s)?`, input: "textarea", inputLabel: "Observação (opcional)", inputAttributes: { maxlength: 500 },
        html: '<p class="small text-muted mb-0">Só registra que você conferiu. Nenhum título é alterado.</p>', showCancelButton: true, confirmButtonText: "Confirmar", cancelButtonText: "Cancelar",
    });
    if (!isConfirmed) return;
    const r = await api_requisicao("PUT", "/projuris/diferencas/confirmar", { ids, observacao: value || "" });
    if (!r.ok) return avisarErroApi(r, "Não foi possível confirmar");
    toastr.success(r.dados.message);
    carregarDiferencas(); carregar();
}

function semEmpresa(titulo, texto) {
    $("#form_projuris").addClass("d-none");
    $("#sem_empresa_titulo").text(titulo);
    $("#sem_empresa_texto").text(texto);
    $("#projuris_sem_empresa").removeClass("d-none");
    $("#btn_sincronizar_menu").prop("disabled", true);
}

async function iniciar() {
    const pedida = $("#empresa_inicial").val();
    const r = await api_requisicao("GET", "/integracoes/ativas");
    if (!r.ok) {
        semEmpresa("Não foi possível carregar", "Não foi possível consultar as empresas com o ProJuris ativado. Tente novamente em instantes.");
        return avisarErroApi(r, "Não foi possível carregar");
    }
    const item = (r.dados.data || []).find((i) => i.chave === "projuris");
    const empresas = item ? item.empresas : [];
    if (!empresas.length) return semEmpresa("O ProJuris não está ativado", "Nenhuma empresa liberada para você tem o ProJuris ativado. Ative-o na Loja de integrações para configurá-lo aqui.");
    const escolhida = empresas.find((e) => String(e.codigo) === String(pedida)) || (pedida ? null : empresas[0]);
    if (!escolhida) {
        $("#sem_empresa_loja").attr("href", `${base()}/param/integracoes/loja/${encodeURIComponent(pedida)}`);
        return semEmpresa("O ProJuris não está ativado para esta empresa", `A empresa ${pedida} não tem o ProJuris ativado ou não está liberada para você.`);
    }
    empresa = escolhida.codigo;
    $("#empresa_projuris").html(empresas.map((e) => `<option value="${e.codigo}">${e.codigo} - ${escapar(e.nome)}</option>`).join("")).val(String(empresa))
        .prop("disabled", empresas.length < 2)
        .on("change", function () { location.href = `${base()}/param/integracoes/projuris/${encodeURIComponent($(this).val())}`; });
    $("#link_loja, #btn_voltar").attr("href", `${base()}/param/integracoes/loja/${encodeURIComponent(empresa)}`);
    if (history.replaceState) {
        try { history.replaceState(null, "", `${base()}/param/integracoes/projuris/${empresa}`); } catch (e) { /* ignora origem distinta */ }
    }
    $("#form_projuris").removeClass("d-none");

    $("#form_projuris").on("input change", ".campo-projuris", () => { alterado = true; });
    $("#btn_projuris_testar").on("click", testar);
    $("#btn_projuris_salvar").on("click", salvar);
    $(".btn-sincronizar").on("click", function (e) {
        e.preventDefault();
        if ($(this).is("[data-sem-permissao]")) return;
        sincronizar(String($(this).data("tipos")).split(","), !!$(this).data("periodo"));
    });
    $("[data-abrir]").on("click", function () { $("#" + $(this).data("abrir")).collapse("show"); });
    marcarTodos("erros_todos", "lista_titulos_erro", "btn_reprocessar_titulos");
    marcarTodos("diferencas_todos", "lista_diferencas", "btn_confirmar_diferencas");
    $("#erros_situacao").on("change", carregarErros);
    $("#diferencas_situacao").on("change", carregarDiferencas);
    $("#btn_reprocessar_titulos").on("click", reprocessarTitulos);
    $("#btn_confirmar_diferencas").on("click", confirmarDiferencas);
    window.addEventListener("beforeunload", (e) => { if (alterado) { e.preventDefault(); e.returnValue = ""; } });

    await carregar();
    carregarErros();
    carregarDiferencas();
    iniciarHistorico({ tabela: "integracao_projuris", registroId: empresa });
}

$(iniciar);
