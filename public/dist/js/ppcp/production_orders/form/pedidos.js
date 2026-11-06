import { estado, marcarAlterado, escapar, lerNumero, arred, fmtQtd } from "./estado.js";
import { buscarPedido, nomeSituacao } from "./buscas.js";

/*
 * Pedidos de venda / ordens de serviço da ordem (ped_prod), como a aba "Contratos/Pedidos de venda" do desktop: o pedido
 * precisa ter o produto, estar aprovado, faturado ou com baixa manual (ordem de serviço: em andamento) e ser da mesma
 * empresa da ordem. Escolhe os itens com a quantidade de cada um nesta ordem; quanto do item já está em outras ordens é
 * só informação. Se a soma passar da quantidade a produzir, oferece aumentar a ordem (como o desktop).
 */

const soma = () => arred(estado.pedidos.reduce((s, p) => s + (Number(p.quantidade) || 0), 0));

export function desenharPedidos() {
    const lista = estado.pedidos;
    $("#resumo_pedidos").text(lista.length ? `(${lista.length} item${lista.length > 1 ? "ns" : ""}, ${fmtQtd(soma())})` : "");
    if (!lista.length) { $("#lista_pedidos").html('<p class="text-muted mb-0">Nenhum pedido vinculado.</p>'); return; }
    $("#lista_pedidos").html(`<div class="table-responsive"><table class="table table-sm grid-padrao mb-0"><thead><tr>
        <th>Pedido</th><th>Cliente</th><th>Item</th><th class="text-right">Nesta ordem</th><th></th></tr></thead><tbody>
        ${lista.map((p, i) => `<tr>
            <td><div class="grid-titulo">${String(p.tipo) === "3" ? "OS" : "Pedido"} ${escapar(p.numero || p.pedido)}</div><div class="grid-subtitulo">${escapar(nomeSituacao(p.situacao))}${p.numero ? ` · cód. ${escapar(p.pedido)}` : ""}</div></td>
            <td>${escapar(p.cliente || "—")}</td>
            <td><div>${p.item ? `Item ${escapar(p.item)}` : '<span class="text-muted">sem item</span>'}${p.quantidade_item ? ` · ${fmtQtd(p.quantidade_item)} no pedido` : ""}</div>
                <div class="grid-subtitulo">${[p.ambiente ? `Ambiente ${p.ambiente}` : "", p.contato ? `Contato ${p.contato}` : "", p.em_outras_ops ? `${fmtQtd(p.em_outras_ops)} já em outras ordens` : ""].filter(Boolean).map(escapar).join(" · ")}</div></td>
            <td class="text-right" style="min-width:7rem"><input type="text" class="form-control form-control-sm text-right ped-qtd" data-indice="${i}" inputmode="decimal" value="${p.quantidade === null ? "" : escapar(fmtQtd(p.quantidade, 7))}"${estado.encerrada ? " disabled" : ""}></td>
            <td class="text-right">${estado.encerrada ? "" : `<button type="button" class="btn btn-sm btn-outline-danger btn-remover-ped" data-indice="${i}" title="Tirar o item desta ordem"><i class="fas fa-trash-alt"></i></button>`}</td>
        </tr>`).join("")}</tbody></table></div>`);
}

export function definirPedidos(lista) {
    estado.pedidos = (lista || []).map((p) => ({ ...p }));
    desenharPedidos();
}

/** A soma dos pedidos passou da quantidade a produzir: oferece aumentar a ordem. Devolve true se ficou dentro. */
async function conferirSoma(aoAumentar) {
    const q = lerNumero($("#quantidade").val());
    const total = soma();
    if (!(q > 0) || total <= q) return true;
    const r = await Swal.fire({
        icon: "question", title: "Aumentar a quantidade da ordem?",
        html: `A quantidade dos pedidos (<b>${fmtQtd(total)}</b>) é maior que a quantidade a produzir (<b>${fmtQtd(q)}</b>). Deseja aumentar a ordem para ${fmtQtd(total)}?`,
        showCancelButton: true, confirmButtonText: "Aumentar", cancelButtonText: "Não",
    });
    if (r.isConfirmed) aoAumentar(total);
    return r.isConfirmed;
}

/** Itens do produto no pedido escolhido, com a quantidade nesta ordem (sugerida: o que falta do item, até a ordem). */
async function escolherItens(ped, aoAumentar) {
    const restanteOrdem = Math.max(0, (lerNumero($("#quantidade").val()) || 0) - soma());
    const linhas = ped.itens.map((it, i) => {
        const livre = Math.max(0, arred(Number(it.quantidade) - Number(it.em_outras_ops || 0)));
        const sugestao = arred(Math.min(livre || Number(it.quantidade), restanteOrdem || livre || Number(it.quantidade)));
        const jaTem = estado.pedidos.some((p) => Number(p.pedido) === Number(ped.pedido) && Number(p.item) === Number(it.sequencia));
        return `<tr><td><input type="checkbox" class="it-marca" data-i="${i}" ${jaTem ? "disabled" : "checked"} aria-label="Incluir o item ${it.sequencia}"></td>
            <td><div class="grid-titulo">Item ${it.sequencia}</div><div class="grid-subtitulo">${[it.ambiente ? `Ambiente ${it.ambiente}` : "", it.contato ? `Contato ${it.contato}` : ""].filter(Boolean).map(escapar).join(" · ") || "&nbsp;"}</div></td>
            <td class="text-right grid-numero">${fmtQtd(it.quantidade)}</td>
            <td class="text-right grid-numero">${Number(it.em_outras_ops) ? `${fmtQtd(it.em_outras_ops)} <small class="text-muted">(${it.ops} ordem${it.ops > 1 ? "s" : ""})</small>` : "—"}</td>
            <td style="min-width:7rem">${jaTem ? '<span class="small text-muted">já incluído</span>' : `<input type="text" class="form-control form-control-sm text-right it-qtd" data-i="${i}" inputmode="decimal" value="${fmtQtd(sugestao || it.quantidade, 7)}">`}</td></tr>`;
    }).join("");
    const r = await Swal.fire({
        title: `${String(ped.tipo) === "3" ? "Ordem de serviço" : "Pedido"} ${escapar(ped.numero || ped.pedido)}`,
        html: `<p class="small text-left mb-2">${escapar(ped.cliente || "")} · ${escapar(nomeSituacao(ped.situacao))}. Marque os itens desta ordem e a quantidade de cada um. "Em outras ordens" é só informação.</p>
            <div class="table-responsive"><table class="table table-sm mb-0 text-left"><thead><tr><th></th><th>Item</th><th class="text-right">No pedido</th><th class="text-right">Em outras ordens</th><th>Nesta ordem</th></tr></thead><tbody>${linhas}</tbody></table></div>`,
        width: 760, showCancelButton: true, confirmButtonText: "Incluir", cancelButtonText: "Cancelar", focusConfirm: false,
        preConfirm: () => {
            const marcados = [];
            document.querySelectorAll(".swal2-container .it-marca:checked").forEach((el) => {
                const i = Number(el.dataset.i);
                const q = lerNumero(document.querySelector(`.swal2-container .it-qtd[data-i="${i}"]`).value);
                marcados.push({ i, q });
            });
            if (!marcados.length) { Swal.showValidationMessage("Marque ao menos um item."); return false; }
            if (marcados.some((m) => !(m.q > 0))) { Swal.showValidationMessage("Informe a quantidade de cada item marcado (maior que zero)."); return false; }
            return marcados;
        },
    });
    if (!r.isConfirmed) return;
    r.value.forEach(({ i, q }) => {
        const it = ped.itens[i];
        estado.pedidos.push({
            pedido: ped.pedido, numero: ped.numero, tipo: ped.tipo, situacao: ped.situacao, cliente: ped.cliente, item: Number(it.sequencia), quantidade: arred(q),
            quantidade_item: Number(it.quantidade), ambiente: it.ambiente || "", contato: it.contato || "", em_outras_ops: Number(it.em_outras_ops) || 0,
        });
    });
    marcarAlterado();
    desenharPedidos();
    await conferirSoma(aoAumentar);
}

export function ligarPedidos({ aoAumentar, filialAtual }) {
    $("#btn_incluir_pedido").on("click", () => {
        if (!estado.produto) { Swal.fire({ icon: "info", title: "Escolha o produto primeiro" }); return; }
        buscarPedido({ produto: estado.produto.codigo, filial: filialAtual(), codigo: estado.modo === "edit" ? estado.id : "" }, (p) => escolherItens(p, aoAumentar));
    });
    $("#lista_pedidos").on("change", ".ped-qtd", async function () {
        const i = Number($(this).data("indice"));
        const q = lerNumero($(this).val());
        estado.pedidos[i].quantidade = q > 0 ? arred(q) : null;
        $(this).toggleClass("is-invalid", !(q > 0) && !!estado.pedidos[i].item);
        marcarAlterado();
        desenharPedidos();
        await conferirSoma(aoAumentar);
    });
    $("#lista_pedidos").on("click", ".btn-remover-ped", function () {
        estado.pedidos.splice(Number($(this).data("indice")), 1);
        marcarAlterado();
        desenharPedidos();
    });
}

export const somaPedidos = soma;
export const pedidosParaEnvio = () => estado.pedidos.map((p) => ({ pedido: p.pedido, item: p.item || null, quantidade: p.quantidade }));
