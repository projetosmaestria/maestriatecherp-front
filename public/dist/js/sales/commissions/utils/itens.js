import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, moeda, qtd } from "../../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";

/*
 * Comissões por item (desktop: Gerenciador de comissão > "Comissões dos produtos/serviços" e "... s/Pedido"), um modal
 * com as abas Produtos e Serviços. GET /comissao_gerenciador/:id/itens traz os itens, a origem (faturamento ou pedido,
 * pela própria comissão), os limites, as comissões a pagar que mudam e a diferença de hoje; PUT grava (072.03 + 072.04).
 * Edição manual do % ou do valor de cada item, sem recalcular pela regra. A API confere tudo de novo (limites, pagamento
 * gerado, comissões afetadas).
 *
 *   abrirItens(codigo, { aoConcluir, subtitulo })
 */

const r2 = (v) => Math.round((Number(v) || 0) * 100) / 100;
const lerNumero = (texto) => {
    let t = String(texto ?? "").trim().replace(/\s|R\$|%/g, "");
    if (!t) return NaN;
    if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
    return Number(t);
};
const numeroBr = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function janela(subtitulo) {
    $("#modal-comissao-itens").remove();
    $("body").append(`
        <div class="modal fade" id="modal-comissao-itens" tabindex="-1" role="dialog" aria-labelledby="titulo_comissao_itens" aria-hidden="true">
            <div class="modal-dialog modal-xl modal-dialog-scrollable" role="document">
                <div class="modal-content">
                    <div class="modal-header">
                        <div><h5 class="modal-title" id="titulo_comissao_itens">Comissões por item</h5><div class="grid-subtitulo">${subtitulo || ""}</div></div>
                        <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
                    </div>
                    <style>#modal-comissao-itens .it-col-pct{width:7.5rem}#modal-comissao-itens .it-col-valor{width:9rem}
                        @media (max-width:575.98px){#modal-comissao-itens .it-col-pct{width:5rem}#modal-comissao-itens .it-col-valor{width:6.5rem}#modal-comissao-itens td,#modal-comissao-itens th{padding-left:.3rem;padding-right:.3rem}}</style>
                    <div class="modal-body"><div class="text-muted"><span class="spinner-border spinner-border-sm mr-2"></span>Carregando…</div></div>
                    <div class="modal-footer">
                        <button type="button" class="btn btn-light border" data-dismiss="modal">Fechar</button>
                        <button type="button" class="btn btn-primary btn-gravar-itens d-none"><i class="fas fa-check mr-1"></i>Gravar itens</button>
                    </div>
                </div>
            </div>
        </div>`);
    const $m = $("#modal-comissao-itens");
    $m.on("hidden.bs.modal", () => $m.remove()).modal("show");
    return $m;
}

/** Linha do item: descrição (com tipo, código, pedido, quantidade e total), base, % e comissão (editáveis). */
function linhaItem(i, d, editar) {
    const detalhe = [
        i.codigo ? `código ${escapar(i.codigo)}` : "", `item ${escapar(i.sequencia)}`, i.pedido ? `pedido ${escapar(i.pedido)}` : "",
        i.quantidade !== null && i.quantidade !== undefined ? `qtd. ${qtd(i.quantidade)}` : "",
        d.total_visivel && i.total !== null ? `total ${moeda(i.total)}` : "",
        i.linhas > 1 ? `${i.linhas} lançamentos` : "",
    ].filter(Boolean).join(" · ");
    const campo = (classe, valor, rotulo) => (editar
        ? `<input type="text" inputmode="decimal" class="form-control form-control-sm text-right ${classe}" value="${numeroBr(valor)}" aria-label="${rotulo}">`
        : `<span class="grid-numero">${numeroBr(valor)}</span>`);
    return `<tr data-chave="${escapar(i.chave)}" data-base="${i.base}">
        <td><span class="grid-titulo">${escapar(i.descricao || `${i.tipo_texto} ${i.sequencia}`)}</span><div class="grid-subtitulo">${detalhe}<span class="d-sm-none"> · base ${moeda(i.base)}</span></div></td>
        <td class="text-right grid-numero text-nowrap d-none d-sm-table-cell">${moeda(i.base)}</td>
        <td class="it-col-pct">${campo("it-pct", i.percentual, `% de ${escapar(i.descricao || i.chave)}`)}</td>
        <td class="it-col-valor">${campo("it-valor", i.comissao, `Comissão de ${escapar(i.descricao || i.chave)}`)}</td>
    </tr>`;
}

function painelAba(id, itens, limite, d, editar, ativo) {
    const vazio = `<p class="text-muted mb-0">Nenhum ${id === "produtos" ? "produto" : "serviço"} nesta comissão.</p>`;
    const teto = d.limitar && limite.outros
        ? `Máximo disponível: <b>${moeda(limite.teto)}</b> (base ${moeda(limite.base)} menos ${moeda(limite.outros)} dos outros vendedores)`
        : `Máximo: <b>${moeda(limite.teto)}</b> (base dos itens)`;
    return `<div class="tab-pane fade ${ativo ? "show active" : ""}" id="it_aba_${id}" role="tabpanel" aria-labelledby="it_tab_${id}" data-tipo="${id}" data-teto="${limite.teto}">
        ${itens.length ? `<div class="table-responsive"><table class="table table-sm grid-padrao mb-2">
            <thead><tr><th>Item</th><th class="text-right d-none d-sm-table-cell">Base</th><th class="text-right">%</th><th class="text-right">Comissão (R$)</th></tr></thead>
            <tbody>${itens.map((i) => linhaItem(i, d, editar)).join("")}</tbody>
            <tfoot><tr><th>Total<span class="d-sm-none font-weight-normal small"> · base ${moeda(limite.base)}</span></th><th class="text-right grid-numero d-none d-sm-table-cell">${moeda(limite.base)}</th><th class="text-right grid-numero it-tot-pct"></th><th class="text-right grid-numero it-tot-valor"></th></tr></tfoot>
        </table></div>
        <p class="ajuda mt-0 mb-0">${teto}.</p>
        <div class="campo-alerta text-danger small d-none it-alerta" role="alert"></div>` : vazio}
    </div>`;
}

/** Totais de cada aba e o alerta do limite (o mesmo cálculo que a API confere). */
function atualizarTotais($m) {
    let ok = true;
    $m.find(".tab-pane[data-tipo]").each(function () {
        const $aba = $(this);
        let base = 0;
        let valor = 0;
        $aba.find("tbody tr").each(function () {
            base += Number($(this).data("base")) || 0;
            const $v = $(this).find(".it-valor");
            valor += $v.length ? (lerNumero($v.val()) || 0) : lerNumero($(this).find("td:last").text());
        });
        const teto = Number($aba.data("teto")) || 0;
        $aba.find(".it-tot-valor").text(moeda(r2(valor)));
        $aba.find(".it-tot-pct").text(base ? `${numeroBr(valor * 100 / base)}%` : "");
        const passou = $aba.find("tbody tr").length && r2(valor) > r2(teto) + 0.005;
        $aba.find(".it-alerta").toggleClass("d-none", !passou).text(passou ? `O total (${moeda(r2(valor))}) passa do máximo disponível (${moeda(teto)}).` : "");
        if (passou) ok = false;
    });
    return ok;
}

export async function abrirItens(codigo, { aoConcluir, subtitulo } = {}) {
    const aviso = avisoPermissao("itens");
    if (aviso) return Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#758da6", confirmButtonText: "Entendi" });
    const $m = janela(subtitulo || `Comissão ${escapar(codigo)}`);
    const r = await api_requisicao("GET", `/comissao_gerenciador/${encodeURIComponent(codigo)}/itens`);
    if (!r.ok) {
        $m.find(".modal-body").html(`<div class="alert alert-warning mb-0">${r.mensagem || "Não foi possível carregar os itens agora. Tente novamente; se continuar, avise o suporte."}</div>`);
        return undefined;
    }
    const d = r.dados;
    const avisoGravar = avisoPermissao("itens_gravar");
    const editar = d.editavel && d.pode_alterar !== false;
    const temItens = d.produtos.length || d.servicos.length;
    const outras = d.alvos.filter((c) => Number(c.codigo) !== Number(d.codigo));
    const origem = d.origem === "pedido"
        ? `<span class="badge badge-info">Sobre o pedido ${d.pedidos.map(escapar).join(", ")}</span> A alteração vale para o item do pedido em todas as notas dele.`
        : `<span class="badge badge-light border">Sobre o faturamento</span>${d.modo === "nota" && d.alvos.length > 1 ? " A comissão das parcelas desta nota é refeita na proporção da base de cada uma." : ""}`;
    const afetadas = outras.length ? `<div class="alert alert-info small">
            <b>Também ${outras.length === 1 ? "muda a comissão" : `mudam ${outras.length} comissões`}:</b>
            <ul class="mb-0 pl-3">${outras.map((c) => `<li>Comissão ${escapar(c.codigo)} · ${escapar(c.faturamento)}${c.parcela ? ` · parcela ${escapar(c.parcela)}` : ""} · hoje ${moeda(c.comissao)}</li>`).join("")}</ul>
        </div>` : "";
    const diferenca = d.diferenca && editar ? `<div class="alert alert-warning small">
            A comissão de hoje (${moeda(d.diferenca.comissao_atual)}) é diferente da soma dos itens (${moeda(d.diferenca.soma_itens)}).
            <div class="custom-control custom-checkbox mt-1">
                <input type="checkbox" class="custom-control-input" id="it_confirmar_diferenca">
                <label class="custom-control-label" for="it_confirmar_diferenca">Confirmo que a comissão passa a ser a soma dos itens</label>
            </div>
        </div>` : "";
    const motivo = !d.editavel && d.motivo ? `<div class="alert alert-secondary small"><i class="fas fa-info-circle mr-1"></i>${escapar(d.motivo)}</div>` : "";
    $m.find(".modal-body").html(`
        <p class="mb-2 small">${origem}${d.devolucao ? ' <span class="badge badge-danger">Devolução</span> Os itens ficam positivos; a comissão a pagar fica negativa.' : ""}</p>
        ${motivo}${afetadas}${diferenca}
        ${temItens ? `<ul class="nav nav-tabs mb-2" role="tablist">
            <li class="nav-item"><a class="nav-link ${d.produtos.length || !d.servicos.length ? "active" : ""}" id="it_tab_produtos" data-toggle="tab" href="#it_aba_produtos" role="tab" aria-controls="it_aba_produtos">Produtos <span class="badge badge-light border">${d.produtos.length}</span></a></li>
            <li class="nav-item"><a class="nav-link ${!d.produtos.length && d.servicos.length ? "active" : ""}" id="it_tab_servicos" data-toggle="tab" href="#it_aba_servicos" role="tab" aria-controls="it_aba_servicos">Serviços <span class="badge badge-light border">${d.servicos.length}</span></a></li>
        </ul>
        <div class="tab-content">
            ${painelAba("produtos", d.produtos, d.limites.produtos, d, editar, d.produtos.length || !d.servicos.length)}
            ${painelAba("servicos", d.servicos, d.limites.servicos, d, editar, !d.produtos.length && d.servicos.length)}
        </div>
        ${editar ? '<p class="ajuda mb-0">Informe o % ou o valor de cada item (um recalcula o outro). Os valores não são recalculados pela regra de comissão. O % vai até 100 e o valor até a base do item.</p>' : ""}` : ""}`);
    atualizarTotais($m);
    if (editar) {
        $m.find(".btn-gravar-itens").removeClass("d-none");
        if (avisoGravar) $m.find(".btn-gravar-itens").attr("data-sem-permissao", avisoGravar);
    }

    // % ↔ valor
    $m.on("input", ".it-pct", function () {
        const $tr = $(this).closest("tr");
        const pct = lerNumero(this.value);
        if (Number.isFinite(pct)) $tr.find(".it-valor").val(numeroBr(r2(Number($tr.data("base")) * pct / 100)));
        atualizarTotais($m);
    });
    $m.on("input", ".it-valor", function () {
        const $tr = $(this).closest("tr");
        const v = lerNumero(this.value);
        const b = Number($tr.data("base"));
        if (Number.isFinite(v) && b) $tr.find(".it-pct").val(numeroBr(v * 100 / b));
        atualizarTotais($m);
    });
    $m.on("blur", ".it-pct, .it-valor", function () {
        const v = lerNumero(this.value);
        if (Number.isFinite(v)) this.value = numeroBr(v);
    });

    $m.on("click", ".btn-gravar-itens:not([data-sem-permissao])", async function () {
        const pendentes = [];
        const itens = [];
        $m.find("tbody tr[data-chave]").each(function () {
            const $tr = $(this);
            const v = lerNumero($tr.find(".it-valor").val());
            const pct = lerNumero($tr.find(".it-pct").val());
            const nome = $tr.find(".grid-titulo").text();
            if (!Number.isFinite(v) || v < 0) pendentes.push([`${nome}: informe o valor da comissão.`, $tr.find(".it-valor")]);
            else if (v > Number($tr.data("base")) + 0.005) pendentes.push([`${nome}: a comissão não pode passar da base do item.`, $tr.find(".it-valor")]);
            else if (Number.isFinite(pct) && pct > 100.005) pendentes.push([`${nome}: o % deve ficar entre 0 e 100.`, $tr.find(".it-pct")]);
            else itens.push({ chave: String($tr.data("chave")), comissao: r2(v) });
        });
        if (!atualizarTotais($m)) pendentes.push(["O total de comissão de alguma aba passa do máximo disponível.", null]);
        if (d.diferenca && !$m.find("#it_confirmar_diferenca").is(":checked")) pendentes.push(["Confirme que a comissão passa a ser a soma dos itens.", $m.find("#it_confirmar_diferenca")]);
        if (pendentes.length) {
            await Swal.fire({ icon: "warning", title: "Revise os itens", html: `<ul class="text-left small mb-0">${pendentes.map(([t]) => `<li>${escapar(t)}</li>`).join("")}</ul>` });
            const foco = pendentes.find(([, $c]) => $c && $c.length);
            if (foco) {
                const aba = foco[1].closest(".tab-pane").attr("id");
                if (aba) $m.find(`a[href="#${aba}"]`).tab("show");
                foco[1].trigger("focus");
            }
            return undefined;
        }
        if (outras.length) {
            const c = await Swal.fire({
                icon: "question", title: "Gravar os itens?",
                html: `A alteração também muda ${outras.length === 1 ? "a comissão" : `${outras.length} comissões`} de ${outras.length === 1 ? "outra nota ou parcela" : "outras notas ou parcelas"} (listadas na janela).`,
                showCancelButton: true, confirmButtonText: "Gravar", cancelButtonText: "Voltar", confirmButtonColor: "#375265",
            });
            if (!c.isConfirmed) return undefined;
        }
        const $b = $(this).prop("disabled", true);
        const g = await api_requisicao("PUT", `/comissao_gerenciador/${encodeURIComponent(codigo)}/itens`, {
            itens, confirmar: d.alvos.map((c) => c.codigo), confirmar_diferenca: $m.find("#it_confirmar_diferenca").is(":checked"),
        });
        $b.prop("disabled", false);
        if (!g.ok) {
            if (g.status === 403) return avisarErroApi(g, "Não foi possível gravar os itens");
            const erros = g.dados && Array.isArray(g.dados.erros) ? g.dados.erros : [];
            return Swal.fire({
                icon: "warning", title: "Não foi possível gravar os itens",
                html: erros.length > 1 ? `<ul class="text-left small mb-0">${erros.map((e) => `<li>${escapar(e)}</li>`).join("")}</ul>` : String(g.mensagem || "Tente novamente.").split("<br>").map(escapar).join("<br>"),
            });
        }
        $m.modal("hide");
        toastr["success"](g.dados.message || "Itens gravados.");
        if (aoConcluir) aoConcluir();
        return undefined;
    });
    $m.find(".it-valor:first").trigger("focus");
    return undefined;
}
