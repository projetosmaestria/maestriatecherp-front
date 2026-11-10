<?php

namespace App\Controllers\Financial;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Financeiro > Descontos de duplicatas (DescDuplicatas.pas / CadDescDuplicatas.pas do desktop, permissão 129): listagem,
 * novo/alterar com a escolha dos títulos e dos juros, efetuar, estornar, excluir, borderô e relatório do desconto.
 * Os dados e as regras ficam na API /desconto_duplicata.
 */
class Bill_discounts extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Colaboradores > Permissões de Acesso > Aba Financeiro > Movimentação > 129 - Descontos de duplicatas
    private const PERMISSAO_ACESSAR = '129.01';
    private const PERMISSAO_NOVO = '129.02';
    private const PERMISSAO_ALTERAR = '129.03';
    private const PERMISSAO_IMPRIMIR = '129.07';
    private const LIMITE_PDF = 500;

    public const SITUACOES = ['A' => 'Abertos', 'D' => 'Descontados'];
    private const ORDENACOES = ['codigo', 'situacao', 'data_desconto', 'data_efetivacao', 'data_cadastro', 'conta', 'fornecedor', 'empresa', 'historico',
        'valor_duplicatas', 'encargos', 'valor_dinheiro', 'titulos'];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/inputmask/jquery.inputmask.min.js', '/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Descontos de duplicatas',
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
        if ($codigo !== self::PERMISSAO_ACESSAR && has_permission(self::PERMISSAO_ACESSAR)) {
            return redirect()->to(base_url('financial/bill_discounts'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'financial/bill_discounts') === false ? $anterior : base_url('modulos'));
    }

    private function comGrid(): void
    {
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
    }

    public function index()
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_ACESSAR)) {
            return $negado;
        }
        $this->comGrid();
        $this->scripts_m[] = '/dist/js/financial/bill_discounts/index.js';
        $this->context['situacoes'] = self::SITUACOES;
        return $this->tela('financial/bill_discounts/index');
    }

    public function create()
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $this->comGrid();
        $this->scripts_m[] = '/dist/js/financial/bill_discounts/create.js';
        return $this->tela('financial/bill_discounts/form');
    }

    public function edit($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->comGrid();
        $this->scripts_m[] = '/dist/js/financial/bill_discounts/edit.js';
        $this->context['id'] = (int) $id;
        return $this->tela('financial/bill_discounts/form');
    }

    public function view($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_ACESSAR)) {
            return $negado;
        }
        $this->comGrid();
        $this->scripts_m[] = '/dist/js/financial/bill_discounts/view.js';
        $this->context['id'] = (int) $id;
        return $this->tela('financial/bill_discounts/form');
    }

    private function filtros(): array
    {
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $data = fn($c) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g($c)) ? $g($c) : '';
        return array_filter([
            'situacao' => array_key_exists($g('situacao'), self::SITUACOES) ? $g('situacao') : '',
            'texto' => $g('texto'),
            'data_inicial' => $data('data_inicial'),
            'data_final' => $data('data_final'),
            'conta' => ctype_digit($g('conta')) ? $g('conta') : '',
            'avancado' => $g('avancado'),
        ], fn($v) => $v !== '');
    }

    /** GET na API; devolve os dados ou a resposta de erro pronta para o navegador. */
    private function consultarApi(string $rota, array $query = [])
    {
        $resposta = $this->curl->request('GET', $rota, ['http_errors' => false, 'query' => $query]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 404, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())->setBody(strip_tags($dados->message ?? 'Não encontrado.') . ' Volte e tente de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !is_object($dados)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar o arquivo agora. Volte e tente novamente.');
        }
        return $dados;
    }

    /** GET financial/bill_discounts/exportar/{csv|xlsx|pdf}?<filtros>&colunas=&ordem=&direcao=&avancado_texto= */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao(self::PERMISSAO_IMPRIMIR)) {
            return $negado;
        }
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) || in_array($g('ordem'), explode(',', $colunas), true) ? $g('ordem') : 'codigo';
        $direcao = $g('direcao') === 'asc' ? 'asc' : 'desc';
        $filtros = $this->filtros();
        $dados = $this->consultarApi('desconto_duplicata/', array_merge($filtros, array_filter(['colunas' => $colunas]), [
            'offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
        ]));
        if (!is_object($dados)) {
            return $dados;
        }
        $exportacao = new Exportacao($this->curl);
        $arquivo = 'descontos-duplicatas-' . date('Ymd-Hi');
        $descricao = $this->descreverFiltros($filtros, $g('avancado_texto'));
        if ($formato === 'pdf') {
            ini_set('memory_limit', '512M');
            if (count($dados->data) > self::LIMITE_PDF) {
                $descricao .= ' · PDF com os primeiros ' . self::LIMITE_PDF . ' de ' . count($dados->data) . ' descontos (use a planilha para todos)';
                $dados->data = array_slice($dados->data, 0, self::LIMITE_PDF);
            }
            $colunasPdf = [
                ['titulo' => 'Cód.', 'largura' => '6%'], ['titulo' => 'Situação', 'largura' => '10%'], ['titulo' => 'Desconto / efetivação', 'largura' => '13%'],
                ['titulo' => 'Conta / fornecedor', 'largura' => '29%'], ['titulo' => 'Duplicatas', 'largura' => '14%', 'classe' => 'num'],
                ['titulo' => 'Juros e encargos', 'largura' => '14%', 'classe' => 'num'], ['titulo' => 'Dinheiro', 'largura' => '14%', 'classe' => 'num'],
            ];
            $tot = [0.0, 0.0, 0.0];
            $linhas = array_map(function ($r) use (&$tot) {
                $tot[0] += (float) $r->valor_duplicatas;
                $tot[1] += (float) $r->encargos;
                $tot[2] += (float) $r->valor_dinheiro;
                return [$r->codigo, $r->situacao_descricao, ['texto' => self::data($r->data_desconto), 'sub' => $r->data_efetivacao ? 'efetivado ' . self::data($r->data_efetivacao) : ''],
                    ['texto' => (string) $r->conta_nome, 'sub' => (string) ($r->fornecedor_nome ?? '')], self::moeda($r->valor_duplicatas), self::moeda($r->encargos), self::moeda($r->valor_dinheiro)];
            }, $dados->data);
            $linhas[] = ['', '', '', ['texto' => 'Total', 'sub' => count($dados->data) . ' desconto(s)'], self::moeda($tot[0]), self::moeda($tot[1]), self::moeda($tot[2])];
            return $exportacao->pdf($arquivo, 'Descontos de duplicatas', $colunasPdf, $linhas, $descricao, 'landscape');
        }
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('descontos_duplicatas', explode(',', $colunas), $dados->data, $colunasTexto, [
                'situacao' => fn($c) => [[$c->rotulo, fn($r) => (string) $r->situacao_descricao, false]],
                'conta' => fn($c) => [['Cód. conta', fn($r) => (int) $r->conta, false], [$c->rotulo, fn($r) => (string) $r->conta_nome, false]],
                'fornecedor' => fn($c) => [['Cód. fornecedor', fn($r) => (int) $r->fornecedor, false], [$c->rotulo, fn($r) => (string) ($r->fornecedor_nome ?? ''), false]],
            ]);
            if ($linhas) {
                return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, 'Descontos de duplicatas', $linhas, $descricao, $colunasTexto, 'C2');
            }
        }
        $linhas = [['Código', 'Situação', 'Empresa', 'Cadastro', 'Desconto', 'Efetivação', 'Conta', 'Fornecedor', 'Títulos', 'Duplicatas', 'Juros', 'IOF', 'Contrato', 'Documento', 'Dinheiro', 'Histórico']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->codigo, $r->situacao_descricao, (string) $r->empresa_nome, self::data($r->data_cadastro), self::data($r->data_desconto), self::data($r->data_efetivacao),
                $r->conta . ' - ' . $r->conta_nome, $r->fornecedor ? $r->fornecedor . ' - ' . $r->fornecedor_nome : '', (int) $r->titulos, (float) $r->valor_duplicatas,
                (float) $r->valor_juros, (float) $r->valor_iof, (float) $r->valor_contrato, (float) $r->valor_documento, (float) $r->valor_dinheiro, (string) $r->historico];
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, 'Descontos de duplicatas', $linhas, $descricao, [], 'C2');
    }

    /** Borderô para desconto de duplicatas (OutrosdadosdoFaturamento1Click do desktop), em PDF. */
    public function bordero($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_IMPRIMIR)) {
            return $negado;
        }
        $d = $this->consultarApi('desconto_duplicata/' . (int) $id);
        if (!is_object($d)) {
            return $d;
        }
        $titulos = array_values(array_filter($d->titulos, fn($x) => !$x->data_cancel));
        $corpo = view('financial/bill_discounts/bordero', ['d' => $d, 'titulos' => $titulos]);
        return (new Exportacao($this->curl))->pdf('bordero-desconto-' . (int) $id, 'Borderô para desconto de duplicatas', [], [], 'Desconto ' . (int) $id . ' · ' . ($d->banco_nome ?: $d->conta_nome), 'portrait', [
            'corpo' => $corpo, 'estilos' => self::ESTILOS, 'total' => count($titulos),
        ]);
    }

    /** Relatório do desconto (ributaodoFaturamento1Click do desktop): valores, prazo médio e os títulos com o juros de cada um. */
    public function relatorio($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_IMPRIMIR)) {
            return $negado;
        }
        $d = $this->consultarApi('desconto_duplicata/' . (int) $id);
        if (!is_object($d)) {
            return $d;
        }
        $corpo = view('financial/bill_discounts/relatorio', ['d' => $d]);
        return (new Exportacao($this->curl))->pdf('relatorio-desconto-' . (int) $id, 'Relatório do desconto de duplicatas nº ' . (int) $id, [], [], $d->situacao_descricao . ' · ' . $d->conta_nome, 'landscape', [
            'corpo' => $corpo, 'estilos' => self::ESTILOS, 'total' => count($d->titulos),
        ]);
    }

    public const ESTILOS = '.bd-bloco{margin:0 0 10px}.bd-bloco td{padding:2px 6px;font-size:10px;vertical-align:top}.bd-bloco small{color:#666;display:block;font-size:8px}
        table.bd-titulos{width:100%;border-collapse:collapse;margin-top:6px}table.bd-titulos th{background:#eef2f6;font-size:9px;text-align:left;padding:4px}
        table.bd-titulos td{font-size:9px;padding:3px 4px;border-bottom:1px solid #e5e7eb}.num{text-align:right}.bd-total td{font-weight:bold;border-top:1px solid #333}
        .bd-texto{font-size:10px;margin:10px 0}.bd-assinaturas{width:100%;margin-top:50px}.bd-assinaturas td{width:45%;text-align:center;font-size:10px;padding-top:4px;border-top:1px solid #333}
        .cancelado{color:#999;text-decoration:line-through}';

    private function descreverFiltros(array $f, string $avancadoTexto): string
    {
        $partes = ['Situação: ' . (isset($f['situacao']) ? self::SITUACOES[$f['situacao']] : 'todas')];
        if (isset($f['data_inicial']) || isset($f['data_final'])) {
            $partes[] = 'Desconto de ' . (isset($f['data_inicial']) ? self::data($f['data_inicial']) : 'início') . ' a ' . (isset($f['data_final']) ? self::data($f['data_final']) : 'hoje');
        }
        if (isset($f['conta'])) $partes[] = 'Conta ' . $f['conta'];
        if (isset($f['texto'])) $partes[] = 'Busca: "' . $f['texto'] . '"';
        if (isset($f['avancado'])) $partes[] = 'Filtro avançado: ' . mb_strimwidth($avancadoTexto !== '' ? $avancadoTexto : 'sim', 0, 400, '…');
        return implode(' · ', $partes);
    }

    public static function data($data): string
    {
        return $data && substr((string) $data, 0, 4) > '1900' ? date('d/m/Y', strtotime(substr((string) $data, 0, 10))) : '';
    }

    public static function moeda($valor): string
    {
        return number_format((float) $valor, 2, ',', '.');
    }

    private function tela(string $view)
    {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
