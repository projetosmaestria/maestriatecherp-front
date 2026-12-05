import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { itensMenu, escapar, base, janela, consultar, falhou, tabela, dataBr } from "../../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";

/*
 * Menu "Mais ações" do caixa/carrinho (linha da grid e prévia). Sem a permissão o item aparece e o clique mostra o
 * aviso (data-aviso-<ação> da .tela):
 *   Ver / Editar           1001.01 / 1001.03
 *   Liberar carrinho       1001.07  só em uso no celular ou aguardando conferência (motivo obrigatório)
 *   Histórico de uso       1001.06  quem usou, em que pedido e por quanto tempo
 */

const EM_USO = ["U", "AC"];
const nomeUsuario = (u) => (u ? u.apelido || u.nome || "" : "");

export function menuAcoes(c) {
    return itensMenu([
        ["Caixa / carrinho", [["ver", "fa-eye", "Ver"], ["alterar", "fa-pen", "Editar"]]],
        ["Separação", [
            ["liberar", "fa-unlock", "Liberar carrinho", { indisponivel: EM_USO.includes(c.situacao) ? "" : "Só caixas/carrinhos em uso no celular ou aguardando conferência podem ser liberados." }],
            ["historico", "fa-history", "Histórico de uso"],
        ]],
    ], { atributo: "acao-caixa", codigo: c.id });
}

/**
 * Libera manualmente o carrinho em uso no celular ou aguardando conferência (motivo obrigatório; fica no histórico
 * do carrinho, nas observações do pedido e no log). Devolve true quando liberou.
 */
export async function liberar(c) {
    const aviso = avisoPermissao("liberar");
    if (aviso) {
        Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso });
        return false;
    }
    const usuario = nomeUsuario(c.usuario_atual);
    const pedido = c.pedido_atual_id || "";
    const estado = c.situacao === "AC"
        ? `está <b>aguardando a conferência</b>${pedido ? ` do pedido <b>${escapar(pedido)}</b>` : ""}. Liberar sem conferir faz o pedido sair da fila da conferência pelo carrinho.`
        : `está <b>em uso no celular</b>${usuario ? ` por <b>${escapar(usuario)}</b>` : ""}${pedido ? ` (pedido <b>${escapar(pedido)}</b>)` : ""}. A separação continua no celular, mas sem este carrinho.`;
    const r = await Swal.fire({
        icon: "warning",
        title: `Liberar ${escapar(c.nome)}?`,
        html: `O carrinho <b>${escapar(c.codigo)}</b> ${estado}<div class="text-left mt-3"><label for="motivo_liberacao" class="obrigatorio small mb-1">Motivo</label></div>`,
        input: "text",
        inputAttributes: { id: "motivo_liberacao", maxlength: 200, autocomplete: "off" },
        inputPlaceholder: "Ex.: pedido cancelado, carrinho esvaziado sem conferir",
        showCancelButton: true, confirmButtonText: "Liberar", cancelButtonText: "Cancelar",
        inputValidator: (v) => (String(v || "").trim().length < 3 ? "Informe o motivo da liberação." : undefined),
    });
    if (!r.isConfirmed) return false;
    const resultado = await api_requisicao("POST", `/caixa_carrinho/${c.id}/liberar`, { motivo: String(r.value).trim() });
    if (!resultado.ok) {
        avisarErroApi(resultado, "Não foi possível liberar o carrinho");
        return resultado.status === 409 || resultado.status === 422;
    }
    toastr["success"](resultado.dados && resultado.dados.message ? resultado.dados.message : "Carrinho liberado.", "Caixas / carrinhos");
    return true;
}

/** Janela com o histórico de uso (vínculos feitos pela separação no aplicativo). */
export async function historicoUso(c) {
    const $m = janela("Histórico de uso", `${escapar(c.codigo || "")} · ${escapar(c.nome || "")}`, "modal-lg");
    try {
        const lista = await consultar(`/caixa_carrinho/${c.id}/historico`);
        const linhas = (Array.isArray(lista) ? lista : []).map((h) => `
            <tr>
                <td><div class="grid-titulo">${escapar(h.usuario_apelido || h.usuario_nome)}</div></td>
                <td><div class="grid-numero">${escapar(h.pedido_id_interna || h.pedido_id || "—")}</div>${h.cliente_nome ? `<div class="grid-subtitulo">${escapar(h.cliente_nome)}</div>` : ""}</td>
                <td class="grid-numero text-nowrap">${escapar(dataHoraLocal(h.data_inicio))}</td>
                <td class="grid-numero text-nowrap">${escapar(dataHoraLocal(h.data_fim) || "—")}</td>
                <td><span class="badge badge-light border">${escapar(h.status)}</span></td>
            </tr>`);
        $m.find(".modal-body").html(tabela([["Usuário"], ["Pedido / cliente"], ["Início"], ["Fim"], ["Situação"]], linhas, "Este caixa ainda não foi usado na separação."));
    } catch (r) {
        falhou($m, r);
    }
}

// "2026-10-27T17:54:03.000Z" ou "2026-10-27 14:54:03" -> data e hora locais
export function dataHoraLocal(valor) {
    if (!valor) return "";
    const d = new Date(String(valor).includes("T") ? valor : String(valor).replace(" ", "T"));
    return isNaN(d) ? dataBr(valor) : d.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}

/** Liga os cliques do menu. registro(id) devolve a linha; aoConcluir() roda depois de liberar. */
export function ligarAcoes({ registro = () => null, aoConcluir = () => {} }) {
    $(document).on("click", "[data-acao-caixa]", async function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-caixa");
        const id = String($(this).data("codigo"));
        const c = registro(id) || { id };
        switch (acao) {
            case "ver": location.href = `${base()}/general/boxes/view/${id}`; return;
            case "alterar": location.href = `${base()}/general/boxes/edit/${id}`; return;
            case "liberar": if (await liberar(c)) aoConcluir(); return;
            case "historico": historicoUso(c); return;
            default:
        }
    });
}
