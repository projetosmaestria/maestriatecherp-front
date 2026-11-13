<?php

namespace App\Controllers\General;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Venda e Faturamento > Cadastros > Exceções de bloqueio de vendas (TForm_RegrasLiberaVenda / TCad_RegraLiberaVenda do
 * desktop, permissão 361): libera, nas etapas marcadas, a venda que os Parâmetros de bloqueio de vendas barrariam,
 * para a combinação de pedidos, clientes, centros de custo, transações, séries, formas de pagamento, vendedores,
 * tabelas de preço, produtos e serviços, com validade e faixa de valores. Os dados e as regras ficam na API /excecao_bloqueio.
 */
class Sale_block_exceptions extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Colaboradores > Permissões de Acesso > Aba Venda e Faturamento > Cadastros > 361 - Regras de liberação de venda
    private const PERMISSAO_CONSULTAR = '361.01';
    private const PERMISSAO_NOVA = '361.02';
    private const PERMISSAO_ALTERAR = '361.03';
    private const PERMISSAO_RELATORIOS = '361.05';
    private const LIMITE_PDF = 500;
    private const ORDENACOES = ['prioridade', 'codigo', 'descricao'];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/inputmask/jquery.inputmask.min.js', '/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Exceções de bloqueio de vendas',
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
            return redirect()->to(base_url('general/sale_block_exceptions'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'general/sale_block_exceptions') === false ? $anterior : base_url('modulos'));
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
        $this->scripts_m[] = '/dist/js/general/sale_block_exceptions/index.js';
        return $this->tela('general/sale_block_exceptions/index');
    }

    /** Nova (?copiar= parte de outra exceção, para criar uma parecida). */
    public function create()
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVA)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/sale_block_exceptions/create.js';
        $this->context['copiar'] = (int) $this->request->getGet('copiar');
        return $this->tela('general/sale_block_exceptions/form');
    }

    public function edit($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/sale_block_exceptions/edit.js';
        $this->context['id'] = $id;
        return $this->tela('general/sale_block_exceptions/form');
    }

    public function view($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/sale_block_exceptions/view.js';
        $this->context['id'] = $id;
        return $this->tela('general/sale_block_exceptions/form');
    }

    /**
     * Exporta as exceções com a busca, a situação, o filtro avançado e a ordem da grid (o "Relatório" do desktop, 361.05, não tinha relatório).
     * GET general/sale_block_exceptions/exportar/{csv|xlsx|pdf}?texto=&situacao=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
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
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) || in_array($g('ordem'), explode(',', $colunas), true) ? $g('ordem') : 'descricao';
        $direcao = $g('direcao') === 'desc' ? 'desc' : 'asc';
        $filtros = array_filter(['texto' => $g('texto'), 'situacao' => in_array($g('situacao'), ['S', 'N'], true) ? $g('situacao') : '', 'avancado' => $g('avancado')], fn($v) => $v !== '');

        $resposta = $this->curl->request('GET', 'excecao_bloqueio/', [
            'http_errors' => false,
            'query' => array_merge($filtros, array_filter(['colunas' => $colunas]), [
                'offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())->setBody(strip_tags($dados->message ?? 'Filtro inválido.') . ' Volte, ajuste e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação das exceções de bloqueio de vendas agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'excecoes-bloqueio-vendas-' . date('Ymd-Hi');
        $partes = ['Ordenado por ' . $ordem];
        if (isset($filtros['situacao'])) $partes[] = $filtros['situacao'] === 'S' ? 'Só as ativas' : 'Só as inativas';
        if (isset($filtros['texto'])) $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        if (isset($filtros['avancado'])) $partes[] = 'Filtro avançado: ' . mb_strimwidth($g('avancado_texto') ?: 'sim', 0, 400, '…');
        $descricao = implode(' · ', $partes);

        if ($formato === 'pdf') {
            ini_set('memory_limit', '512M');
            if (count($dados->data) > self::LIMITE_PDF) {
                $descricao .= ' · PDF com as primeiras ' . self::LIMITE_PDF . ' de ' . number_format(count($dados->data), 0, ',', '.') . ' (use a planilha para todas)';
                $dados->data = array_slice($dados->data, 0, self::LIMITE_PDF);
            }
            $colunasPdf = [
                ['titulo' => 'Prior.', 'largura' => '5%', 'classe' => 'num'], ['titulo' => 'Cód.', 'largura' => '5%', 'classe' => 'num'],
                ['titulo' => 'Descrição', 'largura' => '22%'], ['titulo' => 'Libera em', 'largura' => '20%'],
                ['titulo' => 'Clientes / produtos / serviços', 'largura' => '20%'], ['titulo' => 'Outras aplicações / validade e valores', 'largura' => '28%'],
            ];
            $linhas = array_map(fn($r) => [
                $r->prioridade, $r->codigo, ['texto' => (string) $r->descricao, 'sub' => $r->ativo === 'N' ? 'Inativa' : ''], self::etapas($r),
                ['texto' => 'Clientes: ' . $r->clientes->texto, 'sub' => 'Produtos: ' . $r->produtos->texto . ' · Serviços: ' . $r->servicos->texto],
                ['texto' => implode('; ', $r->outras) ?: 'Demais aplicações gerais', 'sub' => implode('; ', $r->condicoes)],
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Exceções de bloqueio de vendas', $colunasPdf, $linhas, $descricao, 'landscape');
        }
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('excecoes_bloqueio', explode(',', $colunas), $dados->data, $colunasTexto, [
                'prioridade' => fn($c) => [[$c->rotulo, fn($r) => (int) $r->prioridade, false]],
                'excecao' => fn($c) => [[$c->rotulo, fn($r) => (string) $r->descricao, false], ['Ativa', fn($r) => $r->ativo === 'N' ? 'Não' : 'Sim', false]],
                'etapas' => fn($c) => [[$c->rotulo, fn($r) => self::etapas($r), false]],
                'aplicacao' => fn($c) => [[$c->rotulo, fn($r) => (string) ($r->{$c->dado}->texto ?? ''), false]],
                'outras' => fn($c) => [[$c->rotulo, fn($r) => implode('; ', $r->outras), false]],
                'condicoes' => fn($c) => [[$c->rotulo, fn($r) => implode('; ', $r->condicoes), false]],
            ]);
            if ($linhas) {
                return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, 'Exceções de bloqueio de vendas', $linhas, $descricao, $colunasTexto, 'D2');
            }
        }
        $linhas = [['Prioridade', 'Código', 'Descrição', 'Ativa', 'Libera em', 'Clientes', 'Produtos', 'Serviços', 'Outras aplicações', 'Validade e valores']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->prioridade, $r->codigo, (string) $r->descricao, $r->ativo === 'N' ? 'Não' : 'Sim', self::etapas($r), $r->clientes->texto, $r->produtos->texto,
                $r->servicos->texto, implode('; ', $r->outras), implode('; ', $r->condicoes)];
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, 'Exceções de bloqueio de vendas', $linhas, $descricao, ['C'], 'D2');
    }

    private static function etapas($r): string
    {
        return !empty($r->etapas->todas) ? 'Todas as etapas' : implode(', ', $r->etapas->itens ?? []);
    }

    private function tela(string $view)
    {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
