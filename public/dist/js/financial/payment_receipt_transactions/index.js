import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { escapar, moeda, dataBr, botaoMaisAcoes, janela } from "../../helpers/acoes_registro.js";
import { abrirBusca } from "../../helpers/modal_busca.js";
import { configBuscaCliente, nomeCliente } from "../../helpers/buscas/cliente.js";
import { configBuscaFornecedor, nomeFornecedor } from "../../helpers/buscas/fornecedor.js";

/*
 * Financeiro > Pagamentos > Transação com recebimentos (desktop TFRM_ConsultaTransacaoContaPagarComContaReceber).
 * Listagem com filtros; cadastro com os títulos em aberto do cliente e do fornecedor para marcar; prévia da efetivação
 * (o que cada título paga, o parcial e os que ficam de fora, caixa aberto ou conta); estorno e exclusão.
 * A API (/transacao_recebimento) confere tudo de novo ao gravar, efetuar e estornar.
 */

const API = "/transacao_recebimento";
const CHAVE_FILTROS = "transacao_recebimento_filtros";
const CHAVE_CONTA = "transacao_recebimento_conta";

let opcoes = { permissoes: {}, avisos: {}, contas: [], destino: { tipo: "conta" }, max_titulos: 300 };
let tabela = null;
const cadastro = { id: null, titulos: { R: [], P: [] }, marcados: { R: new Set(), P: new Set() } };

const r2 = (v) => Math.round((Number(v) || 0) * 100) / 100;
const sinal = (v) => (Number(v) < 0 ? "tr-negativo" : Number(v) > 0 ? "tr-positivo" : "");
const hoje = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

async function obter(url) {
    const r = await api_requisicao("GET", url);
    if (!r.ok) throw r;
    return r.dados;
}

/* ---------------------------------------------------------------- campos de busca */

function campoBusca(id, { valor, texto }) {
    const $t = $(`#${id}-texto`);
    $(`#${id}_id`).val(valor ?? "");
    $t.text(texto || $t.data("vazio") || "").toggleClass("text-muted", !texto).removeClass("is-invalid");
    $(`#${id}-limpar`).toggleClass("d-none", !valor);
}
const valorCampo = (id) => String($(`#${id}_id`).val() || "");
const textoCampo = (id) => (valorCampo(id) ? $(`#${id}-texto`).text().trim() : "");

function configCampo(id, formatar, depois) {
    return {
        aoSelecionar: (r) => { campoBusca(id, formatar(r)); if (depois) depois(); },
        aoLimpar: () => { campoBusca(id, { valor: "", texto: "" }); if (depois) depois(); },
        temValor: () => !!valorCampo(id),
    };
}
const comCodigo = (r, nome) => ({ valor: r.codigo, texto: `${r.codigo} - ${nome}` });

const BUSCAS = {
    filtro_cliente: () => abrirBusca({ ...configBuscaCliente({ titulo: "Cliente" }), ...configCampo("filtro_cliente", (r) => comCodigo(r, nomeCliente(r)), recarregar) }),
    filtro_fornecedor: () => abrirBusca({ ...configBuscaFornecedor({ titulo: "Fornecedor" }), ...configCampo("filtro_fornecedor", (r) => comCodigo(r, nomeFornecedor(r)), recarregar) }),
    tr_cliente: () => abrirBusca({ ...configBuscaCliente({ titulo: "Cliente da transação" }), ...configCampo("tr_cliente", (r) => comCodigo(r, nomeCliente(r)), () => carregarLado("R")) }),
    tr_fornecedor: () => abrirBusca({ ...configBuscaFornecedor({ titulo: "Fornecedor da transação" }), ...configCampo("tr_fornecedor", (r) => comCodigo(r, nomeFornecedor(r)), () => carregarLado("P")) }),
};

function ligarBuscas() {
    Object.entries(BUSCAS).forEach(([id, abrir]) => {
        $(`#${id}-buscar`).on("click", abrir);
        $(`#${id}-texto`).on("click keydown", (e) => {
            if (e.type === "keydown" && e.key !== "Enter" && e.key !== " ") return;
            e.preventDefault();
            abrir();
        });
        $(`#${id}-limpar`).on("click", () => {
            campoBusca(id, { valor: "", texto: "" });
            if (id.startsWith("filtro_")) recarregar();
            if (id === "tr_cliente") carregarLado("R");
            if (id === "tr_fornecedor") carregarLado("P");
        });
        campoBusca(id, { valor: "", texto: "" });
    });
}

/* ---------------------------------------------------------------- filtros e listagem */

function lerFiltros() {
    return {
        situacao: $("#filtro_situacao").val() || "TODAS",
        tipo_data: $("#filtro_tipo_data").val() || "CADASTRO",
        data_inicial: $("#filtro_data_inicial").val() || "",
        data_final: $("#filtro_data_final").val() || "",
        cliente: valorCampo("filtro_cliente"), cliente_texto: textoCampo("filtro_cliente"),
        fornecedor: valorCampo("filtro_fornecedor"), fornecedor_texto: textoCampo("filtro_fornecedor"),
        texto: String($("#filtro_texto").val() || "").trim(),
    };
}

function aplicarFiltros(f = {}) {
    $("#filtro_situacao").val(f.situacao || "TODAS");
    $("#filtro_tipo_data").val(f.tipo_data || "CADASTRO");
    $("#filtro_data_inicial").val(f.data_inicial || "");
    $("#filtro_data_final").val(f.data_final || "");
    campoBusca("filtro_cliente", { valor: f.cliente || "", texto: f.cliente_texto || "" });
    campoBusca("filtro_fornecedor", { valor: f.fornecedor || "", texto: f.fornecedor_texto || "" });
    $("#filtro_texto").val(f.texto || "");
}

function parametros() {
    const f = lerFiltros();
    const p = { situacao: f.situacao, tipo_data: f.tipo_data, data_inicial: f.data_inicial, data_final: f.data_final, cliente: f.cliente, fornecedor: f.fornecedor, texto: f.texto };
    return Object.fromEntries(Object.entries(p).filter(([, v]) => v !== ""));
}

function recarregar() {
    sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltros()));
    if (tabela) tabela.ajax.reload();
}

const COLUNAS = [
    { ordem: "id", classe: "text-nowrap", celula: (t) => `<b>${escapar(t.numero)}</b>`, prioridade: 1 },
    { ordem: "descricao", classe: "grid-quebra", celula: (t) => `${escapar(t.descricao)}<small class="d-block text-muted">Cadastro ${escapar(dataBr(t.data_cadastro))}</small>`, prioridade: 2 },
    { ordem: "cliente", classe: "grid-quebra", celula: (t) => `${escapar(t.cliente.nome || "-")}<small class="d-block text-muted">${escapar(t.cliente.codigo || "")}</small>`, prioridade: 5 },
    { ordem: "fornecedor", classe: "grid-quebra", celula: (t) => `${escapar(t.fornecedor.nome || "-")}<small class="d-block text-muted">${escapar(t.fornecedor.codigo || "")}</small>`, prioridade: 6 },
    { ordem: "data_baixa", classe: "text-nowrap", celula: (t) => escapar(dataBr(t.data_baixa)) || "-", prioridade: 7 },
    { ordem: "total_receber", classe: "text-right text-nowrap", celula: (t) => `${moeda(t.total_receber)}<small class="d-block text-muted">${plural(t.qtd_receber, "título", "títulos")}</small>`, prioridade: 8 },
    { ordem: "total_pagar", classe: "text-right text-nowrap", celula: (t) => `${moeda(t.total_pagar)}<small class="d-block text-muted">${plural(t.qtd_pagar, "título", "títulos")}</small>`, prioridade: 9 },
    { classe: "text-right text-nowrap", celula: (t) => `<span class="${sinal(t.diferenca)}">${moeda(t.diferenca)}</span>`, prioridade: 10 },
    { ordem: "situacao", classe: "text-nowrap", celula: seloSituacao, prioridade: 3 },
    { classe: "text-right text-nowrap", celula: acoes, prioridade: 4 },
];

function seloSituacao(t) {
    if (t.situacao !== "EFETUADA") return '<span class="badge badge-warning">Pendente</span>';
    const gerado = t.receber_gerado ? `Restante a receber: título ${escapar(t.receber_gerado.numero)}` : t.pagar_gerado ? `Restante a pagar: título ${escapar(t.pagar_gerado.numero)}` : "";
    return `<span class="badge badge-success">Efetuada</span><small class="d-block text-muted">${t.destino === "CAIXA" ? "No caixa" : "Na conta"} · baixa ${escapar(t.cod_baixa)}</small>`
        + (gerado ? `<small class="d-block text-muted">${gerado}</small>` : "");
}

function acoes(t) {
    const id = escapar(t.id);
    const item = (acao, icone, texto, extra = "") => `<a class="dropdown-item" href="#" data-acao="${acao}" data-id="${id}" ${extra}><i class="fas ${icone} mr-2"></i>${texto}</a>`;
    const menu = t.situacao === "EFETUADA"
        ? item("estornar", "fa-undo text-warning", "Estornar", opcoes.permissoes.estornar ? "" : `data-sem-permissao="${escapar(opcoes.avisos.estornar)}"`)
        : item("efetuar", "fa-check text-success", "Efetuar") + item("alterar", "fa-pen", "Alterar") + '<div class="dropdown-divider"></div>' + item("excluir", "fa-trash text-danger", "Excluir");
    return `<div class="btn-group"><button type="button" class="btn btn-sm btn-light border" data-acao="ver" data-id="${id}"><i class="fas fa-eye mr-1"></i>Ver</button>${botaoMaisAcoes(menu)}</div>`;
}

function montarTabela() {
    tabela = $("#datatable-transacoes").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        order: [[0, "desc"]],
        pageLength: 50,
        lengthMenu: [[25, 50, 100, 200], [25, 50, 100, 200]],
        language: { ...IDIOMA_DATATABLE, processing: "Carregando…", emptyTable: "Nenhuma transação nos filtros escolhidos.", lengthMenu: "_MENU_ transações por página" },
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: COLUNAS.map((c, i) => ({ targets: i, className: c.classe, orderable: !!c.ordem, responsivePriority: c.prioridade })),
        ajax: (data, callback) => {
            const vazio = () => callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
            const p = new URLSearchParams({ ...parametros(), offset: data.start, limit: data.length });
            const ordem = data.order && data.order[0];
            if (ordem && COLUNAS[ordem.column] && COLUNAS[ordem.column].ordem) { p.set("ordem", COLUNAS[ordem.column].ordem); p.set("direcao", ordem.dir); }
            obter(`${API}?${p}`)
                .then((d) => callback({ draw: data.draw, recordsTotal: d.total, recordsFiltered: d.total, data: d.data.map((t) => COLUNAS.map((c) => c.celula(t))) }))
                .catch((r) => {
                    vazio();
                    if (r && r.status === 422 && r.mensagem) toastr["warning"](r.mensagem);
                    else avisarErroApi(r || {}, "Não foi possível listar as transações");
                });
        },
    });
}

/* ---------------------------------------------------------------- detalhe */

function tabelaTitulos(lista, { pagamento = true } = {}) {
    if (!lista.length) return '<p class="text-muted small mb-0">Nenhum título.</p>';
    const linhas = lista.map((x) => `<tr><td>${escapar(x.documento || x.numero)}<small class="d-block text-muted">Título ${escapar(x.numero)} · empresa ${escapar(x.filial)}</small></td>
        <td class="d-none d-md-table-cell">${escapar(x.nome)}</td><td class="text-nowrap">${escapar(dataBr(x.vencimento))}</td>
        ${pagamento ? `<td class="text-nowrap">${escapar(dataBr(x.data_pagamento)) || "-"}</td>` : ""}<td class="text-right text-nowrap">${moeda(x.valor)}</td></tr>`).join("");
    return `<div class="table-responsive"><table class="table table-sm mb-0"><thead><tr><th>Documento</th><th class="d-none d-md-table-cell">Nome</th><th>Vencimento</th>
        ${pagamento ? "<th>Pagamento</th>" : ""}<th class="text-right">Valor</th></tr></thead><tbody>${linhas}</tbody></table></div>`;
}

function cartoesTotais(receber, pagar, { rotuloDif = "Diferença (a receber − a pagar)" } = {}) {
    const dif = r2(receber - pagar);
    const ajuda = dif > 0 ? "Sobra a receber: vira um título a receber em aberto ao efetuar" : dif < 0 ? "Sobra a pagar: vira um título a pagar em aberto ao efetuar" : "Os dois lados se compensam por inteiro";
    return `<div class="tr-cartao tr-receber"><h4>A receber</h4><div class="tr-valor">${moeda(receber)}</div></div>
        <div class="tr-cartao tr-pagar"><h4>A pagar</h4><div class="tr-valor">${moeda(pagar)}</div></div>
        <div class="tr-cartao tr-dif"><h4>${rotuloDif}</h4><div class="tr-valor ${sinal(dif)}">${moeda(dif)}</div><small>${ajuda}</small></div>`;
}

async function verTransacao(id) {
    const $m = janela("Transação", "", "modal-xl");
    let t;
    try { t = await obter(`${API}/${encodeURIComponent(id)}`); } catch (r) {
        $m.modal("hide");
        return avisarErroApi(r, "Não foi possível abrir a transação");
    }
    $m.find(".modal-title").text(`Transação ${t.numero}`);
    $m.find(".grid-subtitulo").text(t.descricao);
    const efetuada = t.situacao === "EFETUADA";
    $m.find(".modal-body").html(`
        <div class="row small mb-2">
            <div class="col-12 col-md-6"><b>Cliente:</b> ${escapar(t.cliente.codigo)} - ${escapar(t.cliente.nome)}</div>
            <div class="col-12 col-md-6"><b>Fornecedor:</b> ${escapar(t.fornecedor.codigo)} - ${escapar(t.fornecedor.nome)}</div>
            <div class="col-6 col-md-3"><b>Cadastro:</b> ${escapar(dataBr(t.data_cadastro))}</div>
            <div class="col-6 col-md-3"><b>Baixa:</b> ${escapar(dataBr(t.data_baixa)) || "-"}</div>
            <div class="col-12 col-md-6">${seloSituacao(t)}</div>
        </div>
        <div class="tr-resumo mb-3">${cartoesTotais(t.total_receber, t.total_pagar)}</div>
        <div class="row"><div class="col-12 col-lg-6"><h4 class="h6">Recebimentos</h4>${tabelaTitulos(t.receber)}</div>
        <div class="col-12 col-lg-6 mt-3 mt-lg-0"><h4 class="h6">Pagamentos</h4>${tabelaTitulos(t.pagar)}</div></div>`);
    const botao = efetuada
        ? (opcoes.permissoes.estornar ? `<button type="button" class="btn btn-warning" data-acao="estornar" data-id="${escapar(t.id)}"><i class="fas fa-undo mr-1"></i>Estornar</button>` : "")
        : `<button type="button" class="btn btn-light border" data-acao="alterar" data-id="${escapar(t.id)}"><i class="fas fa-pen mr-1"></i>Alterar</button>
           <button type="button" class="btn btn-success" data-acao="efetuar" data-id="${escapar(t.id)}"><i class="fas fa-check mr-1"></i>Efetuar</button>`;
    $m.find(".modal-footer").prepend(botao);
}

/* ---------------------------------------------------------------- cadastro */

function desenharLado(tipo) {
    const $lado = $(`.tr-lado[data-lado="${tipo}"]`);
    const lista = cadastro.titulos[tipo];
    const marcados = cadastro.marcados[tipo];
    const pessoa = tipo === "R" ? "cliente" : "fornecedor";
    let corpo;
    if (!valorCampo(tipo === "R" ? "tr_cliente" : "tr_fornecedor")) corpo = `<tr><td colspan="5" class="text-center text-muted py-4">Escolha o ${pessoa} para ver os títulos em aberto.</td></tr>`;
    else if (!lista.length) corpo = `<tr><td colspan="5" class="text-center text-muted py-4">Nenhum título em aberto deste ${pessoa} fora de outra transação.</td></tr>`;
    else corpo = lista.map((x) => {
        const marcado = marcados.has(String(x.codigo));
        return `<tr class="${marcado ? "tr-marcado" : ""}" data-codigo="${escapar(x.codigo)}">
            <td class="tr-check"><input type="checkbox" class="tr-marca" aria-label="Marcar o título ${escapar(x.numero)}" ${marcado ? "checked" : ""}></td>
            <td>${escapar(x.documento || x.numero)}<small class="d-block text-muted">Título ${escapar(x.numero)}</small></td>
            <td class="d-none d-sm-table-cell">${escapar(x.filial)}</td><td class="text-nowrap">${escapar(dataBr(x.vencimento))}</td>
            <td class="text-right text-nowrap">${moeda(x.valor)}</td></tr>`;
    }).join("");
    $lado.find("tbody").html(corpo);
    const total = totalLado(tipo);
    $lado.find(".tr-qtd").text(marcados.size ? `${plural(marcados.size, "marcado", "marcados")} de ${lista.length}` : "Nenhum marcado");
    $lado.find(".tr-total").text(moeda(total));
    desenharResumo();
}

const totalLado = (tipo) => r2(cadastro.titulos[tipo].filter((x) => cadastro.marcados[tipo].has(String(x.codigo))).reduce((s, x) => s + Number(x.valor), 0));
const desenharResumo = () => $("#tr_resumo").html(cartoesTotais(totalLado("R"), totalLado("P"), { rotuloDif: "Diferença dos marcados" }));

let pedidoLado = { R: 0, P: 0 };
async function carregarLado(tipo, { manterMarcados = false } = {}) {
    const campo = tipo === "R" ? "tr_cliente" : "tr_fornecedor";
    const pessoa = valorCampo(campo);
    if (!manterMarcados) cadastro.marcados[tipo] = new Set();
    cadastro.titulos[tipo] = [];
    if (!pessoa) return desenharLado(tipo);
    const pedido = ++pedidoLado[tipo];
    $(`.tr-lado[data-lado="${tipo}"] tbody`).html('<tr><td colspan="5" class="text-center text-muted py-4"><span class="spinner-border spinner-border-sm mr-2"></span>Carregando…</td></tr>');
    const p = new URLSearchParams({ pessoa });
    if (cadastro.id) p.set("transacao", cadastro.id);
    try {
        const d = await obter(`${API}/titulos/${tipo}?${p}`);
        if (pedido !== pedidoLado[tipo]) return;
        cadastro.titulos[tipo] = d.data;
        if (manterMarcados) d.data.filter((x) => x.selecionado === "S").forEach((x) => cadastro.marcados[tipo].add(String(x.codigo)));
        if (d.mais) toastr["info"](`Mostrando os ${opcoes.max_titulos} primeiros títulos em aberto (por vencimento).`);
    } catch (r) {
        if (pedido !== pedidoLado[tipo]) return;
        avisarErroApi(r, "Não foi possível buscar os títulos em aberto");
    }
    desenharLado(tipo);
}

function limparCadastro() {
    cadastro.id = null;
    cadastro.titulos = { R: [], P: [] };
    cadastro.marcados = { R: new Set(), P: new Set() };
    $("#tr_descricao").val("").removeClass("is-invalid");
    $("#tr_data_baixa").val(hoje()).removeClass("is-invalid");
    campoBusca("tr_cliente", { valor: "", texto: "" });
    campoBusca("tr_fornecedor", { valor: "", texto: "" });
    desenharLado("R");
    desenharLado("P");
}

function novaTransacao() {
    limparCadastro();
    $("#titulo_transacao").text("Nova transação");
    $("#subtitulo_transacao").text("Escolha o cliente e o fornecedor e marque os títulos de cada lado");
    $("#modal-transacao").modal("show");
}

async function alterarTransacao(id) {
    let t;
    try { t = await obter(`${API}/${encodeURIComponent(id)}`); } catch (r) { return avisarErroApi(r, "Não foi possível abrir a transação"); }
    if (t.situacao === "EFETUADA") return toastr["warning"]("Esta transação já foi efetuada: estorne-a antes de alterar.");
    $(".modal.show").modal("hide");
    limparCadastro();
    cadastro.id = t.id;
    $("#titulo_transacao").text(`Alterar transação ${t.numero}`);
    $("#subtitulo_transacao").text("Os títulos já ligados a esta transação aparecem marcados");
    $("#tr_descricao").val(t.descricao);
    $("#tr_data_baixa").val(t.data_baixa || hoje());
    campoBusca("tr_cliente", { valor: t.cliente.codigo, texto: `${t.cliente.codigo} - ${t.cliente.nome}` });
    campoBusca("tr_fornecedor", { valor: t.fornecedor.codigo, texto: `${t.fornecedor.codigo} - ${t.fornecedor.nome}` });
    $("#modal-transacao").modal("show");
    await Promise.all([carregarLado("R", { manterMarcados: true }), carregarLado("P", { manterMarcados: true })]);
}

/** Problemas do cadastro antes de enviar (a API confere de novo). */
function problemasCadastro(corpo) {
    const p = [];
    $("#tr_descricao").toggleClass("is-invalid", !corpo.descricao);
    $("#tr_data_baixa").toggleClass("is-invalid", !corpo.data_baixa);
    $("#tr_cliente-texto").toggleClass("is-invalid", !corpo.cliente);
    $("#tr_fornecedor-texto").toggleClass("is-invalid", !corpo.fornecedor);
    if (!corpo.descricao) p.push("Informe a descrição.");
    if (!corpo.data_baixa) p.push("Informe a data da baixa.");
    if (!corpo.cliente) p.push("Escolha o cliente.");
    if (!corpo.fornecedor) p.push("Escolha o fornecedor.");
    if (!corpo.receber.length) p.push("Marque pelo menos um título a receber.");
    if (!corpo.pagar.length) p.push("Marque pelo menos um título a pagar.");
    return p;
}

async function gravar() {
    const corpo = {
        descricao: String($("#tr_descricao").val() || "").trim(), data_baixa: $("#tr_data_baixa").val() || "",
        cliente: valorCampo("tr_cliente"), fornecedor: valorCampo("tr_fornecedor"),
        receber: [...cadastro.marcados.R], pagar: [...cadastro.marcados.P],
    };
    const problemas = problemasCadastro(corpo);
    if (problemas.length) return Swal.fire({ icon: "warning", title: "Confira a transação", html: problemas.map(escapar).join("<br>"), confirmButtonColor: "#375265" });
    const r = cadastro.id
        ? await api_requisicao("PUT", `${API}/${encodeURIComponent(cadastro.id)}`, corpo)
        : await api_requisicao("POST", API, corpo);
    if (!r.ok) return avisarErroApi(r, "Não foi possível gravar a transação");
    $("#modal-transacao").modal("hide");
    toastr["success"](r.mensagem || "Transação gravada.");
    tabela.ajax.reload(null, false);
}

function marcarLado(tipo, modo) {
    const marcados = cadastro.marcados[tipo];
    cadastro.titulos[tipo].forEach((x) => {
        const c = String(x.codigo);
        const marcar = modo === "todos" ? true : modo === "nenhum" ? false : !marcados.has(c);
        if (marcar) marcados.add(c); else marcados.delete(c);
    });
    desenharLado(tipo);
}

/* ---------------------------------------------------------------- efetuar, estornar e excluir */

function situacaoNoPlano(x, parcial) {
    if (!(x.pago > 0)) return '<span class="badge badge-light border">Fica de fora</span>';
    if (parcial && parcial.codigo === x.codigo) return `<span class="badge badge-warning">Parcial</span><small class="d-block text-muted">Restante ${moeda(x.restante)} em aberto</small>`;
    return '<span class="badge badge-success">Baixa total</span>';
}

function ladoDoPlano(titulo, lado, titulos) {
    const porNumero = new Map(titulos.map((t) => [Number(t.numero), t]));
    const itens = [...lado.baixados, ...lado.fora];
    const linhas = itens.map((x) => {
        const t = porNumero.get(Number(x.codigo)) || {};
        const classe = !(x.pago > 0) ? "tr-fora" : lado.parcial && lado.parcial.codigo === x.codigo ? "tr-parcial" : "";
        return `<tr class="${classe}"><td>${escapar(t.documento || x.codigo)}<small class="d-block text-muted">Título ${escapar(x.codigo)} · venc. ${escapar(dataBr(t.vencimento))}</small></td>
            <td class="text-right text-nowrap">${moeda(x.valor)}</td><td class="text-right text-nowrap"><b>${moeda(x.pago)}</b></td><td>${situacaoNoPlano(x, lado.parcial)}</td></tr>`;
    }).join("");
    return `<div class="tr-previa-lado"><h4>${titulo}</h4><div class="table-responsive"><table class="table table-sm mb-0"><thead><tr><th>Documento</th>
        <th class="text-right">Valor</th><th class="text-right">Baixa</th><th>Situação</th></tr></thead><tbody>${linhas}</tbody></table></div></div>`;
}

async function efetuarTransacao(id) {
    let p;
    try { p = await obter(`${API}/${encodeURIComponent(id)}/previa`); } catch (r) { return avisarErroApi(r, "Não foi possível preparar a efetivação"); }
    $(".modal.show").modal("hide");
    const t = p.transacao;
    const parcial = p.plano.receber.parcial || p.plano.pagar.parcial;
    const vencParcial = parcial ? ((p.plano.receber.parcial ? t.receber : t.pagar).find((x) => Number(x.numero) === Number(parcial.codigo)) || {}).vencimento || "" : "";
    const ultimaConta = localStorage.getItem(CHAVE_CONTA) || "";
    const destino = p.destino.tipo === "caixa"
        ? `<div class="alert alert-info mb-3"><i class="fas fa-cash-register mr-1"></i> As baixas serão lançadas no caixa <b>${escapar(p.destino.caixa_nome)}</b> (sessão ${escapar(p.destino.sessao)}), aberto em seu nome, em dinheiro.</div>`
        : `<div class="form-group"><label for="ef_conta" class="obrigatorio">Conta em que as baixas serão lançadas</label>
            <select id="ef_conta" class="form-control"><option value="">Escolha a conta</option>${opcoes.contas.map((c) => `<option value="${escapar(c.codigo)}" ${String(c.codigo) === ultimaConta ? "selected" : ""}>${escapar(c.codigo)} - ${escapar(c.nome)}</option>`).join("")}</select>
            <small class="form-text text-muted">Você não tem caixa aberto. Cada título vira um lançamento na conta, na data da baixa (${escapar(dataBr(t.data_baixa))}).</small></div>`;
    const restante = parcial
        ? `<div class="form-group"><label for="ef_vencimento">Vencimento do título com o restante (${moeda(parcial.restante)})</label>
            <input type="date" id="ef_vencimento" class="form-control" value="${escapar(vencParcial)}">
            <small class="form-text text-muted">O título ${escapar(parcial.codigo)} fica com o valor baixado e o restante vira um título novo em aberto, com os mesmos dados.</small></div>`
        : "";
    const $m = janela(`Efetuar a transação ${escapar(t.numero)}`, escapar(t.descricao), "modal-lg");
    $m.find(".modal-body").html(`
        <div class="tr-resumo mb-3">
            <div class="tr-cartao tr-dif"><h4>Valor compensado</h4><div class="tr-valor">${moeda(p.plano.compensado)}</div><small>Baixa em ${escapar(dataBr(t.data_baixa))}</small></div>
            <div class="tr-cartao tr-receber"><h4>A receber</h4><div class="tr-valor">${moeda(p.plano.total_receber)}</div></div>
            <div class="tr-cartao tr-pagar"><h4>A pagar</h4><div class="tr-valor">${moeda(p.plano.total_pagar)}</div></div>
        </div>
        ${destino}${restante}
        ${ladoDoPlano("Recebimentos do cliente", p.plano.receber, t.receber)}
        ${ladoDoPlano("Pagamentos ao fornecedor", p.plano.pagar, t.pagar)}
        ${[...p.plano.receber.fora, ...p.plano.pagar.fora].length ? '<p class="small text-muted mt-2 mb-0">Os títulos que ficam de fora saem da transação e continuam em aberto.</p>' : ""}`);
    $m.find(".modal-footer").prepend('<button type="button" class="btn btn-success" id="btnConfirmarEfetuar"><i class="fas fa-check mr-1"></i>Efetuar</button>');
    $m.find("#btnConfirmarEfetuar").on("click", async () => {
        const corpo = {};
        if (p.destino.tipo !== "caixa") {
            corpo.conta = $m.find("#ef_conta").val();
            if (!corpo.conta) { $m.find("#ef_conta").addClass("is-invalid").trigger("focus"); return toastr["warning"]("Escolha a conta em que as baixas serão lançadas."); }
            localStorage.setItem(CHAVE_CONTA, corpo.conta);
        }
        if (parcial) corpo.vencimento_restante = $m.find("#ef_vencimento").val() || "";
        const r = await api_requisicao("POST", `${API}/${encodeURIComponent(t.id)}/efetuar`, corpo);
        if (!r.ok) return avisarErroApi(r, "Não foi possível efetuar a transação");
        $m.modal("hide");
        Swal.fire({ icon: "success", title: "Transação efetuada", text: r.mensagem, confirmButtonColor: "#375265" });
        tabela.ajax.reload(null, false);
    });
}

async function estornarTransacao(id) {
    if (!opcoes.permissoes.estornar) return Swal.fire({ icon: "warning", title: "Sem permissão", html: opcoes.avisos.estornar, confirmButtonColor: "#375265" });
    const c = await Swal.fire({
        icon: "question", title: "Estornar a transação?", confirmButtonText: "Estornar", cancelButtonText: "Cancelar", showCancelButton: true, confirmButtonColor: "#c27c0e",
        html: "As baixas dos títulos são desfeitas (os lançamentos saem do caixa ou da conta) e o restante da baixa parcial volta ao título original. A transação volta a ficar pendente.",
    });
    if (!c.isConfirmed) return;
    const r = await api_requisicao("POST", `${API}/${encodeURIComponent(id)}/estornar`);
    if (!r.ok) return avisarErroApi(r, "Não foi possível estornar a transação");
    $(".modal.show").modal("hide");
    toastr["success"](r.mensagem || "Transação estornada.");
    tabela.ajax.reload(null, false);
}

async function excluirTransacao(id) {
    const c = await Swal.fire({
        icon: "warning", title: "Excluir a transação?", text: "Os títulos continuam em aberto; só a transação é excluída.",
        confirmButtonText: "Excluir", cancelButtonText: "Cancelar", showCancelButton: true, confirmButtonColor: "#d33",
    });
    if (!c.isConfirmed) return;
    const r = await api_requisicao("DELETE", `${API}/${encodeURIComponent(id)}`);
    if (!r.ok) return avisarErroApi(r, "Não foi possível excluir a transação");
    toastr["success"](r.mensagem || "Transação excluída.");
    tabela.ajax.reload(null, false);
}

const ACOES = { ver: verTransacao, alterar: alterarTransacao, efetuar: efetuarTransacao, estornar: estornarTransacao, excluir: excluirTransacao };

/* ---------------------------------------------------------------- início */

async function iniciar() {
    ligarBuscas();
    try { opcoes = await obter(`${API}/opcoes`); } catch (r) { avisarErroApi(r, "Não foi possível abrir a transação com recebimentos"); }
    try { aplicarFiltros(JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "{}")); } catch (e) { aplicarFiltros({}); }
    montarTabela();

    $("#filtro_situacao, #filtro_tipo_data, #filtro_data_inicial, #filtro_data_final").on("change", recarregar);
    let espera = null;
    $("#filtro_texto").on("input", () => { clearTimeout(espera); espera = setTimeout(recarregar, 400); });
    $("#btnLimparFiltros").on("click", () => { aplicarFiltros({}); recarregar(); });
    $("#btnNova").on("click", novaTransacao);
    $("#btnGravar").on("click", gravar);
    $("#tr_descricao, #tr_data_baixa").on("input change", function () { $(this).removeClass("is-invalid"); });

    $(document).on("click", "[data-acao]", function (e) {
        e.preventDefault();
        if ($(this).is("[data-sem-permissao]")) return;
        const acao = ACOES[$(this).data("acao")];
        if (acao) acao(String($(this).data("id")));
    });
    $(".tr-lado").on("change", ".tr-marca", function () {
        const tipo = $(this).closest(".tr-lado").data("lado");
        const codigo = String($(this).closest("tr").data("codigo"));
        if (this.checked) cadastro.marcados[tipo].add(codigo); else cadastro.marcados[tipo].delete(codigo);
        desenharLado(tipo);
    });
    $(".tr-lado").on("click", "tbody tr[data-codigo] td:not(.tr-check)", function () {
        $(this).closest("tr").find(".tr-marca").trigger("click");
    });
    $(".tr-lado").on("click", "[data-marcar]", function () { marcarLado($(this).closest(".tr-lado").data("lado"), $(this).data("marcar")); });
}

$(iniciar);
