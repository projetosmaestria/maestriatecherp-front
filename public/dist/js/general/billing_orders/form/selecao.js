import { escapar, dataBr } from "../../../helpers/acoes_registro.js";

/*
 * Grade de contratos/pedidos (ou de parcelas recebidas, na ordem de recebimentos) do cadastro da ordem, como a grade do
 * TCad_OrdemFaturPed: caixa para marcar, desconto da ordem editável só no pedido com separação "I" (limitado ao total
 * sem descontos; acima volta ao valor anterior) e o valor a faturar. A seleção fica guardada entre uma busca e outra.
 */

const num = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const r2 = (v) => Math.round((Number(v) || 0) * 100) / 100;
const lerNumero = (texto) => r2(String(texto ?? "").trim().replace(/\./g, "").replace(",", "."));

const estado = { recebimentos: false, travado: false, exibidos: [], selecionados: new Map(), aoMudar: () => {} };
const chave = (p) => String(estado.recebimentos ? p.parcela : p.codigo);
// Devolução (tipo 5) entra negativa no total, como o desktop
const sinal = (p) => (p.devolucao ? -1 : 1);
const aFaturar = (p, desconto) => (estado.recebimentos ? r2(p.valor_pago) : r2(p.total_sem_desconto - desconto) * sinal(p));

const COLUNAS = {
    pedidos: ["Pedido", "Data", "Cliente", "Situação", "Nota", '<span class="d-block text-right">Total s/ desc.</span>', '<span class="d-block text-right">Desconto</span>', '<span class="d-block text-right">A faturar</span>'],
    recebimentos: ["Pedido", "Documento", "Pagamento", "Cliente", '<span class="d-block text-right">Valor</span>', '<span class="d-block text-right">Acréscimo</span>', '<span class="d-block text-right">Desconto</span>', '<span class="d-block text-right">Pago</span>'],
};

function desenharCabecalho() {
    const colunas = COLUNAS[estado.recebimentos ? "recebimentos" : "pedidos"];
    $("#cabecalho_selecao").html(`<tr>
        <th style="width:2.5rem"><div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input" id="marcar_todos"><label class="custom-control-label" for="marcar_todos"><span class="sr-only">Marcar todos</span></label></div></th>
        ${colunas.map((c) => `<th>${c}</th>`).join("")}</tr>`);
}

function sinais(p) {
    return [
        p.garantia === "S" ? '<span class="badge badge-warning" title="Pedido com garantia, cortesia ou contrato">G/C</span>' : "",
        p.devolucao ? '<span class="badge badge-danger" title="Devolução: só entra agrupando por cliente">Devolução</span>' : "",
        p.pronta_entrega === "S" ? '<span class="badge badge-light border" title="Pronta-entrega">PE</span>' : "",
    ].filter(Boolean).join(" ");
}

function linha(p) {
    const k = chave(p);
    const sel = estado.selecionados.get(k);
    const desconto = sel ? sel.desconto : p.desconto;
    const caixa = `<td><div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input marca-linha" id="sel_${k}" data-chave="${k}" ${sel ? "checked" : ""}><label class="custom-control-label" for="sel_${k}"><span class="sr-only">Selecionar ${escapar(p.codigo)}</span></label></div></td>`;
    const classes = [`ped-${escapar(p.situacao)}`, p.garantia === "S" ? "ped-garantia" : ""].join(" ");
    if (estado.recebimentos) {
        return `<tr class="${classes}">${caixa}<td class="grid-numero">${escapar(p.codigo)}</td><td>${escapar(p.documento)}</td><td class="text-nowrap">${dataBr(p.data)}</td>
            <td>${escapar(p.cliente)} - ${escapar(p.cliente_nome)}</td><td class="text-right grid-numero">${num(p.valor_titulo)}</td><td class="text-right grid-numero">${num(p.acrescimo_titulo)}</td>
            <td class="text-right grid-numero">${num(p.desconto_titulo)}</td><td class="text-right grid-numero">${num(p.valor_pago)}</td></tr>`;
    }
    const campoDesconto = p.desconto_editavel
        ? `<input type="text" inputmode="decimal" class="form-control form-control-sm desconto-ordem" data-chave="${k}" value="${num(desconto)}" aria-label="Desconto da ordem no pedido ${escapar(p.codigo)}">`
        : `<span class="grid-numero" title="Desconto do pedido (só o pedido com separação &quot;I&quot; aceita desconto da ordem)">${num(desconto)}</span>`;
    const detalhe = [p.id_interna, p.serie_pedido && `série ${p.serie_pedido}`].filter(Boolean).map(escapar).join(" · ");
    return `<tr class="${classes}">${caixa}<td class="text-nowrap"><span class="grid-numero">${escapar(p.codigo)}</span> ${sinais(p)}${detalhe ? `<div class="small text-muted">${detalhe}</div>` : ""}</td><td class="text-nowrap">${dataBr(p.data)}</td>
        <td>${escapar(p.cliente)} - ${escapar(p.cliente_nome)}</td><td class="small">${escapar(p.situacao_nome)}</td><td class="small text-nowrap">${escapar(p.faturamento)}</td>
        <td class="text-right grid-numero">${num(p.total_sem_desconto)}</td><td class="text-right">${campoDesconto}</td><td class="text-right grid-numero" data-a-faturar="${k}">${num(aFaturar(p, desconto))}</td></tr>`;
}

// Os selecionados que não vieram na última busca continuam no topo
const listaAtual = () => {
    const exibidas = new Set(estado.exibidos.map(chave));
    return [...[...estado.selecionados.values()].map((s) => s.linha).filter((p) => !exibidas.has(chave(p))), ...estado.exibidos];
};

function totalizar() {
    const lista = listaAtual();
    const sel = [...estado.selecionados.values()];
    const soma = sel.reduce((s, x) => s + aFaturar(x.linha, x.desconto), 0);
    const clientes = new Set(sel.map((x) => x.linha.cliente)).size;
    $("#totais_selecao").html(`<span>Exibidos: <b>${lista.length}</b></span><span>Selecionados: <b>${sel.length}</b>${sel.length ? ` · ${clientes} cliente(s)` : ""}</span><span>Total a faturar: <b>R$ ${num(soma)}</b></span>`);
    $("#marcar_todos").prop("checked", lista.length > 0 && lista.every((p) => estado.selecionados.has(chave(p))));
}

function desenhar() {
    const lista = listaAtual();
    const colunas = COLUNAS[estado.recebimentos ? "recebimentos" : "pedidos"].length + 1;
    $("#lista_selecao").html(lista.length ? lista.map(linha).join("")
        : `<tr><td colspan="${colunas}" class="text-muted small">${estado.travado ? "A ordem não tem itens." : 'Nenhum item. Escolha o tipo, os filtros e clique em "Buscar".'}</td></tr>`);
    totalizar();
}

/** Troca entre pedidos e parcelas recebidas (limpa a seleção). */
export function definirModo(recebimentos) {
    if (estado.recebimentos !== recebimentos) estado.selecionados.clear();
    estado.recebimentos = recebimentos;
    estado.exibidos = [];
    desenharCabecalho();
    desenhar();
}

/** Mostra o resultado de uma busca; `marcados` = itens que já vêm selecionados (pedidos da ordem, na alteração). */
export function mostrar(lista, marcados = []) {
    estado.exibidos = lista;
    marcados.forEach((p) => estado.selecionados.set(chave(p), { linha: p, desconto: r2(p.desconto) }));
    desenhar();
}

export const quantidadeSelecionada = () => estado.selecionados.size;
export const temDevolucaoSelecionada = () => [...estado.selecionados.values()].some((s) => s.linha.devolucao);

/** Parte do corpo da gravação: { pedidos } ou { parcelas }. */
export function coletarSelecao() {
    const sel = [...estado.selecionados.values()];
    return estado.recebimentos
        ? { parcelas: sel.map((s) => s.linha.parcela) }
        : { pedidos: sel.map((s) => ({ codigo: s.linha.codigo, desconto: s.desconto })) };
}

/** Liga os eventos da grade. travado = alteração (só os itens da ordem, sem busca). aoMudar() avisa a tela. */
export function iniciarSelecao({ recebimentos = false, travado = false, aoMudar = () => {} } = {}) {
    estado.travado = travado;
    estado.aoMudar = aoMudar;
    definirModo(recebimentos);
    $("#tabela_selecao").on("change", ".marca-linha", function () {
        const k = String($(this).data("chave"));
        const p = listaAtual().find((x) => chave(x) === k);
        if ($(this).is(":checked") && p) estado.selecionados.set(k, { linha: p, desconto: r2(p.desconto) });
        else estado.selecionados.delete(k);
        totalizar();
        estado.aoMudar();
    });
    $("#tabela_selecao").on("change", "#marcar_todos", async function () {
        const marcar = $(this).is(":checked");
        const lista = listaAtual();
        if (marcar && lista.length > 50) {
            const ok = await Swal.fire({ icon: "question", title: "Selecionar todos", text: `Marcar os ${lista.length} itens exibidos?`, showCancelButton: true, confirmButtonText: "Marcar", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f" });
            if (!ok.isConfirmed) { $(this).prop("checked", false); return; }
        }
        lista.forEach((p) => (marcar ? (!estado.selecionados.has(chave(p)) && estado.selecionados.set(chave(p), { linha: p, desconto: r2(p.desconto) })) : estado.selecionados.delete(chave(p))));
        desenhar();
        estado.aoMudar();
    });
    // Desconto da ordem: entre 0 e o total sem descontos; acima volta ao valor anterior (como a grade do desktop)
    $("#tabela_selecao").on("change", ".desconto-ordem", function () {
        const k = String($(this).data("chave"));
        const p = listaAtual().find((x) => chave(x) === k);
        if (!p) return;
        const atual = estado.selecionados.get(k);
        const anterior = atual ? atual.desconto : r2(p.desconto);
        let novo = Math.max(lerNumero($(this).val()), 0);
        if (novo > r2(p.total_sem_desconto)) {
            toastr["warning"](`O desconto não pode passar do total do pedido (R$ ${num(p.total_sem_desconto)}).`);
            novo = anterior;
        }
        p.desconto = novo;
        if (atual) atual.desconto = novo;
        $(this).val(num(novo));
        $(`[data-a-faturar="${k}"]`).text(num(aFaturar(p, novo)));
        totalizar();
        estado.aoMudar();
    });
}
