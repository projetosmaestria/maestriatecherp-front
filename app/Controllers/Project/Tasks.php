<?php

namespace App\Controllers\Project;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Projetos > Tarefas: tarefas, subtarefas e marcos dos projetos, com responsável, auxiliares, interessados,
 * prazos, situação e predecessoras (API /projeto_tarefa, tabelas do Maestria ERP publico.projeto_tarefa*).
 * "Minhas tarefas" é a mesma listagem já filtrada pelo usuário (responsável ou auxiliar), com as tarefas de projeto e
 * as do CRM (oportunidades e leads), as dos títulos do Financeiro (recebimentos e pagamentos) e o filtro "Origem". A
 * tarefa do CRM ou do título é a mesma tarefa, com outro dono: as permissões são as do dono (oportunidade: 190.01 ver,
 * 190.03 criar e alterar; recebimento: 102.01 e 102.28; pagamento: 115.01 e 115.19) e o formulário esconde o que é só
 * de projeto (project/tasks/create?oportunidade=N&voltar=crm/oportunidades/view/N).
 * Decisões: ../api/docs/projetos/gestao_projetos_decisoes.md e saxweb-ia decisoes/vendas/crm_oportunidades_leads.md (8 a 14).
 */
class Tasks extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Cadastros > Colaboradores > Configurar Permissões > Gerenciamento de Projeto > Cadastro > 1045 - Tarefas de projeto
    private const PERMISSAO_CONSULTAR = '1045.01';
    private const PERMISSAO_NOVO = '1045.02';
    private const PERMISSAO_ALTERAR = '1045.03';
    private const PERMISSAO_EXCLUIR = '1045.04';
    private const PERMISSAO_RELATORIOS = '1045.05';
    // CRM e BI > Oportunidades (190): tarefas das oportunidades
    private const PERMISSAO_CRM_CONSULTAR = '190.01';
    private const PERMISSAO_CRM_ALTERAR = '190.03';
    private const PERMISSAO_CRM_RELATORIOS = '190.11';
    // CRM e BI > Leads (191): tarefas dos leads
    private const PERMISSAO_LEAD_CONSULTAR = '191.01';
    private const PERMISSAO_LEAD_ALTERAR = '191.03';
    // Financeiro > Lançamentos/Baixas: Recebimentos (102) e Pagamentos (115), item "Adicionar Tarefa"
    private const PERMISSAO_RECEBER_CONSULTAR = '102.01';
    private const PERMISSAO_RECEBER_TAREFA = '102.28';
    private const PERMISSAO_RECEBER_RELATORIOS = '102.05';
    private const PERMISSAO_PAGAR_CONSULTAR = '115.01';
    private const PERMISSAO_PAGAR_TAREFA = '115.19';
    private const PERMISSAO_PAGAR_RELATORIOS = '115.05';
    // Exportar Minhas tarefas
    private const RELATORIOS_MINHAS = [self::PERMISSAO_RELATORIOS, self::PERMISSAO_CRM_RELATORIOS, self::PERMISSAO_RECEBER_RELATORIOS, self::PERMISSAO_PAGAR_RELATORIOS];
    // Consultar ou alterar tarefas de qualquer origem
    private const CONSULTAR_TODAS = [self::PERMISSAO_CONSULTAR, self::PERMISSAO_CRM_CONSULTAR, self::PERMISSAO_LEAD_CONSULTAR, self::PERMISSAO_RECEBER_CONSULTAR, self::PERMISSAO_PAGAR_CONSULTAR];
    private const ALTERAR_TODAS = [self::PERMISSAO_ALTERAR, self::PERMISSAO_CRM_ALTERAR, self::PERMISSAO_LEAD_ALTERAR, self::PERMISSAO_RECEBER_TAREFA, self::PERMISSAO_PAGAR_TAREFA];
    // Dono da tarefa nova (?oportunidade=N, ?lead=N, ?recebimento=N ou ?pagamento=N) => permissão para criar
    private const DONOS = [
        'oportunidade' => self::PERMISSAO_CRM_ALTERAR, 'lead' => self::PERMISSAO_LEAD_ALTERAR,
        'recebimento' => self::PERMISSAO_RECEBER_TAREFA, 'pagamento' => self::PERMISSAO_PAGAR_TAREFA,
    ];
    private const ORIGENS = ['P' => 'Projeto', 'O' => 'Oportunidade', 'L' => 'Lead', 'R' => 'Recebimento', 'G' => 'Pagamento'];

    private const ORDENACOES = [
        'estrutura', 'id', 'titulo', 'nome_projeto', 'nome_atividade', 'nome_responsavel', 'situacao', 'prioridade',
        'inicio_previsto', 'fim_previsto', 'inicio_real', 'fim_real', 'horas_previstas', 'percentual', 'qtd_subtarefas', 'data_cadastro', 'origem',
    ];
    private const SITUACOES = ['A' => 'A fazer', 'E' => 'Em andamento', 'I' => 'Impedida', 'R' => 'Em revisão', 'C' => 'Concluída', 'X' => 'Cancelada'];
    private const PRIORIDADES = [1 => 'Baixa', 2 => 'Normal', 3 => 'Alta', 4 => 'Urgente'];
    private const PRAZOS = ['vencidas' => 'Vencidas', 'hoje' => 'Vencem hoje', 'semana' => 'Próximos 7 dias', 'sem_prazo' => 'Sem prazo'];
    private const PAPEIS = ['R' => 'Sou o responsável', 'A' => 'Sou auxiliar', 'I' => 'Acompanho (interessado)'];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Tarefas',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    private function semPermissao(string $codigo)
    {
        if (has_permission($codigo)) {
            return null;
        }
        session()->setFlashdata('error_permissao', aviso_permissao($codigo));
        if ($codigo !== self::PERMISSAO_CONSULTAR && has_permission(self::PERMISSAO_CONSULTAR)) {
            return redirect()->to(base_url('project/tasks'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, '/tasks') === false ? $anterior : base_url('modulos'));
    }

    /**
     * Basta uma das permissões (tarefa de projeto, do CRM ou dos títulos); sem nenhuma, o aviso é o da primeira.
     */
    private function semAlgumaPermissao(array $codigos)
    {
        foreach ($codigos as $codigo) {
            if (has_permission($codigo)) {
                return null;
            }
        }
        return $this->semPermissao($codigos[0]);
    }

    /** Volta para a tela que chamou o formulário (só o registro dono, ex.: crm/oportunidades/view/15 ou financial/receipts/view/20). */
    private function voltar(): string
    {
        $voltar = trim((string) $this->request->getGet('voltar'), '/ ');
        return preg_match('#^(crm/[a-z_]+|financial/(receipts|payments))/view/\d+$#', $voltar) ? $voltar : '';
    }

    private function listagem(bool $minhas)
    {
        // Minhas tarefas também traz as tarefas do CRM e dos títulos
        if ($negado = $minhas ? $this->semAlgumaPermissao(self::CONSULTAR_TODAS) : $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->styles[] = '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css';
        $this->styles[] = '/plugins/select2/css/select2.min.css';
        $this->styles[] = '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css';
        array_unshift($this->scripts,
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
            '/plugins/datatables-checkboxes/js/dataTables.checkboxes.min.js',
            '/plugins/select2/js/select2.full.min.js',
            '/plugins/select2/js/i18n/pt-BR.js'
        );
        // Visões Quadro (Kanban) e Calendário: fullcalendar, a tabela da prévia de prazos do cronograma (gantt.css)
        // e o visual do quadro (projeto_quadro.css)
        $versao = fn($arquivo) => $arquivo . '?' . @filemtime(FCPATH . ltrim($arquivo, '/'));
        $this->styles[] = '/plugins/fullcalendar/main.min.css';
        $this->styles[] = $versao('/dist/css/gantt.css');
        $this->styles[] = $versao('/dist/css/projeto_quadro.css');
        $this->scripts[] = '/plugins/fullcalendar/main.min.js';
        $this->scripts[] = '/plugins/fullcalendar/locales/pt-br.js';
        $this->scripts_m[] = $versao('/dist/js/project/tasks/index.js');
        $this->context['pagetitle'] = $minhas ? 'Minhas tarefas' : 'Tarefas dos projetos';
        $this->context['minhas'] = $minhas;
        // Em Minhas tarefas há tarefas de outros donos: basta a permissão de um deles (a API confere tarefa a tarefa)
        $alguma = fn(array $codigos) => (bool) array_filter($codigos, 'has_permission');
        $this->context['pode_excluir'] = $alguma(array_merge([self::PERMISSAO_EXCLUIR], $minhas ? array_values(self::DONOS) : []));
        $this->context['pode_exportar'] = $alguma($minhas ? self::RELATORIOS_MINHAS : [self::PERMISSAO_RELATORIOS]);
        $this->context['situacoes'] = self::SITUACOES;
        $this->context['prioridades'] = self::PRIORIDADES;
        $this->context['origens'] = self::ORIGENS;
        return $this->tela('project/tasks/index');
    }

    public function index()
    {
        return $this->listagem(false);
    }

    public function minhas()
    {
        return $this->listagem(true);
    }

    public function create()
    {
        // Tarefa de um registro do CRM ou do Financeiro: a permissão do dono; subtarefa (?pai=ID): a da tarefa-mãe (a API
        // confere). Vale um dono só, o primeiro informado
        $dono = '';
        foreach (array_keys(self::DONOS) as $campo) {
            $codigo = $dono === '' ? max(0, (int) $this->request->getGet($campo)) : 0;
            $this->context[$campo] = $codigo;
            $dono = $codigo > 0 ? $campo : $dono;
        }
        $pai = max(0, (int) $this->request->getGet('pai'));
        $negado = $dono !== '' ? $this->semPermissao(self::DONOS[$dono])
            : ($pai > 0 ? $this->semAlgumaPermissao(array_merge([self::PERMISSAO_NOVO], array_values(self::DONOS))) : $this->semPermissao(self::PERMISSAO_NOVO));
        if ($negado) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/project/tasks/create.js';
        $this->context['pagetitle'] = 'Nova tarefa';
        // Atalhos: nova subtarefa (?pai=ID), tarefa num projeto (?projeto=ID) ou num dono (acima)
        $this->context['pai'] = $pai;
        $this->context['projeto'] = max(0, (int) $this->request->getGet('projeto'));
        return $this->formulario();
    }

    public function edit($id)
    {
        // Tarefa de projeto (1045.03), do CRM ou de título: a API confere qual vale para a tarefa
        if ($negado = $this->semAlgumaPermissao(self::ALTERAR_TODAS)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/project/tasks/edit.js';
        $this->context['id'] = $id;
        return $this->formulario();
    }

    public function view($id)
    {
        // Tarefa de projeto (1045.01), do CRM, de título ou de que o usuário participa (a API responde 200)
        if (!array_filter(self::CONSULTAR_TODAS, 'has_permission')) {
            $resposta = $this->curl->request('GET', 'projeto_tarefa/' . (int) $id, ['http_errors' => false]);
            if ($resposta->getStatusCode() !== 200 && ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR))) {
                return $negado;
            }
        }
        $this->scripts_m[] = '/dist/js/project/tasks/view.js';
        $this->context['id'] = $id;
        return $this->formulario();
    }

    private function formulario()
    {
        $this->context['voltar'] = $this->voltar();
        $this->context['situacoes'] = self::SITUACOES;
        $this->context['prioridades'] = self::PRIORIDADES;
        $this->styles[] = '/dist/css/projeto_linha_tempo.css?' . @filemtime(FCPATH . 'dist/css/projeto_linha_tempo.css');
        $this->styles[] = '/dist/css/projeto_horas.css?' . @filemtime(FCPATH . 'dist/css/projeto_horas.css');
        return $this->tela('project/tasks/form');
    }

    /**
     * Exporta as tarefas com os mesmos filtros, filtro avançado e ordem da listagem.
     * GET project/tasks/exportar/{csv|xlsx|pdf}?minhas=&papel=&origem=&texto=&projeto_id=&projeto_nome=&responsavel_id=&responsavel_nome=
     *     &situacao=&prioridade=&prazo=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $minhas = $g('minhas') === '1';
        // Minhas tarefas: relatórios das tarefas (1045.05), das oportunidades (190.11), dos recebimentos (102.05) ou dos pagamentos (115.05)
        if ($negado = $minhas ? $this->semAlgumaPermissao(self::RELATORIOS_MINHAS) : $this->semPermissao(self::PERMISSAO_RELATORIOS)) {
            return $negado;
        }
        // Tarefas dos projetos: só as de projeto; Minhas tarefas: o filtro Origem
        $origem = $minhas ? (isset(self::ORIGENS[$g('origem')]) ? $g('origem') : '') : 'P';
        $papel = isset(self::PAPEIS[$g('papel')]) ? $g('papel') : '';
        $situacao = $g('situacao') === 'abertas' || preg_match('/^[AEIRCX](,[AEIRCX])*$/', $g('situacao')) ? $g('situacao') : '';
        $prioridade = isset(self::PRIORIDADES[(int) $g('prioridade')]) ? (int) $g('prioridade') : '';
        $prazo = isset(self::PRAZOS[$g('prazo')]) ? $g('prazo') : '';
        $projeto = (int) $g('projeto_id');
        $responsavel = (int) $g('responsavel_id');
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) || in_array($g('ordem'), explode(',', $colunas), true) ? $g('ordem') : 'estrutura';
        $direcao = $g('direcao') === 'desc' ? 'desc' : 'asc';

        $resposta = $this->curl->request('GET', 'projeto_tarefa/', [
            'http_errors' => false,
            'query' => array_merge(array_filter([
                'texto' => $g('texto'), 'minhas' => $minhas ? '1' : '', 'papel' => $minhas ? $papel : '',
                'projeto_id' => $projeto > 0 ? $projeto : '', 'responsavel_id' => $responsavel > 0 ? $responsavel : '',
                'situacao' => $situacao, 'prioridade' => $prioridade, 'prazo' => $prazo, 'origem' => $origem,
                'avancado' => $g('avancado'), 'colunas' => $colunas,
            ], fn($v) => $v !== ''), [
                'offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação das tarefas agora. Volte e tente novamente.');
        }

        $partes = [];
        if ($minhas) {
            $partes[] = $papel !== '' ? self::PAPEIS[$papel] : 'Minhas tarefas (responsável ou auxiliar)';
            if ($origem !== '') {
                $partes[] = 'Origem: ' . self::ORIGENS[$origem];
            }
        }
        if ($projeto > 0) {
            $partes[] = 'Projeto: ' . ($g('projeto_nome') !== '' ? $g('projeto_nome') : $projeto);
        }
        if ($responsavel > 0) {
            $partes[] = 'Responsável: ' . ($g('responsavel_nome') !== '' ? $g('responsavel_nome') : $responsavel);
        }
        $partes[] = $situacao === 'abertas' ? 'Abertas' : ($situacao !== '' ? implode(', ', array_map(fn($s) => self::SITUACOES[$s], explode(',', $situacao))) : 'Todas as situações');
        if ($prioridade !== '') {
            $partes[] = 'Prioridade ' . mb_strtolower(self::PRIORIDADES[$prioridade]);
        }
        if ($prazo !== '') {
            $partes[] = self::PRAZOS[$prazo];
        }
        if ($g('texto') !== '') {
            $partes[] = 'Busca: "' . $g('texto') . '"';
        }
        if ($g('avancado') !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($g('avancado_texto') !== '' ? $g('avancado_texto') : 'sim', 0, 400, '…');
        }
        $descricaoFiltros = implode(' · ', $partes);
        $exportacao = new Exportacao($this->curl);
        $arquivo = ($minhas ? 'minhas-tarefas-' : 'tarefas-projetos-') . date('Ymd-Hi');
        $titulo = fn($r) => str_repeat('    ', max(0, (int) ($r->nivel ?? 1) - 1)) . ($r->tipo === 'M' ? '◆ ' : '') . $r->titulo;
        $situacaoTexto = fn($r) => (self::SITUACOES[$r->situacao] ?? '') . (($r->atrasada ?? 'N') === 'S' ? ' (atrasada)' : '');
        $prioridadeTexto = fn($r) => self::PRIORIDADES[(int) $r->prioridade] ?? '';
        $numero = fn($v) => $v === null || $v === '' ? '' : (float) $v;
        $origemTexto = fn($r) => trim((string) ($r->origem_texto ?? $r->nome_projeto ?? ''));

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Cód.', 'largura' => '6%', 'classe' => 'num'],
                ['titulo' => 'Tarefa', 'largura' => '28%'],
                ['titulo' => $minhas ? 'Origem' : 'Projeto', 'largura' => '18%'],
                ['titulo' => 'Responsável', 'largura' => '14%'],
                ['titulo' => 'Situação', 'largura' => '11%'],
                ['titulo' => 'Prioridade', 'largura' => '7%'],
                ['titulo' => 'Prazo', 'largura' => '8%'],
                ['titulo' => 'Concl.', 'largura' => '8%', 'classe' => 'num'],
            ];
            $linhas = array_map(fn($r) => [
                $r->id, $titulo($r), $minhas ? $origemTexto($r) : trim((string) ($r->nome_projeto ?? '')), trim((string) ($r->nome_responsavel ?? '')),
                $situacaoTexto($r), $prioridadeTexto($r), self::data($r->fim_previsto ?? null),
                number_format((float) $r->percentual, 0, ',', '.') . '%',
            ], $dados->data);
            return $exportacao->pdf($arquivo, $minhas ? 'Minhas tarefas' : 'Tarefas dos projetos', $colunasPdf, $linhas, $descricaoFiltros);
        }

        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('projeto_tarefas', explode(',', $colunas), $dados->data, $colunasTexto, [
                'tarefa' => fn($c) => [['Tarefa', $titulo, false]],
                'origem' => fn($c) => [['Origem', $origemTexto, false]],
                'pessoa' => fn($c) => [[$c->rotulo, fn($r) => trim((string) ($r->{$c->dado} ?? '')), false]],
                'situacao' => fn($c) => [['Situação', $situacaoTexto, false]],
                'prioridade' => fn($c) => [['Prioridade', $prioridadeTexto, false]],
                'prazo' => fn($c) => [['Prazo', fn($r) => self::data($r->fim_previsto ?? null), false]],
                'percentual' => fn($c) => [['Concluído (%)', fn($r) => $numero($r->percentual ?? null), true]],
                'horas_apontadas' => fn($c) => [['Horas apontadas', fn($r) => $numero($r->col_horas_apontadas ?? null), true]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, $minhas ? 'Minhas tarefas' : 'Tarefas', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        $linhas = [['Código', 'Tarefa', 'Tipo', 'Origem', 'Projeto', 'Atividade', 'Responsável', 'Auxiliares', 'Situação', 'Prioridade',
            'Início previsto', 'Fim previsto', 'Início real', 'Fim real', 'Horas previstas', 'Concluído (%)']];
        foreach ($dados->data as $r) {
            $linhas[] = [
                $r->id, $titulo($r), $r->tipo === 'M' ? 'Marco' : 'Tarefa', $origemTexto($r), trim((string) ($r->nome_projeto ?? '')), trim((string) ($r->nome_atividade ?? '')),
                trim((string) ($r->nome_responsavel ?? '')), (string) ($r->auxiliares ?? ''), $situacaoTexto($r), $prioridadeTexto($r),
                self::data($r->inicio_previsto ?? null), self::data($r->fim_previsto ?? null), self::data($r->inicio_real ?? null), self::data($r->fim_real ?? null),
                $numero($r->horas_previstas ?? null), $numero($r->percentual ?? null),
            ];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, $minhas ? 'Minhas tarefas' : 'Tarefas', $linhas, $descricaoFiltros, [], 'C2');
    }

    private static function data($data): string
    {
        return $data && substr((string) $data, 0, 4) > '1900' ? date('d/m/Y', strtotime(substr((string) $data, 0, 10))) : '';
    }

    private function tela(string $view)
    {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
