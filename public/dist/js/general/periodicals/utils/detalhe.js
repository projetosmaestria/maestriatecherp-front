import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { rodapePrevia, escapar, base, moeda, dataBr } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";

/*
 * Prévia do periódico na listagem (GET /editora/periodico/:id): publicação, valores, planos de assinatura, uso e as
 * últimas edições, sem sair da grid. O desktop não tem menu de contexto nesta tela, então a prévia não tem
 * "Mais ações".
 */

const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");

function desenhar(d) {
    const selos = [
        d.ativo === "N" ? '<span class="badge badge-secondary">Inativo</span>' : '<span class="badge badge-success">Ativo</span>',
        d.permitir_assinaturas === "S" ? '<span class="badge badge-info">Assinaturas</span>' : "",
        d.definir_como_servico === "S" ? '<span class="badge badge-light border">Serviço</span>' : "",
    ].join(" ");
    const planos = d.planos.map((p) => `
        <div class="small mb-1">
            <strong>${escapar(p.periodicidade_nome)}</strong> · ${p.quantidade_edicoes} edição(ões)${p.midia_nome ? ` · ${escapar(p.midia_nome)}` : ""}
            <div class="text-muted">${escapar(p.tabela_nome)} · ${moeda(p.valor)}${p.valor_promocao ? ` · promoção ${moeda(p.valor_promocao)}${p.validade ? ` até ${dataBr(p.validade)}` : ""}` : ""}</div>
        </div>`).join("");
    const edicoes = d.edicoes.map((e) => `<div class="small">${escapar(e.nome || `Edição ${e.codigo}`)}${e.lancamento ? ` <span class="text-muted">· ${dataBr(e.lancamento)}</span>` : ""}</div>`).join("");
    const uso = d.uso.map((u) => linha(u.rotulo.charAt(0).toUpperCase() + u.rotulo.slice(1), String(u.qtd))).join("");
    return {
        titulo: escapar(d.nome) || `Periódico ${d.codigo}`,
        subtitulo: `${selos}<div class="mt-1">Periódico ${d.codigo} · ${escapar(d.tipo_nome)} · ${escapar(d.periodicidade_nome)}</div>`,
        corpo: [
            bloco("Publicação", [
                linha("Editor responsável", escapar(d.editor_nome) || "—"),
                linha("Dia de publicação", d.dia_publicacao ? String(d.dia_publicacao) : ""),
                linha("Início", dataBr(d.data_inicio)), linha("Fim", dataBr(d.data_fim)),
                linha("Valor do exemplar", moeda(d.valor_exemplar)),
            ].join("")),
            d.definir_como_servico === "S" ? bloco("Como serviço", [
                linha("Serviço", d.servico_id ? `${d.servico_id} - ${escapar(d.servico_nome)}` : "—"), linha("Valor do serviço", moeda(d.valor_servico)),
            ].join("")) : "",
            d.permitir_assinaturas === "S" ? bloco(`Planos de assinatura (${d.planos.length})`, planos || '<div class="small text-muted">Nenhum plano cadastrado.</div>') : "",
            bloco("Uso", uso),
            edicoes ? bloco("Últimas edições", edicoes) : "",
        ].join(""),
        rodape: rodapePrevia({
            abrir: `${base()}/general/periodicals/view/${d.codigo}`, rotuloAbrir: "Abrir periódico",
            editar: linkPermitido(`${base()}/general/periodicals/edit/${d.codigo}`, "alterar"),
        }),
    };
}

export function criarPrevia() {
    return criarPainelDetalhe({
        chave: "editora_periodicos",
        carregar: async (id) => {
            const r = await api_requisicao("GET", `/editora/periodico/${id}`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return r.dados;
        },
        desenhar,
    });
}
