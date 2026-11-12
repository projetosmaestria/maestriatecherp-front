<?php

namespace App\Controllers\General;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Venda e Faturamento > Produtos > Modelos de produto (TFRM_ConsultaModeloProduto / TFRM_CadastroModeloProduto do
 * desktop): o modelo que o produto recebe e que sai na impressão de orçamentos e etiquetas. O desktop não conferia
 * permissão; aqui valem as de Produtos (009): Consultar para ver e Alterar para incluir, alterar, inativar e excluir.
 * Os dados e as regras ficam na API /modelo_produto.
 */
class Product_models extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Colaboradores > Permissões de Acesso > Aba Venda e Faturamento > Cadastros > Produtos > 009 - Cadastro
    private const PERMISSAO_CONSULTAR = '009.01';
    private const PERMISSAO_ALTERAR = '009.03';
    private const ORDENACOES = ['id', 'descricao', 'ativo', 'cadastro', 'qtd_produtos'];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Modelos de produto',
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
            return redirect()->to(base_url('general/product_models'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'general/product_models') === false ? $anterior : base_url('modulos'));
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
        $this->scripts_m[] = '/dist/js/general/product_models/index.js';
        return $this->tela('general/product_models/index');
    }

    public function create()
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/product_models/create.js';
        return $this->tela('general/product_models/form');
    }

    public function edit($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/product_models/edit.js';
        $this->context['id'] = $id;
        return $this->tela('general/product_models/form');
    }

    public function view($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/product_models/view.js';
        $this->context['id'] = $id;
        return $this->tela('general/product_models/form');
    }

    /**
     * Exporta os modelos com a busca, os inativos (opcional), o filtro avançado e a ordem da grid.
     * GET general/product_models/exportar/{csv|xlsx|pdf}?texto=&mostrar_inativos=&avancado=&avancado_texto=&ordem=&direcao=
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
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) ? $g('ordem') : 'descricao';
        $direcao = $g('direcao') === 'desc' ? 'desc' : 'asc';
        $filtros = array_filter(['texto' => $g('texto'), 'mostrar_inativos' => $g('mostrar_inativos') === '1' ? '1' : '', 'avancado' => $g('avancado')], fn($v) => $v !== '');

        $resposta = $this->curl->request('GET', 'modelo_produto/', [
            'http_errors' => false,
            'query' => array_merge($filtros, ['colunas' => 'id,descricao,ativo,qtd_produtos,cadastro', 'offset' => 0, 'limit' => -1,
                'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]])]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())->setBody(strip_tags($dados->message ?? 'Filtro inválido.') . ' Volte, ajuste e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação dos modelos agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'modelos-produto-' . date('Ymd-Hi');
        $partes = [isset($filtros['mostrar_inativos']) ? 'Ativos e inativos' : 'Só os ativos'];
        if (isset($filtros['texto'])) $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        if (isset($filtros['avancado'])) $partes[] = 'Filtro avançado: ' . mb_strimwidth($g('avancado_texto') ?: 'sim', 0, 400, '…');
        $descricao = implode(' · ', $partes);
        $data = fn($d) => $d && substr((string) $d, 0, 4) > '1900' ? date('d/m/Y', strtotime(substr((string) $d, 0, 10))) : '';
        $situacao = fn($r) => $r->ativo === 'N' ? 'Inativo' : 'Ativo';

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Cód.', 'largura' => '10%', 'classe' => 'num'], ['titulo' => 'Descrição', 'largura' => '50%'],
                ['titulo' => 'Situação', 'largura' => '12%'], ['titulo' => 'Produtos', 'largura' => '14%', 'classe' => 'num'], ['titulo' => 'Cadastro', 'largura' => '14%'],
            ];
            $linhas = array_map(fn($r) => [$r->id, (string) $r->descricao, $situacao($r), number_format((float) ($r->col_qtd_produtos ?? 0), 0, ',', '.'), $data($r->cadastro)], $dados->data);
            return $exportacao->pdf($arquivo, 'Modelos de produto', $colunasPdf, $linhas, $descricao, 'portrait');
        }
        $linhas = [['Código', 'Descrição', 'Situação', 'Produtos', 'Cadastro']];
        foreach ($dados->data as $r) {
            $linhas[] = [$r->id, (string) $r->descricao, $situacao($r), (int) ($r->col_qtd_produtos ?? 0), $data($r->cadastro)];
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, 'Modelos', $linhas, $descricao, [], 'C2');
    }

    private function tela(string $view)
    {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
