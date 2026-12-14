import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { configBuscaColaborador, textoColaborador } from "../../../helpers/buscas/colaborador.js";
import { configBuscaLead, textoLead } from "../../../helpers/buscas/lead.js";
import { buscarLocalidade } from "../../../helpers/buscas/localidade.js";
import { escapar, dataBr } from "../../../helpers/acoes_registro.js";
import { itensMenu, ligarAcoesLead, cartaoNota, novaNota, definirOpcoes } from "../utils/acoes.js";
import { carregarCartao as carregarCompromissos } from "../utils/compromissos.js";
import {
    rota, hoje, somarDias, dataValida, digitos, limparDoc, textoValido, mascararDoc, mascararTelefone, cpfValido, cnpjValido, tipoPessoa,
    codigoFase, faseEncerra, nomeOpcao, codigoOpcao, convertido, seloConvertido, seloVencido, seloDuplicado, seloProbabilidade, seloRetorno,
} from "../utils/comum.js";

/*
 * Cadastro do lead do CRM (criar, editar e visualizar), no padrão de Fornecedores: dados do lead (nome, tipo de pessoa,
 * CPF/CNPJ, e-mail, nascimento, evento, estratégia e fase, situação, probabilidade, vencimento, vendedor, operador,
 * captador, indicado por, observação), telefones, endereço, eventos adicionais, notas, tarefas e histórico. Regras (a
 * API confere de novo, decisões 6, 8 e 17 de ../api/docs/crm/01_leads_levantamento.md):
 *   - nome, evento, estratégia, fase (da estratégia) e vencimento obrigatórios; vencimento padrão hoje + "Dias até o
 *     vencimento do lead" dos parâmetros do CRM;
 *   - lead convertido em cliente não troca de estratégia nem de fase;
 *   - ao gravar um lead novo ou mudar e-mail, CPF/CNPJ ou telefone: aviso de leads parecidos (não bloqueia; "Gravar
 *     mesmo assim" marca o lead como possível duplicado do primeiro);
 *   - CEP só preenche os campos vazios (o botão de busca substitui); textos sem forçar maiúsculas.
 */

let alterado = false;
let opcoes = null;
let registro = null;
let contatos = [];
let eventos = [];
const id = () => $("#id").val();
const pessoa = () => ($("#tipo_j").is(":checked") ? "J" : "F");

function definir(campo, valor, texto) {
    $("#" + campo).val(valor || "");
    $("#" + campo + "_texto").val(valor ? texto : "").removeClass("is-invalid");
}
const nomeDe = (codigo, nome) => (Number(codigo) ? `${codigo} - ${textoValido(nome) || ""}` : "");

/* ---------- listas ---------- */

const estrategiaAtual = () => (opcoes.estrategias || []).find((e) => Number(codigoOpcao(e)) === Number($("#estrategia").val()));

function preencherEstrategias(atual = null) {
    const $e = $("#estrategia").empty().append(new Option("Selecione", ""));
    (opcoes.estrategias || []).forEach((e) => $e.append(new Option(nomeOpcao(e), codigoOpcao(e))));
    if (atual && !(opcoes.estrategias || []).some((e) => Number(codigoOpcao(e)) === Number(atual))) {
        // Estratégia de empresa não liberada ou excluída: continua visível
        $e.append(new Option((registro && textoValido(registro.estrategia_nome)) || `Estratégia ${atual}`, atual));
    }
    $e.val(atual ? String(atual) : "");
}

function fasesAtuais() {
    const e = estrategiaAtual();
    return e ? e.fases || [] : (registro && registro.fases) || [];
}

function preencherFases(atual = null) {
    const fases = fasesAtuais();
    const $f = $("#fase").empty();
    if (!$("#estrategia").val()) $f.append(new Option("Escolha a estratégia", ""));
    else if (!fases.length) $f.append(new Option("A estratégia não tem fases", ""));
    fases.forEach((f, i) => $f.append(new Option(`${i + 1}. ${f.descricao}${faseEncerra(f) ? " (encerra)" : ""}`, codigoFase(f))));
    if (atual && !fases.some((f) => codigoFase(f) === Number(atual)) && registro) {
        $f.append(new Option(textoValido(registro.fase_nome) || `Fase ${atual}`, atual));
    }
    $f.val(atual ? String(atual) : fases.length ? String(codigoFase(fases[0])) : "");
    avisarFaseEncerra();
}

function avisarFaseEncerra() {
    const f = fasesAtuais().find((x) => codigoFase(x) === Number($("#fase").val()));
    const mudou = !registro || Number($("#fase").val()) !== Number(registro.fase);
    $("#fase_encerra").toggleClass("d-none", !(f && faseEncerra(f) && mudou));
}

function preencherEventos(atual = null) {
    const $e = $("#evento").empty().append(new Option("Selecione", ""));
    const $a = $("#evento_adicional").empty().append(new Option("Escolha o evento", ""));
    (opcoes.eventos || []).forEach((e) => {
        $e.append(new Option(nomeOpcao(e), codigoOpcao(e)));
        $a.append(new Option(nomeOpcao(e), codigoOpcao(e)));
    });
    if (atual && !(opcoes.eventos || []).some((e) => Number(codigoOpcao(e)) === Number(atual))) {
        $e.append(new Option((registro && textoValido(registro.evento_nome)) || `Evento ${atual}`, atual));
    }
    $e.val(atual ? String(atual) : "");
    mostrarMidia();
}

/** Mídia do evento escolhido (cada evento pertence a uma mídia). */
function mostrarMidia() {
    const e = (opcoes.eventos || []).find((x) => Number(codigoOpcao(x)) === Number($("#evento").val()));
    const midia = e ? textoValido(e.midia_nome ?? (e.midia && typeof e.midia === "object" ? e.midia.descricao ?? e.midia.nome : "")) : "";
    $("#evento_midia").text(midia ? `Mídia: ${midia}` : "Onde o lead surgiu (feira, anúncio, site...).");
}

function preencherSituacoes(atual = null) {
    const $s = $("#situacao").empty().append(new Option("Sem situação", ""));
    (opcoes.situacoes || []).forEach((s) => $s.append(new Option(nomeOpcao(s), codigoOpcao(s))));
    if (atual && !(opcoes.situacoes || []).some((s) => Number(codigoOpcao(s)) === Number(atual))) {
        $s.append(new Option((registro && textoValido(registro.situacao_nome)) || `Situação ${atual}`, atual));
    }
    $s.val(atual ? String(atual) : "");
}

/* ---------- documento ---------- */

function aplicarTipo() {
    const pf = pessoa() === "F";
    $(".rotulo-pf").toggleClass("d-none", !pf);
    $(".rotulo-pj").toggleClass("d-none", pf);
    $("#cpf_cnpj").attr("maxlength", pf ? 14 : 18).val(mascararDoc($("#cpf_cnpj").val(), pessoa()));
}

function conferirDocumento() {
    const d = limparDoc($("#cpf_cnpj").val());
    $("#cpf_cnpj_alerta").attr("class", "campo-alerta").text("");
    if (!d) return true;
    const valido = pessoa() === "F" ? cpfValido(d) : cnpjValido(d);
    if (!valido) $("#cpf_cnpj_alerta").attr("class", "campo-alerta text-danger").text(`${pessoa() === "F" ? "CPF" : "CNPJ"} inválido. Confira os números digitados.`);
    return valido;
}

/* ---------- contatos (telefones) ---------- */

function tiposContato() {
    const lista = (opcoes.tipos_contato || []).map((t) => (typeof t === "string" ? { valor: t, texto: t } : { valor: t.valor ?? t.codigo, texto: t.texto ?? t.descricao ?? t.valor, leitura: t.somente_leitura || t.leitura }));
    return lista.length ? lista : ["CELULAR", "COMERCIAL", "RESIDENCIAL"].map((t) => ({ valor: t, texto: t }));
}
const rotuloTipo = (t) => { const s = String(t || "").toLowerCase(); return s ? s.charAt(0).toUpperCase() + s.slice(1) : ""; };

function desenharContatos(leitura) {
    const tipos = tiposContato();
    const somenteLeitura = (c) => /^INDICA/i.test(String(c.tipo || "")) || tipos.some((t) => t.valor === c.tipo && t.leitura);
    $("#tabela_contatos tbody").html(contatos.map((c, i) => {
        const travado = leitura || somenteLeitura(c);
        const opcoesTipo = [...tipos.filter((t) => !/^INDICA/i.test(t.valor) && !t.leitura), ...(tipos.some((t) => t.valor === c.tipo) || !c.tipo ? [] : [{ valor: c.tipo, texto: c.tipo }])];
        const tipo = travado
            ? `<span>${escapar(rotuloTipo(c.tipo) || "—")}</span>`
            : `<select class="form-control form-control-sm ct-campo" data-i="${i}" data-campo="tipo">${opcoesTipo.map((t) => `<option value="${escapar(t.valor)}" ${t.valor === c.tipo ? "selected" : ""}>${escapar(rotuloTipo(t.texto))}</option>`).join("")}</select>`;
        const zap = digitos(c.telefone).length >= 10 ? ` <a href="https://wa.me/55${digitos(c.telefone)}" target="_blank" rel="noopener" class="text-success ml-1" title="Conversar no WhatsApp"><i class="fab fa-whatsapp"></i></a>` : "";
        return `<tr>
            <td data-rotulo="Tipo">${tipo}</td>
            <td data-rotulo="Telefone">${travado
                ? `<a href="tel:${escapar(digitos(c.telefone))}">${escapar(c.telefone)}</a>${zap}`
                : `<input type="tel" class="form-control form-control-sm ct-campo ct-telefone" data-i="${i}" data-campo="telefone" value="${escapar(c.telefone)}" maxlength="20">`}</td>
            <td data-rotulo="Observação" class="item-nome">${travado ? escapar(c.observacao || "") : `<input type="text" class="form-control form-control-sm ct-campo" data-i="${i}" data-campo="observacao" value="${escapar(c.observacao || "")}" maxlength="100">`}</td>
            <td class="text-right item-remover">${leitura ? "" : `<button type="button" class="btn btn-sm btn-light border ct-remover" data-i="${i}" title="Remover este telefone"><i class="fas fa-trash-alt"></i></button>`}</td>
        </tr>`;
    }).join(""));
    $("#tabela_contatos").toggleClass("d-none", !contatos.length);
    $("#contatos_vazio").toggleClass("d-none", !!contatos.length);
}

/* ---------- eventos adicionais ---------- */

function desenharEventos(leitura) {
    $("#resumo_eventos").text(eventos.length ? `(${eventos.length})` : "");
    $("#lista_eventos").html(eventos.map((e, i) => {
        const nome = textoValido(e.descricao) || nomeOpcao((opcoes.eventos || []).find((x) => Number(codigoOpcao(x)) === Number(e.evento)) || {}) || `Evento ${e.evento}`;
        return `<div class="d-flex justify-content-between align-items-center border-bottom py-2" style="gap:.5rem">
            <span><span class="grid-titulo">${escapar(nome)}</span>${dataValida(e.data) ? `<span class="grid-subtitulo d-block">${dataBr(e.data)}</span>` : ""}</span>
            ${leitura ? "" : `<button type="button" class="btn btn-sm btn-light border ev-remover" data-i="${i}" title="Remover este evento"><i class="fas fa-trash-alt"></i></button>`}
        </div>`;
    }).join("") || '<p class="text-muted mb-0">Nenhum evento adicional.</p>');
    if (eventos.length) $("#secao_eventos").addClass("show");
}

/* ---------- registro ---------- */

function avisos(r) {
    const selos = [seloProbabilidade(r.probabilidade), seloConvertido(r), seloVencido(r), seloDuplicado(r)].filter((s) => s && !s.includes("grid-subtitulo")).join(" ");
    $("#selos_lead").html(selos);
    if (convertido(r)) {
        const cliente = r.cliente && (r.cliente.id || r.cliente.codigo);
        const ops = r.oportunidades || [];
        const linkOps = ops.map((o) => `<a href="${window.base_url}/crm/oportunidades/view/${encodeURIComponent(o.id ?? o.codigo)}">nº ${escapar(o.id ?? o.codigo)}</a>`).join(", ");
        $("#aviso_convertido").removeClass("d-none").html(`<i class="fas fa-user-check mr-1"></i>Lead convertido em cliente${cliente
            ? `: <a href="${window.base_url}/general/clients/view/${encodeURIComponent(cliente)}">${escapar(`${cliente} - ${textoValido(r.cliente.nome)}`)}</a>` : ""}${dataValida(r.data_conversao) ? ` em ${dataBr(r.data_conversao)}` : ""}.
            ${ops.length ? ` Oportunidades: ${linkOps}.` : cliente ? ` <a href="${window.base_url}/crm/oportunidades/create?lead=${encodeURIComponent(r.codigo)}">Criar a oportunidade</a>.` : ""}
            <span class="d-block small mt-1">A estratégia e a fase não mudam mais.</span>`);
    }
    if (Number(r.duplicado_de) > 0) {
        $("#aviso_duplicado").removeClass("d-none").html(`<i class="fas fa-clone mr-1"></i>Gravado como possível duplicado do <a href="${rota(`/view/${encodeURIComponent(r.duplicado_de)}`)}">lead nº ${escapar(r.duplicado_de)}</a>.`);
    }
}

function preencher(r) {
    registro = r;
    $("#nome").val(r.nome || "");
    $(tipoPessoa(r.tipo_pessoa) === "J" ? "#tipo_j" : "#tipo_f").prop("checked", true);
    $("#cpf_cnpj").val(mascararDoc(r.cpf_cnpj || "", tipoPessoa(r.tipo_pessoa) || "F"));
    aplicarTipo();
    $("#email").val(r.email || "");
    $("#nascimento").val(dataValida(r.nascimento) ? String(r.nascimento).slice(0, 10) : "");
    $("#vencimento").val(dataValida(r.vencimento) ? String(r.vencimento).slice(0, 10) : "");
    $("#observacao").val(r.observacao || "");
    $("#probabilidade").val(String(r.probabilidade || "FRIA").toUpperCase());
    preencherEstrategias(r.estrategia);
    preencherFases(r.fase);
    preencherEventos(r.evento);
    preencherSituacoes(r.situacao);
    definir("vendedor", r.vendedor, nomeDe(r.vendedor, r.vendedor_nome));
    definir("operador", r.operador, nomeDe(r.operador, r.operador_nome));
    definir("captador", r.captador, nomeDe(r.captador, r.captador_nome));
    const indicado = r.indicado_por && typeof r.indicado_por === "object" ? r.indicado_por : { id: r.indicado_por, nome: r.indicado_por_nome };
    definir("indicado_por", indicado.id, nomeDe(indicado.id, indicado.nome));
    ["cep", "endereco", "bairro", "cidade", "uf"].forEach((c) => $("#" + c).val(r[c] || ""));
    contatos = (r.contatos || []).map((c) => ({ id: c.id, tipo: String(c.tipo || "").trim(), telefone: String(c.telefone || "").trim(), observacao: String(c.observacao || "").trim() }));
    eventos = (r.eventos || []).map((e) => ({ evento: Number(e.evento), descricao: e.descricao, data: e.data }));
    const retorno = r.retorno_data_hora || r.proximo_retorno;
    if (dataValida(retorno)) {
        $("#grupo_retorno").removeClass("d-none");
        $("#info_retorno").html(`${seloRetorno(retorno, r.retorno_concluido)}${textoValido(r.retorno_usuario_nome) ? ` · ${escapar(r.retorno_usuario_nome)}` : ""}`);
    }
    avisos(r);
}

/* ---------- notas e tarefas ---------- */

async function carregarNotas() {
    const r = await api_get(`/crm_lead/${id()}/notas`, {}).catch(() => null);
    const lista = Array.isArray(r) ? r : r && Array.isArray(r.data) ? r.data : null;
    if (!lista) {
        $("#lista_notas").html('<p class="text-muted mb-0">Não foi possível carregar as notas.</p>');
        return;
    }
    const manuais = lista.filter((n) => !(n.automatico === "S" || n.automatico === true)).length;
    $("#resumo_notas").text(lista.length ? `(${manuais} nota${manuais === 1 ? "" : "s"}, ${lista.length - manuais} registro${lista.length - manuais === 1 ? "" : "s"})` : "");
    $("#lista_notas").html(lista.map(cartaoNota).join("") || '<p class="text-muted mb-0">Nenhuma nota registrada.</p>');
}

const SITUACAO_TAREFA = { A: "A fazer", E: "Em andamento", I: "Impedida", R: "Em revisão", C: "Concluída", X: "Cancelada" };

async function carregarTarefas() {
    const voltar = encodeURIComponent(`crm/leads/view/${id()}`);
    $("#btn_nova_tarefa").attr("href", `${window.base_url}/project/tasks/create?lead=${id()}&voltar=${voltar}`);
    const r = await api_requisicao("GET", `/projeto_tarefa?crm_tipo=L&crm_id=${encodeURIComponent(id())}&limit=50&offset=0`);
    if (!r.ok || !r.dados || !Array.isArray(r.dados.data)) {
        $("#lista_tarefas").html(`<p class="text-muted mb-0">${r.status === 403 ? "Sem permissão para ver as tarefas." : "Não foi possível carregar as tarefas."}</p>`);
        return;
    }
    const lista = r.dados.data;
    const abertas = lista.filter((t) => !["C", "X"].includes(t.situacao)).length;
    const atrasadas = lista.filter((t) => t.atrasada === "S").length;
    $("#resumo_tarefas").text(lista.length ? `(${abertas} aberta${abertas === 1 ? "" : "s"}${atrasadas ? `, ${atrasadas} atrasada${atrasadas === 1 ? "" : "s"}` : ""})` : "");
    $("#lista_tarefas").html(lista.map((t) => `
        <a class="d-flex flex-wrap justify-content-between align-items-center border-bottom py-2 text-reset" style="gap:.5rem" href="${window.base_url}/project/tasks/view/${t.id}">
            <span><span class="grid-titulo">${escapar(t.titulo)}</span>
                <span class="grid-subtitulo d-block">${escapar(t.nome_responsavel || "Sem responsável")}${t.fim_previsto ? ` · prazo ${dataBr(t.fim_previsto)}` : ""}</span></span>
            <span>${t.atrasada === "S" ? '<span class="badge badge-danger mr-1">Atrasada</span>' : ""}<span class="badge badge-light">${escapar(SITUACAO_TAREFA[t.situacao] || t.situacao || "")}</span></span>
        </a>`).join("") || '<p class="text-muted mb-0">Nenhuma tarefa neste lead.</p>');
}

/* ---------- validação e gravação ---------- */

function coletar() {
    const num = (c) => Number($("#" + c).val()) || null;
    return {
        nome: $("#nome").val().trim(),
        tipo_pessoa: pessoa() === "J" ? "JURIDICA" : "FISICA",
        cpf_cnpj: $("#cpf_cnpj").val().trim(),
        email: $("#email").val().trim().toLowerCase(),
        nascimento: $("#nascimento").val() || null,
        evento: num("evento"),
        estrategia: num("estrategia"),
        fase: num("fase"),
        situacao: num("situacao"),
        probabilidade: $("#probabilidade").val() || "FRIA",
        vencimento: $("#vencimento").val() || null,
        vendedor: num("vendedor"),
        operador: num("operador"),
        captador: num("captador"),
        indicado_por: num("indicado_por"),
        observacao: $("#observacao").val().trim(),
        cep: $("#cep").val().trim(),
        endereco: $("#endereco").val().trim(),
        bairro: $("#bairro").val().trim(),
        cidade: $("#cidade").val().trim(),
        uf: $("#uf").val().trim().toUpperCase(),
        contatos: contatos.filter((c) => digitos(c.telefone)).map((c) => ({ ...(c.id ? { id: c.id } : {}), tipo: c.tipo, telefone: c.telefone.trim(), observacao: (c.observacao || "").trim() })),
        eventos: eventos.map((e) => ({ evento: Number(e.evento) })),
    };
}

function validar() {
    const pendentes = [];
    $(".is-invalid").removeClass("is-invalid");
    const d = coletar();
    if (!d.nome) pendentes.push({ campo: "#nome", texto: "Nome" });
    if (limparDoc(d.cpf_cnpj) && !conferirDocumento()) pendentes.push({ campo: "#cpf_cnpj", texto: `${pessoa() === "F" ? "CPF" : "CNPJ"} inválido` });
    if (d.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) pendentes.push({ campo: "#email", texto: "E-mail inválido" });
    if (!d.evento) pendentes.push({ campo: "#evento", texto: "Evento" });
    if (!d.estrategia) pendentes.push({ campo: "#estrategia", texto: "Estratégia" });
    else if (!d.fase) pendentes.push({ campo: "#fase", texto: "Fase (a estratégia precisa ter fases)" });
    if (!d.vencimento) pendentes.push({ campo: "#vencimento", texto: "Vencimento" });
    if (d.uf && !/^[A-Z]{2}$/.test(d.uf)) pendentes.push({ campo: "#uf", texto: "UF (duas letras)" });
    contatos.forEach((c, i) => {
        const n = digitos(c.telefone).length;
        if (c.telefone && (n < 8 || n > 13)) pendentes.push({ campo: `.ct-telefone[data-i=${i}]`, texto: `Telefone ${i + 1} incompleto` });
    });

    if (!pendentes.length) return true;
    pendentes.forEach((p) => $(p.campo).addClass("is-invalid"));
    Swal.fire({
        icon: "warning",
        title: "Revise os campos",
        html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul>`,
    }).then(() => $(pendentes[0].campo).first().trigger("focus"));
    return false;
}

/**
 * Entrou algo novo no que identifica o lead (e-mail, CPF/CNPJ ou um telefone)? Na inclusão, sempre confere; remover
 * um telefone ou apagar o e-mail não pede a conferência.
 */
function mudouIdentificacao(d) {
    if (!registro) return true;
    const antigos = new Set((registro.contatos || []).map((c) => digitos(c.telefone)).filter(Boolean));
    return (d.email && d.email !== String(registro.email || "").trim().toLowerCase())
        || (limparDoc(d.cpf_cnpj) && limparDoc(d.cpf_cnpj) !== limparDoc(registro.cpf_cnpj))
        || d.contatos.some((c) => digitos(c.telefone) && !antigos.has(digitos(c.telefone)));
}

/** Leads parecidos (e-mail, CPF/CNPJ ou telefone): devolve false para voltar, ou o código do lead marcado como origem. */
async function conferirDuplicidade(d) {
    if (!mudouIdentificacao(d) || (!d.email && !limparDoc(d.cpf_cnpj) && !d.contatos.length)) return 0;
    const r = await api_requisicao("POST", "/crm_lead/duplicidade", {
        nome: d.nome, email: d.email, cpf_cnpj: limparDoc(d.cpf_cnpj), telefones: d.contatos.map((c) => digitos(c.telefone)), ignorar: Number(id()) || null,
    });
    if (!r.ok) return 0; // a conferência não impede a gravação
    const parecidos = Array.isArray(r.dados) ? r.dados : r.dados && Array.isArray(r.dados.data) ? r.dados.data : [];
    if (!parecidos.length) return 0;
    const resposta = await Swal.fire({
        icon: "warning",
        title: `Há ${parecidos.length === 1 ? "um lead parecido" : `${parecidos.length} leads parecidos`}`,
        html: `<p class="text-left">Confira se não é o mesmo contato antes de gravar:</p>
            <ul class="text-left mb-0">${parecidos.slice(0, 10).map((p) => `<li><a href="${rota(`/view/${encodeURIComponent(p.codigo)}`)}" target="_blank" rel="noopener">nº ${escapar(p.codigo)} – ${escapar(textoValido(p.nome))}</a>
                <span class="text-muted small">${[textoValido(p.email), textoValido(p.telefone)].filter(Boolean).map(escapar).join(" · ")}${p.motivo ? ` (${escapar(p.motivo)})` : ""}</span></li>`).join("")}</ul>
            ${parecidos.length > 10 ? `<p class="text-muted small mt-2 mb-0">e mais ${parecidos.length - 10}.</p>` : ""}
            <p class="text-left small text-muted mt-2 mb-0">"Gravar mesmo assim" marca este lead como possível duplicado do primeiro da lista.</p>`,
        showCancelButton: true,
        confirmButtonText: "Gravar mesmo assim",
        cancelButtonText: "Voltar",
        reverseButtons: true,
    });
    return resposta.isConfirmed ? Number(parecidos[0].codigo) : false;
}

async function salvar(modo) {
    if (!validar()) return;
    const dados = coletar();
    const duplicadoDe = await conferirDuplicidade(dados);
    if (duplicadoDe === false) return;
    if (duplicadoDe) dados.duplicado_de = duplicadoDe;

    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    // A API devolve o motivo (403 com o caminho da permissão, 422 com os campos, 409 bloqueado); os dados ficam na tela
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/crm_lead/" + id(), dados)
        : await api_requisicao("POST", "/crm_lead/", dados);
    if (!resultado.ok) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        avisarErroApi(resultado, "Não foi possível salvar o lead");
        return;
    }
    alterado = false;
    const codigo = (resultado.dados && (resultado.dados.codigo || resultado.dados.id)) || id();
    toastr["success"](modo === "edit" ? "Lead atualizado." : `Lead ${codigo || ""} cadastrado.`, "Sucesso");
    setTimeout(() => (location.href = codigo ? rota(`/view/${codigo}`) : rota()), 600);
}

/* ---------- buscas e endereço ---------- */

function ligarBuscas() {
    const colaborador = (campo, titulo) => () => abrirBusca({
        ...configBuscaColaborador({ titulo }),
        aoSelecionar: (r) => { definir(campo, r.codigo, textoColaborador(r)); alterado = true; },
        aoLimpar: () => { definir(campo, "", ""); alterado = true; },
        temValor: () => !!$("#" + campo).val(),
    });
    const buscas = {
        vendedor: colaborador("vendedor", "Vendedor do lead"),
        operador: colaborador("operador", "Operador do lead"),
        captador: colaborador("captador", "Captador do lead"),
        indicado_por: () => abrirBusca({
            ...configBuscaLead({ titulo: "Lead que indicou" }),
            aoSelecionar: (r) => {
                if (String(r.codigo) === String(id())) return toastr["warning"]("O lead não pode indicar a si mesmo.");
                definir("indicado_por", r.codigo, textoLead(r));
                alterado = true;
                return null;
            },
            aoLimpar: () => { definir("indicado_por", "", ""); alterado = true; },
            temValor: () => !!$("#indicado_por").val(),
        }),
    };
    $("#form-lead").on("click", ".btn-buscar, .campo-busca", function () {
        const nome = $(this).data("campo");
        if (buscas[nome] && !$(this).prop("disabled")) buscas[nome]();
    });
    $("#form-lead").on("click", ".btn-limpar", function () {
        definir($(this).data("campo"), "", "");
        alterado = true;
    });
}

function preencherCampo(seletor, valor, sobrescrever) {
    if (valor === undefined || valor === null || String(valor).trim() === "") return;
    if (!sobrescrever && String($(seletor).val() ?? "").trim() !== "") return;
    $(seletor).val(String(valor).trim());
    alterado = true;
}

/** CEP: só preenche os campos vazios (o botão de busca, pedido explícito, substitui). */
function consultarCep(sobrescrever) {
    const cep = digitos($("#cep").val());
    if (cep.length !== 8) {
        if (sobrescrever) toastr["warning"]("Digite o CEP completo.");
        return;
    }
    $.getJSON(`https://viacep.com.br/ws/${cep}/json/`).done((r) => {
        if (r.erro) {
            toastr["warning"]("CEP não encontrado. Preencha o endereço manualmente.");
            return;
        }
        preencherCampo("#endereco", r.logradouro, sobrescrever);
        preencherCampo("#bairro", r.bairro, sobrescrever);
        preencherCampo("#cidade", r.localidade, sobrescrever);
        preencherCampo("#uf", r.uf, sobrescrever);
    }).fail(() => toastr["warning"]("Não foi possível consultar o CEP agora. Preencha o endereço manualmente."));
}

/* ---------- início ---------- */

export function iniciarFormulario(modo) {
    $(async function () {
        const leitura = modo === "view";
        opcoes = await api_get("/crm_lead/opcoes", {}).catch(() => null);
        if (!opcoes || !Array.isArray(opcoes.estrategias)) {
            Swal.fire({ icon: "error", title: "Não foi possível abrir o cadastro", text: "As listas do lead não carregaram. Tente novamente." });
            return;
        }
        definirOpcoes(opcoes);

        if (modo !== "create") {
            const r = await api_requisicao("GET", `/crm_lead/${encodeURIComponent(id())}`);
            if (!r.ok || !r.dados || !r.dados.codigo) {
                Swal.fire({ icon: "error", title: "Lead não encontrado", text: r.status === 404 ? "Ele foi excluído ou não está liberado para você (leads de outros colaboradores ou vencidos)." : r.mensagem || "" })
                    .then(() => (location.href = rota()));
                return;
            }
            preencher(r.dados);
            iniciarHistorico({ tabela: "crm_lead", registroId: id() });
            carregarNotas();
            carregarTarefas();
            carregarCompromissos($("#lista_compromissos"), registro);
            $("#btn_nova_nota").on("click", () => novaNota(registro, carregarNotas));
            if (leitura) {
                $("#grupo_mais_acoes").html(`
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i>Mais ações</button>
                    <div class="dropdown-menu dropdown-menu-right menu-acoes-registro">${itensMenu(registro)}</div>`);
                ligarAcoesLead({ aoAtualizar: () => location.reload() });
            } else {
                ligarAcoesLead();
                // Convertido: a estratégia e a fase não mudam mais
                if (convertido(registro)) $("#estrategia, #fase").prop("disabled", true);
            }
        } else {
            preencherEstrategias();
            preencherFases();
            preencherEventos();
            preencherSituacoes();
            aplicarTipo();
            const padroes = opcoes.padroes || {};
            const dias = Number(padroes.dias_vencimento) || 30;
            $("#vencimento").val(somarDias(hoje(), dias));
            $("#vencimento_ajuda").text(`Até quando o lead deve ser trabalhado. Padrão: hoje + ${dias} dias (parâmetros do CRM).`);
            $("#probabilidade").val("FRIA");
            // Estratégia padrão dos parâmetros do CRM ou a única disponível
            const padrao = padroes.estrategia && opcoes.estrategias.some((e) => Number(codigoOpcao(e)) === Number(padroes.estrategia))
                ? padroes.estrategia : opcoes.estrategias.length === 1 ? codigoOpcao(opcoes.estrategias[0]) : null;
            if (padrao) { $("#estrategia").val(String(padrao)); preencherFases(); }
            // Evento padrão dos parâmetros do CRM
            if (padroes.evento && $(`#evento option[value="${Number(padroes.evento)}"]`).length) { $("#evento").val(String(Number(padroes.evento))); mostrarMidia(); }
        }
        desenharContatos(leitura);
        desenharEventos(leitura);
        if (leitura) return;

        ligarBuscas();
        $("input[name=tipo_pessoa]").on("change", () => { aplicarTipo(); conferirDocumento(); });
        $("#cpf_cnpj").on("input", function () { $(this).val(mascararDoc($(this).val(), pessoa())); }).on("blur", conferirDocumento);
        $("#uf").on("input", function () { $(this).val($(this).val().replace(/[^a-z]/gi, "").toUpperCase()); });
        $("#cep").on("input", function () {
            const d = digitos($(this).val()).slice(0, 8);
            $(this).val(d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d);
        }).on("blur", () => consultarCep(false));
        $("#btn_cep").on("click", () => consultarCep(true));
        $("#btn_cidade").on("click", () => buscarLocalidade({
            titulo: "Cidade do lead",
            params: /^[A-Z]{2}$/.test($("#uf").val()) ? { uf: $("#uf").val() } : {},
            aoSelecionar: (l) => { $("#cidade").val(String(l.nome || "").trim()); $("#uf").val(l.uf || ""); alterado = true; },
        }));
        $("#estrategia").on("change", () => preencherFases());
        $("#fase").on("change", avisarFaseEncerra);
        $("#evento").on("change", mostrarMidia);

        // Telefones: editar, remover (apaga ao salvar) e incluir
        $("#tabela_contatos").on("input change", ".ct-campo", function () {
            const i = Number($(this).data("i"));
            const campo = $(this).data("campo");
            if (campo === "telefone") $(this).val(mascararTelefone($(this).val()));
            contatos[i][campo] = $(this).val();
            alterado = true;
        });
        $("#tabela_contatos").on("click", ".ct-remover", function () {
            contatos.splice(Number($(this).data("i")), 1);
            alterado = true;
            desenharContatos(false);
        });
        $("#btn_add_contato").on("click", () => {
            const tipos = tiposContato().filter((t) => !/^INDICA/i.test(t.valor) && !t.leitura);
            contatos.push({ tipo: tipos[0] ? tipos[0].valor : "CELULAR", telefone: "", observacao: "" });
            desenharContatos(false);
            $(`#tabela_contatos .ct-telefone[data-i=${contatos.length - 1}]`).trigger("focus");
        });

        // Eventos adicionais
        $("#btn_add_evento").on("click", () => {
            const evento = Number($("#evento_adicional").val());
            if (!evento) return toastr["info"]("Escolha o evento para adicionar.");
            if (evento === Number($("#evento").val()) || eventos.some((e) => Number(e.evento) === evento)) return toastr["info"]("Este evento já está no lead.");
            eventos.push({ evento, descricao: $("#evento_adicional option:selected").text() });
            $("#evento_adicional").val("");
            alterado = true;
            desenharEventos(false);
            return null;
        });
        $("#lista_eventos").on("click", ".ev-remover", function () {
            eventos.splice(Number($(this).data("i")), 1);
            alterado = true;
            desenharEventos(false);
        });

        $("#form-lead").on("input change", () => (alterado = true));
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-lead").on("keydown", "input", (e) => {
            if (e.key === "Enter" && !$(e.target).closest(".tabela-itens").length) {
                e.preventDefault();
                salvar(modo);
            }
        });
        $(window).on("beforeunload", (e) => {
            if (!alterado) return undefined;
            e.preventDefault();
            return "";
        });
        if (modo === "create") {
            alterado = false;
            $("#nome").trigger("focus");
        }
    });
}
