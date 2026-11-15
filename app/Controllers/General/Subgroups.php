<?php

namespace App\Controllers\General;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

class Subgroups extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Cadastros > Colaboradores > Configurar Permissões > Cadastros > Produtos > 012 - Subgrupos
    private const PERMISSAO_CONSULTAR = '012.01';
    private const PERMISSAO_NOVO = '012.02';
    private const PERMISSAO_ALTERAR = '012.03';
    private const PERMISSAO_EXCLUIR = '012.04';
    private const PERMISSAO_RELATORIOS = '012.05';

    private const ORDENACOES = ['codigo', 'descricao', 'grupo_nome', 'ativo', 'qtd_produtos'];

    public function __construct() {
        $this->styles = [
            '/plugins/toastr/toastr.min.css'
        ];

        $this->scripts = [
            '/plugins/toastr/toastr.min.js'
        ];

        $this->context = [
            'pagetitle' => "Subgrupos de produtos",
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
            return redirect()->to(base_url('general/subgroups'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'general/subgroups') === false ? $anterior : base_url('modulos'));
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
        $this->scripts_m[] = '/dist/js/general/subgroups/index.js';
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR);
        return $this->tela('general/subgroups/index');
    }

    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/subgroups/create.js';
        // Aberto a partir do grupo (botão "Novo subgrupo")
        $this->context['grupo_inicial'] = (int) $this->request->getGet('grupo') ?: '';
        return $this->tela('general/subgroups/form');
    }

    public function edit($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/subgroups/edit.js';
        $this->context['id'] = $id;
        return $this->tela('general/subgroups/form');
    }

    public function view($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/subgroups/view.js';
        $this->context['id'] = $id;
        return $this->tela('general/subgroups/form');
    }

    /**
     * Exporta subgrupos de produtos com os mesmos filtros e ordem da listagem.
     * GET general/subgroups/exportar/{csv|xlsx|pdf}?texto=&ativo=&cod_grupo=&grupo=&ordem=&direcao=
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
        // Colunas escolhidas na grid (a API confere pelo catálogo; nada fora dele vira SQL)
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $avancado = $g('avancado');
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) || in_array($g('ordem'), explode(',', $colunas), true) ? $g('ordem') : 'grupo_nome';
        $direcao = $g('direcao') === 'desc' ? 'desc' : 'asc';
        $grupo = (int) $g('cod_grupo');

        $resposta = $this->curl->request('GET', 'subgrupo/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_filter(['avancado' => $avancado, 'colunas' => $colunas], fn($v) => $v !== '') + [
                'texto' => $g('texto'), 'ativo' => $ativo,
                'cod_grupo' => $grupo ?: '',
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
                ->setBody('Não foi possível gerar a exportação de subgrupos de produtos agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'subgrupos-de-produtos-' . date('Ymd-Hi');
        $partes = [['S' => 'Ativos', 'N' => 'Inativos'][$ativo] ?? 'Ativos e inativos'];
        if ($grupo) {
            $partes[] = 'Grupo: ' . ($g('grupo') !== '' ? $g('grupo') : $grupo);
        }
        if ($g('texto') !== '') {
            $partes[] = 'Busca: "' . $g('texto') . '"';
        }
        if ($avancado !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($g('avancado_texto') !== '' ? $g('avancado_texto') : 'sim', 0, 400, '…');
        }
        $descricaoFiltros = implode(' · ', $partes);
        $situacao = fn($r) => ($r->ativo ?? 'S') === 'N' ? 'Inativo' : 'Ativo';

        if ($formato === 'pdf') {
            $colunas = [
                ['titulo' => 'Grupo', 'largura' => '30%'],
                ['titulo' => 'Cód.', 'largura' => '8%', 'classe' => 'num'],
                ['titulo' => 'Subgrupo', 'largura' => '32%'],
                ['titulo' => 'Produtos', 'largura' => '15%', 'classe' => 'num'],
                ['titulo' => 'Situação', 'largura' => '15%'],
            ];
            $linhas = array_map(fn($r) => [$r->grupo_nome ?? '', $r->codigo, $r->descricao, $r->qtd_produtos ?? 0, $situacao($r)], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de subgrupos de produtos', $colunas, $linhas, $descricaoFiltros);
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid (o PDF mantém o layout do relatório)
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('subgrupos_produtos', explode(',', $colunas), $dados->data, $colunasTexto, [
                'codigo'   => fn($c) => [[$c->rotulo === 'Cód.' ? 'Código' : ($c->rotulo === 'Cód. no grupo' ? 'Código no grupo' : $c->rotulo), fn($r) => (int) $r->codigo, false]],
                'grupo'    => fn($c) => [[$c->rotulo, fn($r) => (string) ($r->grupo_nome ?? '') !== '' ? (string) $r->grupo_nome : 'Sem grupo', false]],
                'subgrupo' => fn($c) => [[$c->rotulo, fn($r) => (string) $r->descricao, false]],
                'contagem' => fn($c) => [[$c->rotulo, fn($r) => (int) ($r->{$c->dado} ?? 0), false]],
                'situacao' => fn($c) => [[$c->rotulo, $situacao, false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Subgrupos', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        $linhas = [['Grupo', 'Código no grupo', 'Subgrupo', 'Descrição reduzida', 'Produtos', 'Situação']];
        foreach ($dados->data as $r) {
            $linhas[] = [$r->grupo_nome ?? '', $r->codigo, $r->descricao, $r->descricao_reduzida ?? '', $r->qtd_produtos ?? 0, $situacao($r)];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Subgrupos', $linhas, $descricaoFiltros, [], 'C2');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }

}
