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

    // Cadastros > Colaboradores > Configurar Permissões > Venda e Faturamento > Cadastros > 050 - Setores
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
     * GET purchase/sectors/exportar/{csv|xlsx|pdf}?texto=&filial=&ativo=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
     * (+ filial_nome só para o texto dos filtros). XLSX/CSV seguem as colunas escolhidas na grid; o PDF mantém o layout.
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
        // Colunas escolhidas na grid (a API confere pelo catálogo; nada fora dele vira SQL)
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $avancado = $g('avancado');
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) || in_array($g('ordem'), explode(',', $colunas), true) ? $g('ordem') : 'nome';
        $direcao = $g('direcao') === 'desc' ? 'desc' : 'asc';

        $resposta = $this->curl->request('GET', 'setor/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_filter([
                'texto' => $g('texto'), 'ativo' => $ativo, 'filial' => $filial, 'com_uso' => 'S', 'avancado' => $avancado, 'colunas' => $colunas,
                'offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ], fn($v) => $v !== ''),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        // Filtro avançado inválido: a API explica o problema
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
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
        if ($avancado !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($g('avancado_texto') !== '' ? $g('avancado_texto') : 'sim', 0, 400, '…');
        }
        $descricaoFiltros = implode(' · ', $partes);
        $sn = fn($v) => $v === 'S' ? 'Sim' : 'Não';
        $situacao = fn($r) => ($r->ativo ?? 'S') === 'N' ? 'Inativo' : 'Ativo';
        $empresa = fn($r) => trim((is_object($r->filial ?? null) ? ($r->filial->codigo ?? '') : (string) ($r->filial ?? '')) . ' - ' . ($r->empresa_nome ?? ''), ' -');
        $padrao = fn($v) => $v === 'X' ? 'Sim' : 'Não';
        // Resumo das marcações (coluna "Marcações" da grid)
        $marcacoes = function ($r) use ($padrao) {
            $itens = [];
            if (($r->est_atual ?? '') === 'S') $itens[] = 'Estoque atual';
            if (($r->estoque_real_vendas ?? '') === 'S') $itens[] = 'Real nas vendas';
            if (($r->considerar_necessidade_compra ?? '') === 'S') $itens[] = 'Necessidade de compra';
            foreach (['padrao_venda' => 'Padrão de vendas', 'padrao_compra' => 'Padrão de compras', 'padrao_producao' => 'Padrão de produção'] as $c => $t) {
                if ($padrao($r->$c ?? '') === 'Sim') $itens[] = $t;
            }
            foreach (['gerar_loteproducao' => 'Lote de produção', 'site' => 'Site', 'dropship' => 'Dropship', 'gerar_bi' => 'BI'] as $c => $t) {
                if (($r->$c ?? '') === 'S') $itens[] = $t;
            }
            return implode(', ', $itens);
        };

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Código', 'largura' => '7%', 'classe' => 'num'],
                ['titulo' => 'Setor', 'largura' => '20%'],
                ['titulo' => 'Empresa', 'largura' => '22%'],
                ['titulo' => 'Produtos c/ estoque', 'largura' => '11%', 'classe' => 'num'],
                ['titulo' => 'Marcações', 'largura' => '32%'],
                ['titulo' => 'Situação', 'largura' => '8%'],
            ];
            $linhas = array_map(fn($r) => [
                $r->codigo, $r->nome, $empresa($r), (int) ($r->qtd_produtos_estoque ?? 0), $marcacoes($r), $situacao($r),
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de setores de estoque', $colunasPdf, $linhas, $descricaoFiltros, 'landscape');
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('setores_estoque', explode(',', $colunas), $dados->data, $colunasTexto, [
                'setor'     => fn($c) => [[$c->rotulo, fn($r) => (string) $r->nome, false]],
                'codigo'    => fn($c) => [[$c->rotulo, fn($r) => (int) $r->codigo, false]],
                'empresa'   => fn($c) => [[$c->rotulo, $empresa, false]],
                'contagem'  => fn($c) => [[$c->rotulo, fn($r) => (int) ($r->{$c->dado} ?? 0), false]],
                'marcacoes' => fn($c) => [[$c->rotulo, $marcacoes, false]],
                'situacao'  => fn($c) => [[$c->rotulo, $situacao, false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Setores de estoque', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        $linhas = [['Código', 'Setor', 'Empresa', 'Produtos com estoque', 'Compõe o estoque atual', 'Estoque real nas vendas',
            'Considerar na necessidade de compra', 'Padrão de vendas', 'Padrão de compras', 'Padrão de produção',
            'Gerar lote de produção', 'Site', 'Dropship', 'Gerar BI', 'Data de cadastro', 'Situação']];
        foreach ($dados->data as $r) {
            $linhas[] = [
                $r->codigo, $r->nome, $empresa($r), (int) ($r->qtd_produtos_estoque ?? 0),
                $sn($r->est_atual ?? 'N'), $sn($r->estoque_real_vendas ?? 'N'), $sn($r->considerar_necessidade_compra ?? 'N'),
                $padrao($r->padrao_venda ?? ''), $padrao($r->padrao_compra ?? ''), $padrao($r->padrao_producao ?? ''),
                $sn($r->gerar_loteproducao ?? 'N'), $sn($r->site ?? 'N'), $sn($r->dropship ?? 'N'), $sn($r->gerar_bi ?? 'N'),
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
