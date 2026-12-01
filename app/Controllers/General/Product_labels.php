<?php

namespace App\Controllers\General;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Venda e Faturamento > Produtos > Etiquetas do produto (TFRM_ConsultaImagem / TFRM_CadastroImagem do desktop): as
 * imagens monocromáticas que os produtos recebem para a impressão de etiquetas. O desktop não conferia permissão; aqui
 * valem as de Produtos (009): Consultar para ver e Alterar para incluir, alterar e excluir. Os dados e as regras
 * ficam na API /etiqueta_produto.
 */
class Product_labels extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Colaboradores > Permissões de Acesso > Aba Venda e Faturamento > Cadastros > Produtos > 009 - Cadastro
    private const PERMISSAO_CONSULTAR = '009.01';
    private const PERMISSAO_ALTERAR = '009.03';
    private const ORDENACOES = ['id', 'descricao', 'cadastro', 'qtd_produtos'];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Etiquetas do produto',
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
            return redirect()->to(base_url('general/product_labels'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'general/product_labels') === false ? $anterior : base_url('modulos'));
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
        $this->scripts_m[] = '/dist/js/general/product_labels/index.js';
        return $this->tela('general/product_labels/index');
    }

    public function create()
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/product_labels/create.js';
        return $this->tela('general/product_labels/form');
    }

    public function edit($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/product_labels/edit.js';
        $this->context['id'] = $id;
        return $this->tela('general/product_labels/form');
    }

    public function view($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/product_labels/view.js';
        $this->context['id'] = $id;
        return $this->tela('general/product_labels/form');
    }

    /**
     * Exporta a lista (sem as imagens) com a busca, o filtro avançado e a ordem da grid.
     * GET general/product_labels/exportar/{csv|xlsx|pdf}?texto=&avancado=&avancado_texto=&ordem=&direcao=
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
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) ? $g('ordem') : 'id';
        $direcao = $g('direcao') === 'desc' ? 'desc' : 'asc';
        $filtros = array_filter(['texto' => $g('texto'), 'avancado' => $g('avancado')], fn($v) => $v !== '');

        $resposta = $this->curl->request('GET', 'etiqueta_produto/', [
            'http_errors' => false,
            'query' => array_merge($filtros, ['colunas' => 'id,descricao,medidas,qtd_produtos,cadastro', 'exportacao' => 1, 'offset' => 0, 'limit' => -1,
                'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]])]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())->setBody(strip_tags($dados->message ?? 'Filtro inválido.') . ' Volte, ajuste e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação das etiquetas agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'etiquetas-produto-' . date('Ymd-Hi');
        $partes = [];
        if (isset($filtros['texto'])) $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        if (isset($filtros['avancado'])) $partes[] = 'Filtro avançado: ' . mb_strimwidth($g('avancado_texto') ?: 'sim', 0, 400, '…');
        $descricao = $partes ? implode(' · ', $partes) : 'Todas as etiquetas';
        $medidas = fn($r) => !empty($r->medidas->largura) ? $r->medidas->largura . '×' . $r->medidas->altura . ' px' : '';
        $mono = fn($r) => !empty($r->medidas->monocromatica) ? 'Sim' : 'Não';

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Cód.', 'largura' => '8%', 'classe' => 'num'], ['titulo' => 'Descrição / arquivo', 'largura' => '50%'],
                ['titulo' => 'Tamanho', 'largura' => '14%'], ['titulo' => 'Monocromática', 'largura' => '14%'], ['titulo' => 'Produtos', 'largura' => '14%', 'classe' => 'num'],
            ];
            $linhas = array_map(fn($r) => [$r->id, ['texto' => (string) $r->descricao, 'sub' => (string) $r->nome_arquivo], $medidas($r), $mono($r),
                number_format((float) ($r->col_qtd_produtos ?? 0), 0, ',', '.')], $dados->data);
            return $exportacao->pdf($arquivo, 'Etiquetas do produto', $colunasPdf, $linhas, $descricao, 'portrait');
        }
        $linhas = [['Código', 'Descrição', 'Arquivo', 'Tamanho', 'Monocromática', 'Produtos']];
        foreach ($dados->data as $r) {
            $linhas[] = [$r->id, (string) $r->descricao, (string) $r->nome_arquivo, $medidas($r), $mono($r), (int) ($r->col_qtd_produtos ?? 0)];
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, 'Etiquetas', $linhas, $descricao, ['B'], 'C2');
    }

    private function tela(string $view)
    {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
