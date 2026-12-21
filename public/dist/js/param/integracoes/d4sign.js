import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../helpers/historico.js";

/*
 * Parâmetros e Configurações > Integrações > D4Sign — página única no padrão de formulário (molde: ProJuris).
 * Empresas: as liberadas ao usuário com a D4Sign ativada na Loja de integrações (GET /integracoes/ativas).
 * Grava em PUT /empresa/:id/integracao_d4sign (a mesma linha que o SAX desktop lê em uCadParametroD4Sign).
 * "Testar conexão" lista os cofres da conta (POST .../testar) e a troca do cofre lista as pastas (POST .../pastas).
 * O token e a chave nunca voltam da API: em branco, mantêm os atuais.
 */

let empresa = null;
let atual = null;
let alterado = false;
let cofresCarregados = false;

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const base = () => window.base_url || "";
const opcao = (valor, texto) => `<option value="${escapar(valor)}">${escapar(texto)}</option>`;

function estado(c) {
    let selo;
    if (!c.configurado) selo = '<span class="badge badge-secondary">Não configurada</span>';
    else if (c.ativo !== "S") selo = '<span class="badge badge-secondary">Desligada</span>';
    else if (!c.possui_token) selo = '<span class="badge badge-warning">Ligada, falta o token</span>';
    else selo = '<span class="badge badge-success"><i class="fas fa-check mr-1"></i>Ligada</span>';
    if (c.ambiente === "sandbox") selo += ' <span class="badge badge-info">Testes (sandbox)</span>';
    $("#d4sign_estado").html(selo);
}

function mostrarUrl() {
    $("#grupo_d4sign_url").toggleClass("d-none", $("#d4sign_ambiente").val() !== "outro");
}

/** Cofres e pastas: sem a lista da D4Sign, mostra só o gravado (pelo código). */
function opcoesCofre(cofres, escolhido) {
    const lista = [...(cofres || [])];
    if (escolhido && !lista.some((c) => c.uuid === escolhido)) lista.unshift({ uuid: escolhido, nome: `Cofre gravado (${escolhido})` });
    $("#d4sign_cofre").html(opcao("", "Primeiro cofre da conta") + lista.map((c) => opcao(c.uuid, c.nome || c.uuid)).join("")).val(escolhido || "");
}
function opcoesPasta(pastas, escolhida) {
    const lista = [...(pastas || [])];
    if (escolhida && !lista.some((p) => p.uuid === escolhida)) lista.unshift({ uuid: escolhida, nome: `Pasta gravada (${escolhida})` });
    $("#d4sign_pasta").html(opcao("", "Raiz do cofre") + lista.map((p) => opcao(p.uuid, p.nome || p.uuid)).join("")).val(escolhida || "")
        .prop("disabled", !$("#d4sign_cofre").val());
}

async function carregarPastas(escolhida, silencioso = false) {
    const cofre = $("#d4sign_cofre").val();
    if (!cofre) return opcoesPasta([], "");
    if (!cofresCarregados) return opcoesPasta([], escolhida);
    $("#d4sign_pasta").prop("disabled", true).html(opcao("", "Carregando..."));
    const r = await api_requisicao("POST", `/empresa/${empresa}/integracao_d4sign/pastas`, { cofre, ...acessoDaTela() });
    if (!r.ok) {
        opcoesPasta([], escolhida);
        return silencioso ? null : avisarErroApi(r, "Não foi possível carregar as pastas");
    }
    opcoesPasta(r.dados.pastas || [], escolhida);
}

async function carregarStatus() {
    const r = await api_get("/status/", { situacao: "", limit: 200, offset: 0 }).catch(() => null);
    const lista = r && Array.isArray(r.data) ? r.data : [];
    const html = opcao("", "Não alterar") + lista.map((s) => opcao(s.codigo, `${s.codigo} - ${s.descricao}${s.situacao === "False" ? " (inativo)" : ""}`)).join("");
    $("#d4sign_status_solicitacao, #d4sign_status_concluida").html(html);
}

/** Garante que o status gravado apareça mesmo fora da lista (ex.: status inativo filtrado). */
function escolherStatus(id, codigo, nome) {
    const $s = $(id);
    if (codigo && !$s.find(`option[value="${codigo}"]`).length) $s.append(opcao(codigo, `${codigo} - ${nome || "status"}`));
    $s.val(codigo ? String(codigo) : "");
}

function mostrarStatus() {
    const liga = $("#d4sign_altera_status").is(":checked");
    $("#d4sign_status_solicitacao, #d4sign_status_concluida").prop("disabled", !liga);
}

function preencher(c) {
    atual = c;
    $("#d4sign_ativo").prop("checked", c.ativo === "S");
    $("#d4sign_salva_contrato").prop("checked", c.salva_contrato === "S");
    $("#d4sign_ambiente").val(c.ambiente || "producao");
    $("#d4sign_url").val(c.ambiente === "outro" ? c.url : "");
    mostrarUrl();
    $("#d4sign_token").val("").attr("placeholder", c.possui_token ? "•••••• configurado" : "Não configurado");
    $("#d4sign_chave").val("").attr("placeholder", c.possui_chave ? "•••••• configurada" : "Não configurada");
    $("#d4sign_altera_status").prop("checked", c.altera_status === "S");
    escolherStatus("#d4sign_status_solicitacao", c.status_solicitacao, c.status_solicitacao_nome);
    escolherStatus("#d4sign_status_concluida", c.status_concluida, c.status_concluida_nome);
    mostrarStatus();
    const web = c.colunas_web || {};
    $("#grupo_d4sign_concluida").toggleClass("d-none", !web.concluida);
    $("#card_d4sign_cofre").toggleClass("d-none", !web.cofre);
    $("#d4sign_sem_coluna_cofre").toggleClass("d-none", !!web.cofre);
    if (!cofresCarregados) {
        opcoesCofre([], c.cofre_padrao);
        opcoesPasta([], c.pasta_padrao);
    }
    const srv = c.servidor || {};
    const avisos = [];
    if (!srv.chamadas_liberadas && !c.local) avisos.push("As chamadas à assinatura eletrônica estão desligadas neste servidor: nada é enviado à D4Sign até o suporte da MaestriaTech liberar.");
    else if (!srv.retorno_automatico) avisos.push("O retorno automático da D4Sign não está configurado neste servidor: use “Atualizar” na janela da assinatura para saber quem já assinou.");
    $("#d4sign_servidor").toggleClass("d-none", !avisos.length).html(avisos.map((a) => `<i class="fas fa-info-circle mr-1"></i>${a}`).join("<br>"));
    estado(c);
    alterado = false;
}

function acessoDaTela() {
    const d = { ambiente: $("#d4sign_ambiente").val() };
    if (d.ambiente === "outro") d.url = $("#d4sign_url").val().trim();
    const token = $("#d4sign_token").val().trim();
    const chave = $("#d4sign_chave").val().trim();
    if (token) d.token = token;
    if (chave) d.chave = chave;
    return d;
}

function dadosTela() {
    const d = {
        ...acessoDaTela(),
        ativo: $("#d4sign_ativo").is(":checked") ? "S" : "N",
        salva_contrato: $("#d4sign_salva_contrato").is(":checked") ? "S" : "N",
        altera_status: $("#d4sign_altera_status").is(":checked") ? "S" : "N",
        status_solicitacao: Number($("#d4sign_status_solicitacao").val()) || 0,
    };
    const web = (atual && atual.colunas_web) || {};
    if (web.concluida) d.status_concluida = Number($("#d4sign_status_concluida").val()) || 0;
    if (web.cofre) {
        d.cofre_padrao = $("#d4sign_cofre").val() || "";
        d.pasta_padrao = d.cofre_padrao ? ($("#d4sign_pasta").val() || "") : "";
    }
    return d;
}

function validar(d) {
    const pendencias = [];
    if (d.ambiente === "outro" && !/^https?:\/\/[^\s/]+/i.test(d.url || "")) pendencias.push(["d4sign_url", "Informe o endereço da D4Sign (comece com https://)"]);
    if (d.ativo === "S" && !d.token && !(atual && atual.possui_token)) pendencias.push(["d4sign_token", "Para ligar, informe o token da D4Sign"]);
    if (d.altera_status === "S" && !d.status_solicitacao && !d.status_concluida) pendencias.push(["d4sign_status_solicitacao", "Para alterar o status, escolha o status ao solicitar ou ao concluir a assinatura"]);
    $("#form_d4sign .is-invalid").removeClass("is-invalid");
    if (!pendencias.length) return true;
    pendencias.forEach(([id]) => $("#" + id).addClass("is-invalid"));
    Swal.fire({ icon: "warning", title: "Revise a integração", html: `<ul class="text-left mb-0">${pendencias.map(([, m]) => `<li>${escapar(m)}</li>`).join("")}</ul>` })
        .then(() => $("#" + pendencias[0][0]).trigger("focus"));
    return false;
}

function mostrarResultado(tipo, html) {
    $("#d4sign_resultado_teste").removeClass("d-none alert-success alert-warning alert-danger").addClass(`alert-${tipo}`).html(html);
}

/** Testa o acesso e carrega os cofres. silencioso: ao abrir a tela, sem mensagem de erro em janela. */
async function testar(silencioso = false) {
    const d = acessoDaTela();
    if (d.ambiente === "outro" && !d.url) return silencioso ? null : validar({ ...d, ativo: "N", altera_status: "N" });
    const $botao = $("#btn_d4sign_testar").prop("disabled", true);
    mostrarResultado("warning", '<i class="fas fa-spinner fa-spin mr-1"></i> Testando o acesso à D4Sign...');
    const r = await api_requisicao("POST", `/empresa/${empresa}/integracao_d4sign/testar`, d);
    $botao.prop("disabled", false);
    if (!r.ok) {
        $("#d4sign_resultado_teste").addClass("d-none");
        return silencioso ? null : avisarErroApi(r, "Não foi possível testar");
    }
    const t = r.dados;
    if (!t.ok) return mostrarResultado("danger", `<i class="fas fa-times-circle mr-1"></i> ${escapar(t.motivo)}`);
    const cofres = t.cofres || [];
    const escolhido = $("#d4sign_cofre").val() || (atual && atual.cofre_padrao) || "";
    const pasta = $("#d4sign_pasta").val() || (atual && atual.pasta_padrao) || "";
    cofresCarregados = true;
    opcoesCofre(cofres, escolhido);
    await carregarPastas(escolhido ? pasta : "", silencioso);
    mostrarResultado("success", `<i class="fas fa-check-circle mr-1"></i> <b>Conectado${t.simulador ? " ao simulador" : ""}.</b> ${cofres.length.toLocaleString("pt-BR")} cofre(s) na conta.` +
        (alterado ? '<br><small>O teste usou os dados da tela. Clique em <b>Salvar</b> para gravá-los.</small>' : ""));
}

async function carregar() {
    const c = await api_requisicao("GET", `/empresa/${empresa}/integracao_d4sign`);
    if (!c.ok) {
        $("#d4sign_estado").html('<span class="badge badge-danger">Erro ao carregar</span>');
        return avisarErroApi(c, "Não foi possível carregar a integração");
    }
    preencher(c.dados);
}

async function salvar() {
    const d = dadosTela();
    if (!validar(d)) return;
    const $botao = $("#btn_d4sign_salvar").prop("disabled", true);
    const r = await api_requisicao("PUT", `/empresa/${empresa}/integracao_d4sign`, d);
    $botao.prop("disabled", false);
    if (!r.ok) return avisarErroApi(r, "Não foi possível salvar a integração");
    toastr.success("Integração com a D4Sign salva.");
    await carregar();
    fetch(`${base()}/param/integracoes/menu/renovar`, { method: "POST", credentials: "same-origin" }).catch(() => null);
}

function semEmpresa(titulo, texto) {
    $("#form_d4sign").addClass("d-none");
    $("#sem_empresa_titulo").text(titulo);
    $("#sem_empresa_texto").text(texto);
    $("#d4sign_sem_empresa").removeClass("d-none");
}

async function iniciar() {
    const pedida = $("#empresa_inicial").val();
    const r = await api_requisicao("GET", "/integracoes/ativas");
    if (!r.ok) {
        semEmpresa("Não foi possível carregar", "Não foi possível consultar as empresas com a D4Sign ativada. Tente novamente em instantes.");
        return avisarErroApi(r, "Não foi possível carregar");
    }
    const item = (r.dados.data || []).find((i) => i.chave === "d4sign");
    const empresas = item ? item.empresas : [];
    if (!empresas.length) return semEmpresa("A D4Sign não está ativada", "Nenhuma empresa liberada para você tem a D4Sign ativada. Ative-a na Loja de integrações para configurá-la aqui.");
    const escolhida = empresas.find((e) => String(e.codigo) === String(pedida)) || (pedida ? null : empresas[0]);
    if (!escolhida) {
        $("#sem_empresa_loja").attr("href", `${base()}/param/integracoes/loja/${encodeURIComponent(pedida)}`);
        return semEmpresa("A D4Sign não está ativada para esta empresa", `A empresa ${pedida} não tem a D4Sign ativada ou não está liberada para você.`);
    }
    empresa = escolhida.codigo;
    $("#empresa_d4sign").html(empresas.map((e) => `<option value="${e.codigo}">${e.codigo} - ${escapar(e.nome)}</option>`).join("")).val(String(empresa))
        .prop("disabled", empresas.length < 2)
        .on("change", function () { location.href = `${base()}/param/integracoes/d4sign/${encodeURIComponent($(this).val())}`; });
    $("#link_loja, #btn_voltar").attr("href", `${base()}/param/integracoes/loja/${encodeURIComponent(empresa)}`);
    if (history.replaceState) {
        try { history.replaceState(null, "", `${base()}/param/integracoes/d4sign/${empresa}`); } catch (e) { /* ignora origem distinta */ }
    }
    $("#form_d4sign").removeClass("d-none");

    $("#form_d4sign").on("input change", ".campo-d4sign", () => { alterado = true; });
    $("#d4sign_ambiente").on("change", () => {
        mostrarUrl();
        // Outro ambiente, outra conta: os cofres listados deixam de valer
        cofresCarregados = false;
        opcoesCofre([], "");
        opcoesPasta([], "");
        $("#d4sign_resultado_teste").addClass("d-none");
    });
    $("#d4sign_cofre").on("change", () => carregarPastas(""));
    $("#d4sign_altera_status").on("change", mostrarStatus);
    $("#btn_d4sign_testar").on("click", () => testar(false));
    $("#btn_d4sign_salvar").on("click", salvar);
    window.addEventListener("beforeunload", (e) => { if (alterado) { e.preventDefault(); e.returnValue = ""; } });

    await carregarStatus();
    await carregar();
    iniciarHistorico({ tabela: "integracao_assinaturaeletronicad4sign", registroId: empresa });
    // Com acesso gravado e permissão de testar, carrega os nomes dos cofres e pastas (só consulta a D4Sign)
    if (atual && atual.possui_token && atual.servidor && (atual.servidor.chamadas_liberadas || atual.local) && atual.colunas_web && atual.colunas_web.cofre
        && !$("#btn_d4sign_testar").is("[data-sem-permissao]")) {
        testar(true);
    }
}

$(iniciar);
