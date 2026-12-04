import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { escapar, moeda } from "./listagem.js";

/*
 * Ações sobre os títulos marcados em Recebimentos > Cobranças (desktop: botões da tela ImprimeDuplicatas):
 * carta de cobrança e boleto por e-mail/WhatsApp (API /cobranca/carta/* e /cobranca/boleto/enviar), 2ª via do boleto,
 * duplicata e recibo em PDF (front: financial/collections/*) e alterar o tipo de recebimento (113.02).
 */

const base = () => window.base_url || "";
const lista = (itens) => `<ul class="text-left small mb-0 pl-3" style="max-height:40vh;overflow:auto">${itens.map((i) => `<li>${i}</li>`).join("")}</ul>`;

function semPermissao(acao) {
    const aviso = avisoPermissao(acao);
    if (!aviso) return false;
    Swal.fire({ icon: "warning", title: "Acesso Negado", html: aviso });
    return true;
}

/** Empresa dos títulos marcados (os modelos de carta e os tipos de recebimento são por empresa). */
function empresaUnica(titulos) {
    const empresas = [...new Set(titulos.map((t) => (t.filial && typeof t.filial === "object" ? t.filial.codigo : t.filial)))];
    if (empresas.length > 1) {
        Swal.fire({ icon: "info", title: "Títulos de empresas diferentes", html: `Os títulos marcados são das empresas ${empresas.join(", ")}. Os modelos de carta e os tipos de recebimento são de cada empresa: filtre uma empresa e marque os títulos dela.` });
        return null;
    }
    return empresas[0];
}

/** POST para o front (PDF em outra aba); erro em texto vira um aviso na tela. */
async function abrirPdf(rota, campos) {
    const aba = window.open("", "_blank");
    if (aba) aba.document.write('<p style="font-family:sans-serif;padding:20px">Gerando o PDF...</p>');
    const corpo = new FormData();
    Object.entries(campos).forEach(([k, v]) => corpo.append(k, v));
    try {
        const resposta = await fetch(`${base()}/financial/collections/${rota}`, { method: "POST", body: corpo, credentials: "same-origin" });
        const tipo = resposta.headers.get("Content-Type") || "";
        if (resposta.ok && tipo.includes("pdf")) {
            const url = URL.createObjectURL(await resposta.blob());
            if (aba) aba.location.href = url; else window.open(url, "_blank");
            return true;
        }
        if (aba) aba.close();
        const texto = await resposta.text();
        const [mensagem, ...detalhes] = texto.split("\n\n- ");
        Swal.fire({ icon: "warning", title: "PDF não gerado", html: `<p>${escapar(mensagem)}</p>${detalhes.length ? lista(detalhes.join("\n- ").split("\n- ").map(escapar)) : ""}` });
    } catch (erro) {
        if (aba) aba.close();
        Swal.fire({ icon: "error", title: "PDF não gerado", text: "Não foi possível falar com o servidor. Tente novamente." });
    }
    return false;
}

/** Resultado de um envio em lote: enviados e os que falharam com o motivo. */
function mostrarResultado(r, objeto) {
    const d = r.dados || {};
    const falhas = Array.isArray(d.falhas) ? d.falhas : [];
    const enviados = Array.isArray(d.enviados) ? d.enviados : [];
    if (!r.ok && !falhas.length) return avisarErroApi(r, `Não foi possível enviar ${objeto}`);
    Swal.fire({
        icon: falhas.length ? (enviados.length ? "warning" : "error") : "success",
        title: d.message || "Envio concluído",
        html: (enviados.length ? `<p class="mb-1 text-left"><b>${d.xkeychat ? "Na fila do MaestriaTech Chat" : "Enviados"}</b></p>${lista(enviados.map((e) => `${escapar(e.titulo)} → ${escapar(e.para)}`))}` : "")
            + (falhas.length ? `<p class="mb-1 mt-2 text-left"><b>Não enviados</b></p>${lista(falhas.map((f) => `${f.bloqueado ? '<i class="fas fa-ban text-danger mr-1" title="Não recebe WhatsApp"></i>' : ""}${escapar(f.titulo)}: ${escapar(f.motivo)}`))}` : "")
            + (d.xkeychat && enviados.length ? `<p class="small text-muted text-left mt-2 mb-0">A situação de cada mensagem (enviada, entregue, lida ou com falha) fica em <a href="${window.base_url || ""}/param/integracoes/xkeychat/envios" target="_blank" rel="noopener">Integrações &gt; Envios do MaestriaTech Chat</a>.</p>` : ""),
        width: 720,
    });
}

async function carregarCartas(filial) {
    const r = await api_requisicao("GET", `/cobranca/cartas?filial=${encodeURIComponent(filial)}`);
    if (!r.ok) { avisarErroApi(r, "Não foi possível carregar os modelos de carta"); return null; }
    return r.dados;
}

function opcoesCartas(modelos, canal, { opcional = false } = {}) {
    const validos = modelos.filter((m) => m.disponivel_web && (canal === "whatsapp" ? m.whatsapp : !m.modelo_aprovado));
    return (opcional ? '<option value="">Sem modelo (texto padrão)</option>' : "")
        + validos.map((m) => `<option value="${m.id}">${escapar(m.descricao)} · ${escapar(m.formato_nome)}</option>`).join("")
        + modelos.filter((m) => !validos.includes(m)).map((m) => `<option value="" disabled>${escapar(m.descricao)} · ${escapar(m.formato_nome)}${m.vazio ? " (vazio)" : canal === "whatsapp" && m.formato === "EMAIL_HTML" ? " (só e-mail)" : m.modelo_aprovado ? " (só WhatsApp)" : " (só no desktop)"}</option>`).join("");
}

function htmlCanal(whatsapp) {
    return `<div class="btn-group btn-group-toggle d-flex mb-3" data-toggle="buttons">
        <label class="btn btn-outline-primary active flex-fill"><input type="radio" name="canal_envio" value="email" checked> <i class="fas fa-envelope mr-1"></i>E-mail</label>
        <label class="btn btn-outline-primary flex-fill${whatsapp ? "" : " disabled"}" title="${whatsapp ? "Pelo MaestriaTech Chat da empresa" : "O MaestriaTech Chat não está ativo para esta empresa (Parâmetros > Integrações > MaestriaTech Chat)"}"><input type="radio" name="canal_envio" value="whatsapp"${whatsapp ? "" : " disabled"}> <i class="fab fa-whatsapp mr-1"></i>WhatsApp</label>
    </div>`;
}

/** Carta de cobrança: modelo, canal, prévia e envio. */
async function carta(titulos, aoConcluir) {
    const filial = empresaUnica(titulos);
    if (filial === null) return;
    const c = await carregarCartas(filial);
    if (!c) return;
    if (!c.data.some((m) => m.disponivel_web)) {
        return Swal.fire({ icon: "info", title: "Nenhum modelo de carta", html: `A empresa ${filial} não tem modelo de carta de cobrança de e-mail ou de WhatsApp preenchido. Cadastre um em <a href="${window.base_url || ""}/financial/collection_letters">Financeiro &gt; Modelos de carta de cobrança</a>.` });
    }
    const montar = () => {
        const canal = $("input[name=canal_envio]:checked").val();
        $("#carta_modelo").html(opcoesCartas(c.data, canal));
        $("#carta_previa").html('<p class="text-muted small mb-0">Escolha o modelo para ver a carta do primeiro título.</p>');
    };
    const previa = async () => {
        const id = $("#carta_modelo").val();
        if (!id) return;
        $("#carta_previa").html('<div class="text-muted small"><span class="spinner-border spinner-border-sm mr-2"></span>Montando a carta...</div>');
        const r = await api_requisicao("POST", "/cobranca/carta/previa", { codigos: titulos.slice(0, 1).map((t) => t.codigo), carta: Number(id) });
        if (!r.ok) return $("#carta_previa").html(`<p class="text-danger small mb-0">${escapar(r.mensagem || "Não foi possível montar a carta.")}</p>`);
        const p = r.dados.data[0];
        const destino = $("input[name=canal_envio]:checked").val() === "whatsapp" ? (p.nao_receber_whatsapp ? "não recebe WhatsApp (cadastro do cliente)" : (p.celular || "sem celular")) : (p.email || "sem e-mail");
        $("#carta_previa").html(`<p class="small text-muted mb-1">${escapar(p.titulo)} · ${escapar(p.cliente)} · para: ${escapar(destino)}</p><iframe sandbox="" title="Prévia da carta"></iframe>`);
        $("#carta_previa iframe")[0].srcdoc = p.html;
    };
    const resultado = await Swal.fire({
        title: `Carta de cobrança (${titulos.length})`,
        width: 820,
        html: `${htmlCanal(c.whatsapp)}
            <div class="form-group text-left"><label for="carta_modelo" class="obrigatorio">Modelo de carta</label><select id="carta_modelo" class="form-control"></select>
            <p class="ajuda small mt-1 mb-0">Uma carta por título, para o e-mail de cobrança do cliente (ou o principal) ou para o celular. Limite por envio: ${c.limite} títulos.</p></div>
            <div class="previa-carta" id="carta_previa"></div>`,
        showCancelButton: true, confirmButtonText: "Enviar", cancelButtonText: "Cancelar",
        didOpen: () => {
            montar();
            $("input[name=canal_envio]").on("change", () => { montar(); });
            $("#carta_modelo").on("change", previa);
            previa();
        },
        preConfirm: () => {
            const id = $("#carta_modelo").val();
            if (!id) { Swal.showValidationMessage("Escolha o modelo de carta."); return false; }
            return { carta: Number(id), canal: $("input[name=canal_envio]:checked").val() };
        },
    });
    if (!resultado.isConfirmed) return;
    const r = await api_requisicao("POST", "/cobranca/carta/enviar", { codigos: titulos.map((t) => t.codigo), ...resultado.value });
    mostrarResultado(r, "a carta de cobrança");
    if (r.ok) aoConcluir();
}

/** 2ª via do boleto por e-mail ou WhatsApp, com o texto de um modelo de carta (opcional). */
async function enviarBoleto(titulos, aoConcluir) {
    const filial = empresaUnica(titulos);
    if (filial === null) return;
    const c = await carregarCartas(filial);
    if (!c) return;
    const resultado = await Swal.fire({
        title: `Enviar boleto (${titulos.length})`,
        width: 640,
        html: `${htmlCanal(c.whatsapp)}
            <div class="form-group text-left"><label for="boleto_modelo">Texto da mensagem</label><select id="boleto_modelo" class="form-control"></select>
            <p class="ajuda small mt-1 mb-0">Vai a 2ª via do boleto em PDF (boleto já gerado pelo SAX desktop), um envio por título. Sem modelo, a mensagem leva documento, valor, vencimento e a linha digitável.</p></div>`,
        showCancelButton: true, confirmButtonText: "Enviar", cancelButtonText: "Cancelar",
        didOpen: () => {
            const montar = () => $("#boleto_modelo").html(opcoesCartas(c.data, $("input[name=canal_envio]:checked").val(), { opcional: true }));
            montar();
            $("input[name=canal_envio]").on("change", montar);
        },
        preConfirm: () => ({ canal: $("input[name=canal_envio]:checked").val(), carta: Number($("#boleto_modelo").val()) || 0 }),
    });
    if (!resultado.isConfirmed) return;
    if (resultado.value.canal === "email" && semPermissao("email-boleto")) return;
    const r = await api_requisicao("POST", "/cobranca/boleto/enviar", { codigos: titulos.map((t) => t.codigo), ...resultado.value });
    mostrarResultado(r, "o boleto");
    if (r.ok) aoConcluir();
}

/*
 * Cabeçalho da duplicata (desktop: F4 "Cabeçalho..."): troca os dados do emitente só na impressão, sem gravar no
 * cadastro da empresa. Fica lembrado enquanto a aba estiver aberta (sessionStorage), como a tela do desktop aberta.
 */
const CHAVE_CABECALHO = "cobrancas_cabecalho_duplicata";
const CAMPOS_CABECALHO = [
    ["razao_social", "Razão social", 100, "col-12"], ["cnpj", "CNPJ/CPF", 20, "col-6"], ["inscricao", "Inscrição estadual", 20, "col-6"],
    ["endereco", "Endereço", 150, "col-12"], ["bairro", "Bairro", 60, "col-6"], ["cidade", "Cidade", 60, "col-6"],
    ["estado", "UF", 2, "col-3"], ["cep", "CEP", 10, "col-4"], ["telefone", "Telefone", 20, "col-5"],
];

function cabecalhoGuardado() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE_CABECALHO) || "null"); } catch (e) { return null; }
}

function guardarCabecalho(c) {
    try { if (c) sessionStorage.setItem(CHAVE_CABECALHO, JSON.stringify(c)); else sessionStorage.removeItem(CHAVE_CABECALHO); } catch (e) { /* sem armazenamento: vale só nesta impressão */ }
}

const filialDe = (t) => (t.filial && typeof t.filial === "object" ? t.filial.codigo : t.filial);

async function preencherCabecalhoDaEmpresa(filial) {
    const r = await api_requisicao("GET", `/cobranca/cabecalho?filial=${encodeURIComponent(filial)}`);
    if (!r.ok) {
        $("#dup_cab_aviso").text((r.dados && r.dados.message) || "Não foi possível ler os dados da empresa.").show();
        return;
    }
    $("#dup_cab_aviso").hide();
    CAMPOS_CABECALHO.forEach(([campo]) => $(`#dup_cab_${campo}`).val(r.dados.data[campo] || ""));
}

async function duplicata(titulos, aoConcluir) {
    const guardado = cabecalhoGuardado();
    const filial = filialDe(titulos[0]);
    const campos = CAMPOS_CABECALHO.map(([campo, rotulo, max, col]) => `<div class="${col} form-group mb-2"><label for="dup_cab_${campo}" class="small mb-0${campo === "razao_social" ? " obrigatorio" : ""}">${rotulo}</label>
        <input type="text" id="dup_cab_${campo}" class="form-control form-control-sm" maxlength="${max}" value="${escapar((guardado && guardado[campo]) || "")}"></div>`).join("");
    const resultado = await Swal.fire({
        title: `Duplicata (${titulos.length})`,
        width: 640,
        html: `<div class="text-left">
            <div class="custom-control custom-radio mb-1"><input type="radio" id="dup_uma" name="dup_modo" value="1" class="custom-control-input" checked><label class="custom-control-label" for="dup_uma">Uma por título (duas por página)</label></div>
            <div class="custom-control custom-radio mb-1"><input type="radio" id="dup_duas" name="dup_modo" value="2" class="custom-control-input"><label class="custom-control-label" for="dup_duas">Duas vias de cada título</label></div>
            <div class="custom-control custom-radio"><input type="radio" id="dup_agrupar" name="dup_modo" value="agrupar" class="custom-control-input"><label class="custom-control-label" for="dup_agrupar">Agrupada: uma duplicata com a soma (mesmo cliente e vencimento)</label></div>
            <p class="ajuda small mt-2 mb-2">Os títulos ficam marcados como "duplicata impressa". A agrupada não altera os títulos.</p>
            <div class="custom-control custom-switch mb-2"><input type="checkbox" id="dup_cab_usar" class="custom-control-input"${guardado ? " checked" : ""}><label class="custom-control-label" for="dup_cab_usar">Usar outro cabeçalho (emitente) nesta impressão</label></div>
            <div id="dup_cab" style="${guardado ? "" : "display:none"}">
                <p class="ajuda small mb-2">Os dados abaixo saem como emitente em todas as duplicatas. Nada é gravado no cadastro da empresa. <a href="#" id="dup_cab_empresa">Preencher com a empresa do título</a></p>
                <div class="alert alert-warning small py-1 mb-2" id="dup_cab_aviso" style="display:none"></div>
                <div class="row">${campos}</div>
            </div></div>`,
        showCancelButton: true, confirmButtonText: "Gerar PDF", cancelButtonText: "Cancelar",
        didOpen: () => {
            $("#dup_cab_usar").on("change", async function () {
                $("#dup_cab").toggle(this.checked);
                if (this.checked && !$("#dup_cab_razao_social").val()) await preencherCabecalhoDaEmpresa(filial);
            });
            $("#dup_cab_empresa").on("click", (e) => { e.preventDefault(); preencherCabecalhoDaEmpresa(filial); });
        },
        preConfirm: () => {
            const modo = $("input[name=dup_modo]:checked").val();
            if (!$("#dup_cab_usar").is(":checked")) return { modo, cabecalho: null };
            const cabecalho = Object.fromEntries(CAMPOS_CABECALHO.map(([campo]) => [campo, String($(`#dup_cab_${campo}`).val() || "").trim()]));
            cabecalho.estado = cabecalho.estado.toUpperCase();
            if (!cabecalho.razao_social) { Swal.showValidationMessage("Informe a razão social do cabeçalho ou desligue o cabeçalho."); return false; }
            return { modo, cabecalho };
        },
    });
    if (!resultado.isConfirmed) return;
    const { modo, cabecalho } = resultado.value;
    guardarCabecalho(cabecalho);
    const envio = { codigos: titulos.map((t) => t.codigo).join(","), vias: modo === "2" ? "2" : "1", agrupar: modo === "agrupar" ? "S" : "N" };
    if (cabecalho) envio.cabecalho = JSON.stringify(cabecalho);
    if (await abrirPdf("duplicata", envio)) aoConcluir();
}

async function alterarTipo(titulos, aoConcluir) {
    if (semPermissao("alterar-tipo")) return;
    const filial = empresaUnica(titulos);
    if (filial === null) return;
    const r = await api_requisicao("GET", `/cobranca/tipos_recebimento?filial=${encodeURIComponent(filial)}`);
    if (!r.ok) return avisarErroApi(r, "Não foi possível carregar os tipos de recebimento");
    const opcoes = r.dados.data.map((t) => `<option value="${t.codigo}">${t.codigo} - ${escapar(t.nome)}${t.banco ? ` (banco ${escapar(t.banco)})` : ""}</option>`).join("");
    const total = titulos.reduce((s, t) => s + (Number(t.valor) || 0), 0);
    const resultado = await Swal.fire({
        title: "Alterar tipo de recebimento",
        html: `<p class="small">${titulos.length} ${titulos.length === 1 ? "título" : "títulos"} · ${moeda(total)}</p>
            <div class="form-group text-left"><label for="novo_tipo" class="obrigatorio">Novo tipo de recebimento</label><select id="novo_tipo" class="form-control"><option value="">Escolha...</option>${opcoes}</select>
            <p class="ajuda small mt-1 mb-0">Só títulos em aberto. O acréscimo do título passa a ser o do tipo novo. Título com bloqueto não pode ficar com o mesmo nosso número de outro título do mesmo banco.</p></div>`,
        showCancelButton: true, confirmButtonText: "Alterar", cancelButtonText: "Cancelar",
        preConfirm: () => { const v = $("#novo_tipo").val(); if (!v) { Swal.showValidationMessage("Escolha o tipo de recebimento."); return false; } return Number(v); },
    });
    if (!resultado.isConfirmed) return;
    const g = await api_requisicao("PUT", "/cobranca/tipo_recebimento", { codigos: titulos.map((t) => t.codigo), tipo_recebimento: resultado.value });
    if (!g.ok) {
        const erros = g.dados && Array.isArray(g.dados.erros) ? g.dados.erros : [];
        if (erros.length) return Swal.fire({ icon: "warning", title: g.mensagem || "Nenhum título foi alterado", html: lista(erros.map(escapar)), width: 680 });
        return avisarErroApi(g, "Não foi possível alterar o tipo de recebimento");
    }
    toastr["success"](g.mensagem || "Tipo de recebimento alterado.");
    aoConcluir();
}

/** Executa a ação do botão da barra para os títulos marcados (objetos da grade). */
export async function executarAcao(acao, titulos, aoConcluir) {
    if (!titulos.length) return toastr["info"]("Marque na primeira coluna os títulos.");
    const codigos = titulos.map((t) => t.codigo).join(",");
    switch (acao) {
        case "carta": return carta(titulos, aoConcluir);
        case "enviar-boleto": return enviarBoleto(titulos, aoConcluir);
        case "boleto": if (await abrirPdf("boleto", { codigos })) aoConcluir(); return null;
        case "duplicata": return duplicata(titulos, aoConcluir);
        case "recibo": return abrirPdf("recibo", { codigos });
        case "alterar-tipo": return alterarTipo(titulos, aoConcluir);
        default: return null;
    }
}
