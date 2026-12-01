import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { consultarApi } from "../../helpers/api/consulta.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { escapar, moeda, dataBr, base } from "../../helpers/acoes_registro.js";

/*
 * Separação de Faturamento (GET/PUT/POST /separacao_faturamento), como o TForm_SeparacaoFatur do desktop: filtros
 * (busca, produto, empresa, período de saída, situação da expedição e, em "Mais filtros", tipo, transação, série e
 * situação da separação), a lista, a prévia com os itens e as expedições, a separação dos produtos (TForm_SeparFatur:
 * quantidade separada por item, marcar/desmarcar todos e leitor de código de barras) e o estorno da situação de
 * expedição.
 */

const CHAVE_FILTROS = "separacao_faturamento_filtros";
const ORDENACOES = { 0: "numero", 1: "saida", 2: "cliente", 3: "expedicao", 4: "separacao", 5: "total" };
let tela = null;
let tabela = null;
let previa = null;
let separacao = null; // { faturamento, itens: [{ ...item, separada }] } do modal aberto

const selo = (sit, nome) => `<span class="selo-sit ${escapar(sit)}">${escapar(nome)}</span>`;
const lerSalvo = () => { try { return JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null"); } catch (e) { return null; } };
const situacoesMarcadas = () => $(".sit-expedicao:checked").toArray().map((c) => c.value).join(",");
const casas = () => (separacao ? separacao.faturamento.casas_qtde : 3);
const qtd = (v, c = 6) => (Number(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: c });
const arred = (v) => Math.round((Number(v) || 0) * 1e6) / 1e6;

function lerFiltros() {
    const f = {
        texto: $("#filtro_texto").val().trim(), produto: $("#filtro_produto").val().trim(), empresa: $("#filtro_empresa").val(),
        de: $("#filtro_de").val(), ate: $("#filtro_ate").val(), expedicao: situacoesMarcadas(),
        tipo: $("#filtro_tipo").val(), transacao: $("#filtro_transacao").val(), serie: $("#filtro_serie").val(), separacao: $("#filtro_separacao").val(),
    };
    // As duas datas limpas = todo o período (parâmetro vazio não chega à API, que usaria o dia de hoje)
    if (!f.de && !f.ate) f.sem_periodo = "S";
    return f;
}
const guardar = () => { try { sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltros())); } catch (e) { /* sem armazenamento */ } };

function descreverFiltros() {
    const f = lerFiltros();
    const partes = [];
    if (f.de || f.ate) partes.push(`Saída ${f.de ? `de ${dataBr(f.de)}` : ""} ${f.ate ? `até ${dataBr(f.ate)}` : ""}`.trim());
    for (const [k, rotulo] of [["empresa", "Empresa"], ["tipo", "Tipo"], ["transacao", "Transação"], ["serie", "Série"], ["separacao", "Separação"]]) {
        if (f[k]) partes.push(`${rotulo} ${$(`#filtro_${k} option:selected`).text()}`);
    }
    if ($(".sit-expedicao:not(:checked)").length) partes.push(`Expedição: ${$(".sit-expedicao:checked").toArray().map((c) => $(c).next("label").text()).join(", ")}`);
    if (f.texto) partes.push(`Busca: "${f.texto}"`);
    if (f.produto) partes.push(`Produto: "${f.produto}"`);
    return partes.join(" · ") || "Todos os faturamentos";
}

// ---------------------------------------------------------------- prévia

const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");

function desenhar(d) {
    const itens = d.itens.map((i) => `<tr><td>${String(i.item).padStart(3, "0")}</td><td class="text-wrap">${escapar(i.descricao)}<div class="grid-subtitulo">${i.produto}${i.referencia ? ` · ${escapar(i.referencia)}` : ""}</div></td>
        <td class="qtd">${qtd(i.quantidade, d.casas_qtde)} ${escapar(i.unidade)}</td><td class="qtd">${qtd(i.expedida, d.casas_qtde)}</td><td class="qtd">${qtd(i.separada, d.casas_qtde)}</td></tr>`).join("");
    const expedicoes = d.expedicoes.map((e) => linha(`Expedição ${e.codigo}`, `${selo(e.situacao === "E" ? "I" : "P", e.situacao_nome)}${e.expedicao ? ` <small class="text-muted">${escapar(dataBr(e.expedicao))}</small>` : ""}`)).join("");
    return {
        titulo: `Faturamento ${escapar(d.faturamento)}`,
        subtitulo: escapar(`${d.codigo_cli_for} - ${d.nome}`),
        corpo: [
            bloco("Situação", [linha("Expedição", selo(d.sit_exped, d.sit_exped_nome)), linha("Separação", selo(d.sit_separ, d.sit_separ_nome)),
                d.separacao_automatica ? '<div class="small text-muted">A empresa separa automaticamente ao faturar.</div>' : ""].join("")),
            bloco("Dados principais", [
                linha("Empresa", escapar(`${d.empresa} - ${d.empresa_nome}`)), linha("Saída", escapar(dataBr(d.saida))), linha("Emissão", escapar(dataBr(d.emissao))),
                linha("Transação", escapar(`${d.transacao} - ${d.transacao_nome}`)), linha("Tipo", escapar(d.tipo_nome)), linha("Contrato/pedido", d.pedido ? escapar(d.pedido) : ""),
                linha("Placa", escapar(d.placa)), d.origem ? linha(escapar(d.origem.tipo), escapar(d.origem.faturamento)) : "",
                linha("Produtos", moeda(d.total_produtos)), linha("Serviços", d.total_servicos ? moeda(d.total_servicos) : ""), linha("Total", `<b>${moeda(d.total)}</b>`),
            ].join("")),
            bloco("Produtos", `<div class="table-responsive"><table class="table table-sm small mb-0"><thead><tr><th>Item</th><th>Produto</th><th class="text-right">Qtde.</th>
                <th class="text-right">Expedida</th><th class="text-right">Separada</th></tr></thead><tbody>${itens}</tbody></table></div>`),
            bloco("Expedições", expedicoes),
            bloco("NF-e", [linha("Situação", escapar(d.nfe.situacao)), linha("Ambiente", escapar(d.nfe.ambiente)), linha("Protocolo", escapar(d.nfe.protocolo)),
                d.nfe.chave ? `<div class="small text-muted mt-1">Chave de acesso</div><div class="small" style="word-break:break-all">${escapar(d.nfe.chave.replace(/(\d{4})(?=\d)/g, "$1 "))}</div>` : ""].join("")),
            d.observacoes ? bloco("Observações", `<div class="small" style="white-space:pre-line">${escapar(d.observacoes)}</div>`) : "",
        ].join(""),
        rodape: `
            ${d.pode_separar ? `<button type="button" class="btn btn-primary btn-separar" data-id="${d.id}"><i class="fas fa-dolly mr-1"></i>Separar produtos</button>` : '<span class="small text-muted mr-2">Expedido integralmente: não separa.</span>'}
            ${d.pode_estornar ? `<button type="button" class="btn btn-outline-danger btn-estornar" data-id="${d.id}"><i class="fas fa-undo mr-1"></i>Estornar situação</button>` : ""}`,
    };
}

// ---------------------------------------------------------------- separação dos produtos

const disponivel = (i) => arred(i.disponivel);
const porSeparar = (i) => arred(Math.max(disponivel(i) - (Number(i.separada) || 0), 0));

function desenharTotais() {
    const soma = (f) => separacao.itens.reduce((s, i) => s + f(i), 0);
    const c = casas();
    $("#totais_separacao").html([
        ["Quantidade do faturamento", soma((i) => i.quantidade)], ["Expedida", soma((i) => i.expedida)], ["Por separar", soma(porSeparar)], ["Separada", soma((i) => Number(i.separada) || 0)],
    ].map(([r, v]) => `<div><small>${r}</small><strong>${qtd(v, c)}</strong></div>`).join(""));
    const zerada = soma((i) => Number(i.separada) || 0) <= 0;
    const abertas = separacao.faturamento.expedicoes.filter((e) => e.situacao === "A");
    $("#aviso_zerar").toggleClass("d-none", !(zerada && abertas.length))
        .html(`Sem nada separado, o faturamento sai da(s) expedição(ões) ${abertas.map((e) => e.codigo).join(", ")}, que ainda aguarda(m) entrega.`);
}

function atualizarLinha(i) {
    const $tr = $(`#tabela-itens tr[data-item="${i.item}"]`);
    $tr.find(".por-separar").text(qtd(porSeparar(i), casas()));
    $tr.toggleClass("completo", porSeparar(i) <= 0 && disponivel(i) > 0);
}

function desenharItens() {
    const c = casas();
    const passo = c > 0 ? (1 / 10 ** c).toFixed(c) : "1";
    $("#tabela-itens tbody").html(separacao.itens.map((i) => `<tr data-item="${i.item}">
        <td>${String(i.item).padStart(3, "0")}</td>
        <td class="text-wrap" style="min-width:220px"><div class="grid-titulo">${escapar(i.descricao)}</div>
            <div class="grid-subtitulo">${[i.produto, i.codigo_barras && `barras ${i.codigo_barras}`, i.referencia && `ref. ${i.referencia}`].filter(Boolean).map((t) => escapar(String(t))).join(" · ")}</div></td>
        <td class="text-center">${escapar(i.unidade)}</td>
        <td class="qtd">${qtd(i.quantidade, c)}</td><td class="qtd">${qtd(i.expedida, c)}</td><td class="qtd por-separar"></td>
        <td><input type="number" class="form-control form-control-sm separada" min="0" max="${disponivel(i)}" step="${passo}" value="${arred(i.separada)}" aria-label="Separada no item ${i.item}" ${disponivel(i) <= 0 ? "disabled" : ""}></td>
    </tr>`).join("") || '<tr><td colspan="7" class="text-center text-muted py-3">Nenhum produto para separar.</td></tr>');
    separacao.itens.forEach(atualizarLinha);
    desenharTotais();
}

function definirSeparada(i, valor) {
    i.separada = arred(Math.min(Math.max(Number(valor) || 0, 0), disponivel(i)));
    $(`#tabela-itens tr[data-item="${i.item}"] input.separada`).val(i.separada);
    atualizarLinha(i);
    desenharTotais();
}

/** Leitura do leitor: barras, referência, código e outro código, nessa ordem (FormKeyPress do desktop). */
function lerCodigo(codigo) {
    const alvo = String(codigo || "").trim().toUpperCase();
    if (!alvo) return;
    const iguais = (v) => String(v || "").trim().toUpperCase() === alvo;
    const achado = separacao.itens.find((i) => iguais(i.codigo_barras)) || separacao.itens.find((i) => iguais(i.referencia))
        || (/^\d+$/.test(alvo) && separacao.itens.find((i) => i.produto === Number(alvo))) || separacao.itens.find((i) => iguais(i.outro_codigo));
    if (!achado) { toastr["warning"](`Produto ${escapar(alvo)} não encontrado neste faturamento.`); return; }
    if (porSeparar(achado) <= 0) { toastr["info"](`A separação do item ${achado.item} já está completa.`); return; }
    definirSeparada(achado, (Number(achado.separada) || 0) + 1);
    const $tr = $(`#tabela-itens tr[data-item="${achado.item}"]`).removeClass("lido");
    void $tr[0].offsetWidth; // reinicia o destaque
    $tr.addClass("lido")[0].scrollIntoView({ block: "nearest" });
}

async function abrirSeparacao(id) {
    const r = await consultarApi(`/separacao_faturamento/${id}`);
    if (!r.ok) { avisarErroApi(r, "Separação de faturamento"); return; }
    const d = r.dados;
    if (!d.pode_separar) { Swal.fire({ icon: "info", title: "Faturamento expedido", text: "Não é possível separar produtos de um faturamento expedido integralmente." }); return; }
    // Expedido parcialmente: só os itens com algo por expedir ou já separados, como o desktop
    const itens = d.sit_exped === "P" ? d.itens.filter((i) => i.disponivel > 0 || i.separada > 0) : d.itens;
    separacao = { faturamento: d, itens: itens.map((i) => ({ ...i })) };
    $("#titulo_separacao").text(`Separação do faturamento ${d.faturamento}`);
    $("#subtitulo_separacao").text(`${d.codigo_cli_for} - ${d.nome} · saída ${dataBr(d.saida)} · ${d.sit_exped_nome.toLowerCase()}`);
    $("#leitor").val("");
    desenharItens();
    $("#modal-separacao").modal("show");
}

async function gravarSeparacao() {
    const itens = separacao.itens.map((i) => ({ item: i.item, separada: Number(i.separada) || 0 }));
    const total = itens.reduce((s, i) => s + i.separada, 0);
    if (total <= 0) {
        const ok = await Swal.fire({
            icon: "question", title: "Nada separado",
            html: "Sem nenhum produto separado, o faturamento sai das expedições que ainda aguardam entrega.<br>Deseja continuar?",
            showCancelButton: true, confirmButtonText: "Gravar", cancelButtonText: "Voltar",
        });
        if (!ok.isConfirmed) return;
    }
    const $b = $("#btnGravar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Gravando…');
    const r = await api_requisicao("PUT", `/separacao_faturamento/${separacao.faturamento.id}/separacao`, { itens });
    $b.prop("disabled", false).html('<i class="fas fa-check mr-1"></i> Gravar separação');
    if (!r.ok) { avisarErroApi(r, "Gravar a separação"); return; }
    $("#modal-separacao").modal("hide");
    toastr["success"](r.dados.message);
    r.dados.avisos.forEach((a) => toastr["warning"](a));
    if (r.dados.expedicoes_removidas.length) toastr["info"](`O faturamento saiu da(s) expedição(ões) ${r.dados.expedicoes_removidas.join(", ")}.`);
    tabela.ajax.reload(null, false);
    if (previa.aberto()) previa.abrir(separacao.faturamento.id);
}

async function estornar(id) {
    const r0 = await consultarApi(`/separacao_faturamento/${id}`);
    if (!r0.ok) { avisarErroApi(r0, "Estornar situação"); return; }
    const d = r0.dados;
    const entregues = d.expedicoes.filter((e) => e.situacao === "E").map((e) => e.codigo);
    const ok = await Swal.fire({
        icon: "warning", title: "Estornar situação de expedição",
        html: `O estorno tira o faturamento <b>${escapar(d.faturamento)}</b> de todas as expedições em que está${d.expedicoes.length ? ` (${d.expedicoes.map((e) => e.codigo).join(", ")})` : ""}, <b>inclusive as já entregues</b>${entregues.length ? ` (${entregues.join(", ")})` : ""}, e zera a quantidade expedida.<br><br>Tem certeza?`,
        showCancelButton: true, confirmButtonText: "Estornar", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
    });
    if (!ok.isConfirmed) return;
    const r = await api_requisicao("POST", `/separacao_faturamento/${id}/estorno`, {});
    if (!r.ok) { avisarErroApi(r, "Estornar situação"); return; }
    toastr["success"](r.dados.message);
    tabela.ajax.reload(null, false);
    if (previa.aberto()) previa.abrir(id);
}

// ---------------------------------------------------------------- lista

function criarTabela() {
    $("#grid-lista").html(`<table id="datatable-separacao" class="table grid-padrao">
        <thead><tr><th>Faturamento</th><th>Saída</th><th>Cliente/fornecedor</th><th>Expedição</th><th>Separação</th><th class="text-right">Total</th></tr></thead><tbody></tbody></table>`);
    let pedido = 0;
    tabela = $("#datatable-separacao").DataTable({
        responsive: true, autoWidth: false, processing: true, serverSide: true, searching: false, pageLength: 50, order: [[1, "desc"]],
        lengthMenu: [[25, 50, 100, 300], [25, 50, 100, 300]], language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, className: "text-nowrap", responsivePriority: 1 },
            { targets: 1, className: "text-nowrap", responsivePriority: 4 },
            { targets: 2, responsivePriority: 2 },
            { targets: 3, className: "text-nowrap", responsivePriority: 3 },
            { targets: 4, className: "text-nowrap", responsivePriority: 5 },
            { targets: 5, className: "text-right text-nowrap", responsivePriority: 6 },
        ],
        ajax: (data, callback) => {
            const o = data.order && data.order[0];
            const params = { ...lerFiltros(), offset: data.start, limit: data.length };
            if (o && ORDENACOES[o.column]) params.ordem = JSON.stringify([{ campo: ORDENACOES[o.column], ordem: o.dir }]);
            const meu = ++pedido;
            consultarApi("/separacao_faturamento/", params).then((r) => {
                if (meu !== pedido) return;
                if (!r.ok) { callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] }); $("#resumo_filtros").text(""); avisarErroApi(r, "Separação de faturamento"); return; }
                const d = r.dados;
                $("#resumo_filtros").text(`${d.total.toLocaleString("pt-BR")} faturamento${d.total === 1 ? "" : "s"} · ${moeda(d.valor)}`);
                callback({
                    draw: data.draw, recordsTotal: d.total, recordsFiltered: d.total,
                    data: d.data.map((f) => [
                        `<b>${escapar(f.faturamento)}</b><div class="grid-subtitulo">emp. ${f.empresa}${f.pedido ? ` · pedido ${f.pedido}` : ""}</div>`,
                        escapar(dataBr(f.saida)),
                        `<div class="grid-titulo">${escapar(f.nome)}</div><div class="grid-subtitulo">${f.codigo_cli_for} · ${escapar(f.tipo_nome)}${f.placa ? ` · ${escapar(f.placa)}` : ""}</div>`,
                        selo(f.sit_exped, f.sit_exped_nome), selo(f.sit_separ, f.sit_separ_nome), moeda(f.total), f.id,
                    ]),
                });
            });
        },
    });
}

function montarOpcoes(salvo) {
    $("#filtro_empresa").append(tela.empresas.map((e) => `<option value="${e.codigo}">${escapar(e.texto)}</option>`).join(""));
    $("#filtro_tipo").append(Object.entries(tela.tipos).map(([v, t]) => `<option value="${v}">${escapar(t)}</option>`).join(""));
    $("#filtro_separacao").append(Object.entries(tela.situacoes_separacao).map(([v, t]) => `<option value="${v}">${escapar(t)}</option>`).join(""));
    $("#filtro_expedicao").html(Object.entries(tela.situacoes_expedicao).map(([v, t]) => `<div class="custom-control custom-checkbox">
        <input type="checkbox" class="custom-control-input sit-expedicao filtro-recarrega" id="exp_${v}" value="${v}" checked><label class="custom-control-label" for="exp_${v}">${escapar(t)}</label></div>`).join(""));
    // Transações e séries da empresa (e do tipo) escolhidos, como o desktop
    const porEmpresa = () => {
        const emp = Number($("#filtro_empresa").val()) || 0;
        const tipo = $("#filtro_tipo").val();
        const atualT = $("#filtro_transacao").val();
        const atualS = $("#filtro_serie").val();
        $("#filtro_transacao").html(`<option value="">Todas</option>${tela.transacoes.filter((x) => (!emp || x.empresa === emp) && (!tipo || x.tipo === tipo)).map((x) => `<option value="${x.valor}">${escapar(x.texto)}</option>`).join("")}`).val(atualT);
        $("#filtro_serie").html(`<option value="">Todas</option>${tela.series.filter((x) => !emp || x.empresa === emp).map((x) => `<option value="${x.codigo}">${escapar(x.texto)}</option>`).join("")}`).val(atualS);
        if ($("#filtro_transacao").val() === null) $("#filtro_transacao").val("");
        if ($("#filtro_serie").val() === null) $("#filtro_serie").val("");
    };
    $("#filtro_empresa, #filtro_tipo").on("change", porEmpresa);
    const f = salvo || {};
    $("#filtro_texto").val(f.texto || ""); $("#filtro_produto").val(f.produto || "");
    $("#filtro_empresa").val(f.empresa || ""); $("#filtro_tipo").val(f.tipo || "");
    porEmpresa();
    $("#filtro_transacao").val(f.transacao || ""); $("#filtro_serie").val(f.serie || ""); $("#filtro_separacao").val(f.separacao || "");
    $("#filtro_de").val(f.sem_periodo === "S" ? "" : f.de ?? tela.periodo.de);
    $("#filtro_ate").val(f.sem_periodo === "S" ? "" : f.ate ?? tela.periodo.ate);
    if (f.expedicao) { const m = f.expedicao.split(","); $(".sit-expedicao").each(function () { this.checked = m.includes(this.value); }); }
    if (f.tipo || f.transacao || f.serie || f.separacao) mostrarMaisFiltros(true);
}

function mostrarMaisFiltros(mostrar) {
    $(".mais-filtros").toggleClass("d-none", !mostrar);
    $("#btnMaisFiltros").attr("aria-expanded", String(mostrar)).find("span").text(mostrar ? "Menos filtros" : "Mais filtros");
}

function recarregar() {
    if ($("#filtro_de").val() && $("#filtro_ate").val() && $("#filtro_de").val() > $("#filtro_ate").val()) { toastr["warning"]("A data inicial é maior que a final."); return; }
    if (!situacoesMarcadas()) { toastr["warning"]("Marque ao menos uma situação da expedição."); return; }
    guardar();
    tabela.ajax.reload();
}

$(async function () {
    const op = await consultarApi("/separacao_faturamento/opcoes");
    if (!op.ok) { avisarErroApi(op, "Separação de faturamento"); return; }
    tela = op.dados;
    montarOpcoes(lerSalvo());
    criarTabela();
    previa = criarPainelDetalhe({
        chave: "separacao_faturamento",
        carregar: async (id) => { const r = await consultarApi(`/separacao_faturamento/${id}`); if (!r.ok) throw { status: r.status, mensagem: r.mensagem }; return r.dados; },
        desenhar,
    });
    ligarPreviaGrid({ painel: previa, container: "#grid-lista", grid: "#datatable-separacao", tabela: () => tabela, abrir: (id) => previa.abrir(id), chaveLinha: (d) => d[6] });

    $("#filtros").on("change", ".filtro-recarrega", recarregar);
    let temporizador = null;
    $("#filtro_texto, #filtro_produto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 450); });
    $("#btnMaisFiltros").on("click", () => mostrarMaisFiltros($(".mais-filtros").first().hasClass("d-none")));
    $("#btnLimparFiltros").on("click", () => {
        try { sessionStorage.removeItem(CHAVE_FILTROS); } catch (e) { /* sem armazenamento */ }
        $("#filtro_texto, #filtro_produto").val("");
        $("#filtro_empresa, #filtro_tipo").val("").trigger("change");
        $("#filtro_transacao, #filtro_serie, #filtro_separacao").val("");
        $("#filtro_de").val(tela.periodo.de); $("#filtro_ate").val(tela.periodo.ate);
        $(".sit-expedicao").prop("checked", true);
        recarregar();
    });
    $(document).on("click", ".btn-separar", function () { abrirSeparacao(Number(this.dataset.id)); });
    $(document).on("click", ".btn-estornar", function () { estornar(Number(this.dataset.id)); });
    // Modal da separação
    $("#tabela-itens").on("change", "input.separada", function () {
        const i = separacao.itens.find((x) => x.item === Number($(this).closest("tr").data("item")));
        definirSeparada(i, this.value);
    });
    $("#btnMarcarTodos").on("click", () => { separacao.itens.forEach((i) => { i.separada = disponivel(i); }); desenharItens(); });
    $("#btnDesmarcarTodos").on("click", () => { separacao.itens.forEach((i) => { i.separada = 0; }); desenharItens(); });
    $("#leitor").on("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); lerCodigo(this.value); this.value = ""; } });
    $("#modal-separacao").on("shown.bs.modal", () => $("#leitor").trigger("focus"));
    $("#btnGravar").on("click", gravarSeparacao);
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "desc"];
        const params = new URLSearchParams({ ...lerFiltros(), ordem: ORDENACOES[coluna] || "saida", direcao, descricao_filtros: descreverFiltros() });
        for (const [k, v] of [...params.entries()]) if (v === "") params.delete(k);
        abrirExportacao({ url: `${base()}/general/billing_separation/exportar/${formato}?${params}`, formato, tabela, titulo: "Separação de faturamento" });
    });
});
