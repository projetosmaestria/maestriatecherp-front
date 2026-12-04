import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { escapar } from "../utils/listagem.js";

/*
 * Modelo de carta de cobrança (criar, editar e visualizar), como o SAX desktop (u_cadastroConfiguracaoCartaCobranca.pas):
 *   - e-mail (HTML) e WhatsApp texto: o texto com as variáveis da carta (»C1[000]...), inseridas pelos botões do painel;
 *   - WhatsApp oficial e modelo de mensagem: o modelo aprovado e o canal buscados no MaestriaTech Chat da empresa (API
 *     /modelo_carta/xkeychat), o valor de cada variável do modelo e o anexo (boleto);
 *   - prévia com um título fictício montada pela API (o mesmo motor do envio).
 *   - situação (interruptor "Modelo ativo"): o inativo some da escolha nas regras e no envio de cobranças.
 * A API confere tudo de novo (422 com a lista, 403 com o caminho da permissão 110.02/110.03, 404 de empresa não liberada).
 */

const FORMATOS_MODELO = ["WHATSAPP_OFICIAL", "WHATSAPP_MODELO_MENSAGEM"];
const AJUDA_FORMATO = {
    EMAIL_HTML: "Carta enviada por e-mail. O texto é HTML (pode ter tabelas, cores e imagens por endereço).",
    WHATSAPP_TEXT: "Mensagem de texto pelo MaestriaTech Chat. Sem modelo aprovado, o WhatsApp só entrega se o cliente falou com a empresa nas últimas 24 horas.",
    WHATSAPP_OFICIAL: "Modelo aprovado no WhatsApp oficial (canal da API oficial do MaestriaTech Chat). Entrega a qualquer hora e pode levar o boleto.",
    WHATSAPP_MODELO_MENSAGEM: "Modelo de mensagem de um canal não oficial do MaestriaTech Chat.",
};
const AJUDA_TEXTO = {
    EMAIL_HTML: "HTML do e-mail. As variáveis viram os dados do título no envio (os valores entram sem formatação HTML). Sem emojis: o SAX desktop não guarda esses caracteres.",
    WHATSAPP_TEXT: "Texto da mensagem, com as quebras de linha como ficam no WhatsApp. Sem emojis: o SAX desktop não guarda esses caracteres.",
};

let modo = "create";
let original = null;
let alterado = false;
let ultimoCampo = null;          // campo que recebe a variável clicada (texto ou valor de variável do modelo)
let xk = { ativo: false, canais: [], modelos: [], carregado: "" };
let temporizadorPrevia = null;

const urlBase = () => window.base_url || "";
const voltar = () => (location.href = `${urlBase()}/financial/collection_letters`);
const formato = () => $("#formato").val();
const ehModelo = () => FORMATOS_MODELO.includes(formato());

// ------------------------------------------------------------------------------------------- variáveis

async function carregarVariaveis() {
    const r = await api_get("/modelo_carta/variaveis").catch(() => null);
    const grupos = r && Array.isArray(r.grupos) ? r.grupos : [];
    const desabilitar = modo === "view" ? " disabled" : "";
    $("#painel_variaveis").html(grupos.map((g) => `
        <div class="mc-grupo">
            <h3>${escapar(g.grupo)}</h3>
            ${g.ajuda ? `<p class="ajuda">${escapar(g.ajuda)}</p>` : ""}
            ${g.itens.map((v) => `<button type="button" class="mc-var" data-variavel="${escapar(v.codigo)}" data-laco="${v.laco ? 1 : 0}"${desabilitar} title="Inserir ${escapar(v.codigo)}">
                <code>${escapar(v.codigo)}</code><span>${escapar(v.descricao)}</span></button>`).join("")}
        </div>`).join("") || '<span class="text-muted">Não foi possível carregar as variáveis.</span>');
}

/** Insere o marcador na posição do cursor do último campo em edição (o texto, por padrão). */
function inserirVariavel(codigo, laco) {
    let campo = ultimoCampo && document.body.contains(ultimoCampo) && !ultimoCampo.disabled ? ultimoCampo : null;
    if (!campo) campo = ehModelo() ? document.querySelector("#tabela_variaveis input") : document.getElementById("texto");
    if (!campo) return;
    if (laco && campo.id !== "texto") {
        toastr["info"]("A repetição dos títulos vale só no texto da carta (e-mail e WhatsApp texto).");
        return;
    }
    const valor = campo.value;
    const inicio = campo.selectionStart ?? valor.length;
    const fim = campo.selectionEnd ?? valor.length;
    let trecho = codigo;
    // A repetição fica numa linha sozinha: a linha seguinte é a que se repete
    if (laco) trecho = `${inicio > 0 && valor[inicio - 1] !== "\n" ? "\n" : ""}${codigo}\n`;
    campo.value = valor.slice(0, inicio) + trecho + valor.slice(fim);
    const pos = inicio + trecho.length;
    campo.focus();
    campo.setSelectionRange(pos, pos);
    $(campo).trigger("input");
}

// --------------------------------------------------------------------------------------------- MaestriaTech Chat

function modeloEscolhido() {
    return xk.modelos.find((m) => m.id === $("#template_id").val()) || null;
}

function aviso(texto, tipo = "info") {
    const $a = $("#aviso_xkeychat");
    if (!texto) { $a.addClass("d-none"); return; }
    $a.removeClass("d-none alert-info alert-warning").addClass(`alert-${tipo}`).text(texto);
}

/** Busca canais e modelos aprovados do MaestriaTech Chat da empresa (uma vez por empresa + formato, ou ao pedir de novo). */
async function carregarXkeychat(forcar = false) {
    const filial = $("#filial").val();
    const chave = `${filial}|${formato()}`;
    if (!filial) { aviso("Escolha a empresa para buscar os modelos aprovados no MaestriaTech Chat dela."); preencherModelos(); return; }
    if (!forcar && xk.carregado === chave) return;
    aviso("Buscando os modelos no MaestriaTech Chat…");
    const r = await api_requisicao("GET", `/modelo_carta/xkeychat?filial=${encodeURIComponent(filial)}&formato=${encodeURIComponent(formato())}`);
    xk = { ativo: false, canais: [], modelos: [], carregado: chave };
    if (!r.ok) aviso(r.mensagem || "Não foi possível consultar o MaestriaTech Chat agora. O modelo já escolhido continua valendo.", "warning");
    else if (!r.dados.ativo) aviso(r.dados.message || "O MaestriaTech Chat não está ativo para esta empresa.", "warning");
    else {
        xk = { ativo: true, canais: r.dados.canais || [], modelos: r.dados.modelos || [], carregado: chave };
        aviso(xk.modelos.length ? "" : "Nenhum modelo aprovado ativo no MaestriaTech Chat para este formato (confira o canal e a aprovação do modelo no MaestriaTech Chat).", "warning");
    }
    preencherModelos();
}

/** Opções de modelo e de canal; o modelo/canal gravado que não veio do MaestriaTech Chat continua na lista. */
function preencherModelos() {
    const atual = { id: $("#template_id").val() || (original && original.template_id) || "", nome: (original && original.template_nome) || "" };
    const canalAtual = $("#canal_id").val() || (original && original.canal_id) || "";
    const opcoes = xk.modelos.map((m) => `<option value="${escapar(m.id)}">${escapar(m.nome)}${m.situacao && m.situacao !== "APPROVED" ? ` (${escapar(m.situacao)})` : ""}</option>`);
    if (atual.id && !xk.modelos.some((m) => m.id === atual.id)) {
        opcoes.unshift(`<option value="${escapar(atual.id)}">${escapar(atual.nome || atual.id)}${xk.ativo ? " (não encontrado no MaestriaTech Chat)" : ""}</option>`);
    }
    $("#template_id").html(`<option value="">Escolha o modelo aprovado</option>${opcoes.join("")}`).val(atual.id);
    const canais = xk.canais.map((c) => `<option value="${escapar(c.id)}">${escapar(c.nome)}${c.telefone ? ` · ${escapar(c.telefone)}` : ""}</option>`);
    if (canalAtual && !xk.canais.some((c) => c.id === canalAtual)) canais.unshift(`<option value="${escapar(canalAtual)}">Canal ${escapar(canalAtual.slice(0, 8))}…</option>`);
    $("#canal_id").html(`<option value="">Canal padrão da integração</option>${canais.join("")}`).val(canalAtual);
    mostrarModelo(false);
}

/** Texto do modelo, anexos aceitos e as variáveis (mantendo os valores já preenchidos). */
function mostrarModelo(escolhaNova) {
    const m = modeloEscolhido();
    $("#template_texto").text(m ? (m.texto || "(modelo sem texto)") : ($("#template_id").val() ? "Texto disponível quando o MaestriaTech Chat responder." : "—"));
    if (escolhaNova && m && m.canal) $("#canal_id").val(m.canal);
    // Anexo pelo tipo de arquivo do modelo, como o desktop (localizaTemplate): sem tipo → sem anexo ou boleto; documento → boleto
    const tipo = String((m && m.tipo_arquivo) || "").toUpperCase();
    const aceitaBoleto = !m || ["", "UNDEFINED", "DOCUMENT"].includes(tipo);
    const anexoAtual = $("#anexo").val() || (original && original.anexo) || "SEM_ANEXO";
    $("#anexo").html(`<option value="SEM_ANEXO">Sem anexo</option>${aceitaBoleto ? '<option value="DOCUMENTO_BOLETO">Boleto bancário (PDF)</option>' : ""}`);
    $("#anexo").val(escolhaNova && tipo === "DOCUMENT" ? "DOCUMENTO_BOLETO" : (aceitaBoleto ? anexoAtual : "SEM_ANEXO"));
    $("#ajuda_anexo").text(!m ? "O boleto vai junto só se o modelo aceitar documento."
        : tipo === "DOCUMENT" ? "O modelo é de documento: o boleto em PDF vai como anexo." : aceitaBoleto ? "Escolha se o boleto em PDF vai junto." : `O modelo é de ${tipo.toLowerCase()}: não leva o boleto.`);

    const valores = {};
    $("#tabela_variaveis input").each(function () { valores[$(this).data("id")] = $(this).val(); });
    if (!Object.keys(valores).length && original) original.variaveis.forEach((v) => (valores[v.id] = v.valor));
    const ids = m ? m.parametros : (original && original.variaveis ? original.variaveis.map((v) => v.id) : []);
    const leitura = modo === "view" ? " disabled" : "";
    $("#tabela_variaveis").html(ids.length ? ids.map((id) => `<tr><td>${escapar(id)}</td><td>
        <input type="text" class="form-control form-control-sm" data-id="${escapar(id)}" maxlength="500" value="${escapar(valores[id] ?? "")}" aria-label="Valor da variável ${escapar(id)}"${leitura}></td></tr>`).join("")
        : `<tr><td colspan="2" class="text-muted">${m ? "O modelo não tem variáveis." : "Escolha o modelo."}</td></tr>`);
    agendarPrevia();
}

// ------------------------------------------------------------------------------------------- formato

function aplicarFormato() {
    const f = formato();
    const modelo = ehModelo();
    $("#card_texto").toggleClass("d-none", modelo);
    $("#card_modelo").toggleClass("d-none", !modelo);
    $("#ajuda_formato").text(AJUDA_FORMATO[f] || "");
    $("#titulo_texto").text(f === "EMAIL_HTML" ? "Texto da carta (e-mail)" : "Texto da mensagem (WhatsApp)");
    $("#rotulo_texto").text(f === "EMAIL_HTML" ? "HTML do e-mail" : "Texto");
    $("#ajuda_texto").text(AJUDA_TEXTO[f] || "");
    ultimoCampo = null;
    if (modelo) carregarXkeychat();
    agendarPrevia();
}

/** Caracteres que o desktop não guarda (fora do latin1) e os que ele usa por dentro (¤ e ¥). */
function caracteresInvalidos(texto) {
    return [...new Set(Array.from(String(texto || "")).filter((c) => c.codePointAt(0) > 0xff || c === "¤" || c === "¥"))];
}

function conferirTexto() {
    const ruins = caracteresInvalidos($("#texto").val());
    $("#alerta_texto").toggleClass("d-none", !ruins.length).text(ruins.length ? `O SAX desktop não guarda estes caracteres: ${ruins.join(" ")}. Tire-os antes de salvar.` : "");
}

// ---------------------------------------------------------------------------------------------- prévia

function dadosDoModelo() {
    return {
        descricao: $("#descricao").val().trim(),
        ativo: $("#ativo").is(":checked") ? "S" : "N",
        filial: $("#filial").val(),
        formato: formato(),
        texto: $("#texto").val(),
        template_id: $("#template_id").val() || "",
        template_nome: (modeloEscolhido() || {}).nome || (original && original.template_id === $("#template_id").val() ? original.template_nome : ""),
        canal_id: $("#canal_id").val() || "",
        anexo: $("#anexo").val() || "SEM_ANEXO",
        variaveis: $("#tabela_variaveis input").map(function () { return { id: String($(this).data("id")), valor: $(this).val() }; }).get(),
    };
}

function agendarPrevia() {
    clearTimeout(temporizadorPrevia);
    temporizadorPrevia = setTimeout(atualizarPrevia, 600);
}

async function atualizarPrevia() {
    const d = dadosDoModelo();
    const m = modeloEscolhido();
    if (ehModelo() ? !d.template_id : !d.texto.trim()) {
        $("#previa").html(`<span class="text-muted">${ehModelo() ? "Escolha o modelo para ver a prévia." : "Escreva o texto para ver a prévia."}</span>`);
        return;
    }
    if (ehModelo() && !m) {
        $("#previa").html('<span class="text-muted">A prévia do modelo aprovado precisa do texto dele no MaestriaTech Chat.</span>');
        return;
    }
    let r;
    try {
        const resposta = await fetch(`${api_url}/modelo_carta/previa`, {
            method: "POST", headers, body: JSON.stringify({ ...d, template_texto: m ? m.texto : "" }),
        });
        r = await resposta.json().catch(() => null);
        if (!resposta.ok) throw new Error((r && r.message) || `HTTP ${resposta.status}`);
    } catch (e) {
        $("#previa").html(`<span class="text-danger">Não foi possível montar a prévia: ${escapar(e.message)}</span>`);
        return;
    }
    if (r.formato === "EMAIL_HTML") {
        // E-mail num quadro isolado (sem scripts), como o cliente vê
        const quadro = document.createElement("iframe");
        quadro.className = "mc-previa-email";
        quadro.setAttribute("sandbox", "");
        quadro.setAttribute("title", "Prévia do e-mail");
        quadro.srcdoc = r.html;
        $("#previa").empty().append(quadro);
        return;
    }
    const anexo = ehModelo() && d.anexo === "DOCUMENTO_BOLETO" ? '<div class="mc-anexo"><i class="fas fa-file-pdf text-danger"></i>Boleto 000123.pdf</div><br>' : "";
    $("#previa").html(`<div class="mc-previa-whatsapp">${anexo}<div class="mc-balao">${escapar(r.texto)}</div></div>`);
}

// ------------------------------------------------------------------------------------------- gravação

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const faltando = [];
    const marcar = (seletor, texto) => { $(seletor).addClass("is-invalid"); faltando.push(texto); };
    const d = dadosDoModelo();
    if (!d.descricao) marcar("#descricao", "Descrição");
    if (!d.filial) marcar("#filial", "Empresa");
    if (ehModelo()) {
        if (!d.template_id) marcar("#template_id", "Modelo aprovado do MaestriaTech Chat");
        $("#tabela_variaveis input").each(function () { if (!$(this).val().trim()) marcar(this, `Valor da variável ${$(this).data("id")}`); });
    } else {
        if (!d.texto.trim()) marcar("#texto", d.formato === "EMAIL_HTML" ? "HTML do e-mail" : "Texto da mensagem");
        const ruins = caracteresInvalidos(d.texto);
        if (ruins.length) marcar("#texto", `Tire do texto os caracteres que o SAX desktop não guarda: ${ruins.join(" ")}`);
    }
    if (!faltando.length) return true;
    Swal.fire({ icon: "warning", title: "Revise os campos", html: `<ul class="text-left mb-0">${faltando.map((f) => `<li>${escapar(f)}</li>`).join("")}</ul>` })
        .then(() => $(".is-invalid").first().trigger("focus"));
    return false;
}

/** Modelo em regra de cobrança automática: confirma antes de mudar formato (a regra passa a usar o novo). */
async function confirmarEmUso(d) {
    if (!original || !original.regras || d.formato === original.formato) return true;
    const r = await Swal.fire({
        icon: "warning", title: "Modelo em uso",
        text: `Este modelo está em ${original.regras} regra(s) de cobrança automática. Mudar o formato muda como essas regras enviam (e-mail fica com o SAX desktop; WhatsApp, com o Maestria ERP). Continuar?`,
        showCancelButton: true, confirmButtonText: "Salvar mesmo assim", cancelButtonText: "Revisar",
    });
    return r.isConfirmed;
}

async function salvar() {
    if (!validar()) return;
    const d = dadosDoModelo();
    if (modo === "edit" && !(await confirmarEmUso(d))) return;
    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", `/modelo_carta/${$("#id").val()}`, d)
        : await api_requisicao("POST", "/modelo_carta/", d);
    if (!resultado.ok) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        avisarErroApi(resultado, "Não foi possível salvar o modelo");
        return;
    }
    alterado = false;
    toastr["success"](modo === "edit" ? "Modelo atualizado." : "Modelo cadastrado.", "Sucesso");
    setTimeout(voltar, 600);
}

// ----------------------------------------------------------------------------------------------- carga

async function carregarEmpresas() {
    const r = await api_get("/empresa/", { situacao: "A", limit: 100, offset: 0 }).catch(() => null);
    const lista = r && Array.isArray(r.data) ? r.data : (Array.isArray(r) ? r : []);
    $("#filial").append(lista.map((e) => `<option value="${e.codigo}">${escapar(`${e.codigo} - ${e.nome_fantasia || e.nome_reduz || e.razao_social || ""}`)}</option>`).join(""));
    if (lista.length === 1 && modo === "create") $("#filial").val(String(lista[0].codigo));
}

function usoTexto(m) {
    const usos = m.usos_texto || [];
    return usos.length
        ? `<ul class="mb-1">${usos.map((u) => `<li>${escapar(u)}</li>`).join("")}</ul><p class="ajuda mb-0">Modelo em uso não pode ser excluído. Para deixar de usar, desligue "Modelo ativo": ele some da escolha nas regras de cobrança automática e no envio de cobranças, e o que já foi enviado continua com ele.</p>`
        : "Nenhuma regra de cobrança automática usa este modelo e ele ainda não foi enviado.";
}

async function carregar(id, copia) {
    const r = await api_requisicao("GET", `/modelo_carta/${id}`);
    if (!r.ok || !r.dados || !r.dados.descricao) {
        await Swal.fire({ icon: "error", title: "Modelo não encontrado", text: r.mensagem || "" });
        voltar();
        return false;
    }
    const m = r.dados;
    original = copia ? { ...m, regras: 0 } : m;
    if (!$(`#filial option[value="${m.filial}"]`).length) $("#filial").append(`<option value="${m.filial}">${escapar(`${m.filial} - ${m.empresa_nome || ""}`)}</option>`);
    $("#descricao").val(copia ? `${m.descricao} (cópia)`.slice(0, 100) : m.descricao);
    // A cópia começa ativa
    $("#ativo").prop("checked", copia || m.ativo !== false);
    $("#filial").val(String(m.filial));
    $("#formato").val(m.formato);
    $("#texto").val(m.texto || "");
    if (m.modelo_aprovado) {
        $("#template_id").html(`<option value="${escapar(m.template_id)}">${escapar(m.template_nome || m.template_id)}</option>`).val(m.template_id);
        if (m.canal_id) $("#canal_id").append(`<option value="${escapar(m.canal_id)}">Canal ${escapar(m.canal_id.slice(0, 8))}…</option>`).val(m.canal_id);
        $("#anexo").val(m.anexo);
    }
    if (!copia) $("#uso_modelo").html(usoTexto(m));
    return true;
}

export function iniciarFormulario(modoTela) {
    modo = modoTela;
    $(async function () {
        await Promise.all([carregarEmpresas(), carregarVariaveis()]);
        const copiar = $(".tela").data("copiar");
        if (modo !== "create") {
            if (!(await carregar($("#id").val(), false))) return;
            iniciarHistorico({ tabela: "configuracao_carta_cobranca", registroId: $("#id").val() });
        } else if (copiar) {
            if (!(await carregar(copiar, true))) return;
        }
        aplicarFormato();
        conferirTexto();

        $("#btn_previa").on("click", atualizarPrevia);
        if (modo === "view") return;

        $("#form-modelo, #ativo").on("input change", () => (alterado = true));
        $("#formato").on("change", aplicarFormato);
        $("#filial").on("change", () => { if (ehModelo()) carregarXkeychat(); agendarPrevia(); });
        $("#template_id").on("change", () => mostrarModelo(true));
        $("#anexo, #canal_id").on("change", agendarPrevia);
        $("#btn_atualizar_modelos").on("click", () => carregarXkeychat(true));
        $("#texto").on("input", () => { conferirTexto(); agendarPrevia(); });
        $("#tabela_variaveis").on("input", "input", agendarPrevia);
        // O painel insere no último campo em edição (texto ou valor de variável do modelo)
        $("#texto").on("focus", function () { ultimoCampo = this; });
        $("#tabela_variaveis").on("focus", "input", function () { ultimoCampo = this; });
        $("#painel_variaveis").on("mousedown", ".mc-var", (e) => e.preventDefault());
        $("#painel_variaveis").on("click", ".mc-var", function () { inserirVariavel(String($(this).data("variavel")), $(this).data("laco") === 1); });
        $("#btn_salvar").on("click", salvar);
        $("#form-modelo").on("keydown", "input", (e) => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            salvar();
        });
        $(window).on("beforeunload", (e) => {
            if (!alterado) return undefined;
            e.preventDefault();
            return "";
        });
        if (modo === "create") $("#descricao").trigger("focus");
    });
}
