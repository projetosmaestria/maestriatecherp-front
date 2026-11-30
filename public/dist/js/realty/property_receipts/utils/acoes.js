import { base, itensMenu as montarItens } from "../../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";

/*
 * Menu "Mais ações" de Recebimentos por imóvel (linha da grid e rodapé da prévia): atalhos do título para as telas
 * ligadas — o título no Contas a receber (102.01), o locatário (001.01), o proprietário (002.01), o imóvel (445.01) e a
 * ordem de repasse (456.01), quando o título já está numa. Sem a permissão o item aparece e o clique mostra o aviso
 * (data-aviso-<ação> da .tela).
 */

// Pela chave da linha: agrupado por proprietário, o mesmo título sai uma vez por proprietário
const registros = new Map();
const chaveDe = (r) => String(r.chave || r.codigo);

export function lembrar(r) {
    if (!r || r.codigo === undefined) return;
    registros.set(chaveDe(r), { ...(registros.get(chaveDe(r)) || {}), ...r });
    // Pelo código também (prévia, duplo clique): a primeira linha do título
    if (!registros.has(String(r.codigo))) registros.set(String(r.codigo), r);
}

export const registro = (chave) => registros.get(String(chave)) || null;

/** Endereço do título no Contas a receber. */
export const urlTitulo = (r) => `${base()}/financial/receipts/view/${encodeURIComponent(r.codigo)}`;

export function itensMenu(r) {
    lembrar(r);
    return montarItens([
        ["Título", [
            ["titulo", "fa-file-invoice-dollar", "Abrir o título no Contas a receber", { permissao: "titulo" }],
            ...(Number(r.ordem_repasse) ? [["ordem", "fa-exchange-alt", `Abrir a ordem de repasse ${r.ordem_repasse}`, { permissao: "ordem" }]] : []),
        ]],
        ["Abrir", [
            ...(r.locatario ? [["locatario", "fa-user", "Ver o locatário", { permissao: "locatario" }]] : []),
            ...(r.proprietario ? [["proprietario", "fa-user-tie", "Ver o proprietário", { permissao: "proprietario" }]] : []),
            ...(r.imovel ? [["imovel", "fa-building", "Ver o imóvel", { permissao: "imovel" }]] : []),
        ]],
    ], { atributo: "acao-recebimento", codigo: chaveDe(r) });
}

function irPara(permissao, url) {
    const aviso = avisoPermissao(permissao);
    if (aviso) {
        Swal.fire({ icon: "warning", title: "Acesso Negado", html: aviso });
        return null;
    }
    location.href = url;
    return null;
}

/** Abre o título no Contas a receber (duplo clique, Enter e "Abrir o título"). */
export const abrirTitulo = (r) => irPara("titulo", urlTitulo(r));

/** Cliques do menu (linha e prévia). */
export function ligarAcoes() {
    $(document).on("click", "[data-acao-recebimento]", function (e) {
        e.preventDefault();
        const acao = String($(this).data("acao-recebimento"));
        const r = registro($(this).data("codigo"));
        if (!r) return null;
        if (acao === "titulo") return abrirTitulo(r);
        if (acao === "ordem") return irPara("ordem", `${base()}/realty/transfer_orders/view/${encodeURIComponent(r.ordem_repasse)}`);
        if (acao === "locatario") return irPara("locatario", `${base()}/general/clients/view/${encodeURIComponent(r.locatario)}`);
        if (acao === "proprietario") return irPara("proprietario", `${base()}/general/providers/view/${encodeURIComponent(r.proprietario)}`);
        if (acao === "imovel") return irPara("imovel", `${base()}/realty/properties/view/${encodeURIComponent(r.imovel)}`);
        return null;
    });
}
