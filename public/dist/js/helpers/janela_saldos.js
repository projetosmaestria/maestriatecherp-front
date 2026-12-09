import { escapar, moeda, qtd, dataBr, base, janela, consultar, falhou, tabela } from "./acoes_registro.js";

/*
 * Janela "Movimentos de saldo/R.M.A." do "Mais ações" de Clientes (001.17) e de Fornecedores (002.11), como a
 * janela do SAX desktop _Shared/SaldoCliFor.pas: produtos do cliente/fornecedor em poder da empresa (ou da empresa
 * com ele), com o saldo por produto ("Agrupar" do desktop) ou cada movimento, filtrados por produto e período.
 * A API é GET /cliente/:id/saldos ou /fornecedor/:id/saldos (services/estoque/saldos_terceiros.js).
 *
 *   abrirSaldos({ titulo, subtitulo, url: `/fornecedor/${codigo}/saldos` })
 */

export function abrirSaldos({ titulo = "Movimentos de saldo/R.M.A.", subtitulo = "", url }) {
    const $m = janela(titulo, subtitulo);
    let agrupar = true;
    let offset = 0;
    let temporizador = null;

    $m.find(".modal-body").html(`
        <div class="tela-filtros filtros-janela mb-2">
            <div class="form-group mb-0"><label for="sd_texto">Produto</label><input type="search" id="sd_texto" class="form-control" placeholder="Código ou descrição" autocomplete="off"></div>
            <div class="form-group mb-0"><label for="sd_inicial">De</label><input type="date" id="sd_inicial" class="form-control"></div>
            <div class="form-group mb-0"><label for="sd_final">Até</label><input type="date" id="sd_final" class="form-control"></div>
            <div class="form-group mb-0"><label class="d-block">&nbsp;</label>
                <div class="pilulas"><button type="button" class="btn btn-sm btn-secondary" data-agrupar="1">Saldo por produto</button><button type="button" class="btn btn-sm btn-outline-secondary" data-agrupar="0">Cada movimento</button></div>
            </div>
        </div>
        <div class="tela-resumo mb-2 sd-resumo"></div>
        <div class="sd-lista"></div>
        <div class="text-center mt-2"><button type="button" class="btn btn-light border d-none sd-mais">Carregar mais</button></div>`);

    const params = () => new URLSearchParams({
        texto: $m.find("#sd_texto").val() || "", data_inicial: $m.find("#sd_inicial").val() || "", data_final: $m.find("#sd_final").val() || "",
        limit: 50, offset,
    });
    const periodo = () => $m.find("#sd_inicial").val() || $m.find("#sd_final").val();
    const unidade = (u) => (u ? ` ${escapar(u)}` : "");
    const nota = (x) => (x.nota_codigo > 0 && x.nota
        ? `<a href="${base()}/financial/billings/view/${encodeURIComponent(x.nota_codigo)}" target="_blank" rel="noopener">NF ${escapar(x.nota)}</a>${x.serie ? `<div class="grid-subtitulo">série ${escapar(x.serie)}</div>` : ""}`
        : '<span class="text-muted">—</span>');

    const linhaSaldo = (x) => `
        <tr><td><div class="grid-titulo">${escapar(x.descricao || "")}</div><div class="grid-subtitulo">Cód. ${escapar(x.produto)}</div></td>
        <td class="text-right grid-numero${x.saldo < 0 ? " text-danger" : ""}">${qtd(x.saldo)}${unidade(x.unidade)}</td><td class="text-nowrap">${dataBr(x.ultimo)}</td></tr>`;
    const linhaMovimento = (x) => `
        <tr><td class="text-nowrap">${dataBr(x.data)}${x.hora ? `<div class="grid-subtitulo">${escapar(x.hora)}</div>` : ""}</td>
        <td>${x.ent_sai === "E" ? '<span class="badge badge-success">Entrada</span>' : '<span class="badge badge-warning">Saída</span>'}</td>
        <td><div class="grid-titulo">${escapar(x.descricao || "")}</div><div class="grid-subtitulo">Cód. ${escapar(x.produto)}</div></td>
        <td class="text-right grid-numero">${qtd(x.quantidade)}${unidade(x.unidade)}</td><td class="text-right grid-numero">${moeda(x.unitario)}</td>
        <td class="text-right grid-numero">${x.custo_medio ? moeda(x.custo_medio) : "—"}</td><td class="text-nowrap">${nota(x)}</td>
        <td class="small">${escapar(x.historico || "")}</td></tr>`;

    async function carregar(reiniciar) {
        if (reiniciar) offset = 0;
        let d;
        try { d = await consultar(`${url}?${params()}`); } catch (r) { return falhou($m, r); }
        if (agrupar) {
            const total = d.saldo_por_produto.length;
            $m.find(".sd-resumo").html(`${total.toLocaleString("pt-BR")} produto${total === 1 ? "" : "s"} com saldo${periodo() ? " nos movimentos do período" : ""} · ${d.total.toLocaleString("pt-BR")} movimento${d.total === 1 ? "" : "s"}`);
            $m.find(".sd-lista").html(tabela([["Produto"], ["Saldo", 1], ["Último movimento"]], d.saldo_por_produto.map(linhaSaldo), "Nenhum produto com saldo nestes filtros."));
            $m.find(".sd-mais").addClass("d-none");
            return;
        }
        const linhas = d.data.map(linhaMovimento);
        if (!offset) {
            $m.find(".sd-lista").html(tabela([["Data"], ["Tipo"], ["Produto"], ["Quantidade", 1], ["Unitário", 1], ["Custo médio", 1], ["Nota"], ["Histórico"]], linhas, "Nenhum movimento nestes filtros."));
        } else {
            $m.find(".sd-lista tbody").append(linhas.join(""));
        }
        offset += d.data.length;
        $m.find(".sd-resumo").html(`${d.total.toLocaleString("pt-BR")} movimento${d.total === 1 ? "" : "s"}${d.total > offset ? ` · mostrando ${offset.toLocaleString("pt-BR")}` : ""}`);
        $m.find(".sd-mais").toggleClass("d-none", offset >= d.total);
    }

    $m.on("input", "#sd_texto", () => { clearTimeout(temporizador); temporizador = setTimeout(() => carregar(true), 350); });
    $m.on("change", "#sd_inicial, #sd_final", () => carregar(true));
    $m.on("click", ".sd-mais", () => carregar(false));
    $m.on("click", "[data-agrupar]", function () {
        agrupar = $(this).data("agrupar") === 1;
        $m.find("[data-agrupar]").each(function () {
            const ativo = ($(this).data("agrupar") === 1) === agrupar;
            $(this).toggleClass("btn-secondary", ativo).toggleClass("btn-outline-secondary", !ativo);
        });
        carregar(true);
    });
    $m.on("shown.bs.modal", () => $m.find("#sd_texto").trigger("focus"));
    carregar(true);
    return $m;
}
