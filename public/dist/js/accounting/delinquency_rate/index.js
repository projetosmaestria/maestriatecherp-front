import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { escapar, moeda, dataBr, janela, consultar as consultarApi, falhou, tabela as tabelaHtml } from "../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../helpers/permissao.js";

/*
 * Contábil > Taxa de inadimplência (u_relTaxaInadimplencia.pas do desktop; decisões em
 * ../api/docs/contabil/taxa_inadimplencia/01_levantamento.md). Só leitura (GET /contabil_taxa_inadimplencia, 169.02):
 * um mês por linha com o faturamento de cada empresa (contas do parâmetro da empresa), o faturamento e o vencido dos
 * 12 meses que terminam no mês, a taxa, o vencido total e o vencido total sobre o faturamento médio; cartões de
 * resumo e o gráfico da taxa. Filtros salvos ao voltar, "Limpar", clique no faturamento abre o Relatório razão do mês
 * (166.01) e no vencido abre os títulos (102.01); exportação em PDF, XLSX e CSV.
 */

const CHAVE_FILTROS = "contabil_taxa_inadimplencia_filtros";
let opcoes = { empresas: [], filiais_iniciais: [], inicio: "", fim: "", max_meses: 36, parametro_existe: true };
let tabela = null;
let grafico = null;
let ultimo = null;

const valor = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const percentual = (v) => (v === null || v === undefined ? "—" : `${(Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`);
const mesTexto = (iso) => (/^\d{4}-\d{2}$/.test(iso || "") ? `${iso.slice(5, 7)}/${iso.slice(0, 4)}` : "");
const celulaValor = (v, { forte = false, link = "" } = {}) => {
    const n = Number(v) || 0;
    if (!n) return '<span class="text-muted">—</span>';
    const texto = forte ? `<strong>${valor(n)}</strong>` : valor(n);
    return link
        ? `<a href="#" class="grid-numero text-nowrap text-reset ${link}" title="${link === "abrir-razao" ? "Abrir o Relatório razão do mês" : "Ver os títulos"}">${texto}</a>`
        : `<span class="grid-numero text-nowrap">${texto}</span>`;
};

function lerFiltros() {
    return {
        filiais: ($("#filtro_filiais").val() || []).join(","),
        inicio: String($("#filtro_inicio").val() || ""),
        fim: String($("#filtro_fim").val() || ""),
    };
}

const meses = (a, b) => (Number(b.slice(0, 4)) * 12 + Number(b.slice(5, 7))) - (Number(a.slice(0, 4)) * 12 + Number(a.slice(5, 7))) + 1;

function pendencias(f) {
    const lista = [];
    if (!f.filiais) lista.push("Escolha ao menos uma empresa.");
    if (!/^\d{4}-\d{2}$/.test(f.inicio)) lista.push("Informe o mês inicial.");
    if (!/^\d{4}-\d{2}$/.test(f.fim)) lista.push("Informe o mês final.");
    if (/^\d{4}-\d{2}$/.test(f.inicio) && /^\d{4}-\d{2}$/.test(f.fim)) {
        if (f.inicio > f.fim) lista.push("O mês inicial precisa ser anterior ou igual ao mês final.");
        else if (meses(f.inicio, f.fim) > opcoes.max_meses) lista.push(`Escolha no máximo ${opcoes.max_meses} meses.`);
        if (opcoes.fim && f.fim > opcoes.fim) lista.push("O mês final não pode ser depois do mês atual.");
    }
    return lista;
}

const salvarFiltros = () => sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltros()));

function resumo(d) {
    const f = lerFiltros();
    const partes = [];
    if (d) partes.push(`<strong>${d.linhas.length}</strong> ${d.linhas.length === 1 ? "mês" : "meses"}`);
    const escolhidas = $("#filtro_filiais option:selected").map((_, o) => $(o).text()).get();
    if (escolhidas.length) partes.push(escolhidas.map(escapar).join(", "));
    if (f.inicio && f.fim) partes.push(`${mesTexto(f.inicio)} a ${mesTexto(f.fim)}`);
    $("#resumo_filtros").html(partes.join(" · "));
}

function alerta(html) {
    $("#alerta_taxa").toggleClass("d-none", !html).html(html || "");
}

function mostrarCartoes(d) {
    if (!d) {
        $("#res_taxa, #res_media, #res_vencido, #res_faturamento").text("—");
        $("#res_taxa_mes, #res_maior, #res_indice, #res_situacao").empty();
        return;
    }
    const r = d.resumo;
    const ultimaLinha = d.linhas[d.linhas.length - 1];
    $("#res_taxa").text(percentual(r.taxa_ultima));
    $("#res_taxa_mes").text(ultimaLinha ? `em ${ultimaLinha.rotulo}` : "");
    $("#res_media").text(percentual(r.taxa_media));
    $("#res_maior").text(r.taxa_maior ? `maior: ${percentual(r.taxa_maior.taxa)} em ${r.taxa_maior.rotulo}` : "");
    $("#res_vencido").text(moeda(r.vencido_total_ultimo));
    $("#res_indice").text(r.indice_ultimo === null ? "" : `${percentual(r.indice_ultimo)} do faturamento médio`);
    $("#res_faturamento").text(moeda(r.faturamento_periodo));
    $("#res_situacao").html(d.provisorio
        ? '<span class="badge badge-warning"><i class="fas fa-lock-open mr-1"></i>Há mês provisório</span>'
        : '<span class="badge badge-success"><i class="fas fa-lock mr-1"></i>Meses encerrados</span>');
}

function mostrarGrafico(d) {
    if (typeof Chart === "undefined") return;
    const rotulos = d ? d.linhas.map((l) => l.rotulo) : [];
    const taxas = d ? d.linhas.map((l) => l.taxa) : [];
    if (grafico) {
        grafico.data.labels = rotulos;
        grafico.data.datasets[0].data = taxas;
        grafico.data.datasets[0].pointBackgroundColor = d ? d.linhas.map((l) => (l.provisorio ? "#f59e0b" : "#375265")) : [];
        grafico.update();
        return;
    }
    grafico = new Chart(document.getElementById("grafico_taxa").getContext("2d"), {
        type: "line",
        data: {
            labels: rotulos,
            datasets: [{
                label: "Taxa (%)", data: taxas, borderColor: "#375265", backgroundColor: "rgba(55, 82, 101, 0.08)", fill: true, lineTension: 0.2,
                pointRadius: 4, pointHoverRadius: 6, pointBackgroundColor: d ? d.linhas.map((l) => (l.provisorio ? "#f59e0b" : "#375265")) : [],
            }],
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            legend: { display: false },
            tooltips: { callbacks: { label: (item) => `Taxa: ${percentual(item.yLabel)}${ultimo && ultimo.linhas[item.index] && ultimo.linhas[item.index].provisorio ? " (provisório)" : ""}` } },
            scales: {
                xAxes: [{ gridLines: { display: false }, ticks: { autoSkip: true, maxRotation: 0 } }],
                yAxes: [{ ticks: { beginAtZero: true, callback: (v) => `${Number(v).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%` } }],
            },
        },
    });
}

/** Colunas da grid (dependem das empresas escolhidas). */
function colunas(d) {
    const lista = [{
        titulo: "Mês", prioridade: 1, classe: "",
        render: (l) => `<span class="text-nowrap font-weight-bold">${escapar(l.rotulo)}</span>${l.provisorio ? ' <i class="fas fa-lock-open text-warning small" title="Mês não encerrado em alguma das empresas: valor provisório"></i>' : ""}`,
    }];
    d.empresas.forEach((e, i) => lista.push({
        titulo: `Faturamento<br><span class="font-weight-normal small">${escapar(`${e.filial} - ${e.nome}`)}</span>`, prioridade: 20 + i, classe: "text-right",
        render: (l) => celulaValor(l.faturamento_empresas[e.filial], { link: (e.contas || []).some((c) => c.existe) ? "abrir-razao" : "" }),
        empresa: e.filial,
    }));
    if (d.empresas.length > 1) lista.push({ titulo: "Faturamento do mês", prioridade: 8, classe: "text-right", render: (l) => celulaValor(l.faturamento, { forte: true }) });
    lista.push(
        { titulo: "Faturamento 12 meses", prioridade: 6, classe: "text-right", render: (l) => celulaValor(l.faturamento_12m) },
        { titulo: "Vencido 12 meses", prioridade: 3, classe: "text-right", render: (l) => celulaValor(l.vencido_12m, { link: "abrir-titulos-12m" }) },
        { titulo: "Taxa", prioridade: 2, classe: "text-right", render: (l) => `<span class="grid-numero text-nowrap font-weight-bold">${percentual(l.taxa)}</span>` },
        { titulo: "Vencido total", prioridade: 4, classe: "text-right", render: (l) => celulaValor(l.vencido_total, { link: "abrir-titulos-total" }) },
        { titulo: '<span title="Vencido total ÷ faturamento médio de um mês dos 12 meses">Vencido ÷ média</span>', prioridade: 5, classe: "text-right", render: (l) => `<span class="grid-numero text-nowrap">${percentual(l.indice)}</span>` },
    );
    return lista;
}

function criarGrid(d) {
    if (tabela) {
        tabela.destroy();
        tabela = null;
    }
    const cols = colunas(d);
    $("#datatable-taxa").html(`
        <table id="datatable-taxa-lista" class="table grid-padrao w-100">
            <thead><tr>${cols.map((c) => `<th class="${c.classe}">${c.titulo}</th>`).join("")}</tr></thead>
            <tbody></tbody>
        </table>`);
    tabela = $("#datatable-taxa-lista").DataTable({
        responsive: true,
        autoWidth: false,
        searching: false,
        ordering: false,
        paging: false,
        info: false,
        language: IDIOMA_DATATABLE,
        sDom: "rt",
        data: [],
        columns: cols.map((c) => ({ data: null, className: c.classe, responsivePriority: c.prioridade, render: c.render })),
    });
    tabela.colunasTaxa = cols;
    tabela.chave = d.empresas.map((e) => e.filial).join(",");
}

function textoErro(r, padrao) {
    const erros = r.dados && Array.isArray(r.dados.erros) ? r.dados.erros : [];
    const texto = erros.length ? erros.join(" ") : (r.dados && r.dados.message) || padrao;
    return r.status === 403 ? texto : escapar(texto);
}

async function consultar(caminho, params) {
    const resposta = await fetch(`${api_url}${caminho}?${new URLSearchParams(params).toString()}`, { headers });
    const dados = await resposta.json().catch(() => null);
    return { ok: resposta.ok, status: resposta.status, dados };
}

function limparResultado() {
    ultimo = null;
    mostrarCartoes(null);
    mostrarGrafico(null);
    if (tabela) tabela.clear().draw();
}

async function recarregar() {
    salvarFiltros();
    resumo(null);
    const filtros = lerFiltros();
    const faltando = pendencias(filtros);
    if (faltando.length) {
        alerta(`<strong>Para ver a taxa:</strong> ${faltando.map(escapar).join(" ")}`);
        limparResultado();
        return;
    }
    $("#datatable-taxa").addClass("opacity-50");
    let r;
    try {
        r = await consultar("/contabil_taxa_inadimplencia", filtros);
    } catch (e) {
        r = { ok: false, status: 0, dados: null };
    }
    $("#datatable-taxa").removeClass("opacity-50");
    if (JSON.stringify(lerFiltros()) !== JSON.stringify(filtros)) return;
    if (!r.ok || !r.dados) {
        alerta(textoErro(r, "Não foi possível calcular a taxa de inadimplência agora. Tente novamente."));
        limparResultado();
        return;
    }
    const d = r.dados;
    ultimo = d;
    alerta(d.avisos.length ? d.avisos.map((a) => `<div><i class="fas fa-exclamation-triangle mr-1"></i>${escapar(a)}</div>`).join("") : "");
    mostrarCartoes(d);
    mostrarGrafico(d);
    if (!tabela || tabela.chave !== d.empresas.map((e) => e.filial).join(",")) criarGrid(d);
    tabela.clear().rows.add(d.linhas).draw();
    resumo(d);
    const fontes = document.fonts ? document.fonts.ready : Promise.resolve();
    fontes.then(() => requestAnimationFrame(() => tabela && tabela.columns.adjust().responsive.recalc()));
}

function negado(chave) {
    const aviso = avisoPermissao(chave);
    if (!aviso) return false;
    Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#758da6", confirmButtonText: "Entendi" });
    return true;
}

/** Abre o Relatório razão da conta do faturamento da empresa no mês da linha. */
async function abrirRazao(linha, filial) {
    if (negado("razao")) return;
    const empresa = (ultimo.empresas || []).find((e) => Number(e.filial) === Number(filial));
    const contas = empresa ? (empresa.contas || []).filter((c) => c.existe) : [];
    if (!contas.length) return;
    let conta = contas[0];
    if (contas.length > 1) {
        const r = await Swal.fire({
            title: "Abrir o razão de qual conta?",
            text: `${empresa.filial} - ${empresa.nome}, ${linha.rotulo}`,
            input: "select",
            inputOptions: Object.fromEntries(contas.map((c, i) => [String(i), `${c.cod_contabil} - ${c.nome}`])),
            showCancelButton: true,
            confirmButtonText: "Abrir o razão",
            cancelButtonText: "Cancelar",
        });
        if (!r.isConfirmed) return;
        conta = contas[Number(r.value)];
    }
    sessionStorage.setItem("contabil_razao_filtros", JSON.stringify({
        filial: String(empresa.filial),
        periodo: "competencia",
        competencia: linha.periodo,
        data_inicial: "",
        data_final: "",
        conta: { codigo: Number(conta.conta), texto: [conta.cod_contabil, conta.nome].filter(Boolean).join(" - ") || `Conta ${conta.conta}` },
        contrapartidas: "N",
        ordem: "contabil",
        texto: "",
    }));
    location.href = `${window.base_url}/accounting/ledger`;
}

/** Janela com os títulos do vencido do mês (12 meses ou total). */
async function abrirTitulos(linha, tipo) {
    if (negado("titulos")) return;
    const nome = tipo === "12m" ? "Vencido nos 12 meses" : "Vencido total";
    const $m = janela(`${nome} — ${escapar(linha.rotulo)}`, "Títulos a receber vencidos e sem pagamento no fim do mês");
    const params = new URLSearchParams({ filiais: ultimo.filtros.filiais.join(","), periodo: linha.periodo, tipo });
    let d;
    try {
        d = await consultarApi(`/contabil_taxa_inadimplencia/titulos?${params.toString()}`);
    } catch (r) {
        falhou($m, r);
        return;
    }
    const empresas = new Map((ultimo.empresas || []).map((e) => [Number(e.filial), e.nome]));
    const linhas = d.data.map((t) => `<tr>
        <td><div class="grid-titulo">${escapar(t.cliente_nome || `Cliente ${t.cliente}`)}</div>
            <div class="grid-subtitulo">${escapar(`${t.filial} - ${empresas.get(t.filial) || ""}`)}</div></td>
        <td class="text-nowrap">${escapar(t.documento)}${t.parcela ? `<span class="text-muted">/${escapar(t.parcela)}</span>` : ""}</td>
        <td class="text-nowrap">${escapar(t.competencia)}</td>
        <td class="text-nowrap">${dataBr(t.vencimento)}</td>
        <td class="text-right text-nowrap">${t.dias_atraso} ${t.dias_atraso === 1 ? "dia" : "dias"}</td>
        <td class="text-nowrap">${t.pago_em ? `<span class="badge badge-light border" title="Pago depois do fim do mês">pago em ${dataBr(t.pago_em)}</span>` : '<span class="badge badge-danger">em aberto</span>'}</td>
        <td class="text-right"><span class="grid-numero text-nowrap">${valor(t.valor)}</span></td>
    </tr>`);
    const resumoTexto = [
        `<strong>${d.total.toLocaleString("pt-BR")}</strong> ${d.total === 1 ? "título" : "títulos"}`,
        `<strong>${moeda(d.valor)}</strong>`,
        `posição em ${dataBr(d.data_posicao)}`,
    ];
    if (d.total > d.data.length) resumoTexto.push(`mostrando os ${d.data.length.toLocaleString("pt-BR")} mais antigos`);
    const ocultos = d.ocultos
        ? `<div class="alert alert-light border small mb-2"><i class="fas fa-info-circle text-info mr-1"></i>${d.ocultos.toLocaleString("pt-BR")} ${d.ocultos === 1 ? "título não aparece" : "títulos não aparecem"} por causa das suas permissões em Recebimentos (só os seus títulos ou do seu departamento); ${d.ocultos === 1 ? "ele entra" : "eles entram"} no valor da taxa.</div>`
        : "";
    $m.find(".modal-body").html(`<div class="tela-resumo mb-2">${resumoTexto.join(" · ")}</div>${ocultos}${tabelaHtml(
        [["Cliente"], ["Documento"], ["Competência"], ["Vencimento"], ["Atraso", true], ["Situação"], ["Valor", true]],
        linhas,
        "Nenhum título vencido neste mês.",
    )}`);
}

function exportar(formato) {
    const f = lerFiltros();
    const faltando = pendencias(f);
    if (faltando.length) {
        Swal.fire({ icon: "warning", title: "Revise os filtros", html: `<ul class="text-left mb-0">${faltando.map((p) => `<li>${escapar(p)}</li>`).join("")}</ul>` });
        return;
    }
    abrirExportacao({
        url: `${window.base_url}/accounting/delinquency_rate/exportar/${formato}?${new URLSearchParams(f).toString()}`,
        formato,
        total: ultimo ? ultimo.linhas.length : 0,
        titulo: "Taxa de inadimplência",
    });
}

function padrao() {
    $("#filtro_filiais").val((opcoes.filiais_iniciais || []).map(String)).trigger("change.select2");
    $("#filtro_inicio").val(opcoes.inicio || "");
    $("#filtro_fim").val(opcoes.fim || "");
}

function restaurar() {
    let salvo = null;
    try {
        salvo = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null");
    } catch (e) { salvo = null; }
    if (!salvo) return;
    const validas = String(salvo.filiais || "").split(",").filter((x) => x && $(`#filtro_filiais option[value="${Number(x)}"]`).length);
    if (validas.length) $("#filtro_filiais").val(validas).trigger("change.select2");
    if (/^\d{4}-\d{2}$/.test(salvo.inicio || "")) $("#filtro_inicio").val(salvo.inicio);
    if (/^\d{4}-\d{2}$/.test(salvo.fim || "")) $("#filtro_fim").val(salvo.fim);
}

async function carregarOpcoes() {
    let r;
    try {
        r = await consultar("/contabil_taxa_inadimplencia/opcoes", {});
    } catch (e) {
        r = { ok: false, status: 0, dados: null };
    }
    if (!r.ok || !r.dados) {
        alerta(textoErro(r, "Não foi possível carregar as empresas. Recarregue a página."));
        return false;
    }
    opcoes = r.dados;
    $("#filtro_filiais").html((opcoes.empresas || []).map((e) => `<option value="${escapar(e.valor)}">${escapar(e.texto)}${e.contas ? "" : " (sem contas do faturamento)"}</option>`).join(""));
    $("#filtro_filiais").select2({ theme: "bootstrap4", width: "100%", placeholder: $("#filtro_filiais").data("placeholder"), closeOnSelect: false, language: { noResults: () => "Nenhuma empresa" } });
    $("#filtro_fim").attr("max", opcoes.fim || "");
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
    $("#filtro_filiais").on("change", comEspera);
    $("#filtro_inicio, #filtro_fim").on("change input", comEspera);
    $("#btnLimparFiltros").on("click", () => {
        sessionStorage.removeItem(CHAVE_FILTROS);
        padrao();
        recarregar();
    });
    // Links dentro da grid (também no detalhe da linha no celular, que fica numa <tr> filha)
    $("#datatable-taxa").on("click", "a.abrir-razao, a.abrir-titulos-12m, a.abrir-titulos-total", function (e) {
        e.preventDefault();
        const $tr = $(this).closest("tr.child").length ? $(this).closest("tr.child").prev() : $(this).closest("tr");
        const linha = tabela.row($tr).data();
        if (!linha) return;
        if ($(this).hasClass("abrir-titulos-12m")) return abrirTitulos(linha, "12m");
        if ($(this).hasClass("abrir-titulos-total")) return abrirTitulos(linha, "total");
        // Empresa da coluna: pela célula (na grid) ou pelo índice do detalhe responsivo
        const $td = $(this).closest("td");
        let coluna = $td.closest("tr.child").length ? Number($(this).closest("li").attr("data-dt-column")) : tabela.cell($td[0]).index().column;
        const col = tabela.colunasTaxa[coluna];
        if (col && col.empresa) abrirRazao(linha, col.empresa);
    });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        if (this.hasAttribute("data-sem-permissao")) return;
        exportar($(this).data("formato"));
    });
    $(window).on("resize", () => tabela && tabela.columns.adjust().responsive.recalc());
    recarregar();
});
