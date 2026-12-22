<?php

namespace App\Controllers\Pedagogia;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Pedagogia > Cursos, Disciplinas, Salas de Aula, Turmas, Pautas de chamada e Avaliações: cursos, pacotes, sub-pacotes, disciplinas, salas,
 * turmas e a listagem das aulas (pautas; a chamada de cada aula fica em App\Controllers\Pedagogia\Pautas)
 * (menus Cursos, Disciplinas, Salas de Aula e Turmas do SAX desktop, u_menupedagogico). Uma tela de
 * listagem e um formulário (create/edit/view) comuns, configurados por CADASTROS; os campos de cada formulário ficam
 * em app/Views/pedagogia/cadastros/campos/<cadastro>.php e o comportamento em public/dist/js/pedagogia/cadastros/.
 * API: controllers/pedagogia/cadastros (/curso, /pacote, /pacote_sub, /disciplina, /sala e /turma).
 *
 * "Novo cadastro de pacote/sub-pacote" do desktop é o botão Novo das listagens; "Lista de pacotes registrados" é o
 * relatório em PDF da exportação de Pacotes.
 *
 * Rotas: pedagogia/cadastros/<cadastro>, .../create, .../edit/:id, .../view/:id e .../exportar/{csv|xlsx|pdf}.
 */
class Cadastros extends BaseController
{
    protected $curl;

    // Permissões do Maestria ERP (o desktop não tinha código para estas telas): Aba Pedagógico > Cursos >
    // 1055 - Cursos e 1056 - Pacotes e sub-pacotes, e Aba Pedagógico > Disciplinas > 1057 - Disciplinas
    // (.01 Consultar, .02 Novo, .03 Alterar, .04 Excluir, .05 Relatórios)
    public const CADASTROS = [
        'cursos' => [
            'titulo' => 'Cursos', 'singular' => 'curso', 'novo' => 'Novo curso', 'artigo' => 'o',
            'subtitulo' => 'Cursos oferecidos pela escola: formato, pacotes, disciplinas, condições de parcelamento e empresas',
            'api' => 'curso', 'tela' => 'pedagogia_cursos', 'tabela' => 'curso', 'item' => '1055', 'relatorios' => '05',
            'busca' => 'Descrição, sigla ou código', 'ordem' => 'descricao', 'ajuda' => 'saxweb-cursos',
            'filtros' => [
                'formato' => ['Formato', ['' => 'Todos', 'MODULAR' => 'Modular', 'REGULAR' => 'Regular']],
                'categoria' => ['Categoria', ['' => 'Todas'], 'categorias'],
                'ativo' => ['Situação', ['S' => 'Ativos', 'N' => 'Inativos', '' => 'Todos']],
            ],
            'pdf_titulo' => 'Relação de cursos',
            'pdf' => [['Cód.', 'codigo', '6%', 'num'], ['Curso', 'descricao', '28%'], ['Sigla', 'sigla', '7%'], ['Categoria', 'nome_categoria', '14%'],
                ['Formato', 'formato', '9%', 'formato'], ['Pacotes', 'qtd_pacotes', '8%', 'num'], ['Disciplinas', 'qtd_disciplinas', '9%', 'num'],
                ['Carga horária', 'carga_minutos', '10%', 'horas'], ['Situação', 'ativo', '9%', 'situacao']],
            'remover' => 'Cursos usados em turmas, avaliações, orçamentos, contratos ou no CRM não podem ser removidos; nesse caso, inative o cadastro. Os pacotes, as disciplinas, as condições e as empresas do curso são removidos junto.',
        ],
        'pacotes' => [
            'titulo' => 'Pacotes', 'singular' => 'pacote', 'novo' => 'Novo pacote', 'artigo' => 'o',
            'subtitulo' => 'Pacotes que agrupam as disciplinas dos cursos modulares',
            'api' => 'pacote', 'tela' => 'pedagogia_pacotes', 'tabela' => 'pacote', 'item' => '1056', 'relatorios' => '05',
            'busca' => 'Descrição ou código', 'ordem' => 'descricao', 'ajuda' => 'saxweb-pacotes-e-sub-pacotes',
            'filtros' => ['ativo' => ['Situação', ['S' => 'Ativos', 'N' => 'Inativos', '' => 'Todos']]],
            // "Lista de pacotes registrados" do desktop
            'pdf_titulo' => 'Lista de pacotes registrados',
            'pdf' => [['Cód.', 'codigo', '8%', 'num'], ['Pacote', 'descricao', '40%'], ['Sub-pacotes', 'qtd_subpacotes', '11%', 'num'], ['Cursos', 'qtd_cursos', '10%', 'num'],
                ['Disciplinas', 'qtd_disciplinas', '11%', 'num'], ['Turmas', 'qtd_turmas', '10%', 'num'], ['Situação', 'ativo', '10%', 'situacao']],
            'remover' => 'Pacotes com sub-pacotes ou usados em cursos, turmas ou avaliações não podem ser removidos; nesse caso, inative o cadastro.',
        ],
        'sub_pacotes' => [
            'titulo' => 'Sub-pacotes', 'singular' => 'sub-pacote', 'novo' => 'Novo sub-pacote', 'artigo' => 'o',
            'subtitulo' => 'Divisões de um pacote (módulos, níveis) usadas nos cursos modulares',
            'api' => 'pacote_sub', 'tela' => 'pedagogia_sub_pacotes', 'tabela' => 'pacote_sub', 'item' => '1056', 'relatorios' => '05',
            'busca' => 'Sub-pacote, pacote ou código', 'ordem' => 'descricao', 'ajuda' => 'saxweb-pacotes-e-sub-pacotes',
            'filtros' => [
                'pacote' => ['Pacote', ['' => 'Todos'], 'pacotes'],
                'ativo' => ['Situação', ['S' => 'Ativos', 'N' => 'Inativos', '' => 'Todos']],
            ],
            'pdf_titulo' => 'Relação de sub-pacotes',
            'pdf' => [['Cód.', 'codigo', '8%', 'num'], ['Sub-pacote', 'descricao', '34%'], ['Pacote', 'nome_pacote', '28%'], ['Cursos', 'qtd_cursos', '10%', 'num'],
                ['Disciplinas', 'qtd_disciplinas', '10%', 'num'], ['Situação', 'ativo', '10%', 'situacao']],
            'remover' => 'Sub-pacotes usados em cursos ou em horários de turma não podem ser removidos; nesse caso, inative o cadastro.',
        ],
        'disciplinas' => [
            'titulo' => 'Disciplinas', 'singular' => 'disciplina', 'novo' => 'Nova disciplina', 'artigo' => 'a',
            'subtitulo' => 'Disciplinas dos cursos com as aulas, a duração de cada uma e o valor da hora-aula',
            'api' => 'disciplina', 'tela' => 'pedagogia_disciplinas', 'tabela' => 'disciplina', 'item' => '1057', 'relatorios' => '05',
            'busca' => 'Descrição, sigla ou código', 'ordem' => 'descricao', 'ajuda' => 'saxweb-disciplinas',
            'filtros' => [
                'curso' => ['Curso', ['' => 'Todos'], 'cursos'],
                'ativo' => ['Situação', ['S' => 'Ativas', 'N' => 'Inativas', '' => 'Todas']],
            ],
            'pdf_titulo' => 'Relação de disciplinas',
            'pdf' => [['Cód.', 'codigo', '7%', 'num'], ['Disciplina', 'descricao', '33%'], ['Sigla', 'sigla', '8%'], ['Hora-aula', 'valor_hora', '11%', 'moeda'],
                ['Aulas', 'qtd_aulas', '8%', 'num'], ['Carga horária', 'carga_minutos', '12%', 'horas'], ['Cursos', 'qtd_cursos', '9%', 'num'],
                ['Situação', 'ativo', '12%', 'situacao_f']],
            'remover' => 'Disciplinas usadas em cursos, contratos de aluno, pautas de chamada ou avaliações não podem ser removidas; nesse caso, inative o cadastro. As aulas e os conteúdos programáticos da disciplina são removidos junto.',
        ],
        'salas' => [
            'titulo' => 'Salas de aula', 'singular' => 'sala', 'novo' => 'Nova sala', 'artigo' => 'a',
            'subtitulo' => 'Salas de cada empresa, com a ocupação da semana pelas turmas',
            'api' => 'sala', 'tela' => 'pedagogia_salas', 'tabela' => 'sala', 'item' => '1058', 'relatorios' => '05',
            'busca' => 'Nome da sala, observações ou código', 'ordem' => 'descricao', 'ajuda' => 'saxweb-salas-de-aula',
            'filtros' => [
                'empresa' => ['Empresa', ['' => 'Todas'], 'empresas'],
                'ativo' => ['Situação', ['S' => 'Ativas', 'N' => 'Inativas', '' => 'Todas']],
            ],
            'pdf_titulo' => 'Relação de salas de aula',
            'pdf' => [['Cód.', 'codigo', '7%', 'num'], ['Sala', 'descricao', '30%'], ['Empresa', 'nome_empresa', '25%'], ['Turmas', 'qtd_turmas', '9%', 'num'],
                ['Ocupação semanal', 'minutos_semana', '15%', 'horas'], ['Situação', 'ativo', '14%', 'situacao_f']],
            'remover' => 'Salas usadas em horários de turma, de atividade extra classe ou em reposições de aula não podem ser removidas; nesse caso, inative o cadastro.',
        ],
        // Turmas (434 do desktop, u_cadastroturma): sem "ativo"; o status da turma faz esse papel
        'turmas' => [
            'titulo' => 'Turmas', 'singular' => 'turma', 'novo' => 'Nova turma', 'artigo' => 'a', 'sem_ativo' => true,
            'subtitulo' => 'Turmas dos cursos com os horários da semana, os alunos e as aulas previstas (pré-pauta)',
            'api' => 'turma', 'tela' => 'pedagogia_turmas', 'tabela' => 'turma', 'item' => '434', 'relatorios' => '05',
            'busca' => 'Nome da turma, curso, observações ou código', 'ordem' => 'data_inicio', 'ajuda' => 'saxweb-turmas',
            'filtros' => [
                'empresa' => ['Empresa', ['' => 'Todas'], 'empresas'],
                'curso' => ['Curso', ['' => 'Todos'], 'cursos'],
                'andamento' => ['Andamento', ['' => 'Todas', 'A_INICIAR' => 'A iniciar', 'EM_ANDAMENTO' => 'Em andamento', 'ENCERRADA' => 'Encerradas']],
                'status' => ['Status', ['' => 'Todos'], 'status'],
                'ocultos' => ['Status ocultos', ['N' => 'Sem as ocultas', 'S' => 'Mostrar']],
            ],
            'pdf_titulo' => 'Relação de turmas',
            'pdf' => [['Cód.', 'codigo', '6%', 'num'], ['Turma', 'descricao', '24%'], ['Curso', 'nome_curso', '17%'], ['Dias', 'dias', '13%'],
                ['Início', 'data_inicio', '8%', 'data'], ['Término', 'data_termino', '8%', 'data'], ['Alunos', 'qtd_alunos', '6%', 'num'],
                ['Andamento', 'andamento', '9%', 'andamento'], ['Status', 'nome_status', '9%']],
            'remover' => 'Turmas com aulas lançadas, com chamada ou manuais, com alunos (inclusive removidos ou transferidos), avaliações, reposições ou que deram origem a outra turma não podem ser removidas. As pré-pautas automáticas, os horários e as justificativas da turma são removidos junto.',
        ],
        // Pautas de chamada (1059 do Maestria ERP, u_consultapauta): as aulas nascem da pré-pauta da turma; aqui não há
        // "Novo" nem remoção — a chamada é lançada, alterada (181.01) ou excluída (180.01) na tela da aula (Pautas::chamada)
        'pautas' => [
            'titulo' => 'Pautas de chamada', 'singular' => 'aula', 'novo' => '', 'artigo' => 'a', 'sem_ativo' => true,
            'sem_novo' => true, 'sem_remover' => true, 'aviso_alterar' => '181.01', 'datas' => true,
            'subtitulo' => 'Aulas das turmas: lance a chamada, os conteúdos e o diário de classe, justifique faltas e agende reposições',
            'api' => 'pauta', 'tela' => 'pedagogia_pautas', 'tabela' => 'pauta', 'item' => '1059', 'relatorios' => '03',
            'busca' => 'Turma, curso, disciplina, professor ou número da pauta', 'ordem' => 'data_desc', 'ajuda' => 'saxweb-pautas-de-chamada',
            'filtros' => [
                'situacao' => ['Situação', ['' => 'Todas', 'PREVISTA' => 'Previstas', 'LANCADA' => 'Lançadas']],
                'empresa' => ['Empresa', ['' => 'Todas'], 'empresas'],
                'curso' => ['Curso', ['' => 'Todos'], 'cursos'],
                'turma' => ['Turma', ['' => 'Todas'], 'turmas'],
                'disciplina' => ['Disciplina', ['' => 'Todas'], 'disciplinas'],
                'professor' => ['Professor', ['' => 'Todos'], 'professores'],
            ],
            'pdf_titulo' => 'Pautas de chamada',
            'pdf' => [['Nº', 'codigo', '6%', 'num'], ['Aula', 'data', '12%', 'aula'], ['Turma', 'nome_turma', '22%'], ['Disciplina', 'nome_disciplina', '18%'],
                ['Professor', 'nome_professor', '16%'], ['Alunos', 'qtd_alunos', '6%', 'num'], ['Presentes', 'presentes', '7%', 'num'],
                ['Evasão', 'evasao', '6%', 'num'], ['Situação', 'situacao', '7%', 'situacao_pauta']],
            'pdf_orientacao' => 'landscape',
        ],
        // Reposições de aulas (desktop u_consultareposicao; permissões das Pautas: 1059.01 consultar, 1059.06 agendar,
        // alterar, excluir e presença, 1059.03 exportar e guia). Sem formulário: a reposição nasce da falta do aluno
        // ("Nova reposição" escolhe a falta) e é alterada num modal na própria listagem (cadastros/reposicao.js)
        'reposicoes' => [
            'titulo' => 'Reposições', 'singular' => 'reposição', 'novo' => 'Nova reposição', 'artigo' => 'a', 'sem_ativo' => true,
            'novo_modal' => true, 'perm_novo' => '1059.06', 'perm_excluir' => '1059.06', 'aviso_alterar' => '1059.06',
            'datas' => ['Reposições de', false],
            'subtitulo' => 'Aulas perdidas repostas em outra turma ou em um dia especial: agende, remarque e registre a presença',
            'api' => 'reposicao', 'tela' => 'pedagogia_reposicoes', 'tabela' => 'pauta_aula_reposicao', 'item' => '1059', 'relatorios' => '03',
            'busca' => 'Aluno, turma, disciplina, professor, sala ou número do contrato', 'ordem' => 'data', 'ajuda' => 'saxweb-reposicoes-de-aulas',
            'filtros' => [
                'momento' => ['Período', ['PROXIMAS' => 'Próximas', 'REALIZADAS' => 'Realizadas', '' => 'Todas']],
                'presenca' => ['Presença', ['' => 'Todas', 'AGUARDANDO' => 'Aguardando', 'COMPARECEU' => 'Compareceu', 'FALTOU' => 'Faltou']],
                'tipo' => ['Onde', ['' => 'Todas', 'OUTRA_TURMA' => 'Outra turma', 'DIA_ESPECIAL' => 'Dia especial']],
                'empresa' => ['Empresa', ['' => 'Todas'], 'empresas'],
                'curso' => ['Curso', ['' => 'Todos'], 'cursos'],
                'turma' => ['Turma da aula perdida', ['' => 'Todas'], 'turmas'],
                'turma_reposicao' => ['Turma da reposição', ['' => 'Todas'], 'turmas'],
                'professor' => ['Professor', ['' => 'Todos'], 'professores'],
            ],
            'remover' => 'Cada reposição removida desmarca a falta do aluno, fica registrada no histórico de observação dele e o status do contrato é refeito.',
            'pdf_titulo' => 'Agenda de reposições', 'pdf_corpo' => 'pedagogia/reposicoes/pdf_agenda',
        ],
        // Aluno x presença (desktop u_consultaAlunoPresenca; permissões das Pautas: 1059.01 consultar, 1059.05 justificar
        // e contato efetuado, 1059.06 reposição, 1059.03 exportar). Sem formulário nem remoção: as ações são as da
        // chamada, no menu da linha e nos botões de lote dos selecionados (cadastros/presenca.js)
        'presencas' => [
            'titulo' => 'Aluno x presença', 'singular' => 'aluno na aula', 'novo' => '', 'artigo' => 'o', 'sem_ativo' => true,
            'sem_novo' => true, 'sem_remover' => true, 'aviso_alterar' => '1059.06', 'lote_presenca' => true,
            'datas' => ['Aulas de', true, 30],
            'subtitulo' => 'Faltas e presenças de cada aluno nas aulas lançadas: faça o contato, justifique e agende reposições',
            'api' => 'presenca', 'tela' => 'pedagogia_presencas', 'tabela' => 'pauta_aula', 'item' => '1059', 'relatorios' => '03',
            'busca' => 'Aluno, turma, disciplina, professor ou número do contrato', 'ordem' => 'data_desc', 'ajuda' => 'saxweb-aluno-x-presenca',
            'filtros' => [
                'presenca' => ['Presença', ['FALTAS' => 'Faltas', 'PRESENCAS' => 'Presenças', '' => 'Todas']],
                'situacao' => ['Situação da falta', ['' => 'Todas', 'FALTA' => 'Sem justificativa e sem reposição', 'JUSTIFICADA' => 'Justificada',
                    'REPOSICAO_AGENDADA' => 'Reposição agendada', 'REPOSTA' => 'Reposta', 'FALTOU_REPOSICAO' => 'Faltou à reposição']],
                'contato' => ['Contato', ['' => 'Todos', 'N' => 'Pendente', 'S' => 'Efetuado']],
                'faltas_min' => ['Faltas seguidas', ['' => 'Qualquer', '2' => '2 ou mais', '3' => '3 ou mais', '5' => '5 ou mais']],
                'empresa' => ['Empresa', ['' => 'Todas'], 'empresas'],
                'curso' => ['Curso', ['' => 'Todos'], 'cursos'],
                'turma' => ['Turma', ['' => 'Todas'], 'turmas'],
                'disciplina' => ['Disciplina', ['' => 'Todas'], 'disciplinas'],
                'professor' => ['Professor', ['' => 'Todos'], 'professores'],
                'status' => ['Status atual', ['' => 'Todos'], 'status'],
            ],
            'pdf_titulo' => 'Faltas para contato', 'pdf_corpo' => 'pedagogia/presencas/pdf_contato',
        ],
        // Avaliações (1061 do Maestria ERP; desktop u_consultaavaliacao, u_cadastroavaliacao): uma linha por avaliação de
        // uma disciplina da turma, com as notas dos alunos no formulário (cadastros/avaliacao.js). "Notas da turma"
        // (PDF) fica em App\Controllers\Pedagogia\Avaliacoes
        'avaliacoes' => [
            'titulo' => 'Avaliações', 'singular' => 'avaliação', 'novo' => 'Lançar avaliação', 'artigo' => 'a', 'sem_ativo' => true,
            'datas' => ['Avaliações de', false],
            'subtitulo' => 'Provas, trabalhos e outras avaliações das disciplinas de cada turma, com as notas dos alunos e a média',
            'api' => 'avaliacao', 'tela' => 'pedagogia_avaliacoes', 'tabela' => 'avaliacoes', 'item' => '1061', 'relatorios' => '05',
            'busca' => 'Turma, curso, disciplina, tipo ou número da avaliação', 'ordem' => 'data_desc', 'ajuda' => 'saxweb-avaliacoes',
            'filtros' => [
                'pendentes' => ['Notas', ['' => 'Todas', 'S' => 'Com aluno sem nota', 'N' => 'Completas']],
                'empresa' => ['Empresa', ['' => 'Todas'], 'empresas'],
                'curso' => ['Curso', ['' => 'Todos'], 'cursos'],
                'turma' => ['Turma', ['' => 'Todas'], 'turmas'],
                'disciplina' => ['Disciplina', ['' => 'Todas'], 'disciplinas'],
                'tipo' => ['Tipo', ['' => 'Todos'], 'tipos'],
            ],
            'remover' => 'As notas lançadas na avaliação são removidas junto (ficam registradas no histórico de alterações).',
            'pdf_titulo' => 'Avaliações',
            'pdf' => [['Data', 'data', '9%', 'data'], ['Avaliação', 'nome_tipo', '13%'], ['Turma', 'nome_turma', '22%'], ['Disciplina', 'nome_disciplina', '16%'],
                ['Peso', 'peso', '6%', 'nota'], ['Notas', 'qtd_notas', '9%', 'notas'], ['Média', 'media_turma', '8%', 'nota'],
                ['Menor', 'menor_nota', '8%', 'nota'], ['Maior', 'maior_nota', '9%', 'nota']],
            'pdf_orientacao' => 'landscape',
        ],
        // Turmas > Transferências (1062): uma linha por transferência; desfazer (1062.04) no lugar de remover
        'transferencias' => [
            'titulo' => 'Transferências', 'singular' => 'transferência', 'novo' => 'Transferir aluno', 'artigo' => 'a', 'sem_ativo' => true,
            'datas' => ['Transferências de', false],
            'subtitulo' => 'Alunos que passaram de uma turma para outra do mesmo curso, com o motivo e o termo de transferência',
            'api' => 'turma_transferencia', 'tela' => 'pedagogia_transferencias', 'tabela' => 'contrato_turma', 'item' => '1062', 'relatorios' => '05',
            'busca' => 'Aluno, turma, curso, observação ou número do contrato', 'ordem' => 'data_desc', 'ajuda' => 'saxweb-transferencias-entre-turmas',
            'filtros' => [
                'empresa' => ['Empresa', ['' => 'Todas'], 'empresas'],
                'curso' => ['Curso', ['' => 'Todos'], 'cursos'],
                'turma' => ['Turma (origem ou destino)', ['' => 'Todas'], 'turmas'],
            ],
            'remover_botao' => ['Desfazer', 'selecionadas', 'fa-undo'],
            'remover_pergunta' => 'Desfazer as transferências selecionadas?',
            'remover' => 'Cada aluno volta para a turma de origem e sai da turma de destino (fica registrado no histórico).',
            'remover_regra' => 'Só dá para desfazer enquanto o aluno não tem chamada, nota nem reposição na turma de destino; se alguma selecionada não puder, nenhuma é desfeita.',
            'pdf_titulo' => 'Transferências entre turmas',
            'pdf' => [['Data', 'data', '9%', 'data'], ['Aluno', 'nome_aluno', '20%'], ['Contrato', 'contrato', '8%', 'num'], ['Turma de origem', 'nome_turma_origem', '17%'],
                ['Turma de destino', 'nome_turma_destino', '17%'], ['Curso', 'nome_curso', '12%'], ['Observação', 'obs', '17%', 'resumo']],
            'pdf_orientacao' => 'landscape',
        ],
        // Atividade extra classe (463 do desktop, u_consultaextraclasse): atividades com as aulas e matrículas
        'extra_classes' => [
            'titulo' => 'Atividades extra classe', 'singular' => 'atividade', 'novo' => 'Nova atividade', 'artigo' => 'a',
            'subtitulo' => 'Palestras, oficinas, cursos livres e outras atividades fora das turmas, com as aulas e as matrículas',
            'api' => 'extra_classe', 'tela' => 'pedagogia_extra_classes', 'tabela' => 'extra_classe', 'item' => '463', 'relatorios' => '07',
            'busca' => 'Atividade, tipo, responsável ou código', 'ordem' => 'descricao', 'ajuda' => 'saxweb-atividades-extra-classe',
            'filtros' => [
                'concluido' => ['Conclusão', ['N' => 'Não concluídas', 'S' => 'Concluídas', '' => 'Todas']],
                'empresa' => ['Empresa', ['' => 'Todas'], 'empresas'],
                'tipo' => ['Tipo', ['' => 'Todos'], 'tipos'],
                'responsavel' => ['Responsável', ['' => 'Todos'], 'responsaveis'],
                'ativo' => ['Situação', ['S' => 'Ativas', 'N' => 'Inativas', '' => 'Todas']],
            ],
            'pdf_titulo' => 'Atividades extra classe',
            'pdf' => [['Cód.', 'codigo', '6%', 'num'], ['Atividade', 'descricao', '24%'], ['Tipo', 'nome_tipo', '12%'], ['Responsável', 'nome_responsavel', '17%'],
                ['Primeira aula', 'primeira_aula', '9%', 'data'], ['Última aula', 'ultima_aula', '9%', 'data'], ['Carga', 'carga_minutos', '7%', 'horas'],
                ['Matrículas', 'qtd_matriculas', '7%', 'ocupacao'], ['Andamento', 'andamento', '9%', 'andamento_extra']],
            'pdf_orientacao' => 'landscape',
            'remover' => 'Atividades com matrícula ou chamada não podem ser removidas; nesse caso, inative ou marque como concluída.',
        ],
        // Matrículas: incluir, alterar e remover usam a mesma permissão (463.05 - Matricular)
        'extra_matriculas' => [
            'titulo' => 'Matrículas em atividades extra classe', 'singular' => 'matrícula', 'novo' => 'Nova matrícula', 'artigo' => 'a',
            'subtitulo' => 'Quem participa de cada atividade extra classe, com a presença e o certificado',
            'api' => 'extra_classe_matricula', 'tela' => 'pedagogia_extra_matriculas', 'tabela' => 'extra_classe_matricula', 'item' => '463', 'relatorios' => '07',
            'permissoes' => ['02' => '463.05', '03' => '463.05', '04' => '463.05'],
            'busca' => 'Aluno, CPF, atividade ou número da matrícula', 'ordem' => 'nome_pessoa', 'ajuda' => 'saxweb-atividades-extra-classe',
            'filtros' => [
                'atividade' => ['Atividade', ['' => 'Todas'], 'atividades'],
                'tipo' => ['Tipo', ['' => 'Todos'], 'tipos'],
                'concluido' => ['Conclusão da atividade', ['' => 'Todas', 'N' => 'Não concluídas', 'S' => 'Concluídas']],
                'ativo' => ['Situação', ['S' => 'Ativas', 'N' => 'Inativas', '' => 'Todas']],
            ],
            'pdf_titulo' => 'Matrículas em atividades extra classe',
            'pdf' => [['Matrícula', 'codigo', '8%', 'num'], ['Aluno', 'nome_pessoa', '27%'], ['Telefone', 'telefone', '12%'], ['Atividade', 'nome_atividade', '25%'],
                ['Presenças', 'presencas', '8%', 'num'], ['Faltas', 'faltas', '7%', 'num'], ['Matriculado', 'data_cadastro', '13%', 'data']],
            'remover' => 'Matrículas com chamada lançada não podem ser removidas; nesse caso, inative a matrícula.',
        ],
    ];

    private const ANDAMENTOS_EXTRA = ['SEM_AULAS' => 'Sem aulas', 'A_INICIAR' => 'A iniciar', 'EM_ANDAMENTO' => 'Em andamento',
        'AULAS_ENCERRADAS' => 'Aulas encerradas', 'CONCLUIDA' => 'Concluída'];

    private const SITUACOES_DESTINO = ['ATIVO' => 'Na turma', 'TRANSFERIDO' => 'Transferido de novo', 'REMOVIDO' => 'Removido da turma', 'FORA' => 'Fora da turma'];

    private const TIPOS_REPOSICAO = ['OUTRA_TURMA' => 'Outra turma', 'DIA_ESPECIAL' => 'Dia especial'];
    private const PRESENCAS_REPOSICAO = ['AGUARDANDO' => 'Aguardando', 'COMPARECEU' => 'Compareceu', 'FALTOU' => 'Faltou'];

    private const SITUACOES_PAUTA = ['LANCADA' => 'Lançada', 'PREVISTA' => 'Prevista'];

    private const SITUACOES_PRESENCA = [
        'FALTA' => 'Falta', 'JUSTIFICADA' => 'Falta justificada', 'REPOSICAO_AGENDADA' => 'Reposição agendada', 'REPOSTA' => 'Falta reposta',
        'FALTOU_REPOSICAO' => 'Faltou à reposição', 'PRESENTE' => 'Presente',
    ];

    private const FORMATOS = ['MODULAR' => 'Modular', 'REGULAR' => 'Regular'];
    private const AVALIACOES = ['POR PACOTE' => 'Por pacote', 'POR DISCIPLINA' => 'Por disciplina'];
    private const ANDAMENTOS = ['A_INICIAR' => 'A iniciar', 'EM_ANDAMENTO' => 'Em andamento', 'ENCERRADA' => 'Encerrada'];

    public function __construct()
    {
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    private function cadastro(string $chave): array
    {
        if (!isset(self::CADASTROS[$chave])) {
            throw PageNotFoundException::forPageNotFound();
        }
        return ['chave' => $chave] + self::CADASTROS[$chave];
    }

    private static function permissao(array $c, string $funcao): string
    {
        // 'permissoes' da tela: função que usa outro código (Matrículas: incluir, alterar e remover pela 463.05)
        return $c['permissoes'][$funcao] ?? $c['item'] . '.' . $funcao;
    }

    // Sem a permissão: aviso e volta para a listagem (se puder consultar) ou para a tela anterior
    private function semPermissao(array $c, string $codigo)
    {
        if (has_permission($codigo)) {
            return null;
        }
        session()->setFlashdata('error_permissao', aviso_permissao($codigo));
        $lista = 'pedagogia/cadastros/' . $c['chave'];
        if ($codigo !== self::permissao($c, '01') && has_permission(self::permissao($c, '01'))) {
            return redirect()->to(base_url($lista));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, $lista) === false ? $anterior : base_url('modulos'));
    }

    public function index($chave)
    {
        $c = $this->cadastro((string) $chave);
        if ($negado = $this->semPermissao($c, self::permissao($c, '01'))) {
            return $negado;
        }
        $styles = [
            '/plugins/toastr/toastr.min.css',
            '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css',
            '/plugins/select2/css/select2.min.css',
            '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css',
        ];
        $scripts = [
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
            '/plugins/datatables-checkboxes/js/dataTables.checkboxes.min.js',
            '/plugins/select2/js/select2.full.min.js',
            '/plugins/select2/js/i18n/pt-BR.js',
            '/plugins/toastr/toastr.min.js',
        ];
        $c['filtros'] = $this->opcoesFiltros($c);
        return view('pedagogia/cadastros/index', $this->contexto($c, $styles, $scripts, '/dist/js/pedagogia/cadastros/index.js') + [
            'pode_excluir' => empty($c['sem_remover']) && has_permission($c['perm_excluir'] ?? self::permissao($c, '04')),
        ]);
    }

    public function create($chave)
    {
        return $this->formulario((string) $chave, 'create', '02');
    }

    public function edit($chave, $id)
    {
        return $this->formulario((string) $chave, 'edit', '03', (int) $id);
    }

    public function view($chave, $id)
    {
        return $this->formulario((string) $chave, 'view', '01', (int) $id);
    }

    private function formulario(string $chave, string $modo, string $funcao, ?int $id = null)
    {
        $c = $this->cadastro($chave);
        // Pautas: a aula abre na tela da chamada (sem formulário de cadastro)
        if ($chave === 'pautas') {
            if ($id === null) {
                throw PageNotFoundException::forPageNotFound();
            }
            return redirect()->to(base_url('pedagogia/pautas/chamada/' . $id . ($modo === 'edit' ? '?alterar=1' : '')));
        }
        // Reposições: a listagem abre a prévia (ver) ou o modal de alteração (editar) da reposição
        if ($chave === 'reposicoes') {
            if ($id === null) {
                throw PageNotFoundException::forPageNotFound();
            }
            return redirect()->to(base_url('pedagogia/cadastros/reposicoes?reposicao=' . $id . ($modo === 'edit' ? '&alterar=1' : '')));
        }
        // Aluno x presença: a linha abre na prévia da listagem (link do Log de usuário)
        if ($chave === 'presencas') {
            if ($id === null) {
                throw PageNotFoundException::forPageNotFound();
            }
            return redirect()->to(base_url('pedagogia/cadastros/presencas?presenca=' . $id));
        }
        if ($negado = $this->semPermissao($c, self::permissao($c, $funcao))) {
            return $negado;
        }
        $contexto = $this->contexto($c, ['/plugins/toastr/toastr.min.css'], ['/plugins/toastr/toastr.min.js'], '/dist/js/pedagogia/cadastros/form.js');
        $contexto['method'] = $modo;
        $contexto['modo'] = $modo;
        if ($id !== null) {
            $contexto['id'] = $id;
        }
        // "Duplicar curso" (menu Mais ações): o novo cadastro começa com os dados de outro curso
        $duplicar = (int) $this->request->getGet('duplicar');
        if ($modo === 'create' && $duplicar > 0) {
            $contexto['duplicar'] = $duplicar;
        }
        // Sub-pacote novo a partir de um pacote (Mais ações de Pacotes): o pacote já vem escolhido
        $pacote = (int) $this->request->getGet('pacote');
        if ($modo === 'create' && $pacote > 0) {
            $contexto['pacote'] = $pacote;
        }
        return view('pedagogia/cadastros/form', $contexto);
    }

    private function contexto(array $c, array $styles, array $scripts, string $modulo): array
    {
        return [
            'pagetitle' => $c['titulo'],
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'cadastro' => $c,
            'styles' => $styles,
            'scripts' => $scripts,
            'scripts_m' => [$modulo],
        ];
    }

    // Filtros com opções vindas da API (categorias de curso, pacotes): uma consulta por tela
    private function opcoesFiltros(array $c): array
    {
        $filtros = $c['filtros'];
        $dados = null;
        foreach ($filtros as $campo => $f) {
            if (empty($f[2])) {
                continue;
            }
            if ($dados === null) {
                $resposta = $this->curl->request('GET', $c['api'] . '/opcoes', ['http_errors' => false]);
                $dados = json_decode((string) $resposta->getBody(), true) ?: [];
            }
            foreach (($dados[$f[2]] ?? []) as $o) {
                $filtros[$campo][1][(string) $o['valor']] = $o['texto'] . (($o['ativo'] ?? 'S') === 'N' ? ' (inativo)' : '');
            }
        }
        return $filtros;
    }

    /**
     * Exporta com os mesmos filtros e ordem da listagem: planilha e CSV com as colunas da grid do usuário, PDF com o
     * layout do relatório. GET pedagogia/cadastros/<cadastro>/exportar/{csv|xlsx|pdf}?texto=&<filtros>=&avancado=&colunas=&ordem=&direcao=
     */
    public function exportar($chave, $formato = 'xlsx')
    {
        $c = $this->cadastro((string) $chave);
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao($c, self::permissao($c, $c['relatorios']))) {
            return $negado;
        }

        $g = fn($campo) => trim((string) $this->request->getGet($campo));
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = preg_match('/^[a-z_]+$/', $g('ordem')) ? $g('ordem') : $c['ordem'];
        $query = [
            'texto' => $g('texto'), 'offset' => 0, 'limit' => -1,
            'ordem' => json_encode([['campo' => $ordem, 'ordem' => $g('direcao') === 'desc' ? 'desc' : 'asc']]),
        ];
        $partes = [];
        $opcoesFiltros = $this->opcoesFiltros($c);
        foreach ($c['filtros'] as $campo => $f) {
            $valor = $g($campo);
            if ($campo === 'ativo' && $this->request->getGet('ativo') === null) {
                $valor = 'S';
            }
            $query[$campo] = $valor;
            $opcoes = $opcoesFiltros[$campo][1];
            if ($valor !== '' && isset($opcoes[$valor])) {
                $partes[] = $f[0] . ': ' . $opcoes[$valor];
            } elseif ($campo === 'ativo' && $valor === '') {
                $partes[] = $c['artigo'] === 'a' ? 'Ativas e inativas' : 'Ativos e inativos';
            }
        }
        // Período (Pautas e Aluno x presença: data da aula; Reposições: data da reposição)
        if (!empty($c['datas'])) {
            foreach (['data_de' => 'De', 'data_ate' => 'Até'] as $campo => $rotulo) {
                if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $g($campo))) {
                    $query[$campo] = $g($campo);
                    $partes[] = $rotulo . ': ' . implode('/', array_reverse(explode('-', $g($campo))));
                }
            }
        }
        if ($g('avancado') !== '') {
            $query['avancado'] = $g('avancado');
        }
        if ($colunas !== '') {
            $query['colunas'] = $colunas;
        }
        if ($g('texto') !== '') {
            $partes[] = 'Busca: "' . $g('texto') . '"';
        }
        if ($g('avancado') !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($g('avancado_texto') !== '' ? $g('avancado_texto') : 'sim', 0, 400, '…');
        }
        $descricaoFiltros = $partes ? implode(' · ', $partes) : 'Todos os registros';

        $resposta = $this->curl->request('GET', $c['api'] . '/', ['http_errors' => false, 'query' => $query]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação de ' . mb_strtolower($c['titulo']) . ' agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'pedagogia-' . str_replace('_', '-', $c['chave']) . '-' . date('Ymd-Hi');

        // Relatório com layout próprio (Reposições: agenda agrupada por dia; Aluno x presença: faltas por aluno com os telefones)
        if ($formato === 'pdf' && !empty($c['pdf_corpo'])) {
            return $exportacao->pdf($arquivo, $c['pdf_titulo'], [], [], $descricaoFiltros, 'portrait', [
                'corpo' => view($c['pdf_corpo'], ['linhas' => $dados->data, 'tipos' => self::TIPOS_REPOSICAO, 'presencas' => self::PRESENCAS_REPOSICAO,
                    'situacoes' => self::SITUACOES_PRESENCA]),
                'estilos' => self::ESTILOS_AGENDA, 'total' => count($dados->data),
            ]);
        }
        if ($formato === 'pdf') {
            $cabecalho = [];
            foreach ($c['pdf'] as $col) {
                $cabecalho[] = ['titulo' => $col[0], 'largura' => $col[2]] + (in_array($col[3] ?? '', ['num', 'horas', 'moeda', 'ocupacao'], true) ? ['classe' => 'num'] : []);
            }
            $linhas = array_map(function ($r) use ($c) {
                return array_map(function ($col) use ($r) {
                    $valor = $r->{$col[1]} ?? '';
                    switch ($col[3] ?? '') {
                        case 'situacao':
                            return $valor === 'N' ? 'Inativo' : 'Ativo';
                        case 'situacao_f':
                            return $valor === 'N' ? 'Inativa' : 'Ativa';
                        case 'moeda':
                            return 'R$ ' . number_format((float) $valor, 2, ',', '.');
                        case 'formato':
                            return self::FORMATOS[$valor] ?? '';
                        case 'andamento_extra':
                            return self::ANDAMENTOS_EXTRA[$valor] ?? '';
                        case 'ocupacao':
                            return (int) $valor . ((int) ($r->capacidade ?? 0) ? ' de ' . (int) $r->capacidade : '');
                        case 'andamento':
                            return self::ANDAMENTOS[$valor] ?? '';
                        case 'situacao_pauta':
                            return self::SITUACOES_PAUTA[$valor] ?? '';
                        case 'aula':
                            return ($valor ? implode('/', array_reverse(explode('-', substr((string) $valor, 0, 10)))) : '') . (!empty($r->hora) ? ' ' . $r->hora : '');
                        case 'data':
                            return $valor ? implode('/', array_reverse(explode('-', substr((string) $valor, 0, 10)))) : '';
                        case 'horas':
                            return self::horas($valor);
                        case 'num':
                            return is_numeric($valor) ? number_format((float) $valor, 0, ',', '.') : $valor;
                        case 'nota':
                            return self::nota($valor);
                        case 'notas':
                            return (int) $valor . ' de ' . (int) ($r->qtd_alunos ?? 0);
                        case 'resumo':
                            return mb_strimwidth(trim((string) $valor), 0, 160, '…');
                        default:
                            return trim((string) $valor);
                    }
                }, $c['pdf']);
            }, $dados->data);
            return $exportacao->pdf($arquivo, $c['pdf_titulo'], $cabecalho, $linhas, $descricaoFiltros, $c['pdf_orientacao'] ?? 'portrait');
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid (sem escolha: as padrão)
        $chaves = $colunas !== '' ? explode(',', $colunas) : $this->colunasPadrao($c['tela']);
        $feminino = $c['artigo'] === 'a';
        $linhas = $exportacao->linhasDasColunas($c['tela'], $chaves, $dados->data, $colunasTexto, [
            'titulo'    => fn($col) => [[$col->rotulo, fn($r) => trim((string) ($r->{$col->dado} ?? '')), false]],
            'situacao'  => fn($col) => [[$col->rotulo, fn($r) => ($r->{$col->dado} ?? '') === 'N' ? ($feminino ? 'Inativa' : 'Inativo') : ($feminino ? 'Ativa' : 'Ativo'), false]],
            'horas'     => fn($col) => [[$col->rotulo . ' (HH:MM)', fn($r) => self::horas($r->{$col->dado} ?? 0), true]],
            'formato'   => fn($col) => [[$col->rotulo, fn($r) => self::FORMATOS[$r->{$col->dado} ?? ''] ?? '', false]],
            'avaliacao' => fn($col) => [[$col->rotulo, fn($r) => self::AVALIACOES[$r->{$col->dado} ?? ''] ?? '', false]],
            'andamento' => fn($col) => [[$col->rotulo, fn($r) => self::ANDAMENTOS[$r->{$col->dado} ?? ''] ?? '', false]],
            'status'    => fn($col) => [[$col->rotulo, fn($r) => trim((string) ($r->{$col->dado} ?? '')), false]],
            // Pautas
            'aula'      => fn($col) => [['Data da aula', fn($r) => self::dataBr($r->data ?? ''), false], ['Hora', fn($r) => (string) ($r->hora ?? ''), false]],
            'disciplina' => fn($col) => [[$col->rotulo, fn($r) => trim((string) ($r->{$col->dado} ?? '')), false]],
            'presenca'  => fn($col) => [['Alunos', fn($r) => (int) ($r->qtd_alunos ?? 0), false], ['Presentes', fn($r) => (int) ($r->presentes ?? 0), false],
                ['% de presença', fn($r) => $r->perc_presenca === null ? '' : (float) $r->perc_presenca, false]],
            'evasao'    => fn($col) => [[$col->rotulo, fn($r) => (int) ($r->{$col->dado} ?? 0), false]],
            'situacao_pauta' => fn($col) => [[$col->rotulo, fn($r) => self::SITUACOES_PAUTA[$r->{$col->dado} ?? ''] ?? '', false]],
            // Reposições
            'reposicao_quando' => fn($col) => [['Data da reposição', fn($r) => self::dataBr($r->data ?? ''), false], ['Início', fn($r) => (string) ($r->hora_inicio ?? ''), false],
                ['Fim', fn($r) => (string) ($r->hora_fim ?? ''), false]],
            'aula_perdida' => fn($col) => [['Aula perdida', fn($r) => self::dataBr($r->data_aula ?? ''), false], ['Turma da aula perdida', fn($r) => (string) ($r->nome_turma ?? ''), false],
                ['Disciplina', fn($r) => (string) ($r->nome_disciplina ?? ''), false]],
            'reposicao_onde' => fn($col) => [['Onde', fn($r) => self::TIPOS_REPOSICAO[$r->tipo ?? ''] ?? '', false], ['Turma da reposição', fn($r) => (string) ($r->nome_turma_reposicao ?? ''), false]],
            'presenca_reposicao' => fn($col) => [[$col->rotulo, fn($r) => self::PRESENCAS_REPOSICAO[$r->presenca ?? ''] ?? '', false]],
            // Aluno x presença
            'aula_quando' => fn($col) => [['Data da aula', fn($r) => self::dataBr($r->data ?? ''), false], ['Hora', fn($r) => (string) ($r->hora ?? ''), false]],
            'aluno_contrato' => fn($col) => [['Aluno', fn($r) => (string) ($r->nome_aluno ?? ''), false], ['Contrato', fn($r) => (int) ($r->contrato ?? 0), false],
                ['Em evasão', fn($r) => ($r->evasao ?? '') === 'S' ? 'Sim' : 'Não', false]],
            'turma_curso' => fn($col) => [['Turma', fn($r) => (string) ($r->nome_turma ?? ''), false], ['Curso', fn($r) => (string) ($r->nome_curso ?? ''), false]],
            'situacao_presenca' => fn($col) => [[$col->rotulo, fn($r) => self::SITUACOES_PRESENCA[$r->situacao ?? ''] ?? '', false]],
            'faltas_seguidas' => fn($col) => [[$col->rotulo, fn($r) => (int) ($r->faltas_consecutivas ?? 0), false]],
            'status_cor' => fn($col) => [[$col->rotulo, fn($r) => trim((string) ($r->status_contrato ?? '')), false]],
            'status_na_aula' => fn($col) => [[$col->rotulo, fn($r) => trim((string) ($r->status_na_aula ?? '')), false]],
            'contato_efetuado' => fn($col) => [['Contato efetuado', fn($r) => ($r->situacao ?? '') === 'PRESENTE' ? '' : (($r->contato ?? '') === 'S' ? 'Sim' : 'Não'), false]],
            'responsavel' => fn($col) => [['Responsável financeiro', fn($r) => (string) ($r->nome_responsavel ?? ''), false],
                ['Telefone do responsável', fn($r) => (string) ($r->telefone_responsavel ?? ''), false]],
            // Avaliações
            'avaliacao_titulo' => fn($col) => [[$col->rotulo, fn($r) => trim((string) ($r->{$col->dado} ?? '')), false], ['Disciplina', fn($r) => (string) ($r->nome_disciplina ?? ''), false]],
            'avaliacao_turma' => fn($col) => [['Turma', fn($r) => (string) ($r->nome_turma ?? ''), false], ['Curso', fn($r) => (string) ($r->nome_curso ?? ''), false]],
            'avaliacao_peso' => fn($col) => [[$col->rotulo, fn($r) => self::numero($r->{$col->dado} ?? null), false]],
            'avaliacao_notas' => fn($col) => [['Notas lançadas', fn($r) => (int) ($r->qtd_notas ?? 0), false], ['Alunos', fn($r) => (int) ($r->qtd_alunos ?? 0), false],
                ['Alunos sem nota', fn($r) => (int) ($r->pendentes ?? 0), false]],
            'avaliacao_media' => fn($col) => [['Média da turma', fn($r) => self::numero($r->media_turma ?? null), false], ['Menor nota', fn($r) => self::numero($r->menor_nota ?? null), false],
                ['Maior nota', fn($r) => self::numero($r->maior_nota ?? null), false]],
            'avaliacao_soma' => fn($col) => [[$col->rotulo, fn($r) => self::numero($r->{$col->dado} ?? null), false]],
            // Transferências
            'transferencia_aluno' => fn($col) => [['Aluno', fn($r) => (string) ($r->nome_aluno ?? ''), false], ['Contrato', fn($r) => (int) ($r->contrato ?? 0), false]],
            'transferencia_turmas' => fn($col) => [['Turma de origem', fn($r) => (string) ($r->nome_turma_origem ?? ''), false], ['Turma de destino', fn($r) => (string) ($r->nome_turma_destino ?? ''), false]],
            'transferencia_obs' => fn($col) => [[$col->rotulo, fn($r) => trim((string) ($r->obs ?? '')), false]],
            'transferencia_situacao' => fn($col) => [[$col->rotulo, fn($r) => self::SITUACOES_DESTINO[$r->{$col->dado} ?? ''] ?? '', false]],
            // Atividade extra classe
            'andamento_extra' => fn($col) => [[$col->rotulo, fn($r) => self::ANDAMENTOS_EXTRA[$r->{$col->dado} ?? ''] ?? '', false]],
            'ocupacao' => fn($col) => [['Matrículas ativas', fn($r) => (int) ($r->qtd_matriculas ?? 0), false], ['Capacidade', fn($r) => (int) ($r->capacidade ?? 0) ?: '', false]],
            'percentual' => fn($col) => [[$col->rotulo, fn($r) => self::numero($r->{$col->dado} ?? null), false]],
        ]);
        if (!$linhas) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível carregar as colunas da listagem agora. Volte e tente novamente.');
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, mb_substr($c['titulo'], 0, 31), $linhas, $descricaoFiltros, $colunasTexto, 'C2');
    }

    private const ESTILOS_AGENDA = '
        .ag-dia { margin: 10px 0 4px; font-size: 11px; font-weight: bold; }
        .ag-tab { width: 100%; border-collapse: collapse; font-size: 8.5px; margin-bottom: 6px; }
        .ag-tab th, .ag-tab td { border: 1px solid #c9ced6; padding: 3px 4px; vertical-align: top; }
        .ag-tab th { background: #eef1f4; text-align: left; }
        .ag-sub { color: #555; }
    ';

    private static function dataBr($valor): string
    {
        return $valor ? implode('/', array_reverse(explode('-', substr((string) $valor, 0, 10)))) : '';
    }

    // Nota, peso e média: uma casa decimal com vírgula no PDF (traço sem valor)
    private static function nota($valor): string
    {
        return $valor === null || $valor === '' ? '—' : number_format((float) $valor, 1, ',', '.');
    }

    // Planilha: número (com as casas que tiver) ou vazio
    private static function numero($valor)
    {
        return $valor === null || $valor === '' ? '' : round((float) $valor, 2);
    }

    // Minutos -> 'HH:MM' (carga horária do curso: soma da duração das aulas das disciplinas)
    private static function horas($minutos): string
    {
        $m = (int) $minutos;
        return sprintf('%02d:%02d', intdiv($m, 60), $m % 60);
    }

    private function colunasPadrao(string $tela): array
    {
        $resposta = $this->curl->request('GET', 'grid_preferencia/' . $tela, ['http_errors' => false]);
        $dados = json_decode((string) $resposta->getBody());
        return $dados->escolhidas ?? $dados->padrao ?? [];
    }
}
