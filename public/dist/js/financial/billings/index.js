import { criarListagem, ORDENACAO, SITUACOES_NFE } from "./utils/listagem.js";
import { Transmitir } from "./transmitir.js";
import { api_get } from "../../helpers/api/get.js";

const CHAVE_FILTROS = "faturamentos_filtros";
const CAMPOS = ["texto", "ent_sai", "filial", "serie", "situacao_nfe", "data_inicial", "data_final"];

function lerFiltros() {
    const f = {};
    CAMPOS.forEach((c) => (f[c] = String($("#filtro_" + c).val() ?? "").trim()));
    return f;
}

function guardarFiltros() {
    try { sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltros())); } catch (e) { /* armazenamento indisponível */ }
}

function filtrosSalvos() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null") || {}; } catch (e) { return {}; }
}

function dataBr(d) {
    return d ? d.split("-").reverse().join("/") : "";
}

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [];
    if (f.ent_sai) partes.push(f.ent_sai === "E" ? "entradas" : "saídas");
    if (f.filial) partes.push($("#filtro_filial option:selected").text());
    if (f.serie) partes.push("série " + $("#filtro_serie option:selected").text());
    if (f.situacao_nfe) partes.push("NF-e " + (SITUACOES_NFE[f.situacao_nfe] || {}).texto.toLowerCase());
    if (f.data_inicial || f.data_final) partes.push([dataBr(f.data_inicial), dataBr(f.data_final)].filter(Boolean).join(" a ") || "");
    if (f.texto) partes.push(`"${f.texto}"`);

    const qtd = total.toLocaleString("pt-BR");
    const nome = total === 1 ? "faturamento" : "faturamentos";
    $("#resumo_filtros").text(partes.length ? `${qtd} ${nome} · ${partes.join(" · ")}` : `${qtd} ${nome}`);
}

async function carregarEmpresas(selecionada) {
    const resposta = await api_get("/empresa/", { situacao: "A", limit: 100, offset: 0 }).catch(() => null);
    const lista = resposta && Array.isArray(resposta.data) ? resposta.data : [];
    $("#filtro_filial").html('<option value="">Todas</option>' + lista
        .map((e) => `<option value="${e.codigo}">${$("<span>").text(`${e.codigo} - ${e.nome_fantasia || e.razao_social}`).html()}</option>`).join(""));
    $("#filtro_filial").val(selecionada || "");
}

async function carregarSeries(filial, selecionada) {
    const params = { limit: 200, offset: 0 };
    if (filial) params.filial = filial;
    const resposta = await api_get("/serie/", params).catch(() => null);
    const lista = resposta && Array.isArray(resposta.data) ? resposta.data : [];
    $("#filtro_serie").html('<option value="">Todas</option>' + lista
        .map((s) => `<option value="${s.codigo}">${$("<span>").text(`${s.nome}${filial ? "" : ` (empresa ${s.filial})`}`).html()}</option>`).join(""));
    $("#filtro_serie").val(selecionada || "");
}

$(async function () {
    const salvos = filtrosSalvos();
    CAMPOS.filter((c) => !["filial", "serie"].includes(c)).forEach((c) => $("#filtro_" + c).val(salvos[c] || ""));
    await carregarEmpresas(salvos.filial);
    await carregarSeries(salvos.filial, salvos.serie);

    const tabela = criarListagem({ getFiltros: lerFiltros, aoCarregar: descreverFiltros });

    const recarregar = () => {
        guardarFiltros();
        tabela.ajax.reload();
    };

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $("#filtro_ent_sai, #filtro_serie, #filtro_situacao_nfe, #filtro_data_inicial, #filtro_data_final").on("change", recarregar);
    $("#filtro_filial").on("change", async () => {
        await carregarSeries($("#filtro_filial").val(), "");
        recarregar();
    });

    $("#btnLimparFiltros").on("click", async () => {
        CAMPOS.forEach((c) => $("#filtro_" + c).val(""));
        await carregarSeries("", "");
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Clique na linha abre o faturamento; botões mantêm o próprio comportamento
    $("#datatable-faturamentos-lista tbody").on("click", "tr", function (e) {
        if ($(e.target).closest("a, button, .dtr-control").length) return;
        const codigo = $(this).data("codigo");
        if (codigo) location.href = (window.base_url || "") + "/financial/billings/view/" + codigo;
    });

    // Transmissão da NF-e (notas não transmitidas)
    $(document).on("click", ".btn-transmitir-lista", function () {
        $("#nota_id").val($(this).data("id"));
    });
    $("#transmitirButton").on("click", () => Transmitir($("#nota_id").val()));

    // Exporta todos os faturamentos com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "desc"];
        const params = new URLSearchParams({ ...lerFiltros(), ordem: ORDENACAO[coluna] || "codigo", direcao });
        const url = `${window.base_url || ""}/financial/billings/exportar/${formato}?${params}`;

        if (formato === "pdf") {
            window.open(url, "_blank");
        } else {
            toastr["info"]("Gerando o arquivo. O download começa em instantes.");
            location.href = url;
        }
    });

    $("#filtro_texto").trigger("focus");
});
