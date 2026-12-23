import { janela, consultar } from "../../../helpers/acoes_registro.js";
import { abrirExportacao } from "../../../helpers/exportacao.js";
import { api_get } from "../../../helpers/api/get.js";

/*
 * Exportar > Planilha diária de controle (relatorioPlanilhaDiariaPCP do desktop): a janela pede o tipo de data, o
 * período (do dia 1º do mês até hoje) e a célula de trabalho e gera em PDF ou XLSX. A busca, a empresa e o filtro
 * avançado da tela também valem; a situação e o período da tela não.
 *
 *   abrirPlanilhaDiaria({ filtros, extras, resumo })
 *     filtros — filtros da tela (lerFiltros); extras — filial_nome e avancado_texto; resumo — textos dos filtros que valem
 */

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const escapar = (t) => $("<div>").text(t).html();
let escolhas = null; // o que foi escolhido por último, enquanto a tela estiver aberta

export async function abrirPlanilhaDiaria({ filtros, extras = {}, resumo = [] }) {
    const hoje = new Date();
    const inicial = escolhas || { tipo_data: "previsao", data_inicial: iso(new Date(hoje.getFullYear(), hoje.getMonth(), 1)), data_final: iso(hoje), celula: "" };
    const $m = janela("Planilha diária de controle", "Uma linha por pedido de cada ordem, com a célula de trabalho e os totais por unidade", "modal-lg");
    const catalogo = await api_get("/ordens_producao/filtros", {}).catch(() => null);
    const campo = catalogo && Array.isArray(catalogo.campos) ? catalogo.campos.find((c) => c.campo === "celula") : null;
    const celulas = (campo && campo.opcoes) || [];

    $m.find(".modal-body").html(`
        <form id="form_planilha_diaria" onsubmit="return false">
            <div class="form-row">
                <div class="form-group col-12 col-md-4">
                    <label for="planilha_tipo_data" class="obrigatorio">Data usada no período</label>
                    <select id="planilha_tipo_data" class="form-control">
                        <option value="previsao">Previsão de término</option>
                        <option value="inicio">Início</option>
                        <option value="termino">Término (encerramento)</option>
                    </select>
                </div>
                <div class="form-group col-6 col-md-4">
                    <label for="planilha_data_inicial" class="obrigatorio">De</label>
                    <input type="date" id="planilha_data_inicial" class="form-control">
                </div>
                <div class="form-group col-6 col-md-4">
                    <label for="planilha_data_final" class="obrigatorio">Até</label>
                    <input type="date" id="planilha_data_final" class="form-control">
                </div>
                <div class="form-group col-12">
                    <label for="planilha_celula">Célula de trabalho</label>
                    <select id="planilha_celula" class="form-control">
                        <option value="">Todas</option>
                        ${celulas.map((c) => `<option value="${escapar(c.valor)}">${escapar(c.texto)}</option>`).join("")}
                    </select>
                    <small class="ajuda">Escolhida uma célula, saem só as ordens com operação nela.</small>
                </div>
            </div>
            <p class="ajuda mb-0">${resumo.length ? `Também valem os filtros da tela: ${escapar(resumo.join(" · "))}. ` : ""}A situação e o período da tela não são usados aqui.</p>
        </form>`);
    Object.entries(inicial).forEach(([nome, valor]) => $m.find(`#planilha_${nome}`).val(valor));
    if ($m.find("#planilha_celula").val() === null) $m.find("#planilha_celula").val("");
    $m.find(".modal-footer").html(`
        <button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button>
        <button type="button" class="btn btn-outline-secondary" data-gerar="xlsx"><i class="fas fa-file-excel mr-1"></i> Gerar XLSX</button>
        <button type="button" class="btn btn-primary" data-gerar="pdf"><i class="fas fa-file-pdf mr-1"></i> Gerar PDF</button>`);

    const avisar = (texto, foco) => Swal.fire({ icon: "warning", title: "Planilha diária", text: texto, confirmButtonColor: "#06afa8" }).then(() => foco && $m.find(foco).trigger("focus"));
    $m.on("click", "[data-gerar]", async function () {
        const formato = $(this).data("gerar");
        const dados = {};
        ["tipo_data", "data_inicial", "data_final", "celula"].forEach((nome) => (dados[nome] = $m.find(`#planilha_${nome}`).val() || ""));
        if (!dados.data_inicial || !dados.data_final) return avisar("Informe a data inicial e a data final do período.", dados.data_inicial ? "#planilha_data_final" : "#planilha_data_inicial");
        if (dados.data_inicial > dados.data_final) return avisar("A data inicial não pode ser maior que a data final.", "#planilha_data_inicial");

        const consulta = { ...dados };
        ["texto", "filial", "avancado"].forEach((nome) => { if (filtros[nome]) consulta[nome] = filtros[nome]; });
        const $botoes = $m.find("[data-gerar]").prop("disabled", true);
        const r = await consultar(`/ordens_producao/planilha_diaria?${new URLSearchParams({ ...consulta, somente_total: 1 })}`).catch((erro) => ({ message: erro && erro.mensagem }));
        $botoes.prop("disabled", false);
        if (r.total === undefined) return avisar(r.message || "Não foi possível montar a planilha agora. Tente novamente em instantes.");
        if (!Number(r.total)) return avisar("Nenhuma ordem encontrada no período com os filtros aplicados.", "#planilha_data_inicial");

        escolhas = dados;
        const params = new URLSearchParams({ ...consulta, ...extras, relatorio: "planilha" });
        if (dados.celula) params.set("celula_nome", $m.find("#planilha_celula option:selected").text());
        $m.modal("hide");
        abrirExportacao({ url: `${window.base_url || ""}/ppcp/production_orders/exportar/${formato}?${params}`, formato, total: Number(r.total), titulo: "Planilha diária de controle" });
    });
}
