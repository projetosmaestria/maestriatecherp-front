import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { escapar, dataBr } from "../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../helpers/permissao.js";
import { api_requisicao } from "../../helpers/api/requisicao.js";
import { abrirTitulosReceber } from "../utils/titulos_receber.js";

/*
 * Contábil > Condomínio e publicidade a receber (u_CondominioPublicidadeReceber.pas do desktop; regras em
 * ../api/docs/contabil/condominio_publicidade_receber): cinco linhas fixas, uma coluna por empresa mais o total, na
 * posição do fim do mês. O clique no valor abre os títulos (102.01). Competências > Mais ações abre a tela com a
 * empresa e o mês gravados em CHAVE_FILTROS.
 */

const CHAVE_FILTROS = "contabil_condominio_publicidade_filtros";
const URL_API = "/contabil_condominio_publicidade";
const MES = /^\d{4}-\d{2}$/;
let opcoes = { empresas: [], filiais_iniciais: [], mes: "" };
let tabela = null;
let ultimo = null;

const valor = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const lerFiltros = () => ({ filiais: ($("#filtro_filiais").val() || []).join(","), mes: String($("#filtro_mes").val() || "") });

function pendencias(f) {
    const lista = [];
    if (!f.filiais) lista.push("Escolha ao menos uma empresa.");
    if (!MES.test(f.mes)) lista.push("Informe o mês.");
    else if (opcoes.mes && f.mes > opcoes.mes) lista.push("O mês não pode ser depois do atual.");
    return lista;
}

const alerta = (html) => $("#alerta_condominio").toggleClass("d-none", !html).html(html || "");
const textoErro = (r, padrao) => (r.status === 403 ? r.mensagem : escapar(r.mensagem || padrao));

/** Célula com o valor; filial vazia = coluna do total (todas as empresas escolhidas). */
function celula(linha, v, filial) {
    if (!Number(v)) return '<span class="text-muted">—</span>';
    const texto = linha.tipo === "total" ? `<strong>${valor(v)}</strong>` : valor(v);
    return `<a href="#" class="grid-numero text-nowrap text-reset abrir-titulos" data-tipo="${linha.tipo}" data-filial="${filial}" title="Ver os títulos">${texto}</a>`;
}

function criarGrid(d) {
    if (tabela) tabela.destroy();
    const cols = [
        { titulo: "Situação", prioridade: 1, classe: "", render: (l) => `<span class="${l.tipo === "total" ? "font-weight-bold" : ""}">${escapar(l.rotulo)}</span>` },
        ...d.empresas.map((e, i) => ({ titulo: escapar(`${e.filial} - ${e.nome}`), prioridade: d.empresas.length > 1 ? 10 + i : 2, classe: "text-right", render: (l) => celula(l, l.valores[e.filial], e.filial) })),
        ...(d.empresas.length > 1 ? [{ titulo: "Total", prioridade: 2, classe: "text-right", render: (l) => celula(l, l.total, "") }] : []),
        { titulo: "Títulos", prioridade: 5, classe: "text-right", render: (l) => `<span class="grid-numero">${l.titulos.toLocaleString("pt-BR")}</span>` },
    ];
    $("#datatable-condominio").html(`
        <table id="datatable-condominio-lista" class="table grid-padrao w-100">
            <thead><tr>${cols.map((c) => `<th class="${c.classe}">${c.titulo}</th>`).join("")}</tr></thead>
            <tbody></tbody>
        </table>`);
    tabela = $("#datatable-condominio-lista").DataTable({
        responsive: true, autoWidth: false, searching: false, ordering: false, paging: false, info: false, language: IDIOMA_DATATABLE, sDom: "rt",
        data: d.linhas,
        columns: cols.map((c) => ({ data: null, className: c.classe, responsivePriority: c.prioridade, render: (_, tipo, l) => c.render(l) })),
    });
    const fontes = document.fonts ? document.fonts.ready : Promise.resolve();
    fontes.then(() => requestAnimationFrame(() => tabela && tabela.columns.adjust().responsive.recalc()));
}

async function recarregar() {
    const filtros = lerFiltros();
    try { sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(filtros)); } catch (e) { /* armazenamento indisponível */ }
    const faltando = pendencias(filtros);
    $("#resumo_filtros").text("");
    if (faltando.length) {
        ultimo = null;
        alerta(faltando.map(escapar).join(" "));
        if (tabela) tabela.clear().draw();
        return;
    }
    const r = await api_requisicao("GET", `${URL_API}?${new URLSearchParams(filtros)}`);
    if (JSON.stringify(lerFiltros()) !== JSON.stringify(filtros)) return; // mudou enquanto carregava
    if (!r.ok || !r.dados || !r.dados.linhas) {
        ultimo = null;
        alerta(textoErro(r, "Não foi possível calcular os valores agora. Tente novamente."));
        if (tabela) tabela.clear().draw();
        return;
    }
    ultimo = r.dados;
    alerta("");
    criarGrid(ultimo);
    const n = ultimo.empresas.length;
    $("#resumo_filtros").text(`${n === 1 ? `${ultimo.empresas[0].filial} - ${ultimo.empresas[0].nome}` : `${n} empresas`} · ${ultimo.rotulo} · posição em ${dataBr(ultimo.data_posicao)}`);
}

function abrirTitulos(tipo, filial) {
    const aviso = avisoPermissao("titulos");
    if (aviso) {
        Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonText: "Entendi" });
        return;
    }
    const linha = ultimo.linhas.find((l) => l.tipo === tipo);
    const empresa = ultimo.empresas.find((e) => String(e.filial) === String(filial));
    const params = new URLSearchParams({ filiais: filial || ultimo.filtros.filiais.join(","), mes: ultimo.filtros.mes, tipo });
    abrirTitulosReceber({
        titulo: `${escapar(linha.rotulo)} — ${escapar(ultimo.rotulo)}`,
        subtitulo: empresa ? escapar(`${empresa.filial} - ${empresa.nome}`) : "Todas as empresas escolhidas",
        url: `${URL_API}/titulos?${params}`,
        empresas: ultimo.empresas,
        vazio: "Nenhum título.",
        onde: "no valor da tela",
    });
}

function exportar(formato) {
    const f = lerFiltros();
    const faltando = pendencias(f);
    if (faltando.length) {
        Swal.fire({ icon: "warning", title: "Revise os filtros", text: faltando.join(" "), confirmButtonText: "Entendi" });
        return;
    }
    abrirExportacao({
        url: `${window.base_url}/accounting/condominium_receivable/exportar/${formato}?${new URLSearchParams(f)}`,
        formato, total: ultimo ? ultimo.linhas.length : 0, titulo: "Condomínio e publicidade a receber",
    });
}

function padrao() {
    $("#filtro_filiais").val((opcoes.filiais_iniciais || []).map(String)).trigger("change.select2");
    $("#filtro_mes").val(opcoes.mes || "");
}

function restaurar() {
    let salvo = null;
    try { salvo = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null"); } catch (e) { /* armazenamento indisponível */ }
    if (!salvo) return;
    const validas = String(salvo.filiais || "").split(",").filter((x) => opcoes.empresas.some((e) => String(e.valor) === x));
    if (validas.length) $("#filtro_filiais").val(validas).trigger("change.select2");
    if (MES.test(salvo.mes || "")) $("#filtro_mes").val(salvo.mes);
}

$(async function () {
    const r = await api_requisicao("GET", `${URL_API}/opcoes`);
    if (!r.ok || !r.dados) {
        alerta(textoErro(r, "Não foi possível carregar as empresas. Recarregue a página."));
        return;
    }
    opcoes = r.dados;
    $("#filtro_filiais").append(opcoes.empresas.map((e) => $("<option>").val(e.valor).text(e.texto)))
        .select2({ theme: "bootstrap4", width: "100%", placeholder: $("#filtro_filiais").data("placeholder"), closeOnSelect: false, language: { noResults: () => "Nenhuma empresa" } });
    $("#filtro_mes").attr("max", opcoes.mes || "");
    padrao();
    restaurar();

    let espera = null;
    $("#filtro_filiais, #filtro_mes").on("change", () => {
        clearTimeout(espera);
        espera = setTimeout(recarregar, 400);
    });
    $("#btnLimparFiltros").on("click", () => {
        padrao();
        recarregar();
    });
    // Também no detalhe da linha no celular
    $("#datatable-condominio").on("click", "a.abrir-titulos", function (e) {
        e.preventDefault();
        abrirTitulos($(this).data("tipo"), String($(this).data("filial")));
    });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        exportar($(this).data("formato"));
    });
    recarregar();
});
