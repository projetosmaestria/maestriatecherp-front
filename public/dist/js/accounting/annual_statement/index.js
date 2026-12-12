import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { escapar } from "../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../helpers/permissao.js";

/*
 * Contábil > Demonstrativo anual (u_relDemonstrativoAnualCondominio.pas do desktop; decisões em
 * ../api/docs/contabil/demonstrativo_anual/01_levantamento.md). Só leitura (GET /contabil_demonstrativo_anual, 169.02):
 * as linhas configuradas em "Linhas do demonstrativo anual" (169.03) com um mês por coluna, o total e o %; líquidos e
 * subtotais em destaque, o total geral e as informativas abaixo dele. Filtros salvos ao voltar, "Limpar", clique na
 * linha de contas abre o Relatório razão (166.01) do ano até o mês escolhido (no valor de um mês, daquele mês) e a
 * exportação (PDF, XLSX e CSV).
 */

const CHAVE_FILTROS = "contabil_demonstrativo_anual_filtros";
let opcoes = { empresas: [], meses: [], exigir_empresa: "N", filial_inicial: 0, exercicio_inicial: 0, mes_inicial: 12, linhas: 0 };
let tabela = null;
let ultimo = null;

const valor = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const percentual = (v) => (v === null || v === undefined ? "" : `${(Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`);
const celulaValor = (n, forte) => {
    if (n === null || n === undefined) return "";
    const v = Number(n) || 0;
    if (!v) return '<span class="text-muted">—</span>';
    const texto = forte ? `<strong>${valor(v)}</strong>` : valor(v);
    return `<span class="grid-numero text-nowrap${v < 0 ? " text-danger" : ""}">${texto}</span>`;
};

function lerFiltros() {
    return {
        filial: String($("#filtro_filial").val() || ""),
        exercicio: String($("#filtro_exercicio").val() || "").trim(),
        mes: String($("#filtro_mes").val() || ""),
        zeradas: $("#filtro_zeradas").val() === "S" ? "S" : "N",
    };
}

function pendencias(f) {
    const lista = [];
    if (!f.filial) lista.push("Escolha a empresa.");
    if (!(/^\d{4}$/.test(f.exercicio) && Number(f.exercicio) > 1900 && Number(f.exercicio) < 2100)) lista.push("Informe o ano (4 dígitos).");
    if (!(Number(f.mes) >= 1 && Number(f.mes) <= 12)) lista.push("Informe até que mês mostrar.");
    return lista;
}

function salvarFiltros() {
    sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltros()));
}

function resumo(d) {
    const f = lerFiltros();
    const partes = [];
    if (d && !d.sem_linhas) {
        const n = d.linhas.length + d.informativas.length;
        partes.push(`<strong>${n}</strong> ${n === 1 ? "linha" : "linhas"}`);
    }
    const empresa = $("#filtro_filial option:selected").text();
    if (empresa) partes.push(escapar(empresa));
    if (f.exercicio) partes.push(`${f.mes ? `janeiro a ${escapar(String(opcoes.meses[Number(f.mes) - 1] || "").toLowerCase())} de ` : ""}${escapar(f.exercicio)}`);
    partes.push(f.zeradas === "S" ? "com linhas zeradas" : "sem linhas zeradas");
    $("#resumo_filtros").html(partes.join(" · "));
}

function alerta(texto) {
    $("#alerta_demonstrativo").toggleClass("d-none", !texto).html(texto || "");
}

function mostrarCabecalho(d) {
    ultimo = d;
    if (!d) {
        $("#res_empresa, #res_periodo, #res_total, #res_situacao").text("—");
        $("#contas_fora").addClass("d-none").empty();
        return;
    }
    $("#res_empresa").text(d.empresa ? `${d.empresa.filial} - ${d.empresa.nome || ""}` : "—");
    $("#res_periodo").text(d.periodo_texto);
    $("#res_total").html(d.total ? celulaValor(d.total.total, true) : "—");
    $("#res_situacao").html(d.provisorio
        ? '<span class="badge badge-warning"><i class="fas fa-lock-open mr-1"></i>Provisório</span>'
        : '<span class="badge badge-success"><i class="fas fa-lock mr-1"></i>Encerrado</span>');
    const fora = d.contas_fora || [];
    $("#contas_fora").toggleClass("d-none", !fora.length).html(fora.length ? `
        <i class="fas fa-info-circle text-info mr-1"></i><strong>${fora.length} ${fora.length === 1 ? "conta de resultado com movimento não está" : "contas de resultado com movimento não estão"} em nenhuma linha</strong> e ficam fora do demonstrativo:
        ${fora.map((c) => `${escapar(c.cod_contabil)} ${escapar(c.nome)} (${valor(c.total)})`).join("; ")}.
        Inclua-as em <a class="text-primary font-weight-bold" href="${window.base_url}/accounting/annual_statement_lines">Linhas do demonstrativo anual</a> se devem aparecer.` : "");
}

function celulaDescricao(l) {
    const estreita = window.matchMedia("(max-width: 575.98px)").matches;
    const caixa = (html) => `<div style="white-space: normal${estreita ? "; max-width: 11rem" : ""}">${html}</div>`;
    if (l.tipo === "total") return caixa('<div class="font-weight-bold text-uppercase">Total geral</div>');
    if (l.tipo === "L" || l.tipo === "S") {
        const icone = l.tipo === "L" ? "fa-equals" : "fa-plus-circle";
        return caixa(`<div class="font-weight-bold"><i class="fas ${icone} text-muted mr-1"></i>${escapar(l.nome)}</div>`);
    }
    const contas = l.contas || [];
    const extra = contas.length > 1 ? ` + ${contas.length - 1} ${contas.length === 2 ? "conta" : "contas"}` : "";
    const informativa = l.tipo === "I" ? ' <span class="badge badge-light border font-weight-normal">informativa</span>' : "";
    return caixa(`<div class="grid-titulo">${escapar(l.nome)}${informativa}</div>
        <div class="grid-subtitulo" title="${escapar(contas.map((c) => `${c.cod_contabil} ${c.nome}`).join("\n"))}">${escapar(l.cod_contabil || "")}${extra}</div>`);
}

function criarGrid(d) {
    if (tabela) return;
    const cabecalho = d.meses.map((m) => `<th class="text-right" title="${escapar(m.situacao_texto || (m.provisorio ? "Mês não encerrado" : ""))}">${escapar(m.rotulo.slice(0, 3))}${m.provisorio ? ' <i class="fas fa-lock-open text-warning small"></i>' : ""}</th>`).join("");
    $("#datatable-demonstrativo").html(`
        <table id="datatable-demonstrativo-lista" class="table grid-padrao w-100">
            <thead><tr><th>Descrição</th>${cabecalho}<th class="text-right">Total</th><th class="text-right">%</th></tr></thead>
            <tbody></tbody>
        </table>`);
    const colunas = [{ data: null, responsivePriority: 1, render: celulaDescricao }];
    for (let i = 0; i < 12; i++) {
        // Sem espaço saem primeiro os meses depois do escolhido (vazios), depois os mais antigos; no celular ficam a
        // descrição, o total e o % (os meses vão para o detalhe da linha)
        const prioridade = i < d.mes ? 10 + (d.mes - 1 - i) : 40 + i;
        colunas.push({ data: null, className: "text-right celula-mes", responsivePriority: prioridade, render: (l) => celulaValor(l.valores[i], l.destaque || l.tipo === "total") });
    }
    colunas.push({ data: null, className: "text-right", responsivePriority: 2, render: (l) => celulaValor(l.total, true) });
    colunas.push({ data: null, className: "text-right text-nowrap", responsivePriority: 3, render: (l) => `<span class="grid-numero">${percentual(l.percentual)}</span>` });
    tabela = $("#datatable-demonstrativo-lista").DataTable({
        responsive: true,
        autoWidth: false,
        searching: false,
        ordering: false,
        paging: false,
        info: false,
        language: IDIOMA_DATATABLE,
        sDom: "rt",
        data: [],
        columns: colunas,
        createdRow: (linha, l) => {
            if (l.destaque) $(linha).addClass("bg-light");
            if (l.tipo === "total") $(linha).addClass("table-primary");
            if (l.tipo === "separador") $(linha).addClass("text-muted");
            if (l.tipo === "C" || l.tipo === "I") $(linha).addClass("linha-conta").css("cursor", "pointer").attr("title", "Abrir o Relatório razão");
        },
    });
}

function mostrarLinhas(d) {
    if (!tabela) return;
    const linhas = [...d.linhas, { ...d.total, tipo: "total", contas: [] }, ...d.informativas];
    tabela.clear().rows.add(linhas).draw();
    resumo(d);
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
    return r.status === 403 ? texto : escapar(texto);
}

function semLinhas(sim) {
    $("#sem_linhas").toggleClass("d-none", !sim);
    $("#card_demonstrativo").toggleClass("d-none", sim);
}

async function recarregar() {
    salvarFiltros();
    resumo(null);
    const filtros = lerFiltros();
    const faltando = pendencias(filtros);
    if (faltando.length) {
        alerta(`<strong>Para ver o demonstrativo:</strong> ${faltando.map(escapar).join(" ")}`);
        mostrarCabecalho(null);
        if (tabela) tabela.clear().draw();
        return;
    }
    $("#datatable-demonstrativo").addClass("opacity-50");
    let r;
    try {
        r = await consultar("/contabil_demonstrativo_anual", filtros);
    } catch (e) {
        r = { ok: false, status: 0, dados: null };
    }
    $("#datatable-demonstrativo").removeClass("opacity-50");
    if (JSON.stringify(lerFiltros()) !== JSON.stringify(filtros)) return;
    if (!r.ok || !r.dados) {
        alerta(textoErro(r, "Não foi possível montar o demonstrativo anual agora. Tente novamente."));
        mostrarCabecalho(null);
        if (tabela) tabela.clear().draw();
        return;
    }
    const d = r.dados;
    alerta("");
    semLinhas(d.sem_linhas);
    mostrarCabecalho(d);
    if (d.sem_linhas) return;
    // A grid é recriada quando muda o ano ou o mês (rótulos, meses provisórios e prioridade das colunas)
    const chave = `${d.mes}|${d.meses.map((m) => `${m.rotulo}${m.provisorio ? "*" : ""}`).join(",")}`;
    if (tabela && tabela.chave !== chave) {
        tabela.destroy();
        tabela = null;
    }
    criarGrid(d);
    tabela.chave = chave;
    mostrarLinhas(d);
    const fontes = document.fonts ? document.fonts.ready : Promise.resolve();
    fontes.then(() => requestAnimationFrame(() => tabela && tabela.columns.adjust().responsive.recalc()));
}

/** Abre o Relatório razão da conta, na empresa, do ano até o mês escolhido (ou só do mês clicado). */
function abrirRazaoDaConta(conta, mes) {
    const d = ultimo;
    const ano = Number(d.exercicio);
    const fim = (m) => new Date(Date.UTC(ano, m, 0)).toISOString().slice(0, 10);
    sessionStorage.setItem("contabil_razao_filtros", JSON.stringify({
        filial: String(d.empresa.filial),
        periodo: mes ? "competencia" : "datas",
        competencia: mes ? `${ano}-${String(mes).padStart(2, "0")}` : "",
        data_inicial: mes ? "" : `${ano}-01-01`,
        data_final: mes ? "" : fim(d.mes),
        conta: { codigo: Number(conta.conta), texto: [conta.cod_contabil, conta.nome].filter(Boolean).join(" - ") || `Conta ${conta.conta}` },
        contrapartidas: "N",
        ordem: "contabil",
        texto: "",
    }));
    location.href = `${window.base_url}/accounting/ledger`;
}

async function abrirRazao(l, mes) {
    const aviso = avisoPermissao("razao");
    if (aviso) {
        Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#758da6", confirmButtonText: "Entendi" });
        return;
    }
    const contas = l.contas || [];
    if (!contas.length) return;
    if (contas.length === 1) {
        abrirRazaoDaConta(contas[0], mes);
        return;
    }
    const r = await Swal.fire({
        title: "Abrir o razão de qual conta?",
        text: l.nome,
        input: "select",
        inputOptions: Object.fromEntries(contas.map((c, i) => [String(i), `${c.cod_contabil} - ${c.nome}`])),
        showCancelButton: true,
        confirmButtonText: "Abrir o razão",
        cancelButtonText: "Cancelar",
    });
    if (r.isConfirmed) abrirRazaoDaConta(contas[Number(r.value)], mes);
}

function exportar(formato) {
    const f = lerFiltros();
    const faltando = pendencias(f);
    if (faltando.length) {
        Swal.fire({ icon: "warning", title: "Revise os filtros", html: `<ul class="text-left mb-0">${faltando.map((p) => `<li>${escapar(p)}</li>`).join("")}</ul>` });
        return;
    }
    if (ultimo && ultimo.sem_linhas) {
        Swal.fire({ icon: "info", title: "Nenhuma linha configurada", text: "Configure as linhas do demonstrativo antes de exportar." });
        return;
    }
    abrirExportacao({
        url: `${window.base_url}/accounting/annual_statement/exportar/${formato}?${new URLSearchParams(f).toString()}`,
        formato,
        total: ultimo && !ultimo.sem_linhas ? ultimo.linhas.length + ultimo.informativas.length : 0,
        titulo: "Demonstrativo anual",
    });
}

/** "Até o mês" padrão da empresa no ano: o último encerrado. */
async function mesPadrao() {
    const f = lerFiltros();
    if (!f.filial || !/^\d{4}$/.test(f.exercicio)) return;
    try {
        const r = await consultar("/contabil_demonstrativo_anual/mes_padrao", { filial: f.filial, exercicio: f.exercicio });
        if (r.ok && r.dados && r.dados.mes) $("#filtro_mes").val(String(r.dados.mes));
    } catch (e) { /* fica o mês que estava */ }
}

function padrao() {
    $("#filtro_filial").val(String(opcoes.filial_inicial || ""));
    $("#filtro_exercicio").val(String(opcoes.exercicio_inicial || ""));
    $("#filtro_mes").val(String(opcoes.mes_inicial || 12));
    $("#filtro_zeradas").val("N");
}

function restaurar() {
    let salvo = null;
    try {
        salvo = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null");
    } catch (e) { salvo = null; }
    if (!salvo) return;
    if (salvo.filial && $(`#filtro_filial option[value="${Number(salvo.filial)}"]`).length) $("#filtro_filial").val(String(Number(salvo.filial)));
    if (/^\d{4}$/.test(salvo.exercicio || "")) $("#filtro_exercicio").val(salvo.exercicio);
    if (Number(salvo.mes) >= 1 && Number(salvo.mes) <= 12) $("#filtro_mes").val(String(Number(salvo.mes)));
    if (["S", "N"].includes(salvo.zeradas)) $("#filtro_zeradas").val(salvo.zeradas);
}

async function carregarOpcoes() {
    let r;
    try {
        r = await consultar("/contabil_demonstrativo_anual/opcoes", {});
    } catch (e) {
        r = { ok: false, status: 0, dados: null };
    }
    if (!r.ok || !r.dados) {
        alerta(textoErro(r, "Não foi possível carregar as empresas. Recarregue a página."));
        return false;
    }
    opcoes = r.dados;
    const vazia = opcoes.exigir_empresa === "S" || !opcoes.empresas.length ? '<option value="">Escolha a empresa</option>' : "";
    $("#filtro_filial").html(vazia + (opcoes.empresas || []).map((e) => `<option value="${escapar(e.valor)}">${escapar(e.texto)}</option>`).join(""));
    $("#filtro_mes").html((opcoes.meses || []).map((m, i) => `<option value="${i + 1}">${escapar(m)}</option>`).join(""));
    return true;
}

$(async function () {
    if (!(await carregarOpcoes())) return;
    padrao();
    restaurar();

    let espera = null;
    const comEspera = (antes) => {
        clearTimeout(espera);
        espera = setTimeout(async () => {
            if (antes) await antes();
            recarregar();
        }, 400);
    };
    $("#filtro_filial").on("change", () => comEspera(mesPadrao));
    $("#filtro_exercicio").on("change input", () => comEspera(mesPadrao));
    $("#filtro_mes, #filtro_zeradas").on("change", () => comEspera());
    $("#btnLimparFiltros").on("click", () => {
        sessionStorage.removeItem(CHAVE_FILTROS);
        padrao();
        recarregar();
    });
    $("#datatable-demonstrativo").on("click", "tr.linha-conta", function (e) {
        // No celular a descrição abre e fecha o detalhe da linha (os meses escondidos)
        if ($(e.target).closest("td.dtr-control").length) return;
        const l = tabela.row(this).data();
        if (!l) return;
        const celula = $(e.target).closest("td");
        const coluna = celula.length ? tabela.cell(celula[0]).index() : null;
        const mes = coluna && coluna.column >= 1 && coluna.column <= 12 && l.valores[coluna.column - 1] !== null ? coluna.column : 0;
        abrirRazao(l, mes);
    });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        if (this.hasAttribute("data-sem-permissao")) return;
        exportar($(this).data("formato"));
    });
    $(window).on("resize", () => tabela && tabela.columns.adjust().responsive.recalc());
    recarregar();
});
