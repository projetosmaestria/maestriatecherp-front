import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { escapar } from "../../helpers/acoes_registro.js";

/*
 * Contábil > Resumo do balancete (u_relResumoBalancete.pas do desktop; decisões em
 * ../api/docs/contabil/resumo_balancete/01_levantamento.md). Só leitura (GET /contabil_resumo_balancete, 167.02).
 *   - Mensal: uma coluna por empresa (as liberadas ao usuário ou as escolhidas) e o total.
 *   - Anual: uma coluna por mês com a soma das empresas.
 * Cada bloco aparece com o total, as contas e, se configurada, a linha de diferença. Os blocos são configurados em
 * "Blocos do resumo do balancete" (167.03). Filtros salvos ao voltar, "Limpar", busca de conta só na tela e a
 * exportação (PDF, XLSX e CSV) com todos os blocos.
 */

const CHAVE_FILTROS = "contabil_resumo_balancete_filtros";
let opcoes = { empresas: [], competencia_inicial: "", hoje: "", blocos: 0 };
let tabela = null;
let chaveDaGrid = null;
let ultimo = null;

const valor = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const numero = (v) => (Number(v) || 0).toLocaleString("pt-BR");
const semAcento = (t) => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const celulaValor = (n, forte) => {
    const v = Number(n) || 0;
    if (!v) return '<span class="text-muted">—</span>';
    const texto = forte ? `<strong>${valor(v)}</strong>` : valor(v);
    return `<span class="grid-numero text-nowrap${v < 0 ? " text-danger" : ""}">${texto}</span>`;
};

const modo = () => ($("#filtro_modo").val() === "anual" ? "anual" : "mensal");

function mostrarCamposPeriodo() {
    const anual = modo() === "anual";
    $(".campo-mensal").toggleClass("d-none", anual);
    $(".campo-anual").toggleClass("d-none", !anual);
}

function lerFiltros() {
    const anual = modo() === "anual";
    const competencia = $("#filtro_competencia").val() || "";
    const filtros = {
        modo: anual ? "anual" : "mensal",
        exercicio: anual ? String($("#filtro_exercicio").val() || "").trim() : competencia.slice(0, 4),
        filiais: ($("#filtro_filiais").val() || []).join(","),
    };
    if (!anual) filtros.mes = competencia ? String(Number(competencia.slice(5, 7))) : "";
    return filtros;
}

function pendencias(f) {
    const lista = [];
    if (f.modo === "mensal" && !/^\d{4}$/.test(f.exercicio)) lista.push("Informe a competência.");
    if (f.modo === "anual" && !(/^\d{4}$/.test(f.exercicio) && Number(f.exercicio) > 1900 && Number(f.exercicio) < 2100)) lista.push("Informe o exercício (ano com 4 dígitos).");
    return lista;
}

function salvarFiltros() {
    sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify({
        modo: modo(),
        competencia: $("#filtro_competencia").val() || "",
        exercicio: $("#filtro_exercicio").val() || "",
        filiais: $("#filtro_filiais").val() || [],
        texto: $("#filtro_texto").val() || "",
    }));
}

/** Busca só na tela: blocos cujo nome tem o texto (com todas as contas) e contas encontradas (com o bloco e a diferença). */
function filtrarLinhas(linhas) {
    const texto = semAcento($("#filtro_texto").val());
    if (!texto) return linhas;
    const blocosInteiros = new Set(linhas.filter((l) => l.tipo === "bloco" && semAcento(l.nome).includes(texto)).map((l) => l.bloco));
    const contas = new Set(linhas.filter((l) => l.tipo === "conta" && (String(l.conta) === texto
        || semAcento(l.cod_contabil).includes(texto) || semAcento(l.nome).includes(texto))).map((l) => `${l.bloco}:${l.conta}`));
    const blocosComConta = new Set([...contas].map((c) => Number(c.split(":")[0])));
    return linhas.filter((l) => {
        if (blocosInteiros.has(l.bloco)) return true;
        if (!blocosComConta.has(l.bloco)) return false;
        return l.tipo !== "conta" || contas.has(`${l.bloco}:${l.conta}`);
    });
}

function resumo(d, mostradas = null) {
    const f = lerFiltros();
    const partes = [];
    if (d) {
        const contas = (d.data || []).filter((l) => l.tipo === "conta").length;
        partes.push(`<strong>${numero(d.blocos)}</strong> ${d.blocos === 1 ? "bloco" : "blocos"} · ${numero(contas)} ${contas === 1 ? "conta" : "contas"}`);
        if (mostradas !== null && $("#filtro_texto").val().trim()) partes.push(`${numero(mostradas)} linhas na busca`);
    }
    partes.push(f.modo === "anual" ? `exercício ${escapar(f.exercicio)}` : (f.mes ? `competência ${String(f.mes).padStart(2, "0")}/${escapar(f.exercicio)}` : "sem competência"));
    const escolhidas = $("#filtro_filiais option:selected").map((_, o) => $(o).text()).get();
    partes.push(escolhidas.length ? escolhidas.map(escapar).join(", ") : "todas as empresas liberadas");
    $("#resumo_filtros").html(partes.join(" · "));
}

function alerta(texto) {
    $("#alerta_resumo").toggleClass("d-none", !texto).html(texto || "");
}

function mostrarCabecalho(d) {
    ultimo = d;
    if (!d) {
        $("#res_periodo, #res_empresas, #res_blocos, #res_situacao").text("—");
        return;
    }
    $("#res_periodo").text(d.periodo_texto);
    $("#res_empresas").html(d.empresas.map((e) => escapar(`${e.filial} - ${e.nome}`)).join("<br>"));
    $("#res_blocos").text(numero(d.blocos));
    $("#res_situacao").html(d.provisorio
        ? '<span class="badge badge-warning"><i class="fas fa-lock-open mr-1"></i>Provisório</span>'
        : '<span class="badge badge-success"><i class="fas fa-lock mr-1"></i>Encerrado</span>');
}

function celulaDescricao(l) {
    // No celular, largura limitada (o texto quebra a linha): o DataTables responsivo mede a largura natural da célula
    // e, com o nome inteiro numa linha, esconderia a coluna do total
    const estreita = window.matchMedia("(max-width: 575.98px)").matches;
    const caixa = (recuo, html) => `<div style="white-space: normal; padding-left: ${recuo}px${estreita ? "; max-width: 12rem" : ""}">${html}</div>`;
    if (l.tipo === "bloco") {
        const op = { "+": "soma", "-": "subtrai", N: "não entra" }[l.operacao] || "";
        return caixa(0, `<div class="grid-titulo">${escapar(l.nome)} <span class="badge badge-light border font-weight-normal" title="${escapar(l.operacao_texto)}">${l.operacao === "N" ? "" : escapar(l.operacao)} ${op}</span></div>`);
    }
    if (l.tipo === "diferenca") return caixa(0, `<div class="font-weight-bold"><i class="fas fa-equals text-muted mr-1"></i>${escapar(l.nome)}</div>`);
    const sintetica = l.sintetica ? ` <span class="badge badge-secondary font-weight-normal" title="Soma ${numero(l.analiticas)} conta(s) analítica(s) abaixo dela no plano">sintética</span>` : "";
    const inativa = l.ativa ? "" : ' <span class="badge badge-light border">inativa</span>';
    return caixa(estreita ? 8 : 18, `<div${l.sintetica ? ' class="font-weight-bold"' : ""}>${escapar(l.nome)}${sintetica}${inativa}</div>
        <div class="grid-subtitulo">${escapar(l.cod_contabil)} · reduzido ${escapar(l.conta)}</div>`);
}

function criarGrid(d) {
    const chave = d.colunas.map((c) => c.chave).join(",");
    if (tabela && chaveDaGrid === chave) return;
    if (tabela) {
        tabela.destroy();
        tabela = null;
    }
    chaveDaGrid = chave;
    const cabecalho = d.colunas.map((c) => `<th class="text-right" title="${escapar(c.situacao_texto || (c.provisorio ? "Competência não encerrada" : "Competência encerrada"))}">${escapar(d.modo === "anual" ? c.rotulo.slice(0, 3) : c.rotulo)}${c.provisorio ? ' <i class="fas fa-lock-open text-warning small"></i>' : ""}</th>`).join("");
    $("#datatable-resumo").html(`
        <table id="datatable-resumo-lista" class="table grid-padrao w-100">
            <thead><tr><th>Descrição</th>${cabecalho}</tr></thead>
            <tbody></tbody>
        </table>`);
    const total = d.colunas.length - 1;
    const colunas = [{ data: null, responsivePriority: 1, render: celulaDescricao }];
    d.colunas.forEach((c, i) => {
        // No celular fica a última coluna (o total no mensal; o mês mais recente no anual)
        colunas.push({
            data: null, className: "text-right", responsivePriority: i === total ? 2 : 10 + (total - i),
            render: (l) => celulaValor(l.valores[i], l.tipo !== "conta" || c.total),
        });
    });
    tabela = $("#datatable-resumo-lista").DataTable({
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
            if (l.tipo === "bloco") $(linha).addClass("bg-light");
            if (l.tipo === "diferenca") $(linha).addClass("table-warning");
        },
    });
}

function mostrarLinhas() {
    if (!tabela || !ultimo) return;
    const linhas = filtrarLinhas(ultimo.data || []);
    tabela.clear().rows.add(linhas).draw();
    resumo(ultimo, linhas.length);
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

function semBlocos(sim) {
    $("#sem_blocos").toggleClass("d-none", !sim);
    $("#card_resumo").toggleClass("d-none", sim);
}

async function recarregar() {
    salvarFiltros();
    resumo(null);
    const filtros = lerFiltros();
    const faltando = pendencias(filtros);
    if (faltando.length) {
        alerta(`<strong>Para ver o resumo:</strong> ${faltando.map(escapar).join(" ")}`);
        mostrarCabecalho(null);
        if (tabela) tabela.clear().draw();
        return;
    }
    $("#datatable-resumo").addClass("opacity-50");
    let r;
    try {
        r = await consultar("/contabil_resumo_balancete", filtros);
    } catch (e) {
        r = { ok: false, status: 0, dados: null };
    }
    $("#datatable-resumo").removeClass("opacity-50");
    if (!r.ok || !r.dados) {
        alerta(textoErro(r, "Não foi possível montar o resumo do balancete agora. Tente novamente."));
        mostrarCabecalho(null);
        if (tabela) tabela.clear().draw();
        return;
    }
    if (JSON.stringify(lerFiltros()) !== JSON.stringify(filtros)) return;
    const d = r.dados;
    semBlocos(d.sem_blocos);
    alerta((d.avisos || []).map(escapar).join("<br>"));
    mostrarCabecalho(d);
    if (d.sem_blocos) {
        resumo(null);
        return;
    }
    if (!d.colunas.length) {
        alerta("O exercício ainda não começou: não há meses para mostrar.");
        if (tabela) tabela.clear().draw();
        return;
    }
    criarGrid(d);
    mostrarLinhas();
    const fontes = document.fonts ? document.fonts.ready : Promise.resolve();
    fontes.then(() => requestAnimationFrame(() => tabela && tabela.columns.adjust().responsive.recalc()));
}

function exportar(formato) {
    const f = lerFiltros();
    const faltando = pendencias(f);
    if (faltando.length) {
        Swal.fire({ icon: "warning", title: "Revise os filtros", html: `<ul class="text-left mb-0">${faltando.map((p) => `<li>${escapar(p)}</li>`).join("")}</ul>` });
        return;
    }
    if (ultimo && ultimo.sem_blocos) {
        Swal.fire({ icon: "info", title: "Nenhum bloco configurado", text: "Configure os blocos do resumo antes de exportar." });
        return;
    }
    abrirExportacao({
        url: `${window.base_url}/accounting/trial_balance_summary/exportar/${formato}?${new URLSearchParams(f).toString()}`,
        formato,
        total: ultimo ? ultimo.total : 0,
        titulo: "Resumo do balancete",
    });
}

function padrao() {
    $("#filtro_modo").val("mensal");
    $("#filtro_competencia").val(opcoes.competencia_inicial || "");
    $("#filtro_exercicio").val(opcoes.hoje ? opcoes.hoje.slice(0, 4) : "");
    $("#filtro_filiais").val([]).trigger("change.select2");
    $("#filtro_texto").val("");
    mostrarCamposPeriodo();
}

function restaurar() {
    let salvo = null;
    try {
        salvo = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null");
    } catch (e) { salvo = null; }
    if (!salvo) return;
    if (["mensal", "anual"].includes(salvo.modo)) $("#filtro_modo").val(salvo.modo);
    if (/^\d{4}-\d{2}$/.test(salvo.competencia || "")) $("#filtro_competencia").val(salvo.competencia);
    if (/^\d{4}$/.test(salvo.exercicio || "")) $("#filtro_exercicio").val(salvo.exercicio);
    if (Array.isArray(salvo.filiais)) {
        const validas = salvo.filiais.filter((f) => $(`#filtro_filiais option[value="${Number(f)}"]`).length);
        $("#filtro_filiais").val(validas).trigger("change.select2");
    }
    if (typeof salvo.texto === "string") $("#filtro_texto").val(salvo.texto.slice(0, 100));
    mostrarCamposPeriodo();
}

async function carregarOpcoes() {
    let r;
    try {
        r = await consultar("/contabil_resumo_balancete/opcoes", {});
    } catch (e) {
        r = { ok: false, status: 0, dados: null };
    }
    if (!r.ok || !r.dados) {
        alerta(textoErro(r, "Não foi possível carregar as empresas. Recarregue a página."));
        return false;
    }
    opcoes = r.dados;
    $("#filtro_filiais").html((opcoes.empresas || []).map((e) => `<option value="${escapar(e.valor)}">${escapar(e.texto)}</option>`).join(""));
    $("#filtro_filiais").select2({ theme: "bootstrap4", width: "100%", placeholder: $("#filtro_filiais").data("placeholder"), closeOnSelect: false, language: { noResults: () => "Nenhuma empresa" } });
    return true;
}

$(async function () {
    if (!(await carregarOpcoes())) return;
    padrao();
    restaurar();

    let espera = null;
    const comEspera = () => {
        clearTimeout(espera);
        espera = setTimeout(recarregar, 400);
    };
    $("#filtro_modo").on("change", () => {
        mostrarCamposPeriodo();
        recarregar();
    });
    $("#filtro_competencia, #filtro_exercicio").on("change input", comEspera);
    $("#filtro_filiais").on("change", comEspera);
    $("#filtro_texto").on("input", () => {
        salvarFiltros();
        mostrarLinhas();
    });
    $("#btnLimparFiltros").on("click", () => {
        sessionStorage.removeItem(CHAVE_FILTROS);
        padrao();
        recarregar();
    });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        if (this.hasAttribute("data-sem-permissao")) return;
        exportar($(this).data("formato"));
    });
    $(window).on("resize", () => tabela && tabela.columns.adjust().responsive.recalc());
    recarregar();
});
