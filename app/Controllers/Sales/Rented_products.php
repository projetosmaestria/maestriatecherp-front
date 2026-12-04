<?php

namespace App\Controllers\Sales;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Vendas > Relatórios gerenciais > Produtos locados. No desktop: Relatórios > Relatório de produtos locados
 * (RelProdutosLocados.pas). Dados da API /produtos_locados em três visões: "itens" (uma linha por série locada) e as
 * somadas "por produto" e "por cliente" (o "Totalizar por" do desktop).
 *
 * Permissão 1042 - Relatório de produtos locados (criada pelo Maestria ERP; o desktop não tinha): .01 Consultar e
 * .02 Relatórios (exportar). A API confere de novo em cada chamada e só mostra as empresas liberadas ao usuário.
 */
class Rented_products extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    private const PERMISSAO = '1042.01';
    private const PERMISSAO_RELATORIOS = '1042.02';

    private const ORDENACOES_ITENS = [
        'serie', 'produto_descricao', 'produto', 'cliente_nome', 'situacao', 'data_locacao', 'dias', 'numero_nf', 'data_retorno', 'lote',
        'num_fabricante', 'grupo_nome', 'marca_nome', 'filial', 'transacao', 'data_emissao', 'cidade',
    ];
    private const ORDENACOES_RESUMO = [
        'agrupamento_nome', 'agrupamento', 'series', 'locados', 'devolvidos', 'media_dias', 'ultima_locacao', 'nao_registrados', 'vendidos',
        'maior_dias', 'primeira_locacao', 'outros',
    ];
    public const VISOES = ['itens' => 'Série a série', 'produto' => 'Somado por produto', 'cliente' => 'Somado por cliente'];
    public const SITUACOES = ['locados' => 'Locados', 'devolvidos' => 'Devolvidos', 'todos' => 'Todos'];
    public const SITUACOES_LINHA = [
        'L' => 'Locado', 'D' => 'Devolvido', 'R' => 'Retorno sem registro', 'N' => 'Devolução não registrada', 'V' => 'Vendido',
    ];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Produtos locados',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    private function semPermissao(string $codigo = self::PERMISSAO)
    {
        if (has_permission($codigo)) {
            return null;
        }
        session()->setFlashdata('error_permissao', aviso_permissao($codigo));
        $anterior = url_anterior();
        if ($codigo !== self::PERMISSAO && has_permission(self::PERMISSAO)) {
            return redirect()->to(base_url('sales/rented_products'));
        }
        return redirect()->to($anterior && strpos($anterior, 'sales/rented_products') === false ? $anterior : base_url('modulos'));
    }

    public function index()
    {
        if ($negado = $this->semPermissao()) {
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
        $this->scripts_m[] = '/dist/js/sales/rented_products/index.js';
        $this->context += [
            'visoes' => self::VISOES,
            'situacoes' => self::SITUACOES,
            'styles' => $this->styles,
            'scripts' => $this->scripts,
            'scripts_m' => $this->scripts_m,
        ];
        return view('sales/rented_products/index', $this->context);
    }

    /** Parâmetros da API a partir da querystring da tela (os mesmos da grid). */
    private function filtros(): array
    {
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $data = fn($c) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g($c)) ? $g($c) : '';
        $lista = fn($c, $padrao) => preg_match($padrao, $g($c)) ? $g($c) : '';
        return array_filter([
            'visao' => array_key_exists($g('visao'), self::VISOES) ? $g('visao') : 'itens',
            'situacao' => array_key_exists($g('situacao'), self::SITUACOES) ? $g('situacao') : 'locados',
            'data_inicial' => $data('data_inicial'),
            'data_final' => $data('data_final'),
            'empresa' => $lista('empresa', '/^[\d,]+$/'),
            'transacao' => $lista('transacao', '/^[\d,]+$/'),
            'grupo' => $lista('grupo', '/^[\d,]+$/'),
            'produto' => $lista('produto', '/^[\w,-]+$/'),
            'cliente' => $lista('cliente', '/^[\w,-]+$/'),
            'texto' => mb_substr($g('texto'), 0, 100),
            'avancado' => $g('avancado'),
        ], fn($v) => $v !== '');
    }

    /**
     * Exporta com os filtros, o filtro avançado e a ordem da grid (todos os registros da visão escolhida).
     * GET sales/rented_products/exportar/{csv|xlsx|pdf}?<filtros>&colunas=&ordem=&direcao=&avancado_texto=&<rótulos dos filtros>
     * Planilha e CSV seguem as colunas escolhidas pelo usuário; o PDF tem o layout do relatório do desktop: na visão
     * série a série, um bloco por produto ou por cliente com a quantidade (o "Totalizar por"), quando a grid está
     * ordenada por produto ou por cliente; nas visões somadas, uma linha por produto ou cliente.
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        if ($negado = $this->semPermissao(self::PERMISSAO_RELATORIOS)) {
            return $negado;
        }

        $g = fn($c) => trim((string) $this->request->getGet($c));
        $filtros = $this->filtros();
        $resumo = $filtros['visao'] !== 'itens';
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $permitidas = $resumo ? self::ORDENACOES_RESUMO : self::ORDENACOES_ITENS;
        $ordem = in_array($g('ordem'), $permitidas, true) ? $g('ordem') : ($resumo ? 'agrupamento_nome' : 'data_locacao');
        $direcao = $g('direcao') === 'desc' ? 'desc' : 'asc';

        $resposta = $this->curl->request('GET', 'produtos_locados/', [
            'http_errors' => false,
            'timeout' => 300,
            'query' => array_merge($filtros, array_filter(['colunas' => $colunas]), [
                'offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())
                ->setBody(strip_tags(str_replace(['<br>', '&gt;'], [' ', '>'], $dados->message ?? 'Não foi possível exportar.')) . ' Volte, ajuste e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação de produtos locados agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $rotuloAgrupamento = $resumo ? ($dados->agrupar_rotulo ?? 'Agrupamento') : '';
        $titulo = $resumo ? 'Produtos locados por ' . mb_strtolower($rotuloAgrupamento) : 'Produtos locados';
        $arquivo = 'produtos-locados-' . ($resumo ? 'por-' . $filtros['visao'] . '-' : '') . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros);

        if ($formato === 'pdf') {
            return $resumo
                ? $this->pdfResumo($exportacao, $arquivo, $titulo, $dados, $descricaoFiltros, $rotuloAgrupamento, $filtros['visao'])
                : $this->pdfItens($exportacao, $arquivo, $titulo, $dados, $descricaoFiltros, $ordem);
        }

        // Planilha/CSV: as colunas da grid do usuário (com a do agrupamento na frente, nas visões somadas)
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas($resumo ? 'produtos_locados_resumo' : 'produtos_locados', explode(',', $colunas), $dados->data, $colunasTexto, [
                'serie' => fn($c) => [['Série', fn($r) => $r->serie ?? '', true], ['Lote', fn($r) => $r->lote ?? '', true]],
                'produto' => fn($c) => [['Código', fn($r) => (int) ($r->produto ?? 0), false], ['Produto', fn($r) => $r->produto_descricao ?? '', false]],
                'situacao_locacao' => fn($c) => [['Situação', fn($r) => $r->situacao_texto ?? '', false]],
                'nota' => fn($c) => [['Nota de locação', fn($r) => (int) ($r->numero_nf ?? 0), false], ['Empresa', fn($r) => $r->empresa_nome ?? '', false]],
                'retorno' => fn($c) => [['Devolução/retorno', fn($r) => self::dataBr($r->data_retorno ?? ''), false], ['Nota da devolução/retorno', fn($r) => self::notaRetorno($r), false]],
            ]);
            if ($linhas) {
                if ($resumo) {
                    $linhas[0] = array_merge(['Código', $rotuloAgrupamento], $linhas[0]);
                    foreach ($dados->data as $i => $r) {
                        $linhas[$i + 1] = array_merge([(int) ($r->agrupamento ?? 0), $r->agrupamento_nome ?? ''], $linhas[$i + 1]);
                    }
                    $colunasTexto = array_map(fn($c) => $c + 2, $colunasTexto);
                }
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        // Sem as colunas da grid (catálogo indisponível): todas as colunas da visão
        if ($resumo) {
            $linhas = [['Código', $rotuloAgrupamento, 'Séries', 'Locadas', 'Devolvidas', 'Devolução não registrada', 'Vendidas', 'Média de dias', 'Maior nº de dias', 'Primeira locação', 'Última locação']];
            foreach ($dados->data as $r) {
                $linhas[] = [
                    (int) $r->agrupamento, $r->agrupamento_nome ?? '', (int) $r->series, (int) $r->locados, (int) $r->devolvidos, (int) $r->nao_registrados,
                    (int) $r->vendidos, $r->media_dias, $r->maior_dias, self::dataBr($r->primeira_locacao ?? ''), self::dataBr($r->ultima_locacao ?? ''),
                ];
            }
            $texto = [];
        } else {
            $linhas = [['Série', 'Lote', 'Código', 'Produto', 'Cliente', 'Cidade/UF', 'Telefone', 'Situação', 'Locado em', 'Dias', 'Nota de locação', 'Empresa', 'Transação',
                'Devolução/retorno', 'Nota da devolução/retorno']];
            foreach ($dados->data as $r) {
                $linhas[] = [
                    $r->serie ?? '', $r->lote ?? '', (int) $r->produto, $r->produto_descricao ?? '', $r->cliente_nome ?? '', $r->cidade_uf ?? '', $r->telefone ?? '',
                    $r->situacao_texto ?? '', self::dataBr($r->data_locacao ?? ''), $r->dias, (int) $r->numero_nf, $r->empresa_nome ?? '', $r->transacao_nome ?? '',
                    self::dataBr($r->data_retorno ?? ''), self::notaRetorno($r),
                ];
            }
            $texto = [1, 2];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricaoFiltros, $texto, 'C2');
    }

    /**
     * PDF da visão série a série. Ordenada por produto ou por cliente, sai um bloco por produto ou cliente com a
     * quantidade de séries (o "Totalizar por" do desktop); em outra ordem, uma lista só.
     */
    private function pdfItens(Exportacao $exportacao, string $arquivo, string $titulo, $dados, string $filtros, string $ordem)
    {
        $e = fn($v) => esc((string) $v);
        $agrupar = in_array($ordem, ['produto_descricao', 'produto'], true) ? 'produto' : ($ordem === 'cliente_nome' ? 'cliente' : '');
        $colunas = [
            ['Série', '13%', ''],
            ...($agrupar !== 'produto' ? [['Produto', $agrupar ? '30%' : '22%', '']] : []),
            ...($agrupar !== 'cliente' ? [['Cliente', $agrupar ? '30%' : '22%', '']] : []),
            ['Nota', '7%', 'num'], ['Locado em', '8%', 'num'], ['Dias', '5%', 'num'], ['Situação', '12%', ''], ['Devolução/retorno', '14%', ''],
        ];
        $cabecalho = '<tr>' . implode('', array_map(fn($c) => '<th style="width:' . $c[1] . '"' . ($c[2] ? ' class="' . $c[2] . '"' : '') . '>' . $c[0] . '</th>', $colunas)) . '</tr>';
        $linha = function ($r) use ($e, $agrupar) {
            $celulas = ['<td>' . $e($r->serie ?? '') . (trim((string) ($r->lote ?? '')) !== '' ? '<br><span class="sub">Lote ' . $e($r->lote) . '</span>' : '') . '</td>'];
            if ($agrupar !== 'produto') $celulas[] = '<td>' . $e(($r->produto ?? '') . ' - ' . ($r->produto_descricao ?? '')) . '</td>';
            if ($agrupar !== 'cliente') $celulas[] = '<td>' . $e($r->cliente_nome ?? '') . (trim((string) ($r->cidade_uf ?? '')) !== '' ? '<br><span class="sub">' . $e($r->cidade_uf) . '</span>' : '') . '</td>';
            $retorno = self::dataBr($r->data_retorno ?? '');
            $nota = self::notaRetorno($r);
            $celulas[] = '<td class="num">' . $e($r->numero_nf ?? '') . '</td>';
            $celulas[] = '<td class="num">' . $e(self::dataBr($r->data_locacao ?? '')) . '</td>';
            $celulas[] = '<td class="num">' . ($r->dias === null ? '—' : number_format((int) $r->dias, 0, ',', '.')) . '</td>';
            $celulas[] = '<td>' . $e($r->situacao_texto ?? '') . '</td>';
            $celulas[] = '<td>' . $e($retorno) . ($nota !== '' ? '<br><span class="sub">' . $e($nota) . '</span>' : '') . '</td>';
            return '<tr>' . implode('', $celulas) . '</tr>';
        };

        $html = '';
        if ($agrupar === '') {
            $html .= '<table class="dados"><thead>' . $cabecalho . '</thead><tbody>' . implode('', array_map($linha, $dados->data)) . '</tbody></table>';
        } else {
            $blocos = [];
            $atual = null;
            foreach ($dados->data as $r) {
                $chave = $agrupar === 'produto' ? (int) ($r->produto ?? 0) : (int) ($r->cliente ?? 0);
                if ($atual === null || $atual['chave'] !== $chave) {
                    if ($atual !== null) $blocos[] = $atual;
                    $atual = ['chave' => $chave, 'linhas' => []];
                }
                $atual['linhas'][] = $r;
            }
            if ($atual !== null) $blocos[] = $atual;
            foreach ($blocos as $b) {
                $p = $b['linhas'][0];
                $tituloBloco = $agrupar === 'produto'
                    ? $e($p->produto) . ' - ' . $e($p->produto_descricao ?? '')
                    : $e($p->cliente) . ' - ' . $e($p->cliente_nome ?? '') . (trim((string) ($p->cidade_uf ?? '')) !== '' ? ' <span class="sub">(' . $e($p->cidade_uf) . ')</span>' : '');
                $qtd = count($b['linhas']);
                $html .= '<div class="grupo"><div class="grupo-titulo">' . $tituloBloco . '</div><table class="dados"><thead>' . $cabecalho . '</thead><tbody>'
                    . implode('', array_map($linha, $b['linhas']))
                    . '<tr class="subtotal"><td colspan="' . count($colunas) . '">Quantidade: ' . number_format($qtd, 0, ',', '.') . ' ' . ($qtd === 1 ? 'série' : 'séries') . '</td></tr>'
                    . '</tbody></table></div>';
            }
        }
        $html .= $this->rodapeTotais($dados);
        return $exportacao->pdf($arquivo, $titulo, [], [], $filtros, 'landscape', [
            'corpo' => $dados->data ? $html : '<p>Nenhuma série encontrada com os filtros aplicados.</p>',
            'estilos' => self::ESTILOS_PDF,
            'total' => (int) ($dados->total ?? 0),
        ]);
    }

    /** PDF das visões somadas: uma linha por produto ou cliente com as contagens. */
    private function pdfResumo(Exportacao $exportacao, string $arquivo, string $titulo, $dados, string $filtros, string $agrupamento, string $visao)
    {
        $colunas = [
            ['titulo' => $agrupamento, 'largura' => '34%'],
            ['titulo' => 'Séries', 'largura' => '8%', 'classe' => 'num direita'],
            ['titulo' => 'Locadas', 'largura' => '8%', 'classe' => 'num direita'],
            ['titulo' => 'Devolvidas', 'largura' => '9%', 'classe' => 'num direita'],
            ['titulo' => 'Média de dias', 'largura' => '9%', 'classe' => 'num direita'],
            ['titulo' => 'Maior nº de dias', 'largura' => '9%', 'classe' => 'num direita'],
            ['titulo' => 'Primeira locação', 'largura' => '10%', 'classe' => 'num direita'],
            ['titulo' => 'Última locação', 'largura' => '10%', 'classe' => 'num direita'],
        ];
        $n = fn($v) => $v === null ? '—' : number_format((int) $v, 0, ',', '.');
        $linhas = array_map(fn($r) => [
            ['texto' => ($r->agrupamento ?? '') . ' - ' . ($r->agrupamento_nome ?? ''), 'sub' => $visao === 'produto' ? trim((string) ($r->num_fabricante ?? '')) : trim((string) ($r->cidade_uf ?? ''))],
            $n($r->series), $n($r->locados), $n($r->devolvidos), $n($r->media_dias), $n($r->maior_dias),
            self::dataBr($r->primeira_locacao ?? ''), self::dataBr($r->ultima_locacao ?? ''),
        ], $dados->data);
        $t = $dados->totais ?? null;
        if ($t) {
            $linhas[] = [
                ['texto' => 'Total geral', 'sub' => $n($t->produtos) . ' produtos · ' . $n($t->clientes) . ' clientes'],
                $n($t->series), $n($t->locados), $n($t->devolvidos), '', '', '', '',
            ];
        }
        return $exportacao->pdf($arquivo, $titulo, $colunas, $linhas, $filtros, 'landscape', ['total' => (int) ($dados->total ?? 0)]);
    }

    private function rodapeTotais($dados): string
    {
        $t = $dados->totais ?? null;
        if (!$t) return '';
        $n = fn($v) => number_format((int) $v, 0, ',', '.');
        $partes = [$n($t->series) . ' séries', $n($t->produtos) . ' produtos', $n($t->clientes) . ' clientes'];
        foreach (['locados' => 'locadas', 'devolvidos' => 'devolvidas', 'nao_registrados' => 'com devolução não registrada', 'vendidos' => 'vendidas'] as $campo => $rotulo) {
            if ((int) ($t->$campo ?? 0) > 0) $partes[] = $n($t->$campo) . ' ' . $rotulo;
        }
        return '<table class="dados totais"><tr><td>Total geral: ' . implode(' · ', $partes) . '</td></tr></table>';
    }

    private const ESTILOS_PDF = '
        .grupo { margin-bottom: 8px; page-break-inside: auto; }
        .grupo-titulo { font-weight: bold; font-size: 8.5pt; background: #eef2f5; padding: 3px 5px; border-left: 3px solid #1e1d3f; margin-top: 6px; }
        .grupo-titulo .sub, table.dados .sub { font-weight: normal; color: #6b7280; }
        table.dados { width: 100%; border-collapse: collapse; font-size: 7.5pt; }
        table.dados th { text-align: left; border-bottom: 1px solid #9ca3af; padding: 2px 4px; color: #374151; }
        table.dados td { border-bottom: 1px solid #e5e7eb; padding: 2px 4px; vertical-align: top; }
        table.dados .num { text-align: right; white-space: nowrap; }
        table.dados tr.subtotal td { font-weight: bold; border-top: 1px solid #9ca3af; background: #f9fafb; text-align: right; }
        table.totais { margin-top: 10px; font-size: 8.5pt; font-weight: bold; }
        table.totais td { border-top: 2px solid #1e1d3f; }';

    /** Nota da devolução registrada ou da nota de retorno encontrada ("NF 123 (retorno sem registro)"). */
    private static function notaRetorno($r): string
    {
        $ret = $r->retorno ?? null;
        if (!$ret || empty($ret->numero)) return '';
        return 'NF ' . $ret->numero . (($ret->tipo ?? '') === 'nota' ? ' (sem registro' . (!empty($ret->transacao) ? ', transação ' . $ret->transacao : '') . ')' : '');
    }

    /** Descrição dos filtros aplicados para o cabeçalho do relatório (com os nomes que a tela mostrou). */
    private function descreverFiltros(array $f): string
    {
        $g = fn($c) => mb_substr(trim((string) $this->request->getGet($c)), 0, 200);
        $partes = ['Visão: ' . mb_strtolower(self::VISOES[$f['visao']]), 'Situação: ' . self::SITUACOES[$f['situacao']]];
        if (!empty($f['data_inicial']) || !empty($f['data_final'])) {
            $partes[] = 'Locados de ' . (!empty($f['data_inicial']) ? self::dataBr($f['data_inicial']) : 'início') . ' a ' . (!empty($f['data_final']) ? self::dataBr($f['data_final']) : 'hoje');
        }
        foreach (['empresa' => 'Empresa', 'transacao' => 'Transação', 'cliente' => 'Cliente', 'produto' => 'Produto', 'grupo' => 'Grupo'] as $campo => $rotulo) {
            if (!empty($f[$campo])) $partes[] = $rotulo . ': ' . ($g($campo . '_nome') !== '' ? $g($campo . '_nome') : $f[$campo]);
        }
        if (!empty($f['texto'])) $partes[] = 'Busca: "' . $f['texto'] . '"';
        if (!empty($f['avancado'])) {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($g('avancado_texto') !== '' ? $g('avancado_texto') : 'sim', 0, 400, '…');
        }
        return implode(' · ', $partes);
    }

    private static function dataBr(string $valor): string
    {
        return preg_match('/^(\d{4})-(\d{2})-(\d{2})/', $valor, $m) && $m[1] > '1900' ? "{$m[3]}/{$m[2]}/{$m[1]}" : '';
    }
}
