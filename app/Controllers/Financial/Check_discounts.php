<?php

namespace App\Controllers\Financial;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Financeiro > Movimento de cheques > Descontos de cheques (TForm_DescCheques / TCad_DescCheques do desktop, permissão
 * 128): listagem com os filtros do desktop, cadastro (Novo/Alterar com a escolha dos cheques em carteira, juros por
 * cheque e cheques de entrada), efetuar, estornar, excluir e o relatório "Visualizar...". Os dados e as regras ficam na
 * API /desconto_cheque.
 */
class Check_discounts extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Colaboradores > Permissões de Acesso > Aba Financeiro > Movimentação > Movimento de cheques > 128 - Descontos
    private const PERMISSAO_CONSULTAR = '128.01';
    private const PERMISSAO_NOVO = '128.02';
    private const PERMISSAO_ALTERAR = '128.03';
    private const PERMISSAO_RELATORIOS = '128.07';
    // PDF (Dompdf) com muitas linhas estoura a memória: até este tanto; a planilha leva todos
    private const LIMITE_PDF = 500;
    // "Visualizar..." (com os cheques de cada desconto): até este tanto de descontos por vez
    public const LIMITE_VISUALIZAR = 30;

    public const SITUACOES = ['A' => 'Aberto', 'D' => 'Descontado'];
    public const CAMPOS_DATA = ['desconto' => 'Data do desconto', 'cadastro' => 'Data de cadastro', 'efetivacao' => 'Data da efetivação'];
    private const ORDENACOES = ['situacao', 'codigo', 'data_desconto', 'data_cadastro', 'data_efetivacao', 'conta', 'fornecedor', 'empresa', 'cheques',
        'total_cheques', 'encargos', 'total_entrada', 'dinheiro'];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/inputmask/jquery.inputmask.min.js', '/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Descontos de cheques',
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
            return redirect()->to(base_url('financial/check_discounts'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'financial/check_discounts') === false ? $anterior : base_url('modulos'));
    }

    private function scriptsDaGrid(): void
    {
        $this->styles[] = '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css';
        array_unshift($this->scripts,
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
            '/plugins/datatables-checkboxes/js/dataTables.checkboxes.min.js'
        );
    }

    public function index()
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scriptsDaGrid();
        $this->styles[] = '/plugins/select2/css/select2.min.css';
        $this->styles[] = '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css';
        $this->scripts[] = '/plugins/select2/js/select2.full.min.js';
        $this->scripts[] = '/plugins/select2/js/i18n/pt-BR.js';
        $this->scripts_m[] = '/dist/js/financial/check_discounts/index.js';
        $this->context['situacoes'] = self::SITUACOES;
        $this->context['campos_data'] = self::CAMPOS_DATA;
        return $this->tela('financial/check_discounts/index');
    }

    public function create()
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/financial/check_discounts/create.js';
        return $this->tela('financial/check_discounts/form');
    }

    public function edit($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/financial/check_discounts/edit.js';
        $this->context['id'] = $id;
        return $this->tela('financial/check_discounts/form');
    }

    public function view($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/financial/check_discounts/view.js';
        $this->context['id'] = $id;
        return $this->tela('financial/check_discounts/form');
    }

    /** Filtros da listagem lidos do GET (os mesmos nomes da API), só com valores válidos. */
    private function filtros(): array
    {
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $data = fn($c) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g($c)) ? $g($c) : '';
        $valor = fn($c) => preg_match('/^\d+(\.\d{1,2})?$/', $g($c)) ? $g($c) : '';
        return array_filter([
            'situacao' => array_key_exists($g('situacao'), self::SITUACOES) ? $g('situacao') : '',
            'texto' => $g('texto'),
            'conta' => ctype_digit($g('conta')) ? $g('conta') : '',
            'filial' => ctype_digit($g('filial')) ? $g('filial') : '',
            'fornecedor' => preg_match('/^[\w-]+$/', $g('fornecedor')) ? $g('fornecedor') : '',
            'campo_data' => array_key_exists($g('campo_data'), self::CAMPOS_DATA) ? $g('campo_data') : '',
            'data_inicial' => $data('data_inicial'),
            'data_final' => $data('data_final'),
            'valor_inicial' => $valor('valor_inicial'),
            'valor_final' => $valor('valor_final'),
            'avancado' => $g('avancado'),
        ], fn($v) => $v !== '');
    }

    /**
     * Exporta os descontos com os filtros, o filtro avançado e a ordem da grid.
     * GET financial/check_discounts/exportar/{csv|xlsx|pdf}?<filtros>&colunas=&ordem=&direcao=&conta_texto=&fornecedor_texto=&avancado_texto=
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
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) || in_array($g('ordem'), explode(',', $colunas), true) ? $g('ordem') : 'codigo';
        $direcao = $g('direcao') === 'asc' ? 'asc' : 'desc';
        $filtros = $this->filtros();
        $dados = $this->consultarApi('desconto_cheque/', array_merge($filtros, array_filter(['colunas' => $colunas]), [
            'offset' => 0, 'limit' => -1, 'sem_resumo' => 1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
        ]));
        if (!is_object($dados)) {
            return $dados;
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'descontos-de-cheques-' . date('Ymd-Hi');
        $descricao = $this->descreverFiltros($filtros, $g('conta_texto'), $g('fornecedor_texto'), $g('avancado_texto'));

        if ($formato === 'pdf') {
            ini_set('memory_limit', '512M');
            if (count($dados->data) > self::LIMITE_PDF) {
                $descricao .= ' · PDF com os primeiros ' . number_format(self::LIMITE_PDF, 0, ',', '.') . ' de ' . number_format(count($dados->data), 0, ',', '.') . ' descontos (use a planilha para todos)';
                $dados->data = array_slice($dados->data, 0, self::LIMITE_PDF);
            }
            $colunasPdf = [
                ['titulo' => 'Cód.', 'largura' => '5%'], ['titulo' => 'Desconto', 'largura' => '8%'], ['titulo' => 'Situação', 'largura' => '9%'],
                ['titulo' => 'Fornecedor / conta', 'largura' => '28%'], ['titulo' => 'Efetivação', 'largura' => '8%'], ['titulo' => 'Cheques', 'largura' => '7%', 'classe' => 'num'],
                ['titulo' => 'Total dos cheques', 'largura' => '12%', 'classe' => 'num'], ['titulo' => 'Juros e outros', 'largura' => '11%', 'classe' => 'num'],
                ['titulo' => 'Total (entrada)', 'largura' => '12%', 'classe' => 'num'],
            ];
            $soma = ['cheques' => 0, 'total' => 0.0, 'encargos' => 0.0, 'entrada' => 0.0];
            $linhas = array_map(function ($r) use (&$soma) {
                $soma['cheques'] += (int) $r->cheques;
                $soma['total'] += (float) $r->total_cheques;
                $soma['encargos'] += (float) $r->encargos;
                $soma['entrada'] += (float) $r->total_entrada;
                return [
                    (string) $r->codigo, self::data($r->data_desconto ?? null), self::SITUACOES[$r->situacao] ?? $r->situacao,
                    ['texto' => (string) ($r->fornecedor_nome ?: '—'), 'sub' => trim($r->conta . ' - ' . ($r->conta_nome ?? ''))],
                    self::data($r->data_efetivacao ?? null), (string) $r->cheques, self::moeda($r->total_cheques), self::moeda($r->encargos), self::moeda($r->total_entrada),
                ];
            }, $dados->data);
            $linhas[] = ['', '', '', ['texto' => 'Total', 'sub' => count($dados->data) . ' desconto(s)'], '', (string) $soma['cheques'], self::moeda($soma['total']),
                self::moeda($soma['encargos']), self::moeda($soma['entrada'])];
            return $exportacao->pdf($arquivo, 'Descontos de cheques', $colunasPdf, $linhas, $descricao, 'landscape');
        }

        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('descontos_cheques', explode(',', $colunas), $dados->data, $colunasTexto, [
                'situacao' => fn($c) => [[$c->rotulo, fn($r) => self::SITUACOES[$r->situacao] ?? $r->situacao, false]],
                'conta' => fn($c) => [['Cód. conta', fn($r) => (int) $r->conta, false], [$c->rotulo, fn($r) => (string) ($r->conta_nome ?? ''), false]],
                'fornecedor' => fn($c) => [['Cód. fornecedor', fn($r) => (int) $r->fornecedor ?: '', false], [$c->rotulo, fn($r) => (string) ($r->fornecedor_nome ?? ''), false]],
                'historico' => fn($c) => [[$c->rotulo, fn($r) => (string) ($r->historico ?? ''), false]],
                'moeda' => fn($c) => [[$c->rotulo, fn($r) => isset($r->{$c->dado ?? ''}) ? (float) $r->{$c->dado} : (isset($r->{'col_' . $c->coluna}) ? (float) $r->{'col_' . $c->coluna} : ''), false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Descontos de cheques', $linhas, $descricao, $colunasTexto, 'C2');
            }
        }
        // Colunas da grid do desktop
        $linhas = [['Código', 'Cadastro', 'Desconto', 'Efetivação', 'Situação', 'Empresa', 'Fornecedor', 'Conta', 'Cheques', 'Total dos cheques', 'Juros e outros', 'Total (entrada)', 'Histórico']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->codigo, self::data($r->data_cadastro ?? null), self::data($r->data_desconto ?? null), self::data($r->data_efetivacao ?? null),
                self::SITUACOES[$r->situacao] ?? $r->situacao, (string) ($r->empresa ?? ''), (string) ($r->fornecedor_nome ?? ''), trim($r->conta . ' - ' . ($r->conta_nome ?? '')),
                (int) $r->cheques, (float) $r->total_cheques, (float) $r->encargos, (float) $r->total_entrada, (string) ($r->historico ?? '')];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Descontos de cheques', $linhas, $descricao, [], 'C2');
    }

    /**
     * "Visualizar..." do desktop (ImprimeCheques): cada desconto com os cheques (vencimento, dias, % e juros), os
     * cheques de entrada, o prazo médio, a taxa mensal, IOF, tarifas e o líquido. Um desconto, os selecionados
     * (codigos=1,2,3) ou os filtrados, até LIMITE_VISUALIZAR por vez.
     * GET financial/check_discounts/relatorio?codigos=&<filtros>&conta_texto=&fornecedor_texto=&avancado_texto=
     */
    public function relatorio()
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_RELATORIOS)) {
            return $negado;
        }
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $codigos = preg_match('/^[\w,-]+$/', $g('codigos')) ? $g('codigos') : '';
        $filtros = $codigos !== '' ? [] : $this->filtros();
        ini_set('memory_limit', '512M');
        $dados = $this->consultarApi('desconto_cheque/relatorio', array_merge($filtros, array_filter(['codigos' => $codigos]), [
            'ordem' => json_encode([['campo' => 'codigo', 'ordem' => 'asc']]), 'limit' => self::LIMITE_VISUALIZAR + 1,
        ]));
        if (!is_object($dados)) {
            return $dados;
        }
        $total = (int) $dados->total;
        $lista = array_slice($dados->data, 0, self::LIMITE_VISUALIZAR);
        $descricao = $codigos !== ''
            ? (count($lista) === 1 ? 'Desconto ' . $lista[0]->codigo : count($lista) . ' descontos selecionados')
            : $this->descreverFiltros($filtros, $g('conta_texto'), $g('fornecedor_texto'), $g('avancado_texto'));
        if ($total > count($lista)) {
            $descricao .= ' · Mostrando os primeiros ' . count($lista) . ' de ' . number_format($total, 0, ',', '.') . ' descontos: selecione ou refine os filtros';
        }
        $corpo = view('financial/check_discounts/relatorio', ['descontos' => $lista]);
        $titulo = count($lista) === 1 ? 'Desconto de cheques nº ' . $lista[0]->codigo : 'Descontos de cheques';
        return (new Exportacao($this->curl))->pdf('desconto-cheques-' . date('Ymd-Hi'), $titulo, [], [], $descricao, 'portrait', [
            'corpo' => $corpo, 'estilos' => Cash_summary::ESTILOS_RELATORIO, 'total' => count($lista),
        ]);
    }

    /** GET na API; devolve os dados ou a resposta de erro pronta para o navegador. */
    private function consultarApi(string $rota, array $query)
    {
        $resposta = $this->curl->request('GET', $rota, ['http_errors' => false, 'query' => $query]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())->setBody(strip_tags($dados->message ?? 'Filtro inválido.') . ' Volte, ajuste e tente de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar o arquivo dos descontos de cheques agora. Volte e tente novamente.');
        }
        return $dados;
    }

    private function descreverFiltros(array $f, string $contaTexto, string $fornecedorTexto, string $avancadoTexto): string
    {
        $partes = ['Situação: ' . (isset($f['situacao']) ? self::SITUACOES[$f['situacao']] : 'todas')];
        if (isset($f['conta'])) $partes[] = 'Conta: ' . ($contaTexto !== '' ? $contaTexto : $f['conta']);
        if (isset($f['fornecedor'])) $partes[] = 'Fornecedor: ' . ($fornecedorTexto !== '' ? $fornecedorTexto : $f['fornecedor']);
        if (isset($f['filial'])) $partes[] = 'Empresa: ' . $f['filial'];
        if (isset($f['data_inicial']) || isset($f['data_final'])) {
            $partes[] = (self::CAMPOS_DATA[$f['campo_data'] ?? 'desconto'] ?? 'Data') . ': ' . (isset($f['data_inicial']) ? self::data($f['data_inicial']) : 'início')
                . ' a ' . (isset($f['data_final']) ? self::data($f['data_final']) : 'hoje');
        }
        if (isset($f['valor_inicial']) || isset($f['valor_final'])) {
            $partes[] = 'Total dos cheques' . (isset($f['valor_inicial']) ? ' de ' . self::moeda($f['valor_inicial']) : '') . (isset($f['valor_final']) ? ' até ' . self::moeda($f['valor_final']) : '');
        }
        if (isset($f['texto'])) $partes[] = 'Busca: "' . $f['texto'] . '"';
        if (isset($f['avancado'])) $partes[] = 'Filtro avançado: ' . mb_strimwidth($avancadoTexto !== '' ? $avancadoTexto : 'sim', 0, 400, '…');
        return implode(' · ', $partes);
    }

    // Datas "0000-00-00" do desktop ficam em branco
    public static function data($data): string
    {
        return $data && substr((string) $data, 0, 4) > '1900' ? date('d/m/Y', strtotime(substr((string) $data, 0, 10))) : '';
    }

    public static function moeda($valor): string
    {
        return number_format((float) $valor, 2, ',', '.');
    }

    public static function numero($valor, int $casas = 2): string
    {
        return number_format((float) $valor, $casas, ',', '.');
    }

    private function tela(string $view)
    {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
