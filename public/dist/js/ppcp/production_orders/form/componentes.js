import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { estado, marcarAlterado, escapar, lerNumero, arred, fmtQtd, fmtMoeda, travado } from "./estado.js";
import { buscarProduto, buscarSetor, textos } from "./buscas.js";

/*
 * Componentes da ordem (empenho, ajuste_empenho): estrutura do produto × quantidade, com o setor de onde saem no
 * encerramento (o do roteiro por padrão), saldo no setor (só informação: criar a ordem não mexe no estoque), custo
 * médio (só leitura) e total. Incluir, remover, quantidade, setor e "Setor para todos" (o "Replicar setor" do desktop).
 * Com apontamento, separação ou encerramento parcial, fica só leitura (a API recusa a mudança com 409).
 */

/** Atualiza descrição, unidade, saldo e custo pela API (GET /ordens_producao/componentes_info). */
async function completar(lista) {
    if (!lista.length) return;
    const itens = lista.map((c) => `${c.produto}:${c.setor || 0}:${c.quantidade || 0}`).join(",");
    const r = await api_requisicao("GET", `/ordens_producao/componentes_info?itens=${encodeURIComponent(itens)}`);
    if (!r.ok || !r.dados || !Array.isArray(r.dados.data)) return;
    r.dados.data.forEach((info) => {
        const c = lista.find((x) => Number(x.produto) === Number(info.produto));
        if (c) Object.assign(c, { descricao: info.descricao, referencia: info.referencia, unidade: info.unidade, setor_nome: info.setor_nome, saldo: info.saldo, custo: info.custo });
    });
}

const insuficiente = (c) => Number(c.setor) > 0 && c.saldo !== undefined && c.saldo !== null && Number(c.saldo) < Number(c.quantidade);

function linha(c, i) {
    const so = travado();
    const total = arred((Number(c.custo) || 0) * (Number(c.quantidade) || 0), 2);
    return `<div class="comp${insuficiente(c) ? " insuficiente" : ""}" data-indice="${i}">
        <div>
            <div class="grid-titulo">${escapar(c.descricao || `Produto ${c.produto}`)}</div>
            <div class="grid-subtitulo">Cód. ${escapar(c.produto)}${c.referencia ? ` · Ref. ${escapar(c.referencia)}` : ""} · custo médio ${fmtMoeda(c.custo)} · total ${fmtMoeda(total)}</div>
        </div>
        <div class="form-group">
            <label class="sr-only" for="comp_${i}_qtd">Quantidade</label>
            <div class="input-group input-group-sm">
                <input type="text" class="form-control text-right comp-qtd" id="comp_${i}_qtd" data-indice="${i}" inputmode="decimal" value="${escapar(fmtQtd(c.quantidade, 7))}"${so ? " disabled" : ""}>
                <div class="input-group-append"><span class="input-group-text">${escapar(c.unidade || "")}</span></div>
            </div>
        </div>
        <div class="form-group comp-setor">
            <label class="sr-only" for="comp_${i}_setor">Setor</label>
            <div class="input-group input-group-sm">
                <input type="text" class="form-control campo-busca-comp" id="comp_${i}_setor" data-indice="${i}" readonly value="${c.setor ? escapar(textos.simples({ codigo: c.setor, nome: c.setor_nome || "" })) : ""}" placeholder="Setor (obrigatório)"${so ? " disabled" : ""}>
                ${so ? "" : `<div class="input-group-append"><button type="button" class="btn btn-outline-secondary btn-setor-comp" data-indice="${i}" title="Escolher o setor"><i class="fas fa-search"></i></button></div>`}
            </div>
        </div>
        <div class="small text-right ${insuficiente(c) ? "text-warning font-weight-bold" : "text-muted"}" title="Saldo de estoque no setor (informação)">
            ${c.setor && c.saldo !== undefined && c.saldo !== null ? `${insuficiente(c) ? '<i class="fas fa-exclamation-triangle mr-1"></i>' : ""}Saldo ${fmtQtd(c.saldo)}` : "—"}
        </div>
        <div class="text-right">${so ? "" : `<button type="button" class="btn btn-sm btn-outline-danger btn-remover-comp" data-indice="${i}" title="Remover componente"><i class="fas fa-trash-alt"></i></button>`}</div>
    </div>`;
}

export function desenharComponentes() {
    const lista = estado.componentes;
    const cabecalho = '<div class="comp cabecalho"><div>Componente</div><div class="text-right">Quantidade</div><div>Setor</div><div class="text-right">Saldo no setor</div><div></div></div>';
    $("#lista_componentes").html(lista.length
        ? `<div class="componentes-op">${cabecalho}${lista.map(linha).join("")}</div>`
        : '<p class="text-muted mb-0">Nenhum componente. Escolha o produto (a estrutura dele entra aqui) ou use "Incluir componente".</p>');
    const total = lista.reduce((s, c) => s + (Number(c.custo) || 0) * (Number(c.quantidade) || 0), 0);
    const faltam = lista.filter(insuficiente).length;
    $("#resumo_componentes").text(lista.length ? `· ${lista.length} componente${lista.length > 1 ? "s" : ""} · ${fmtMoeda(total)}${faltam ? ` · ${faltam} com saldo insuficiente no setor` : ""}` : "");
    $("#btn_incluir_componente, #btn_setor_todos").prop("disabled", travado());
}

/** Componentes vindos da API (preparar ou edição). */
export function definirComponentes(lista, quantidade) {
    estado.componentes = (lista || []).map((c) => ({ ...c, quantidade: Number(c.quantidade) || 0 }));
    estado.quantidadeBase = Number(quantidade) || 0;
    desenharComponentes();
}

/** A quantidade da ordem mudou: os componentes acompanham na mesma proporção (como o desktop), sem truncar. */
export function reescalar(novaQuantidade) {
    const base = estado.quantidadeBase;
    if (!(base > 0) || !(novaQuantidade > 0) || travado() || base === novaQuantidade) return;
    estado.componentes.forEach((c) => { c.quantidade = arred((Number(c.quantidade) || 0) / base * novaQuantidade); });
    estado.quantidadeBase = novaQuantidade;
    desenharComponentes();
}

/** Setor do roteiro mudou: os componentes que estavam no setor do roteiro anterior passam para o novo. */
export async function trocarSetorPadrao(anterior, novo, nomeNovo) {
    if (!novo || travado()) return;
    const mudados = estado.componentes.filter((c) => !c.setor || Number(c.setor) === Number(anterior));
    mudados.forEach((c) => { c.setor = Number(novo); c.setor_nome = nomeNovo || ""; });
    await completar(mudados);
    desenharComponentes();
}

export function ligarComponentes() {
    const $lista = $("#lista_componentes");
    $lista.on("change", ".comp-qtd", function () {
        const i = Number($(this).data("indice"));
        const q = lerNumero($(this).val());
        estado.componentes[i].quantidade = q > 0 ? arred(q) : 0;
        $(this).toggleClass("is-invalid", !(q > 0));
        marcarAlterado();
        desenharComponentes();
    });
    $lista.on("click", ".btn-setor-comp, .campo-busca-comp", function () {
        if ($(this).is(":disabled")) return;
        const i = Number($(this).data("indice"));
        buscarSetor({
            aoSelecionar: async (s) => {
                const c = estado.componentes[i];
                c.setor = Number(s.codigo); c.setor_nome = s.nome;
                await completar([c]);
                marcarAlterado();
                desenharComponentes();
            },
        });
    });
    $lista.on("click", ".btn-remover-comp", async function () {
        const i = Number($(this).data("indice"));
        const c = estado.componentes[i];
        const ok = await Swal.fire({ icon: "question", title: "Remover o componente?", text: c.descricao || "", showCancelButton: true, confirmButtonText: "Remover", cancelButtonText: "Cancelar" });
        if (!ok.isConfirmed) return;
        estado.componentes.splice(i, 1);
        marcarAlterado();
        desenharComponentes();
    });
    $("#btn_incluir_componente").on("click", () => {
        if (!estado.produto) { Swal.fire({ icon: "info", title: "Escolha o produto primeiro" }); return; }
        buscarProduto(async (p) => {
            if (Number(p.codigo) === Number(estado.produto.codigo)) { Swal.fire({ icon: "warning", title: "Componente inválido", text: "O próprio produto da ordem não pode ser componente dele." }); return; }
            if (estado.componentes.some((c) => Number(c.produto) === Number(p.codigo))) { Swal.fire({ icon: "warning", title: "Componente repetido", text: "Este componente já está na lista: altere a quantidade dele." }); return; }
            const setor = estado.roteiroAtual ? Number(estado.roteiroAtual.setor) || 0 : 0;
            const novo = { produto: Number(p.codigo), descricao: p.descricao, quantidade: 1, setor, setor_nome: estado.roteiroAtual ? estado.roteiroAtual.setor_nome : "", custo: 0 };
            estado.componentes.push(novo);
            await completar([novo]);
            marcarAlterado();
            desenharComponentes();
            $(`#comp_${estado.componentes.length - 1}_qtd`).trigger("focus").trigger("select");
        }, "Incluir componente");
    });
    $("#btn_setor_todos").on("click", () => {
        if (!estado.componentes.length) return;
        buscarSetor({
            aoSelecionar: async (s) => {
                estado.componentes.forEach((c) => { c.setor = Number(s.codigo); c.setor_nome = s.nome; });
                await completar(estado.componentes);
                marcarAlterado();
                desenharComponentes();
                toastr["info"](`Setor ${s.nome} aplicado a todos os componentes.`);
            },
        });
    });
}

export const componentesParaEnvio = () => estado.componentes.map((c) => ({ produto: c.produto, quantidade: c.quantidade, setor: Number(c.setor) || 0 }));
