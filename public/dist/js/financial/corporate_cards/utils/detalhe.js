import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { rodapePrevia, moeda, dataBr, escapar, base } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { menuAcoes } from "./acoes.js";
import { registros, seloSituacao, nomeCartao, barraLimite } from "./listagem.js";

/*
 * Prévia do cartão corporativo na listagem (GET /cartao_corporativo/:id/resumo): limite usado e disponível, ciclo da
 * fatura, portadores, faturas recentes com a situação e as últimas compras (sem a função 1035.10, só as do próprio
 * portador), sem sair da grid.
 */

const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");
export const SITUACOES_FATURA = {
    aberta: ["Aberta", "info"], fechada: ["Fechada", "warning"], parcial: ["Paga em parte", "primary"], paga: ["Paga", "success"],
};
export const seloFatura = (s) => { const [t, c] = SITUACOES_FATURA[s] || [s, "secondary"]; return `<span class="badge badge-${c}">${escapar(t)}</span>`; };
export const competenciaBr = (c) => (c ? `${String(c).slice(5, 7)}/${String(c).slice(0, 4)}` : "");

function desenhar(d) {
    const c = d.cartao || {};
    const l = d.limite || {};
    const grid = registros.get(String(c.id)) || {};
    if (!registros.has(String(c.id))) registros.set(String(c.id), { id: c.id, descricao: c.descricao, final: c.final, emissor: c.emissor });
    const portadores = (c.portadores || []).map((p) => `<li>${escapar(p.nome || `Colaborador ${p.colaborador}`)}`
        + ` <span class="text-muted small">(${p.titular === "S" ? "titular" : "adicional"}${p.final ? ` · final ${escapar(p.final)}` : ""}${Number(p.limite) > 0 ? ` · limite ${moeda(p.limite)}` : ""}${p.ativo === "N" ? " · inativo" : ""})</span></li>`).join("");
    const faturas = (d.faturas || []).map((f) => `<div class="pd-linha"><span><a href="${base()}/financial/corporate_card_invoices/view/${escapar(f.id)}">${competenciaBr(f.competencia)}</a> ${seloFatura(f.situacao)}`
        + `<span class="d-block small text-muted">vence ${dataBr(f.vencimento)}${Number(f.pago) > 0 ? ` · pago ${moeda(f.pago)}` : ""}</span></span><span>${moeda(f.total)}</span></div>`).join("");
    const compras = (d.compras || []).map((x) => `<div class="pd-linha"><span><a href="${base()}/financial/corporate_card_purchases/view/${escapar(x.id)}">${escapar(x.descricao)}</a>`
        + `<span class="d-block small text-muted">${dataBr(x.data)}${x.portador ? ` · ${escapar(x.portador)}` : ""}${Number(x.parcelas) > 1 ? ` · ${escapar(x.parcelas)}x` : ""}</span></span><span>${moeda(x.valor)}</span></div>`).join("");
    const corpo = [
        bloco("Limite", [
            linha("Limite", moeda(l.limite)),
            linha("Usado", moeda(l.usado)),
            linha("Disponível", `<b class="${Number(l.disponivel) < 0 ? "text-danger" : ""}">${moeda(l.disponivel)}</b>`),
            barraLimite(l.limite, l.usado),
            `<div class="small text-muted mt-1">Usado = compras não pagas das faturas abertas (${moeda(l.abertas)}) + faturas fechadas a pagar (${moeda(l.fechadas)}).</div>`,
        ].join("")),
        bloco("Cartão", [
            linha("Emissor", grid.emissor_nome ? escapar(grid.emissor_nome) : `cód. ${escapar(c.emissor)}`),
            linha("Empresa", escapar(grid.empresa_nome || c.filial)),
            linha("Ciclo", `Fecha dia ${escapar(c.dia_fechamento)} · vence dia ${escapar(c.dia_vencimento)}`),
            linha("Comprovante", c.comprovante_obrigatorio === "S" ? "Obrigatório para fechar a fatura" : "Opcional"),
            linha("Acima do limite", c.limite_acao === "B" ? "Bloqueia a compra" : "Só avisa"),
            linha("Aprovação por alçada", c.aprovacao_alcada === "F" ? "Pela fatura" : "A cada título (compra)"),
        ].join("")),
        bloco("Portadores", portadores ? `<ul class="mb-0 pl-3">${portadores}</ul>` : '<span class="text-muted">Nenhum portador.</span>'),
        bloco("Faturas recentes", faturas || '<span class="text-muted">Nenhuma fatura ainda.</span>'),
        bloco(d.compras_restritas ? "Últimas compras suas" : "Últimas compras", compras || '<span class="text-muted">Nenhuma compra.</span>'),
    ].join("");
    return {
        titulo: escapar(nomeCartao(c)),
        subtitulo: `${seloSituacao(c.ativo)} ${escapar(c.bandeira || "")}`,
        corpo,
        rodape: rodapePrevia({
            abrir: `${base()}/financial/corporate_cards/view/${c.id}`,
            rotuloAbrir: "Abrir cartão",
            editar: linkPermitido(`${base()}/financial/corporate_cards/edit/${c.id}`, "alterar"),
            menu: menuAcoes({ id: c.id, descricao: c.descricao, final: c.final, emissor: c.emissor }),
        }),
    };
}

export function criarPrevia() {
    return criarPainelDetalhe({
        chave: "cartoes_corporativos",
        carregar: async (id) => {
            const r = await api_requisicao("GET", `/cartao_corporativo/${id}/resumo`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return r.dados;
        },
        desenhar,
    });
}
