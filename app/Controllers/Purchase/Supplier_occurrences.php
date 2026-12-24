<?php

namespace App\Controllers\Purchase;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Compras > Ocorrências de fornecedor (etapa 2 da avaliação de fornecedores): reclamação, elogio, não conformidade
 * (com gravidade), fraude e auditoria, com plano de ação. Dados na API (/fornecedor_ocorrencia, contrato em
 * api/docs/avaliacao_fornecedores.md); este controller monta as páginas e a exportação. A API confere as permissões de novo.
 */
class Supplier_occurrences extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Aba Venda e Faturamento > Compra > 1030 - Ocorrências de fornecedor
    private const PERMISSAO_CONSULTAR = '1030.01';
    private const PERMISSAO_NOVO = '1030.02';
    private const PERMISSAO_ALTERAR = '1030.03';
    private const PERMISSAO_RELATORIOS = '1030.05';
    private const TELA = 'purchase/supplier_occurrences';

    private const ORDENACOES = ['fornecedor', 'data', 'tipo', 'pedido', 'prazo_plano', 'situacao', 'gravidade', 'nota', 'encerrada_em', 'fornecedor_cidade', 'data_cadastro'];
    public const TIPOS = ['RECLAMACAO' => 'Reclamação', 'NAO_CONFORMIDADE' => 'Não conformidade', 'FRAUDE' => 'Fraude', 'ELOGIO' => 'Elogio', 'AUDITORIA' => 'Auditoria'];
    public const GRAVIDADES = ['LEVE' => 'Leve', 'MEDIA' => 'Média', 'GRAVE' => 'Grave', 'GRAVISSIMA' => 'Gravíssima'];
    private const SITUACOES = ['A' => 'Aberta', 'E' => 'Encerrada'];
    private const CORES = ['RECLAMACAO' => '#b8860b', 'NAO_CONFORMIDADE' => '#c62828', 'FRAUDE' => '#7b1fa2', 'ELOGIO' => '#1e8e3e', 'AUDITORIA' => '#1d6fb8'];

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css', '/dist/css/avaliacao_fornecedores.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];

        $this->context = [
            'pagetitle' => 'Ocorrências de fornecedor',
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
            return redirect()->to(base_url(self::TELA));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, self::TELA) === false ? $anterior : base_url('purchase/home'));
    }

    public function index() {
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
        $this->scripts_m[] = '/dist/js/purchase/supplier_occurrences/index.js';
        return $this->pagina('purchase/supplier_occurrences/index');
    }

    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/purchase/supplier_occurrences/create.js';
        $this->context['pagetitle'] = 'Nova ocorrência de fornecedor';
        return $this->pagina('purchase/supplier_occurrences/form');
    }

    public function edit($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/purchase/supplier_occurrences/edit.js';
        $this->context['id'] = (int) $id;
        return $this->pagina('purchase/supplier_occurrences/form');
    }

    public function view($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/purchase/supplier_occurrences/view.js';
        $this->context['id'] = (int) $id;
        return $this->pagina('purchase/supplier_occurrences/form');
    }

    private function pagina(string $view)
    {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        $this->context['tipos'] = self::TIPOS;
        $this->context['gravidades'] = self::GRAVIDADES;
        return view($view, $this->context);
    }

    /**
     * Exporta as ocorrências com os mesmos filtros e ordem da grid (todas, sem paginar).
     * GET purchase/supplier_occurrences/exportar/{csv|xlsx|pdf}?texto=&tipo=&situacao=&fornecedor=&data_inicio=&data_fim=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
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

        $filtros = $this->lerFiltros();
        $colunas = preg_match('/^[a-z0-9_,]+$/', (string) $this->request->getGet('colunas')) ? (string) $this->request->getGet('colunas') : '';
        $ordem = (string) $this->request->getGet('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) ? $ordem : '';
        $direcao = $this->request->getGet('direcao') === 'desc' ? 'desc' : 'asc';

        $resposta = $this->curl->request('GET', 'fornecedor_ocorrencia', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_filter([
                'texto' => $filtros['texto'], 'tipo' => $filtros['tipo'], 'situacao' => $filtros['situacao'], 'fornecedor' => $filtros['fornecedor'],
                'data_inicio' => $filtros['data_inicio'], 'data_fim' => $filtros['data_fim'], 'avancado' => $filtros['avancado'], 'colunas' => $colunas,
                'ordem' => $ordem !== '' ? json_encode([['campo' => $ordem, 'ordem' => $direcao]]) : '',
            ], fn($v) => $v !== '') + ['offset' => 0, 'limit' => -1],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() === 403) {
            session()->setFlashdata('error_permissao', $dados->message ?? aviso_permissao(self::PERMISSAO_RELATORIOS));
            return redirect()->to(base_url(self::TELA));
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação das ocorrências de fornecedor agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'ocorrencias-fornecedor-' . date('Ymd-Hi');
        $titulo = 'Ocorrências de fornecedor';
        $descricao = $this->descreverFiltros($filtros);

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Data', 'largura' => '8%'],
                ['titulo' => 'Fornecedor', 'largura' => '22%'],
                ['titulo' => 'Tipo', 'largura' => '13%'],
                ['titulo' => 'Descrição', 'largura' => '29%'],
                ['titulo' => 'Pedido', 'largura' => '7%', 'classe' => 'num direita'],
                ['titulo' => 'Prazo do plano', 'largura' => '9%'],
                ['titulo' => 'Situação', 'largura' => '12%'],
            ];
            $linhas = array_map(fn($r) => [
                self::data($r->data),
                ['texto' => self::nome($r), 'sub' => trim(implode(' · ', array_filter([(string) $r->fornecedor_documento, (string) $r->fornecedor_cidade_uf])))],
                ['texto' => self::rotuloTipo($r), 'cor' => self::CORES[$r->tipo] ?? '#6c757d'],
                mb_strimwidth((string) $r->descricao, 0, 300, '…'),
                (string) $r->pedido_texto,
                self::data($r->prazo_plano),
                $r->situacao === 'E' ? 'Encerrada' . ($r->encerrada_em ? ' em ' . self::data($r->encerrada_em) : '') : ($r->atrasada ? 'Aberta (prazo vencido)' : 'Aberta'),
            ], $dados->data);
            return $exportacao->pdf($arquivo, $titulo, $colunasPdf, $linhas, $descricao, 'landscape');
        }

        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('fornecedor_ocorrencia', explode(',', $colunas), $dados->data, $colunasTexto, [
                'fornecedor'      => fn($c) => [['Cód. fornecedor', fn($r) => (int) $r->fornecedor, false], [$c->rotulo, fn($r) => self::nome($r), false],
                    ['Razão social', fn($r) => (string) $r->fornecedor_razao, false]],
                'tipo_ocorrencia' => fn($c) => [[$c->rotulo, fn($r) => self::rotuloTipo($r), false]],
                'situacao'        => fn($c) => [[$c->rotulo, fn($r) => self::SITUACOES[$r->situacao] ?? '', false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, $colunasTexto, 'C2');
            }
        }

        $linhas = [['Nº', 'Data', 'Cód. fornecedor', 'Fornecedor', 'Razão social', 'CNPJ/CPF', 'Tipo', 'Gravidade', 'Descrição', 'Pedido de compra',
            'Nota fiscal', 'Plano de ação', 'Prazo do plano', 'Resultado', 'Situação', 'Encerrada em', 'Encerrada por', 'Registrada por', 'Cadastrada em']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->id, self::data($r->data), (int) $r->fornecedor, self::nome($r), (string) $r->fornecedor_razao, (string) $r->fornecedor_documento,
                self::TIPOS[$r->tipo] ?? $r->tipo, (string) $r->gravidade_rotulo, (string) $r->descricao, $r->pedido ? (int) $r->pedido : '', (string) $r->nota_texto,
                (string) $r->plano_acao, self::data($r->prazo_plano), (string) ($r->resultado ?? ''), self::SITUACOES[$r->situacao] ?? '', self::data($r->encerrada_em), (string) $r->encerrada_por,
                (string) $r->usuario_nome, (string) $r->data_cadastro];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, [6, 11], 'C2');
    }

    /**
     * PDF de uma ocorrência, com espaço para a resposta e as assinaturas, para entregar ao fornecedor (Mais ações).
     * GET purchase/supplier_occurrences/imprimir/{id} (1030.05; a API confere de novo).
     */
    public function imprimir($id = null)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_RELATORIOS)) {
            return $negado;
        }
        $resposta = $this->curl->request('GET', 'fornecedor_ocorrencia/' . (int) $id . '/resumo', ['http_errors' => false, 'timeout' => 60, 'query' => ['imprimir' => 1]]);
        $r = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 403) {
            session()->setFlashdata('error_permissao', $r->message ?? aviso_permissao(self::PERMISSAO_RELATORIOS));
            return redirect()->to(base_url(self::TELA));
        }
        if ($resposta->getStatusCode() === 404) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($resposta->getStatusCode() !== 200 || !isset($r->id)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar o PDF da ocorrência agora. Volte e tente novamente.');
        }
        $corpo = view('purchase/supplier_occurrences/ocorrencia_pdf', ['r' => $r, 'tipo' => self::rotuloTipo($r), 'situacao' => self::SITUACOES[$r->situacao] ?? '']);
        $exportacao = new Exportacao($this->curl);
        return $exportacao->pdf('ocorrencia-fornecedor-' . (int) $r->id, 'Ocorrência de fornecedor nº ' . (int) $r->id, [], [], '', 'portrait', [
            'total' => false,
            'corpo' => $corpo,
            'estilos' => '.oc-tab{width:100%;border-collapse:collapse;font-size:9.5px} .oc-tab th{background:#eef2f5;text-align:left;padding:5px;width:16%;border:1px solid #d5dde5} .oc-tab td{padding:5px;border:1px solid #d5dde5}
                .oc-titulo{font-size:11px;margin:12px 0 4px;color:#375265} .oc-texto{border:1px solid #d5dde5;padding:7px;font-size:10px;line-height:1.45} .oc-resposta{height:110px} .oc-muted{color:#6b7c8c}
                .oc-assinaturas{width:100%;margin-top:60px;page-break-inside:avoid} .oc-assinaturas td{width:50%;padding:0 18px;text-align:center;font-size:9.5px} .oc-linha{border-top:1px solid #16283a;padding-top:4px;margin-bottom:6px}',
        ]);
    }

    /** Filtros da listagem vindos na URL (exportação). */
    private function lerFiltros(): array
    {
        $lista = fn($v, $validos) => implode(',', array_values(array_filter(explode(',', strtoupper((string) $v)), fn($x) => isset($validos[$x]))));
        $data = fn($v) => preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) $v) ? (string) $v : '';
        return [
            'texto'          => trim((string) $this->request->getGet('texto')),
            'tipo'           => $lista($this->request->getGet('tipo'), self::TIPOS),
            'situacao'       => $lista($this->request->getGet('situacao'), self::SITUACOES),
            'fornecedor'     => (int) $this->request->getGet('fornecedor') > 0 ? (string) (int) $this->request->getGet('fornecedor') : '',
            'fornecedor_nome' => trim((string) $this->request->getGet('fornecedor_nome')),
            'data_inicio'    => $data($this->request->getGet('data_inicio')),
            'data_fim'       => $data($this->request->getGet('data_fim')),
            'avancado'       => trim((string) $this->request->getGet('avancado')),
            'avancado_texto' => trim((string) $this->request->getGet('avancado_texto')),
        ];
    }

    private function descreverFiltros(array $filtros): string
    {
        $partes = [];
        if ($filtros['texto'] !== '') $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        if ($filtros['fornecedor'] !== '') $partes[] = 'Fornecedor: ' . ($filtros['fornecedor_nome'] !== '' ? $filtros['fornecedor_nome'] : $filtros['fornecedor']);
        if ($filtros['tipo'] !== '') $partes[] = 'Tipo: ' . implode(', ', array_map(fn($t) => self::TIPOS[$t], explode(',', $filtros['tipo'])));
        if ($filtros['situacao'] !== '') $partes[] = 'Situação: ' . implode(', ', array_map(fn($t) => self::SITUACOES[$t], explode(',', $filtros['situacao'])));
        if ($filtros['data_inicio'] !== '' || $filtros['data_fim'] !== '') {
            $partes[] = 'Período: ' . ($filtros['data_inicio'] !== '' ? self::data($filtros['data_inicio']) : 'início') . ' a ' . ($filtros['data_fim'] !== '' ? self::data($filtros['data_fim']) : 'hoje');
        }
        if ($filtros['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($filtros['avancado_texto'] !== '' ? $filtros['avancado_texto'] : 'sim', 0, 400, '…');
        }
        return $partes ? implode(' · ', $partes) : 'Todas as ocorrências';
    }

    private static function nome($r): string
    {
        $nome = trim((string) ($r->fornecedor_nome ?? ''));
        return $nome !== '' ? $nome : 'Fornecedor ' . ($r->fornecedor ?? '');
    }

    private static function rotuloTipo($r): string
    {
        $tipo = self::TIPOS[$r->tipo] ?? (string) $r->tipo;
        return $r->tipo === 'NAO_CONFORMIDADE' && !empty($r->gravidade_rotulo) ? $tipo . ' ' . mb_strtolower((string) $r->gravidade_rotulo) : $tipo;
    }

    private static function data($v): string
    {
        return !empty($v) && substr((string) $v, 0, 4) > '1900' ? date('d/m/Y', strtotime(substr((string) $v, 0, 10))) : '';
    }
}
