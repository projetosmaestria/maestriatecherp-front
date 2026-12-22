<?php

namespace App\Controllers\Accounting;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Contábil e Escrita > SPED > CIAP (SAX desktop: CONTABIL/u_consultaCiap.pas): controle do crédito do ICMS do ativo
 * imobilizado. Monta as páginas e a exportação; a listagem e a gravação são feitas pelo JS na API (/contabil_ciap),
 * que confere a permissão de novo.
 *
 * Permissões do desktop: 398 - CIAP para os bens (.01 Consultar, .02 Nova, .03 Alterar, .04 Excluir, .05 Relatórios) e
 * 399 - CIAP movimentacao para as parcelas (.01 a .04, .05 gerar de um produto, .06 gerar de todos).
 */
class Ciap extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    private const ORDENACOES = ['bem', 'empresa', 'nota', 'data_entrada', 'data_emissao', 'valor_total', 'usadas', 'saldo', 'situacao', 'creditar',
        'valor_icms', 'valor_difal', 'codigo_bem', 'fornecedor', 'quantidade', 'plano', 'centro', 'codigo'];
    private const SITUACOES = ['N' => 'Sem crédito', 'P' => 'Sem parcelas', 'A' => 'Apropriando', 'E' => 'Encerrado', 'B' => 'Baixado'];
    private const TELA = 'accounting/ciap';

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'CIAP',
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
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, self::TELA) === false ? $anterior : base_url('modulos'));
    }

    public function index() {
        if ($negado = $this->semPermissao('398.01')) {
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
        $this->scripts_m[] = '/dist/js/accounting/ciap/index.js';
        return $this->tela('accounting/ciap/index');
    }

    public function create() {
        if ($negado = $this->semPermissao('398.02')) {
            return $negado;
        }
        return $this->formulario('create');
    }

    public function edit($id) {
        if ($negado = $this->semPermissao('398.03')) {
            return $negado;
        }
        return $this->formulario('edit', $id);
    }

    public function view($id) {
        if ($negado = $this->semPermissao('398.01')) {
            return $negado;
        }
        return $this->formulario('view', $id);
    }

    /**
     * Exporta os bens com os mesmos filtros e ordem da listagem.
     * GET accounting/ciap/exportar/{csv|xlsx|pdf}?texto=&filial=&situacao=&data_inicial=&data_final=&avancado=&colunas=&ordem=&direcao=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao('398.05')) {
            return $negado;
        }

        $g = fn($nome) => trim((string) $this->request->getGet($nome));
        $data = fn($nome) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g($nome)) ? $g($nome) : '';
        $filtros = [
            'texto' => $g('texto'),
            'filial' => preg_match('/^\d+$/', $g('filial')) ? $g('filial') : '',
            'filial_texto' => $g('filial_texto'),
            'situacao' => isset(self::SITUACOES[$g('situacao')]) ? $g('situacao') : '',
            'data_inicial' => $data('data_inicial'),
            'data_final' => $data('data_final'),
            'avancado' => $g('avancado'),
            'avancado_texto' => $g('avancado_texto'),
        ];
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = $g('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'data_entrada';
        $direcao = $g('direcao') === 'asc' ? 'asc' : 'desc';

        $resposta = $this->curl->request('GET', 'contabil_ciap/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_filter([
                'filial' => $filtros['filial'], 'situacao' => $filtros['situacao'], 'data_inicial' => $filtros['data_inicial'],
                'data_final' => $filtros['data_final'], 'avancado' => $filtros['avancado'], 'colunas' => $colunas,
            ], fn($v) => $v !== '') + [
                'texto' => $filtros['texto'],
                'offset' => 0,
                'limit' => -1,
                'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação do CIAP agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'ciap-' . date('Ymd-Hi');
        $descricao = $this->descreverFiltros($filtros);
        $dataBr = fn($v) => $v ? date('d/m/Y', strtotime($v)) : '';
        $moeda = fn($v) => number_format((float) $v, 2, ',', '.');

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Bem', 'largura' => '26%'],
                ['titulo' => 'Nota de compra', 'largura' => '22%'],
                ['titulo' => 'Entrada', 'largura' => '9%'],
                ['titulo' => 'ICMS a creditar', 'largura' => '11%', 'classe' => 'num'],
                ['titulo' => 'Parcelas usadas', 'largura' => '9%'],
                ['titulo' => 'Saldo', 'largura' => '11%', 'classe' => 'num'],
                ['titulo' => 'Situação', 'largura' => '12%'],
            ];
            $linhas = array_map(fn($r) => [
                ['texto' => (string) $r->produto_nome, 'sub' => $r->codigo_bem . ' · ' . $r->empresa],
                ['texto' => 'NF ' . $r->numero_nf, 'sub' => (string) $r->fornecedor_nome],
                $dataBr($r->data_entrada), $moeda($r->valor_total), $r->usadas . ' de ' . $r->total_parcelas, $moeda($r->saldo), (string) $r->situacao_nome,
            ], $dados->data);
            $totais = isset($dados->totais)
                ? ' · Total a creditar: R$ ' . $moeda($dados->totais->valor) . ', saldo: R$ ' . $moeda($dados->totais->saldo) : '';
            return $exportacao->pdf($arquivo, 'CIAP - Crédito do ICMS do ativo imobilizado', $colunasPdf, $linhas, $descricao . $totais, 'landscape');
        }

        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('contabil_ciap', explode(',', $colunas), $dados->data, $colunasTexto, [
                'bem' => fn($c) => [['Bem', fn($r) => (string) $r->produto_nome, false], ['Código no SPED', fn($r) => (string) $r->codigo_bem, true]],
                'nota' => fn($c) => [['Nota de compra', fn($r) => (int) $r->numero_nf, false], ['Fornecedor', fn($r) => (string) $r->fornecedor_nome, false]],
                'parcelas' => fn($c) => [['Parcelas usadas', fn($r) => (int) $r->usadas, false], ['Total de parcelas', fn($r) => (int) $r->total_parcelas, false]],
                'situacao' => fn($c) => [['Situação', fn($r) => (string) $r->situacao_nome, false]],
                'codigo' => fn($c) => [['Código', fn($r) => (int) $r->numero, false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'CIAP', $linhas, $descricao, $colunasTexto, 'B2');
            }
        }

        $linhas = [['Código', 'Empresa', 'Código no SPED', 'Bem', 'Nota de compra', 'Chave de acesso', 'Fornecedor', 'Emissão', 'Entrada', 'ICMS da nota', 'DIFAL',
            'ICMS a creditar', 'Parcelas', 'Parcelas usadas', 'Saldo a apropriar', 'Credita', 'Situação']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->numero, (string) $r->empresa, (string) $r->codigo_bem, (string) $r->produto_nome, (int) $r->numero_nf, (string) $r->chave, (string) $r->fornecedor_nome,
                $dataBr($r->data_emissao), $dataBr($r->data_entrada), (float) $r->valor_icms, (float) $r->valor_difal, (float) $r->valor_total, (int) $r->total_parcelas, (int) $r->usadas,
                (float) $r->saldo, $r->creditar === 'S' ? 'Sim' : 'Não', (string) $r->situacao_nome];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'CIAP', $linhas, $descricao, [3, 6], 'B2');
    }

    private function descreverFiltros(array $f): string
    {
        $partes = [];
        if ($f['texto'] !== '') {
            $partes[] = 'Busca: "' . $f['texto'] . '"';
        }
        if ($f['filial'] !== '') {
            $partes[] = 'Empresa: ' . ($f['filial_texto'] !== '' ? $f['filial_texto'] : $f['filial']);
        }
        if ($f['situacao'] !== '') {
            $partes[] = 'Situação: ' . self::SITUACOES[$f['situacao']];
        }
        if ($f['data_inicial'] !== '') {
            $partes[] = 'Entrada a partir de ' . date('d/m/Y', strtotime($f['data_inicial']));
        }
        if ($f['data_final'] !== '') {
            $partes[] = 'Entrada até ' . date('d/m/Y', strtotime($f['data_final']));
        }
        if ($f['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($f['avancado_texto'] !== '' ? $f['avancado_texto'] : 'sim', 0, 400, '…');
        }
        return $partes ? implode(' · ', $partes) : 'Todos os bens';
    }

    private function formulario(string $modo, $id = null) {
        $this->scripts_m[] = '/dist/js/accounting/ciap/' . $modo . '.js';
        if ($id !== null) {
            $this->context['id'] = $id;
        }
        return $this->tela('accounting/ciap/form');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
