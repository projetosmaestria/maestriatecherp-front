<?php

namespace App\Controllers\General;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

class Subregions extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Cadastros > Clientes > 348 - Subregiões
    private const PERMISSAO_CONSULTAR = '348.01';
    private const PERMISSAO_NOVO = '348.02';
    private const PERMISSAO_ALTERAR = '348.03';
    private const PERMISSAO_EXCLUIR = '348.04';
    private const PERMISSAO_RELATORIOS = '348.05';

    private const ORDENACOES = ['codigo', 'nome', 'regiao_nome', 'vendedor_nome', 'qtd_cidades', 'qtd_clientes'];

    public function __construct() {
        $this->styles = [
            '/plugins/toastr/toastr.min.css'
        ];

        $this->scripts = [
            '/plugins/toastr/toastr.min.js'
        ];

        $this->context = [
            'pagetitle' => "Sub-regiões",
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
            return redirect()->to(base_url('general/subregions'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'general/subregions') === false ? $anterior : base_url('modulos'));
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
        $this->scripts_m[] = '/dist/js/general/subregions/index.js';
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR);
        $this->context['estados'] = get_uf();
        return $this->tela('general/subregions/index');
    }

    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/subregions/create.js';
        $this->context['estados'] = get_uf();
        return $this->tela('general/subregions/form');
    }

    public function edit($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/subregions/edit.js';
        $this->context['estados'] = get_uf();
        $this->context['id'] = $id;
        return $this->tela('general/subregions/form');
    }

    public function view($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/subregions/view.js';
        $this->context['id'] = $id;
        return $this->tela('general/subregions/form');
    }

    /**
     * Exporta as sub-regiões com os mesmos filtros e ordem da listagem.
     * GET general/subregions/exportar/{csv|xlsx|pdf}?texto=&regiao_id=&regiao=&vendedor_id=&vendedor=&uf=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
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
        $regiao = $g('regiao_id') === '' ? '' : (string) (int) $g('regiao_id');
        $vendedor = (int) $g('vendedor_id');
        $uf = preg_match('/^[A-Z]{2}$/', $g('uf')) ? $g('uf') : '';
        // Ordem: os campos fixos ou uma das colunas escolhidas na grid (a API confere pelo catálogo)
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) || in_array($g('ordem'), explode(',', $colunas), true) ? $g('ordem') : 'nome';
        $direcao = $g('direcao') === 'desc' ? 'desc' : 'asc';

        $resposta = $this->curl->request('GET', 'subregiao/', [
            'http_errors' => false,
            'query' => array_filter(['avancado' => $g('avancado'), 'colunas' => $colunas], fn($v) => $v !== '') + [
                'texto' => $g('texto'), 'regiao_id' => $regiao, 'vendedor_id' => $vendedor ?: '', 'uf' => $uf,
                'offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        // Filtro avançado inválido: a API explica o problema
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação de sub-regiões agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'sub-regioes-' . date('Ymd-Hi');
        $partes = [];
        if ($regiao !== '') {
            $partes[] = 'Região: ' . ($regiao === '0' ? 'sem região' : ($g('regiao') !== '' ? $g('regiao') : $regiao));
        }
        if ($vendedor) {
            $partes[] = 'Vendedor: ' . ($g('vendedor') !== '' ? $g('vendedor') : $vendedor);
        }
        if ($uf !== '') {
            $partes[] = 'Com cidades em ' . $uf;
        }
        if ($g('texto') !== '') {
            $partes[] = 'Busca: "' . $g('texto') . '"';
        }
        if ($g('avancado') !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($g('avancado_texto') !== '' ? $g('avancado_texto') : 'sim', 0, 400, '…');
        }
        $descricaoFiltros = $partes ? implode(' · ', $partes) : 'Todas as sub-regiões';

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Cód.', 'largura' => '8%', 'classe' => 'num'],
                ['titulo' => 'Sub-região', 'largura' => '32%'],
                ['titulo' => 'Região', 'largura' => '20%'],
                ['titulo' => 'Vendedor', 'largura' => '20%'],
                ['titulo' => 'Cidades', 'largura' => '10%', 'classe' => 'num'],
                ['titulo' => 'Clientes', 'largura' => '10%', 'classe' => 'num'],
            ];
            $linhas = array_map(fn($s) => [$s->codigo, $s->nome, $s->regiao_nome ?? '', $s->vendedor_nome ?? '', $s->qtd_cidades ?? 0, $s->qtd_clientes ?? 0], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de sub-regiões', $colunasPdf, $linhas, $descricaoFiltros);
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('subregioes', explode(',', $colunas), $dados->data, $colunasTexto, [
                'subregiao' => fn($c) => [['Sub-região', fn($s) => $s->nome, false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Sub-regiões', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        $linhas = [['Código', 'Sub-região', 'Região', 'Vendedor', 'Cidades', 'Clientes']];
        foreach ($dados->data as $s) {
            $linhas[] = [$s->codigo, $s->nome, $s->regiao_nome ?? '', $s->vendedor_nome ?? '', $s->qtd_cidades ?? 0, $s->qtd_clientes ?? 0];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Sub-regiões', $linhas, $descricaoFiltros, [], 'C2');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }

}
