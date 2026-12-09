<?php

namespace App\Controllers\Project;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Projetos > Horas > Custo/hora da equipe: quanto custa uma hora de cada colaborador, com vigência (vale a partir de
 * uma data até a próxima). O apontamento de horas copia o custo vigente na data. API /colaborador_custo_hora, tabela
 * do Maestria ERP publico.colaborador_custo_hora. Decisão 13: ../api/docs/projetos/gestao_projetos_decisoes.md.
 */
class HourlyCost extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Cadastros > Colaboradores > Configurar Permissões > Gerenciamento de Projeto > Cadastro > 1047 - Custo e capacidade da equipe
    private const PERMISSAO_CONSULTAR = '1047.01';
    private const PERMISSAO_ALTERAR = '1047.02';
    private const ORDENACOES = ['id', 'nome_colaborador', 'vigencia_inicio', 'custo_hora', 'vigente', 'data_cadastro'];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Custo/hora da equipe',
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
            return redirect()->to(base_url('project/hourly_cost'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, '/hourly_cost') === false ? $anterior : base_url('modulos'));
    }

    public function index()
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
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
        $this->scripts_m[] = '/dist/js/project/hourly_cost/index.js';
        $this->context['pode_alterar'] = has_permission(self::PERMISSAO_ALTERAR);
        return $this->tela('project/hourly_cost/index');
    }

    public function create()
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/project/hourly_cost/create.js';
        $this->context['pagetitle'] = 'Novo custo/hora';
        $this->context['colaborador'] = max(0, (int) $this->request->getGet('colaborador'));
        return $this->tela('project/hourly_cost/form');
    }

    public function edit($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/project/hourly_cost/edit.js';
        $this->context['id'] = $id;
        return $this->tela('project/hourly_cost/form');
    }

    public function view($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/project/hourly_cost/view.js';
        $this->context['id'] = $id;
        return $this->tela('project/hourly_cost/form');
    }

    /**
     * Exporta com os filtros, o filtro avançado e a ordem da listagem.
     * GET project/hourly_cost/exportar/{csv|xlsx|pdf}?texto=&vigente=&ativos=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $vigente = $g('vigente') === 'S' ? 'S' : '';
        $ativos = $g('ativos') === '1' ? '1' : '';
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) || in_array($g('ordem'), explode(',', $colunas), true) ? $g('ordem') : 'nome_colaborador';
        $direcao = $g('direcao') === 'desc' ? 'desc' : 'asc';
        $resposta = $this->curl->request('GET', 'colaborador_custo_hora/', [
            'http_errors' => false,
            'query' => array_merge(array_filter(['texto' => $g('texto'), 'vigente' => $vigente, 'ativos' => $ativos, 'avancado' => $g('avancado'), 'colunas' => $colunas], fn($v) => $v !== ''), [
                'offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação agora. Volte e tente novamente.');
        }
        $partes = [$vigente ? 'Só as vigentes hoje' : 'Todas as vigências'];
        if ($ativos) {
            $partes[] = 'Colaboradores ativos';
        }
        if ($g('texto') !== '') {
            $partes[] = 'Busca: "' . $g('texto') . '"';
        }
        if ($g('avancado') !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($g('avancado_texto') !== '' ? $g('avancado_texto') : 'sim', 0, 400, '…');
        }
        $descricaoFiltros = implode(' · ', $partes);
        $exportacao = new Exportacao($this->curl);
        $arquivo = 'custo-hora-equipe-' . date('Ymd-Hi');
        $vigencia = fn($r) => self::data($r->vigencia_inicio) . ($r->vigencia_fim ? ' a ' . self::data($r->vigencia_fim) : ' em diante');
        $situacao = fn($r) => $r->vigente === 'S' ? 'Vigente' : ($r->futura === 'S' ? 'Futura' : 'Encerrada');

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Colaborador', 'largura' => '32%'],
                ['titulo' => 'Vigência', 'largura' => '24%'],
                ['titulo' => 'Custo/hora', 'largura' => '14%', 'classe' => 'num'],
                ['titulo' => 'Situação', 'largura' => '10%'],
                ['titulo' => 'Observação', 'largura' => '20%'],
            ];
            $linhas = array_map(fn($r) => [trim((string) $r->nome_colaborador), $vigencia($r), 'R$ ' . number_format((float) $r->custo_hora, 2, ',', '.'), $situacao($r), (string) ($r->observacao ?? '')], $dados->data);
            return $exportacao->pdf($arquivo, 'Custo/hora da equipe', $colunasPdf, $linhas, $descricaoFiltros);
        }
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('colaborador_custo_hora', explode(',', $colunas), $dados->data, $colunasTexto, [
                'colaborador' => fn($c) => [['Colaborador', fn($r) => trim((string) $r->nome_colaborador), false]],
                'vigencia' => fn($c) => [['Vale a partir de', fn($r) => self::data($r->vigencia_inicio), false], ['Vale até', fn($r) => self::data($r->vigencia_fim), false]],
                'vigente' => fn($c) => [['Situação', $situacao, false]],
            ]);
            if ($linhas) {
                return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, 'Custo/hora', $linhas, $descricaoFiltros, $colunasTexto, 'B2');
            }
        }
        $linhas = [['Código', 'Colaborador', 'Vale a partir de', 'Vale até', 'Custo/hora', 'Situação', 'Observação']];
        foreach ($dados->data as $r) {
            $linhas[] = [$r->id, trim((string) $r->nome_colaborador), self::data($r->vigencia_inicio), self::data($r->vigencia_fim), (float) $r->custo_hora, $situacao($r), (string) ($r->observacao ?? '')];
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, 'Custo/hora', $linhas, $descricaoFiltros, [], 'C2');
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
