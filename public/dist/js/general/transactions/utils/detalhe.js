import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { escapar, base, rodapePrevia } from "../../../helpers/acoes_registro.js";
import { itensMenu } from "./acoes.js";

/*
 * Prévia da transação na listagem (painel lateral, helpers/painel_detalhe.js), com os dados de GET /transacoes/:id/resumo:
 * identificação (empresa pelo parâmetro EXIBIR_NOME_FILIAL), vínculos financeiros e de estoque, séries, configuração
 * principal (com as relações de CFOP e os grupos de serviço aceitos), onde a transação é usada e quantos
 * colaboradores a têm liberada. Rodapé com "Abrir cadastro", "Editar"
 * (035.03) e o menu "Mais ações" (Duplicar transação, 035.02).
 */

export async function carregarResumo(id) {
    const r = await api_requisicao("GET", `/transacoes/${encodeURIComponent(id)}/resumo`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar a prévia agora. Tente novamente; se continuar, avise o suporte." };
    return r.dados;
}

const linha = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>` : "");
const numero = (v) => (Number(v) || 0).toLocaleString("pt-BR");
const vinculo = (x) => (x ? `${escapar(x.nome)} <span class="grid-subtitulo">(${escapar(x.codigo)})</span>` : "");
const simNao = (v) => (v ? "Sim" : "Não");
const MOVIMENTO = { E: "Entrada", S: "Saída" };
const CLI_FOR = { C: "de cliente", F: "de fornecedor" };

export function desenharResumo(t) {
    const selos = [
        t.ativa === "N" ? '<span class="badge badge-secondary">Inativa</span>' : '<span class="badge badge-success">Ativa</span>',
        `<span class="badge badge-light border">${escapar(t.tipo_nome || t.tipo)}</span>`,
    ].join(" ");
    const titulo = `${escapar(t.nome)} ${selos}`;
    const subtitulo = `Cód. ${escapar(t.codigo)} · ${escapar(t.empresa_nome)}`;
    const c = t.configuracao || {};
    const usos = (t.usos || []).map((u) => linha(u.nome.charAt(0).toUpperCase() + u.nome.slice(1), numero(u.quantidade))).join("");
    const corpo = `
        <section class="pd-secao">
            <h3>Identificação</h3>
            ${linha("Natureza da operação", escapar(t.natureza))}
            ${linha("Movimento", escapar([MOVIMENTO[t.ent_sai], CLI_FOR[t.cli_for]].filter(Boolean).join(" ")))}
            ${linha("Séries", escapar((t.series || []).map((s) => s.nome).join(", ")) || '<span class="grid-subtitulo">Nenhuma</span>')}
        </section>
        <section class="pd-secao">
            <h3>Financeiro e estoque</h3>
            ${linha("Gera financeiro", simNao(c.gera_financeiro))}
            ${linha("Plano de contas", vinculo(t.plano_contas))}
            ${linha("Centro de custo", vinculo(t.centro_custo))}
            ${linha("Setor de estoque", vinculo(t.setor))}
            ${linha("Estoque", escapar(c.estoque))}
        </section>
        <section class="pd-secao">
            <h3>Configuração</h3>
            ${linha("Calcula tributos", simNao(c.tributa))}
            ${linha("Produtos / serviços", `${simNao(c.produtos)} / ${simNao(c.servicos)}`)}
            ${linha("Exige nota referenciada", simNao(c.referenciar))}
            ${linha("CFOPs preenchidos", numero(t.qtd_cfops))}
            ${linha("Relações de CFOP", numero(t.relacoes_cfop))}
            ${c.servicos ? linha("Grupos de serviço", (t.grupos_servico || []).length ? escapar(t.grupos_servico.map((g) => g.nome).join(", ")) : '<span class="grid-subtitulo">Todos</span>') : ""}
            ${linha("Entra nos painéis (BI)", simNao(c.gerar_bi))}
            ${linha("Faturar automático", simNao(c.faturar_automatico))}
            <p class="ajuda mb-0">As demais configurações fiscais estão em "Abrir cadastro" (alteradas no SAX desktop).</p>
        </section>
        <section class="pd-secao">
            <h3>Uso</h3>
            ${usos || '<p class="text-muted mb-1">Ainda não usada em notas, pedidos, MDF-e, PDV ou integrações.</p>'}
            ${linha("Colaboradores liberados", numero(t.vendedores))}
        </section>`;
    const rodape = rodapePrevia({
        abrir: `${base()}/general/transactions/view/${encodeURIComponent(t.id)}`,
        editar: linkPermitido(`${base()}/general/transactions/edit/${encodeURIComponent(t.id)}`, "alterar"),
        menu: itensMenu(t),
    });
    return { titulo, subtitulo, corpo, rodape };
}
