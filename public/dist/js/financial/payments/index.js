import { criarGrade, criarCards, ORDENACAO } from "./utils/listagem.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";

const CHAVE_FILTROS = "pagamentos_filtros";
const CHAVE_VISAO = "pagamentos_visao";
const CAMPOS = ["texto", "situacao", "aprovado", "filial", "data_inicial", "data_final"];
const PADRAO = { situacao: "pendentes" };

let visao = "grade";
let tabela = null;
let cards = null;

function lerFiltros() {
    const f = {};
    CAMPOS.forEach((c) => (f[c] = String($("#filtro_" + c).val() ?? "").trim()));
    return f;
}

function guardar(chave, valor) {
    try { sessionStorage.setItem(chave, typeof valor === "string" ? valor : JSON.stringify(valor)); } catch (e) { /* armazenamento indisponível */ }
}

function ler(chave) {
    try { return sessionStorage.getItem(chave); } catch (e) { return null; }
}

const dataBr = (d) => (d ? d.split("-").reverse().join("/") : "");

function descreverFiltros(total, lista) {
    const f = lerFiltros();
    const partes = [{ pendentes: "a pagar", pagos: "pagos", todos: "a pagar e pagos" }[f.situacao] || "a pagar"];
    if (f.aprovado) partes.push(f.aprovado === "S" ? "aprovados" : "aguardando aprovação");
    if (f.filial) partes.push($("#filtro_filial option:selected").text());
    if (f.data_inicial || f.data_final) partes.push("vencimento " + [dataBr(f.data_inicial), dataBr(f.data_final)].filter(Boolean).join(" a "));
    if (f.texto) partes.push(`"${f.texto}"`);
    const qtd = total.toLocaleString("pt-BR");
    $("#resumo_filtros").text(`${qtd} ${total === 1 ? "título" : "títulos"} · ${partes.join(" · ")}`);
}

async function carregarEmpresas(selecionada) {
    const resposta = await api_get("/empresa/", { situacao: "A", limit: 100, offset: 0 }).catch(() => null);
    const lista = resposta && Array.isArray(resposta.data) ? resposta.data : [];
    $("#filtro_filial").html('<option value="">Todas</option>' + lista
        .map((e) => `<option value="${e.codigo}">${$("<span>").text(`${e.codigo} - ${e.nome_fantasia || e.razao_social}`).html()}</option>`).join(""));
    $("#filtro_filial").val(selecionada || "");
}

function recarregar() {
    guardar(CHAVE_FILTROS, lerFiltros());
    if (visao === "cards") cards.carregar(true);
    else tabela.ajax.reload();
}

function mostrarVisao(nova) {
    visao = nova === "cards" ? "cards" : "grade";
    guardar(CHAVE_VISAO, visao);
    $(".alternar-visao .btn").each(function () {
        const ativo = $(this).data("visao") === visao;
        $(this).toggleClass("active", ativo).attr("aria-pressed", ativo ? "true" : "false");
    });
    $("#visao_grade").toggleClass("d-none", visao !== "grade");
    $("#visao_cards").toggleClass("d-none", visao !== "cards");
    if (visao === "grade") {
        tabela.ajax.reload();
        tabela.columns.adjust().responsive.recalc();
    } else {
        cards.carregar(true);
    }
    atualizarBotaoRemover();
}

function atualizarBotaoRemover() {
    const qtd = visao === "grade" && tabela ? tabela.column(0).checkboxes.selected().count() : 0;
    $("#btnAbrirRemover").prop("disabled", qtd === 0).html(`<i class="fas fa-trash-alt mr-1"></i> Remover${qtd ? ` (${qtd})` : " selecionados"}`);
}

async function alterarAprovacao(codigo, aprovar) {
    if (!aprovar) {
        const confirmacao = await Swal.fire({
            icon: "question", title: "Retirar a aprovação?", text: "O título volta a aguardar aprovação para ser pago.",
            showCancelButton: true, confirmButtonText: "Retirar aprovação", cancelButtonText: "Cancelar",
        });
        if (!confirmacao.isConfirmed) return;
    }
    const resultado = await api_requisicao("PUT", `/contas_pagar/${codigo}/aprovacao`, { aprovado: aprovar });
    if (!resultado.ok) {
        avisarErroApi(resultado, "Não foi possível alterar a aprovação");
        return;
    }
    toastr["success"](aprovar ? `Pagamento do título ${codigo} aprovado.` : `Aprovação do título ${codigo} retirada.`);
    // Com o filtro de aprovação o título sai da lista; sem ele, só o card é atualizado
    if (visao === "cards" && !lerFiltros().aprovado && resultado.dados && resultado.dados.codigo) cards.atualizarCard(resultado.dados);
    else if (visao === "cards") cards.carregar(true);
    else tabela.ajax.reload(null, false);
}

async function copiarPix(texto, $botao) {
    let copiado = false;
    try {
        await navigator.clipboard.writeText(texto);
        copiado = true;
    } catch (e) {
        // Sem HTTPS a API de área de transferência não existe: copia por seleção
        const campo = $("<textarea readonly>").val(texto).css({ position: "fixed", top: 0, left: 0, opacity: 0 }).appendTo("body");
        campo[0].select();
        try { copiado = document.execCommand("copy"); } catch (erro) { copiado = false; }
        campo.remove();
    }
    if (copiado) {
        toastr["success"]("Chave PIX copiada.");
        $botao.html('<i class="fas fa-check mr-1"></i>Copiado').removeClass("btn-outline-primary").addClass("btn-success");
        setTimeout(() => $botao.html('<i class="far fa-copy mr-1"></i>Copiar').removeClass("btn-success").addClass("btn-outline-primary"), 2000);
    } else {
        Swal.fire({ icon: "info", title: "Copie a chave PIX", html: `<code style="font-size:1rem;user-select:all">${$("<span>").text(texto).html()}</code>` });
    }
}

$(async function () {
    let salvos = {};
    try { salvos = JSON.parse(ler(CHAVE_FILTROS) || "null") || {}; } catch (e) { salvos = {}; }
    CAMPOS.filter((c) => c !== "filial").forEach((c) => $("#filtro_" + c).val(salvos[c] ?? PADRAO[c] ?? ""));
    await carregarEmpresas(salvos.filial);

    tabela = criarGrade({ getFiltros: lerFiltros, aoCarregar: descreverFiltros });
    cards = criarCards({ getFiltros: lerFiltros, aoCarregar: descreverFiltros });
    mostrarVisao(ler(CHAVE_VISAO) || "grade");

    $(".alternar-visao").on("click", ".btn", function () { mostrarVisao($(this).data("visao")); });

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $("#filtro_situacao, #filtro_aprovado, #filtro_filial, #filtro_data_inicial, #filtro_data_final").on("change", recarregar);
    $("#btnLimparFiltros").on("click", () => {
        CAMPOS.forEach((c) => $("#filtro_" + c).val(PADRAO[c] ?? ""));
        recarregar();
        $("#filtro_texto").trigger("focus");
    });
    $("#cards_mais").on("click", () => cards.carregar(false));

    // Clique na linha abre o título; caixa de seleção e botões mantêm o próprio comportamento
    $("#datatable-pagamentos-lista tbody").on("click", "tr", function (e) {
        if ($(e.target).closest("td:first-child, a, button, input, .dtr-control").length) return;
        const dados = tabela.row(this).data();
        if (dados) location.href = (window.base_url || "") + "/financial/payments/view/" + dados[0];
    });

    $(document).on("click", ".btn-aprovacao[data-codigo]", function () {
        alterarAprovacao($(this).data("codigo"), String($(this).data("aprovar")) === "1");
    });
    $("#lista_cards").on("click", ".btn-copiar-pix", function () { copiarPix(String($(this).data("pix")), $(this)); });

    tabela.on("select deselect draw", atualizarBotaoRemover);
    $("#datatable-pagamentos-lista").on("change", "input[type=checkbox]", () => setTimeout(atualizarBotaoRemover));

    // Exclusão em lote, tudo ou nada: 409 lista os títulos baixados, com lançamento ou gerados por faturamento
    $("#btnAbrirRemover").on("click", async () => {
        const ids = tabela.column(0).checkboxes.selected().toArray();
        if (!ids.length) return;
        const confirmacao = await Swal.fire({
            icon: "warning",
            title: `Remover ${ids.length === 1 ? "o título" : ids.length + " títulos"}?`,
            html: "A remoção é definitiva.<br><small class=\"text-muted\">Títulos pagos, com lançamento em conta ou gerados por faturamento não podem ser removidos; se algum estiver nessa situação, nenhum é removido.</small>",
            showCancelButton: true, confirmButtonText: "Remover", cancelButtonText: "Cancelar", confirmButtonColor: "#d33",
        });
        if (!confirmacao.isConfirmed) return;

        const resultado = await api_requisicao("DELETE", "/contas_pagar/" + ids.join(","));
        if (!resultado.ok) {
            if (resultado.status === 409) {
                Swal.fire({ icon: "warning", title: "Nenhum título foi removido", html: resultado.mensagem });
            } else {
                avisarErroApi(resultado, "Não foi possível remover");
            }
            return;
        }
        toastr["success"](ids.length === 1 ? "Título removido." : `${ids.length} títulos removidos.`, "Sucesso");
        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload(null, false);
    });

    // Exporta todos os títulos com os filtros e a ordem atuais da grade
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = visao === "grade" ? tabela.order()[0] || [3, "asc"] : [3, "asc"];
        const params = new URLSearchParams({ ...lerFiltros(), ordem: ORDENACAO[coluna] || "vencimento", direcao });
        const url = `${window.base_url || ""}/financial/payments/exportar/${formato}?${params}`;

        if (formato === "pdf") {
            window.open(url, "_blank");
        } else {
            toastr["info"]("Gerando o arquivo. O download começa em instantes.");
            location.href = url;
        }
    });

    $("#filtro_texto").trigger("focus");
});
