import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { rodapePrevia, escapar, base } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { menuAcoes, dataHoraLocal } from "./acoes.js";
import { registros, seloSituacao, nomeUsuario } from "./listagem.js";

/*
 * Prévia do caixa/carrinho na listagem (GET /caixa_carrinho/:id/resumo): situação, uso atual (quem está com ele, o
 * pedido e desde quando) e, com Histórico de uso (1001.06), a quantidade de usos e os mais recentes; sem a
 * permissão o bloco aparece com cadeado.
 */

const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");

function blocoHistorico(uso) {
    if (!uso) return "";
    if (uso.bloqueado) {
        // O clique mostra o aviso com o caminho da permissão (vindo da API)
        return bloco("Histórico de uso", `<a href="#" class="pd-bloqueado" data-sem-permissao="${escapar(uso.bloqueado)}"><i class="fas fa-lock mr-1"></i>Histórico de uso: sem permissão</a>`);
    }
    const recentes = (uso.recentes || []).map((h) => `
        <div class="small mb-1">
            <b>${escapar(h.usuario_apelido || h.usuario_nome)}</b>${h.pedido_id_interna || h.pedido_id ? ` · pedido ${escapar(h.pedido_id_interna || h.pedido_id)}` : ""}
            <div class="text-muted">${escapar(dataHoraLocal(h.data_inicio))}${h.data_fim ? ` até ${escapar(dataHoraLocal(h.data_fim))}` : ""}${h.cliente_nome ? ` · ${escapar(h.cliente_nome)}` : ""}</div>
        </div>`).join("");
    return bloco("Histórico de uso", [
        linha("Usos registrados", String(uso.total || 0)),
        linha("Último uso", uso.ultimo ? escapar(dataHoraLocal(uso.ultimo)) : "Nunca usado"),
        recentes ? `<div class="mt-2">${recentes}</div>` : "",
    ].join(""));
}

function desenhar(c) {
    registros.set(String(c.id), { ...(registros.get(String(c.id)) || {}), ...c });
    const usuario = nomeUsuario(c.usuario_atual);
    const pedido = c.pedido ? c.pedido.id_interna || c.pedido.codigo : c.pedido_atual_id;
    const emUso = ["U", "AC"].includes(c.situacao);
    return {
        titulo: escapar(c.nome),
        subtitulo: `${seloSituacao(c.situacao)} ${c.ativo === "S" ? '<span class="badge badge-success">Ativo</span>' : '<span class="badge badge-secondary">Inativo</span>'}`,
        corpo: [
            bloco("Identificação", [
                linha("Código / QR Code", `<span class="grid-numero">${escapar(c.codigo)}</span>`),
                linha("Empresa", escapar(c.empresa_nome || `Empresa ${c.empresa_id}`)),
                linha("Cód. interno", escapar(c.id)),
            ].join("")),
            emUso || usuario || pedido ? bloco("Uso atual", [
                linha("Fase", escapar(c.fase || "")),
                linha("Usuário", escapar(usuario || "—")),
                linha("Pedido", escapar(pedido || "—")),
                linha("Desde", escapar(dataHoraLocal(c.data_vinculo) || "—")),
            ].join("")) : "",
            blocoHistorico(c.uso),
        ].join(""),
        rodape: rodapePrevia({
            abrir: `${base()}/general/boxes/view/${c.id}`,
            editar: linkPermitido(`${base()}/general/boxes/edit/${c.id}`, "alterar"),
            menu: menuAcoes(c),
        }),
    };
}

export function criarPrevia() {
    return criarPainelDetalhe({
        chave: "caixas_carrinhos",
        carregar: async (id) => {
            const r = await api_requisicao("GET", `/caixa_carrinho/${id}/resumo`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            const c = r.dados;
            // Nome da empresa como na grid
            const daGrid = registros.get(String(id));
            if (daGrid && daGrid.empresa_nome) c.empresa_nome = daGrid.empresa_nome;
            return c;
        },
        desenhar,
    });
}
