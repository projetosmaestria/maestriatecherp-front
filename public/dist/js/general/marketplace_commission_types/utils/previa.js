import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { escapar, dataBr } from "../../../helpers/acoes_registro.js";
import { consultarApi } from "../../../helpers/api/consulta.js";
import { seloDc, seloAtivo } from "./listagem.js";

/*
 * Prévia do tipo de lançamento (GET /tipo_lancamento_comissao/:id): o tipo, o lançamento financeiro, o uso nas
 * comissões dos pedidos e os botões Alterar e Excluir (conforme as permissões).
 */

const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");
const cadastro = (t, c) => (t[c] ? escapar(`${t[c]} - ${t[`${c}_nome`]}`) : '<span class="text-muted">—</span>');

export function criarPrevia({ pode }) {
    return criarPainelDetalhe({
        chave: "tipo_lancamento_comissao",
        carregar: async (id) => {
            const r = await consultarApi(`/tipo_lancamento_comissao/${encodeURIComponent(id)}`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return r.dados;
        },
        desenhar: (t) => ({
            titulo: `${escapar(t.descricao)} ${seloAtivo(t)}`,
            subtitulo: `Código ${t.id}${t.data_cadastro ? ` · cadastro ${dataBr(t.data_cadastro)}` : ""}`,
            corpo: [
                bloco("Tipo", [
                    linha("API de integração", escapar(t.layout_nome)), linha("Forma de lançamento", escapar(t.forma_lancamento_nome)),
                    linha("Tipo de conciliação", escapar(t.tipo_conciliacao_nome)), linha("Tipo de comissão", escapar(t.tipo_comissao_nome)), linha("Débito/crédito", seloDc(t)),
                ].join("")),
                bloco("Lançamento financeiro", [
                    t.tipo_conciliacao === "BAIXA" ? "" : linha("Fornecedor", cadastro(t, "fornecedor")),
                    t.tipo_conciliacao === "BAIXA" ? "" : linha("Tipo de pagamento", cadastro(t, "tipo_pagamento")),
                    linha("Conta", cadastro(t, "conta")), linha("Plano financeiro", cadastro(t, "plano_financeiro")), linha("Centro de custo", cadastro(t, "centro_custo")),
                ].join("")),
                bloco("Uso", `<div class="small">${t.comissoes ? `Usado em <b>${t.comissoes.toLocaleString("pt-BR")}</b> comissão(ões) de pedidos: não pode ser excluído (inative-o).` : '<span class="text-muted">Nenhuma comissão de pedido usa este tipo.</span>'}</div>`),
            ].join(""),
            rodape: [
                `<button type="button" class="btn btn-primary" data-acao-tlc="alterar" data-id="${t.id}"><i class="fas fa-pen mr-1"></i>${pode.alterar ? "Alterar" : "Abrir"}</button>`,
                pode.excluir && !t.comissoes ? `<button type="button" class="btn btn-light border text-danger" data-acao-tlc="excluir" data-id="${t.id}"><i class="fas fa-trash-alt mr-1"></i>Excluir</button>` : "",
            ].join(""),
        }),
    });
}
