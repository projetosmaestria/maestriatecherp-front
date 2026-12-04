import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { itensMenu, abrirTelaFiltrada, escapar, base } from "../../../helpers/acoes_registro.js";

/*
 * Menu "Mais ações" de Compras no cartão corporativo (linha da grid e rodapé da prévia). Compra é tela nova do Maestria ERP
 * (o desktop não tem cartão corporativo): as ações são atalhos para a fatura da parcela, o comprovante (prestação de
 * contas), as outras compras do mesmo portador ou cartão e o cadastro do cartão. Sem a permissão de um item
 * (data-aviso-<ação> na .tela) ele aparece e o clique mostra o aviso; a API confere de novo.
 */

export const CHAVE = "cartoes_corporativos_compras";
const TAMANHO_MAX = 5 * 1024 * 1024;

/** HTML dos itens do menu para uma compra (linha da API: id, cartao, cartao_nome, portador_nome, origem). */
export function menuAcoes(r) {
    return itensMenu([
        ["Compra", [
            ["ver", "fa-eye", "Ver compra"],
            ["alterar", "fa-pen", "Editar compra"],
            ["comprovante", "fa-paperclip", "Anexar comprovante"],
        ]],
        ["Fatura e cartão", [
            ["fatura", "fa-file-invoice-dollar", "Abrir a fatura da 1ª parcela"],
            ["cartao", "fa-credit-card", "Ver as compras deste cartão"],
            ...(r.portador_nome ? [["portador", "fa-user", "Ver as compras deste portador"]] : []),
            ["cadastro", "fa-id-card", "Abrir o cadastro do cartão"],
        ]],
        ["Remover", [["excluir", "fa-trash-alt", "Excluir compra"]]],
    ], { atributo: "acao-compra-cartao", codigo: r.id });
}

/** Lê o arquivo escolhido e devolve { nome, conteudo (base64) } ou null (com o aviso). */
function lerArquivo(arquivo) {
    return new Promise((resolve) => {
        if (!arquivo) return resolve(null);
        if (arquivo.size > TAMANHO_MAX) {
            Swal.fire({ icon: "warning", title: "Arquivo grande demais", text: "O comprovante pode ter até 5 MB (PDF ou imagem)." });
            return resolve(null);
        }
        const leitor = new FileReader();
        leitor.onload = () => resolve({ nome: arquivo.name, conteudo: String(leitor.result).replace(/^data:[^,]*,/, "") });
        leitor.onerror = () => resolve(null);
        leitor.readAsDataURL(arquivo);
    });
}

/** Abre o seletor de arquivo e anexa o comprovante à compra. Devolve true quando gravou. */
export function anexarComprovante(compra) {
    return new Promise((resolve) => {
        const $input = $('<input type="file" accept="application/pdf,image/*" class="d-none">').appendTo("body");
        $input.on("change", async () => {
            const arquivo = await lerArquivo($input[0].files[0]);
            $input.remove();
            if (!arquivo) return resolve(false);
            const r = await api_requisicao("POST", `/cartao_corporativo/compras/${compra}/comprovantes`, arquivo);
            if (!r.ok) {
                avisarErroApi(r, "Não foi possível anexar o comprovante");
                return resolve(false);
            }
            toastr["success"](`Comprovante "${escapar(arquivo.nome)}" anexado.`, "Sucesso");
            resolve(true);
        });
        $input.trigger("click");
    });
}

/** 409/422 com a lista de motivos da API (ex.: exclusão tudo ou nada). */
export function avisarComLista(r, titulo, introducao = "") {
    const itens = (r.dados && Array.isArray(r.dados.erros) ? r.dados.erros : []).filter((x) => x && x !== r.mensagem);
    if (![409, 422].includes(r.status) || !itens.length) return avisarErroApi(r, titulo);
    return Swal.fire({
        icon: "warning",
        title: titulo,
        html: `<p class="text-left">${escapar(introducao || r.mensagem)}</p><ul class="text-left small">${itens.map((t) => `<li>${escapar(t)}</li>`).join("")}</ul>`,
        confirmButtonColor: "#06afa8",
        confirmButtonText: "Entendi",
    });
}

export async function excluirCompras(ids) {
    const r = await api_requisicao("DELETE", "/cartao_corporativo/compras/" + ids.join(","));
    if (!r.ok) {
        await avisarComLista(r, r.status === 409 ? "Nenhuma compra foi excluída" : "Não foi possível excluir");
        return false;
    }
    toastr["success"](r.mensagem || "Compra(s) excluída(s).", "Sucesso");
    return true;
}

/**
 * Liga os cliques do menu (grid e prévia). registro(codigo) devolve a linha da API; recarregar() atualiza a grid;
 * filtrar(condicao, filtros) aplica um filtro nesta mesma tela.
 */
export function ligarAcoes({ registro, recarregar }) {
    $(document).on("click", "[data-acao-compra-cartao]", async function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-compra-cartao");
        const codigo = String($(this).data("codigo"));
        const r = registro(codigo) || {};
        const url = (caminho) => { location.href = `${base()}/${caminho}`; };
        switch (acao) {
            case "ver": return url(`financial/corporate_card_purchases/view/${codigo}`);
            case "alterar": return url(`financial/corporate_card_purchases/edit/${codigo}`);
            case "comprovante":
                if (await anexarComprovante(codigo)) recarregar();
                return;
            case "fatura": {
                const d = await api_requisicao("GET", `/cartao_corporativo/compras/${codigo}`);
                if (!d.ok) return avisarErroApi(d, "Não foi possível consultar a compra");
                const p = (d.dados.parcelas || [])[0];
                if (!p) return Swal.fire({ icon: "info", title: "Compra sem parcela", text: "Esta compra não tem parcela em fatura." });
                return url(`financial/corporate_card_invoices/view/${p.fatura}`);
            }
            case "cartao":
                return abrirTelaFiltrada({ chave: CHAVE, rota: "financial/corporate_card_purchases", condicao: null, filtros: { cartao: String(r.cartao || "") } });
            case "portador":
                return abrirTelaFiltrada({
                    chave: CHAVE, rota: "financial/corporate_card_purchases", filtros: { cartao: "" },
                    condicao: { op: "E", itens: [{ campo: "portador_nome", operador: "igual", valor: r.portador_nome }] },
                });
            case "cadastro": return url(`financial/corporate_cards/view/${r.cartao}`);
            case "excluir": {
                const ok = await Swal.fire({
                    icon: "warning", title: "Excluir compra",
                    html: `Excluir a compra ${escapar(codigo)}${r.descricao ? ` (${escapar(r.descricao)})` : ""}? As parcelas saem junto do contas a pagar.`,
                    showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Cancelar", confirmButtonColor: "#d33",
                });
                if (ok.isConfirmed && await excluirCompras([codigo])) recarregar();
                return;
            }
            default:
        }
    });
}
