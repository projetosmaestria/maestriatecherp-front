import { escapar, base, itensMenu as montarItens, janela, falhou, tabela } from "../../../helpers/acoes_registro.js";
import { produtosDoEndereco, reposicoesDoEndereco, saldosNoSetor, quantidade, listaReposicao, ligarFinalizar, pedirReposicao } from "./comum.js";
import { abrirEtiquetasEnderecos } from "./etiquetas.js";

/*
 * Menu "Mais ações" do endereço (linha da grid e rodapé da prévia). O endereçamento não existe no SAX desktop
 * (decisão 9 de api/docs/enderecamento/decisoes.md):
 *   Produtos neste endereço   janela com mínimo, máximo, principal e saldo no setor de estoque
 *   Reposições do endereço    janela com os pedidos (pendentes e finalizados) e "Finalizar" (1039.07)
 *   Vincular produtos         abre a edição na seção "Produtos do endereço" (1039.06)
 *   Pedir reposição           escolhe o produto do endereço e pede a reposição (1039.07)
 *   Imprimir etiqueta         etiqueta do endereço pelo configurador de etiquetas (1039.05, utils/etiquetas.js)
 *   Abrir área / Abrir setor  cadastro da área (1040.01) e do setor de endereçamento (1041.01)
 * Sem a permissão o item aparece e o clique mostra o aviso (data-aviso-<ação> da .tela); a API confere de novo.
 */

const enderecos = new Map();
export function lembrar(e) {
    if (!e || e.codigo === undefined) return;
    enderecos.set(String(e.codigo), { ...(enderecos.get(String(e.codigo)) || {}), ...e });
}

const GRUPOS = [
    ["Consultar", [
        ["produtos", "fa-boxes", "Produtos neste endereço"],
        ["reposicoes", "fa-dolly", "Reposições do endereço"],
    ]],
    ["Ações", [
        ["vincular", "fa-link", "Vincular produtos"],
        ["repor", "fa-bell", "Pedir reposição"],
    ]],
    ["Imprimir", [
        ["etiqueta", "fa-tags", "Imprimir etiqueta"],
    ]],
    ["Abrir", [
        ["abrir_area", "fa-map", "Abrir área"],
        ["abrir_setor", "fa-th", "Abrir setor de endereçamento"],
    ]],
];

export function itensMenu(e) {
    lembrar(e);
    return montarItens(GRUPOS, { atributo: "acao-endereco", codigo: e.codigo });
}

const subtitulo = (e) => `${escapar(e.nome)} · ${escapar([e.area_descricao, e.setor_descricao].filter(Boolean).join(" / "))}${e.setor_estoque_nome ? ` · setor de estoque ${escapar(e.setor_estoque_nome)}` : ""}`;

async function produtos(e) {
    const $m = janela("Produtos neste endereço", subtitulo(e));
    try {
        const lista = await produtosDoEndereco(e.codigo);
        const saldos = await saldosNoSetor(lista.map((v) => v.produto_id), e.setor_estoque_id, 200);
        const linhas = lista.map((v) => `<tr>
            <td><div class="grid-titulo">${escapar(v.produto ? `${v.produto.codigo} - ${String(v.produto.descricao || "").trim()}` : `Produto ${v.produto_id}`)}</div>
                ${v.produto && v.produto.num_fabricante ? `<div class="grid-subtitulo">${escapar(v.produto.num_fabricante)}</div>` : ""}</td>
            <td>${v.principal === "S" ? '<span class="badge badge-primary">Principal</span>' : ""}</td>
            <td class="text-right grid-numero">${quantidade(v.qtd_minima)}</td>
            <td class="text-right grid-numero">${quantidade(v.qtd_maxima)}</td>
            <td class="text-right grid-numero">${saldos[v.produto_id] === undefined ? "—" : quantidade(saldos[v.produto_id])}</td>
        </tr>`);
        $m.find(".modal-body").html(`
            <div class="tela-resumo mb-2">${lista.length.toLocaleString("pt-BR")} produto${lista.length === 1 ? "" : "s"}</div>
            ${tabela([["Produto"], [""], ["Mínimo", true], ["Máximo", true], ["Saldo no setor", true]], linhas, "Nenhum produto neste endereço.")}
            <p class="ajuda mt-2 mb-0">Mínimo, máximo e saldo na unidade base do produto. O saldo é o do setor de estoque da área. "Principal" é o endereço mostrado na separação de pedidos e gravado como local do produto neste setor de estoque (sem principal, vale o primeiro pelo nome).</p>`);
    } catch (r) {
        falhou($m, r);
    }
}

function reposicoes(e, aoAlterar) {
    const $m = janela("Reposições do endereço", subtitulo(e), "modal-lg");
    let lista = [];
    const carregar = async () => {
        try {
            const r = await reposicoesDoEndereco(e.codigo, "todas", 100);
            lista = r.data;
            const pendentes = lista.filter((x) => x.situacao !== "F").length;
            $m.find(".modal-body").html(`
                <div class="tela-resumo mb-2">${pendentes.toLocaleString("pt-BR")} pendente${pendentes === 1 ? "" : "s"} · ${r.total.toLocaleString("pt-BR")} pedido${r.total === 1 ? "" : "s"} no total${r.total > lista.length ? ` (os ${lista.length} mais recentes)` : ""}</div>
                ${listaReposicao(lista, { acoes: true })}`);
        } catch (r) {
            falhou($m, r);
        }
    };
    ligarFinalizar($m, () => lista, () => { carregar(); if (aoAlterar) aoAlterar(); });
    carregar();
}

/** Liga os itens do menu (linha e prévia). aoAlterar() recarrega a grid e a prévia depois de pedir/finalizar reposição. */
export function ligarAcoesEndereco({ aoAlterar } = {}) {
    $(document).on("click", "[data-acao-endereco]", function (ev) {
        ev.preventDefault();
        const e = enderecos.get(String($(this).data("codigo"))) || { codigo: $(this).data("codigo"), nome: "" };
        switch ($(this).data("acao-endereco")) {
            case "produtos": produtos(e); break;
            case "reposicoes": reposicoes(e, aoAlterar); break;
            case "vincular": location.href = `${base()}/purchase/addressing/edit/${encodeURIComponent(e.codigo)}#produtos`; break;
            case "repor": pedirReposicao({ endereco: e, aoConcluir: aoAlterar }); break;
            case "etiqueta": abrirEtiquetasEnderecos({ codigos: [e.codigo], descricao: e.nome ? `Endereço ${e.nome}` : "" }); break;
            case "abrir_area":
                if (e.area_codigo) location.href = `${base()}/purchase/addressing_area/view/${encodeURIComponent(e.area_codigo)}`;
                else toastr["info"]("Este endereço não tem área.");
                break;
            case "abrir_setor":
                if (e.setor_codigo) location.href = `${base()}/purchase/addressing_sector/view/${encodeURIComponent(e.setor_codigo)}`;
                else toastr["info"]("Este endereço não tem setor de endereçamento.");
                break;
            default:
        }
    });
}
