import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { itensMenu, escapar, base } from "../../../helpers/acoes_registro.js";
import { rota } from "./tipo.js";
import { abrirVinculoLojaIntegrada, marcarItemMenu } from "../../../helpers/lojaintegrada_vinculo.js";
import { abrirVinculoSisEcommerce, marcarItemMenuSis } from "../../../helpers/sisecommerce_vinculo.js";
import { abrirVinculoTray, marcarItemMenuTray } from "../../../helpers/tray_vinculo.js";
import { abrirVinculoWapstore, marcarItemMenuWapstore } from "../../../helpers/wapstore_vinculo.js";
import { abrirAnunciosXkey, marcarItemMenu as marcarXkey } from "../../../helpers/xkeymarketplace_catalogo.js";
import { abrirVinculoAnyMarket, marcarItemMenuAnyMarket } from "../../../helpers/anymarket_vinculo.js";

/*
 * Menu "Mais ações" dos padronizados (linha da grid, prévia e tela do padronizado): ver, alterar, copiar para um novo
 * (o "Copiar" do desktop traz os itens de outro padronizado) e excluir. Sem a permissão (data-aviso-<ação> na .tela)
 * o item aparece e o clique mostra o aviso; a API confere de novo. "Loja Integrada": vínculo do padronizado com a loja por
 * empresa (helpers/lojaintegrada_vinculo.js), só com a integração ligada em alguma empresa liberada; "SIS eCommerce": o
 * mesmo para a SIS eCommerce (helpers/sisecommerce_vinculo.js) e "Tray", para a Tray (helpers/tray_vinculo.js).
 * "Wapstore": envio, código, fotos e categorias do kit na loja (helpers/wapstore_vinculo.js). "MaestriaTech Marketplace":
 * anúncios do padronizado por empresa e "Enviar agora" (helpers/xkeymarketplace_catalogo.js), com a mesma regra.
 * "AnyMarket": códigos do padronizado (kit) na AnyMarket por empresa (helpers/anymarket_vinculo.js), também só com a integração ligada.
 */

export function menuAcoes(r) {
    return marcarItemMenuAnyMarket(marcarXkey(marcarItemMenuWapstore(marcarItemMenuTray(marcarItemMenuSis(marcarItemMenu(itensMenu([
        ["Padronizado", [["ver", "fa-eye", "Ver padronizado"], ["alterar", "fa-pen", "Alterar"], ["copiar", "fa-copy", "Copiar para um novo padronizado"], ["lojaintegrada", "fa-shopping-bag", "Loja Integrada"], ["sisecommerce", "fa-shopping-basket", "SIS eCommerce"], ["tray", "fa-shopping-cart", "Tray"], ["wapstore", "fa-cash-register", "Wapstore"], ["xkeymarketplace", "fa-store", "MaestriaTech Marketplace"], ["anymarket", "fa-store-alt", "AnyMarket"]]],
        ["Excluir", [["excluir", "fa-trash-alt", "Excluir"]]],
    ], { atributo: "acao-padronizado", codigo: r.codigo })))))));
}

/** Exclui (tudo ou nada). Devolve true quando excluiu. */
export async function excluir(codigos, descricao) {
    const ok = await Swal.fire({
        icon: "warning", title: "Excluir padronizado(s)",
        html: `Excluir definitivamente ${escapar(descricao)}? Os itens, as fotos, as características e as configurações das integrações saem junto.
            <p class="small text-muted mt-2 mb-0">O padronizado usado em orçamentos/notas ou já publicado num marketplace não pode ser excluído: inative-o. Se algum não puder, nenhum é excluído.</p>`,
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
    });
    if (!ok.isConfirmed) return false;
    const r = await api_requisicao("DELETE", `/padronizado_cadastro/${codigos.join(",")}`);
    if (!r.ok) {
        const itens = (r.dados && Array.isArray(r.dados.erros) && r.dados.erros) || [];
        if (r.status === 409 && itens.length > 1) {
            await Swal.fire({ icon: "warning", title: "Nenhum padronizado foi excluído", html: `<ul class="text-left small">${itens.map((t) => `<li>${escapar(t)}</li>`).join("")}</ul>`, confirmButtonColor: "#06afa8" });
        } else avisarErroApi(r, "Não foi possível excluir");
        return false;
    }
    toastr["success"](r.dados.message, "Sucesso");
    return true;
}

/** Liga os cliques do menu. registro(codigo) devolve a linha; aoConcluir() roda depois de excluir. */
export function ligarAcoes({ registro = () => null, aoConcluir }) {
    $(document).on("click", "[data-acao-padronizado]", async function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-padronizado");
        const codigo = String($(this).data("codigo"));
        const r = registro(codigo) || {};
        const url = (caminho) => { location.href = `${base()}/${caminho}`; };
        switch (acao) {
            case "ver": return url(`${rota()}/view/${codigo}`);
            case "alterar": return url(`${rota()}/edit/${codigo}`);
            case "copiar": return url(`${rota()}/create?copiar=${codigo}`);
            case "lojaintegrada": return abrirVinculoLojaIntegrada("padronizado", codigo, r.descricao);
            case "sisecommerce": return abrirVinculoSisEcommerce("padronizado", codigo, r.descricao);
            case "tray": return abrirVinculoTray("padronizado", codigo, r.descricao);
            case "wapstore": return abrirVinculoWapstore("padronizado", codigo, r.descricao);
            case "xkeymarketplace": return abrirAnunciosXkey("padronizado", codigo, r.descricao);
            case "anymarket": return abrirVinculoAnyMarket("padronizado", codigo, r.descricao);
            case "excluir":
                if (await excluir([codigo], `o padronizado ${r.descricao ? `"${r.descricao}"` : codigo}`)) aoConcluir({ excluido: true });
                return;
            default:
        }
    });
}
