<?php

namespace App\Controllers\Financial;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Financeiro > Cadastros > Atividades do projeto: o mesmo cadastro de atividades do desktop (publico.projeto_atividades,
 * Gerenciamento de Projetos > Atividades do Projeto). Cada atividade pertence a um projeto (obra) e é usada nas contas a
 * pagar e a receber, nos rateios e na integração com o ProJuris. Dados pela API /projeto_atividade.
 */
class ProjectActivities extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Cadastros > Colaboradores > Configurar Permissões > Financeiro > Cadastros > 1033 - Atividades do projeto
    private const PERMISSAO_CONSULTAR = '1033.01';
    private const PERMISSAO_NOVO = '1033.02';
    private const PERMISSAO_ALTERAR = '1033.03';
    private const PERMISSAO_EXCLUIR = '1033.04';
    private const PERMISSAO_RELATORIOS = '1033.05';

    private const ORDENACOES = [
        'id_atividade', 'descricao', 'nome_projeto', 'nome_tipo', 'data_cadastro', 'data_inicio_estimado', 'data_fim_estimado',
        'data_inicio_real', 'data_fim_real', 'esforco_estimado', 'esforco_real', 'custo_estimado', 'custo_real',
        'recebimento_estimado', 'recebimento_real', 'percentual_honorario_devedor', 'qtd_lancamentos', 'andamento',
    ];
    private const ANDAMENTOS = ['N' => 'Não iniciada', 'A' => 'Em andamento', 'C' => 'Concluída'];

    public function __construct() {
        $this->styles = [
            '/plugins/toastr/toastr.min.css'
        ];

        $this->scripts = [
            '/plugins/inputmask/jquery.inputmask.min.js',
            '/plugins/toastr/toastr.min.js'
        ];

        $this->context = [
            'pagetitle' => "Atividades do projeto",
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];

        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
        // financial/project_activities (Financeiro) ou project/project_activities (módulo Projetos)
        $this->context['rota'] = Projects::rota('project_activities');
    }

    private function semPermissao(string $codigo)
    {
        if (has_permission($codigo)) {
            return null;
        }

        session()->setFlashdata('error_permissao', aviso_permissao($codigo));

        if ($codigo !== self::PERMISSAO_CONSULTAR && has_permission(self::PERMISSAO_CONSULTAR)) {
            return redirect()->to(base_url(Projects::rota('project_activities')));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, '/project_activities') === false ? $anterior : base_url('modulos'));
    }

    public function index() {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }

        $this->styles[] = '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css';
        // Filtro avançado: escolha de campos e valores com busca (select2)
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
        $this->scripts_m[] = '/dist/js/financial/project_activities/index.js';
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR);
        return $this->tela('financial/project_activities/index');
    }

    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/financial/project_activities/create.js';
        // Vindo do cadastro do projeto: a atividade já começa nele
        $projeto = (int) $this->request->getGet('projeto');
        $this->context['projeto'] = $projeto > 0 ? $projeto : '';
        return $this->tela('financial/project_activities/form');
    }

    public function edit($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/financial/project_activities/edit.js';
        $this->context['id'] = $id;
        return $this->tela('financial/project_activities/form');
    }

    public function view($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/financial/project_activities/view.js';
        $this->context['id'] = $id;
        return $this->tela('financial/project_activities/form');
    }

    /**
     * Exporta atividades com os mesmos filtros, filtro avançado e ordem da listagem.
     * GET financial/project_activities/exportar/{csv|xlsx|pdf}?texto=&projeto_id=&projeto_nome=&andamento=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
     * Planilha e CSV seguem as colunas escolhidas na grid; o PDF mantém o layout do relatório.
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao(self::PERMISSAO_RELATORIOS)) {
            return $negado;
        }

        $g = fn($c) => trim((string) $this->request->getGet($c));
        $andamento = isset(self::ANDAMENTOS[$g('andamento')]) ? $g('andamento') : '';
        $projeto = (int) $g('projeto_id');
        // Ordem: os campos fixos ou uma das colunas escolhidas na grid (a API confere pelo catálogo)
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) || in_array($g('ordem'), explode(',', $colunas), true) ? $g('ordem') : 'descricao';
        $direcao = $g('direcao') === 'desc' ? 'desc' : 'asc';

        $resposta = $this->curl->request('GET', 'projeto_atividade/', [
            'http_errors' => false,
            'query' => array_merge(array_filter([
                'texto' => $g('texto'), 'andamento' => $andamento, 'projeto_id' => $projeto > 0 ? $projeto : '',
                'avancado' => $g('avancado'), 'colunas' => $colunas,
            ], fn($v) => $v !== ''), [
                'offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        // Filtro avançado inválido: a API explica o problema
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação de atividades agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'atividades-projeto-' . date('Ymd-Hi');
        $partes = [];
        if ($projeto > 0) {
            $partes[] = 'Projeto: ' . ($g('projeto_nome') !== '' ? $g('projeto_nome') : $projeto);
        }
        $partes[] = $andamento !== '' ? self::ANDAMENTOS[$andamento] : 'Todos os andamentos';
        if ($g('texto') !== '') {
            $partes[] = 'Busca: "' . $g('texto') . '"';
        }
        if ($g('avancado') !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($g('avancado_texto') !== '' ? $g('avancado_texto') : 'sim', 0, 400, '…');
        }
        $descricaoFiltros = implode(' · ', $partes);
        $andamentoTexto = fn($r) => self::ANDAMENTOS[$r->andamento ?? 'N'] ?? '';
        $esforco = fn($v) => preg_match('/^(\d+):(\d{2})/', (string) $v, $m) && !($m[1] === '00' && $m[2] === '00') ? $m[1] . ':' . $m[2] : '';
        $valor = fn($v) => $v === null || $v === '' ? '' : (float) $v;

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Cód.', 'largura' => '6%', 'classe' => 'num'],
                ['titulo' => 'Atividade', 'largura' => '27%'],
                ['titulo' => 'Projeto (obra)', 'largura' => '22%'],
                ['titulo' => 'Início est.', 'largura' => '9%'],
                ['titulo' => 'Fim est.', 'largura' => '9%'],
                ['titulo' => 'Fim real', 'largura' => '9%'],
                ['titulo' => 'Custo est.', 'largura' => '9%', 'classe' => 'num'],
                ['titulo' => 'Andamento', 'largura' => '9%'],
            ];
            $linhas = array_map(fn($r) => [
                $r->id_atividade, $r->descricao, trim((string) ($r->nome_projeto ?? '')),
                self::data($r->data_inicio_estimado ?? null), self::data($r->data_fim_estimado ?? null), self::data($r->data_fim_real ?? null),
                $r->custo_estimado === null ? '' : number_format((float) $r->custo_estimado, 2, ',', '.'), $andamentoTexto($r),
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de atividades do projeto', $colunasPdf, $linhas, $descricaoFiltros);
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('projeto_atividades', explode(',', $colunas), $dados->data, $colunasTexto, [
                'atividade' => fn($c) => [['Atividade', fn($r) => $r->descricao, false]],
                'projeto' => fn($c) => [['Projeto (obra)', fn($r) => trim((string) ($r->nome_projeto ?? '')), false]],
                'andamento' => fn($c) => [['Andamento', $andamentoTexto, false]],
                'esforco' => fn($c) => [[$c->rotulo, fn($r) => $esforco($r->{$c->dado} ?? ''), true]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Atividades do projeto', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        $linhas = [['Código', 'Atividade', 'Projeto (obra)', 'Tipo', 'Início estimado', 'Fim estimado', 'Início real', 'Fim real',
            'Esforço estimado', 'Esforço real', 'Custo estimado', 'Custo real', 'Receita estimada', 'Receita real', 'Lançamentos', 'Andamento', 'Data de cadastro']];
        foreach ($dados->data as $r) {
            $linhas[] = [
                $r->id_atividade, $r->descricao, trim((string) ($r->nome_projeto ?? '')), trim((string) ($r->nome_tipo ?? '')),
                self::data($r->data_inicio_estimado ?? null), self::data($r->data_fim_estimado ?? null),
                self::data($r->data_inicio_real ?? null), self::data($r->data_fim_real ?? null),
                $esforco($r->esforco_estimado ?? ''), $esforco($r->esforco_real ?? ''),
                $valor($r->custo_estimado ?? null), $valor($r->custo_real ?? null), $valor($r->recebimento_estimado ?? null), $valor($r->recebimento_real ?? null),
                $r->qtd_lancamentos ?? 0, $andamentoTexto($r), self::data($r->data_cadastro ?? null),
            ];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Atividades do projeto', $linhas, $descricaoFiltros, [], 'C2');
    }

    // Datas "0000-00-00" do desktop ficam em branco
    private static function data($data): string
    {
        return $data && substr((string) $data, 0, 4) > '1900' ? date('d/m/Y', strtotime(substr((string) $data, 0, 10))) : '';
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }

}
