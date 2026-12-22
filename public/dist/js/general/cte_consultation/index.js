import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { consultarApi } from "../../helpers/api/consulta.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { avisoPermissao, linkPermitido } from "../../helpers/permissao.js";
import { escapar, moeda, dataBr, base } from "../../helpers/acoes_registro.js";
import { criarEventos } from "./utils/eventos.js";
import { criarDocumento } from "./utils/documento.js";
import { criarLote } from "./utils/lote.js";
import { criarContingencia } from "./utils/contingencia.js";

/*
 * Consulta CTE (GET /consulta_cte), como o TFRM_ConsultaCTE do desktop: filtros (busca, empresa, período de saída,
 * transação, série, cancelamento e situações), a lista dos CT-e emitidos e a prévia com as abas do desktop
 * (transmissão, partes, serviços, documentos, carga, eventos e parcelas), o XML/carta e a exclusão (033.04 + 033.09).
 * Com a empresa habilitada para CT-e no SysNF: transmitir, consultar na SEFAZ e carta de correção (033.20),
 * cancelar (033.03) e os PDF do DACTE e da carta (033.02). Cancelamento e carta: utils/eventos.js.
 * Enviar por e-mail e recuperar o XML autorizado (033.20): utils/documento.js.
 * Transmitir na SEFAZ de contingência (033.20): utils/contingencia.js.
 * Transmitir, consultar e recuperar o XML dos CT-e marcados (471): utils/lote.js.
 * Novo, editar e abrir o cadastro (1065): form/principal.js.
 */

const CHAVE_FILTROS = "consulta_cte_filtros";
const ORDENACOES = { 1: "numero", 2: "emissao", 3: "tomador", 5: "situacao", 6: "total_prestacao" };
let tela = null;
let tabela = null;
let previa = null;

const lerSalvo = () => { try { return JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null") || null; } catch (e) { return null; } };
const situacoesMarcadas = () => $(".situacao-cte:checked").toArray().map((c) => c.value).join(",");
const lerFiltros = () => {
    const f = {
        texto: $("#filtro_texto").val().trim(), empresa: $("#filtro_empresa").val(), de: $("#filtro_de").val(), ate: $("#filtro_ate").val(),
        transacao: $("#filtro_transacao").val(), serie: $("#filtro_serie").val(), cancelamento: $("#filtro_cancelamento").val(), situacoes: situacoesMarcadas(),
    };
    // As duas datas limpas = todo o período (parâmetro vazio não chega à API, que usaria os últimos 30 dias)
    if (!f.de && !f.ate) f.sem_periodo = "S";
    return f;
};
const guardar = () => { try { sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltros())); } catch (e) { /* sem armazenamento */ } };
const selo = (r) => `<span class="selo-cte ${escapar(r.situacao)}">${escapar(r.situacao_nome)}</span>${r.cancelada && r.situacao !== "C" ? ' <span class="selo-cte C">Cancelado</span>' : ""}`;
const percurso = (r) => (!r.municipio_inicio_nome && !r.uf_inicio && !r.municipio_fim_nome && !r.uf_fim ? '<span class="text-muted">—</span>' : `${escapar(r.municipio_inicio_nome || "")}${r.uf_inicio ? `/${escapar(r.uf_inicio)}` : ""} → ${escapar(r.municipio_fim_nome || "")}${r.uf_fim ? `/${escapar(r.uf_fim)}` : ""}`);
const chaveFormatada = (c) => String(c || "").replace(/(\d{4})(?=\d)/g, "$1 ");

function descreverFiltros() {
    const f = lerFiltros();
    const partes = [];
    if (f.de || f.ate) partes.push(`Saída ${f.de ? `de ${dataBr(f.de)}` : ""} ${f.ate ? `até ${dataBr(f.ate)}` : ""}`.trim());
    if (f.empresa) partes.push(`Empresa ${$("#filtro_empresa option:selected").text()}`);
    if (f.transacao) partes.push(`Transação ${$("#filtro_transacao option:selected").text()}`);
    if (f.serie) partes.push(`Série ${$("#filtro_serie option:selected").text()}`);
    if (f.cancelamento !== "todas") partes.push($("#filtro_cancelamento option:selected").text());
    if ($(".situacao-cte:not(:checked)").length) partes.push(`Situações: ${$(".situacao-cte:checked").toArray().map((c) => $(c).next("label").text()).join(", ")}`);
    if (f.texto) partes.push(`Busca: "${f.texto}"`);
    return partes.join(" · ") || "Todos os CT-e";
}

// ---------------------------------------------------------------- prévia

const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");
const tabelaMini = (cabecalho, linhas) => (linhas.length ? `<div class="table-responsive"><table class="table table-sm small mb-0"><thead><tr>${cabecalho.map((c) => `<th>${c}</th>`).join("")}</tr></thead><tbody>${linhas.join("")}</tbody></table></div>` : "");

function desenhar(d) {
    const parcelas = tabelaMini(["Parcela", "Vencimento", "Valor", "Título"], d.parcelas.map((p) => `<tr><td>${p.parcela}</td><td>${escapar(dataBr(p.vencimento))}</td><td>${moeda(p.valor)}</td>
        <td>${p.titulo ? `${p.titulo}${p.baixado ? ' <span class="selo-cte A">Recebido</span>' : ""}${!p.titulo_existe ? ' <span class="text-muted">(excluído)</span>' : ""}` : "—"}</td></tr>`));
    const exclusao = d.bloqueios_exclusao.length
        ? `<div class="small text-muted mt-2">Não pode ser excluído: ${d.bloqueios_exclusao.map(escapar).join("; ")}.</div>` : "";
    const xml = `${base()}/general/cte_consultation/xml/${d.id}`;
    const dacte = `${base()}/general/cte_consultation/dacte/${d.id}`;
    const cancelado = d.situacao === "C" || d.cancelada;
    const podeTransmitir = d.usa_sysnf && ["N", "R"].includes(d.situacao) && !cancelado;
    const podeConsultar = d.usa_sysnf && Boolean(d.chave);
    const autorizado = d.usa_sysnf && d.situacao === "A" && !cancelado;
    const botoesCarta = d.arquivos.carta ? `<div class="mt-2">
        ${d.usa_sysnf ? `<a ${linkPermitido(`${base()}/general/cte_consultation/carta/${d.id}`, "dacte")} target="_blank" rel="noopener" class="btn btn-sm btn-light border"><i class="fas fa-file-pdf mr-1"></i>Carta em PDF</a>` : ""}
        <a href="${xml}?tipo=carta" class="btn btn-sm btn-light border"><i class="fas fa-file-code mr-1"></i>XML da carta</a></div>` : "";
    const xmlCancelamento = d.usa_sysnf && cancelado && d.chave
        ? `<div class="mt-2"><a href="${xml}?tipo=cancelamento" target="_blank" rel="noopener" class="btn btn-sm btn-light border"><i class="fas fa-file-code mr-1"></i>XML do cancelamento</a></div>` : "";
    // E-mail e XML valem também para o CT-e transmitido pelo desktop, mesmo sem o SysNF na empresa
    const podeEmail = d.situacao === "A" && !cancelado;
    const semXmlAutorizado = ["A", "C", "D"].includes(d.situacao) && Boolean(d.chave) && !d.arquivos.xml_completo;
    const podeDacte = d.usa_sysnf && Boolean(d.chave) && ["A", "C", "D", "P"].includes(d.situacao);
    const semSysnf = !d.usa_sysnf && ["N", "R"].includes(d.situacao) && !cancelado
        ? '<div class="small text-muted mt-2">A empresa deste CT-e não está habilitada para emitir CT-e pelo SysNF (Empresas &gt; Parâmetros da empresa): transmita pelo SAX desktop.</div>' : "";
    return {
        titulo: `CT-e ${escapar(d.serie ? `${d.serie}-` : "")}${escapar(d.numero)} ${selo(d)}`,
        subtitulo: escapar(d.tomador_nome || ""),
        corpo: [
            bloco("Conhecimento", [
                linha("Emissão", `${escapar(dataBr(d.emissao))}${d.hora_emissao ? ` ${escapar(String(d.hora_emissao).slice(0, 5))}` : ""}`), linha("Saída", escapar(dataBr(d.saida))),
                linha("Empresa", escapar(`${d.empresa} - ${d.empresa_nome}`)), linha("Transação", escapar(d.transacao)), linha("CFOP", escapar(d.cfop)),
                linha("Tipo", escapar(d.tipo_nome)), linha("Serviço", escapar(d.servico_nome)), linha("Modal", escapar(d.modal_nome)),
                linha("Total da prestação", moeda(d.total_prestacao)), linha("Total da carga", moeda(d.total_carga)), linha("A receber", moeda(d.total_receber)),
            ].join("")),
            bloco("Transmissão", [
                linha("Situação", escapar(d.situacao_nome)), linha("Ambiente", escapar(d.ambiente_nome)), linha("Forma de emissão", escapar(d.forma_emissao_nome)),
                linha("Justificativa da contingência", escapar(d.justificativa_contingencia)),
                linha(cancelado ? "Protocolo do cancelamento" : "Protocolo", escapar(d.protocolo)), linha("Lote / recibo", d.lote ? escapar(`${d.lote}${d.recibo ? ` / ${d.recibo}` : ""}`) : ""),
                linha("Último retorno", escapar(d.ultimo_motivo)), linha("E-mail enviado em", escapar(dataBr(d.envio_email))),
                d.chave ? `<div class="small text-muted mt-1">Chave de acesso</div><div class="small chave-acesso">${escapar(chaveFormatada(d.chave))}</div>` : "",
                semSysnf, xmlCancelamento,
            ].join("")),
            bloco("Tomador e partes", [
                linha("Tomador", d.tomador_nome ? `${escapar(d.tomador_papel_nome)}: ${escapar(d.tomador_nome)}` : escapar(d.tomador_papel_nome)), linha("Indicador IE", escapar(d.ind_ie_tomador_nome)),
                linha("Emitente", escapar(d.emitente_nome || "")), linha("Remetente", escapar(d.remetente_nome || "")), linha("Destinatário", escapar(d.destinatario_nome || "")),
            ].join("")),
            bloco("Transporte", [
                linha("Percurso", percurso(d)), linha("Envio", d.municipio_envio_nome ? escapar(`${d.municipio_envio_nome}/${d.uf_envio}`) : ""),
                linha("Produto predominante", escapar(d.produto_predominante)), linha("Outras características", escapar(d.outras_caracteristicas)),
                linha("Previsão de entrega", escapar(dataBr(d.previsao_entrega))), linha("Motorista", escapar(d.motorista)), linha("Placa", escapar(d.placa)),
            ].join("")),
            bloco("Serviços", tabelaMini(["Serviço", "Valor"], d.servicos.map((s) => `<tr><td>${escapar(s.nome)}</td><td>${moeda(s.valor)}</td></tr>`))),
            bloco("Documentos", tabelaMini(["Tipo", "Número", "Chave"], d.documentos.map((x) => `<tr><td>${escapar(x.tipo)}</td><td>${escapar(x.numero)}</td><td class="chave-acesso">${escapar(x.chave)}</td></tr>`))),
            bloco("Itens da carga", tabelaMini(["Quantidade", "Unidade", "Medida"], d.itens.map((i) => `<tr><td>${i.quantidade.toLocaleString("pt-BR")}</td><td>${escapar(i.unidade)}</td><td>${escapar(i.tipo_medida)}</td></tr>`))),
            bloco("Cartas de correção", tabelaMini(["Data", "Carta", "Protocolo", "Correção"], d.eventos.map((e) => `<tr><td>${escapar(dataBr(e.data))}</td><td>${escapar(e.tipo === "C" ? e.sequencia : e.tipo)}</td><td>${escapar(e.protocolo || "")}</td><td>${escapar([e.campo_nome, e.correcao].filter(Boolean).join(" → "))}</td></tr>`)) + botoesCarta),
            bloco("Parcelas", parcelas),
            d.observacao ? bloco("Observações", `<div class="small" style="white-space:pre-line">${escapar(d.observacao)}</div>`) : "",
            exclusao,
        ].join(""),
        rodape: `
            ${podeTransmitir ? `<button type="button" class="btn btn-primary btn-transmitir-cte" data-id="${d.id}" data-numero="${escapar(d.numero)}"><i class="fas fa-paper-plane mr-1"></i>Transmitir</button>
            <button type="button" class="btn btn-light border btn-contingencia-cte" data-id="${d.id}" data-numero="${escapar(d.numero)}"><i class="fas fa-life-ring mr-1"></i>Contingência</button>` : ""}
            ${podeConsultar ? `<button type="button" class="btn btn-light border btn-consultar-sefaz" data-id="${d.id}"><i class="fas fa-sync-alt mr-1"></i>Consultar na SEFAZ</button>` : ""}
            ${podeDacte ? `<a ${linkPermitido(dacte, "dacte")} target="_blank" rel="noopener" class="btn btn-light border"><i class="fas fa-file-pdf mr-1"></i>DACTE</a>` : ""}
            ${d.arquivos.xml ? `<a href="${xml}" class="btn btn-primary"><i class="fas fa-file-code mr-1"></i>XML</a>` : ""}
            ${semXmlAutorizado ? `<button type="button" class="btn btn-light border btn-recuperar-xml" data-id="${d.id}"><i class="fas fa-file-download mr-1"></i>Recuperar XML</button>` : ""}
            ${podeEmail ? `<button type="button" class="btn btn-light border btn-email-cte" data-id="${d.id}"><i class="fas fa-envelope mr-1"></i>Enviar por e-mail</button>` : ""}
            ${d.titulos_substituido ? `<button type="button" class="btn btn-outline-danger btn-titulos-substituido" data-id="${d.id}"><i class="fas fa-file-invoice-dollar mr-1"></i>Cancelar títulos do CT-e substituído</button>` : ""}
            ${autorizado ? `<button type="button" class="btn btn-light border btn-carta-cte" data-id="${d.id}"><i class="fas fa-file-signature mr-1"></i>Carta de correção</button>
            <button type="button" class="btn btn-outline-danger btn-cancelar-cte" data-id="${d.id}"><i class="fas fa-ban mr-1"></i>Cancelar CT-e</button>` : ""}
            <a href="${base()}/general/cte_consultation/view/${d.id}" class="btn btn-light border"><i class="fas fa-eye mr-1"></i>Abrir cadastro</a>
            ${["N", "R"].includes(d.situacao) && !cancelado ? `<a ${linkPermitido(`${base()}/general/cte_consultation/edit/${d.id}`, "alterar")} class="btn btn-light border"><i class="fas fa-pen mr-1"></i>Editar</a>` : ""}
            ${d.situacao === "A" && !cancelado && ["0", "3"].includes(String(d.tipo)) ? `<a ${linkPermitido(`${base()}/general/cte_consultation/create?tipo=1&origem=${d.id}`, "incluir")} class="btn btn-light border"><i class="fas fa-plus-circle mr-1"></i>Complementar</a>
            <a ${linkPermitido(`${base()}/general/cte_consultation/create?tipo=3&origem=${d.id}`, "incluir")} class="btn btn-light border"><i class="fas fa-exchange-alt mr-1"></i>Substituir</a>` : ""}
            ${!d.bloqueios_exclusao.length ? `<button type="button" class="btn btn-outline-danger btn-excluir-cte" data-id="${d.id}" data-numero="${escapar(d.numero)}"><i class="fas fa-trash-alt mr-1"></i>Excluir</button>` : ""}`,
    };
}

async function excluir(id, numero) {
    if (avisoPermissao("excluir")) { Swal.fire({ icon: "error", title: "Acesso Negado", html: avisoPermissao("excluir") }); return; }
    const ok = await Swal.fire({
        icon: "warning", title: "Excluir CT-e", html: `Excluir o CT-e <b>${escapar(numero)}</b>?<br>Saem junto os serviços, os documentos, os itens da carga, o XML guardado e os títulos a receber em aberto das parcelas.`,
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
    });
    if (!ok.isConfirmed) return;
    const r = await api_requisicao("DELETE", `/consulta_cte/${id}`);
    if (!r.ok) { avisarErroApi(r, "Excluir o CT-e"); return; }
    toastr["success"](r.dados.message);
    previa.fechar();
    tabela.ajax.reload(null, false);
}

// ---------------------------------------------------------------- SysNF: transmitir e consultar na SEFAZ

const listaHtml = (itens) => `<ul class="text-left small mb-0 mt-2">${itens.map((t) => `<li>${escapar(t)}</li>`).join("")}</ul>`;

/** Erro das ações do SysNF: a API já escreve a mensagem para o usuário (rejeição, pendente, cadastro incompleto). */
function avisarSysnf(r, titulo) {
    const d = r.dados || {};
    if (r.status === 403 || !d.message || ![404, 409, 422, 500, 502, 503, 504].includes(r.status)) return avisarErroApi(r, titulo);
    const erros = (Array.isArray(d.erros) ? d.erros : []).filter((e) => typeof e === "string" && e !== d.message);
    const pendente = d.situacao === "P";
    return Swal.fire({
        icon: pendente ? "warning" : "error", title: pendente ? "CT-e pendente" : titulo,
        html: `${escapar(d.message)}${erros.length ? listaHtml(erros) : ""}${pendente ? '<p class="small text-muted mt-2 mb-0">Não transmita de novo: use "Consultar na SEFAZ" para saber se ele foi autorizado.</p>' : ""}`,
    });
}

function atualizarTela(id) {
    tabela.ajax.reload(null, false);
    if (previa && String(previa.atual()) === String(id)) previa.abrir(id);
}

/** O que falta no cadastro antes de transmitir. */
const avisarPendencias = (numero, pendencias) => Swal.fire({ icon: "warning", title: "Antes de transmitir", html: `Acerte no cadastro do CT-e <b>${escapar(numero)}</b>:${listaHtml(pendencias)}` });

/** CT-e autorizado, em emissão normal ou em contingência. */
const avisarAutorizado = async (d, id) => {
    await Swal.fire({ icon: "success", title: d.contingencia ? `CT-e autorizado em contingência (${escapar(d.contingencia)})` : "CT-e autorizado", html: `Chave de acesso:<br><span class="small chave-acesso">${escapar(chaveFormatada(d.chave_acesso))}</span>${d.protocolo ? `<br>Protocolo ${escapar(d.protocolo)}` : ""}${emailAutomatico(d.email)}` });
    if (d.substituicao) eventos.titulosSubstituido(id, { aposAutorizar: true });
};

async function transmitir(id, numero) {
    if (avisoPermissao("transmitir")) { Swal.fire({ icon: "error", title: "Acesso Negado", html: avisoPermissao("transmitir") }); return; }
    const p = await api_requisicao("GET", `/consulta_cte/${id}/previa_emissao`);
    if (!p.ok) { avisarSysnf(p, "Transmitir CT-e"); return; }
    if (!p.dados.pronto) { avisarPendencias(numero, p.dados.pendencias); return; }
    const ambiente = p.dados.ambiente === "producao" ? "produção" : "homologação (sem valor fiscal)";
    const ok = await Swal.fire({
        icon: "question", title: "Transmitir CT-e", html: `Transmitir o CT-e <b>${escapar(p.dados.serie ? `${p.dados.serie}-` : "")}${escapar(p.dados.numero)}</b> à SEFAZ em <b>${ambiente}</b>?`,
        showCancelButton: true, confirmButtonText: "Transmitir", cancelButtonText: "Voltar",
    });
    if (!ok.isConfirmed) return;
    const r = await api_requisicao("POST", `/consulta_cte/${id}/transmitir`, {});
    atualizarTela(id);
    if (!r.ok) { avisarSysnf(r, "CT-e não autorizado"); return; }
    avisarAutorizado(r.dados, id);
}

/** Resultado do e-mail automático (null: a empresa não usa ou o CT-e é de homologação). */
const emailAutomatico = (e) => (!e ? "" : `<p class="small mt-2 mb-0">${escapar(e.erro || `E-mail enviado para ${e.enviado_para.join(", ")}.${e.aviso ? ` ${e.aviso}` : ""}`)}</p>`);

/** Cancelamento descoberto na consulta: os títulos que saíram e os que ficaram para resolver no financeiro. */
const titulosDaConsulta = (d) => [
    (d.titulos_excluidos || []).length ? `<p class="small mt-2 mb-0">Títulos excluídos: ${d.titulos_excluidos.join(", ")}.</p>` : "",
    (d.titulos_mantidos || []).length ? `<p class="small mt-2 mb-0">Resolva no financeiro os títulos que não puderam ser excluídos:</p>${listaHtml(d.titulos_mantidos.map((t) => `${t.codigo}: ${t.motivo}`))}` : "",
].join("");

const eventos = criarEventos({ avisar: avisarSysnf, atualizar: atualizarTela });
const documento = criarDocumento({ avisar: avisarSysnf, atualizar: atualizarTela });
const contingencia = criarContingencia({ avisar: avisarSysnf, atualizar: atualizarTela, autorizado: avisarAutorizado, pendencias: avisarPendencias });

const marcados = () => tabela.column(0).checkboxes.selected().toArray();
const mostrarMarcados = () => $("#qtd_lote").text(marcados().length ? ` (${marcados().length})` : "");
const desmarcar = () => { tabela.column(0).checkboxes.deselectAll(); mostrarMarcados(); };
const lote = criarLote({
    marcados,
    // Terminou: o resultado muda a situação dos CT-e, então a seleção é desfeita e a lista e a prévia são recarregadas
    aoTerminar: (ids) => {
        desmarcar();
        tabela.ajax.reload(null, false);
        if (previa && ids.map(String).includes(String(previa.atual()))) previa.abrir(previa.atual());
    },
});

async function consultarSefaz(id) {
    if (avisoPermissao("transmitir")) { Swal.fire({ icon: "error", title: "Acesso Negado", html: avisoPermissao("transmitir") }); return; }
    const r = await api_requisicao("POST", `/consulta_cte/${id}/consultar_sefaz`, {});
    if (!r.ok) { avisarSysnf(r, "Consultar na SEFAZ"); return; }
    const d = r.dados;
    const icone = { autorizada: "success", cancelada: "info", denegada: "error", nao_consta: "warning" }[d.situacao_sefaz] || "info";
    const aviso = Swal.fire({
        icon: icone, title: "Situação na SEFAZ",
        html: `${escapar(d.mensagem)}${d.motivo ? `<br><span class="small text-muted">${escapar(`${d.cstat ? `${d.cstat} - ` : ""}${d.motivo}`)}</span>` : ""}${d.atualizado ? '<p class="small mt-2 mb-0">O CT-e foi atualizado no Maestria ERP.</p>' : ""}${titulosDaConsulta(d)}`,
    });
    if (d.atualizado) atualizarTela(id);
    if (d.atualizado && d.substituicao && d.situacao === "A") { await aviso; eventos.titulosSubstituido(id, { aposAutorizar: true }); }
}

// ---------------------------------------------------------------- tela

function montarOpcoes(salvo) {
    $("#filtro_empresa").append(tela.empresas.map((e) => `<option value="${e.codigo}">${escapar(e.texto)}</option>`).join(""));
    $("#filtro_cancelamento").html(Object.entries(tela.cancelamento).map(([v, t]) => `<option value="${v}">${escapar(t)}</option>`).join(""));
    $("#filtro_situacoes").html(Object.entries(tela.situacoes).map(([v, t]) => `<div class="custom-control custom-checkbox">
        <input type="checkbox" class="custom-control-input situacao-cte filtro-recarrega" id="sit_${v}" value="${v}" checked><label class="custom-control-label" for="sit_${v}">${escapar(t)}</label></div>`).join(""));
    const porEmpresa = () => {
        const emp = Number($("#filtro_empresa").val()) || 0;
        const doFiltro = (x) => !emp || x.empresa === emp;
        $("#filtro_transacao").html(`<option value="">Todas</option>${tela.transacoes.filter(doFiltro).map((x) => `<option value="${x.valor}">${escapar(x.texto)}</option>`).join("")}`);
        $("#filtro_serie").html(`<option value="">Todas</option>${tela.series.filter(doFiltro).map((x) => `<option value="${x.codigo}">${escapar(x.texto)}</option>`).join("")}`);
    };
    $("#filtro_empresa").on("change", porEmpresa);
    const f = salvo || { de: tela.periodo.de, ate: tela.periodo.ate, cancelamento: "todas" };
    $("#filtro_texto").val(f.texto || "");
    $("#filtro_empresa").val(f.empresa || "");
    porEmpresa();
    $("#filtro_de").val(f.de ?? tela.periodo.de);
    $("#filtro_ate").val(f.ate ?? tela.periodo.ate);
    $("#filtro_transacao").val(f.transacao || "");
    $("#filtro_serie").val(f.serie || "");
    $("#filtro_cancelamento").val(f.cancelamento || "todas");
    if (f.situacoes) { const marcadas = f.situacoes.split(","); $(".situacao-cte").each(function () { this.checked = marcadas.includes(this.value); }); }
}

function criarTabela() {
    $("#grid-lista").html(`<table id="datatable-cte" class="table grid-padrao">
        <thead><tr><th></th><th class="text-right">Número</th><th>Emissão</th><th>Tomador</th><th>Percurso</th><th>Situação</th><th class="text-right">Prestação</th></tr></thead><tbody></tbody></table>`);
    let pedido = 0;
    tabela = $("#datatable-cte").DataTable({
        responsive: true, autoWidth: false, processing: true, serverSide: true, searching: false, pageLength: 50, order: [],
        lengthMenu: [[25, 50, 100, 300], [25, 50, 100, 300]], language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            { targets: 1, className: "text-right text-nowrap", responsivePriority: 1 },
            { targets: 2, className: "text-nowrap", responsivePriority: 5 },
            { targets: 3, responsivePriority: 2 },
            { targets: 4, orderable: false, responsivePriority: 7 },
            { targets: 5, className: "text-nowrap", responsivePriority: 4 },
            { targets: 6, className: "text-right text-nowrap", responsivePriority: 6 },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const o = data.order && data.order[0];
            const params = { ...lerFiltros(), offset: data.start, limit: data.length };
            if (o && ORDENACOES[o.column]) params.ordem = JSON.stringify([{ campo: ORDENACOES[o.column], ordem: o.dir }]);
            const meu = ++pedido;
            consultarApi("/consulta_cte/", params).then((r) => {
                if (meu !== pedido) return;
                if (!r.ok) { callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] }); $("#resumo_filtros").text(""); avisarErroApi(r, "Consulta CT-e"); return; }
                $("#resumo_filtros").text(tela.pode.totalizar ? `${r.dados.total.toLocaleString("pt-BR")} CT-e` : "");
                callback({
                    draw: data.draw, recordsTotal: r.dados.total, recordsFiltered: r.dados.total,
                    data: r.dados.data.map((c) => [
                        c.id,
                        `<b>${escapar(c.numero)}</b><div class="grid-subtitulo">${c.serie ? `série ${escapar(c.serie)} · ` : ""}cód. ${c.id}</div>`,
                        escapar(dataBr(c.emissao)),
                        `<div class="grid-titulo">${escapar(c.tomador_nome || "")}</div><div class="grid-subtitulo">${escapar(c.tomador_papel_nome)}${c.remetente_nome ? ` · rem. ${escapar(c.remetente_nome)}` : ""}</div>`,
                        percurso(c),
                        selo(c),
                        moeda(c.total_prestacao),
                    ]),
                });
            });
        },
    });
}

$(async function () {
    const op = await consultarApi("/consulta_cte/opcoes");
    if (!op.ok) { avisarErroApi(op, "Consulta CT-e"); return; }
    tela = op.dados;
    montarOpcoes(lerSalvo());
    criarTabela();
    previa = criarPainelDetalhe({
        chave: "consulta_cte",
        carregar: async (id) => { const r = await consultarApi(`/consulta_cte/${id}`); if (!r.ok) throw { status: r.status, mensagem: r.mensagem }; return r.dados; },
        desenhar,
    });
    ligarPreviaGrid({ painel: previa, container: "#grid-lista", grid: "#datatable-cte", tabela: () => tabela, abrir: (id) => previa.abrir(id) });

    const recarregar = () => {
        if ($("#filtro_de").val() && $("#filtro_ate").val() && $("#filtro_de").val() > $("#filtro_ate").val()) { toastr["warning"]("A data inicial é maior que a final."); return; }
        if (!situacoesMarcadas()) { toastr["warning"]("Marque ao menos uma situação."); return; }
        guardar();
        desmarcar(); // o lote age só no que está na lista atual
        tabela.ajax.reload();
    };
    $("#filtros").on("change", ".filtro-recarrega", recarregar);
    let temporizador = null;
    $("#filtro_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 400); });
    $("#btnLimparFiltros").on("click", () => {
        try { sessionStorage.removeItem(CHAVE_FILTROS); } catch (e) { /* sem armazenamento */ }
        $("#filtro_texto").val(""); $("#filtro_empresa").val("").trigger("change");
        $("#filtro_de").val(tela.periodo.de); $("#filtro_ate").val(tela.periodo.ate);
        $("#filtro_cancelamento").val("todas"); $(".situacao-cte").prop("checked", true);
        recarregar();
    });
    $("#grid-lista").on("change click", "input[type=checkbox], td:first-child, th:first-child", () => setTimeout(mostrarMarcados, 0));
    tabela.on("draw", mostrarMarcados);
    $(".btn-lote").on("click", function (e) { e.preventDefault(); lote.abrir(this.dataset.operacao); });
    $(document).on("click", ".btn-excluir-cte", function () { excluir(this.dataset.id, this.dataset.numero); });
    $(document).on("click", ".btn-transmitir-cte", function () { transmitir(this.dataset.id, this.dataset.numero); });
    $(document).on("click", ".btn-contingencia-cte", function () { contingencia.transmitir(this.dataset.id, this.dataset.numero); });
    $(document).on("click", ".btn-titulos-substituido", function () { eventos.titulosSubstituido(this.dataset.id); });
    $(document).on("click", ".btn-cancelar-cte", function () { eventos.cancelar(this.dataset.id); });
    $(document).on("click", ".btn-carta-cte", function () { eventos.carta(this.dataset.id); });
    $(document).on("click", ".btn-email-cte", function () { documento.email(this.dataset.id); });
    $(document).on("click", ".btn-recuperar-xml", function () { documento.recuperarXml(this.dataset.id); });
    $(document).on("click", ".btn-consultar-sefaz", function () { consultarSefaz(this.dataset.id); });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [0, "desc"];
        const params = new URLSearchParams({ ...lerFiltros(), ordem: ORDENACOES[coluna] || "codigo", direcao, descricao_filtros: descreverFiltros() });
        abrirExportacao({ url: `${base()}/general/cte_consultation/exportar/${formato}?${params}`, formato, tabela, titulo: "Consulta CT-e" });
    });
});
