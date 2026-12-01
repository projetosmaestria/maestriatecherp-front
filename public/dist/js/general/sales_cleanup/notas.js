import { criarGrade } from "./utils/grade.js";
import { confirmarExclusao, executarEmLotes, mostrarResultado } from "./utils/execucao.js";
import { consultarApi } from "../../helpers/api/consulta.js";
import { avisarErroApi } from "../../helpers/api/requisicao.js";
import { buscarCliente, textoCliente } from "../../helpers/buscas/cliente.js";
import { buscarFornecedor, textoFornecedor } from "../../helpers/buscas/fornecedor.js";
import { buscarColaborador, textoColaborador } from "../../helpers/buscas/colaborador.js";
import { escapar, moeda, dataBr } from "../../helpers/acoes_registro.js";

/*
 * Otimiza Faturamento (TForm_ExcluirNotas do desktop): filtra as notas pelo período de entrada/saída (obrigatório),
 * empresa, transação, série, cliente/fornecedor e vendedor; a grade vem toda marcada e mostra o que impede excluir
 * (títulos em aberto e vínculos que o banco não deixa apagar); "Excluir marcadas" exclui em lotes, com o financeiro
 * só quando a opção está marcada (como as "Opções de exclusão" do desktop).
 */

const p2 = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const NOME = "nota(s)";

$(async function () {
    const hoje = new Date();
    $("#filtro_de").val(iso(new Date(hoje.getFullYear(), hoje.getMonth(), 1)));
    $("#filtro_ate").val(iso(hoje));
    const op = await consultarApi("/otimizacao/notas/opcoes");
    if (!op.ok) { avisarErroApi(op, "Otimiza Faturamento"); $("#btnFiltrar").prop("disabled", true); return; }
    const o = op.dados;
    $("#filtro_empresa").html(`<option value="">Todas</option>${o.empresas.map((e) => `<option value="${e.codigo}">${escapar(e.texto)}</option>`).join("")}`);
    const porEmpresa = () => {
        const emp = Number($("#filtro_empresa").val()) || 0;
        const doFiltro = (x) => !emp || x.empresa === emp;
        $("#filtro_transacao").html(`<option value="">Todas</option>${o.transacoes.filter(doFiltro).map((x) => `<option value="${x.valor}">${escapar(x.texto)}</option>`).join("")}`);
        $("#filtro_serie").html(`<option value="">Todas</option>${o.series.filter(doFiltro).map((x) => `<option value="${x.codigo}">${escapar(x.texto)}</option>`).join("")}`);
    };
    porEmpresa();
    const mostrarCliFor = () => $("#grupo_cli_for").toggleClass("d-none", !$("#filtro_cli_for").val());
    mostrarCliFor();

    const grade = criarGrade({
        colunas: [
            { titulo: "Empresa", desenhar: (r) => escapar(String(r.empresa).padStart(3, "0")) },
            { titulo: "Série / número", desenhar: (r) => `<b>${escapar(r.serie)}-${escapar(r.numero)}</b>${r.autorizada ? ' <span class="selo-nfe">NF-e autorizada</span>' : ""}` },
            { titulo: "Emissão", desenhar: (r) => escapar(dataBr(r.emissao)) },
            { titulo: "Entrada/saída", desenhar: (r) => escapar(dataBr(r.entrada_saida)) },
            { titulo: "Cliente/fornecedor", desenhar: (r) => `${escapar(r.codigo_cli_for)} - ${escapar(r.cli_for_nome)}` },
            { titulo: "Transação", desenhar: (r) => `${escapar(r.transacao)} - ${escapar(r.transacao_nome)}${r.ent_sai ? `<div class="grid-subtitulo">${r.ent_sai === "E" ? "Entrada" : "Saída"}</div>` : ""}` },
            { titulo: "Total (R$)", desenhar: (r) => moeda(r.total), classe: "text-right text-nowrap" },
        ],
        aoMudar: (s) => {
            $("#resumo").html(grade ? grade.resumoTexto(s, NOME) : "");
            $("#btnExcluir").prop("disabled", !s.marcados);
            $("#btnMarcar, #btnDesmarcar").prop("disabled", !s.total);
        },
    });

    const filtros = () => ({
        empresa: $("#filtro_empresa").val(), de: $("#filtro_de").val(), ate: $("#filtro_ate").val(), transacao: $("#filtro_transacao").val(), serie: $("#filtro_serie").val(),
        cli_for: $("#filtro_cli_for").val(), codigo_cli_for: $("#filtro_cli_for").val() ? $("#filtro_codigo_cli_for").val() : "", vendedor: $("#filtro_vendedor").val(),
    });
    async function filtrar() {
        const f = filtros();
        if (!f.de || !f.ate) { toastr["warning"]("Informe o período de entrada/saída."); return; }
        if (f.de > f.ate) { toastr["warning"]("A data inicial é depois da data final."); return; }
        const $b = $("#btnFiltrar").prop("disabled", true);
        $("#resumo").text("Carregando...");
        const r = await consultarApi("/otimizacao/notas", f);
        $b.prop("disabled", false);
        if (!r.ok) { $("#resumo").text(""); avisarErroApi(r, "Filtrar"); return; }
        grade.carregar(r.dados.data);
        if (r.dados.limitado) toastr["info"]("Mostrando as primeiras 5.000. Diminua o período para ver o restante.");
    }

    $("#filtros").on("submit", filtrar);
    $("#filtro_empresa").on("change", porEmpresa);
    $("#filtro_cli_for").on("change", () => { $("#filtro_codigo_cli_for, #filtro_cli_for_texto").val(""); mostrarCliFor(); });
    $("#btnMarcar").on("click", () => grade.marcarTodos(true));
    $("#btnDesmarcar").on("click", () => grade.marcarTodos(false));
    $("#btnBuscarCliFor").on("click", () => {
        const definir = (codigo, texto) => { $("#filtro_codigo_cli_for").val(codigo); $("#filtro_cli_for_texto").val(texto); };
        if ($("#filtro_cli_for").val() === "F") buscarFornecedor({ params: { ativo: "" }, aoSelecionar: (f) => definir(f.codigo, textoFornecedor(f)) });
        else buscarCliente({ params: { ativo: "" }, aoSelecionar: (c) => definir(c.codigo, textoCliente(c)) });
    });
    $("#btnBuscarVendedor").on("click", () => buscarColaborador({ titulo: "Vendedor", params: { ativo: "" }, aoSelecionar: (c) => { $("#filtro_vendedor").val(c.codigo); $("#filtro_vendedor_texto").val(textoColaborador(c)); } }));
    $("[data-limpar]").on("click", function () { const k = $(this).data("limpar"); $(`#filtro_${k}`).val(""); $(k === "codigo_cli_for" ? "#filtro_cli_for_texto" : `#filtro_${k}_texto`).val(""); });

    $("#btnExcluir").on("click", async () => {
        const sel = grade.marcados();
        if (!sel.length) return;
        const financeiro = $("#opcao_financeiro").is(":checked");
        const autorizadas = sel.filter((r) => r.autorizada).length;
        const extra = `${autorizadas ? `<br><b>${autorizadas} delas são NF-e autorizadas</b> na SEFAZ.` : ""}${financeiro ? "<br>Com o <b>financeiro</b>: comissões e títulos já baixados saem junto." : "<br>Sem o financeiro: os títulos baixados continuam."}`;
        if (!(await confirmarExclusao({ quantidade: sel.length, nome: NOME, extra }))) return;
        const rotulos = new Map(sel.map((x) => [x.codigo, `${x.serie}-${x.numero}`]));
        const r = await executarEmLotes({ url: "/otimizacao/notas/excluir", codigos: sel.map((x) => x.codigo), corpo: { financeiro }, titulo: "Excluindo notas fiscais" });
        await mostrarResultado(r, { nome: NOME, rotulo: (c) => rotulos.get(c) || c });
        filtrar();
    });
});
