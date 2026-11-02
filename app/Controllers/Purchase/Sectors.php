<?php

namespace App\Controllers\Purchase;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Compras > Cadastros > Setores de Estoque. API: /setor (api/controllers/compra/setor.js); a listagem pede
 * com_uso=S para trazer os produtos com estoque de cada setor.
 */
class Sectors extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Venda e Faturamento > Cadastros > 050 - Setores
    private const PERMISSAO_CONSULTAR = '050.01';
    private const PERMISSAO_NOVO = '050.02';
    private const PERMISSAO_ALTERAR = '050.03';
    private const PERMISSAO_EXCLUIR = '050.04';
    private const PERMISSAO_RELATORIOS = '050.05';

    private const ORDENACOES = ['codigo', 'nome', 'filial', 'ativo', 'qtd_produtos_estoque'];

    public function __construct() {
        $this->styles = [
            '/plugins/toastr/toastr.min.css'
        ];

        $this->scripts = [
            '/plugins/inputmask/jquery.inputmask.min.js',
            '/plugins/toastr/toastr.min.js'
        ];

        $this->context = [
            'pagetitle' => "Setores de Estoque",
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
            return redirect()->to(base_url('purchase/sectors'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'purchase/sectors') === false ? $anterior : base_url('modulos'));
    }

    public function index() {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }

        $this->styles[] = '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css';
        array_unshift($this->scripts,
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
            '/plugins/datatables-checkboxes/js/dataTables.checkboxes.min.js'
        );
        $this->scripts_m[] = '/dist/js/purchase/sectors/index.js';
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR);
        return $this->tela('purchase/sectors/index');
    }

    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/purchase/sectors/create.js';
        return $this->tela('purchase/sectors/form');
    }

    public function edit($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/purchase/sectors/edit.js';
        $this->context['id'] = $id;
        return $this->tela('purchase/sectors/form');
    }

    public function view($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/purchase/sectors/view.js';
        $this->context['id'] = $id;
        return $this->tela('purchase/sectors/form');
    }

    /**
     * Exporta os setores com os mesmos filtros e ordem da listagem.
     * GET purchase/sectors/exportar/{csv|xlsx|pdf}?texto=&filial=&ativo=&ordem=&direcao= (+ filial_nome só para o texto dos filtros)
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
        $ativo = in_array($g('ativo'), ['S', 'N', ''], true) ? $g('ativo') : 'S';
        $filial = ctype_digit($g('filial')) ? $g('filial') : '';
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) ? $g('ordem') : 'nome';
        $direcao = $g('direcao') === 'desc' ? 'desc' : 'asc';

        $resposta = $this->curl->request('GET', 'setor/', [
            'http_errors' => false,
            'query' => array_filter([
                'texto' => $g('texto'), 'ativo' => $ativo, 'filial' => $filial, 'com_uso' => 'S',
                'offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ], fn($v) => $v !== ''),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação de setores agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'setores-de-estoque-' . date('Ymd-Hi');
        $partes = [['S' => 'Ativos', 'N' => 'Inativos'][$ativo] ?? 'Ativos e inativos'];
        if ($filial !== '') {
            $partes[] = mb_substr($g('filial_nome'), 0, 120) ?: 'Empresa ' . $filial;
        }
        if ($g('texto') !== '') {
            $partes[] = 'Busca: "' . $g('texto') . '"';
        }
        $descricaoFiltros = implode(' · ', $partes);
        $sn = fn($v) => $v === 'S' ? 'Sim' : 'Não';
        $situacao = fn($r) => ($r->ativo ?? 'S') === 'N' ? 'Inativo' : 'Ativo';
        $empresa = fn($r) => is_object($r->filial ?? null)
            ? trim(($r->filial->codigo ?? '') . ' - ' . (($r->filial->nome_fantasia ?? '') ?: ($r->filial->razao_social ?? '')))
            : (string) ($r->filial ?? '');

        if ($formato === 'pdf') {
            $colunas = [
                ['titulo' => 'Código', 'largura' => '8%', 'classe' => 'num'],
                ['titulo' => 'Setor', 'largura' => '24%'],
                ['titulo' => 'Empresa', 'largura' => '26%'],
                ['titulo' => 'Produtos c/ estoque', 'largura' => '12%', 'classe' => 'num'],
                ['titulo' => 'Estoque atual', 'largura' => '10%'],
                ['titulo' => 'Real nas vendas', 'largura' => '10%'],
                ['titulo' => 'Situação', 'largura' => '10%'],
            ];
            $linhas = array_map(fn($r) => [
                $r->codigo, $r->nome, $empresa($r), (int) ($r->qtd_produtos_estoque ?? 0),
                $sn($r->est_atual ?? 'N'), $sn($r->estoque_real_vendas ?? 'N'), $situacao($r),
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de setores de estoque', $colunas, $linhas, $descricaoFiltros, 'landscape');
        }

        $linhas = [['Código', 'Setor', 'Empresa', 'Produtos com estoque', 'Compõe o estoque atual', 'Estoque real nas vendas',
            'Considerar na necessidade de compra', 'Padrão de vendas', 'Padrão de compras', 'Padrão de produção', 'Data de cadastro', 'Situação']];
        $padrao = fn($v) => $v === 'X' ? 'Sim' : 'Não';
        foreach ($dados->data as $r) {
            $linhas[] = [
                $r->codigo, $r->nome, $empresa($r), (int) ($r->qtd_produtos_estoque ?? 0),
                $sn($r->est_atual ?? 'N'), $sn($r->estoque_real_vendas ?? 'N'), $sn($r->considerar_necessidade_compra ?? 'N'),
                $padrao($r->padrao_venda ?? ''), $padrao($r->padrao_compra ?? ''), $padrao($r->padrao_producao ?? ''),
                self::data($r->data_cadastro ?? null), $situacao($r),
            ];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Setores de estoque', $linhas, $descricaoFiltros, [], 'C2');
    }

    private static function data($data): string
    {
        return $data && strtotime($data) > 0 && substr($data, 0, 4) !== '0000' ? date('d/m/Y', strtotime(substr($data, 0, 10))) : '';
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }

}
