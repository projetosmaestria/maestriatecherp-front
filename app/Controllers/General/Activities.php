<?php

namespace App\Controllers\General;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Cadastros > Clientes > Atividades e profissões (cad_ativ). Os dados vêm de /atividade na API.
 */
class Activities extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Venda e Faturamento > Cadastros > 005 - Atividades / Profissões
    private const PERMISSAO_CONSULTAR = '005.01';
    private const PERMISSAO_NOVO = '005.02';
    private const PERMISSAO_ALTERAR = '005.03';
    private const PERMISSAO_EXCLUIR = '005.04';
    private const PERMISSAO_RELATORIOS = '005.05';

    private const ORDENACOES = ['codigo', 'nome', 'cnae', 'ativo', 'qtd_clientes'];
    private const SEM_CNAE = '0000-0/00';

    public function __construct() {
        $this->styles = [
            '/plugins/toastr/toastr.min.css'
        ];

        $this->scripts = [
            '/plugins/toastr/toastr.min.js'
        ];

        $this->context = [
            'pagetitle' => "Atividades e profissões",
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
            return redirect()->to(base_url('general/activities'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'general/activities') === false ? $anterior : base_url('modulos'));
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
        $this->scripts_m[] = '/dist/js/general/activities/index.js';
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR);
        return $this->tela('general/activities/index');
    }

    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/activities/create.js';
        return $this->tela('general/activities/form');
    }

    public function edit($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/activities/edit.js';
        $this->context['id'] = $id;
        return $this->tela('general/activities/form');
    }

    public function view($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/activities/view.js';
        $this->context['id'] = $id;
        return $this->tela('general/activities/form');
    }

    /**
     * Exporta as atividades/profissões com os mesmos filtros e ordem da listagem.
     * GET general/activities/exportar/{csv|xlsx|pdf}?texto=&ativo=&ordem=&direcao=&colunas=&avancado=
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
        $texto = $g('texto');
        $ativo = in_array($g('ativo'), ['S', 'N', ''], true) ? $g('ativo') : 'S';
        // Ordem: os campos fixos ou uma das colunas escolhidas na grid (a API confere pelo catálogo)
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) || in_array($g('ordem'), explode(',', $colunas), true) ? $g('ordem') : 'nome';
        $direcao = $g('direcao') === 'desc' ? 'desc' : 'asc';

        $resposta = $this->curl->request('GET', 'atividade/', [
            'http_errors' => false,
            'query' => array_filter(['avancado' => $g('avancado'), 'colunas' => $colunas], fn($v) => $v !== '') + [
                'texto' => $texto, 'ativo' => $ativo, 'offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        // Filtro avançado inválido: a API explica o problema
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação de atividades e profissões agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'atividades-profissoes-' . date('Ymd-Hi');
        $partes = [['S' => 'Ativas', 'N' => 'Inativas'][$ativo] ?? 'Ativas e inativas'];
        if ($texto !== '') {
            $partes[] = 'Busca: "' . $texto . '"';
        }
        if ($g('avancado') !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($g('avancado_texto') !== '' ? $g('avancado_texto') : 'sim', 0, 400, '…');
        }
        $descricaoFiltros = implode(' · ', $partes);
        $cnae = fn($r) => ($r->cnae ?? '') === self::SEM_CNAE ? '' : trim((string) ($r->cnae ?? ''));
        $situacao = fn($r) => ($r->ativo ?? 'S') === 'N' ? 'Inativa' : 'Ativa';

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Cód.', 'largura' => '8%', 'classe' => 'num'],
                ['titulo' => 'Denominação', 'largura' => '56%'],
                ['titulo' => 'CNAE', 'largura' => '13%'],
                ['titulo' => 'Clientes', 'largura' => '11%', 'classe' => 'num'],
                ['titulo' => 'Situação', 'largura' => '12%'],
            ];
            $linhas = array_map(fn($r) => [$r->codigo, $r->nome, $cnae($r), $r->qtd_clientes ?? 0, $situacao($r)], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de atividades e profissões', $colunasPdf, $linhas, $descricaoFiltros);
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('atividades', explode(',', $colunas), $dados->data, $colunasTexto, [
                'atividade' => fn($c) => [['Denominação', fn($r) => $r->nome, false]],
                'cnae'      => fn($c) => [['CNAE', $cnae, true]],
                'situacao'  => fn($c) => [['Situação', $situacao, false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Atividades e profissões', $linhas, $descricaoFiltros, $colunasTexto, 'B2');
            }
        }

        $linhas = [['Código', 'Denominação', 'CNAE', 'Clientes vinculados', 'Situação']];
        foreach ($dados->data as $r) {
            $linhas[] = [$r->codigo, $r->nome, $cnae($r), $r->qtd_clientes ?? 0, $situacao($r)];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Atividades e profissões', $linhas, $descricaoFiltros, [3], 'C2');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }

}
