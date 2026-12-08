import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { buscarFornecedor, textoFornecedor } from "../../../helpers/buscas/fornecedor.js";
import { buscarColaborador, textoColaborador } from "../../../helpers/buscas/colaborador.js";
import { escapar, base } from "../../../helpers/acoes_registro.js";
import { moeda, dataBr } from "../utils/detalhe.js";

/*
 * Formar lote (Novo e Alterar), como o TCad_LotePedVenda do desktop: descrição, entrega (entregador, motorista,
 * responsável e veículo) e os pedidos, escolhidos numa busca com os filtros do desktop (pedidos ou orçamentos em
 * aberto, períodos de cadastro e de faturamento, vendedor, setor, região e sub-regiões dela, UF, situações, pronta-entrega,
 * destacados e texto). A seleção fica guardada entre uma busca e outra; os pedidos só mudam com o lote aberto.
 * Região e sub-regiões (chamado 52409): a região do pedido é a da sub-região do cliente; a lista pode ser agrupada por
 * região > sub-região, com uma caixa em cada grupo para marcar todos os pedidos dele e os números do grupo.
 */

const UFS = ["AC", "AL", "AM", "AP", "BA", "CE", "DF", "ES", "GO", "MA", "MG", "MS", "MT", "PA", "PB", "PE", "PI", "PR", "RJ", "RN", "RO", "RR", "RS", "SC", "SE", "SP", "TO"];
let alterado = false;
let tela = null;
let registro = null;
let podePedidos = true;
const escolhas = { entregador: { codigo: 0, texto: "" }, motorista: { codigo: 0, texto: "" }, responsavel: { codigo: 0, texto: "" }, vendedor: { codigo: 0, texto: "" }, setor: { codigo: 0, texto: "" }, regiao: { codigo: 0, texto: "" } };
const selecionados = new Map(); // codigo → pedido
let subregioes = []; // sub-regiões da região escolhida: [{ codigo, nome }]
const subMarcadas = new Set();
let exibidos = [];
const $tela = () => $(".tela").first();
const num = (v, casas = 2) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });

/* ---------- campos de busca ---------- */

function definir(id, codigo, texto) {
    const antes = escolhas[id].codigo;
    escolhas[id] = { codigo: Number(codigo) || 0, texto: Number(codigo) ? texto : "" };
    $(`#${id}_texto`).val(escolhas[id].texto);
    alterado = true;
    if (id === "regiao" && antes !== escolhas.regiao.codigo) carregarSubregioes([]);
}

/* ---------- sub-regiões da região ---------- */

function desenharSubregioes() {
    const $l = $("#lista_subregioes");
    if (!escolhas.regiao.codigo) return $l.html('<span class="small text-muted">Escolha a região para dividir o lote pelas sub-regiões dela.</span>');
    if (!subregioes.length) return $l.html('<span class="small text-muted">A região não tem sub-regiões cadastradas.</span>');
    $l.html(subregioes.map((s) => `<div class="custom-control custom-checkbox">
            <input type="checkbox" class="custom-control-input marca-subregiao" id="sub_${s.codigo}" data-codigo="${s.codigo}" ${subMarcadas.has(s.codigo) ? "checked" : ""}>
            <label class="custom-control-label" for="sub_${s.codigo}">${escapar(s.nome)}</label></div>`).join(""));
}

/** Lista as sub-regiões da região escolhida; `marcadas` = códigos que vêm marcados (lote gravado). */
async function carregarSubregioes(marcadas) {
    subMarcadas.clear();
    marcadas.forEach((c) => subMarcadas.add(Number(c)));
    subregioes = [];
    const regiao = escolhas.regiao.codigo;
    if (regiao) {
        $("#lista_subregioes").html('<span class="small text-muted"><span class="spinner-border spinner-border-sm mr-1"></span> Carregando as sub-regiões...</span>');
        const r = await api_requisicao("GET", `/subregiao/?${new URLSearchParams({ regiao_id: regiao, limit: 500, offset: 0, ordem: JSON.stringify([{ campo: "nome", ordem: "asc" }]) })}`);
        if (regiao !== escolhas.regiao.codigo) return; // trocou de região enquanto carregava
        if (!r.ok) { avisarErroApi(r, "Não foi possível carregar as sub-regiões"); }
        subregioes = r.ok ? (r.dados.data || r.dados || []).map((s) => ({ codigo: Number(s.codigo), nome: s.nome })) : [];
        // Sub-região gravada que saiu da região continua na lista, para não sumir do filtro sem aviso
        marcadas.filter((c) => !subregioes.some((s) => s.codigo === Number(c))).forEach((c) => subregioes.push({ codigo: Number(c), nome: `${c} (fora da região)` }));
    }
    desenharSubregioes();
}

const BUSCAS = {
    entregador: () => buscarFornecedor({ titulo: "Entregador (transportadora)", params: {}, aoSelecionar: (r) => definir("entregador", r.codigo, textoFornecedor(r)), aoLimpar: () => definir("entregador", 0), temValor: () => !!escolhas.entregador.codigo }),
    motorista: () => buscarColaborador({ titulo: "Motorista", aoSelecionar: (r) => definir("motorista", r.codigo, textoColaborador(r)), aoLimpar: () => definir("motorista", 0), temValor: () => !!escolhas.motorista.codigo }),
    responsavel: () => buscarColaborador({ titulo: "Responsável", aoSelecionar: (r) => definir("responsavel", r.codigo, textoColaborador(r)), aoLimpar: () => definir("responsavel", 0), temValor: () => !!escolhas.responsavel.codigo }),
    vendedor: () => buscarColaborador({ titulo: "Vendedor", aoSelecionar: (r) => definir("vendedor", r.codigo, textoColaborador(r)), aoLimpar: () => definir("vendedor", 0), temValor: () => !!escolhas.vendedor.codigo }),
    setor: () => abrirBusca({
        titulo: "Setor", endpoint: "/setor/", params: { ativo: "S" }, placeholder: "Nome ou código", ordem: { campo: "nome", ordem: "asc" },
        item: (s) => ({ codigo: s.codigo, titulo: s.nome }), aoSelecionar: (s) => definir("setor", s.codigo, `${s.codigo} - ${s.nome}`),
        aoLimpar: () => definir("setor", 0), temValor: () => !!escolhas.setor.codigo,
    }),
    regiao: () => abrirBusca({
        titulo: "Região", endpoint: "/regiao/", placeholder: "Nome ou código", ordem: { campo: "nome", ordem: "asc" },
        item: (r) => ({ codigo: r.codigo, titulo: r.nome }), aoSelecionar: (r) => definir("regiao", r.codigo, `${r.codigo} - ${r.nome}`),
        aoLimpar: () => definir("regiao", 0), temValor: () => !!escolhas.regiao.codigo,
    }),
};

/* ---------- pedidos ---------- */

const COLUNAS = 11;
const agrupar = () => $("#agrupar_regiao").is(":checked");
const SEM = "Sem região";
const chaveRegiao = (p) => `r${p.regiao || 0}`;
const chaveSub = (p) => `r${p.regiao || 0}s${p.subregiao || 0}`;

/** Grupos região > sub-região na ordem alfabética (sem região por último): [{ chave, nome, pedidos, subs: [...] }]. */
function agruparPedidos(lista) {
    const regioes = new Map();
    for (const p of lista) {
        const r = regioes.get(chaveRegiao(p)) || { chave: chaveRegiao(p), nome: p.texto_regiao || (p.subregiao ? "Sub-regiões sem região" : SEM), vazio: !p.regiao && !p.subregiao, pedidos: [], subs: new Map() };
        r.pedidos.push(p);
        if (p.subregiao) {
            const s = r.subs.get(chaveSub(p)) || { chave: chaveSub(p), nome: p.texto_subregiao, pedidos: [] };
            s.pedidos.push(p);
            r.subs.set(chaveSub(p), s);
        }
        regioes.set(chaveRegiao(p), r);
    }
    const porNome = (a, b) => (a.vazio - b.vazio) || a.nome.localeCompare(b.nome, "pt-BR");
    return [...regioes.values()].sort(porNome).map((r) => ({ ...r, subs: [...r.subs.values()].sort(porNome) }));
}

function linhaGrupo(g, sub) {
    return `<tr class="grupo-pedidos${sub ? " grupo-sub" : ""}" data-grupo="${g.chave}">
        <td><div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input marca-grupo" id="grp_${g.chave}" data-grupo="${g.chave}" ${podePedidos ? "" : "disabled"}><label class="custom-control-label" for="grp_${g.chave}"><span class="sr-only">Marcar os pedidos de ${escapar(g.nome)}</span></label></div></td>
        <td colspan="${COLUNAS - 1}"><span class="grupo-nome">${sub ? "" : '<i class="fas fa-map-marked-alt mr-1 text-muted"></i>'}<b>${escapar(g.nome)}</b></span><span class="grupo-numeros" data-numeros="${g.chave}"></span></td>
    </tr>`;
}

/** Pedidos de um grupo (região ou sub-região) da lista atual. */
const pedidosDoGrupo = (chave) => listaAtual().filter((p) => chaveRegiao(p) === chave || chaveSub(p) === chave);

/** Caixa (marcado / parcial) e números de cada grupo: quantidade, selecionados, peso e total dos selecionados. */
function atualizarGrupos() {
    $("#lista_pedidos tr.grupo-pedidos").each(function () {
        const chave = $(this).data("grupo");
        const lista = pedidosDoGrupo(chave);
        const sel = lista.filter((p) => selecionados.has(p.codigo));
        const soma = (k) => sel.reduce((s, p) => s + (Number(p[k]) || 0), 0);
        $(this).find(".marca-grupo").prop("checked", lista.length > 0 && sel.length === lista.length).prop("indeterminate", sel.length > 0 && sel.length < lista.length);
        $(this).find(".grupo-numeros").text(` · ${lista.length} pedido(s) · ${sel.length} selecionado(s)${sel.length ? ` · ${num(soma("peso"))} kg · ${moeda(soma("total"))}` : ""}`);
    });
}

function linhaPedido(p) {
    const marcado = selecionados.has(p.codigo);
    const sinais = [p.pronta_entrega ? '<span class="badge badge-light border" title="Pronta-entrega">PE</span>' : "", p.destacado ? '<span class="badge badge-warning" title="Destacado">Destaque</span>' : ""].join(" ");
    return `<tr class="${p.lote && registro && p.lote === registro.codigo ? "no-lote" : ""}">
        <td><div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input marca-pedido" id="ped_${p.codigo}" data-codigo="${p.codigo}" ${marcado ? "checked" : ""} ${podePedidos ? "" : "disabled"}><label class="custom-control-label" for="ped_${p.codigo}"><span class="sr-only">Pedido ${p.codigo}</span></label></div></td>
        <td class="grid-numero">${escapar(p.codigo)} ${sinais}</td><td class="text-nowrap">${dataBr(p.data)}</td><td>${escapar(p.cliente)}</td><td>${escapar(p.uf)}</td>
        <td class="small">${escapar(p.texto_regiao || "")}</td><td class="small">${escapar(p.texto_subregiao || "")}</td><td class="small">${escapar(p.texto_situacao)}</td><td class="small">${escapar(p.nota)}</td><td class="text-right grid-numero">${num(p.peso)}</td><td class="text-right grid-numero">${num(p.total)}</td>
    </tr>`;
}

// Os selecionados que não vieram na busca continuam no topo da lista
const listaAtual = () => [...[...selecionados.values()].filter((p) => !exibidos.some((x) => x.codigo === p.codigo)), ...exibidos];

/** Atualiza os totais e a caixa "marcar todos" sem redesenhar a tabela (o clique numa caixa não perde o foco). */
function atualizarSelecao() {
    const lista = listaAtual();
    $("#marcar_todos").prop("checked", lista.length > 0 && lista.every((p) => selecionados.has(p.codigo))).prop("disabled", !podePedidos);
    atualizarGrupos();
    totalizar(lista);
}

function desenharPedidos() {
    const lista = listaAtual();
    let html;
    if (!lista.length) html = `<tr><td colspan="${COLUNAS}" class="text-muted small">Nenhum pedido. Use os filtros e "Buscar pedidos".</td></tr>`;
    else if (!agrupar()) html = lista.map(linhaPedido).join("");
    else {
        html = agruparPedidos(lista).map((r) => {
            const semSub = r.pedidos.filter((p) => !p.subregiao);
            // Cabeçalho da região, cada sub-região com os pedidos dela e, no fim, os pedidos de clientes sem sub-região
            return linhaGrupo(r, false) + r.subs.map((s) => linhaGrupo(s, true) + s.pedidos.map(linhaPedido).join("")).join("") + semSub.map(linhaPedido).join("");
        }).join("");
    }
    $("#lista_pedidos").html(html);
    atualizarSelecao();
}

function totalizar(lista = exibidos) {
    const sel = [...selecionados.values()];
    const soma = (l, k) => l.reduce((s, p) => s + (Number(p[k]) || 0), 0);
    $("#totais_pedidos").html(`<span>Exibidos: <b>${lista.length}</b> · ${moeda(soma(lista, "total"))}</span>
        <span>Selecionados: <b>${sel.length}</b> · <b>${moeda(soma(sel, "total"))}</b></span><span>Peso líquido: <b>${num(soma(sel, "peso"))} kg</b></span>`);
}

function filtrosDaBusca() {
    return {
        documentos: $("input[name=documentos]:checked").val(), cadastro_de: $("#cadastro_de").val(), cadastro_ate: $("#cadastro_ate").val(),
        faturamento_de: $("#faturamento_de").val(), faturamento_ate: $("#faturamento_ate").val(), uf: $("#uf").val(), texto: $("#texto_pedidos").val().trim(),
        vendedor: escolhas.vendedor.codigo || "", setor: escolhas.setor.codigo || "", regiao: escolhas.regiao.codigo || "", subregioes: [...subMarcadas].join(","),
        situacoes: ["EA", "FP", "FI"].filter((s) => $(`#sit_${s}`).is(":checked")).join(","),
        pronta_entrega: $("#pronta_entrega").is(":checked") ? "S" : "", destacados: $("#destacados").is(":checked") ? "S" : "", lote: registro ? registro.codigo : "",
    };
}

async function buscarPedidos() {
    const $b = $("#btn_buscar_pedidos").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Buscando...');
    const params = Object.fromEntries(Object.entries(filtrosDaBusca()).filter(([, v]) => v !== "" && v !== undefined));
    const r = await api_requisicao("GET", `/lote_pedido/pedidos?${new URLSearchParams(params)}`);
    $b.prop("disabled", false).html('<i class="fas fa-search mr-1"></i> Buscar pedidos');
    if (!r.ok) return avisarErroApi(r, "Não foi possível buscar os pedidos");
    exibidos = r.dados.data;
    // Na alteração, os pedidos do lote vêm marcados
    exibidos.filter((p) => registro && p.lote === registro.codigo && !selecionados.has(p.codigo)).forEach((p) => selecionados.set(p.codigo, p));
    desenharPedidos();
    if (r.dados.total > r.dados.limite) toastr["warning"](`Mostrando ${r.dados.limite.toLocaleString("pt-BR")} de ${r.dados.total.toLocaleString("pt-BR")} pedidos: use os filtros para achar os outros.`);
}

/* ---------- lote ---------- */

function preencher(d) {
    $("#titulo_codigo").text(`nº ${d.codigo}`);
    $("#selos_lote").html(`<span class="badge badge-light border">${escapar(d.texto_situacao)}</span>`);
    $("#descricao").val(d.descricao);
    $("#cadastro").val(dataBr(d.cadastro));
    definir("entregador", d.entregador, d.entregador ? `${d.entregador} - ${d.nomes.entregador || "(não encontrado)"}` : "");
    definir("motorista", d.motorista, d.motorista ? `${d.motorista} - ${d.nomes.motorista || "(não encontrado)"}` : "");
    definir("responsavel", d.responsavel, d.responsavel ? `${d.responsavel} - ${d.nomes.responsavel || "(não encontrado)"}` : "");
    $("#veiculo_tipo").val(d.veiculo.tipo);
    $("#veiculo_marca").val(d.veiculo.marca);
    $("#veiculo_modelo").val(d.veiculo.modelo);
    $("#veiculo_placa").val(d.veiculo.placa);
    // Filtros usados para formar o lote (o desktop os traz de volta)
    $(`#doc_${d.filtros.documentos}`).prop("checked", true);
    if (d.filtros.vendedor) definir("vendedor", d.filtros.vendedor, String(d.filtros.vendedor));
    if (d.filtros.setor) definir("setor", d.filtros.setor, String(d.filtros.setor));
    if (d.filtros.regiao) {
        escolhas.regiao = { codigo: d.filtros.regiao, texto: d.filtros.texto_regiao };
        $("#regiao_texto").val(d.filtros.texto_regiao);
    }
    carregarSubregioes((d.filtros.subregioes || []).map((s) => s.codigo));
    d.pedidos.forEach((p) => selecionados.set(p.codigo, p));
    exibidos = [...d.pedidos];
    podePedidos = d.acoes.includes("pedidos");
    if (!podePedidos) {
        $("#parte_busca_pedidos").addClass("d-none");
        $("#aviso_pedidos_travados").removeClass("d-none").html(`<i class="fas fa-lock mr-1"></i> O lote está <b>${escapar(d.texto_situacao.toLowerCase())}</b>: os pedidos só mudam com o lote aberto. Estorne a confirmação ou reabra o lote para mudar os pedidos.`);
    }
}

function coletar() {
    const dados = {
        descricao: $("#descricao").val().trim(), entregador: escolhas.entregador.codigo, motorista: escolhas.motorista.codigo, responsavel: escolhas.responsavel.codigo,
        veiculo: { tipo: $("#veiculo_tipo").val().trim(), marca: $("#veiculo_marca").val().trim(), modelo: $("#veiculo_modelo").val().trim(), placa: $("#veiculo_placa").val().trim() },
        filtros: { documentos: $("input[name=documentos]:checked").val(), vendedor: escolhas.vendedor.codigo, setor: escolhas.setor.codigo, regiao: escolhas.regiao.codigo, subregioes: [...subMarcadas] },
    };
    if (podePedidos) dados.pedidos = [...selecionados.keys()];
    return dados;
}

function validar(d) {
    $(".is-invalid").removeClass("is-invalid");
    const p = [];
    if (!d.descricao) p.push(["#descricao", "Informe a descrição do lote."]);
    if (d.veiculo.placa && !/^[A-Za-z]{3}-?\d[A-Za-z0-9]\d{2}$/.test(d.veiculo.placa.replace(/\s/g, ""))) p.push(["#veiculo_placa", "Informe a placa no formato ABC-1234 ou ABC1D23."]);
    if (!p.length) return true;
    p.forEach(([c]) => $(c).addClass("is-invalid"));
    Swal.fire({ icon: "warning", title: "Revise o lote", html: `<ul class="text-left mb-0">${p.map(([, t]) => `<li>${escapar(t)}</li>`).join("")}</ul>` }).then(() => $(p[0][0]).trigger("focus"));
    return false;
}

async function salvar(modo) {
    const d = coletar();
    if (!validar(d)) return;
    if (podePedidos && !d.pedidos.length) {
        const ok = await Swal.fire({ icon: "question", title: "Lote sem pedidos", text: "Nenhum pedido está marcado. Gravar o lote assim mesmo?", showCancelButton: true, confirmButtonText: "Gravar", cancelButtonText: "Voltar", confirmButtonColor: "#375265" });
        if (!ok.isConfirmed) return;
    }
    const $b = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Gravando...');
    const r = modo === "edit" ? await api_requisicao("PUT", `/lote_pedido/${$tela().data("id")}`, d) : await api_requisicao("POST", "/lote_pedido/", d);
    $b.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
    if (!r.ok) return avisarErroApi(r, "Não foi possível gravar o lote");
    alterado = false;
    toastr["success"](r.dados.message, "Sucesso");
    setTimeout(() => (location.href = `${base()}/general/order_lots/view/${r.dados.codigo}`), 700);
}

export function iniciarFormulario(modo) {
    $(async function () {
        const meta = await api_get("/lote_pedido/filtros").catch(() => null);
        if (!meta || !meta.tela) {
            await Swal.fire({ icon: "error", title: "Não foi possível abrir o lote", text: "Verifique a conexão e tente de novo." });
            location.href = `${base()}/general/order_lots`;
            return;
        }
        tela = meta.tela;
        $("#uf").append(UFS.map((u) => `<option value="${u}">${u}</option>`).join(""));
        if (modo === "edit") {
            const r = await api_requisicao("GET", `/lote_pedido/${$tela().data("id")}`);
            if (!r.ok || !r.dados) {
                await avisarErroApi(r.status ? r : { status: 404, mensagem: "Lote não encontrado." }, "Lote não disponível");
                location.href = `${base()}/general/order_lots`;
                return;
            }
            registro = r.dados;
            if (!registro.acoes.includes("alterar")) {
                await Swal.fire({ icon: "info", title: "Lote não pode ser alterado", text: `O lote ${registro.codigo} está ${registro.texto_situacao.toLowerCase()}.` });
                location.href = `${base()}/general/order_lots/view/${registro.codigo}`;
                return;
            }
            preencher(registro);
        } else {
            $("#cadastro").val("ao gravar");
        }
        $("#agrupar_regiao").prop("checked", sessionStorage.getItem("lote_pedido_agrupar") !== "N");
        desenharPedidos();
        alterado = false;

        $(document).on("click", "[data-busca]", function () { BUSCAS[$(this).data("busca")](); });
        $(document).on("click", "[data-limpar]", function () { definir($(this).data("limpar"), 0); });
        $("#lista_subregioes").on("change", ".marca-subregiao", function () {
            const codigo = Number($(this).data("codigo"));
            if ($(this).is(":checked")) subMarcadas.add(codigo); else subMarcadas.delete(codigo);
            alterado = true;
        });
        $("#agrupar_regiao").on("change", function () {
            sessionStorage.setItem("lote_pedido_agrupar", $(this).is(":checked") ? "S" : "N");
            desenharPedidos();
        });
        $("#lista_pedidos").on("change", ".marca-grupo", function () {
            const marcar = $(this).is(":checked");
            pedidosDoGrupo($(this).data("grupo")).forEach((p) => (marcar ? selecionados.set(p.codigo, p) : selecionados.delete(p.codigo)));
            $("#lista_pedidos .marca-pedido").each(function () { $(this).prop("checked", selecionados.has(Number($(this).data("codigo")))); });
            alterado = true;
            atualizarSelecao();
        });
        $("#btn_buscar_pedidos").on("click", buscarPedidos);
        $("#texto_pedidos").on("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); buscarPedidos(); } });
        $("#lista_pedidos").on("change", ".marca-pedido", function () {
            const codigo = Number($(this).data("codigo"));
            const p = [...selecionados.values(), ...exibidos].find((x) => x.codigo === codigo);
            if ($(this).is(":checked")) selecionados.set(codigo, p); else selecionados.delete(codigo);
            alterado = true;
            atualizarSelecao();
        });
        $("#marcar_todos").on("change", async function () {
            const marcar = $(this).is(":checked");
            const lista = listaAtual();
            if (marcar && lista.length > 20) {
                const ok = await Swal.fire({ icon: "question", title: "Selecionar todos", text: `Marcar os ${lista.length} pedidos exibidos?`, showCancelButton: true, confirmButtonText: "Marcar", cancelButtonText: "Voltar", confirmButtonColor: "#375265" });
                if (!ok.isConfirmed) { $(this).prop("checked", false); return; }
            }
            lista.forEach((p) => (marcar ? selecionados.set(p.codigo, p) : selecionados.delete(p.codigo)));
            alterado = true;
            desenharPedidos();
        });
        $("#veiculo_placa").on("blur", function () { $(this).val($(this).val().toUpperCase().replace(/\s/g, "")); });
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-cadastro").on("input change", "input:not(.marca-pedido), select", () => { alterado = true; });
        window.addEventListener("beforeunload", (e) => { if (!alterado) return; e.preventDefault(); e.returnValue = ""; });
        $("#descricao").trigger("focus");
    });
}
