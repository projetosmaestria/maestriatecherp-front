import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../helpers/historico.js";

/*
 * Parâmetros e Configurações > Integrações > MaestriaTech Chat — página única no padrão de formulário (molde: ProJuris).
 * Empresas: as liberadas ao usuário com o MaestriaTech Chat ativado na Loja de integrações (GET /integracoes/ativas).
 * Grava em PUT /xkeychat/empresa/:id; "Testar conexão" (POST .../testar); canais em GET .../cadastros/canais.
 * Cobrança automática: GET/PUT /xkeychat/cobranca_automatica/:empresa, regras (POST/PUT/DELETE .../regras) e
 * "Executar agora". O token nunca volta da API: em branco, mantém o atual.
 */

let empresa = null;
let atual = null;
let cobranca = null;
let alterado = false;
const listas = {};

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const base = () => window.base_url || "";
const dataHoraBr = (v) => (v ? `${String(v).slice(0, 10).split("-").reverse().join("/")} ${String(v).slice(11, 16)}` : "");
const fone = (t) => { const m = String(t || "").match(/^55(\d{2})(\d{4,5})(\d{4})$/); return m ? `(${m[1]}) ${m[2]}-${m[3]}` : String(t || ""); };
const QUANDO = { ANTES: "antes do", DEPOIS: "depois do", VENCIMENTO: "no dia do" };

function estado(c) {
    let selo;
    if (!c.configurado) selo = '<span class="badge badge-secondary">Não configurado</span>';
    else if (c.ativo !== "S") selo = '<span class="badge badge-secondary">Desligado</span>';
    else if (!c.possui_token) selo = '<span class="badge badge-warning">Ligado, falta o token</span>';
    else selo = '<span class="badge badge-success"><i class="fas fa-check mr-1"></i>Ligado</span>';
    $("#xk_estado").html(selo);
}

async function carregarCanais(selecionado) {
    const r = await api_requisicao("GET", `/xkeychat/empresa/${empresa}/cadastros/canais`);
    const canais = r.ok ? (r.dados.data || []) : [];
    const opcoes = ['<option value="">Canal padrão da conta</option>', ...canais.filter((c) => c.telefone).map((c) => `<option value="${escapar(c.telefone)}">${escapar(c.nome)} · ${escapar(fone(c.telefone))}</option>`)];
    if (selecionado && !canais.some((c) => c.telefone === selecionado)) opcoes.push(`<option value="${escapar(selecionado)}">${escapar(fone(selecionado))} (gravado)</option>`);
    $("#xk_canal").html(opcoes.join("")).val(selecionado || "");
}

function preencher(c) {
    atual = c;
    $("#xk_ativo").prop("checked", c.ativo === "S");
    $("#xk_url").val(c.url || "");
    $("#xk_token").val("").attr("placeholder", c.possui_token ? "•••••• configurado" : "Não configurado");
    $("#xk_nome_contato").val(c.nome_contato || "");
    $("#xk_webhook").val(c.webhook_url || "");
    const amb = c.ambiente || {};
    const avisos = [];
    if (!amb.chamadas_liberadas) avisos.push("As chamadas ao MaestriaTech Chat estão desligadas neste servidor: as mensagens ficam na fila até o suporte da MaestriaTech liberar.");
    else if (!amb.rotina_agendada) avisos.push("A rotina automática (fila a cada minuto e cobrança automática) está desligada neste servidor: as mensagens saem na hora do envio, mas as repetições e a cobrança automática dependem do “Executar agora”.");
    $("#xk_ambiente").toggleClass("d-none", !avisos.length).html(avisos.map((a) => `<i class="fas fa-info-circle mr-1"></i>${a}`).join("<br>"));
    const cont = c.contagens || {};
    $("#xk_contagens [data-cont]").each(function () { const v = cont[$(this).data("cont")]; $(this).text(v === undefined ? "–" : Number(v).toLocaleString("pt-BR")); });
    estado(c);
    carregarCanais(c.canal || "");
    alterado = false;
}

function dadosTela() {
    const d = { ativo: $("#xk_ativo").is(":checked") ? "S" : "N", url: $("#xk_url").val().trim(), canal: $("#xk_canal").val() || "", nome_contato: $("#xk_nome_contato").val().trim() };
    const token = $("#xk_token").val().trim();
    if (token) d.token = token;
    return d;
}

function validar(d) {
    const pendencias = [];
    if (d.url && !/^https?:\/\/\S+/i.test(d.url)) pendencias.push(["xk_url", "Endereço da API: comece com https://"]);
    if (d.ativo === "S" && !d.token && !(atual && atual.possui_token)) pendencias.push(["xk_token", "Para ligar, informe o token de acesso"]);
    $("#form_xkeychat .is-invalid").removeClass("is-invalid");
    if (!pendencias.length) return true;
    pendencias.forEach(([id]) => $("#" + id).addClass("is-invalid"));
    Swal.fire({ icon: "warning", title: "Revise a integração", html: `<ul class="text-left mb-0">${pendencias.map(([, m]) => `<li>${escapar(m)}</li>`).join("")}</ul>` })
        .then(() => $("#" + pendencias[0][0]).trigger("focus"));
    return false;
}

function mostrarResultado(tipo, html) {
    $("#xk_resultado_teste").removeClass("d-none alert-success alert-warning alert-danger").addClass(`alert-${tipo}`).html(html);
}

async function testar() {
    const d = dadosTela();
    const $b = $("#btn_xk_testar").prop("disabled", true);
    mostrarResultado("warning", '<i class="fas fa-spinner fa-spin mr-1"></i> Testando o acesso ao MaestriaTech Chat...');
    const r = await api_requisicao("POST", `/xkeychat/empresa/${empresa}/testar`, { url: d.url, token: d.token || "" });
    $b.prop("disabled", false);
    if (!r.ok) {
        mostrarResultado("danger", `<i class="fas fa-times-circle mr-1"></i> ${escapar((r.dados && r.dados.message) || "Não foi possível testar.")}`);
        return;
    }
    mostrarResultado("success", `<i class="fas fa-check-circle mr-1"></i> <b>Conectado.</b> ${escapar(r.dados.message)}` + (alterado ? '<br><small>O teste usou os dados da tela. Clique em <b>Salvar</b> para gravá-los.</small>' : ""));
}

async function carregar() {
    const c = await api_requisicao("GET", `/xkeychat/empresa/${empresa}`);
    if (!c.ok) {
        $("#xk_estado").html('<span class="badge badge-danger">Erro ao carregar</span>');
        return avisarErroApi(c, "Não foi possível carregar a integração");
    }
    preencher(c.dados);
}

async function salvar() {
    const d = dadosTela();
    if (!validar(d)) return;
    const $b = $("#btn_xk_salvar").prop("disabled", true);
    const r = await api_requisicao("PUT", `/xkeychat/empresa/${empresa}`, d);
    $b.prop("disabled", false);
    if (!r.ok) return avisarErroApi(r, "Não foi possível salvar a integração");
    toastr.success("Integração com o MaestriaTech Chat salva.");
    preencher(r.dados);
    fetch(`${base()}/param/integracoes/menu/renovar`, { method: "POST", credentials: "same-origin" }).catch(() => null);
}

// ------------------------------------------------------------------------------------- cobrança automática

function descreverRegra(r) {
    const quando = r.condicao === "VENCIMENTO" ? "No dia do vencimento" : `${r.dias} dia(s) ${QUANDO[r.condicao] || r.condicao} ${r.parametro === "CADASTRO" ? "cadastro" : "vencimento"}`;
    const opcoes = [
        r.anexar_boleto === "S" ? "com boleto" : "", r.agrupa === "S" ? "títulos do cliente juntos" : "", r.dias_uteis === "S" ? `só dias úteis${r.retroativo === "S" ? " (com os não úteis)" : ""}` : "",
        r.todos_tipos === "N" ? `${r.tipos.length} tipo(s) de recebimento` : (r.todos_tipos === "C" ? "cartório" : ""),
        r.robo_nome ? `robô: ${r.robo_nome}` : "", r.equipe_nome ? `equipe: ${r.equipe_nome}` : "", r.atendente_nome ? `atendente: ${r.atendente_nome}` : "",
        r.finalizar_atendimento === "S" ? "finaliza o atendimento" : "",
    ].filter(Boolean);
    return { quando, opcoes: opcoes.join(" · ") || "—" };
}

function desenharCobranca(c) {
    cobranca = c;
    $("#xk_cobranca_ligada").prop("checked", !!c.ligada);
    $("#xk_hora_inicio").val(c.hora_inicio || "09:00");
    $("#xk_hora_fim").val(c.hora_fim || "18:00");
    $("#xk_cobranca_estado").html(c.ligada ? '<span class="badge badge-success">Pelo Maestria ERP</span>' : '<span class="badge badge-secondary">Pelo SAX desktop</span>');
    $("#xk_cobranca_ultima").html(c.ultima_execucao ? `<i class="fas fa-history mr-1"></i>Última execução: ${dataHoraBr(c.ultima_execucao)} — ${escapar(String(c.ultima_mensagem || "").split("\n")[0])}` : "Ainda não executada pelo Maestria ERP.");
    const regras = c.regras || [];
    $("#xk_regras").html(regras.length ? regras.map((r) => {
        const d = descreverRegra(r);
        const situacao = r.ativo === "S" ? '<span class="badge badge-success">Ativa</span>' : '<span class="badge badge-secondary">Inativa</span>';
        const onde = r.pela_web ? (c.ligada ? '<span class="badge badge-light border">Maestria ERP</span>' : '<span class="badge badge-light border">SAX desktop</span>') : `<span class="badge badge-light border" title="${escapar(r.motivo_desktop)}">SAX desktop</span>`;
        return `<tr data-id="${r.id}"><td><div class="grid-titulo">${escapar(d.quando)}</div><div class="grid-subtitulo">${escapar(r.formato_nome)}</div></td>
            <td>${escapar(r.carta_descricao || r.carta)}</td><td class="small">${escapar(d.opcoes)}</td><td>${situacao} ${onde}</td>
            <td class="text-right text-nowrap"><button type="button" class="btn btn-sm btn-light border btn-regra-editar" title="Alterar" aria-label="Alterar" ${$("#btn_regra_nova").is("[data-sem-permissao]") ? `data-sem-permissao="${escapar($("#btn_regra_nova").attr("data-sem-permissao"))}"` : ""}><i class="fas fa-pen"></i></button>
            <button type="button" class="btn btn-sm btn-light border btn-regra-excluir" title="Excluir" aria-label="Excluir" ${$("#btn_regra_nova").is("[data-sem-permissao]") ? `data-sem-permissao="${escapar($("#btn_regra_nova").attr("data-sem-permissao"))}"` : ""}><i class="fas fa-trash"></i></button></td></tr>`;
    }).join("") : '<tr><td colspan="5" class="text-muted">Nenhuma regra. Clique em <b>Nova regra</b>.</td></tr>');
}

async function carregarCobranca() {
    const r = await api_requisicao("GET", `/xkeychat/cobranca_automatica/${empresa}`);
    if (!r.ok) {
        $("#xk_regras").html(`<tr><td colspan="5" class="text-muted">${escapar((r.dados && r.dados.message) || "Não foi possível carregar a cobrança automática.")}</td></tr>`);
        return;
    }
    desenharCobranca(r.dados);
}

async function gravarCobranca() {
    const ligada = $("#xk_cobranca_ligada").is(":checked");
    if (ligada !== !!cobranca.ligada) {
        const { isConfirmed } = await Swal.fire({
            icon: "question", title: ligada ? "Passar a cobrança automática para o Maestria ERP?" : "Devolver a cobrança automática ao SAX desktop?",
            html: ligada ? "As regras de WhatsApp desta empresa deixam de ser enviadas pelo SAX desktop (ficam inativas lá) e passam a sair pelo MaestriaTech Chat, dentro do horário escolhido."
                : "As regras voltam ao SAX desktop como estavam e o Maestria ERP deixa de enviar a cobrança automática desta empresa.",
            showCancelButton: true, confirmButtonText: "Confirmar", cancelButtonText: "Cancelar",
        });
        if (!isConfirmed) { $("#xk_cobranca_ligada").prop("checked", !!cobranca.ligada); return; }
    }
    const r = await api_requisicao("PUT", `/xkeychat/cobranca_automatica/${empresa}`, { ligada: ligada ? "S" : "N", hora_inicio: $("#xk_hora_inicio").val(), hora_fim: $("#xk_hora_fim").val() });
    if (!r.ok) return avisarErroApi(r, "Não foi possível gravar a cobrança automática");
    toastr.success(r.dados.message);
    carregarCobranca();
}

async function lista(tipo) {
    if (listas[tipo]) return listas[tipo];
    const r = await api_requisicao("GET", `/xkeychat/empresa/${empresa}/cadastros/${tipo}`);
    listas[tipo] = r.ok ? (r.dados.data || []) : [];
    return listas[tipo];
}

async function editarRegra(regra) {
    const [equipes, atendentes, robos] = await Promise.all([lista("equipes"), lista("atendentes"), lista("chatbots")]);
    const r = regra || { condicao: "DEPOIS", dias: 1, parametro: "VENCIMENTO", ativo: "S", anexar_boleto: "S", todos_tipos: "S", tipos: [], agrupa: "N", dias_uteis: "N", retroativo: "N", finalizar_atendimento: "N" };
    const opt = (itens, valor, vazio) => `<option value="">${vazio}</option>` + itens.map((i) => `<option value="${escapar(i.id)}"${i.id === valor ? " selected" : ""}>${escapar(i.nome)}</option>`).join("");
    // Modelo inativo só aparece na regra que já o usa (a API recusa escolhê-lo de novo)
    const modelos = (cobranca.modelos || []).filter((m) => m.ativo !== false || m.id === r.carta)
        .map((m) => `<option value="${m.id}"${m.id === r.carta ? " selected" : ""}>${escapar(m.descricao)} (${escapar(m.formato_nome)})${m.vazio ? " — vazio" : ""}${m.ativo === false ? " — inativo" : ""}</option>`).join("");
    const tipos = (cobranca.tipos_recebimento || []).map((t) => `<option value="${t.codigo}"${(r.tipos || []).includes(Number(t.codigo)) ? " selected" : ""}>${escapar(t.nome)}</option>`).join("");
    const sn = (id, rotulo, v) => `<div class="custom-control custom-checkbox mb-1"><input type="checkbox" class="custom-control-input" id="${id}"${v === "S" ? " checked" : ""}><label class="custom-control-label" for="${id}">${rotulo}</label></div>`;
    const { value, isConfirmed } = await Swal.fire({
        title: regra ? "Alterar regra" : "Nova regra", width: 720, showCancelButton: true, confirmButtonText: "Gravar", cancelButtonText: "Cancelar", focusConfirm: false,
        html: `<div class="text-left">
            <div class="form-group"><label for="rg_carta" class="obrigatorio">Modelo de carta</label><select id="rg_carta" class="form-control"><option value="">Escolha</option>${modelos}</select>
                <p class="ajuda mb-0">Modelos de WhatsApp (texto ou modelo aprovado do MaestriaTech Chat) saem pelo Maestria ERP; os de e-mail continuam no SAX desktop.</p></div>
            <div class="form-row">
                <div class="form-group col-sm-4"><label for="rg_condicao">Quando</label><select id="rg_condicao" class="form-control"><option value="DEPOIS">Depois</option><option value="ANTES">Antes</option><option value="VENCIMENTO">No dia</option></select></div>
                <div class="form-group col-sm-3"><label for="rg_dias">Dias</label><input type="number" min="0" max="365" id="rg_dias" class="form-control" value="${Number(r.dias) || 0}"></div>
                <div class="form-group col-sm-5"><label for="rg_parametro">Contar a partir do</label><select id="rg_parametro" class="form-control"><option value="VENCIMENTO">Vencimento</option><option value="CADASTRO">Cadastro (boleto registrado)</option></select></div>
            </div>
            <div class="form-row">
                <div class="form-group col-sm-5"><label for="rg_todos">Tipos de recebimento</label><select id="rg_todos" class="form-control"><option value="S">Todos</option><option value="N">Só os escolhidos</option><option value="C">Cartório (SAX desktop)</option></select></div>
                <div class="form-group col-sm-7"><label for="rg_tipos">Escolhidos</label><select id="rg_tipos" class="form-control" multiple size="3">${tipos}</select></div>
            </div>
            <div class="form-row">
                <div class="form-group col-sm-4"><label for="rg_robo">Robô (chatbot)</label><select id="rg_robo" class="form-control">${opt(robos, r.robo, "Nenhum")}</select></div>
                <div class="form-group col-sm-4"><label for="rg_equipe">Equipe</label><select id="rg_equipe" class="form-control">${opt(equipes, r.equipe, "Nenhuma")}</select></div>
                <div class="form-group col-sm-4"><label for="rg_atendente">Atendente padrão</label><select id="rg_atendente" class="form-control">${opt(atendentes, r.atendente, "O do vendedor")}</select></div>
            </div>
            <p class="ajuda">Com robô, a conversa abre no robô; sem robô, vai para o atendente do vendedor do título (Colaboradores) ou, sem ele, para o atendente padrão.</p>
            ${sn("rg_ativo", "Regra ativa", r.ativo)}${sn("rg_boleto", "Anexar o boleto (2ª via em PDF)", r.anexar_boleto)}${sn("rg_agrupa", "Juntar os títulos do mesmo cliente numa mensagem", r.agrupa)}
            ${sn("rg_uteis", "Enviar só em dias úteis", r.dias_uteis)}${sn("rg_retro", "Nos dias úteis, incluir os títulos que caíram em dias não úteis", r.retroativo)}
            ${sn("rg_finalizar", "Finalizar o atendimento no MaestriaTech Chat após o envio", r.finalizar_atendimento)}
            <p class="ajuda mb-0" id="rg_finalizar_ajuda">O atendimento aberto pela cobrança é concluído logo após o envio, sem pesquisa de satisfação; se o cliente responder, abre um atendimento novo. Não conclui o atendimento que já estava aberto nem aquele em que o cliente já escreveu. Não vale com robô.</p>
        </div>`,
        didOpen: () => {
            $("#rg_condicao").val(r.condicao); $("#rg_parametro").val(r.parametro || "VENCIMENTO"); $("#rg_todos").val(r.todos_tipos || "S");
            // Com robô, concluir o atendimento interromperia o robô: a opção fica desligada
            const conferirRobo = () => {
                const comRobo = !!$("#rg_robo").val();
                $("#rg_finalizar").prop("disabled", comRobo);
                if (comRobo) $("#rg_finalizar").prop("checked", false);
            };
            $("#rg_robo").on("change", conferirRobo);
            conferirRobo();
        },
        preConfirm: () => {
            const nome = (sel) => ($(`${sel} option:selected`).val() ? $(`${sel} option:selected`).text() : "");
            const d = {
                carta: Number($("#rg_carta").val()) || 0, condicao: $("#rg_condicao").val(), dias: Number($("#rg_dias").val()) || 0, parametro: $("#rg_parametro").val(),
                todos_tipos: $("#rg_todos").val(), tipos: ($("#rg_tipos").val() || []).map(Number), robo: $("#rg_robo").val(), robo_nome: nome("#rg_robo"),
                equipe: $("#rg_equipe").val(), equipe_nome: nome("#rg_equipe"), atendente: $("#rg_atendente").val(), atendente_nome: nome("#rg_atendente"),
                ativo: $("#rg_ativo").is(":checked") ? "S" : "N", anexar_boleto: $("#rg_boleto").is(":checked") ? "S" : "N", agrupa: $("#rg_agrupa").is(":checked") ? "S" : "N",
                dias_uteis: $("#rg_uteis").is(":checked") ? "S" : "N", retroativo: $("#rg_retro").is(":checked") ? "S" : "N",
                finalizar_atendimento: $("#rg_finalizar").is(":checked") && !$("#rg_robo").val() ? "S" : "N",
            };
            const faltas = [];
            if (!d.carta) faltas.push("Escolha o modelo de carta.");
            if (d.condicao !== "VENCIMENTO" && !(d.dias >= 0 && d.dias <= 365)) faltas.push("Dias: de 0 a 365.");
            if (d.todos_tipos === "N" && !d.tipos.length) faltas.push("Escolha ao menos um tipo de recebimento.");
            if (faltas.length) { Swal.showValidationMessage(faltas.join(" ")); return false; }
            return d;
        },
    });
    if (!isConfirmed) return;
    const resp = await api_requisicao(regra ? "PUT" : "POST", `/xkeychat/cobranca_automatica/${empresa}/regras${regra ? `/${regra.id}` : ""}`, value);
    if (!resp.ok) return avisarErroApi(resp, "Não foi possível gravar a regra");
    toastr.success("Regra gravada.");
    carregarCobranca();
}

async function excluirRegra(regra) {
    const { isConfirmed } = await Swal.fire({ icon: "warning", title: "Excluir a regra?", text: `${descreverRegra(regra).quando} — ${regra.carta_descricao}`, showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Cancelar" });
    if (!isConfirmed) return;
    const r = await api_requisicao("DELETE", `/xkeychat/cobranca_automatica/${empresa}/regras/${regra.id}`);
    if (!r.ok) return avisarErroApi(r, "Não foi possível excluir a regra");
    toastr.success("Regra excluída.");
    carregarCobranca();
}

async function executarAgora() {
    const { isConfirmed } = await Swal.fire({ icon: "question", title: "Executar a cobrança automática agora?", text: "As regras ativas desta empresa rodam agora, mesmo fora do horário. Títulos já cobrados hoje pela mesma regra ficam de fora.", showCancelButton: true, confirmButtonText: "Executar", cancelButtonText: "Cancelar" });
    if (!isConfirmed) return;
    const $b = $("#btn_cobranca_executar").prop("disabled", true);
    const r = await api_requisicao("POST", `/xkeychat/cobranca_automatica/${empresa}/executar`, {});
    $b.prop("disabled", false);
    if (!r.ok) return avisarErroApi(r, "Não foi possível executar");
    Swal.fire({ icon: "success", title: "Cobrança automática executada", html: `${escapar(r.dados.message)}${(r.dados.motivos || []).length ? `<ul class="text-left small mt-2">${r.dados.motivos.slice(0, 15).map((m) => `<li>${escapar(m)}</li>`).join("")}</ul>` : ""}` });
    carregarCobranca();
    carregar();
}

// ---------------------------------------------------------------------------------------------- início

function semEmpresa(titulo, texto) {
    $("#form_xkeychat").addClass("d-none");
    $("#sem_empresa_titulo").text(titulo);
    $("#sem_empresa_texto").text(texto);
    $("#xk_sem_empresa").removeClass("d-none");
}

async function iniciar() {
    const pedida = $("#empresa_inicial").val();
    const r = await api_requisicao("GET", "/integracoes/ativas");
    if (!r.ok) {
        semEmpresa("Não foi possível carregar", "Não foi possível consultar as empresas com o MaestriaTech Chat ativado. Tente novamente em instantes.");
        return avisarErroApi(r, "Não foi possível carregar");
    }
    const item = (r.dados.data || []).find((i) => i.chave === "xkeychat");
    const empresas = item ? item.empresas : [];
    if (!empresas.length) return semEmpresa("O MaestriaTech Chat não está ativado", "Nenhuma empresa liberada para você tem o MaestriaTech Chat ativado. Ative-o na Loja de integrações para configurá-lo aqui.");
    const escolhida = empresas.find((e) => String(e.codigo) === String(pedida)) || (pedida ? null : empresas[0]);
    if (!escolhida) {
        $("#sem_empresa_loja").attr("href", `${base()}/param/integracoes/loja/${encodeURIComponent(pedida)}`);
        return semEmpresa("O MaestriaTech Chat não está ativado para esta empresa", `A empresa ${pedida} não tem o MaestriaTech Chat ativado ou não está liberada para você.`);
    }
    empresa = escolhida.codigo;
    $("#xk_empresa").html(empresas.map((e) => `<option value="${e.codigo}">${e.codigo} - ${escapar(e.nome)}</option>`).join("")).val(String(empresa))
        .prop("disabled", empresas.length < 2)
        .on("change", function () { location.href = `${base()}/param/integracoes/xkeychat/${encodeURIComponent($(this).val())}`; });
    $("#btn_voltar").attr("href", `${base()}/param/integracoes/loja/${encodeURIComponent(empresa)}`);
    if (history.replaceState) history.replaceState(null, "", `${base()}/param/integracoes/xkeychat/${empresa}`);
    $("#form_xkeychat").removeClass("d-none");

    $("#form_xkeychat").on("input change", ".campo-xk", () => { alterado = true; });
    $("#btn_xk_testar").on("click", testar);
    $("#btn_xk_salvar").on("click", salvar);
    $("#btn_copiar_webhook").on("click", async () => {
        try { await navigator.clipboard.writeText($("#xk_webhook").val()); toastr.success("Endereço copiado."); } catch (e) { $("#xk_webhook").trigger("select"); }
    });
    $("#btn_cobranca_gravar").on("click", gravarCobranca);
    $("#btn_cobranca_executar").on("click", executarAgora);
    $("#btn_regra_nova").on("click", () => editarRegra(null));
    $("#xk_regras").on("click", ".btn-regra-editar", function () { editarRegra((cobranca.regras || []).find((x) => x.id === Number($(this).closest("tr").data("id")))); });
    $("#xk_regras").on("click", ".btn-regra-excluir", function () { excluirRegra((cobranca.regras || []).find((x) => x.id === Number($(this).closest("tr").data("id")))); });
    window.addEventListener("beforeunload", (e) => { if (alterado) { e.preventDefault(); e.returnValue = ""; } });

    await carregar();
    carregarCobranca();
    iniciarHistorico({ tabela: "integracao_helena", registroId: empresa });
}

$(iniciar);
