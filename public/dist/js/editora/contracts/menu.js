import { avisoPermissao } from "../../helpers/permissao.js";
import { escapar, base, itensMenu } from "../../helpers/acoes_registro.js";

/*
 * "Mais ações" do contrato da Editora (menu da grade do SAX desktop: EDITORA/untPlanoContrato.pas). Dois tipos de item:
 *   data-acao-editora   ações próprias da Editora (acoes.js): faturar, enviar edição, trocar edições, cobrança
 *   data-acao-contrato  as mesmas de Vendas > Contratos (general/sales_contracts/utils/acoes.js)
 * Pela situação, a ação que não vale aparece esmaecida e o clique explica o motivo.
 */

const FATURAVEIS = ["AI", "AP", "FP"];
const CANCELAVEIS = ["AI", "AP", "FP"];
const COM_EDICOES = ["AI", "AP", "FP", "FI"];

function itemEditar(r) {
    const aberto = r.situacao === "EA";
    const editar = avisoPermissao("alterar");
    const atributos = editar ? `href="#" data-sem-permissao="${escapar(editar)}"` : `href="${base()}/sales/details/${encodeURIComponent(r.codigo)}"`;
    return aberto ? `<a class="dropdown-item" ${atributos}><i class="fas fa-pen fa-fw mr-2 text-muted"></i>Editar</a>` : "";
}

function itemSeparar(r) {
    const aviso = avisoPermissao("separar");
    if (!["AI", "AP"].includes(r.situacao)) return "";
    const atributos = aviso ? `data-sem-permissao="${escapar(aviso)}"` : `data-toggle="modal" data-target="#modalSepProdutos" data-id="${escapar(r.codigo)}"`;
    return `<a class="dropdown-item" href="#" ${atributos}><i class="fas fa-boxes fa-fw mr-2 text-muted"></i>Separar produtos</a>`;
}

export function menuContratoEditora(r) {
    const { codigo, situacao: s } = r;
    const semEdicoes = Number(r.edicoes) ? "" : "O contrato não tem edições.";
    const autorizado = s === "EA" ? "Autorize o pedido de faturamento antes." : ["CA", "RE"].includes(s) ? "O contrato foi cancelado ou reprovado." : "";
    const proprias = itensMenu([
        ["Faturamento", [
            ["autorizar", "fa-file-signature", "Autorizar pedido de faturamento", { indisponivel: s === "EA" ? "" : "Só o contrato em aberto pode ser autorizado." }],
            ["faturar", "fa-file-invoice", "Faturar pedido autorizado", { indisponivel: FATURAVEIS.includes(s) ? "" : autorizado || "O contrato já foi todo faturado." }],
        ]],
        ["Edições", [
            ["enviar", "fa-paper-plane", "Enviar edição", { indisponivel: semEdicoes || (COM_EDICOES.includes(s) ? "" : autorizado || "A situação do contrato não permite o envio.") }],
            ["reenviar", "fa-redo", "Reenviar edição", { permissao: "enviar", indisponivel: semEdicoes || (Number(r.enviadas) ? "" : "Nenhuma edição foi enviada ainda.") }],
            ["edicoes", "fa-exchange-alt", "Inserir ou trocar edições", { indisponivel: semEdicoes || (["CA", "RE"].includes(s) ? "O contrato foi cancelado ou reprovado." : "") }],
        ]],
        ["Cobrança", [
            ["boleto", "fa-barcode", "Boleto", { permissao: "cobranca" }],
            ["enviar-boleto", "fa-envelope", "Enviar o boleto por e-mail", { permissao: "email-boleto" }],
            ["duplicata", "fa-file-contract", "Duplicata", { permissao: "cobranca" }],
            ["recibo", "fa-receipt", "Recibo", { permissao: "cobranca" }],
        ]],
    ], { atributo: "acao-editora", codigo });
    const deVendas = itensMenu([
        ["Situação", [
            ["status", "fa-tag", "Alterar status", { indisponivel: s === "CA" ? "O contrato foi cancelado." : "" }],
            ["estornar", "fa-undo", "Estornar a autorização", { indisponivel: ["AI", "AP"].includes(s) ? "" : "Só o contrato autorizado e ainda sem nota pode ser estornado." }],
            ["cancelar", "fa-ban", "Cancelar contrato", { indisponivel: CANCELAVEIS.includes(s) ? "" : "Só o contrato autorizado e não faturado por inteiro pode ser cancelado." }],
        ]],
        ["Consultar e imprimir", [
            ["imprimir", "fa-file-pdf", "Imprimir contrato (PDF)"],
            ["imprimir-modelo", "fa-file-alt", "Imprimir com modelo (PDF)", { permissao: "modelo" }],
            ["observacoes", "fa-comment-dots", "Observações e históricos"],
            ["titulos", "fa-file-invoice-dollar", "Títulos do contrato"],
            ["historico-cliente", "fa-user-clock", "Histórico do cliente"],
        ]],
    ], { atributo: "acao-contrato", codigo });
    const excluir = itensMenu([["", s === "EA" ? [["excluir", "fa-trash", "Excluir"]] : []]], { atributo: "acao-editora", codigo }).replace('<h6 class="dropdown-header"></h6>', '<div class="dropdown-divider"></div>');
    return `${itemEditar(r)}${itemSeparar(r)}${proprias}<div class="dropdown-divider"></div>${deVendas}${excluir}`;
}
