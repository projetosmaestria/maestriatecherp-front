<?php

namespace App\Controllers\General;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Venda e Faturamento > Produtos > Classificação de produtos (TfrmConsultaClassificacaoProdutos /
 * TfrmClassificacaoProdutos do desktop): a árvore de classificações "00.00.000.000.0000.0000.0000.0000" que os produtos
 * recebem. Como no desktop, a permissão 009.41 vale para tudo. Os dados e as regras ficam na API /classificacao_produto.
 */
class Product_classifications extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Colaboradores > Permissões de Acesso > Aba Venda e Faturamento > Cadastros > Produtos > 009 - Cadastro > Classificação de Produtos
    private const PERMISSAO = '009.41';
    private const ORDENACOES = ['classificacao', 'id', 'nivel', 'ativo', 'nome'];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Classificação de produtos',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    private function semPermissao()
    {
        if (has_permission(self::PERMISSAO)) {
            return null;
        }
        session()->setFlashdata('error_permissao', aviso_permissao(self::PERMISSAO));
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'general/product_classifications') === false ? $anterior : base_url('modulos'));
    }

    public function index()
    {
        if ($negado = $this->semPermissao()) {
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
        $this->scripts_m[] = '/dist/js/general/product_classifications/index.js';
        return $this->tela('general/product_classifications/index');
    }

    /** Nova (?pai= já abre com a classificação pai escolhida, como o "Nova abaixo desta"). */
    public function create()
    {
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/product_classifications/create.js';
        $this->context['pai'] = (int) $this->request->getGet('pai');
        return $this->tela('general/product_classifications/form');
    }

    public function edit($id)
    {
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/product_classifications/edit.js';
        $this->context['id'] = $id;
        return $this->tela('general/product_classifications/form');
    }

    public function view($id)
    {
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/product_classifications/view.js';
        $this->context['id'] = $id;
        return $this->tela('general/product_classifications/form');
    }

    /**
     * Exporta a árvore com a busca, as inativas (opcional), o filtro avançado e a ordem da grid.
     * GET general/product_classifications/exportar/{csv|xlsx|pdf}?texto=&mostrar_inativas=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) || in_array($g('ordem'), explode(',', $colunas), true) ? $g('ordem') : 'classificacao';
        $direcao = $g('direcao') === 'desc' ? 'desc' : 'asc';
        $filtros = array_filter([
            'texto' => $g('texto'), 'mostrar_inativas' => $g('mostrar_inativas') === '1' ? '1' : '', 'avancado' => $g('avancado'),
        ], fn($v) => $v !== '');
        $pedidas = implode(',', array_unique(array_filter(array_merge(explode(',', $colunas), ['qtd_produtos']))));

        $resposta = $this->curl->request('GET', 'classificacao_produto/', [
            'http_errors' => false,
            'query' => array_merge($filtros, ['colunas' => $pedidas, 'offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]])]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())->setBody(strip_tags($dados->message ?? 'Filtro inválido.') . ' Volte, ajuste e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação da classificação de produtos agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'classificacao-produtos-' . date('Ymd-Hi');
        $partes = [isset($filtros['mostrar_inativas']) ? 'Ativas e inativas' : 'Só as ativas'];
        if (isset($filtros['texto'])) $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        if (isset($filtros['avancado'])) $partes[] = 'Filtro avançado: ' . mb_strimwidth($g('avancado_texto') ?: 'sim', 0, 400, '…');
        $descricao = implode(' · ', $partes);
        $recuo = fn($r) => str_repeat('    ', max(0, (int) $r->nivel - 1));

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Classificação', 'largura' => '30%'], ['titulo' => 'Nome / caminho', 'largura' => '46%'], ['titulo' => 'Nº', 'largura' => '6%', 'classe' => 'num'],
                ['titulo' => 'Situação', 'largura' => '9%'], ['titulo' => 'Produtos', 'largura' => '9%', 'classe' => 'num'],
            ];
            $linhas = array_map(fn($r) => [
                $recuo($r) . $r->classificacao, ['texto' => (string) $r->nome, 'sub' => implode(' › ', $r->caminho)], $r->id,
                $r->ativo === 'N' ? 'Inativa' : 'Ativa', number_format((float) ($r->col_qtd_produtos ?? 0), 0, ',', '.'),
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Classificação de produtos', $colunasPdf, $linhas, $descricao, 'portrait');
        }
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('classificacao_produto', explode(',', $colunas), $dados->data, $colunasTexto, [
                'arvore' => fn($c) => [['Classificação', fn($r) => (string) $r->classificacao, true], ['Nome', fn($r) => (string) $r->nome, false], ['Caminho', fn($r) => implode(' › ', $r->caminho), false]],
            ]);
            if ($linhas) {
                return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, 'Classificação', $linhas, $descricao, $colunasTexto, 'B2');
            }
        }
        $linhas = [['Classificação', 'Nome', 'Caminho', 'Nº', 'Nível', 'Situação', 'Produtos']];
        foreach ($dados->data as $r) {
            $linhas[] = [(string) $r->classificacao, (string) $r->nome, implode(' › ', $r->caminho), $r->id, (int) $r->nivel, $r->ativo === 'N' ? 'Inativa' : 'Ativa', (int) ($r->col_qtd_produtos ?? 0)];
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, 'Classificação', $linhas, $descricao, ['A'], 'B2');
    }

    private function tela(string $view)
    {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
