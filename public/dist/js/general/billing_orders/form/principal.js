import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { configBuscaPlanoFinanceiro, textoPlanoFinanceiro } from "../../../helpers/buscas/financeiro.js";
import { buscarColaborador, textoColaborador } from "../../../helpers/buscas/colaborador.js";
import { escapar, base, dataBr } from "../../../helpers/acoes_registro.js";
import { iniciarSelecao, definirModo, mostrar, coletarSelecao, quantidadeSelecionada, temDevolucaoSelecionada } from "./selecao.js";

/*
 * Ordem de faturamento (Nova e Alterar), como o TCad_OrdemFaturPed do desktop:
 *   - empresa, transação, série e plano de contas (com o multifaturamento, também os de garantia, cortesia e assinatura);
 *   - série de nota de serviço pede o item da lista de serviços (e, com a NBS, o item da NBS e a tributação do município);
 *     série modelo 21/22 pede o tipo de utilização;
 *   - a seleção dos contratos/pedidos por tipo (todos, orçamentos, O.S., contratos, lote, recebimentos, pedidos), com os
 *     filtros do desktop; na alteração só os itens da ordem (dá para tirar itens e mudar o desconto).
 * As regras são conferidas de novo pela API (POST/PUT /ordem_faturamento).
 */

const TIPOS_FATURAMENTO = ["convencional", "garantia", "cortesia", "assinatura"];
const $tela = () => $(".tela").first();
let opcoes = null;
let ordem = null;
let alterado = false;
let transacoes = { convencional: [] };
const escolhas = {}; // campo de busca -> { codigo, texto }

/* ---------- campos de busca ---------- */

function definir(campo, codigo, texto = "") {
    escolhas[campo] = { codigo: codigo || 0, texto: codigo ? texto : "" };
    $(`#${campo}_texto`).val(escolhas[campo].texto);
    alterado = true;
    if (campo === "item_servico") carregarTributacoes(escolhas.item_servico.codigo);
}
const valor = (campo) => (escolhas[campo] ? escolhas[campo].codigo : 0);
const temValor = (campo) => () => !!valor(campo);

const buscaPlano = (campo) => () => abrirBusca({
    ...configBuscaPlanoFinanceiro({ titulo: "Plano de contas", params: { tipo: "O" } }),
    aoSelecionar: (r) => definir(campo, r.codigo, textoPlanoFinanceiro(r)), aoLimpar: () => definir(campo, 0), temValor: temValor(campo),
});

const BUSCAS = {
    ...Object.fromEntries(TIPOS_FATURAMENTO.map((t) => [`${t}_plano`, buscaPlano(`${t}_plano`)])),
    item_servico: () => abrirBusca({
        titulo: "Item da lista de serviços", endpoint: "/ordem_faturamento/itens_servico", placeholder: "Código ou descrição",
        item: (r) => ({ codigo: r.codigo_servico, titulo: r.descricao, subtitulo: r.codigo_servico_municipio ? `Município: ${r.codigo_servico_municipio}` : "" }),
        aoSelecionar: (r) => definir("item_servico", r.codigo, `${r.codigo_servico} - ${r.descricao}`), aoLimpar: () => definir("item_servico", 0), temValor: temValor("item_servico"),
    }),
    item_servico_nbs: () => abrirBusca({
        titulo: "Item da NBS", endpoint: "/ordem_faturamento/itens_nbs", placeholder: "Código ou descrição",
        item: (r) => ({ codigo: r.codigo, titulo: r.descricao }),
        aoSelecionar: (r) => definir("item_servico_nbs", r.id, `${r.codigo} - ${r.descricao}`), aoLimpar: () => definir("item_servico_nbs", 0), temValor: temValor("item_servico_nbs"),
    }),
    lote: () => abrirBusca({
        titulo: "Lote de pedidos fechado", endpoint: "/ordem_faturamento/lotes", placeholder: "Código ou descrição",
        item: (r) => ({ codigo: r.codigo, titulo: r.descricao || `Lote ${r.codigo}`, detalhes: [{ icone: "fa-lock", texto: r.fechamento ? `Fechado em ${dataBr(r.fechamento)}` : "" }, { icone: "fa-file-alt", texto: `${r.pedidos} pedido(s)` }] }),
        aoSelecionar: (r) => definir("lote", r.codigo, `${r.codigo} - ${r.descricao}`), aoLimpar: () => definir("lote", 0), temValor: temValor("lote"),
    }),
    vendedor: () => buscarColaborador({ titulo: "Vendedor", aoSelecionar: (r) => definir("vendedor", r.codigo, textoColaborador(r)), aoLimpar: () => definir("vendedor", 0), temValor: temValor("vendedor") }),
};

/* ---------- transações, séries e o que a série pede ---------- */

const tipoSelecao = () => (ordem ? ordem.tipo : $("input[name=tipo_selecao]:checked").val() || "todos");
const recebimentos = () => tipoSelecao() === "recebimentos";
const transacaoEscolhida = (tipo) => (transacoes[tipo] || []).find((t) => String(t.codigo) === String($(`#${tipo}_transacao`).val()));
const serieEscolhida = (tipo) => {
    const t = transacaoEscolhida(tipo);
    return t ? t.series.find((s) => String(s.codigo) === String($(`#${tipo}_serie`).val())) : null;
};

function preencherTransacoes(tipo, selecionada = "") {
    const lista = transacoes[tipo] || [];
    const vazio = tipo === "convencional" ? (lista.length ? "Escolha" : "Nenhuma transação de saída para a empresa") : "Nenhuma";
    $(`#${tipo}_transacao`).html(`<option value="">${vazio}</option>${lista.map((t) => `<option value="${t.codigo}">${escapar(t.nome)}</option>`).join("")}`).val(selecionada && lista.some((t) => String(t.codigo) === String(selecionada)) ? String(selecionada) : "");
}

function preencherSeries(tipo, selecionada = "") {
    const t = transacaoEscolhida(tipo);
    const series = t ? t.series : [];
    $(`#${tipo}_serie`).html(`<option value="">${t ? (series.length ? "Escolha" : "A transação não tem séries") : "—"}</option>${series.map((s) => `<option value="${s.codigo}">${escapar(s.nome)}</option>`).join("")}`);
    const padrao = selecionada || (series.length === 1 ? series[0].codigo : "");
    $(`#${tipo}_serie`).val(series.some((s) => String(s.codigo) === String(padrao)) ? String(padrao) : "");
}

/** Mostra o item de serviço / NBS / tipo de utilização conforme a série convencional (como o desktop). */
function atualizarPelaSerie() {
    const s = serieEscolhida("convencional");
    const tipo = s ? s.tipo : "";
    $("#bloco_servico").toggleClass("d-none", tipo !== "servico");
    $("#bloco_servico .bloco-nbs").toggleClass("d-none", tipo !== "servico" || !(opcoes.estrutura && opcoes.estrutura.nbs));
    $("#bloco_utilizacao").toggleClass("d-none", tipo !== "comunicacao");
    atualizarAvisos();
}

/**
 * Aviso do desktop ao gravar a ordem de recebimentos: a transação fatura pelo valor dos itens, não pelo recebido. Pelo
 * Maestria ERP a nota da ordem de recebimentos sai sempre no valor do título (decisão R2 de 20/12/2026).
 */
function atualizarAvisos() {
    const avisos = [];
    if (recebimentos()) {
        TIPOS_FATURAMENTO.forEach((tipo) => {
            const t = transacaoEscolhida(tipo);
            if (!t) return;
            if (t.fatura_servico_recebimento === "N") avisos.push(`A transação ${t.nome} fatura pelo valor dos serviços, não pelo recebido, se a ordem for faturada no SAX desktop (pelo Maestria ERP a nota sai no valor do título).`);
            if (t.fatura_produto_recebimento === "N") avisos.push(`A transação ${t.nome} fatura pelo valor dos produtos, não pelo recebido, se a ordem for faturada no SAX desktop (pelo Maestria ERP a nota sai no valor do título).`);
        });
    }
    $("#avisos_transacao").toggleClass("d-none", !avisos.length).html(avisos.map((a) => `<div><i class="fas fa-exclamation-triangle mr-1"></i>${escapar(a)}</div>`).join(""));
}

function escolherTransacao(tipo, { serie = "", plano = null } = {}) {
    preencherSeries(tipo, serie);
    const t = transacaoEscolhida(tipo);
    // Plano padrão da transação (CENTRO_CUSTO), como o desktop; o gravado vem em `plano`
    if (plano) definir(`${tipo}_plano`, plano.codigo, plano.texto);
    else definir(`${tipo}_plano`, t && t.plano ? t.plano : 0, t && t.plano ? `${t.plano} - ${t.plano_nome}` : "");
    if (tipo === "convencional") atualizarPelaSerie(); else atualizarAvisos();
}

async function carregarTransacoes(gravadas = null) {
    const empresa = $("#empresa").val();
    transacoes = { convencional: [] };
    if (empresa) {
        const r = await api_requisicao("GET", `/ordem_faturamento/opcoes?${new URLSearchParams({ empresa, recebimentos: recebimentos() ? "S" : "N" })}`);
        if (!r.ok) avisarErroApi(r, "Não foi possível carregar as transações da empresa");
        else transacoes = r.dados.transacoes || { convencional: [] };
    }
    TIPOS_FATURAMENTO.forEach((tipo) => {
        const g = gravadas && gravadas[tipo];
        preencherTransacoes(tipo, g ? g.transacao : "");
        escolherTransacao(tipo, g ? { serie: g.serie, plano: g.plano ? { codigo: g.plano, texto: `${g.plano} - ${g.plano_nome}` } : { codigo: 0 } } : {});
    });
}

async function carregarTributacoes(item, selecionada = 0) {
    const $c = $("#tributacao_municipio").html('<option value="0">Nenhum</option>');
    if (!item || !(opcoes.estrutura && opcoes.estrutura.nbs)) return;
    const r = await api_requisicao("GET", `/ordem_faturamento/tributacoes?item=${encodeURIComponent(item)}`);
    if (!r.ok) return;
    $c.append((r.dados || []).map((t) => `<option value="${t.id}">${escapar(t.codigo)} - ${escapar(t.descricao)}</option>`).join(""));
    $c.val(String(selecionada || 0));
}

/* ---------- seleção ---------- */

function aplicarTipo() {
    const tipo = tipoSelecao();
    const receb = tipo === "recebimentos";
    $(".bloco-recebimentos").toggleClass("d-none", !receb);
    $("#bloco_destinatario").toggleClass("d-none", !receb);
    $(".bloco-lote").toggleClass("d-none", tipo !== "lote");
    $("#rotulo_emissao").text(receb ? "Lançamento de" : "Cadastro de");
    $("#rotulo_baixa").text(receb ? "Pagamento de" : "Data do pedido de");
    $("#texto_pedidos").attr("placeholder", receb ? "Cliente, pedido" : "Cliente, pedido ou documento");
    definirModo(receb);
}

function filtrosDaBusca() {
    return {
        tipo: tipoSelecao(), empresa: $("#filtro_empresa").val(), venc_contrato: $("#venc_contrato").val(), lote: valor("lote") || "",
        emissao_de: $("#emissao_de").val(), emissao_ate: $("#emissao_ate").val(), baixa_de: $("#baixa_de").val(), baixa_ate: $("#baixa_ate").val(),
        vencimento_de: recebimentos() ? $("#vencimento_de").val() : "", vencimento_ate: recebimentos() ? $("#vencimento_ate").val() : "",
        texto: $("#texto_pedidos").val().trim(), id_interna: $("#id_interna").val().trim(), vendedor: valor("vendedor") || "", serie: $("#convencional_serie").val() || "",
    };
}

async function buscar() {
    const $b = $("#btn_buscar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Buscando...');
    const params = Object.fromEntries(Object.entries(filtrosDaBusca()).filter(([, v]) => v !== "" && v !== undefined && v !== null));
    const r = await api_requisicao("GET", `/ordem_faturamento/pedidos?${new URLSearchParams(params)}`);
    $b.prop("disabled", false).html('<i class="fas fa-search mr-1"></i> Buscar');
    if (!r.ok) return avisarErroApi(r, "Não foi possível buscar os contratos/pedidos");
    mostrar(r.dados.data);
    if (r.dados.limitado) toastr["warning"](`Mostrando os primeiros ${r.dados.data.length.toLocaleString("pt-BR")} itens: use os filtros para achar os outros.`);
    else if (!r.dados.data.length) toastr["info"]("Nenhum item disponível com esses filtros.");
}

/* ---------- ordem ---------- */

function preencherOpcoes() {
    $("#empresa").html(`<option value="">Escolha</option>${opcoes.empresas.map((e) => `<option value="${e.codigo}">${escapar(e.nome)}</option>`).join("")}`);
    $("#filtro_empresa").html(`<option value="todas">(Todas)</option><option value="qualquer">(Sem empresa)</option>${opcoes.empresas.map((e) => `<option value="${e.codigo}">${escapar(e.nome)}</option>`).join("")}`);
    $("#tipo_utilizacao").html(opcoes.tipos_utilizacao.map((t) => `<option value="${t.valor}">${escapar(t.texto)}</option>`).join("")).val("OU");
    $("#tipos_selecao").html(opcoes.tipos.map((t, i) => `<label class="btn btn-outline-secondary btn-sm${i ? "" : " active"}">
        <input type="radio" name="tipo_selecao" value="${t.valor}" autocomplete="off" ${i ? "" : "checked"}> ${escapar(t.texto)}</label>`).join(""));
    $("#bloco_multi").toggleClass("d-none", opcoes.multi_faturamento !== true);
    const [mes, ano] = String(opcoes.venc_contrato_padrao || "").split("/");
    if (ano) $("#venc_contrato").val(`${ano}-${mes}`);
}

async function preencher(o) {
    $("#titulo_codigo").text(`nº ${o.codigo_real}`);
    $("#cadastro").val(`${dataBr(o.data_cadastro)} ${String(o.hora_cadastro || "").slice(0, 5)}`);
    $("#empresa").val(String(o.empresa)).prop("disabled", true);
    const [mes, ano] = String(o.venc_contrato || "").split("/");
    $("#venc_contrato").val(ano ? `${ano}-${mes}` : "").prop("disabled", true);
    $("#agrupar").prop("checked", o.agrupar === "S");
    $("#nao_faturar_frete").prop("checked", o.nao_faturar_frete === "S");
    $("#considerar_frete_recebimento").prop("checked", o.considerar_frete_recebimento === "S").prop("disabled", o.nao_faturar_frete !== "S");
    $("#tipo_utilizacao").val(o.tipo_utilizacao || "OU");
    $("#destinatario").val(o.destinatario);
    $("#utilizar_nbs").prop("checked", o.utilizar_nbs === "S");
    await carregarTransacoes({
        convencional: { transacao: o.transacao, serie: o.serie, plano: o.plano, plano_nome: o.plano_nome },
        garantia: o.garantia, cortesia: o.cortesia, assinatura: o.assinatura,
    });
    if (o.item_servico) definir("item_servico", o.item_servico, `${o.item_servico_codigo} - ${o.item_servico_descricao}`);
    if (o.item_servico_nbs) definir("item_servico_nbs", o.item_servico_nbs, `${o.item_servico_nbs_codigo} - ${o.item_servico_nbs_descricao}`);
    await carregarTributacoes(o.item_servico, o.tributacao_municipio);
    // Na alteração o tipo, o lote e o vencimento ficam como estão e a grade mostra só os itens da ordem
    $("#parte_busca").addClass("d-none");
    $("#bloco_destinatario").toggleClass("d-none", !o.recebimentos);
    const descricaoTipo = o.recebimentos ? "de recebimentos" : o.lote ? `do lote ${o.lote}${o.lote_descricao ? ` (${o.lote_descricao})` : ""}` : "de contratos/pedidos";
    $("#aviso_alteracao").removeClass("d-none").html(`<i class="fas fa-info-circle mr-1"></i> Ordem ${escapar(descricaoTipo)}. Na alteração dá para tirar itens da ordem e mudar o desconto; para incluir outros, crie uma nova ordem.`);
    mostrar(o.pedidos, o.pedidos);
}

function coletar() {
    const faturamento = (tipo) => ({ transacao: Number($(`#${tipo}_transacao`).val()) || 0, serie: Number($(`#${tipo}_serie`).val()) || 0, plano: valor(`${tipo}_plano`) || 0 });
    return {
        empresa: Number($("#empresa").val()) || 0,
        transacao: Number($("#convencional_transacao").val()) || 0,
        serie: Number($("#convencional_serie").val()) || 0,
        plano: valor("convencional_plano"),
        tipo: tipoSelecao(),
        venc_contrato: $("#venc_contrato").val(),
        lote: valor("lote"),
        agrupar: $("#agrupar").is(":checked") ? "S" : "N",
        item_servico: valor("item_servico"),
        utilizar_nbs: $("#utilizar_nbs").is(":checked") ? "S" : "N",
        item_servico_nbs: valor("item_servico_nbs"),
        tributacao_municipio: Number($("#tributacao_municipio").val()) || 0,
        tipo_utilizacao: $("#tipo_utilizacao").val(),
        nao_faturar_frete: $("#nao_faturar_frete").is(":checked") ? "S" : "N",
        considerar_frete_recebimento: $("#considerar_frete_recebimento").is(":checked") ? "S" : "N",
        destinatario: $("#destinatario").val(),
        garantia: faturamento("garantia"), cortesia: faturamento("cortesia"), assinatura: faturamento("assinatura"),
        ...coletarSelecao(),
    };
}

function validar(d) {
    $(".is-invalid").removeClass("is-invalid");
    const p = [];
    const serie = serieEscolhida("convencional");
    if (!d.empresa) p.push(["#empresa", "Informe a empresa."]);
    if (!d.transacao) p.push(["#convencional_transacao", "Informe a transação."]);
    if (!d.serie) p.push(["#convencional_serie", "Informe a série."]);
    if (!d.plano) p.push(["#convencional_plano_texto", "Informe o plano de contas."]);
    if (!d.venc_contrato) p.push(["#venc_contrato", "Informe o vencimento dos contratos (mês/ano)."]);
    if (serie && serie.tipo === "servico" && !d.item_servico) p.push(["#item_servico_texto", "Informe o item da lista de serviços (a série é de nota de serviço)."]);
    if (!quantidadeSelecionada()) p.push(["#tabela_selecao", d.tipo === "recebimentos" ? "Selecione ao menos um recebimento." : "Selecione ao menos um contrato/pedido."]);
    if (temDevolucaoSelecionada() && d.agrupar !== "S") p.push(["#agrupar", 'Há devolução entre os pedidos selecionados: marque "Agrupar pedidos do mesmo cliente".']);
    if (!p.length) return true;
    p.forEach(([c]) => $(c).addClass("is-invalid"));
    Swal.fire({ icon: "warning", title: "Revise a ordem", html: `<ul class="text-left mb-0">${p.map(([, t]) => `<li>${escapar(t)}</li>`).join("")}</ul>` }).then(() => $(p[0][0]).trigger("focus"));
    return false;
}

async function salvar(modo) {
    const d = coletar();
    if (!validar(d)) return;
    const $b = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Gravando...');
    const r = modo === "edit"
        ? await api_requisicao("PUT", `/ordem_faturamento/${encodeURIComponent($tela().data("id"))}`, d)
        : await api_requisicao("POST", "/ordem_faturamento/", d);
    $b.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
    if (!r.ok) return avisarErroApi(r, "Não foi possível gravar a ordem");
    alterado = false;
    const avisos = r.dados.avisos || [];
    if (avisos.length) await Swal.fire({ icon: "info", title: "Ordem gravada", html: `<ul class="text-left mb-0">${avisos.map((a) => `<li>${escapar(a)}</li>`).join("")}</ul>`, confirmButtonText: "Entendi" });
    else toastr["success"](`Ordem de faturamento ${r.dados.codigo_real} gravada.`, "Sucesso");
    setTimeout(() => (location.href = `${base()}/general/billing_orders/view/${encodeURIComponent(r.dados.codigo)}`), avisos.length ? 0 : 700);
}

async function sair(mensagem, destino) {
    await Swal.fire({ icon: "info", title: "Ordem de faturamento", text: mensagem });
    location.href = destino;
}

export function iniciarFormulario(modo) {
    $(async function () {
        const r = await api_requisicao("GET", "/ordem_faturamento/opcoes");
        if (!r.ok) {
            await avisarErroApi(r, "Não foi possível abrir a ordem");
            location.href = `${base()}/general/billing_orders`;
            return;
        }
        opcoes = r.dados;
        preencherOpcoes();
        if (modo === "edit") {
            const lida = await api_requisicao("GET", `/ordem_faturamento/${encodeURIComponent($tela().data("id"))}`);
            if (!lida.ok || !lida.dados) {
                await avisarErroApi(lida.status && lida.status !== 200 ? lida : { status: 404, mensagem: "Ordem não encontrada." }, "Ordem não disponível");
                location.href = `${base()}/general/billing_orders`;
                return;
            }
            ordem = lida.dados;
            if (!ordem.permite.alterar) return sair(`A ordem ${ordem.codigo_real} está ${ordem.situacao_nome.toLowerCase()} e não pode ser alterada.`, `${base()}/general/billing_orders/view/${encodeURIComponent(ordem.codigo)}`);
            iniciarSelecao({ recebimentos: ordem.recebimentos, travado: true, aoMudar: () => { alterado = true; } });
            await preencher(ordem);
        } else {
            $("#cadastro").val("ao gravar");
            iniciarSelecao({ aoMudar: () => { alterado = true; } });
            // Como o desktop: a primeira empresa liberada vem escolhida, e o filtro dos pedidos começa por ela
            if (opcoes.empresas.length) {
                $("#empresa").val(String(opcoes.empresas[0].codigo));
                $("#filtro_empresa").val(String(opcoes.empresas[0].codigo));
            }
            aplicarTipo();
            await carregarTransacoes();
        }
        alterado = false;

        $(document).on("click", "[data-busca]", function () { BUSCAS[$(this).data("busca")](); });
        $(document).on("click", "[data-limpar]", function () { definir($(this).data("limpar"), 0); });
        $("#empresa").on("change", () => { $("#filtro_empresa").val($("#empresa").val() || "todas"); carregarTransacoes(); });
        $(document).on("change", ".campo-transacao", function () { escolherTransacao($(this).data("tipo")); });
        $(document).on("change", ".campo-serie", function () { if ($(this).data("tipo") === "convencional") atualizarPelaSerie(); });
        $("#tipos_selecao").on("change", "input[name=tipo_selecao]", async function () {
            const eraRecebimentos = $("#tipos_selecao").data("recebimentos") === true;
            aplicarTipo();
            $("#tipos_selecao").data("recebimentos", recebimentos());
            // As transações da ordem de recebimentos são só as de serviço: recarrega ao entrar ou sair dela
            if (eraRecebimentos !== recebimentos()) await carregarTransacoes();
        });
        $("#nao_faturar_frete").on("change", function () {
            $("#considerar_frete_recebimento").prop("disabled", !$(this).is(":checked")).prop("checked", $(this).is(":checked") ? $("#considerar_frete_recebimento").is(":checked") : true);
        });
        $("#btn_buscar").on("click", buscar);
        $("#texto_pedidos, #id_interna").on("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); buscar(); } });
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-cadastro").on("input change", "input:not(.marca-linha), select", function () { alterado = true; $(this).removeClass("is-invalid"); });
        window.addEventListener("beforeunload", (e) => { if (!alterado) return; e.preventDefault(); e.returnValue = ""; });
        $(modo === "edit" ? "#convencional_transacao" : "#empresa").trigger("focus");
    });
}
