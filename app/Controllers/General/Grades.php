<?php

namespace App\Controllers\General;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

class Grades extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Cadastros > Colaboradores > Configurar Permissões > Cadastros > Produtos > Grades > 300 - Cadastro
    private const PERMISSAO_CONSULTAR = '300.01';
    private const PERMISSAO_NOVO = '300.02';
    private const PERMISSAO_ALTERAR = '300.03';
    private const PERMISSAO_EXCLUIR = '300.04';
    private const PERMISSAO_RELATORIOS = '300.05';
    // Cadastros > Produtos > 009 - Cadastro > Subprodutos que compõe este produto (composição e serviços da grade)
    private const PERMISSAO_COMPOSICAO = '009.08';

    private const ORDENACOES = ['codigo', 'descricao', 'num_original', 'grupo_nome', 'marca_nome', 'qtd_variacoes', 'qtd_ativas', 'preco', 'ativo'];

    public function __construct() {
        $this->styles = [
            '/plugins/toastr/toastr.min.css'
        ];

        $this->scripts = [
            '/plugins/toastr/toastr.min.js'
        ];

        $this->context = [
            'pagetitle' => "Grades",
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'tipos' => Products::tiposProduto(),
            'origens' => Products::ORIGENS,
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
            return redirect()->to(base_url('general/grades'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'general/grades') === false ? $anterior : base_url('modulos'));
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
        $this->scripts_m[] = '/dist/js/general/grades/index.js';
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR);
        return $this->tela('general/grades/index');
    }

    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/grades/create.js';
        return $this->formulario();
    }

    public function edit($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/grades/edit.js';
        $this->context['id'] = $id;
        return $this->formulario();
    }

    public function view($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/grades/view.js';
        $this->context['id'] = $id;
        return $this->formulario();
    }

    private function formulario() {
        // Bloco de preços (o mesmo do cadastro de produtos) e o aviso da permissão de preços (009.17 ou 009.22)
        $this->styles[] = '/dist/css/bloco_precos.css';
        $this->context['pode_precos'] = has_permission('009.17') || has_permission('009.22');
        return $this->tela('general/grades/form');
    }

    /**
     * Exporta grades com os mesmos filtros (inclusive o avançado) e a ordem da listagem. Planilha e CSV seguem as
     * colunas escolhidas na grid; o PDF mantém o layout do relatório e, com composicao=1, traz a composição e os
     * serviços de cada grade (como os checks "Exibir composição" e "Exibir serviços" do relatório do desktop).
     * GET general/grades/exportar/{csv|xlsx|pdf}?texto=&ativo=&grupo=&marca=&avancado=&colunas=&ordem=&direcao=&composicao=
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
        $comComposicao = $formato === 'pdf' && $this->request->getGet('composicao') === '1';
        if ($comComposicao && ($negado = $this->semPermissao(self::PERMISSAO_COMPOSICAO))) {
            return $negado;
        }

        $g = fn($c) => trim((string) $this->request->getGet($c));
        $ativo = in_array($g('ativo'), ['S', 'N', ''], true) ? $g('ativo') : 'S';
        // Ordem: os campos fixos ou uma das colunas escolhidas na grid (a API confere pelo catálogo)
        $colunas = preg_match('/^[a-z0-9_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) || in_array($g('ordem'), explode(',', $colunas), true) ? $g('ordem') : 'descricao';
        $direcao = $g('direcao') === 'desc' ? 'desc' : 'asc';
        $filtros = [];
        foreach (['grupo', 'marca'] as $campo) {
            if ($g($campo) !== '' && ctype_digit($g($campo))) {
                $filtros[$campo] = $g($campo);
            }
        }
        if ($g('avancado') !== '') {
            $filtros['avancado'] = $g('avancado');
        }

        $resposta = $this->curl->request('GET', 'grade/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => [
                'texto' => $g('texto'), 'ativo' => $ativo,
                'offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ] + $filtros + ($colunas !== '' ? ['colunas' => $colunas] : []),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        // Filtro avançado inválido: a API explica o problema
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação de grades agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'grades-' . date('Ymd-Hi');
        $partes = [['S' => 'Ativas', 'N' => 'Inativas'][$ativo] ?? 'Ativas e inativas'];
        foreach (['grupo' => 'Grupo', 'marca' => 'Marca'] as $campo => $rotulo) {
            if (isset($filtros[$campo])) {
                $nome = trim($g($campo . '_nome'));
                $partes[] = $rotulo . ': ' . ($nome !== '' ? $nome : $filtros[$campo]);
            }
        }
        if ($g('texto') !== '') {
            $partes[] = 'Busca: "' . $g('texto') . '"';
        }
        if (isset($filtros['avancado'])) {
            $partes[] = 'Filtro avançado: ' . ($g('avancado_texto') !== '' ? $g('avancado_texto') : 'sim');
        }
        $descricaoFiltros = implode(' · ', $partes);
        $situacao = fn($r) => ($r->ativo ?? 'S') === 'N' ? 'Inativa' : 'Ativa';
        $preco = fn($r) => number_format((float) ($r->preco ?? 0), 2, ',', '.');

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Código', 'largura' => '7%', 'classe' => 'num'],
                ['titulo' => 'Grade', 'largura' => '30%'],
                ['titulo' => 'Referência', 'largura' => '11%'],
                ['titulo' => 'Grupo', 'largura' => '16%'],
                ['titulo' => 'Características', 'largura' => '14%'],
                ['titulo' => 'Variações', 'largura' => '8%', 'classe' => 'num'],
                ['titulo' => 'Preço', 'largura' => '8%', 'classe' => 'num'],
                ['titulo' => 'Situação', 'largura' => '6%'],
            ];
            $linhas = array_map(fn($r) => [$r->codigo, $r->descricao, $r->num_original ?? '', $r->grupo_nome ?? '', $r->eixos ?? '', $r->qtd_variacoes ?? 0, $preco($r), $situacao($r)], $dados->data);
            if (!$comComposicao) {
                return $exportacao->pdf($arquivo, 'Relação de grades', $colunasPdf, $linhas, $descricaoFiltros, 'landscape');
            }
            $composicoes = $this->composicoes(array_map(fn($r) => $r->codigo, $dados->data));
            if ($composicoes === null) {
                return $this->response->setStatusCode(502)
                    ->setBody('Não foi possível ler a composição das grades agora. Volte e tente novamente.');
            }
            $corpo = view('general/grades/relatorio_composicao', ['grades' => $dados->data, 'composicoes' => $composicoes]);
            return $exportacao->pdf($arquivo, 'Relação de grades com composição e serviços', $colunasPdf, [], $descricaoFiltros . ' · Com composição e serviços', 'landscape', [
                'corpo' => $corpo, 'estilos' => self::ESTILOS_COMPOSICAO, 'total' => count($dados->data),
            ]);
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('grades', explode(',', $colunas), $dados->data, $colunasTexto, [
                'grade' => fn($c) => [
                    ['Código', fn($r) => (int) $r->codigo, false],
                    ['Grade', fn($r) => trim((string) ($r->descricao ?? '')), false],
                    ['Características', fn($r) => trim((string) ($r->eixos ?? '')), false],
                ],
                'grupo' => fn($c) => [
                    ['Grupo', fn($r) => trim((string) ($r->grupo_nome ?? '')), false],
                    ['Subgrupo', fn($r) => trim((string) ($r->subgrupo_nome ?? '')), false],
                ],
                'variacoes' => fn($c) => [
                    [$c->rotulo, fn($r) => (int) ($r->qtd_variacoes ?? 0), false],
                    ['Variações ativas', fn($r) => (int) ($r->qtd_ativas ?? 0), false],
                ],
                'situacao' => fn($c) => [[$c->rotulo, $situacao, false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Grades', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        $linhas = [['Código', 'Grade', 'Referência', 'Grupo', 'Subgrupo', 'Marca', 'Características', 'Variações', 'Variações ativas', 'Preço (tabela padrão)', 'Situação']];
        foreach ($dados->data as $r) {
            $linhas[] = [$r->codigo, $r->descricao, $r->num_original ?? '', $r->grupo_nome ?? '', $r->subgrupo_nome ?? '', $r->marca_nome ?? '', $r->eixos ?? '', $r->qtd_variacoes ?? 0, $r->qtd_ativas ?? 0, (float) ($r->preco ?? 0), $situacao($r)];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Grades', $linhas, $descricaoFiltros, ['C'], 'C2');
    }

    private const ESTILOS_COMPOSICAO = '
        .grade-bloco { margin-bottom: 10px; page-break-inside: avoid; }
        .grade-bloco h3 { font-size: 10px; margin: 0 0 3px; padding: 4px 6px; background: #eef2f6; border-left: 3px solid #375265; }
        .grade-bloco h3 small { font-weight: normal; color: #555; }
        .grade-bloco h4 { font-size: 8.5px; margin: 4px 0 2px; color: #375265; }
        .grade-bloco table { width: 100%; border-collapse: collapse; margin-bottom: 2px; }
        .grade-bloco th { font-size: 7.5px; text-align: left; border-bottom: 1px solid #999; padding: 2px 4px; }
        .grade-bloco td { font-size: 8px; border-bottom: 1px solid #e3e3e3; padding: 2px 4px; }
        .grade-bloco .num { text-align: right; }
        .grade-bloco .vazio { font-size: 8px; color: #777; margin: 2px 0 0 6px; }';

    /** Composição e serviços das grades (API /grade/composicoes, 009.08), em lotes; null se a API falhar. */
    private function composicoes(array $codigos): ?array
    {
        $saida = [];
        foreach (array_chunk($codigos, 1000) as $lote) {
            $resposta = $this->curl->request('GET', 'grade/composicoes', [
                'http_errors' => false, 'timeout' => 120, 'query' => ['grades' => implode(',', $lote)],
            ]);
            $dados = json_decode((string) $resposta->getBody(), true);
            if ($resposta->getStatusCode() !== 200 || !isset($dados['data'])) {
                return null;
            }
            $saida += $dados['data'];
        }
        return $saida;
    }

    /**
     * Relatório da estrutura de uma grade em PDF (Mais ações): identificação, composição (subprodutos com quantidade e
     * perda) e serviços, como o relatório de estrutura de grade do desktop (relatorioEstruturaGrade.fr3).
     * GET general/grades/estrutura/{codigo}
     */
    public function estrutura($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_RELATORIOS)) {
            return $negado;
        }
        if ($negado = $this->semPermissao(self::PERMISSAO_COMPOSICAO)) {
            return $negado;
        }
        $id = (int) $id;
        $resumo = $this->curl->request('GET', 'grade/' . $id . '/resumo', ['http_errors' => false]);
        $grade = json_decode((string) $resumo->getBody());
        if ($resumo->getStatusCode() === 404) {
            throw PageNotFoundException::forPageNotFound('Grade não encontrada.');
        }
        $composicao = $this->composicoes([$id]);
        if ($resumo->getStatusCode() !== 200 || !isset($grade->codigo) || $composicao === null) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar o relatório da estrutura agora. Volte e tente novamente.');
        }

        $grade->descricao_completa = $grade->codigo . ' - ' . $grade->descricao;
        $corpo = view('general/grades/relatorio_composicao', ['grades' => [$grade], 'composicoes' => $composicao, 'detalhe' => true]);
        $exportacao = new Exportacao($this->curl);
        return $exportacao->pdf('estrutura-grade-' . $id, 'Estrutura da grade', [], [], 'Grade ' . $grade->descricao_completa, 'portrait', [
            'corpo' => $corpo, 'estilos' => self::ESTILOS_COMPOSICAO, 'total' => 1,
        ]);
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }

}
