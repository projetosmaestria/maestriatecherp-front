import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { abrirBusca } from "../../helpers/modal_busca.js";
import { configBuscaPlanoFinanceiro, textoPlanoFinanceiro } from "../../helpers/buscas/financeiro.js";
import { configBuscaCliente, textoCliente } from "../../helpers/buscas/cliente.js";
import { configBuscaFornecedor, textoFornecedor } from "../../helpers/buscas/fornecedor.js";
import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { escapar, moeda, dataBr } from "../../helpers/acoes_registro.js";

/*
 * Transferir plano financeiro. A API (/transferir_plano/previa) decide o que muda e o que fica de fora; a tela mostra em
 * três abas e deixa desmarcar registros. Cada registro desmarcado refaz a prévia, porque o lançamento da baixa depende
 * dos títulos que ele pagou. A gravação manda o "esperado" da última prévia: se algo mudou, a API responde 409.
 */

const CHAVE = "transferir_plano";
const TIPOS = { R: "Recebimentos", P: "Pagamentos", L: "Lançamentos" };
const SELECTS = ["filial", "situacao_receber", "situacao_pagar", "conciliacao", "natureza"];
const BUSCAS = {
    // A origem pode ser um plano inativo (é o caso mais comum: levar tudo para o plano que o substituiu)
    origem: {
        texto: textoPlanoFinanceiro,
        config: () => {
            const c = configBuscaPlanoFinanceiro({ titulo: "Plano de origem" });
            return { ...c, params: { tipo: "O" }, item: (r) => ({ ...c.item(r), detalhes: r.ativo === "N" ? [{ icone: "fa-ban", texto: "Inativo" }] : [] }) };
        },
    },
    destino: { texto: textoPlanoFinanceiro, config: () => configBuscaPlanoFinanceiro({ titulo: "Plano de destino", params: { tipo: "O" } }) },
    cliente: { texto: textoCliente, config: () => configBuscaCliente({ titulo: "Filtrar pelo cliente" }) },
    fornecedor: { texto: textoFornecedor, config: () => configBuscaFornecedor({ titulo: "Filtrar pelo fornecedor" }) },
};

const campo = (id) => $(`#tp_${id}`);
const inteiro = (v) => Number(v || 0).toLocaleString("pt-BR");
const estado = { padroes: {}, previa: null, aba: "R", tabela: null, desmarcados: new Set(), pedidoAtual: 0, espera: null };

// ---------------------------------------------------------------- filtros

const tiposMarcados = () => Object.keys(TIPOS).filter((t) => campo(`tipo_${t}`).is(":checked"));

function lerFiltros() {
    const f = { data_inicial: campo("data_inicial").val(), data_final: campo("data_final").val() };
    [...Object.keys(BUSCAS), ...SELECTS].forEach((k) => { f[k] = campo(k).val() || ""; });
    return { ...f, tipos: tiposMarcados(), junto: campo("junto").is(":checked") ? "S" : "N" };
}

function guardar() {
    const s = lerFiltros();
    Object.keys(BUSCAS).forEach((k) => { s[`${k}_texto`] = campo(`${k}_texto`).val(); });
    try { sessionStorage.setItem(CHAVE, JSON.stringify(s)); } catch (e) { /* armazenamento indisponível */ }
}

function definirBusca(k, codigo, texto) {
    campo(k).val(codigo || "");
    campo(`${k}_texto`).val(codigo ? texto : "").removeClass("is-invalid");
}

function aplicar(s) {
    Object.keys(BUSCAS).forEach((k) => definirBusca(k, s[k], s[`${k}_texto`]));
    SELECTS.forEach((k) => {
        const existe = campo(k).find("option").toArray().some((o) => o.value === String(s[k] ?? ""));
        campo(k).val(existe ? s[k] ?? "" : campo(k).find("option").first().val());
    });
    campo("data_inicial").val(s.data_inicial || estado.padroes.data_inicial || "").removeClass("is-invalid");
    campo("data_final").val(s.data_final || estado.padroes.data_final || "").removeClass("is-invalid");
    Object.keys(TIPOS).forEach((t) => campo(`tipo_${t}`).prop("checked", !s.tipos || s.tipos.includes(t)));
    campo("junto").prop("checked", s.junto !== "N");
    mostrarOpcoes();
}

/** As opções de um tipo só aparecem com ele marcado. */
function mostrarOpcoes() {
    Object.keys(TIPOS).forEach((t) => $(`[data-opcoes=${t}]`).toggle(campo(`tipo_${t}`).is(":checked")));
}

function escolher(k) {
    abrirBusca({
        ...BUSCAS[k].config(),
        aoSelecionar: (r) => { definirBusca(k, r.codigo, BUSCAS[k].texto(r)); mudou(); },
        aoLimpar: () => { definirBusca(k); mudou(); },
        temValor: () => !!campo(k).val(),
    });
}

/** Filtro alterado: a prévia não vale mais e precisa ser refeita. */
function mudou() {
    guardar();
    descartarPrevia();
}

function descartarPrevia() {
    clearTimeout(estado.espera);
    estado.pedidoAtual += 1;
    estado.previa = null;
    estado.desmarcados.clear();
    campo("previa").prop("hidden", true);
    atualizarBotoes();
}

// ---------------------------------------------------------------- prévia

/** Lista os pendentes numa mensagem só e leva o foco ao primeiro. */
function validar() {
    const f = lerFiltros();
    const problemas = [];
    const falta = (id, texto) => { problemas.push([id, texto]); campo(id).addClass("is-invalid"); };
    $("#tp_form .is-invalid").removeClass("is-invalid");
    if (!f.origem) falta("origem_texto", "Escolha o plano de origem");
    if (!f.destino) falta("destino_texto", "Escolha o plano de destino");
    if (f.origem && f.origem === f.destino) falta("destino_texto", "O plano de destino precisa ser diferente do plano de origem");
    if (!f.data_inicial) falta("data_inicial", "Informe a data inicial");
    if (!f.data_final) falta("data_final", "Informe a data final");
    if (f.data_inicial && f.data_final && f.data_final < f.data_inicial) falta("data_final", "A data final é anterior à inicial");
    if (!f.tipos.length) problemas.push(["tipo_R", "Marque recebimentos, pagamentos ou lançamentos de conta"]);
    if (!problemas.length) return true;
    Swal.fire({ icon: "warning", title: "Confira os campos", html: `<ul class="text-left mb-0">${problemas.map(([, t]) => `<li>${escapar(t)}</li>`).join("")}</ul>`, confirmButtonText: "Entendi", confirmButtonColor: "#375265", returnFocus: false })
        .then(() => campo(problemas[0][0]).trigger("focus"));
    return false;
}

function corpo() {
    const desmarcados = { R: [], P: [], L: [] };
    estado.desmarcados.forEach((c) => { const [t, codigo] = c.split("-"); desmarcados[t].push(Number(codigo)); });
    return { ...lerFiltros(), desmarcados };
}

async function carregarPrevia({ silencioso = false } = {}) {
    const pedido = ++estado.pedidoAtual;
    atualizarBotoes(true);
    const r = await api_requisicao("POST", "/transferir_plano/previa", corpo(), { silencioso });
    if (pedido !== estado.pedidoAtual) return;
    if (!r.ok) {
        // 422 vem com os problemas separados por <br>
        if (r.status === 422) Swal.fire({ icon: "warning", title: "Não foi possível montar a prévia", html: r.mensagem, confirmButtonText: "Entendi", confirmButtonColor: "#375265" });
        else avisarErroApi(r, "Não foi possível montar a prévia");
        return descartarPrevia();
    }
    const primeira = !estado.previa;
    estado.previa = r.dados;
    if (primeira) {
        campo("mostrar").val("");
        estado.aba = Object.keys(TIPOS).find((t) => r.dados.resumo[t].total) || tiposMarcados()[0];
    }
    campo("previa").prop("hidden", false);
    desenharAvisos();
    desenharAbas();
    desenharGrid(!primeira);
    atualizarBotoes();
    if (primeira) campo("previa")[0].scrollIntoView({ behavior: "smooth", block: "start" });
}

function desenharAvisos() {
    const p = estado.previa;
    const bloco = (cor, icone, html) => `<div class="alert alert-${cor} mb-2"><i class="fas ${icone} mr-2"></i>${html}</div>`;
    campo("avisos").html([
        // Mensagens escritas pela API (sem texto digitado pelo usuário), menos os bloqueios, que têm nomes de cadastro
        ...(p.bloqueios.length ? [bloco("danger", "fa-ban", p.bloqueios.map(escapar).join("<br>"))] : []),
        ...p.avisos.map((a) => bloco("warning", "fa-exclamation-triangle", escapar(a))),
        ...p.permissoes_faltando.map((x) => bloco("light border", "fa-lock", x.mensagem)),
    ].join(""));
}

function desenharAbas() {
    const { resumo } = estado.previa;
    campo("abas").html(Object.entries(TIPOS).map(([t, nome]) => `
        <li class="nav-item"><a class="nav-link ${t === estado.aba ? "active" : ""}" href="#" role="tab" aria-selected="${t === estado.aba}" data-aba="${t}">
            ${nome}<small class="text-muted">${inteiro(resumo[t].mudam)} de ${inteiro(resumo[t].total)}</small></a></li>`).join(""));
}

const selo = (texto, cor) => `<span class="badge badge-${cor}">${texto}</span>`;

function celulas(i) {
    const situacao = i.estado === "muda" ? selo("Muda de plano", "success") : i.estado === "desmarcado" ? selo("Desmarcado", "secondary")
        : `${selo("Fica de fora", "warning")}<span class="tp-motivo">${escapar(i.motivo)}</span>`;
    const marca = i.estado === "ignorado" ? "" : `<input type="checkbox" data-marcar="${i.chave}" ${i.estado === "muda" ? "checked" : ""} aria-label="Transferir o registro ${i.codigo}">`;
    const base = window.base_url || "";
    const link = (href, texto) => `<a href="${base}/${href}" target="_blank" rel="noopener" class="grid-titulo">${escapar(texto)}</a>`;
    if (i.tipo === "L") {
        if (!i.liberado) return [marca, `<span class="grid-titulo">Lançamento ${i.codigo}</span>`, "", "", "", "", situacao];
        const extra = [i.conta, i.titulos > 1 ? `pagou ${i.titulos} títulos` : "", i.pelo_titulo ? "acompanha o título" : ""].filter(Boolean).join(" · ");
        return [marca, `${link(`financial/conciliations?lancamento=${i.codigo}`, i.historico || `Lançamento ${i.codigo}`)}<div class="grid-subtitulo">${escapar(extra)}</div>`,
            dataBr(i.data), i.natureza === "C" ? "Entrada" : "Saída", moeda(i.valor), i.conciliado ? selo("Conciliado", "info") : "A conciliar", situacao];
    }
    const tela = i.tipo === "R" ? "receipts" : "payments";
    const selos = [i.nota && selo("Nota fiscal", "light"), i.agrupado && selo("Agrupado", "light"), i.alcada && selo("Em aprovação", "light")].filter(Boolean).join(" ");
    return [marca, `${link(`financial/${tela}/view/${encodeURIComponent(i.id)}`, `${i.documento || i.codigo}${i.parcela > 1 ? ` / ${i.parcela}` : ""}`)} ${selos}<div class="grid-subtitulo">${escapar(i.pessoa)}</div>`,
        dataBr(i.data), dataBr(i.vencimento), moeda(i.valor), i.pago ? (i.tipo === "R" ? "Recebido" : "Pago") : "Em aberto", situacao];
}

const itensDaAba = () => {
    const mostrar = campo("mostrar").val();
    return estado.previa.itens.filter((i) => i.tipo === estado.aba && (!mostrar || (mostrar === "muda") === (i.estado === "muda")));
};

function desenharGrid(manterPagina = false) {
    const pagina = manterPagina && estado.tabela ? estado.tabela.page() : 0;
    const tamanho = estado.tabela ? estado.tabela.page.len() : 25;
    const ordem = manterPagina && estado.tabela ? estado.tabela.order() : [];
    if (estado.tabela) estado.tabela.destroy();
    const itens = itensDaAba();
    const lancamentos = estado.aba === "L";
    const titulos = lancamentos ? ["Lançamento", "Data", "Tipo", "Valor", "Conciliação", "Transferência"] : ["Documento", "Lançamento", "Vencimento", "Valor", "Situação", "Transferência"];
    campo("grid").html(`<table class="table grid-padrao" style="width:100%"><thead><tr><th class="tp-marca"><input type="checkbox" id="tp_todos" aria-label="Marcar todos"></th>${titulos.map((t) => `<th>${t}</th>`).join("")}</tr></thead></table>`);
    const data = (alvo) => ({ targets: alvo, type: "num", render: (v, modo, linha) => (modo === "display" ? v : Number(String(alvo === 2 ? linha.item.data : linha.item.vencimento || "").replace(/-/g, "")) || 0) });
    estado.tabela = campo("grid").find("table").DataTable({
        data: itens.map((i) => Object.assign(celulas(i), { item: i })),
        language: { ...IDIOMA_DATATABLE, emptyTable: "Nenhum registro no plano de origem com estes filtros" },
        responsive: true,
        autoWidth: false, searching: false, pageLength: tamanho, lengthMenu: [25, 50, 100, 500], order: ordem,
        columnDefs: [
            { targets: 0, orderable: false, className: "tp-marca all", responsivePriority: 1 },
            { targets: 1, className: "tp-principal all", responsivePriority: 2 },
            data(2), ...(lancamentos ? [] : [data(3)]),
            { targets: 4, className: "text-right grid-numero", responsivePriority: 3, type: "num", render: (v, modo, linha) => (modo === "display" ? v : Number(linha.item.valor) || 0) },
            { targets: 6, responsivePriority: 4 },
        ],
        // O clique na caixa não abre os detalhes da linha (no celular o "+" fica na mesma coluna)
        createdRow: (tr, d) => $(tr).toggleClass("tp-fora", d.item.estado !== "muda").find("[data-marcar]").on("click", (e) => e.stopPropagation()),
        dom: "t<'d-flex flex-wrap align-items-center justify-content-between px-3 pt-2'lip>",
    });
    if (pagina) estado.tabela.page(Math.min(pagina, Math.max(estado.tabela.page.info().pages - 1, 0))).draw("page");
    const marcaveis = itens.filter((i) => i.estado !== "ignorado");
    const marcados = marcaveis.filter((i) => i.estado === "muda").length;
    campo("todos").prop({ disabled: !marcaveis.length, checked: marcados > 0 && marcados === marcaveis.length, indeterminate: marcados > 0 && marcados < marcaveis.length });
}

/** Marca ou desmarca e refaz a prévia (o lançamento da baixa pode mudar junto). */
function marcar(chaves, ligado) {
    chaves.forEach((c) => (ligado ? estado.desmarcados.delete(c) : estado.desmarcados.add(c)));
    atualizarBotoes(true);
    clearTimeout(estado.espera);
    estado.pedidoAtual += 1;
    estado.espera = setTimeout(() => carregarPrevia({ silencioso: true }), 500);
}

const totalMudam = () => (estado.previa ? Object.keys(TIPOS).reduce((s, t) => s + estado.previa.resumo[t].mudam, 0) : 0);

function atualizarBotoes(carregando = false) {
    const p = estado.previa;
    const total = totalMudam();
    $("#btn_previa").prop("hidden", !!p).prop("disabled", carregando && !p);
    $("#btn_transferir").prop("hidden", !p).prop("disabled", carregando || !total || !!(p && p.bloqueios.length))
        .find("span").text(carregando ? "Atualizando a prévia…" : `Transferir ${inteiro(total)} ${total === 1 ? "registro" : "registros"}`);
    $("#btn_exportar").prop("disabled", !p || carregando || !p.itens.length).attr("title", p ? "" : "Faça a prévia para exportar");
}

// ---------------------------------------------------------------- gravação

async function transferir() {
    const p = estado.previa;
    if (!p) return;
    const linhas = Object.entries({ R: "Recebimentos", P: "Pagamentos", L: "Lançamentos de conta" }).filter(([t]) => p.resumo[t].mudam)
        .map(([t, nome]) => `<li>${nome}: <b>${inteiro(p.resumo[t].mudam)}</b> (${t === "L" ? `entradas ${moeda(p.resumo.L.entradas)}, saídas ${moeda(p.resumo.L.saidas)}` : moeda(p.resumo[t].valor)})</li>`);
    const nome = (x) => `<b>${escapar(textoPlanoFinanceiro(x))}</b>`;
    const confirmacao = await Swal.fire({
        icon: "question",
        title: "Transferir o plano financeiro?",
        html: `<div class="text-left">De ${nome(p.origem)}<br>para ${nome(p.destino)}<ul class="mt-2">${linhas.join("")}</ul>
            <p class="small text-muted mb-0">Não há desfazer. Para voltar, é preciso transferir de novo do destino para a origem, e lá podem existir outros registros. Exporte a prévia se quiser guardar a lista.</p></div>`,
        showCancelButton: true, confirmButtonText: "Transferir", cancelButtonText: "Cancelar", confirmButtonColor: "#375265",
    });
    if (!confirmacao.isConfirmed) return;
    const r = await api_requisicao("POST", "/transferir_plano", { ...corpo(), esperado: p.esperado });
    if (r.ok) {
        descartarPrevia();
        return Swal.fire({ icon: "success", title: "Plano financeiro transferido", text: r.mensagem, confirmButtonColor: "#375265" });
    }
    if (r.status === 409) {
        const x = await Swal.fire({ icon: "warning", title: "A prévia mudou", html: r.mensagem, showCancelButton: true, confirmButtonText: "Refazer a prévia", cancelButtonText: "Fechar", confirmButtonColor: "#375265" });
        if (x.isConfirmed) carregarPrevia();
        return;
    }
    avisarErroApi(r, "Não foi possível transferir");
}

// ---------------------------------------------------------------- exportação

function descricao() {
    const f = lerFiltros();
    const texto = (id) => campo(id).find("option:selected").text();
    const partes = [`Período: ${dataBr(f.data_inicial)} a ${dataBr(f.data_final)}`];
    if (f.filial) partes.push(`Empresa: ${texto("filial")}`);
    ["cliente", "fornecedor"].forEach((k) => { if (f[k]) partes.push(`${k === "cliente" ? "Cliente" : "Fornecedor"}: ${campo(`${k}_texto`).val()}`); });
    if (f.tipos.includes("R") && f.situacao_receber !== "todos") partes.push(`Recebimentos: ${texto("situacao_receber").toLowerCase()}`);
    if (f.tipos.includes("P") && f.situacao_pagar !== "todos") partes.push(`Pagamentos: ${texto("situacao_pagar").toLowerCase()}`);
    if (f.tipos.includes("L") && f.conciliacao !== "todos") partes.push(`Lançamentos: ${texto("conciliacao").toLowerCase()}`);
    if (f.tipos.includes("L") && f.natureza !== "todos") partes.push(`Só ${texto("natureza").toLowerCase()}`);
    return partes.join(" | ");
}

function exportar(formato) {
    const { tipos, ...f } = lerFiltros();
    const q = new URLSearchParams(Object.entries({ ...f, tipos: tipos.join(","), descricao: descricao() }).filter(([, v]) => v));
    if (estado.desmarcados.size) q.set("desmarcados", [...estado.desmarcados].map((c) => c.replace("-", "")).join(","));
    // O endereço tem limite de tamanho no servidor: muitos registros desmarcados um a um não cabem nele
    if (q.toString().length > 7000) {
        return Swal.fire({ icon: "info", title: "Muitos registros desmarcados", text: "Para exportar, use os filtros para deixar esses registros de fora em vez de desmarcar um a um.", confirmButtonColor: "#375265" });
    }
    abrirExportacao({ url: `${window.base_url || ""}/financial/plan_transfer/exportar/${formato}?${q}`, formato, total: estado.previa.itens.length, titulo: "Transferir plano financeiro" });
}

// ---------------------------------------------------------------- início

$(async function () {
    const opcoes = await api_get("/transferir_plano/opcoes").catch(() => null);
    if (!opcoes || !opcoes.padroes) {
        avisarErroApi({ status: 0, dados: null, mensagem: "" }, "Não foi possível abrir a tela");
        return;
    }
    estado.padroes = opcoes.padroes;
    opcoes.empresas.forEach((e) => campo("filial").append(new Option(e.texto, e.valor)));
    let salvo = null;
    try { salvo = JSON.parse(sessionStorage.getItem(CHAVE) || "null"); } catch (e) { /* sem filtros salvos */ }
    aplicar(salvo || {});
    atualizarBotoes();

    $("#tp_form").on("click", "[data-buscar]", function () { escolher($(this).data("buscar")); });
    $("#tp_form").on("keydown", "input[data-buscar]", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); escolher($(this).data("buscar")); } });
    $("#tp_form").on("change", "input[type=date], input[data-tipo], #tp_junto, #tp_filial, select[data-segmentos]", function () {
        if ($(this).is("[data-tipo]")) mostrarOpcoes();
        $(this).removeClass("is-invalid");
        mudou();
    });
    $("#btn_previa").on("click", () => { if (validar()) carregarPrevia(); });
    $("#btn_transferir").on("click", transferir);
    $("#btn_limpar").on("click", () => { aplicar({}); mudou(); });
    $(".btn-exportar").on("click", function (e) { e.preventDefault(); exportar($(this).data("formato")); });

    campo("abas").on("click", "[data-aba]", function (e) { e.preventDefault(); estado.aba = $(this).data("aba"); desenharAbas(); desenharGrid(); });
    campo("mostrar").on("change", () => desenharGrid());
    campo("grid").on("change", "[data-marcar]", function () { marcar([$(this).data("marcar")], this.checked); });
    campo("grid").on("change", "#tp_todos", function () { marcar(itensDaAba().filter((i) => i.estado !== "ignorado").map((i) => i.chave), this.checked); });
});
