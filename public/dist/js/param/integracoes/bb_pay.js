import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../helpers/historico.js";
import { dataBr } from "../../helpers/acoes_registro.js";

/*
 * Parâmetros e Configurações > Integrações > BB Pay (link de pagamento do Banco do Brasil) — página única no padrão de formulário.
 * Empresas: as liberadas ao usuário com a integração ativada na Loja (GET /integracoes/ativas, chave bbpay).
 * Grava em PUT /empresa/:id/integracao_bbpay; "Testar conexão" só pede a autenticação ao banco, sem criar cobrança.
 * As credenciais e o certificado nunca voltam da API: em branco, mantêm os atuais.
 */

const RECURSO = "integracao_bbpay";
const ROTA = "/param/integracoes/bb-pay";
const CREDENCIAIS = [["app_key", "app_key_configurada", "a App Key"], ["client_id", "client_id_configurado", "o Client ID"], ["client_secret", "segredo_configurado", "o Client Secret"]];
const NOMES_ESCOPOS = { solicitacoes: "Solicitações", pagamentos: "Pagamentos", devolucoes: "Devoluções", participantes: "Participantes", openfinance: "Open Finance" };
let empresa = null;
let atual = null;
let cartas = [];
let disponiveis = [];
let obrigatorios = [];
let alterado = false;

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const base = () => window.base_url || "";

/** "checkout.solicitacoes-info" → "Solicitações: consultar". */
function nomeEscopo(e) {
    const m = /^checkout\.([a-z]+)-(requisicao|info)$/.exec(e);
    return m && NOMES_ESCOPOS[m[1]] ? `${NOMES_ESCOPOS[m[1]]}: ${m[2] === "info" ? "consultar" : "criar e alterar"}` : e;
}

function ajudaCarta() {
    const c = cartas.find((x) => String(x.codigo) === $("#bp_carta").val());
    let texto = "Texto que acompanha o link de um título a receber. Sem carta, vai só o endereço do link.";
    if (!cartas.length) texto = "Nenhuma carta de WhatsApp ativa nesta empresa (Financeiro > Cobrança > modelos de carta). Vai só o endereço do link.";
    else if (c && !c.tem_link) texto = c.modelo_aprovado ? "Atenção: o modelo aprovado não tem o link de pagamento entre as variáveis; o cliente recebe a mensagem sem o link." : "O texto desta carta não tem a variável do link de pagamento: o endereço é acrescentado no fim da mensagem.";
    $("#bp_carta_ajuda").text(texto).toggleClass("text-danger", !!(c && !c.tem_link && c.modelo_aprovado));
}

function preencher(c) {
    atual = c;
    $("#bp_ativo").prop("checked", c.ativo === "S");
    $("#bp_url_token").val(c.url_token);
    $("#bp_url").val(c.url);
    CREDENCIAIS.forEach(([id, tem]) => {
        $(`#bp_${id}`).val("").attr("placeholder", c[tem] ? "•••••• configurado" : "Não configurado");
        $(`#bp_${id}_ajuda`).text(c[tem] ? "Em branco, mantém o atual." : "Da aplicação criada no portal do banco.");
    });
    // Empresa ainda sem configuração: já vêm marcados os escopos que o link usa
    const marcados = c.escopos.length ? c.escopos : obrigatorios;
    $("#bp_escopos").html([...new Set([...disponiveis, ...c.escopos])].map((e, i) => `<div class="col-lg-4 col-sm-6 col-12 mb-1"><div class="custom-control custom-checkbox">
        <input type="checkbox" class="custom-control-input campo-bp bp-escopo" id="bp_escopo_${i}" value="${escapar(e)}" ${marcados.includes(e) ? "checked" : ""}>
        <label class="custom-control-label" for="bp_escopo_${i}" title="${escapar(e)}">${escapar(nomeEscopo(e))}${obrigatorios.includes(e) ? ' <span class="grid-subtitulo">(usado pelo link)</span>' : ""}</label></div></div>`).join(""));
    const cert = c.certificado;
    $("#bp_crt, #bp_key").val("");
    $("#bp_certificado").html(cert
        ? `<span class="badge badge-${cert.vencido ? "danger" : "success"} mr-1">${cert.vencido ? "Vencido" : "Enviado"}</span> ${escapar(cert.titular || cert.documento || "Certificado")}${cert.validade ? `, vale até ${dataBr(cert.validade)}` : ""}. Para trocar, envie os dois arquivos novos.`
        : '<span class="badge badge-secondary mr-1">Não enviado</span> Sem o certificado, o link não pode ser gerado.');
    const lista = [...cartas];
    if (c.carta && !lista.some((x) => x.codigo === c.carta.codigo)) lista.push({ codigo: c.carta.codigo, nome: `${c.carta.nome || "não encontrada"} (inativa)`, tem_link: true });
    $("#bp_carta").html(`<option value="">Só o endereço do link</option>${lista.map((x) => `<option value="${x.codigo}">${escapar(x.nome)}</option>`).join("")}`).val(c.carta ? String(c.carta.codigo) : "");
    ajudaCarta();
    const completa = c.url_token && c.url && CREDENCIAIS.every(([, tem]) => c[tem]) && cert && !cert.vencido;
    const selo = !c.configurado ? ["secondary", "Não configurada"] : c.ativo !== "S" ? ["secondary", "Desligada"] : !completa ? ["warning", "Ligada, falta configurar"] : ["success", '<i class="fas fa-check mr-1"></i>Ligada'];
    $("#bp_estado").html(`<span class="badge badge-${selo[0]}">${selo[1]}</span>`);
    $("#form_bp .is-invalid").removeClass("is-invalid");
    alterado = false;
}

function dadosTela() {
    const d = {
        ativo: $("#bp_ativo").is(":checked") ? "S" : "N", url_token: $("#bp_url_token").val().trim(), url: $("#bp_url").val().trim(), carta: $("#bp_carta").val() || "",
        escopos: $(".bp-escopo:checked").map((_, x) => x.value).get(),
    };
    CREDENCIAIS.forEach(([k]) => { const v = $(`#bp_${k}`).val().trim(); if (v) d[k] = v; });
    return d;
}
const arquivo = (id) => $(`#bp_${id}`)[0].files[0] || null;

function lerArquivo(a) {
    return new Promise((resolve, reject) => {
        const leitor = new FileReader();
        leitor.onload = () => resolve(String(leitor.result).split(",").pop());
        leitor.onerror = () => reject(leitor.error);
        leitor.readAsDataURL(a);
    });
}

function validar(d) {
    const falta = [];
    const exigir = (ok, id, texto) => { if (!ok) falta.push([id, texto]); };
    [["url_token", "URL do token"], ["url", "URL da API"]].forEach(([id, nome]) => exigir(!d[id] || /^https?:\/\/\S+$/i.test(d[id]), `bp_${id}`, `${nome}: use o endereço completo, começando com https://`));
    const [crt, key] = [arquivo("crt"), arquivo("key")];
    exigir(!!crt === !!key, crt ? "bp_key" : "bp_crt", "Certificado: envie os dois arquivos juntos, o .crt e o .key");
    if (d.ativo === "S") {
        exigir(d.url_token, "bp_url_token", "Para ligar, informe a URL do token");
        exigir(d.url, "bp_url", "Para ligar, informe a URL da API");
        CREDENCIAIS.forEach(([k, tem, nome]) => exigir(d[k] || (atual && atual[tem]), `bp_${k}`, `Para ligar, informe ${nome}`));
        const semEscopo = obrigatorios.filter((e) => !d.escopos.includes(e));
        exigir(!semEscopo.length, $(".bp-escopo").filter((_, x) => semEscopo.includes(x.value)).attr("id"), `Para ligar, marque: ${semEscopo.map(nomeEscopo).join(" e ")}`);
        exigir(crt || key || (atual && atual.certificado), "bp_crt", "Para ligar, envie o certificado (.crt e .key)");
    }
    $("#form_bp .is-invalid").removeClass("is-invalid");
    if (!falta.length) return true;
    falta.forEach(([id]) => $("#" + id).addClass("is-invalid"));
    Swal.fire({ icon: "warning", title: "Revise a integração", html: `<ul class="text-left mb-0">${falta.map(([, m]) => `<li>${escapar(m)}</li>`).join("")}</ul>` }).then(() => $("#" + falta[0][0]).trigger("focus"));
    return false;
}

const resultado = (tipo, html) => $("#bp_resultado").removeClass("d-none alert-success alert-warning alert-danger").addClass(`alert-${tipo}`).html(html);

async function testar() {
    const { url_token, client_id, client_secret, escopos } = dadosTela();
    const $b = $("#btn_bp_testar").prop("disabled", true);
    resultado("warning", '<i class="fas fa-spinner fa-spin mr-1"></i> Consultando o Banco do Brasil...');
    const r = await api_requisicao("POST", `/empresa/${empresa}/${RECURSO}/testar`, { url_token, client_id, client_secret, escopos });
    $b.prop("disabled", false);
    if (!r.ok) { $("#bp_resultado").addClass("d-none"); return avisarErroApi(r, "Não foi possível testar"); }
    if (!r.dados.ok) return resultado("danger", `<i class="fas fa-times-circle mr-1"></i> ${escapar(r.dados.motivo)}`);
    resultado("success", `<i class="fas fa-check-circle mr-1"></i> <b>Conectado.</b> O banco aceitou o Client ID, o Client Secret e os escopos. A App Key, o certificado e o convênio só são conferidos quando um link é gerado.${alterado ? "<br><small>O teste usou os dados da tela. Clique em <b>Salvar</b> para gravá-los.</small>" : ""}`);
}

async function salvar() {
    const d = dadosTela();
    if (!validar(d)) return;
    if (arquivo("crt")) {
        try {
            d.certificado_crt = await lerArquivo(arquivo("crt"));
            d.certificado_key = await lerArquivo(arquivo("key"));
        } catch (e) {
            return Swal.fire({ icon: "error", title: "Certificado não lido", text: "Não foi possível ler os arquivos do certificado. Escolha os dois arquivos de novo." });
        }
    }
    const $b = $("#btn_bp_salvar").prop("disabled", true);
    const r = await api_requisicao("PUT", `/empresa/${empresa}/${RECURSO}`, d);
    $b.prop("disabled", false);
    if (!r.ok) return avisarErroApi(r, "Não foi possível salvar a integração");
    preencher(r.dados.data);
    toastr["success"]("Integração com o BB Pay salva.");
    fetch(`${base()}/param/integracoes/menu/renovar`, { method: "POST", credentials: "same-origin" }).catch(() => null);
}

function semEmpresa(titulo, texto) {
    $("#sem_empresa_titulo").text(titulo);
    $("#sem_empresa_texto").text(texto);
    $("#bp_sem_empresa").removeClass("d-none");
}

async function iniciar() {
    const pedida = $("#empresa_inicial").val();
    const r = await api_requisicao("GET", "/integracoes/ativas");
    if (!r.ok) { semEmpresa("Não foi possível carregar", "Não foi possível consultar as empresas com o BB Pay ativado. Tente novamente em instantes."); return avisarErroApi(r, "Não foi possível carregar"); }
    const item = (r.dados.data || []).find((i) => i.chave === "bbpay");
    const empresas = item ? item.empresas : [];
    if (!empresas.length) return semEmpresa("O BB Pay não está ativado", "Nenhuma empresa liberada para você tem o BB Pay ativado. Ative-o na Loja de integrações para configurá-lo aqui.");
    const escolhida = empresas.find((e) => String(e.codigo) === String(pedida)) || (pedida ? null : empresas[0]);
    if (!escolhida) {
        $("#sem_empresa_loja").attr("href", `${base()}/param/integracoes/loja/${encodeURIComponent(pedida)}`);
        return semEmpresa("O BB Pay não está ativado para esta empresa", `A empresa ${pedida} não tem o BB Pay ativado ou não está liberada para você. Ative-o na Loja de integrações ou escolha outra empresa no menu.`);
    }
    empresa = escolhida.codigo;
    $("#bp_empresa").html(empresas.map((e) => `<option value="${e.codigo}">${e.codigo} - ${escapar(e.nome)}</option>`).join("")).val(String(empresa)).prop("disabled", empresas.length < 2)
        .on("change", function () { location.href = `${base()}${ROTA}/${encodeURIComponent($(this).val())}`; });
    $("#link_loja, #btn_voltar").attr("href", `${base()}/param/integracoes/loja/${encodeURIComponent(empresa)}`);
    history.replaceState(null, "", `${base()}${ROTA}/${empresa}`);

    const c = await api_requisicao("GET", `/empresa/${empresa}/${RECURSO}`);
    if (!c.ok) { semEmpresa("Não foi possível carregar", "A configuração do BB Pay não pôde ser lida."); return avisarErroApi(c, "Não foi possível carregar a integração"); }
    cartas = c.dados.cartas || [];
    const tipos = c.dados.tipos_do_link || [];
    $("#bp_sem_tipo").toggleClass("d-none", !!tipos.length);
    $("#bp_tipos").toggleClass("d-none", !tipos.length).text(`Tipos de recebimento com o BB Pay nesta empresa: ${tipos.map((t) => `${t.codigo} - ${t.nome}`).join(", ")}.`);
    $("#bp_aviso").toggleClass("d-none", !c.dados.aviso).text(c.dados.aviso || "");
    disponiveis = c.dados.escopos_disponiveis || [];
    obrigatorios = c.dados.escopos_obrigatorios || [];
    $("#form_bp").removeClass("d-none");
    preencher(c.dados);

    $("#form_bp").on("input change", ".campo-bp", () => { alterado = true; }).on("change", "#bp_carta", ajudaCarta);
    $("#btn_bp_testar").on("click", testar);
    $("#btn_bp_salvar").on("click", salvar);
    window.addEventListener("beforeunload", (e) => { if (alterado) { e.preventDefault(); e.returnValue = ""; } });
    iniciarHistorico({ tabela: "integracao_bbpay", registroId: empresa });
}

$(iniciar);
