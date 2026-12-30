import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { carregarTarefas } from "../../titulos_tarefas.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { configBuscaCliente } from "../../../helpers/buscas/cliente.js";
import {
    configBuscaPlanoFinanceiro, textoPlanoFinanceiro, configBuscaCentroCusto, textoCentroCusto, configBuscaProjeto, textoProjeto,
    configBuscaAtividade, textoAtividade,
} from "../../../helpers/buscas/financeiro.js";
import * as parcelamento from "../../../helpers/parcelamento.js";
import { perguntarLoteCriacao } from "../../baixa/lote_contabil.js";

/*
 * Financeiro > Contas a receber: formulário único (create/edit/view) do título a receber.
 * A API devolve em `edicao` o que este usuário não pode alterar no título (baixado: só histórico 142.01 e competência
 * 142.03; de faturamento: campos pelo 141; data de lançamento só com 102.13) e o bloqueio total (agrupado, descontado,
 * repasse). Esses campos ficam desabilitados com o motivo; a API confere de novo ao gravar (403/422/409).
 * Valor pago, data e caixa nunca são enviados: a baixa é feita pela listagem (serviço único de baixa).
 * Novo recebimento com 2 ou mais parcelas: grade em helpers/parcelamento.js (compartilhada), gravada em POST /contas_receber/parcelado.
 */

const urlBase = () => window.base_url || "";
let alterado = false;
let titulo = null;
let tipos = [];
let series = [];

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
const moeda = (valor) => (parseFloat(valor) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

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
    const iso = t.match(/^(\d{4})-(\d{2})/);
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

// Centro de custo do título: no parcelamento, as parcelas que estavam com o anterior acompanham a troca
function centroCustoPrincipal() {
    const config = configCampo("centro_custo", (r) => ({ valor: r.codigo, texto: textoCentroCusto(r) }));
    const comTroca = (acao) => (...args) => {
        const anterior = $("#centro_custo_id").val();
        acao(...args);
        parcelamento.centroPrincipalMudou(anterior);
    };
    return { ...config, aoSelecionar: comTroca(config.aoSelecionar), aoLimpar: comTroca(config.aoLimpar) };
}

const nomeCliente = (c) => textoValido(c.nome) || textoValido(c.apelido) || `Cliente ${c.codigo}`;

const BUSCAS = {
    // Busca de cliente única do projeto (helpers/buscas/cliente.js)
    cliente: () => abrirBusca({
        ...configBuscaCliente({ titulo: "Cliente" }),
        ...configCampo("cliente", (r) => ({ valor: r.codigo, texto: `${r.codigo} - ${nomeCliente(r)}` })),
    }),
    // Buscas compartilhadas dos cadastros financeiros (helpers/buscas/financeiro.js)
    plano_financeiro: () => abrirBusca({
        ...configBuscaPlanoFinanceiro(),
        ...configCampo("plano_financeiro", (r) => ({ valor: r.codigo, texto: textoPlanoFinanceiro(r) })),
    }),
    centro_custo: () => abrirBusca({
        ...configBuscaCentroCusto(),
        ...centroCustoPrincipal(),
    }),
    vendedor: () => abrirBusca({
        titulo: "Vendedor",
        endpoint: "/colaborador/",
        params: { ativo: "S" },
        placeholder: "Nome ou código",
        ordem: { campo: "nome", ordem: "asc" },
        item: (r) => ({ codigo: r.codigo, titulo: r.nome, subtitulo: r.apelido || "", detalhes: [{ icone: "fa-envelope", texto: r.email }] }),
        ...configCampo("vendedor", (r) => ({ valor: r.codigo, texto: `${r.codigo} - ${r.nome}` })),
    }),
    projeto: () => abrirBusca({
        ...configBuscaProjeto(),
        ...configCampo("projeto", (r) => ({ valor: r.id_projeto, texto: textoProjeto(r) }), () => campoBusca("atividade", { valor: "", texto: "" })),
    }),
    atividade: () => {
        const projeto = $("#projeto_id").val();
        if (!projeto) return toastr["info"]("Escolha o projeto antes da atividade.");
        abrirBusca({
            ...configBuscaAtividade(projeto),
            ...configCampo("atividade", (r) => ({ valor: r.id_atividade, texto: textoAtividade(r) })),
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

async function carregarListas() {
    const [t, s] = await Promise.all([
        api_get("/tipo_recebimento/", { ativo: "S", limit: 200, offset: 0, ordem: JSON.stringify([{ campo: "nome", ordem: "asc" }]) }).catch(() => null),
        api_get("/serie/", { limit: 200, offset: 0 }).catch(() => null),
    ]);
    tipos = t && Array.isArray(t.data) ? t.data : [];
    series = s && Array.isArray(s.data) ? s.data : [];
    preencherListas();
}

// Tipos de recebimento e séries da empresa escolhida (os dois cadastros são por empresa)
function preencherListas(tipoSelecionado, serieSelecionada) {
    const filial = String($("#filial").val() || "");
    const tipoAtual = String(tipoSelecionado ?? $("#tipo_recebimento").val() ?? "");
    const listaTipos = tipos.filter((x) => !filial || !x.filial || String(x.filial) === filial || String(x.codigo) === tipoAtual);
    $("#tipo_recebimento").html('<option value="">Selecione</option>' + listaTipos.map((x) => `<option value="${x.codigo}">${escapar(x.nome)}</option>`).join(""));
    if (tipoAtual && !listaTipos.some((x) => String(x.codigo) === tipoAtual)) $("#tipo_recebimento").append(`<option value="${escapar(tipoAtual)}">Tipo ${escapar(tipoAtual)}</option>`);
    $("#tipo_recebimento").val(tipoAtual);

    const serieAtual = String(serieSelecionada ?? $("#serie").val() ?? "0");
    const listaSeries = series.filter((x) => !filial || String(x.filial) === filial || String(x.codigo) === serieAtual);
    $("#serie").html('<option value="0">(Nenhuma)</option>' + listaSeries.map((x) => `<option value="${x.codigo}">${escapar(x.nome)} (cód. ${x.codigo})</option>`).join(""));
    if (serieAtual !== "0" && serieAtual && !listaSeries.some((x) => String(x.codigo) === serieAtual)) $("#serie").append(`<option value="${escapar(serieAtual)}">Série ${escapar(serieAtual)}</option>`);
    $("#serie").val(serieAtual || "0");
}

function atualizarTotal() {
    const total = numeroDigitado($("#valor").val()) + numeroDigitado($("#acrescimo").val()) + numeroDigitado($("#juros").val()) - numeroDigitado($("#desconto").val());
    $("#total_receber").val(valorTexto(total));
}

// ---------- Travas (campos que o usuário não pode alterar neste título) ----------

const CAMPOS_TELA = {
    filial: ["#filial"], cliente: ["#cliente-buscar", "#cliente-texto"], documento: ["#documento"], valor: ["#valor"], vencimento: ["#vencimento"],
    competencia: ["#competencia"], data_lancamento: ["#data_lancamento"], serie: ["#serie"], tipo_recebimento: ["#tipo_recebimento"],
    plano_financeiro: ["#plano_financeiro-buscar", "#plano_financeiro-texto"], centro_custo: ["#centro_custo-buscar", "#centro_custo-texto"],
    vendedor: ["#vendedor-buscar", "#vendedor-texto"], historico: ["#historico"], acrescimo: ["#acrescimo"], desconto: ["#desconto"], juros: ["#juros"],
    desconto_pontualidade: ["#desconto_pontualidade"], prazo_pontualidade: ["#prazo_pontualidade"], num_bloqueto: ["#num_bloqueto"], provisao: ["#provisao"],
    id_projeto: ["#projeto-buscar", "#projeto-texto"], id_atividade: ["#atividade-buscar", "#atividade-texto"],
};

function aplicarTravas(edicao) {
    if (!edicao) return;
    if (edicao.bloqueio) {
        $("#aviso_bloqueio").removeClass("d-none").html(`<i class="fas fa-lock mr-1"></i>${escapar(edicao.bloqueio)}`);
        Object.values(CAMPOS_TELA).flat().forEach((s) => $(s).prop("disabled", true).addClass("bg-light").attr("data-travado", "1"));
        $("#btn_salvar").prop("disabled", true);
        return;
    }
    for (const [campo, trava] of Object.entries(edicao.travas || {})) {
        (CAMPOS_TELA[campo] || []).forEach((s) => $(s).prop("disabled", true).addClass("bg-light").attr("data-travado", "1"));
        const $grupo = $(CAMPOS_TELA[campo] ? CAMPOS_TELA[campo][0] : null).closest(".form-group");
        if ($grupo.length && !$grupo.find(".ajuda-trava").length) {
            const texto = String(trava.motivo || "").replace(/<br>/g, " ").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
            $grupo.append(`<div class="ajuda ajuda-trava"><i class="fas fa-lock mr-1"></i>${escapar(texto.length > 160 ? `${texto.slice(0, 160)}…` : texto)}</div>`);
        }
    }
}

// ---------- Carga e gravação ----------

const SITUACOES = {
    recebido: ["Recebido", "success"], vencido: ["Vencido", "danger"], vence_hoje: ["Vence hoje", "warning"], aberto: ["A vencer", "light border"],
    agrupado: ["Agrupado", "secondary"], perdido: ["Perdido", "dark"], cartorio: ["Em cartório", "danger"], caucao: ["Em caução", "info"], descontado: ["Descontado", "primary"],
};

function preencher(t, modo) {
    titulo = t;
    const filial = t.filial && typeof t.filial === "object" ? t.filial.codigo : t.filial;
    $("#filial").val(filial || "");
    preencherListas(t.tipo_recebimento && typeof t.tipo_recebimento === "object" ? t.tipo_recebimento.codigo : t.tipo_recebimento, t.serie && typeof t.serie === "object" ? t.serie.codigo : (t.serie || 0));

    const c = t.cliente || null;
    campoBusca("cliente", c ? { valor: c.codigo, texto: `${c.codigo} - ${nomeCliente(c)}` } : { valor: "", texto: "" });
    $("#documento").val(t.documento || "");
    $("#parcela").val(t.parcela || 1);
    $("#valor").val(valorTexto(t.valor));
    $("#vencimento").val(dataIso(t.vencimento));
    $("#competencia").val(competenciaTela(t.competencia));
    $("#data_lancamento").val(dataIso(t.data_lancamento));
    $("#historico").val(typeof t.historico === "string" ? t.historico : "");
    $("#acrescimo").val(valorTexto(t.acrescimo));
    $("#desconto").val(valorTexto(t.desconto));
    $("#juros").val(valorTexto(t.juros));
    $("#desconto_pontualidade").val(valorTexto(t.desconto_pontualidade));
    $("#prazo_pontualidade").val(t.prazo_pontualidade || "");
    $("#num_bloqueto").val(t.num_bloqueto || "");
    $("#linha_digitavel").val(t.linha_digitavel || "");
    $("#provisao").prop("checked", !!t.provisao);
    atualizarTotal();

    const plano = t.plano_financeiro;
    campoBusca("plano_financeiro", plano ? { valor: plano.codigo, texto: `${plano.codigo} - ${plano.nome}` } : { valor: "", texto: "" });
    const centro = t.centro_custo && typeof t.centro_custo === "object" ? t.centro_custo : null;
    campoBusca("centro_custo", centro ? { valor: centro.codigo, texto: `${centro.codigo} - ${centro.nome}` } : { valor: "", texto: "" });
    const vendedor = t.vendedor && typeof t.vendedor === "object" ? t.vendedor : null;
    campoBusca("vendedor", vendedor ? { valor: vendedor.codigo, texto: `${vendedor.codigo} - ${vendedor.nome || vendedor.apelido}` } : { valor: "", texto: "" });
    const projeto = t.id_projeto && typeof t.id_projeto === "object" ? t.id_projeto : null;
    campoBusca("projeto", projeto ? { valor: projeto.id_projeto, texto: `${projeto.id_projeto} - ${projeto.descricao}` } : { valor: "", texto: "" });
    const atividade = t.atividade || null;
    campoBusca("atividade", atividade ? { valor: atividade.id_atividade, texto: `${atividade.id_atividade} - ${atividade.descricao}` } : { valor: t.id_atividade || "", texto: t.id_atividade ? String(t.id_atividade) : "" });
    if (projeto) $("#secao_projeto").addClass("show");
    if (Number(t.acrescimo) || Number(t.desconto) || Number(t.juros) || Number(t.desconto_pontualidade)) $("#secao_valores").addClass("show");
    if (t.num_bloqueto || t.linha_digitavel || t.provisao) $("#secao_cobranca").addClass("show");

    $("#recebimento_subtitulo").text(`${c ? nomeCliente(c) : ""}${t.documento ? " · doc. " + t.documento : ""}`);
    const [rotulo, cor] = SITUACOES[t.situacao] || ["—", "secondary"];
    $("#selos_titulo").html(`<span class="badge badge-${cor}">${rotulo}</span>${t.provisao ? ' <span class="badge badge-light border">Provisão</span>' : ""}`);
    $("#recebimento_info").html(t.situacao === "recebido"
        ? `<span class="badge badge-success">Recebido</span> <span class="grid-subtitulo">${moeda(t.valor_pago)}${dataBr(t.data_pagamento) ? " em " + dataBr(t.data_pagamento) : ""}${Number(t.juros) || Number(t.multa) ? ` · juros/multa ${moeda((Number(t.juros) || 0) + (Number(t.multa) || 0))}` : ""}${Number(t.desconto) ? ` · desconto ${moeda(t.desconto)}` : ""}</span>`
        : `<span class="badge badge-${cor}">${rotulo}</span> <span class="grid-subtitulo">em aberto${dataBr(t.vencimento) ? ` · vence ${dataBr(t.vencimento)}` : ""}</span>`);

    // Título gerado por faturamento: o vínculo com a nota é mantido pela API
    if (t.cad_nf) {
        const nf = t.chave_mvto || {};
        $("#aviso_faturamento").removeClass("d-none").html(
            `<i class="fas fa-file-invoice mr-1"></i>Título gerado pelo faturamento <strong>nº ${escapar(t.numero_nf || t.cad_nf)}${nf.serie ? ` (${escapar(nf.serie)})` : ""}</strong>. ` +
            `<a class="alert-link" href="${urlBase()}/financial/billings/view/${t.cad_nf}">Abrir faturamento</a>` +
            (modo === "edit" ? '<div class="ajuda mb-0">Cliente e vendedor vêm da nota; os demais campos seguem as permissões de "Provenientes de faturamento" (141).</div>' : ""));
    }
    if (t.situacao === "recebido" && modo === "edit") {
        $("#aviso_recebido").removeClass("d-none").html('<i class="fas fa-check-circle mr-1 text-success"></i>Título já recebido: só o histórico e a competência podem ser alterados (permissões 142.01 e 142.03). Para mudar os outros campos, estorne a baixa pela listagem.');
    }
    if (modo === "edit") aplicarTravas(t.edicao);
}

function coletar() {
    const inteiro = (seletor) => parseInt($(seletor).val(), 10) || 0;
    const dados = {
        filial: inteiro("#filial"),
        cliente: inteiro("#cliente_id"),
        documento: $("#documento").val().trim(),
        valor: numeroDigitado($("#valor").val()),
        vencimento: $("#vencimento").val(),
        competencia: $("#competencia").val().trim(),
        data_lancamento: $("#data_lancamento").val() || hoje(),
        serie: inteiro("#serie"),
        tipo_recebimento: inteiro("#tipo_recebimento"),
        plano_financeiro: inteiro("#plano_financeiro_id"),
        centro_custo: inteiro("#centro_custo_id"),
        vendedor: inteiro("#vendedor_id"),
        historico: $("#historico").val(),
        acrescimo: numeroDigitado($("#acrescimo").val()),
        desconto: numeroDigitado($("#desconto").val()),
        juros: numeroDigitado($("#juros").val()),
        desconto_pontualidade: numeroDigitado($("#desconto_pontualidade").val()),
        prazo_pontualidade: inteiro("#prazo_pontualidade"),
        num_bloqueto: $("#num_bloqueto").val().trim(),
        provisao: $("#provisao").is(":checked") ? "S" : "N",
        id_projeto: inteiro("#projeto_id") || null,
        id_atividade: inteiro("#atividade_id") || null,
    };
    if (!$("#id").length) dados.parcela = inteiro("#parcela") || 1;
    // Campos travados neste título não são reenviados (a API recusaria a mudança)
    if (titulo && titulo.edicao) Object.keys(titulo.edicao.travas || {}).forEach((c) => delete dados[c]);
    return dados;
}

function validar() {
    const pendentes = [];
    $(".is-invalid").removeClass("is-invalid");
    const pendente = (campo, texto) => { if (!$(campo).attr("data-travado")) pendentes.push({ campo, texto }); };

    if (!$("#filial").val()) pendente("#filial", "Empresa");
    if (!$("#cliente_id").val()) pendente("#cliente-texto", "Cliente");
    if (!$("#documento").val().trim()) pendente("#documento", "Documento");
    if (!(numeroDigitado($("#valor").val()) > 0)) pendente("#valor", "Valor (maior que zero)");
    if (!$("#vencimento").val()) pendente("#vencimento", "Vencimento");
    if (!parcelamento.ativo() && !/^(0[1-9]|1[0-2])\/\d{4}$/.test($("#competencia").val().trim())) pendente("#competencia", "Competência (MM/AAAA)");
    if (!$("#tipo_recebimento").val()) pendente("#tipo_recebimento", "Tipo de recebimento");
    if (!$("#plano_financeiro_id").val()) pendente("#plano_financeiro-texto", "Plano financeiro");
    if (!$("#vendedor_id").val()) pendente("#vendedor-texto", "Vendedor");
    if ($("#atividade_id").val() && !$("#projeto_id").val()) pendente("#projeto-texto", "Projeto (a atividade exige o projeto)");
    ["#acrescimo", "#desconto", "#juros", "#desconto_pontualidade"].forEach((s) => { if (numeroDigitado($(s).val()) < 0) pendente(s, `${$(`label[for=${s.slice(1)}]`).text()} (não pode ser negativo)`); });
    parcelamento.pendencias().forEach((p) => pendente(p.campo, p.texto));

    if (!pendentes.length) return true;
    pendentes.forEach((p) => $(p.campo).addClass("is-invalid"));
    Swal.fire({
        icon: "warning",
        title: "Revise os campos",
        html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${p.texto}</li>`).join("")}</ul>`,
    }).then(() => {
        const $c = $(pendentes[0].campo);
        $c.closest(".collapse").addClass("show");
        $c.trigger("focus");
    });
    return false;
}

// Listagem filtrada pelo documento das parcelas recém-gravadas (filtros padrão, sem filtro avançado)
function listagemDoDocumento(documento) {
    try {
        sessionStorage.setItem("recebimentos_filtros", JSON.stringify({ situacao: "pendentes", texto: documento, filial: "", tipo_data: "vencimento", data_inicial: "", data_final: "", agrupamento: "gerado" }));
        sessionStorage.removeItem("recebimentos_filtro_avancado");
    } catch (e) { /* armazenamento indisponível: abre com os filtros que estiverem salvos */ }
    location.href = urlBase() + "/financial/receipts";
}

async function salvarParcelado() {
    const { quantidade, total } = parcelamento.resumoGravacao();
    const confirmacao = await Swal.fire({
        icon: "question", title: `Gravar ${quantidade} parcelas?`,
        html: `Serão lançados ${quantidade} títulos a receber, somando <strong>${moeda(total)}</strong>.${$("#num_bloqueto").val().trim() ? "<br><small>O bloqueto (nosso número) não se repete: as parcelas são gravadas sem ele.</small>" : ""}`,
        showCancelButton: true, confirmButtonText: "Gravar parcelas", cancelButtonText: "Revisar",
    });
    if (!confirmacao.isConfirmed) return;

    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const titulo = coletar();
    ["documento", "parcela", "valor", "vencimento", "competencia", "num_bloqueto"].forEach((c) => delete titulo[c]);
    const resultado = await api_requisicao("POST", "/contas_receber/parcelado", { titulo, parcelas: parcelamento.paraGravar() });
    $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');

    if (!resultado.ok) {
        if (resultado.status === 422) {
            Swal.fire({ icon: "warning", title: "Nenhuma parcela foi gravada", html: resultado.mensagem || "Revise os dados e tente novamente." });
        } else {
            avisarErroApi(resultado, "Não foi possível salvar as parcelas");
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
    let resultado = modo === "edit"
        ? await api_requisicao("PUT", "/contas_receber/" + $("#id").val(), dados)
        : await api_requisicao("POST", "/contas_receber/", dados);
    // Troca do tipo com boleto registrado no banco: como o desktop, a troca pede a baixa do boleto ao banco (102.34) depois de confirmada
    if (modo === "edit" && !resultado.ok && resultado.status === 409 && resultado.dados && resultado.dados.confirmar_boleto) {
        const baixar = await Swal.fire({
            icon: "question",
            title: "Baixar o boleto no banco?",
            html: escapar(resultado.mensagem)
                + "<small class=\"text-muted d-block mt-2\">Se o banco não baixar o boleto, nada é alterado.</small>",
            showCancelButton: true, confirmButtonText: "Baixar no banco e salvar", cancelButtonText: "Cancelar", confirmButtonColor: "#d33",
        });
        if (!baixar.isConfirmed) {
            $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
            return;
        }
        resultado = await api_requisicao("PUT", "/contas_receber/" + $("#id").val() + "?baixar_boleto=S", dados);
    }
    $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');

    // 403 com o caminho da permissão; 409 título não alterável; 422 com a lista dos campos. Os dados ficam na tela.
    if (!resultado.ok) {
        if (resultado.status === 422 || resultado.status === 409) {
            Swal.fire({ icon: "warning", title: "Não foi possível salvar o recebimento", html: resultado.mensagem || "Revise os dados e tente novamente." });
        } else {
            avisarErroApi(resultado, "Não foi possível salvar o recebimento");
        }
        return;
    }

    alterado = false;
    toastr["success"](modo === "edit" ? "Recebimento atualizado." + (resultado.dados && resultado.dados.boleto_baixado ? " A baixa do boleto foi pedida ao banco." : "") : "Recebimento cadastrado.", "Sucesso");
    const codigo = modo === "edit" ? $("#id").val() : resultado.dados && resultado.dados.codigo;
    // Estrutura contábil que contabiliza a criação do título: pergunta e abre o lote antes de sair (baixa/lote_contabil.js)
    if (modo === "create" && codigo) await perguntarLoteCriacao({ tipo: "R", codigo });
    setTimeout(() => (location.href = urlBase() + (codigo ? "/financial/receipts/view/" + codigo : "/financial/receipts")), 600);
}

async function carregar(modo) {
    const resultado = await api_requisicao("GET", "/contas_receber/" + $("#id").val());
    if (!resultado.ok || !resultado.dados || !resultado.dados.codigo) {
        await avisarErroApi(resultado.status ? resultado : { status: 404, mensagem: "Título não encontrado." }, "Recebimento não disponível");
        location.href = urlBase() + "/financial/receipts";
        return;
    }
    preencher(resultado.dados, modo);
}

export function iniciarFormulario(modo) {
    $(async function () {
        await Promise.all([carregarEmpresas(), carregarListas()]);
        $("#filial").on("change", () => preencherListas());

        if (modo !== "create") {
            await carregar(modo);
            iniciarHistorico({ tabela: "ct_receb", registroId: $("#id").val() });
            carregarTarefas("R", $("#id").val());
            if (modo === "view" && titulo && titulo.edicao && titulo.edicao.bloqueio) {
                $("#aviso_bloqueio").removeClass("d-none").html(`<i class="fas fa-lock mr-1"></i>${escapar(titulo.edicao.bloqueio)}`);
            }
        } else {
            $("#data_lancamento").val(hoje());
            const d = new Date();
            $("#competencia").val(`${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`);
            $("#vencimento").val(hoje());
            atualizarTotal();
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
        $("#valor, #acrescimo, #desconto, #juros, #desconto_pontualidade").on("blur", function () { if ($(this).val().trim()) $(this).val(valorTexto(numeroDigitado($(this).val()))); atualizarTotal(); });
        $("#valor, #acrescimo, #desconto, #juros").on("input", atualizarTotal);
        $("#competencia").on("input", function () {
            const d = $(this).val().replace(/\D/g, "").slice(0, 6);
            $(this).val(d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d);
        });
        // Competência acompanha o vencimento enquanto o usuário não a muda (título novo)
        let competenciaManual = modo !== "create";
        $("#competencia").on("input", () => (competenciaManual = true));
        $("#vencimento").on("change", function () {
            const v = $(this).val();
            if (!competenciaManual && /^\d{4}-\d{2}/.test(v)) $("#competencia").val(`${v.slice(5, 7)}/${v.slice(0, 4)}`);
        });

        $("#form-recebimento").on("input change", () => (alterado = true));
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-recebimento").on("keydown", "input", (e) => {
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
            parcelamento.iniciarParcelamento({ alterou: () => (alterado = true), tamanhoDocumento: 50, campoCentro: "centro_custo" });
            $("#cliente-texto").trigger("focus");
        }
    });
}
