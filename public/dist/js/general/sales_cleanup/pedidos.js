import { criarGrade } from "./utils/grade.js";
import { confirmarExclusao, executarEmLotes, mostrarResultado } from "./utils/execucao.js";
import { consultarApi } from "../../helpers/api/consulta.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { buscarCliente, textoCliente } from "../../helpers/buscas/cliente.js";
import { buscarColaborador, textoColaborador } from "../../helpers/buscas/colaborador.js";
import { escapar, moeda, dataBr } from "../../helpers/acoes_registro.js";

/*
 * Otimiza Orçamento / Otimiza Pedido de Venda (TForm_ExcluirPed do desktop): filtra pelo período, cliente, vendedor,
 * situações e "somente"; a grade vem toda marcada (como no desktop) e mostra o que impede excluir cada registro;
 * "Excluir marcados" exclui em lotes e mostra os recusados; nos orçamentos, "Reprovar marcados" passa os em aberto
 * para reprovado.
 */

const tipo = $(".tela").data("tipo");
const ORC = tipo === "orcamento";
const NOME = ORC ? "orçamento(s)" : "pedido(s)";
const p2 = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;

$(function () {
    // Como o desktop: do dia 1º do mês até hoje
    const hoje = new Date();
    $("#filtro_de").val(iso(new Date(hoje.getFullYear(), hoje.getMonth(), 1)));
    $("#filtro_ate").val(iso(hoje));

    const grade = criarGrade({
        colunas: [
            { titulo: "Código", desenhar: (r) => `<b>${r.codigo}</b>`, classe: "text-right" },
            { titulo: ORC ? "Cadastro" : "Data do pedido", desenhar: (r) => escapar(dataBr(r.data)) },
            { titulo: "Cliente", desenhar: (r) => `${escapar(r.cliente)} - ${escapar(r.cliente_nome)}` },
            { titulo: "Vendedor", desenhar: (r) => escapar(r.vendedor_nome) },
            { titulo: "Situação", desenhar: (r) => `${escapar(r.situacao_nome)}${ORC && r.situacao === "EA" ? `<div class="grid-subtitulo">${r.gerado_fora ? "gerado fora do sistema" : "gerado no sistema"}</div>` : ""}` },
            { titulo: "Total (R$)", desenhar: (r) => moeda(r.total), classe: "text-right text-nowrap" },
        ],
        aoMudar: (s) => {
            $("#resumo").html(grade ? grade.resumoTexto(s, NOME) : "");
            $("#btnExcluir, #btnReprovar").prop("disabled", !s.marcados);
            $("#btnMarcar, #btnDesmarcar").prop("disabled", !s.total);
        },
    });

    const filtros = () => {
        const f = { de: $("#filtro_de").val(), ate: $("#filtro_ate").val(), cliente: $("#filtro_cliente").val(), vendedor: $("#filtro_vendedor").val(),
            situacoes: $(".situacao:checked").toArray().map((c) => c.value).join(",") };
        $(".somente:checked").each(function () { f[this.value] = "S"; });
        return f;
    };
    async function filtrar() {
        const f = filtros();
        if (f.de && f.ate && f.de > f.ate) { toastr["warning"]("A data inicial é depois da data final."); return; }
        if (!f.situacoes) { toastr["warning"]("Marque ao menos uma situação."); return; }
        const $b = $("#btnFiltrar").prop("disabled", true);
        $("#resumo").text("Carregando...");
        const r = await consultarApi(`/otimizacao/${tipo}`, f);
        $b.prop("disabled", false);
        if (!r.ok) { $("#resumo").text(""); avisarErroApi(r, "Filtrar"); return; }
        grade.carregar(r.dados.data);
        if (r.dados.limitado) toastr["info"]("Mostrando os primeiros 5.000. Diminua o período para ver o restante.");
    }

    $("#filtros").on("submit", filtrar);
    $("#btnMarcar").on("click", () => grade.marcarTodos(true));
    $("#btnDesmarcar").on("click", () => grade.marcarTodos(false));
    $("#btnBuscarCliente").on("click", () => buscarCliente({ params: { ativo: "" }, aoSelecionar: (c) => { $("#filtro_cliente").val(c.codigo); $("#filtro_cliente_texto").val(textoCliente(c)); } }));
    $("#btnBuscarVendedor").on("click", () => buscarColaborador({ titulo: "Vendedor", params: { ativo: "" }, aoSelecionar: (c) => { $("#filtro_vendedor").val(c.codigo); $("#filtro_vendedor_texto").val(textoColaborador(c)); } }));
    $("[data-limpar]").on("click", function () { const k = $(this).data("limpar"); $(`#filtro_${k}, #filtro_${k}_texto`).val(""); });

    $("#btnExcluir").on("click", async () => {
        const sel = grade.marcados();
        if (!sel.length) return;
        const faturados = sel.filter((r) => ["FI", "FP"].includes(r.situacao)).length;
        const extra = faturados ? `<br><b>${faturados} deles estão faturados</b>: a nota fiscal continua, mas sem o pedido.` : "";
        if (!(await confirmarExclusao({ quantidade: sel.length, nome: NOME, extra }))) return;
        const r = await executarEmLotes({ url: `/otimizacao/${tipo}/excluir`, codigos: sel.map((x) => x.codigo), titulo: `Excluindo ${NOME}` });
        await mostrarResultado(r, { nome: NOME });
        filtrar();
    });
    $("#btnReprovar").on("click", async () => {
        const sel = grade.marcados().filter((r) => r.situacao === "EA");
        if (!sel.length) { toastr["info"]("Nenhum orçamento em aberto marcado."); return; }
        const ok = await Swal.fire({ icon: "question", title: "Reprovar orçamentos", text: `Passar ${sel.length} orçamento(s) em aberto para reprovado?`, showCancelButton: true,
            confirmButtonText: "Reprovar", cancelButtonText: "Voltar", confirmButtonColor: "#375265" });
        if (!ok.isConfirmed) return;
        let total = 0;
        for (let i = 0; i < sel.length; i += 200) {
            const r = await api_requisicao("POST", "/otimizacao/orcamento/reprovar", { codigos: sel.slice(i, i + 200).map((x) => x.codigo) });
            if (!r.ok) { avisarErroApi(r, "Reprovar"); break; }
            total += r.dados.reprovados.length;
        }
        toastr["success"](`${total} orçamento(s) reprovado(s).`);
        filtrar();
    });
});
