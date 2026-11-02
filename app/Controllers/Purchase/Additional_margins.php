<?php

namespace App\Controllers\Purchase;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Compras / Estoque > Custos e preços > Margens adicionais (comp_margem; no desktop, "Composições da margem").
 * Os dados vêm de /margem_adicional na API.
 */
class Additional_margins extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Venda e Faturamento > Cadastros > Produtos > 339 - Composições da margem
    private const PERMISSAO_CONSULTAR = '339.01';
    private const PERMISSAO_NOVO = '339.02';
    private const PERMISSAO_ALTERAR = '339.03';
    private const PERMISSAO_EXCLUIR = '339.04';
    private const PERMISSAO_RELATORIOS = '339.05';

    private const ORDENACOES = ['codigo', 'descricao', 'perc', 'tipo', 'despesa', 'ativo', 'qtd_produtos'];
    private const TIPOS = ['O' => 'Outro', 'C' => 'Comissões', 'I' => 'Impostos', 'T' => 'Taxas'];
    private const DESPESAS = ['F' => 'Fixa', 'V' => 'Variável'];

    public function __construct() {
        $this->styles = [
            '/plugins/toastr/toastr.min.css'
        ];

        $this->scripts = [
            '/plugins/toastr/toastr.min.js'
        ];

        $this->context = [
            'pagetitle' => "Margens adicionais",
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
            return redirect()->to(base_url('purchase/additional_margins'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'purchase/additional_margins') === false ? $anterior : base_url('modulos'));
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
        $this->scripts_m[] = '/dist/js/purchase/additional_margins/index.js';
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR);
        return $this->tela('purchase/additional_margins/index');
    }

    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/purchase/additional_margins/create.js';
        return $this->tela('purchase/additional_margins/form');
    }

    public function edit($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/purchase/additional_margins/edit.js';
        $this->context['id'] = $id;
        return $this->tela('purchase/additional_margins/form');
    }

    public function view($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/purchase/additional_margins/view.js';
        $this->context['id'] = $id;
        return $this->tela('purchase/additional_margins/form');
    }

    /**
     * Exporta as margens com os mesmos filtros e ordem da listagem.
     * GET purchase/additional_margins/exportar/{csv|xlsx|pdf}?texto=&ativo=&tipo=&despesa=&ordem=&direcao=&colunas=&avancado=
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
        $tipo = isset(self::TIPOS[$g('tipo')]) ? $g('tipo') : '';
        $despesa = isset(self::DESPESAS[$g('despesa')]) ? $g('despesa') : '';
        // Ordem: os campos fixos ou uma das colunas escolhidas na grid (a API confere pelo catálogo)
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) || in_array($g('ordem'), explode(',', $colunas), true) ? $g('ordem') : 'descricao';
        $direcao = $g('direcao') === 'desc' ? 'desc' : 'asc';

        $resposta = $this->curl->request('GET', 'margem_adicional/', [
            'http_errors' => false,
            'query' => array_filter(['avancado' => $g('avancado'), 'colunas' => $colunas, 'tipo' => $tipo, 'despesa' => $despesa], fn($v) => $v !== '') + [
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
                ->setBody('Não foi possível gerar a exportação de margens adicionais agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'margens-adicionais-' . date('Ymd-Hi');
        $partes = [['S' => 'Ativas', 'N' => 'Inativas'][$ativo] ?? 'Ativas e inativas'];
        if ($tipo !== '') {
            $partes[] = 'Tipo: ' . self::TIPOS[$tipo];
        }
        if ($despesa !== '') {
            $partes[] = 'Despesa: ' . self::DESPESAS[$despesa];
        }
        if ($texto !== '') {
            $partes[] = 'Busca: "' . $texto . '"';
        }
        if ($g('avancado') !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($g('avancado_texto') !== '' ? $g('avancado_texto') : 'sim', 0, 400, '…');
        }
        $partes[] = 'Soma dos percentuais: ' . number_format((float) ($dados->soma_perc ?? 0), 3, ',', '.') . '%';
        $descricaoFiltros = implode(' · ', $partes);
        $situacao = fn($r) => ($r->ativo ?? 'S') === 'N' ? 'Inativa' : 'Ativa';
        $nomeTipo = fn($r) => self::TIPOS[$r->tipo ?? 'O'] ?? '';
        $nomeDespesa = fn($r) => self::DESPESAS[$r->despesa ?? 'V'] ?? '';
        $perc = fn($r) => (float) ($r->perc ?? 0);

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Cód.', 'largura' => '7%', 'classe' => 'num'],
                ['titulo' => 'Descrição', 'largura' => '37%'],
                ['titulo' => 'Tipo', 'largura' => '13%'],
                ['titulo' => 'Despesa', 'largura' => '11%'],
                ['titulo' => '%', 'largura' => '10%', 'classe' => 'num'],
                ['titulo' => 'Produtos', 'largura' => '10%', 'classe' => 'num'],
                ['titulo' => 'Situação', 'largura' => '12%'],
            ];
            $linhas = array_map(fn($r) => [$r->codigo, $r->descricao, $nomeTipo($r), $nomeDespesa($r), number_format($perc($r), 3, ',', '.'), $r->qtd_produtos ?? 0, $situacao($r)], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de margens adicionais', $colunasPdf, $linhas, $descricaoFiltros);
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('margens_adicionais', explode(',', $colunas), $dados->data, $colunasTexto, [
                'margem'      => fn($c) => [['Descrição', fn($r) => $r->descricao, false]],
                'tipo_margem' => fn($c) => [['Tipo', $nomeTipo, false]],
                'despesa'     => fn($c) => [['Despesa', $nomeDespesa, false]],
                'percentual'  => fn($c) => [['Percentual (%)', $perc, false]],
                'situacao'    => fn($c) => [['Situação', $situacao, false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Margens adicionais', $linhas, $descricaoFiltros, $colunasTexto, 'B2');
            }
        }

        $linhas = [['Código', 'Descrição', 'Tipo', 'Despesa', 'Percentual (%)', 'Produtos', 'Situação']];
        foreach ($dados->data as $r) {
            $linhas[] = [$r->codigo, $r->descricao, $nomeTipo($r), $nomeDespesa($r), $perc($r), $r->qtd_produtos ?? 0, $situacao($r)];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Margens adicionais', $linhas, $descricaoFiltros, [], 'C2');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }

}
