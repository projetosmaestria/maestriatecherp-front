import { criarListagem, ORDENACAO } from "./utils/listagem.js";
import { api_get } from "../../helpers/api/get.js";

const CHAVE_FILTROS = "orcamentos_compra_filtros";
const PADRAO = { texto: "", situacao: "EA", filial: "", data_inicio: "", data_fim: "" };
const NOMES_SITUACAO = {
    EA: "em aberto", "AI,AP": "aprovados", "FP,FI": "faturados", RE: "reprovados", "BM,CA": "baixados e cancelados",
};

function lerFiltros() {
    return {
        texto: $("#filtro_texto").val().trim(),
        situacao: $("#filtro_situacao").val(),
        filial: $("#filtro_filial").val() || "",
        data_inicio: $("#filtro_data_inicio").val(),
        data_fim: $("#filtro_data_fim").val(),
    };
}

function aplicarFiltros(f) {
    $("#filtro_texto").val(f.texto || "");
    $("#filtro_situacao").val(f.situacao ?? "EA");
    $("#filtro_filial").val(f.filial || "");
    $("#filtro_data_inicio").val(f.data_inicio || "");
    $("#filtro_data_fim").val(f.data_fim || "");
}

function guardarFiltros() {
    try { sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltros())); } catch (e) { /* armazenamento indisponível */ }
}

function filtrosSalvos() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null"); } catch (e) { return null; }
}

const dataBr = (d) => (d ? d.split("-").reverse().join("/") : "");

function descreverFiltros(total, valorTotal) {
    const f = lerFiltros();
    const partes = [];
    if (f.situacao) partes.push(NOMES_SITUACAO[f.situacao] || f.situacao);
    if (f.filial) partes.push($("#filtro_filial option:selected").text());
    if (f.data_inicio || f.data_fim) {
        partes.push(`cadastro ${f.data_inicio ? "de " + dataBr(f.data_inicio) : ""}${f.data_inicio && f.data_fim ? " " : ""}${f.data_fim ? "até " + dataBr(f.data_fim) : ""}`);
    }
    if (f.texto) partes.push(`"${f.texto}"`);

    const qtd = total.toLocaleString("pt-BR");
    const nome = total === 1 ? "orçamento" : "orçamentos";
    const valor = total ? ` · ${valorTotal.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}` : "";
    $("#resumo_filtros").text(`${qtd} ${nome}${valor}${partes.length ? " · " + partes.join(" · ") : ""}`);
}

async function carregarEmpresas() {
    const resposta = await api_get("/empresa/", { situacao: "A", limit: 100, offset: 0 }).catch(() => null);
    const lista = resposta && Array.isArray(resposta.data) ? resposta.data : [];
    $("#filtro_filial").append(lista.map((e) => $("<option>").val(e.codigo).text(`${e.codigo} - ${e.nome_fantasia || e.razao_social}`)));
    // Uma empresa só: o filtro não ajuda
    if (lista.length <= 1) $("#filtro_filial").closest(".form-group").addClass("d-none");
}

$(async function () {
    await carregarEmpresas();
    const salvos = filtrosSalvos();
    if (salvos) aplicarFiltros(salvos);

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
    $("#filtro_situacao, #filtro_filial, #filtro_data_inicio, #filtro_data_fim").on("change", recarregar);

    $("#btnLimparFiltros").on("click", () => {
        aplicarFiltros(PADRAO);
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Clique na linha abre o orçamento; caixa de seleção e botões mantêm o próprio comportamento
    $("#datatable-orcamentos-lista tbody").on("click", "tr", function (e) {
        if ($(e.target).closest("td:first-child, a, button, input, .dtr-control").length) return;
        const dados = tabela.row(this).data();
        if (dados) location.href = (window.base_url || "") + "/purchase/purchase_quotes/view/" + dados.codigo;
    });

    const selecionados = () => tabela.column(0).checkboxes.selected().toArray();
    const atualizarBotaoAnalise = () => {
        const qtd = selecionados().length;
        $("#qtd_analise").text(qtd ? `(${qtd})` : "");
    };
    tabela.on("select deselect draw", atualizarBotaoAnalise);
    $("#datatable-orcamentos-lista").on("change", "input[type=checkbox]", () => setTimeout(atualizarBotaoAnalise));

    // Análise de compras: os selecionados (até o limite) ou, sem seleção, os primeiros dos filtros e da ordem da grid
    $("#btnAnaliseCompras").on("click", async function () {
        if ($(this).is("[data-sem-permissao]")) return;
        const limite = Number($(this).data("limite")) || 10;
        const codigos = selecionados();
        if (codigos.length > limite) {
            Swal.fire({ icon: "warning", title: "Muitos orçamentos selecionados", html: `A análise de compras aceita até <b>${limite}</b> orçamentos por vez. Desmarque ${codigos.length - limite} e gere de novo.` });
            return;
        }
        const [coluna, direcao] = tabela.order()[0] || [1, "desc"];
        let params;
        if (codigos.length) {
            params = new URLSearchParams({ codigos: codigos.join(",") });
        } else {
            const total = tabela.page.info().recordsDisplay;
            if (!total) {
                Swal.fire({ icon: "info", title: "Nenhum orçamento", text: "Não há orçamentos com os filtros aplicados." });
                return;
            }
            if (total > limite) {
                const resposta = await Swal.fire({
                    icon: "question",
                    title: "Análise de compras",
                    html: `Nenhum orçamento selecionado. A análise vai trazer os <b>${limite} primeiros</b> dos ${total.toLocaleString("pt-BR")} filtrados, na ordem da grid.<br><br><small class="text-muted">Para escolher outros, marque até ${limite} na grid.</small>`,
                    showCancelButton: true,
                    confirmButtonText: "Gerar análise",
                    cancelButtonText: "Cancelar",
                });
                if (!resposta.isConfirmed) return;
            }
            params = new URLSearchParams({ ...lerFiltros(), ordem: ORDENACAO[coluna] || "codigo", direcao });
        }
        window.open(`${window.base_url || ""}/purchase/purchase_quotes/analise?${params}`, "_blank");
    });

    // Exporta todos os orçamentos com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "desc"];
        const params = new URLSearchParams({ ...lerFiltros(), ordem: ORDENACAO[coluna] || "codigo", direcao });
        const url = `${window.base_url || ""}/purchase/purchase_quotes/exportar/${formato}?${params}`;

        if (formato === "pdf") {
            window.open(url, "_blank");
        } else {
            toastr["info"]("Gerando o arquivo. O download começa em instantes.");
            location.href = url;
        }
    });

    $("#filtro_texto").trigger("focus");
});
