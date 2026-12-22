/*
 * Pedagogia > Cursos, Disciplinas, Salas de Aula, Turmas e Pautas (App\Controllers\Pedagogia\Cadastros): o que muda de um
 * cadastro para outro na listagem (index.js) e no formulário (form.js). API: controllers/pedagogia/cadastros (/curso,
 * /pacote, /pacote_sub, /disciplina, /sala, /turma, /pauta, /reposicao, /presenca, /avaliacao, /extra_classe...).
 *
 *   api        recurso da API
 *   tela       chave dos filtros salvos e das colunas da grid (TELAS da API)
 *   singular/plural/genero  textos do resumo e das mensagens
 *   subtitulo(r)  linha secundária da coluna principal da grid
 *   campos     campos simples do formulário: id -> tipo (texto | sn | inteiro)
 *   opcoes     selects preenchidos por GET <api>/opcoes: id -> lista da resposta
 *   obrigatorios [[campo do foco, rótulo, (dados) => válido]]
 *   extras     listas e regras próprias do formulário (curso.js, disciplina.js, sala.js, turma.js) { iniciar?, coletar, preencher, validar, aoDuplicar?, aposSalvar? }
 *   ordemInicial  { coluna, direcao } da grid ao abrir (padrão: a coluna principal, crescente)
 *   previa     painel lateral da listagem (curso.js, disciplina.js, sala.js) { carregar, desenhar }
 *   maisAcoes(r)  grupos do menu "Mais ações" ([[título, [[ação, ícone, texto]]]]; ação = data-aviso-<ação> da .tela)
 *   acao(acao, r, { recarregar }) o que cada item do menu faz
 *   rotaVer/rotaEditar(codigo), colunaAcoes(r, menu), rodapePrevia(d, menu), aoIniciar({ lerFiltros, tabela })  telas sem
 *              formulário de cadastro (Pautas: a aula abre na tela da chamada)
 *   textoRemocao(registros)  linha a mais na confirmação de remover os selecionados (Avaliações: as notas que saem junto)
 *   mensagemDaApi  ao incluir, mostra a mensagem da API em vez de "Cadastro nº N incluído" (Transferências)
 */
import { abrirTelaFiltrada, condicaoEm, janela, falhou, consultar, tabela, dataBr } from "../../helpers/acoes_registro.js";
import { horasMinutos } from "../../helpers/buscas/disciplina.js";
import { extrasCurso, carregarResumoCurso, desenharResumoCurso } from "./curso.js";
import { extrasDisciplina, carregarResumoDisciplina, desenharResumoDisciplina } from "./disciplina.js";
import { extrasSala, carregarResumoSala, desenharResumoSala } from "./sala.js";
import { extrasTurma, carregarResumoTurma, desenharResumoTurma, MAIS_ACOES_TURMA, acaoTurma, seloAndamento } from "./turma.js";
import { DESENHOS_REPOSICAO, colunaAcoesReposicao, carregarResumoReposicao, desenharResumoReposicao, rodapePreviaReposicao, MAIS_ACOES_REPOSICAO, acaoReposicao, alterarReposicao, iniciarReposicoes } from "./reposicao.js";
import { DESENHOS_PRESENCA, colunaAcoesPresenca, carregarResumoPresenca, desenharResumoPresenca, rodapePreviaPresenca, MAIS_ACOES_PRESENCA, acaoPresenca, iniciarPresencas } from "./presenca.js";
import { DESENHOS_PAUTA, colunaAcoesPauta, carregarResumoPauta, desenharResumoPauta, rodapePreviaPauta, MAIS_ACOES_PAUTA, acaoPauta, iniciarRelatoriosPauta, rotaChamada } from "./pauta.js";
import { extrasAvaliacao, DESENHOS_AVALIACAO, carregarResumoAvaliacao, desenharResumoAvaliacao, MAIS_ACOES_AVALIACAO, acaoAvaliacao, textoRemocaoAvaliacao, iniciarAvaliacoes } from "./avaliacao.js";
import { extrasTransferencia, DESENHOS_TRANSFERENCIA, carregarResumoTransferencia, desenharResumoTransferencia, rodapePreviaTransferencia, MAIS_ACOES_TRANSFERENCIA, acaoTransferencia, textoRemocaoTransferencia, iniciarTransferencias } from "./transferencia.js";
import { extrasAtividade, DESENHOS_ATIVIDADE, carregarResumoAtividade, desenharResumoAtividade, MAIS_ACOES_ATIVIDADE, acaoAtividade } from "./extra_classe.js";
import { extrasMatricula, carregarResumoMatricula, desenharResumoMatricula, MAIS_ACOES_MATRICULA, acaoMatricula, iniciarMatriculas } from "./extra_matricula.js";

export function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

const qtd = (n, um, varios) => `${Number(n || 0).toLocaleString("pt-BR")} ${Number(n) === 1 ? um : varios}`;
export const FORMATOS = { MODULAR: "Modular", REGULAR: "Regular" };
export const AVALIACOES = { "POR PACOTE": "Por pacote", "POR DISCIPLINA": "Por disciplina" };
const base = () => window.base_url || "";

// Turmas do curso (janela): as 5 mais recentes vêm na prévia; a janela mostra as mesmas com o total
async function turmasDoCurso(r) {
    const $m = janela("Turmas do curso", escapar(`${r.descricao} (${r.sigla})`), "modal-lg");
    try {
        const d = await consultar(`/curso/${encodeURIComponent(r.codigo)}/resumo`);
        const linhas = (d.turmas || []).map((t) => `<tr><td><div class="grid-titulo">${escapar(t.descricao)}</div><div class="grid-subtitulo">Turma ${escapar(t.codigo)}</div></td>
            <td class="text-nowrap">${t.inicio ? dataBr(t.inicio) : "—"}${t.termino ? ` a ${dataBr(t.termino)}` : ""}</td>
            <td class="text-right">${escapar(t.capacidade || "")}</td></tr>`);
        $m.find(".modal-body").html(`${Number(d.qtd_turmas) > linhas.length ? `<p class="text-muted">As ${linhas.length} turmas mais recentes de ${qtd(d.qtd_turmas, "turma", "turmas")}. Todas ficam em Pedagogia &gt; Turmas.</p>` : ""}
            ${tabela([["Turma"], ["Período"], ["Vagas", true]], linhas, "Nenhuma turma usa este curso.")}`);
    } catch (e) {
        falhou($m, e);
    }
}

const cursosCom = (campo, r, rotulo) => abrirTelaFiltrada({
    chave: "pedagogia_cursos", rota: "pedagogia/cadastros/cursos",
    condicao: condicaoEm(campo, r.codigo, rotulo), filtros: { texto: "", formato: "", categoria: "", ativo: "" },
});

export const CADASTROS = {
    cursos: {
        api: "/curso", tela: "pedagogia_cursos", singular: "curso", plural: "cursos", genero: "o", foco: "descricao",
        subtitulo: (r) => [r.sigla, r.nome_categoria].filter(Boolean).join(" · "),
        prioridade: { descricao: 1, sigla: 3, formato: 4, codigo: 5, ativo: 5 },
        campos: {
            descricao: "texto", sigla: "texto", categoria: "texto", formato: "texto", tipo_avaliacao: "texto", idade_minima: "inteiro", aulas_matricula: "inteiro",
            relatorio: "texto", req_fundamental: "sn", req_ensinomedio: "sn", req_informatica: "sn", obs: "texto",
        },
        opcoes: { categoria: "categorias", relatorio: "relatorios" },
        inativos: { categoria: true },
        padrao: { formato: "MODULAR", tipo_avaliacao: "POR PACOTE", idade_minima: 0, aulas_matricula: 0, req_fundamental: "N", req_ensinomedio: "N", req_informatica: "N" },
        obrigatorios: [
            ["#descricao", "Descrição", (d) => d.descricao],
            ["#sigla", "Sigla (até 5 caracteres)", (d) => d.sigla && d.sigla.length <= 5],
            ["#categoria", "Categoria", (d) => d.categoria],
            ["#idade_minima", "Idade mínima (número inteiro de 0 a 150)", (d) => /^\d+$/.test(String(d.idade_minima)) && Number(d.idade_minima) <= 150],
            ["#aulas_matricula", "Aulas para matrícula (número inteiro)", (d) => d.aulas_matricula === "" || /^\d+$/.test(String(d.aulas_matricula))],
        ],
        extras: extrasCurso,
        previa: { carregar: carregarResumoCurso, desenhar: desenharResumoCurso },
        maisAcoes: () => [
            ["Consultar", [["turmas", "fa-users", "Turmas do curso"]]],
            ["Cadastro", [["duplicar", "fa-clone", "Duplicar curso"]]],
        ],
        acao(acao, r) {
            if (acao === "turmas") turmasDoCurso(r);
            else if (acao === "duplicar") location.href = `${base()}/pedagogia/cadastros/cursos/create?duplicar=${encodeURIComponent(r.codigo)}`;
        },
    },
    pacotes: {
        api: "/pacote", tela: "pedagogia_pacotes", singular: "pacote", plural: "pacotes", genero: "o", foco: "descricao",
        subtitulo: (r) => (Number(r.qtd_subpacotes) ? qtd(r.qtd_subpacotes, "sub-pacote", "sub-pacotes") : "Sem sub-pacotes"),
        prioridade: { descricao: 1, qtd_cursos: 3, codigo: 4, ativo: 4 },
        campos: { descricao: "texto" },
        padrao: {},
        obrigatorios: [["#descricao", "Descrição", (d) => d.descricao]],
        // Visualização: lista dos sub-pacotes do pacote
        aoCarregar(r) {
            const subs = r.subpacotes || [];
            $("#subpacotes_qtd").text(subs.length || "");
            if (subs.length) {
                $("#lista_subpacotes").html(`<ul class="list-group">${subs.map((s) => `<li class="list-group-item d-flex align-items-center">
                    <a class="flex-grow-1" href="${base()}/pedagogia/cadastros/sub_pacotes/view/${encodeURIComponent(s.codigo)}">${escapar(s.descricao)}</a>
                    ${s.ativo === "N" ? '<span class="badge badge-secondary">Inativo</span>' : ""}</li>`).join("")}</ul>`);
            }
        },
        maisAcoes: () => [
            ["Consultar", [["subpacotes", "fa-layer-group", "Sub-pacotes do pacote"], ["cursos", "fa-graduation-cap", "Cursos com o pacote"]]],
            ["Cadastro", [["novo-sub", "fa-plus", "Novo sub-pacote neste pacote"]]],
        ],
        acao(acao, r) {
            const rotulo = String(r.descricao || "").trim();
            if (acao === "subpacotes") {
                abrirTelaFiltrada({ chave: "pedagogia_sub_pacotes", rota: "pedagogia/cadastros/sub_pacotes", condicao: null, filtros: { texto: "", pacote: String(r.codigo), ativo: "" } });
            } else if (acao === "cursos") cursosCom("pacote", r, rotulo);
            else if (acao === "novo-sub") location.href = `${base()}/pedagogia/cadastros/sub_pacotes/create?pacote=${encodeURIComponent(r.codigo)}`;
        },
    },
    sub_pacotes: {
        api: "/pacote_sub", tela: "pedagogia_sub_pacotes", singular: "sub-pacote", plural: "sub-pacotes", genero: "o", foco: "pacote",
        subtitulo: (r) => (r.nome_pacote ? `Pacote ${r.nome_pacote}` : ""),
        prioridade: { descricao: 1, nome_pacote: 2, codigo: 4, ativo: 4 },
        campos: { pacote: "texto", descricao: "texto" },
        opcoes: { pacote: "pacotes" },
        inativos: { pacote: true },
        padrao: {},
        obrigatorios: [
            ["#pacote", "Pacote", (d) => d.pacote],
            ["#descricao", "Descrição", (d) => d.descricao],
        ],
        maisAcoes: () => [["Consultar", [["cursos", "fa-graduation-cap", "Cursos com o sub-pacote"]]]],
        acao(acao, r) {
            if (acao === "cursos") cursosCom("sub_pacote", r, `${String(r.nome_pacote || "").trim()} > ${String(r.descricao || "").trim()}`);
        },
    },
    disciplinas: {
        api: "/disciplina", tela: "pedagogia_disciplinas", singular: "disciplina", plural: "disciplinas", genero: "a", foco: "descricao",
        subtitulo: (r) => [r.sigla, Number(r.qtd_aulas) ? qtd(r.qtd_aulas, "aula", "aulas") : "Sem aulas"].filter(Boolean).join(" · "),
        prioridade: { descricao: 1, sigla: 3, carga_minutos: 4, codigo: 5, ativo: 5 },
        campos: { descricao: "texto", sigla: "texto", valor_hora: "texto" },
        padrao: { valor_hora: "" },
        obrigatorios: [
            ["#descricao", "Descrição", (d) => d.descricao],
            ["#sigla", "Sigla (até 5 caracteres)", (d) => d.sigla && d.sigla.length <= 5],
        ],
        extras: extrasDisciplina,
        previa: { carregar: carregarResumoDisciplina, desenhar: desenharResumoDisciplina },
        maisAcoes: () => [
            ["Consultar", [["cursos", "fa-graduation-cap", "Cursos com a disciplina"]]],
            ["Cadastro", [["duplicar", "fa-clone", "Duplicar disciplina"]]],
        ],
        acao(acao, r) {
            if (acao === "cursos") cursosCom("disciplina", r, `${String(r.descricao || "").trim()}${r.sigla ? ` (${String(r.sigla).trim()})` : ""}`);
            else if (acao === "duplicar") location.href = `${base()}/pedagogia/cadastros/disciplinas/create?duplicar=${encodeURIComponent(r.codigo)}`;
        },
    },
    salas: {
        api: "/sala", tela: "pedagogia_salas", singular: "sala", plural: "salas", genero: "a", foco: "descricao",
        subtitulo: (r) => [r.cidade_empresa, Number(r.qtd_turmas) ? qtd(r.qtd_turmas, "turma em andamento", "turmas em andamento") : ""].filter(Boolean).join(" · "),
        prioridade: { descricao: 1, nome_empresa: 2, minutos_semana: 3, codigo: 5, ativo: 4 },
        campos: { descricao: "texto", obs: "texto" },
        opcoes: { empresa: "empresas" },
        padrao: { obs: "" },
        obrigatorios: [
            ["#descricao", "Nome da sala", (d) => d.descricao],
            ["#empresa", "Empresa", (d) => d.empresa],
        ],
        extras: extrasSala,
        previa: { carregar: carregarResumoSala, desenhar: desenharResumoSala },
        maisAcoes: () => [["Cadastro", [["duplicar", "fa-clone", "Duplicar sala"]]]],
        acao(acao, r) {
            if (acao === "duplicar") location.href = `${base()}/pedagogia/cadastros/salas/create?duplicar=${encodeURIComponent(r.codigo)}`;
        },
    },
    turmas: {
        api: "/turma", tela: "pedagogia_turmas", singular: "turma", plural: "turmas", genero: "a", foco: "descricao",
        subtitulo: (r) => [r.sigla_curso || r.nome_curso, r.professores].filter(Boolean).join(" · "),
        prioridade: { descricao: 1, andamento: 2, data_inicio: 3, qtd_alunos: 3, codigo: 5 },
        ordemInicial: { coluna: "data_inicio", direcao: "desc" },
        campos: { descricao: "texto", empresa: "texto", curso: "texto", status: "texto", data_inicio: "texto", capacidade: "inteiro", permitir_matricula: "sn", obs: "texto" },
        opcoes: { empresa: "empresas", curso: "cursos", status: "status" },
        inativos: { curso: true },
        padrao: { capacidade: 0, permitir_matricula: "S", obs: "" },
        obrigatorios: [
            ["#descricao", "Nome da turma", (d) => d.descricao],
            ["#empresa", "Empresa", (d) => d.empresa],
            ["#curso", "Curso", (d) => d.curso],
            ["#data_inicio", "Data de início", (d) => d.data_inicio],
            ["#capacidade", "Capacidade (número inteiro, 0 = sem limite)", (d) => d.capacidade === "" || /^\d+$/.test(String(d.capacidade))],
        ],
        extras: extrasTurma,
        previa: { carregar: carregarResumoTurma, desenhar: desenharResumoTurma },
        maisAcoes: MAIS_ACOES_TURMA,
        acao: acaoTurma,
    },
    // Pautas: sem formulário; a aula abre na tela da chamada (pauta.js e ../pautas/chamada.js)
    pautas: {
        api: "/pauta", tela: "pedagogia_pautas", singular: "aula", plural: "aulas", genero: "a",
        subtitulo: (r) => [r.nome_curso, r.nome_empresa].filter(Boolean).join(" · "),
        prioridade: { data: 1, nome_turma: 2, situacao: 2, nome_disciplina: 3, presentes: 3, codigo: 5 },
        ordemInicial: { coluna: "data", direcao: "desc" },
        rotaVer: (codigo) => rotaChamada(codigo),
        rotaEditar: (codigo) => rotaChamada(codigo, true),
        colunaAcoes: colunaAcoesPauta,
        previa: { carregar: carregarResumoPauta, desenhar: desenharResumoPauta },
        rodapePrevia: rodapePreviaPauta,
        maisAcoes: MAIS_ACOES_PAUTA,
        acao: acaoPauta,
        aoIniciar: iniciarRelatoriosPauta,
    },
    // Reposições: sem formulário; agendar e alterar numa janela da listagem (reposicao.js e ../reposicoes/modal.js)
    reposicoes: {
        api: "/reposicao", tela: "pedagogia_reposicoes", singular: "reposição", plural: "reposições", genero: "a",
        subtitulo: (r) => `Contrato ${r.contrato}`,
        prioridade: { data: 1, nome_aluno: 1, presenca: 2, data_aula: 2, tipo: 3, nome_professor: 4, nome_sala: 5, codigo: 6 },
        ordemInicial: { coluna: "data", direcao: "asc" },
        colunaAcoes: colunaAcoesReposicao,
        previa: { carregar: carregarResumoReposicao, desenhar: desenharResumoReposicao },
        rodapePrevia: rodapePreviaReposicao,
        maisAcoes: MAIS_ACOES_REPOSICAO,
        acao: acaoReposicao,
        abrir: (codigo, r, recarregar) => alterarReposicao(codigo, recarregar),
        aoIniciar: iniciarReposicoes,
    },
    // Aluno x presença: cada aluno em cada aula lançada; sem formulário (as ações são as da chamada, presenca.js)
    presencas: {
        api: "/presenca", tela: "pedagogia_presencas", singular: "aluno na aula", plural: "alunos nas aulas", genero: "o",
        subtitulo: (r) => `Contrato ${r.contrato}`,
        ordemInicial: { coluna: "data", direcao: "desc" },
        prioridade: { data: 1, nome_aluno: 1, situacao: 2, contato: 2, faltas_consecutivas: 3, nome_disciplina: 4, nome_turma: 5, status_contrato: 5, nome_professor: 6 },
        colunaAcoes: colunaAcoesPresenca,
        previa: { carregar: carregarResumoPresenca, desenhar: desenharResumoPresenca },
        rodapePrevia: rodapePreviaPresenca,
        maisAcoes: MAIS_ACOES_PRESENCA,
        acao: acaoPresenca,
        // Duplo clique ou Enter: a chamada da aula
        abrir: (codigo, r) => acaoPresenca("pauta", r || { pauta: 0 }),
        aoIniciar: iniciarPresencas,
    },
    // Avaliações: uma por tipo em cada disciplina da turma, com as notas dos alunos no formulário (avaliacao.js)
    avaliacoes: {
        api: "/avaliacao", tela: "pedagogia_avaliacoes", singular: "avaliação", plural: "avaliações", genero: "a", foco: "turma",
        subtitulo: (r) => r.nome_disciplina || "",
        prioridade: { data: 1, nome_tipo: 1, nome_turma: 2, media_turma: 2, qtd_notas: 3, peso: 4, codigo: 6 },
        ordemInicial: { coluna: "data", direcao: "desc" },
        campos: { peso: "texto", data: "texto", obs: "texto" },
        opcoes: { tipo: "tipos" },
        inativos: { tipo: true },
        padrao: { obs: "" },
        extras: extrasAvaliacao,
        previa: { carregar: carregarResumoAvaliacao, desenhar: desenharResumoAvaliacao },
        maisAcoes: MAIS_ACOES_AVALIACAO,
        acao: acaoAvaliacao,
        textoRemocao: textoRemocaoAvaliacao,
        aoIniciar: iniciarAvaliacoes,
    },
    transferencias: {
        api: "/turma_transferencia", tela: "pedagogia_transferencias", singular: "transferência", plural: "transferências", genero: "a", foco: "obs",
        subtitulo: (r) => `Contrato ${r.contrato}`,
        prioridade: { data: 1, nome_aluno: 1, turmas: 2, nome_curso: 3, obs: 4, codigo: 6 },
        ordemInicial: { coluna: "data", direcao: "desc" },
        campos: { obs: "texto" },
        padrao: { obs: "" },
        mensagemDaApi: true, // "Transferência feita: … passou para a turma …"
        extras: extrasTransferencia,
        previa: { carregar: carregarResumoTransferencia, desenhar: desenharResumoTransferencia },
        rodapePrevia: rodapePreviaTransferencia,
        maisAcoes: MAIS_ACOES_TRANSFERENCIA,
        acao: acaoTransferencia,
        textoRemocao: textoRemocaoTransferencia,
        aoIniciar: iniciarTransferencias,
    },
    // Atividade extra classe (463): atividades com as aulas (extra_classe.js) e matrículas (extra_matricula.js)
    extra_classes: {
        api: "/extra_classe", tela: "pedagogia_extra_classes", singular: "atividade", plural: "atividades", genero: "a", foco: "descricao",
        subtitulo: (r) => (Number(r.qtd_aulas) ? `${qtd(r.qtd_aulas, "aula", "aulas")} · ${horasMinutos(r.carga_minutos)}` : "Sem aulas"),
        prioridade: { descricao: 1, andamento: 2, qtd_matriculas: 3, primeira_aula: 4, codigo: 6, ativo: 7 },
        campos: { descricao: "texto", tipo: "texto", capacidade: "inteiro", valor: "texto", concluido: "sn", permite_aluno: "sn", obs: "texto" },
        opcoes: { tipo: "tipos" },
        inativos: { tipo: true },
        padrao: { capacidade: "", valor: "", concluido: "N", permite_aluno: "S", obs: "" },
        obrigatorios: [
            ["#descricao", "Descrição", (d) => d.descricao],
            ["#tipo", "Tipo de atividade", (d) => d.tipo],
            ["#responsavel_texto", "Responsável", (d) => d.responsavel],
            ["#capacidade", "Capacidade (número inteiro, 0 = sem limite)", (d) => /^\d+$/.test(String(d.capacidade)) && Number(d.capacidade) <= 99999],
        ],
        extras: extrasAtividade,
        previa: { carregar: carregarResumoAtividade, desenhar: desenharResumoAtividade },
        maisAcoes: MAIS_ACOES_ATIVIDADE,
        acao: acaoAtividade,
    },
    extra_matriculas: {
        api: "/extra_classe_matricula", tela: "pedagogia_extra_matriculas", singular: "matrícula", plural: "matrículas", genero: "a", foco: "btn_buscar_atividade",
        subtitulo: (r) => [r.cidade, r.uf].filter(Boolean).join(" - "),
        prioridade: { nome_pessoa: 1, nome_atividade: 2, perc_presenca: 4, codigo: 6, ativo: 5 },
        campos: { obs: "texto" },
        padrao: { obs: "" },
        obrigatorios: [
            ["#atividade_texto", "Atividade", (d) => d.atividade],
            ["#pessoa_texto", "Aluno", (d) => d.pessoa],
        ],
        extras: extrasMatricula,
        previa: { carregar: carregarResumoMatricula, desenhar: desenharResumoMatricula },
        maisAcoes: MAIS_ACOES_MATRICULA,
        acao: acaoMatricula,
        aoIniciar: iniciarMatriculas,
    },
};

// Desenho das colunas próprias dos cadastros na grid
export const DESENHOS = {
    titulo: (c, r, def) => {
        const sub = def.subtitulo(r);
        // Selo de inativo junto ao nome (a coluna Situação pode ficar recolhida em telas estreitas)
        const selo = r.ativo === "N" ? ` <span class="badge badge-secondary align-middle">${def.genero === "a" ? "Inativa" : "Inativo"}</span>` : "";
        return `<div class="grid-titulo">${escapar(r[c.dado] || "—")}${selo}</div>${sub ? `<div class="grid-subtitulo">${escapar(sub)}</div>` : ""}`;
    },
    horas: (c, r) => (Number(r[c.dado]) ? `<span class="grid-numero">${horasMinutos(r[c.dado])}</span>` : '<span class="grid-subtitulo">—</span>'),
    formato: (c, r) => (r[c.dado] ? `<span class="badge ${r[c.dado] === "MODULAR" ? "badge-info" : "badge-light border"}">${escapar(FORMATOS[r[c.dado]] || r[c.dado])}</span>` : '<span class="grid-subtitulo">—</span>'),
    avaliacao: (c, r) => escapar(AVALIACOES[r[c.dado]] || ""),
    andamento: (c, r) => seloAndamento(r[c.dado]) || '<span class="grid-subtitulo">—</span>',
    // Status da turma: selo com a cor do cadastro de status (cor do Delphi: inteiro BGR)
    status: (c, r) => {
        if (!r[c.dado]) return '<span class="grid-subtitulo">—</span>';
        const cor = Number(r.cor_status) || 0;
        const hex = cor > 0 && cor !== 16777215 ? `#${[cor & 255, (cor >> 8) & 255, (cor >> 16) & 255].map((x) => x.toString(16).padStart(2, "0")).join("")}` : "";
        return `<span class="badge badge-light border">${hex ? `<i class="fas fa-circle mr-1" style="color:${hex};font-size:.6em;vertical-align:middle"></i>` : ""}${escapar(r[c.dado])}</span>${r.status_oculto === "S" ? ' <i class="fas fa-eye-slash text-muted" title="Status oculto na consulta de turmas"></i>' : ""}`;
    },
    ...DESENHOS_PAUTA,
    ...DESENHOS_REPOSICAO,
    ...DESENHOS_PRESENCA,
    ...DESENHOS_AVALIACAO,
    ...DESENHOS_TRANSFERENCIA,
    ...DESENHOS_ATIVIDADE,
    situacao: (c, r, def) => {
        const a = def && def.genero === "a" ? "a" : "o";
        return r[c.dado] === "N" ? `<span class="badge badge-secondary">Inativ${a}</span>` : `<span class="badge badge-success">Ativ${a}</span>`;
    },
};
