import { escapar, moeda, dataBr } from "../../../helpers/acoes_registro.js";
import { api_get } from "../../../helpers/api/get.js";

/*
 * Definição de cada aba de cadastro das alçadas (API /alcadas/{entidade}): colunas da grid, campos do formulário
 * (em modal) e validações básicas — a API confere tudo de novo e devolve 422 com a lista dos problemas.
 */

export const hoje = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const selo = (texto, cor) => `<span class="badge badge-${cor}">${escapar(texto)}</span>`;
const seloAtivo = (r) => (r.ativo === "N" ? selo("Inativo", "secondary") : selo("Ativo", "success"));
const vinculo = (id, nome, vazio) => (Number(id)
    ? `<span title="${escapar(id)}">${escapar(nome || `Código ${id}`)}</span>`
    : `<span class="text-muted">${vazio}</span>`);
const vinculoTexto = (id, nome, vazio) => (Number(id) ? `${nome || `Código ${id}`}` : vazio);
const titulo = (principal, sub) => `<div class="grid-titulo">${principal}</div>${sub ? `<div class="grid-subtitulo">${sub}</div>` : ""}`;

/** Situação do substituto: Cancelado, Vigente, Programado (começa depois de hoje) ou Encerrado. */
export function situacaoSubstituto(r) {
    if (r.cancelado === "S") return ["Cancelado", "secondary"];
    if (r.vigente === "S") return ["Vigente", "success"];
    return String(r.inicio || "") > hoje() ? ["Programado", "info"] : ["Encerrado", "light border"];
}

const faixa = (r) => {
    const min = Number(r.valor_min) || 0;
    const max = Number(r.valor_max) || 0;
    if (!max) return `acima de ${moeda(min)}`;
    return `${moeda(min)} a ${moeda(max)}`;
};

// Opções dos selects que dependem de outros cadastros (carregadas ao abrir o formulário)
async function opcoesNiveis(vazio) {
    const r = await api_get("/alcadas/niveis", {});
    const lista = r && Array.isArray(r.data) ? r.data : [];
    return [
        ...(vazio ? [{ valor: "0", texto: vazio }] : [{ valor: "", texto: "Escolha o nível" }]),
        ...lista.map((n) => ({ valor: String(n.id), texto: `${n.codigo} - ${n.nome} (${faixa(n)})${n.ativo === "N" ? " — inativo" : ""}` })),
    ];
}

async function opcoesAprovadores() {
    const r = await api_get("/alcadas/aprovadores", { ativo: "S" });
    const lista = r && Array.isArray(r.data) ? r.data : [];
    const vistos = new Map();
    lista.forEach((a) => {
        const atual = vistos.get(a.usuario_id) || { nome: a.usuario_nome, niveis: [] };
        if (a.nivel && !atual.niveis.includes(a.nivel)) atual.niveis.push(a.nivel);
        vistos.set(a.usuario_id, atual);
    });
    return [
        { valor: "", texto: "Escolha o aprovador afastado" },
        ...[...vistos.entries()].sort((a, b) => String(a[1].nome).localeCompare(String(b[1].nome), "pt-BR"))
            .map(([id, v]) => ({ valor: String(id), texto: `${id} - ${v.nome || ""} (${v.niveis.join(", ")})` })),
    ];
}

const ESCALONA = [
    { valor: "0", texto: "Não escalona" },
    ...[1, 2, 3, 4, 5].map((n) => ({ valor: String(n), texto: `+${n} ${n === 1 ? "nível" : "níveis"} acima` })),
];

const ativo = { id: "ativo", rotulo: "Ativo", tipo: "sn", padrao: "S", col: "col-md-4", ajuda: "Inativo deixa de valer, mas fica no histórico." };
const vinculos = (ajuda) => [
    { id: "filial", rotulo: "Empresa", tipo: "busca", busca: "filial", vazio: "Todas as empresas", col: "col-md-6", nome: "filial_nome" },
    { id: "plano_id", rotulo: "Plano financeiro", tipo: "busca", busca: "plano_id", vazio: "Todos os planos", col: "col-md-6", nome: "plano_nome", ajuda: ajuda.plano },
    { id: "centro_custo_id", rotulo: "Centro de custo", tipo: "busca", busca: "centro_custo_id", vazio: "Todos os centros de custo", col: "col-md-6", nome: "centro_custo_nome" },
    { id: "projeto_id", rotulo: "Projeto (obra)", tipo: "busca", busca: "projeto_id", vazio: "Todos os projetos", col: "col-md-6", nome: "projeto_nome" },
];

export const CADASTROS = {
    niveis: {
        singular: "nível", novo: "Novo nível", tabela: "alcada_nivel",
        rotulo: (r) => `${r.codigo} - ${r.nome}`,
        colunas: [
            { titulo: "Nível", prioridade: 1, valor: (r) => Number(r.ordem), html: (r) => titulo(`${escapar(r.codigo)} · ${escapar(r.nome)}`, `${r.ordem}º na cadeia`) },
            { titulo: "Faixa de valor", prioridade: 2, classe: "text-nowrap", valor: (r) => Number(r.valor_min), html: (r) => `<span class="grid-numero">${escapar(faixa(r))}</span>` },
            { titulo: "Prazo para decidir", classe: "text-right text-nowrap", valor: (r) => Number(r.horas_sla), html: (r) => `<span class="grid-numero">${Number(r.horas_sla)} h</span>` },
            { titulo: "Aprovadores", classe: "text-right", valor: (r) => Number(r.qtd_aprovadores), html: (r) => (Number(r.qtd_aprovadores)
                ? `<span class="grid-numero">${Number(r.qtd_aprovadores)}</span>` : selo("Sem aprovador", "warning")) },
            { titulo: "Situação", prioridade: 3, valor: (r) => r.ativo, html: seloAtivo },
        ],
        campos: [
            { id: "codigo", rotulo: "Sigla", tipo: "texto", obrigatorio: true, max: 10, col: "col-md-4", ajuda: "Curta, ex.: N1." },
            { id: "nome", rotulo: "Nome", tipo: "texto", obrigatorio: true, max: 60, col: "col-md-8", ajuda: "Ex.: Coordenação, Gerência, Diretoria." },
            { id: "ordem", rotulo: "Ordem na cadeia", tipo: "numero", obrigatorio: true, min: 1, maxNum: 99, col: "col-md-4", ajuda: "1 é o primeiro a decidir; não pode repetir entre os ativos." },
            { id: "valor_min", rotulo: "Valor a partir de (R$)", tipo: "moeda", padrao: "0", col: "col-md-4" },
            { id: "valor_max", rotulo: "Valor até (R$)", tipo: "moeda", padrao: "0", col: "col-md-4", ajuda: "0 = sem teto (o último nível)." },
            { id: "horas_sla", rotulo: "Prazo para decidir (horas)", tipo: "numero", obrigatorio: true, min: 1, maxNum: 720, padrao: "24", col: "col-md-4", ajuda: "Vencido o prazo, o aprovador e o Financeiro são avisados." },
            ativo,
        ],
        validar: (d) => (Number(d.valor_max) > 0 && Number(d.valor_max) < Number(d.valor_min) ? ['O "Valor até" deve ser maior que o "Valor a partir de" (0 = sem teto)'] : []),
    },
    regras: {
        singular: "regra", novo: "Nova regra", tabela: "alcada_regra",
        rotulo: (r) => r.descricao,
        colunas: [
            { titulo: "Regra", prioridade: 1, valor: (r) => r.descricao, html: (r) => titulo(escapar(r.descricao), `Regra ${r.id}`) },
            { titulo: "Empresa", valor: (r) => vinculoTexto(r.filial, r.filial_nome, "Todas"), html: (r) => vinculo(r.filial, r.filial_nome, "Todas") },
            { titulo: "Plano financeiro", valor: (r) => vinculoTexto(r.plano_id, r.plano_nome, "Todos"), html: (r) => vinculo(r.plano_id, r.plano_nome, "Todos") },
            { titulo: "Centro de custo", valor: (r) => vinculoTexto(r.centro_custo_id, r.centro_custo_nome, "Todos"), html: (r) => vinculo(r.centro_custo_id, r.centro_custo_nome, "Todos") },
            { titulo: "Projeto (obra)", valor: (r) => vinculoTexto(r.projeto_id, r.projeto_nome, "Todos"), html: (r) => vinculo(r.projeto_id, r.projeto_nome, "Todos") },
            { titulo: "Efeito", prioridade: 2, valor: (r) => `${r.nivel_minimo || ""}${r.escalona}`, html: (r) => [
                Number(r.nivel_minimo_id) ? `Nível mínimo <strong>${escapar(r.nivel_minimo || r.nivel_minimo_id)}</strong>` : "",
                Number(r.escalona) ? `+${Number(r.escalona)} ${Number(r.escalona) === 1 ? "nível" : "níveis"} acima` : "",
            ].filter(Boolean).join("<br>") || '<span class="text-muted">—</span>' },
            { titulo: "Situação", prioridade: 3, valor: (r) => r.ativo, html: seloAtivo },
        ],
        campos: [
            { id: "descricao", rotulo: "Descrição", tipo: "texto", obrigatorio: true, max: 100, col: "col-12", ajuda: "Ex.: Obras acima de N2, Despesas com viagens." },
            ...vinculos({ plano: "Vale também para as contas filhas do plano escolhido." }),
            { id: "nivel_minimo_id", rotulo: "Nível mínimo", tipo: "select", opcoes: () => opcoesNiveis("Só pelo valor (sem mínimo)"), padrao: "0", col: "col-md-6", ajuda: "O título nunca fica abaixo deste nível, mesmo com valor baixo." },
            { id: "escalona", rotulo: "Escalonamento", tipo: "select", opcoes: async () => ESCALONA, padrao: "0", col: "col-md-6", ajuda: "Sobe a cadeia N níveis acima do exigido pelo valor (ou pelo mínimo)." },
            ativo,
        ],
        validar: (d) => {
            const p = [];
            if (!Number(d.filial) && !Number(d.plano_id) && !Number(d.centro_custo_id) && !Number(d.projeto_id)) p.push("Informe ao menos um critério: empresa, plano financeiro, centro de custo ou projeto");
            if (!Number(d.nivel_minimo_id) && !Number(d.escalona)) p.push("Informe o nível mínimo ou o escalonamento (senão a regra não muda nada)");
            return p;
        },
    },
    aprovadores: {
        singular: "aprovador", novo: "Novo aprovador", tabela: "alcada_aprovador",
        rotulo: (r) => `${r.usuario_nome || r.usuario_id} (${r.nivel || r.nivel_id})`,
        colunas: [
            { titulo: "Aprovador", prioridade: 1, valor: (r) => r.usuario_nome, html: (r) => titulo(escapar(r.usuario_nome || `Usuário ${r.usuario_id}`), `Código ${r.usuario_id}`) },
            { titulo: "Nível", prioridade: 2, valor: (r) => r.nivel, html: (r) => `<strong>${escapar(r.nivel || r.nivel_id)}</strong>` },
            { titulo: "Alçada", valor: (r) => r.plena, html: (r) => (r.plena === "S" ? selo("Plena", "primary") : selo("Compartilhada", "light border")) },
            { titulo: "Empresa", valor: (r) => vinculoTexto(r.filial, r.filial_nome, "Todas"), html: (r) => vinculo(r.filial, r.filial_nome, "Todas") },
            { titulo: "Centro de custo", valor: (r) => vinculoTexto(r.centro_custo_id, r.centro_custo_nome, "Todos"), html: (r) => vinculo(r.centro_custo_id, r.centro_custo_nome, "Todos") },
            { titulo: "Projeto (obra)", valor: (r) => vinculoTexto(r.projeto_id, r.projeto_nome, "Todos"), html: (r) => vinculo(r.projeto_id, r.projeto_nome, "Todos") },
            { titulo: "Vigência", classe: "text-nowrap", valor: (r) => r.vigencia_ini, html: (r) => `<span class="grid-numero">${dataBr(r.vigencia_ini)}</span><div class="grid-subtitulo">${r.vigencia_fim ? `até ${dataBr(r.vigencia_fim)}` : "sem fim"}</div>` },
            { titulo: "Situação", prioridade: 3, valor: (r) => `${r.ativo}${r.vigente}`, html: (r) => (r.ativo === "N" ? selo("Inativo", "secondary")
                : r.vigente === "S" ? selo("Vigente", "success") : selo("Fora da vigência", "warning")) },
        ],
        campos: [
            { id: "usuario_id", rotulo: "Usuário", tipo: "busca", busca: "usuario", obrigatorio: true, vazio: "Clique para buscar", col: "col-md-8", nome: "usuario_nome" },
            { id: "nivel_id", rotulo: "Nível", tipo: "select", obrigatorio: true, opcoes: () => opcoesNiveis(null), col: "col-md-4" },
            { id: "plena", rotulo: "Alçada plena", tipo: "sn", padrao: "N", col: "col-12", ajuda: "Plena: decide sozinho até o próprio nível (dispensa os passos abaixo dele). Compartilhada: aprova só o próprio passo e o título segue a cadeia." },
            ...vinculos({ plano: "" }).filter((c) => c.id !== "plano_id"),
            { id: "vigencia_ini", rotulo: "Vigência a partir de", tipo: "data", obrigatorio: true, padrao: hoje, col: "col-md-4" },
            { id: "vigencia_fim", rotulo: "Vigência até", tipo: "data", col: "col-md-4", ajuda: "Vazio = sem fim." },
            ativo,
        ],
        validar: (d) => (d.vigencia_fim && d.vigencia_fim < d.vigencia_ini ? ["A vigência final deve ser depois da inicial"] : []),
    },
    substitutos: {
        singular: "substituto", novo: "Novo substituto", tabela: "alcada_substituto",
        rotulo: (r) => `${r.titular_nome || r.titular_id} → ${r.substituto_nome || r.substituto_id}`,
        colunas: [
            { titulo: "Aprovador afastado", prioridade: 1, valor: (r) => r.titular_nome, html: (r) => titulo(escapar(r.titular_nome || `Usuário ${r.titular_id}`), `Código ${r.titular_id}`) },
            { titulo: "Substituto", prioridade: 2, valor: (r) => r.substituto_nome, html: (r) => titulo(escapar(r.substituto_nome || `Usuário ${r.substituto_id}`), `Código ${r.substituto_id}`) },
            { titulo: "Período", classe: "text-nowrap", valor: (r) => r.inicio, html: (r) => `<span class="grid-numero">${dataBr(r.inicio)} a ${dataBr(r.fim)}</span>` },
            { titulo: "Motivo", valor: (r) => r.motivo, html: (r) => escapar(r.motivo || "") },
            { titulo: "Situação", prioridade: 3, valor: (r) => situacaoSubstituto(r)[0], html: (r) => selo(...situacaoSubstituto(r)) },
        ],
        campos: [
            { id: "titular_id", rotulo: "Aprovador afastado", tipo: "select", obrigatorio: true, opcoes: opcoesAprovadores, col: "col-md-6", ajuda: "Só quem é aprovador ativo de algum nível." },
            { id: "substituto_id", rotulo: "Substituto", tipo: "busca", busca: "usuario", obrigatorio: true, vazio: "Clique para buscar", col: "col-md-6", nome: "substituto_nome" },
            { id: "inicio", rotulo: "Início do afastamento", tipo: "data", obrigatorio: true, padrao: hoje, col: "col-md-4" },
            { id: "fim", rotulo: "Fim do afastamento", tipo: "data", obrigatorio: true, col: "col-md-4" },
            { id: "cancelado", rotulo: "Cancelado", tipo: "sn", padrao: "N", col: "col-md-4", ajuda: "Encerra a substituição antes do fim." },
            { id: "motivo", rotulo: "Motivo", tipo: "textarea", max: 200, col: "col-12", ajuda: "Ex.: férias, licença, viagem." },
        ],
        validar: (d) => {
            const p = [];
            if (d.titular_id && String(d.titular_id) === String(d.substituto_id)) p.push("O substituto deve ser outra pessoa");
            if (d.inicio && d.fim && d.fim < d.inicio) p.push("O fim deve ser depois do início");
            return p;
        },
    },
    motivos: {
        singular: "motivo", novo: "Novo motivo", tabela: "motivo_reprovacao",
        rotulo: (r) => r.descricao,
        colunas: [
            { titulo: "Motivo de reprovação", prioridade: 1, valor: (r) => r.descricao, html: (r) => titulo(escapar(r.descricao)) },
            { titulo: "Ordem", classe: "text-right", valor: (r) => Number(r.ordem), html: (r) => `<span class="grid-numero">${Number(r.ordem)}</span>` },
            { titulo: "Situação", prioridade: 2, valor: (r) => r.ativo, html: seloAtivo },
        ],
        campos: [
            { id: "descricao", rotulo: "Descrição", tipo: "texto", obrigatorio: true, max: 100, col: "col-md-9", ajuda: "Ex.: Divergência de valor, Falta documento fiscal." },
            { id: "ordem", rotulo: "Ordem", tipo: "numero", min: 0, maxNum: 999, padrao: "0", col: "col-md-3", ajuda: "Posição na lista." },
            ativo,
        ],
        validar: () => [],
    },
};
