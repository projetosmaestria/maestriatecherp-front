import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { buscarContaContabil, textoContaContabil } from "../../helpers/buscas/contabil.js";
import { janela, escapar } from "../../helpers/acoes_registro.js";

/*
 * Contábil > Relatório razão (u_relRazaoContabil.pas e relatorioRazaoContabil.fr3 do desktop, com as correções do
 * commit 3fe4df6d7): uma linha por conta (e empresa) com lançamentos no período, com saldo anterior, débitos, créditos e
 * saldo final (GET /contabil_razao, permissão 166.01); o clique na conta abre o razão dela, lançamento a lançamento
 * (GET /contabil_razao/conta/:conta). Filtros: empresa (só as liberadas; obrigatória com "Exigir a empresa nos
 * cadastros"), período pela competência do lote, pelas datas ou pelos dois, conta com ou sem as contrapartidas, ordem e
 * busca nas contas. A exportação (PDF como o do desktop, com a opção de uma conta por página, XLSX e CSV) traz tudo.
 */

const CHAVE_FILTROS = "contabil_razao_filtros";
let opcoes = { empresas: [], exigir_empresa: "N", filial_inicial: 0, competencia_inicial: "", hoje: "" };
let tabela = null;
let ultimo = null; // última consulta (totais e período)
let contaEscolhida = null; // { codigo, texto }

const valor = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const numero = (v) => (Number(v) || 0).toLocaleString("pt-BR");
const dataBr = (iso) => (iso ? String(iso).slice(0, 10).split("-").reverse().join("/") : "");
const comDc = (v, dc, forte = false) => `<span class="grid-numero text-nowrap">${forte ? "<strong>" : ""}${valor(v)}${forte ? "</strong>" : ""} <small class="text-muted">${escapar(dc)}</small></span>`;
const dinheiro = (v) => (Number(v) ? `<span class="grid-numero">${valor(v)}</span>` : '<span class="text-muted">—</span>');
const empresaTexto = (c) => `${c.filial}${c.empresa_nome ? ` - ${c.empresa_nome}` : ""}`;

function modoPeriodo() {
    return $("#filtro_periodo").val() || "competencia";
}

function mostrarCamposPeriodo() {
    const modo = modoPeriodo();
    $(".campo-competencia").toggleClass("d-none", modo === "datas");
    $(".campo-datas").toggleClass("d-none", modo === "competencia");
}

function lerFiltros() {
    const modo = modoPeriodo();
    const filtros = {
        filial: $("#filtro_filial").val() || "",
        ordem: $("#filtro_ordem").val() || "contabil",
        texto: $("#filtro_texto").val().trim(),
    };
    if (modo !== "datas") filtros.competencia = $("#filtro_competencia").val() || "";
    if (modo !== "competencia") {
        filtros.data_inicial = $("#filtro_data_inicial").val() || "";
        filtros.data_final = $("#filtro_data_final").val() || "";
    }
    if (contaEscolhida) {
        filtros.conta = String(contaEscolhida.codigo);
        filtros.contrapartidas = $("#filtro_contrapartidas").val();
    }
    return filtros;
}

/** Problemas dos filtros obrigatórios (a API confere de novo e responde 422 com a lista). */
function pendencias(f) {
    const lista = [];
    if (opcoes.exigir_empresa === "S" && !f.filial) lista.push("Escolha a empresa.");
    const modo = modoPeriodo();
    if (modo !== "datas" && !/^\d{4}-\d{2}$/.test(f.competencia || "")) lista.push("Informe a competência.");
    if (modo !== "competencia") {
        if (!f.data_inicial) lista.push("Informe a data inicial.");
        if (!f.data_final) lista.push("Informe a data final.");
        if (f.data_inicial && f.data_final && f.data_inicial > f.data_final) lista.push("A data inicial não pode ser maior que a data final.");
    }
    return lista;
}

function salvarFiltros() {
    sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify({
        filial: $("#filtro_filial").val() || "",
        periodo: modoPeriodo(),
        competencia: $("#filtro_competencia").val() || "",
        data_inicial: $("#filtro_data_inicial").val() || "",
        data_final: $("#filtro_data_final").val() || "",
        conta: contaEscolhida,
        contrapartidas: $("#filtro_contrapartidas").val(),
        ordem: $("#filtro_ordem").val(),
        texto: $("#filtro_texto").val(),
    }));
}

function mostrarConta() {
    $("#filtro_conta").val(contaEscolhida ? contaEscolhida.codigo : "");
    $("#filtro_conta_texto").html(contaEscolhida ? escapar(contaEscolhida.texto) : '<span class="text-muted">Todas as contas</span>')
        .attr("title", contaEscolhida ? contaEscolhida.texto : "Escolher a conta");
    $("#filtro_conta_limpar").toggleClass("d-none", !contaEscolhida);
    // As contrapartidas só valem com uma conta escolhida
    $("#filtro_contrapartidas").closest(".form-group").toggleClass("d-none", !contaEscolhida);
}

function textoPeriodoTela(f) {
    const partes = [];
    if (f.competencia) partes.push(`competência ${f.competencia.slice(5, 7)}/${f.competencia.slice(0, 4)}`);
    if (f.data_inicial || f.data_final) partes.push(`${dataBr(f.data_inicial)} a ${dataBr(f.data_final)}`);
    return partes.join(", lançamentos de ");
}

function resumo(total) {
    const f = lerFiltros();
    const partes = [`<strong>${numero(total)}</strong> ${total === 1 ? "conta" : "contas"}`];
    partes.push(f.filial ? escapar($("#filtro_filial option:selected").text()) : "todas as empresas liberadas");
    const periodo = textoPeriodoTela(f);
    if (periodo) partes.push(escapar(periodo));
    if (contaEscolhida) partes.push(`conta ${escapar(contaEscolhida.texto)}${f.contrapartidas === "S" ? " e contrapartidas" : ""}`);
    partes.push(`ordem: ${escapar($("#filtro_ordem option:selected").text().toLowerCase())}`);
    if (f.texto) partes.push(`busca "${escapar(f.texto)}"`);
    $("#resumo_filtros").html(partes.join(" · "));
}

function mostrarCabecalho(dados) {
    ultimo = dados;
    if (!dados) {
        $("#raz_periodo, #raz_contas, #raz_lancamentos, #raz_debitos, #raz_creditos").text("—");
        return;
    }
    $("#raz_periodo").text(dados.periodo_texto || "—");
    $("#raz_contas").text(numero(dados.total));
    $("#raz_lancamentos").text(numero(dados.quantidade));
    $("#raz_debitos").text(valor(dados.debitos));
    $("#raz_creditos").text(valor(dados.creditos));
}

function alerta(texto) {
    $("#alerta_razao").toggleClass("d-none", !texto).html(texto || "");
}

async function consultar(caminho, params) {
    const busca = new URLSearchParams(params);
    const resposta = await fetch(`${api_url}${caminho}?${busca.toString()}`, { headers });
    const dados = await resposta.json().catch(() => null);
    return { ok: resposta.ok, status: resposta.status, dados };
}

function textoErro(r, padrao) {
    const erros = r.dados && Array.isArray(r.dados.erros) ? r.dados.erros : [];
    const texto = erros.length ? erros.join(" ") : (r.dados && r.dados.message) || padrao;
    // 403 vem da API com o caminho da permissão em HTML; os demais como texto
    return r.status === 403 ? texto : escapar(texto);
}

function criarGrid() {
    $("#datatable-razao").html(`
        <table id="datatable-razao-lista" class="table grid-padrao">
            <thead>
                <tr>
                    <th>Conta</th>
                    <th class="text-right">Saldo anterior</th>
                    <th class="text-right">Débitos</th>
                    <th class="text-right">Créditos</th>
                    <th class="text-right">Saldo final</th>
                    <th class="text-right">Lançamentos</th>
                    <th></th>
                </tr>
            </thead>
            <tbody></tbody>
        </table>`);
    tabela = $("#datatable-razao-lista").DataTable({
        responsive: true,
        autoWidth: false,
        searching: false,
        ordering: false,
        pageLength: 50,
        lengthMenu: [[25, 50, 100, 500], [25, 50, 100, 500]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        data: [],
        columns: [
            {
                data: null, responsivePriority: 1,
                render: (c) => `<div class="grid-titulo">${escapar(c.nome)}</div><div class="grid-subtitulo">${escapar(c.cod_contabil || "sem código contábil")} · reduzido ${escapar(c.conta)}${lerFiltros().filial ? "" : ` · empresa ${escapar(empresaTexto(c))}`}</div>`,
            },
            { data: null, className: "text-right", responsivePriority: 5, render: (c) => comDc(c.saldo_anterior, c.saldo_anterior_dc) },
            { data: "debitos", className: "text-right", responsivePriority: 3, render: dinheiro },
            { data: "creditos", className: "text-right", responsivePriority: 4, render: dinheiro },
            { data: null, className: "text-right", responsivePriority: 1, render: (c) => comDc(c.saldo_final, c.saldo_final_dc, true) },
            { data: "quantidade", className: "text-right", responsivePriority: 6, render: (q) => `<span class="grid-numero">${numero(q)}</span>` },
            {
                data: null, className: "text-right text-nowrap", responsivePriority: 2,
                render: () => '<button type="button" class="btn btn-sm btn-light border btn-ver-razao" title="Ver o razão da conta, lançamento a lançamento"><i class="fas fa-list-ul mr-1"></i>Razão</button>',
            },
        ],
        createdRow: (linha) => $(linha).css("cursor", "pointer"),
    });
    $("#datatable-razao-lista tbody").on("click", "tr", function (e) {
        // Linha de detalhe do modo responsivo e o botão "+" não abrem o razão
        if ($(e.target).closest("td.dtr-control").length || $(this).hasClass("child")) return;
        const linha = tabela.row(this).data();
        if (linha) abrirRazao(linha);
    });
}

async function recarregar() {
    salvarFiltros();
    resumo(0);
    if (!tabela) return;
    const filtros = lerFiltros();
    const faltando = pendencias(filtros);
    if (faltando.length) {
        alerta(`<strong>Para ver o razão:</strong> ${faltando.map(escapar).join(" ")}`);
        mostrarCabecalho(null);
        tabela.clear().draw();
        return;
    }
    $("#datatable-razao").addClass("opacity-50");
    let r;
    try {
        r = await consultar("/contabil_razao", filtros);
    } catch (e) {
        r = { ok: false, status: 0, dados: null };
    }
    $("#datatable-razao").removeClass("opacity-50");
    if (!r.ok) {
        alerta(textoErro(r, "Não foi possível montar o razão agora. Tente novamente."));
        mostrarCabecalho(null);
        tabela.clear().draw();
        return;
    }
    alerta(r.dados.total ? "" : "Nenhuma conta com lançamentos no período com esses filtros.");
    mostrarCabecalho(r.dados);
    resumo(r.dados.total);
    tabela.clear().rows.add(r.dados.data || []).draw();
    const fontes = document.fonts ? document.fonts.ready : Promise.resolve();
    fontes.then(() => requestAnimationFrame(() => tabela.columns.adjust().responsive.recalc()));
}

/** Filtros da exportação de uma conta (na empresa da linha), a partir dos filtros da tela. */
function filtrosDaConta(c) {
    const f = lerFiltros();
    return { ...f, filial: String(c.filial), conta: String(c.conta), contrapartidas: "N", texto: "", conta_texto: `${c.cod_contabil} ${c.nome}`.trim() };
}

function exportarComFiltros(formato, filtros, total, separar = "N") {
    const params = new URLSearchParams({ ...filtros, separar });
    abrirExportacao({
        url: `${window.base_url}/accounting/ledger/exportar/${formato}?${params.toString()}`,
        formato,
        total,
        titulo: "Relatório razão",
    });
}

async function abrirRazao(c) {
    const f = lerFiltros();
    const $m = janela(
        `Razão: ${escapar([c.cod_contabil, c.nome].filter(Boolean).join(" - "))}`,
        `Reduzido ${escapar(c.conta)} · empresa ${escapar(empresaTexto(c))} · ${escapar(textoPeriodoTela(f))}`,
    );
    $m.find(".modal-footer").prepend(`
        <button type="button" class="btn btn-outline-secondary mr-auto razao-exportar" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-1"></i>PDF desta conta</button>
        <button type="button" class="btn btn-outline-secondary razao-exportar" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-1"></i>XLSX</button>`);
    $m.on("click", ".razao-exportar", function () {
        exportarComFiltros($(this).data("formato"), filtrosDaConta(c), c.quantidade);
    });

    const params = { ...f, filial_conta: c.filial };
    delete params.conta;
    delete params.contrapartidas;
    delete params.texto;
    let r;
    try {
        r = await consultar(`/contabil_razao/conta/${encodeURIComponent(c.conta)}`, params);
    } catch (e) {
        r = { ok: false, status: 0, dados: null };
    }
    if (!r.ok) {
        $m.find(".modal-body").html(`<div class="alert alert-warning mb-0">${textoErro(r, "Não foi possível carregar o razão da conta. Tente novamente.")}</div>`);
        return;
    }
    const d = r.dados;
    const cartao = (rotulo, conteudo, sub = "") => `<div class="col-6 col-lg-3 mb-2"><div class="text-muted small">${rotulo}</div><div>${conteudo}</div>${sub ? `<div class="grid-subtitulo">${sub}</div>` : ""}</div>`;
    $m.find(".modal-body").html(`
        <div class="row mx-0 mb-2">
            ${cartao("Saldo anterior", comDc(d.saldo_anterior, d.saldo_anterior_dc), escapar(d.base_texto || ""))}
            ${cartao("Débitos", `<span class="grid-numero">${valor(d.debitos)}</span>`)}
            ${cartao("Créditos", `<span class="grid-numero">${valor(d.creditos)}</span>`)}
            ${cartao("Saldo final", comDc(d.saldo_final, d.saldo_final_dc, true), `conta ${d.natureza === "C" ? "credora" : "devedora"} · ${numero(d.quantidade)} ${d.quantidade === 1 ? "lançamento" : "lançamentos"}`)}
        </div>
        <table id="razao-conta-lista" class="table table-sm grid-padrao w-100">
            <thead>
                <tr>
                    <th>Data</th>
                    <th>Lote/Lanç.</th>
                    <th>Contrapartida</th>
                    <th>Histórico</th>
                    <th class="text-right">Débito</th>
                    <th class="text-right">Crédito</th>
                    <th class="text-right">Movimento</th>
                    <th class="text-right">Saldo</th>
                </tr>
            </thead>
            <tbody></tbody>
        </table>`);
    // No celular, débito e crédito viram uma coluna só ("Movimento", com D ou C); nas telas maiores, separados
    const lista = $("#razao-conta-lista").DataTable({
        responsive: true,
        autoWidth: false,
        searching: false,
        ordering: false,
        deferRender: true,
        pageLength: 50,
        lengthMenu: [[50, 100, 500, -1], [50, 100, 500, "Todos"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        data: d.lancamentos || [],
        columns: [
            { data: "data_lancamento", responsivePriority: 1, className: "text-nowrap", render: (v, t, l) => `${dataBr(v)}<div class="grid-subtitulo">${escapar(l.competencia)}${l.situacao === "E" ? " · encerrado" : ""}</div>` },
            { data: null, responsivePriority: 6, className: "text-nowrap", render: (l) => `<span class="grid-numero">${escapar(l.lote)}/${escapar(l.numero)}</span>` },
            { data: "contrapartida", responsivePriority: 3, render: (p) => `<div class="grid-titulo">${escapar(p.nome || `Conta ${p.codigo}`)}</div><div class="grid-subtitulo">${escapar(p.cod_contabil)} · reduzido ${escapar(p.codigo)}</div>` },
            { data: "historico", responsivePriority: 5, render: (h) => escapar(h) },
            { data: "debito", className: "text-right not-mobile", responsivePriority: 2, render: dinheiro },
            { data: "credito", className: "text-right not-mobile", responsivePriority: 2, render: dinheiro },
            { data: null, className: "text-right mobile", responsivePriority: 1, render: (l) => (l.debito ? comDc(l.debito, "D") : comDc(l.credito, "C")) },
            { data: null, className: "text-right", responsivePriority: 1, render: (l) => comDc(l.saldo, l.saldo_dc) },
        ],
    });
    $m.on("shown.bs.modal", () => lista.columns.adjust().responsive.recalc());
}

function exportar(formato, separar) {
    const f = lerFiltros();
    const faltando = pendencias(f);
    if (faltando.length) {
        Swal.fire({ icon: "warning", title: "Revise os filtros", html: `<ul class="text-left mb-0">${faltando.map((p) => `<li>${escapar(p)}</li>`).join("")}</ul>` });
        return;
    }
    exportarComFiltros(formato, { ...f, conta_texto: contaEscolhida ? contaEscolhida.texto : "" }, ultimo ? ultimo.quantidade : 0, separar ? "S" : "N");
}

function primeiroDiaDoMes() {
    return opcoes.hoje ? `${opcoes.hoje.slice(0, 8)}01` : "";
}

function padrao() {
    $("#filtro_filial").val(opcoes.filial_inicial ? String(opcoes.filial_inicial) : "");
    $("#filtro_periodo").val("competencia");
    $("#filtro_competencia").val(opcoes.competencia_inicial || "");
    $("#filtro_data_inicial").val(primeiroDiaDoMes());
    $("#filtro_data_final").val(opcoes.hoje || "");
    $("#filtro_contrapartidas").val("N");
    $("#filtro_ordem").val("contabil");
    $("#filtro_texto").val("");
    contaEscolhida = null;
    mostrarConta();
    mostrarCamposPeriodo();
}

function restaurar() {
    let salvo = null;
    try {
        salvo = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null");
    } catch (e) { salvo = null; }
    if (!salvo) return;
    if (salvo.filial !== undefined && $(`#filtro_filial option[value="${salvo.filial}"]`).length) $("#filtro_filial").val(salvo.filial);
    if (["competencia", "datas", "ambos"].includes(salvo.periodo)) $("#filtro_periodo").val(salvo.periodo);
    if (salvo.competencia) $("#filtro_competencia").val(salvo.competencia);
    if (salvo.data_inicial) $("#filtro_data_inicial").val(salvo.data_inicial);
    if (salvo.data_final) $("#filtro_data_final").val(salvo.data_final);
    if (salvo.contrapartidas) $("#filtro_contrapartidas").val(salvo.contrapartidas);
    if (salvo.ordem) $("#filtro_ordem").val(salvo.ordem);
    $("#filtro_texto").val(salvo.texto || "");
    contaEscolhida = salvo.conta && salvo.conta.codigo ? salvo.conta : null;
    mostrarConta();
    mostrarCamposPeriodo();
}

async function carregarOpcoes() {
    let r;
    try {
        r = await consultar("/contabil_razao/opcoes", {});
    } catch (e) {
        r = { ok: false, status: 0, dados: null };
    }
    if (!r.ok || !r.dados) {
        alerta(textoErro(r, "Não foi possível carregar as empresas. Recarregue a página."));
        return false;
    }
    opcoes = r.dados;
    const exigir = opcoes.exigir_empresa === "S";
    $("#rotulo_filial").toggleClass("obrigatorio", exigir);
    $("#filtro_filial").html(`<option value="">${exigir ? "Selecione" : "Todas as liberadas"}</option>${(opcoes.empresas || []).map((e) => `<option value="${escapar(e.valor)}">${escapar(e.texto)}</option>`).join("")}`);
    return true;
}

$(async function () {
    criarGrid();
    if (!(await carregarOpcoes())) return;
    padrao();
    restaurar();

    let espera = null;
    const comEspera = () => {
        clearTimeout(espera);
        espera = setTimeout(recarregar, 400);
    };
    $("#filtro_periodo").on("change", () => {
        mostrarCamposPeriodo();
        recarregar();
    });
    $("#filtro_filial, #filtro_competencia, #filtro_data_inicial, #filtro_data_final, #filtro_contrapartidas, #filtro_ordem").on("change", recarregar);
    $("#filtro_texto").on("input", comEspera);

    // Conta: a busca compartilhada do plano contábil (como o desktop), com "Remover seleção"
    $("#filtro_conta_texto, #filtro_conta_buscar").on("click", () => buscarContaContabil({
        titulo: "Conta do razão",
        temValor: () => !!contaEscolhida,
        aoSelecionar: (c) => {
            contaEscolhida = { codigo: Number(c.codigo), texto: textoContaContabil(c) || `Conta ${c.codigo}` };
            mostrarConta();
            recarregar();
        },
        aoLimpar: () => {
            contaEscolhida = null;
            mostrarConta();
            recarregar();
        },
    }));
    $("#filtro_conta_limpar").on("click", () => {
        contaEscolhida = null;
        mostrarConta();
        recarregar();
    });
    $("#btnLimparFiltros").on("click", () => {
        sessionStorage.removeItem(CHAVE_FILTROS);
        padrao();
        recarregar();
    });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        exportar($(this).data("formato"), $(this).data("separar") === "S");
    });

    recarregar();
});
