import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, moeda, qtd, dataBr, base, janela, consultar, falhou, tabela, listaPaginada } from "../../../helpers/acoes_registro.js";

/*
 * Itens do "Mais ações" do produto vindos de _Shared/Produtos.pas do SAX desktop (API controllers/compra/produto_consultas.js):
 *   compondo_lotes    "Compondo outro(s) produto(s) em Lote(s) de Montagem"
 *   compondo_pedidos  "Compondo outro(s) produto(s) em Pedido(s) de Venda"
 *   inventariado      "Estoque Inventariado" (009.14): saldo e custo fiscais por empresa
 *   volumes           "Volumes" (gravar 009.03): medidas, peso e empilhamento de cada volume
 */

const titulo = (p) => `Cód. ${escapar(p.codigo)} · ${escapar(p.descricao || "")}`;
const rota = (p, nome) => `/produto/${encodeURIComponent(p.codigo)}/${nome}`;
const acabado = (x) => `<div class="grid-titulo">${escapar(x.acabado_descricao || "")}</div><div class="grid-subtitulo">Cód. ${escapar(x.acabado)}</div>`;

function compondoLotes(p) {
    listaPaginada({
        titulo: "Compondo outros produtos em lotes de montagem", subtitulo: `${titulo(p)} · lotes abertos, sem pedido`, url: rota(p, "compondo_lotes"),
        vazio: "O produto não é componente de nenhum lote de montagem aberto.",
        cabecalho: [["Lote"], ["Produto montado"], ["Falta montar", 1]],
        resumo: (d) => `${d.total.toLocaleString("pt-BR")} ite${d.total === 1 ? "m" : "ns"} · ${qtd(d.quantidade, 4)} ${escapar(d.unidade)} no total`,
        desenhar: (x) => `<tr><td><div class="grid-titulo"><a href="${base()}/purchase/assembly_batch/view/${encodeURIComponent(x.lote)}" target="_blank" rel="noopener">Lote ${escapar(x.lote)}</a></div>
            <div class="grid-subtitulo">${dataBr(x.data)} ${escapar(x.hora || "")} · item ${escapar(x.item)}${x.setor ? ` · ${escapar(x.setor)}` : ""}</div></td>
            <td>${acabado(x)}</td><td class="text-right grid-numero">${qtd(x.quantidade, 4)}</td></tr>`,
    });
}

function compondoPedidos(p) {
    listaPaginada({
        titulo: "Compondo outros produtos em pedidos de venda", subtitulo: `${titulo(p)} · pedidos a faturar`, url: rota(p, "compondo_pedidos"),
        vazio: "O produto não é componente de nenhum pedido a faturar.",
        cabecalho: [["Pedido"], ["Cliente"], ["Produto vendido"], ["Quantidade", 1]],
        resumo: (d) => `${d.total.toLocaleString("pt-BR")} ite${d.total === 1 ? "m" : "ns"} · ${qtd(d.quantidade, 4)} ${escapar(d.unidade)} no total`,
        desenhar: (x) => `<tr><td><div class="grid-titulo"><a href="${base()}/sales/details_view/${encodeURIComponent(x.pedido)}" target="_blank" rel="noopener">Pedido ${escapar(x.pedido)}</a></div>
            <div class="grid-subtitulo">${dataBr(x.data)}${x.previsao ? ` · entrega ${dataBr(x.previsao)}` : ""}</div></td>
            <td>${escapar(x.cliente || "")}</td><td>${acabado(x)}</td><td class="text-right grid-numero">${qtd(x.quantidade, 4)}</td></tr>`,
    });
}

async function inventariado(p) {
    const $m = janela("Estoque inventariado", `${titulo(p)} · inventário encerrado e notas até hoje`, "modal-lg");
    let d;
    try { d = await consultar(rota(p, "estoque_inventariado")); } catch (r) { return falhou($m, r); }
    const cadeado = '<i class="fas fa-lock text-muted" title="Sem a permissão Visualizar custos (009.11)"></i>';
    const linhas = d.linhas.map((l) => `<tr>
        <td><div class="grid-titulo">${escapar(l.nome)}</div><div class="grid-subtitulo">Empresa ${escapar(l.filial)} · ${escapar(l.periodo_texto)}</div></td>
        <td class="text-right grid-numero${l.saldo < 0 ? " text-danger" : ""}">${qtd(l.saldo, l.casas)} ${escapar(l.unidade)}</td>
        <td class="text-right grid-numero">${l.custo === null ? cadeado : moeda(l.custo)}</td>
        <td class="text-right grid-numero">${l.total === null ? cadeado : moeda(l.total)}</td></tr>`);
    $m.find(".modal-body").html(`${tabela([["Empresa"], ["Estoque", 1], ["Custo médio", 1], ["Total", 1]], linhas, "Nenhuma empresa liberada para você.")}
        <p class="ajuda mt-2 mb-0">Estoque fiscal: quantidade do último inventário encerrado mais as notas com CFOP marcado para o inventário. As notas ficam em Contábil &gt; Movimentação de produtos do inventário.</p>`);
}

// ---------- Volumes ----------

const CAMPOS = [["altura", "Altura (cm)"], ["largura", "Largura (cm)"], ["profundidade", "Profundidade (cm)"], ["peso", "Peso (kg)"], ["empilhamento", "Empilhamento máximo"]];

function linhaVolume(v = {}, i = 0, bloqueado = false) {
    return `<tr data-volume="${Number(v.id) || 0}"><td class="grid-numero vol-numero">VOL.${i + 1}</td>
        ${CAMPOS.map(([campo, rotulo]) => `<td><input type="number" class="form-control form-control-sm text-right" data-campo="${campo}" min="0" step="${campo === "empilhamento" ? "1" : "0.01"}" aria-label="${rotulo}" value="${escapar(v[campo] ?? "")}" ${bloqueado ? "disabled" : ""}></td>`).join("")}
        <td>${bloqueado ? "" : '<button type="button" class="btn btn-sm btn-link text-danger vol-remover" title="Remover volume" aria-label="Remover volume"><i class="fas fa-trash-alt"></i></button>'}</td></tr>`;
}

async function volumes(p) {
    const $m = janela("Volumes do produto", titulo(p), "modal-lg");
    let d;
    try { d = await consultar(rota(p, "volumes")); } catch (r) { return falhou($m, r); }
    const bloqueado = !d.pode_alterar;
    $m.find(".modal-body").html(`<div class="table-responsive"><table class="table table-sm mb-2"><thead><tr><th>Volume</th>${CAMPOS.map(([, r]) => `<th class="text-right">${r}</th>`).join("")}<th></th></tr></thead>
        <tbody class="vol-linhas">${d.volumes.map((v, i) => linhaVolume(v, i, bloqueado)).join("")}</tbody></table></div>
        <p class="text-muted vol-vazio ${d.volumes.length ? "d-none" : ""}">Nenhum volume cadastrado.</p>
        ${bloqueado ? `<a href="#" class="pd-bloqueado" data-sem-permissao="${escapar(d.aviso)}"><i class="fas fa-lock mr-1"></i>Alterar volumes: sem permissão</a>`
            : '<button type="button" class="btn btn-outline-primary btn-sm vol-incluir"><i class="fas fa-plus mr-1"></i>Incluir volume</button>'}`);
    if (bloqueado) return;
    const renumerar = () => {
        const $linhas = $m.find(".vol-linhas tr");
        $linhas.each((i, tr) => $(tr).find(".vol-numero").text(`VOL.${i + 1}`));
        $m.find(".vol-vazio").toggleClass("d-none", $linhas.length > 0);
    };
    $m.find(".modal-footer").append('<button type="button" class="btn btn-primary vol-gravar"><i class="fas fa-save mr-1"></i>Gravar volumes</button>');
    $m.on("click", ".vol-incluir", () => {
        $m.find(".vol-linhas").append(linhaVolume({}, $m.find(".vol-linhas tr").length));
        renumerar();
        $m.find(".vol-linhas tr:last input:first").trigger("focus");
    });
    $m.on("click", ".vol-remover", function () { $(this).closest("tr").remove(); renumerar(); });
    $m.on("click", ".vol-gravar", async function () {
        const lista = $m.find(".vol-linhas tr").toArray().map((tr) => ({
            id: Number($(tr).data("volume")) || 0,
            ...Object.fromEntries(CAMPOS.map(([campo]) => [campo, Number($(tr).find(`[data-campo="${campo}"]`).val()) || 0])),
        }));
        const $botao = $(this).prop("disabled", true);
        const r = await api_requisicao("PUT", rota(p, "volumes"), { volumes: lista });
        $botao.prop("disabled", false);
        if (!r.ok) return avisarErroApi(r, "Não foi possível gravar os volumes");
        toastr["success"](r.mensagem || "Volumes gravados.", "Sucesso");
        $m.modal("hide");
    });
}

/** Executa a ação; devolve false quando ela não é deste módulo. */
export function executarAcaoComposicao(acao, p) {
    const acoes = { compondo_lotes: compondoLotes, compondo_pedidos: compondoPedidos, inventariado, volumes };
    if (!acoes[acao]) return false;
    acoes[acao](p);
    return true;
}
