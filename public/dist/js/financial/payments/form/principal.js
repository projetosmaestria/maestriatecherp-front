import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { carregarTarefas } from "../../titulos_tarefas.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { configBuscaFornecedor, nomeFornecedor, textoFornecedor } from "../../../helpers/buscas/fornecedor.js";
import { configBuscaRetrabalho, textoRetrabalho } from "../../../helpers/buscas/retrabalho.js";
import { abrirAlcada, seloAlcada, subtituloAlcada, alcadaDaSituacao } from "../utils/alcada.js";
import { iniciarBoleto } from "./boleto.js";
import * as parcelamento from "../../../helpers/parcelamento.js";
import { perguntarLoteCriacao } from "../../baixa/lote_contabil.js";

/*
 * Financeiro > Pagamentos: formulário único (create/edit/view) do título de contas a pagar.
 * O vínculo com o faturamento (chave_mvto) nunca é enviado: a API mantém o do título gerado por nota.
 * Aprovação em PUT /contas_pagar/:id/aprovacao (115.16). Auditoria na tabela ct_pagar.
 * Novo pagamento com 2 ou mais parcelas: grade em helpers/parcelamento.js (compartilhada), gravada em POST /contas_pagar/parcelado.
 */

const urlBase = () => window.base_url || "";
let alterado = false;
let titulo = null;
let tiposPagamento = [];

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");

function hoje() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function dataIso(d) {
    const texto = String(d || "").slice(0, 10);
    return /^\d{4}-\d{2}-\d{2}$/.test(texto) && texto > "1900-01-01" ? texto : "";
}

const dataBr = (d) => (dataIso(d) ? dataIso(d).split("-").reverse().join("/") : "");

function dataHora(d) {
    const [dia, hora = ""] = String(d || "").replace("T", " ").split(" ");
    return dataBr(dia) ? `${dataBr(dia)}${hora ? " " + hora.slice(0, 5) : ""}` : "";
}

function moeda(valor) {
    return (parseFloat(valor) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

// "1.234,56" -> 1234.56
function numeroDigitado(texto) {
    const limpo = String(texto ?? "").trim().replace(/[^\d,.-]/g, "");
    if (!limpo) return 0;
    return parseFloat(limpo.includes(",") ? limpo.replace(/\./g, "").replace(",", ".") : limpo) || 0;
}

const valorTexto = (v) => (parseFloat(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Competência gravada como "MM/AAAA" (desktop); aceita também "AAAA-MM"
function competenciaTela(c) {
    const t = String(c || "").trim();
    const iso = t.match(/^(\d{4})-(\d{2})$/);
    return iso ? `${iso[2]}/${iso[1]}` : t;
}

// ---------- Campos de busca ----------

function campoBusca(id, { valor, texto }) {
    $(`#${id}_id`).val(valor ?? "");
    $(`#${id}-texto`).text(texto || "").removeClass("is-invalid");
}

function configCampo(id, formatar, depois) {
    return {
        aoSelecionar: (r) => { campoBusca(id, formatar(r)); alterado = true; if (depois) depois(r); },
        aoLimpar: () => { campoBusca(id, { valor: "", texto: "" }); alterado = true; if (depois) depois(null); },
        temValor: () => !!$(`#${id}_id`).val(),
    };
}

function mostrarPix(f) {
    const pix = f ? textoValido(f.chave_pix) : "";
    $("#fornecedor_pix").toggleClass("d-none", !pix).html(pix ? `<i class="fas fa-qrcode mr-1"></i>Chave PIX do fornecedor: <strong>${escapar(pix)}</strong>` : "");
}

// Centro de custo do título: no parcelamento, as parcelas que estavam com o anterior acompanham a troca
function centroCustoPrincipal() {
    const config = configCampo("centro_custo", (r) => ({ valor: r.codigo, texto: `${r.codigo} - ${r.nome}` }));
    const comTroca = (acao) => (...args) => {
        const anterior = $("#centro_custo_id").val();
        acao(...args);
        parcelamento.centroPrincipalMudou(anterior);
    };
    return { ...config, aoSelecionar: comTroca(config.aoSelecionar), aoLimpar: comTroca(config.aoLimpar) };
}

const BUSCAS = {
    // Busca de fornecedor única do projeto (helpers/buscas/fornecedor.js), com a chave PIX no cartão
    fornecedor: () => abrirBusca({
        ...configBuscaFornecedor({ titulo: "Fornecedor", extras: (r) => [{ icone: "fa-qrcode", texto: textoValido(r.chave_pix) ? "PIX " + r.chave_pix : "" }] }),
        ...configCampo("fornecedor", (r) => ({ valor: r.codigo, texto: textoFornecedor(r) }), mostrarPix),
    }),
    plano_financeiro: () => abrirBusca({
        titulo: "Plano financeiro",
        endpoint: "/plano_financeiro/",
        params: { ativo: "S" },
        placeholder: "Nome ou código",
        ordem: { campo: "nome", ordem: "asc" },
        item: (r) => ({
            codigo: r.codigo,
            titulo: r.nome,
            subtitulo: r.cod_contabil || "",
            selo: r.receita_despesa === "R" ? { texto: "Receita", cor: "success" } : r.receita_despesa === "D" ? { texto: "Despesa", cor: "danger" } : null,
        }),
        ...configCampo("plano_financeiro", (r) => ({ valor: r.codigo, texto: `${r.codigo} - ${r.nome}` })),
    }),
    centro_custo: () => abrirBusca({
        titulo: "Centro de custo",
        endpoint: "/centro_custo/",
        params: { ativo: "S" },
        placeholder: "Nome ou código",
        ordem: { campo: "nome", ordem: "asc" },
        item: (r) => ({ codigo: r.codigo, titulo: r.nome }),
        ...centroCustoPrincipal(),
    }),
    comprador: () => abrirBusca({
        titulo: "Comprador",
        endpoint: "/colaborador/",
        params: { ativo: "S" },
        placeholder: "Nome ou código",
        ordem: { campo: "nome", ordem: "asc" },
        item: (r) => ({ codigo: r.codigo, titulo: r.nome, subtitulo: r.apelido || "", detalhes: [{ icone: "fa-envelope", texto: r.email }] }),
        ...configCampo("comprador", (r) => ({ valor: r.codigo, texto: `${r.codigo} - ${r.nome}` })),
    }),
    // Retrabalho (PPCP) que gerou o gasto: busca única em helpers/buscas/retrabalho.js
    retrabalho: () => abrirBusca({
        ...configBuscaRetrabalho({ titulo: "Retrabalho" }),
        ...configCampo("retrabalho", (r) => ({ valor: r.codigo, texto: textoRetrabalho(r) })),
    }),
    projeto: () => abrirBusca({
        titulo: "Projeto",
        endpoint: "/projeto/",
        params: { ativo: "S" },
        placeholder: "Descrição do projeto",
        ordem: { campo: "id_projeto", ordem: "desc" },
        item: (r) => ({ codigo: r.id_projeto, titulo: r.descricao }),
        ...configCampo("projeto", (r) => ({ valor: r.id_projeto, texto: `${r.id_projeto} - ${r.descricao}` }), () => campoBusca("atividade", { valor: "", texto: "" })),
    }),
    atividade: () => {
        const projeto = $("#projeto_id").val();
        abrirBusca({
            titulo: projeto ? `Atividades do projeto ${projeto}` : "Atividade do projeto",
            endpoint: "/projeto_atividade/",
            params: () => (projeto ? { id_projeto: projeto } : {}),
            placeholder: "Descrição da atividade",
            ordem: { campo: "id_atividade", ordem: "desc" },
            item: (r) => ({ codigo: r.id_atividade, titulo: r.descricao }),
            ...configCampo("atividade", (r) => ({ valor: r.id_atividade, texto: `${r.id_atividade} - ${r.descricao}` })),
        });
    },
};

// ---------- Listas ----------

async function carregarEmpresas() {
    const resposta = await api_get("/empresa/", { situacao: "A", limit: 100, offset: 0 }).catch(() => null);
    const lista = resposta && Array.isArray(resposta.data) ? resposta.data : [];
    $("#filial").html('<option value="">Selecione</option>' + lista
        .map((e) => `<option value="${e.codigo}">${escapar(`${e.codigo} - ${e.nome_fantasia || e.razao_social}`)}</option>`).join(""));
    if (lista.length === 1 && !$("#id").length) $("#filial").val(lista[0].codigo);
}

async function carregarTiposPagamento() {
    const resposta = await api_get("/tipo_recebimento/", { ativo: "S", limit: 200, offset: 0, ordem: JSON.stringify([{ campo: "nome", ordem: "asc" }]) }).catch(() => null);
    tiposPagamento = resposta && Array.isArray(resposta.data) ? resposta.data : [];
    preencherTipos();
}

// Formas de pagamento da empresa escolhida (o cadastro é por empresa)
function preencherTipos(selecionado) {
    const filial = String($("#filial").val() || "");
    const atual = String(selecionado ?? $("#tipo_pagamento").val() ?? "");
    const lista = tiposPagamento.filter((t) => !filial || !t.filial || String(t.filial) === filial || String(t.codigo) === atual);
    $("#tipo_pagamento").html('<option value="">Selecione</option>' + lista
        .map((t) => `<option value="${t.codigo}">${escapar(t.nome)}</option>`).join(""));
    if (atual && !lista.some((t) => String(t.codigo) === atual)) {
        $("#tipo_pagamento").append(`<option value="${escapar(atual)}">Forma ${escapar(atual)}</option>`);
    }
    $("#tipo_pagamento").val(atual);
}

// ---------- Aprovação ----------

function situacaoPagamento(t) {
    if (parseFloat(t.valor_pago) > 0 || dataIso(t.data_pagamento)) {
        return `<span class="badge badge-success">Pago</span> <span class="grid-subtitulo">${moeda(t.valor_pago)}${dataBr(t.data_pagamento) ? " em " + dataBr(t.data_pagamento) : ""}</span>`;
    }
    const venc = dataIso(t.vencimento);
    if (venc && venc < hoje()) return '<span class="badge badge-danger">Vencido</span> <span class="grid-subtitulo">em aberto</span>';
    if (venc === hoje()) return '<span class="badge badge-warning">Vence hoje</span>';
    return '<span class="badge badge-light border">A vencer</span>';
}

/** Título na aprovação por alçada: mostra o estado da cadeia e o botão do painel (sem Aprovar/Retirar). */
function preencherAlcada(t) {
    $("#aprovacao_info").html(`${seloAlcada(t.alcada)} <span class="grid-subtitulo">${escapar(subtituloAlcada(t.alcada, t))}</span>
        <button type="button" class="btn btn-sm btn-outline-primary" id="btn_ver_alcada"><i class="fas fa-sitemap mr-1"></i>Ver aprovação por alçada</button>`);
    $("#aprovacao_info").siblings(".ajuda").text("Este título está na aprovação por alçada: a liberação do pagamento é feita pela cadeia de aprovadores (painel ao lado ou aplicativo).");
    $("#pagamento_info").html(situacaoPagamento(t));
    $("#selos_titulo").html(seloAlcada(t.alcada));
}

/** Depois de uma ação no painel da alçada: relê a situação e redesenha o bloco. */
async function atualizarAlcada() {
    const id = $("#id").val();
    const r = await api_requisicao("GET", `/alcadas/situacoes?codigos=${encodeURIComponent(id)}`);
    if (!r.ok || !titulo) return;
    titulo.alcada = alcadaDaSituacao(r.dados && r.dados[String(id)]);
    preencherAprovacao(titulo);
}

function preencherAprovacao(t) {
    if (t.alcada) return preencherAlcada(t);
    const pago = parseFloat(t.valor_pago) > 0 || dataIso(t.data_pagamento);
    const aviso = avisoPermissao("aprovar");
    const atributos = aviso ? `data-sem-permissao="${escapar(aviso)}"` : `data-aprovar="${t.aprovado ? 0 : 1}"`;
    const quem = t.aprovado
        ? [t.aprovador ? "por " + (t.aprovador.nome || "usuário " + t.aprovador.codigo) : "", t.data_aprovacao ? "em " + dataHora(t.data_aprovacao) : ""].filter(Boolean).join(" ")
        : "";
    const botao = t.aprovado
        ? (pago ? "" : `<button type="button" class="btn btn-sm btn-outline-secondary" id="btn_aprovacao" ${atributos}>Retirar aprovação</button>`)
        : `<button type="button" class="btn btn-sm btn-success" id="btn_aprovacao" ${atributos}><i class="fas fa-check mr-1"></i>Aprovar pagamento</button>`;
    $("#aprovacao_info").html(`${t.aprovado ? '<span class="badge badge-success"><i class="fas fa-check mr-1"></i>Aprovado</span>' : '<span class="badge badge-warning">Aguardando aprovação</span>'}
        <span class="grid-subtitulo">${escapar(quem)}</span>${botao}`);
    $("#pagamento_info").html(situacaoPagamento(t));
    $("#selos_titulo").html(`${t.aprovado ? '<span class="badge badge-success">Aprovado</span>' : '<span class="badge badge-warning">Aguardando aprovação</span>'}`);
}

async function alterarAprovacao(aprovar) {
    if (!aprovar) {
        const confirmacao = await Swal.fire({
            icon: "question", title: "Retirar a aprovação?", text: "O título volta a aguardar aprovação para ser pago.",
            showCancelButton: true, confirmButtonText: "Retirar aprovação", cancelButtonText: "Cancelar",
        });
        if (!confirmacao.isConfirmed) return;
    }
    const resultado = await api_requisicao("PUT", `/contas_pagar/${$("#id").val()}/aprovacao`, { aprovado: aprovar });
    if (!resultado.ok) {
        avisarErroApi(resultado, "Não foi possível alterar a aprovação");
        return;
    }
    toastr["success"](aprovar ? "Pagamento aprovado." : "Aprovação retirada.");
    titulo = resultado.dados || titulo;
    preencherAprovacao(titulo);
    $("#secao_historico .historico-lista").empty();
}

// ---------- Carga e gravação ----------

function preencher(t, modo) {
    titulo = t;
    const filial = t.filial && typeof t.filial === "object" ? t.filial.codigo : t.filial;
    $("#filial").val(filial || "");
    preencherTipos(t.tipo_pagamento && typeof t.tipo_pagamento === "object" ? t.tipo_pagamento.codigo : t.tipo_pagamento);

    const f = t.fornecedor && typeof t.fornecedor === "object" ? t.fornecedor : null;
    campoBusca("fornecedor", f ? { valor: f.codigo, texto: `${f.codigo} - ${nomeFornecedor(f)}` } : { valor: t.fornecedor || "", texto: t.fornecedor ? `${t.fornecedor} - ${t.fornecedor_nome || ""}` : "" });
    mostrarPix(f || { chave_pix: t.chave_pix });

    $("#documento").val(t.documento || "");
    $("#parcela").val(t.parcela || 1);
    $("#valor").val(valorTexto(t.valor));
    $("#vencimento").val(dataIso(t.vencimento));
    $("#competencia").val(competenciaTela(t.competencia));
    $("#data_lancamento").val(dataIso(t.data_lancamento));
    $("#historico").val(typeof t.historico === "string" ? t.historico : "");

    const plano = t.plano_financeiro;
    campoBusca("plano_financeiro", plano ? { valor: plano.codigo, texto: `${plano.codigo} - ${plano.nome}` } : { valor: "", texto: "" });
    const centro = t.centro_custo && typeof t.centro_custo === "object" ? t.centro_custo : null;
    campoBusca("centro_custo", centro ? { valor: centro.codigo, texto: `${centro.codigo} - ${centro.nome}` } : { valor: "", texto: "" });
    const comprador = t.comprador && typeof t.comprador === "object" ? t.comprador : null;
    campoBusca("comprador", comprador ? { valor: comprador.codigo, texto: `${comprador.codigo} - ${comprador.nome}` } : { valor: "", texto: "" });
    const projeto = t.id_projeto && typeof t.id_projeto === "object" ? t.id_projeto : null;
    campoBusca("projeto", projeto ? { valor: projeto.id_projeto, texto: `${projeto.id_projeto} - ${projeto.descricao}` } : { valor: "", texto: "" });
    campoBusca("atividade", t.id_atividade ? { valor: t.id_atividade, texto: `${t.id_atividade}` } : { valor: "", texto: "" });
    campoBusca("retrabalho", { valor: t.retrabalho_id || "", texto: t.retrabalho_id ? t.retrabalho_texto || String(t.retrabalho_id) : "" });
    if (projeto || t.retrabalho_id) $("#secao_projeto").addClass("show");

    $("#pagamento_subtitulo").text(`${f ? nomeFornecedor(f) : ""}${t.documento ? " · doc. " + t.documento : ""}`);

    // Título gerado por faturamento: o vínculo com a nota é mantido pela API
    if (t.cad_nf) {
        $("#aviso_faturamento").removeClass("d-none").html(
            `<i class="fas fa-file-invoice mr-1"></i>Título gerado pelo faturamento <strong>nº ${escapar(t.numero_nf || t.cad_nf)}</strong>. ` +
            `<a class="alert-link" href="${urlBase()}/financial/billings/view/${t.cad_nf}">Abrir faturamento</a>` +
            (modo === "edit" ? '<div class="ajuda mb-0">Empresa, fornecedor e parcela vêm da nota e não são alterados aqui.</div>' : "")
        );
        if (modo === "edit") {
            $("#filial, #parcela").prop("disabled", true);
            $("#fornecedor-buscar").prop("disabled", true);
        }
    }
    if (modo !== "create") preencherAprovacao(t);
}

function coletar() {
    const inteiro = (seletor) => parseInt($(seletor).val(), 10) || 0;
    const dados = {
        filial: inteiro("#filial"),
        fornecedor: inteiro("#fornecedor_id"),
        documento: $("#documento").val().trim(),
        parcela: inteiro("#parcela") || 1,
        valor: numeroDigitado($("#valor").val()),
        vencimento: $("#vencimento").val(),
        competencia: $("#competencia").val().trim(),
        data_lancamento: $("#data_lancamento").val() || hoje(),
        tipo_pagamento: inteiro("#tipo_pagamento"),
        centro_custo: inteiro("#plano_financeiro_id"),
        depart: inteiro("#centro_custo_id"),
        comprador: inteiro("#comprador_id"),
        id_projeto: inteiro("#projeto_id") || null,
        id_atividade: inteiro("#atividade_id") || null,
        retrabalho_id: inteiro("#retrabalho_id") || null,
        historico: $("#historico").val(),
    };
    if (titulo && titulo.cad_nf) {
        // Dados que vêm da nota não são reenviados
        delete dados.filial;
        delete dados.fornecedor;
        delete dados.parcela;
    }
    return dados;
}

function validar() {
    const pendentes = [];
    $(".is-invalid").removeClass("is-invalid");
    const pendente = (campo, texto) => pendentes.push({ campo, texto });

    if (!$("#filial").val()) pendente("#filial", "Empresa");
    if (!$("#fornecedor_id").val()) pendente("#fornecedor-texto", "Fornecedor");
    if (!(numeroDigitado($("#valor").val()) > 0)) pendente("#valor", "Valor (maior que zero)");
    if (!$("#vencimento").val()) pendente("#vencimento", "Vencimento");
    const competencia = parcelamento.ativo() ? "" : $("#competencia").val().trim();
    if (competencia && !/^(0[1-9]|1[0-2])\/\d{4}$/.test(competencia)) pendente("#competencia", "Competência (MM/AAAA)");
    if (!$("#tipo_pagamento").val()) pendente("#tipo_pagamento", "Forma de pagamento");
    if (!$("#plano_financeiro_id").val()) pendente("#plano_financeiro-texto", "Plano financeiro");
    if ($("#atividade_id").val() && !$("#projeto_id").val()) pendente("#projeto-texto", "Projeto (a atividade exige o projeto)");
    parcelamento.pendencias().forEach((p) => pendente(p.campo, p.texto));

    if (!pendentes.length) return true;
    pendentes.forEach((p) => $(p.campo).addClass("is-invalid"));
    Swal.fire({
        icon: "warning",
        title: "Revise os campos",
        html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${p.texto}</li>`).join("")}</ul>`,
    }).then(() => $(pendentes[0].campo).trigger("focus"));
    return false;
}

// Teto de gastos (parâmetro ATIVAR_TETO_GASTOS): a API responde 403 com a competência, o teto, o já lançado e o caminho da 115.22
function avisarGravacao(resultado, titulo) {
    if (resultado.status === 403 && resultado.dados && resultado.dados.teto_gastos) {
        return Swal.fire({ icon: "warning", title: "Acima do teto de gastos", html: resultado.mensagem, confirmButtonText: "Entendi" });
    }
    return avisarErroApi(resultado, titulo);
}

// Listagem filtrada pelo documento das parcelas recém-gravadas (filtros padrão, sem filtro avançado)
function listagemDoDocumento(documento) {
    try {
        sessionStorage.setItem("pagamentos_filtros", JSON.stringify({ texto: documento, situacao: "pendentes", aprovado: "", filial: "", data_inicial: "", data_final: "", agrupamento: "gerado" }));
        sessionStorage.removeItem("pagamentos_filtro_avancado");
    } catch (e) { /* armazenamento indisponível: abre com os filtros que estiverem salvos */ }
    location.href = urlBase() + "/financial/payments";
}

async function salvarParcelado() {
    const { quantidade, total } = parcelamento.resumoGravacao();
    const confirmacao = await Swal.fire({
        icon: "question", title: `Gravar ${quantidade} parcelas?`,
        html: `Serão lançados ${quantidade} títulos a pagar, somando <strong>${moeda(total)}</strong>.`,
        showCancelButton: true, confirmButtonText: "Gravar parcelas", cancelButtonText: "Revisar",
    });
    if (!confirmacao.isConfirmed) return;

    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const titulo = coletar();
    ["documento", "parcela", "valor", "vencimento", "competencia"].forEach((c) => delete titulo[c]);
    const resultado = await api_requisicao("POST", "/contas_pagar/parcelado", { titulo, parcelas: parcelamento.paraGravar() });
    $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');

    if (!resultado.ok) {
        if (resultado.status === 422) {
            Swal.fire({ icon: "warning", title: "Nenhuma parcela foi gravada", html: resultado.mensagem || "Revise os dados e tente novamente." });
        } else {
            avisarGravacao(resultado, "Não foi possível salvar as parcelas");
        }
        return;
    }
    alterado = false;
    toastr["success"](`${resultado.dados.quantidade} parcelas cadastradas.`, "Sucesso");
    setTimeout(() => listagemDoDocumento($("#documento").val().trim()), 600);
}

async function salvar(modo) {
    if (!validar()) return;
    if (modo === "create" && parcelamento.ativo()) return salvarParcelado();

    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const dados = coletar();
    if (modo === "create") Object.assign(dados, { valor_pago: 0, parcial: "N", desconto: 0, juros: 0 });
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/contas_pagar/" + $("#id").val(), dados)
        : await api_requisicao("POST", "/contas_pagar/", dados);
    $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');

    // 403 com o caminho da permissão; 422 com a lista dos campos (mensagens da API). Os dados ficam na tela.
    if (!resultado.ok) {
        if (resultado.status === 422) {
            Swal.fire({ icon: "warning", title: "Não foi possível salvar o pagamento", html: resultado.mensagem || "Revise os dados e tente novamente." });
        } else {
            avisarGravacao(resultado, "Não foi possível salvar o pagamento");
        }
        return;
    }

    alterado = false;
    toastr["success"](modo === "edit" ? "Pagamento atualizado." : "Pagamento cadastrado.", "Sucesso");
    const codigo = modo === "edit" ? $("#id").val() : resultado.dados && resultado.dados.codigo;
    // Estrutura contábil que contabiliza a criação do título: pergunta e abre o lote antes de sair (baixa/lote_contabil.js)
    if (modo === "create" && codigo) await perguntarLoteCriacao({ tipo: "P", codigo });
    setTimeout(() => (location.href = urlBase() + (codigo ? "/financial/payments/view/" + codigo : "/financial/payments")), 600);
}

async function carregar(modo) {
    const resultado = await api_requisicao("GET", "/contas_pagar/" + $("#id").val());
    if (!resultado.ok || !resultado.dados || !resultado.dados.codigo) {
        await avisarErroApi(resultado.status ? resultado : { status: 404, mensagem: "Título não encontrado." }, "Pagamento não disponível");
        location.href = urlBase() + "/financial/payments";
        return;
    }
    preencher(resultado.dados, modo);
}

export function iniciarFormulario(modo) {
    $(async function () {
        await Promise.all([carregarEmpresas(), carregarTiposPagamento()]);
        $("#filial").on("change", () => preencherTipos());

        if (modo !== "create") {
            await carregar(modo);
            iniciarHistorico({ tabela: "ct_pagar", registroId: $("#id").val() });
            carregarTarefas("G", $("#id").val());
            iniciarBoleto($("#id").val());
            $(document).on("click", "#btn_aprovacao[data-aprovar]", function () { alterarAprovacao(String($(this).data("aprovar")) === "1"); });
            $(document).on("click", "#btn_ver_alcada", () => abrirAlcada($("#id").val(), { aoAlterar: atualizarAlcada }));
        } else {
            $("#data_lancamento").val(hoje());
            const d = new Date();
            $("#competencia").val(`${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`);
        }
        if (modo === "view") return;

        Object.entries(BUSCAS).forEach(([id, abrir]) => {
            $(`#${id}-buscar`).on("click", abrir);
            $(`#${id}-texto`).on("click keydown", (e) => {
                if (e.type === "keydown" && e.key !== "Enter" && e.key !== " ") return;
                if ($(`#${id}-buscar`).prop("disabled")) return;
                e.preventDefault();
                abrir();
            });
        });
        $("#valor").on("blur", function () { if ($(this).val().trim()) $(this).val(valorTexto(numeroDigitado($(this).val()))); });
        $("#competencia").on("input", function () {
            const d = $(this).val().replace(/\D/g, "").slice(0, 6);
            $(this).val(d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d);
        });

        $("#form-pagamento").on("input change", () => (alterado = true));
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-pagamento").on("keydown", "input", (e) => {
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
        if (modo === "create") {
            parcelamento.iniciarParcelamento({ alterou: () => (alterado = true), tamanhoDocumento: 30, campoCentro: "depart" });
            $("#fornecedor-texto").trigger("focus");
        }
    });
}
