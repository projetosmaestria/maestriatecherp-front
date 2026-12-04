<?php

namespace App\Controllers\Sales;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Vendas > Relatórios gerenciais > Ocorrências da separação: leituras recusadas na separação de pedidos de venda por leitor
 * (aplicação SAX Separação) e na conferência do recebimento dos pedidos de compra (aplicativo e Maestria ERP), com as
 * estatísticas dos itens que mais geram separação incorreta e de quem as fez. Filtro tipo_pedido: V venda, C compra.
 * Só consulta: os dados vêm de GET /separacao_ocorrencia e /separacao_ocorrencia/resumo da API.
 */
class Separation_occurrences extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Cadastros > Colaboradores > Configurar Permissões > Venda e Faturamento > Relatório Gerencial > 1017 - Ocorrências da separação
    private const PERMISSAO_CONSULTAR = '1017.01';
    private const PERMISSAO_RELATORIOS = '1017.02';

    private const ORDENACOES = [
        'data_hora', 'tipo', 'produto', 'produto_descricao', 'produto_referencia', 'colaborador', 'orcamento', 'mensagem', 'codigo_lido',
        'sequencia', 'qtde_pedido', 'qtde_separada', 'fator_qtde', 'cliente_nome', 'tipo_pedido', 'empresa_id', 'estacao', 'resultado', 'sessao_id',
    ];
    private const TIPOS = [
        'NAO_ENCONTRADO' => 'Código não encontrado', 'FORA_DO_PEDIDO' => 'Item fora do pedido', 'ACIMA_DO_VENDIDO' => 'Acima do vendido / do pedido',
        'LOTE_SERIE' => 'Lote / série', 'PRODUTO_INATIVO' => 'Produto inativo', 'AVARIA' => 'Avaria', 'FALTA' => 'Falta no recebimento',
        'OUTRO' => 'Outro',
    ];
    private const TIPOS_PEDIDO = ['V' => 'Venda (separação)', 'C' => 'Compra (conferência do recebimento)'];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Ocorrências da separação',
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
            return redirect()->to(base_url('sales/separation_occurrences'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'sales/separation_occurrences') === false ? $anterior : base_url('modulos'));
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
        $this->scripts_m[] = '/dist/js/sales/separation_occurrences/index.js';
        $this->context['tipos'] = self::TIPOS;
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('sales/separation_occurrences/index', $this->context);
    }

    /** Parâmetros da API a partir da querystring da tela (os mesmos da grid). */
    private function filtros(): array
    {
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $data = fn($c) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g($c)) ? $g($c) : '';
        $lista = fn($c, $padrao) => preg_match($padrao, $g($c)) ? $g($c) : '';
        return array_filter([
            'data_inicial' => $data('data_inicial'),
            'data_final' => $data('data_final'),
            'tipo' => $lista('tipo', '/^[A-Z_,]+$/'),
            'usuario' => $lista('usuario', '/^[\d,]+$/'),
            'produto' => $lista('produto', '/^\d+$/'),
            'orcamento' => $lista('orcamento', '/^\d+$/'),
            'empresa' => $lista('empresa', '/^\d+$/'),
            'tipo_pedido' => $lista('tipo_pedido', '/^[VC]$/'),
            'texto' => mb_substr($g('texto'), 0, 100),
            'avancado' => $g('avancado'),
        ], fn($v) => $v !== '');
    }

    /**
     * Exporta as ocorrências com os filtros, o filtro avançado e a ordem da grid.
     * GET sales/separation_occurrences/exportar/{csv|xlsx|pdf}?<filtros>&colunas=&ordem=&direcao=&avancado_texto=&rotulos=
     * Planilha e CSV seguem as colunas escolhidas; o PDF traz o resumo (indicadores e rankings) e a relação.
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
        $filtros = $this->filtros();
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) ? $g('ordem') : 'data_hora';
        $direcao = $g('direcao') === 'asc' ? 'asc' : 'desc';

        $resposta = $this->curl->request('GET', 'separacao_ocorrencia/', [
            'http_errors' => false,
            'query' => array_merge($filtros, array_filter(['colunas' => $colunas]), [
                'offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())
                ->setBody(strip_tags(str_replace('<br>', ' ', $dados->message ?? 'Não foi possível exportar.')) . ' Volte, ajuste e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação das ocorrências da separação agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'ocorrencias-da-separacao-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros);

        if ($formato === 'pdf') {
            return $this->pdf($exportacao, $arquivo, $filtros, $dados->data, $descricaoFiltros);
        }

        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('separacao_ocorrencias', explode(',', $colunas), $dados->data, $colunasTexto, [
                'datahora' => fn($c) => [[$c->rotulo, fn($r) => self::dataHora($r->data_hora ?? ''), false]],
                'ocorrencia' => fn($c) => [[$c->rotulo, fn($r) => $r->tipo_rotulo ?? '', false]],
                'produto' => fn($c) => [
                    ['Produto', fn($r) => (int) ($r->produto ?? 0) ? $r->produto . ' - ' . ($r->produto_descricao ?? '') : '', false],
                    ['Código lido', fn($r) => (string) ($r->codigo_lido ?? ''), true],
                ],
                'colaborador' => fn($c) => [[$c->rotulo, fn($r) => $r->colaborador ?? '', false]],
                'pedido' => fn($c) => [[$c->rotulo, fn($r) => (int) ($r->orcamento ?? 0), false], ['Cliente / fornecedor', fn($r) => $r->cliente_nome ?? '', false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Ocorrências da separação', $linhas, $descricaoFiltros, $colunasTexto, 'B2');
            }
        }

        $linhas = [['Data/hora', 'Ocorrência', 'Produto', 'Descrição', 'Código lido', 'Colaborador', 'Tipo de pedido', 'Pedido', 'Cliente / fornecedor', 'Empresa', 'Qtde. do pedido', 'Qtde. já separada', 'Fator', 'Mensagem']];
        foreach ($dados->data as $r) {
            $linhas[] = [
                self::dataHora($r->data_hora ?? ''), $r->tipo_rotulo ?? '', (int) ($r->produto ?? 0) ?: '', $r->produto_descricao ?? '', (string) ($r->codigo_lido ?? ''),
                $r->colaborador ?? '', $r->tipo_pedido_rotulo ?? '', (int) ($r->orcamento ?? 0), $r->cliente_nome ?? '', $r->empresa_nome ?? '',
                (float) ($r->qtde_pedido ?? 0), (float) ($r->qtde_separada ?? 0), (float) ($r->fator_qtde ?? 1), $r->mensagem ?? '',
            ];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Ocorrências da separação', $linhas, $descricaoFiltros, [5], 'B2');
    }

    /** PDF: indicadores, rankings de produtos e colaboradores e a relação das ocorrências. */
    private function pdf(Exportacao $exportacao, string $arquivo, array $filtros, array $registros, string $descricaoFiltros)
    {
        $resposta = $this->curl->request('GET', 'separacao_ocorrencia/resumo', ['http_errors' => false, 'query' => $filtros + ['limite' => 10]]);
        $resumo = $resposta->getStatusCode() === 200 ? json_decode((string) $resposta->getBody()) : null;
        $num = fn($v, $casas = 0) => number_format((float) $v, $casas, ',', '.');
        $e = fn($t) => esc((string) $t);

        $html = '';
        if ($resumo) {
            $t = $resumo->totais;
            $html .= '<table class="indicadores"><tr>'
                . '<td><span>Separações</span><b>' . $num($t->sessoes) . '</b></td>'
                . '<td><span>Leituras aceitas</span><b>' . $num($t->leituras) . '</b></td>'
                . '<td><span>Ocorrências</span><b>' . $num($t->ocorrencias) . '</b></td>'
                . '<td><span>Taxa de erro</span><b>' . $num($t->taxa_erro, 2) . '%</b></td>'
                . '</tr></table>';
            if (!empty($resumo->por_tipo)) {
                $html .= '<p class="tipos"><b>Por tipo:</b> ' . implode(' · ', array_map(fn($x) => $e($x->rotulo) . ' ' . $num($x->qtd) . ' (' . $num($x->percentual, 1) . '%)', $resumo->por_tipo)) . '</p>';
            }
            $html .= '<table class="rankings"><tr><td>';
            $html .= '<h3>Produtos com mais ocorrências</h3><table class="lista"><thead><tr><th>Produto</th><th class="num">Ocorr.</th><th>Principais tipos</th></tr></thead><tbody>';
            foreach ($resumo->produtos as $p) {
                $tipos = implode(', ', array_map(fn($x) => $e($x->rotulo) . ' ' . $num($x->qtd), array_slice($p->tipos, 0, 2)));
                $html .= '<tr><td>' . $e($p->produto . ' - ' . $p->descricao) . '</td><td class="num">' . $num($p->ocorrencias) . '</td><td>' . $tipos . '</td></tr>';
            }
            if (empty($resumo->produtos)) $html .= '<tr><td colspan="3">Nenhum produto com ocorrência.</td></tr>';
            $html .= '</tbody></table></td><td>';
            $html .= '<h3>Colaboradores</h3><table class="lista"><thead><tr><th>Colaborador</th><th class="num">Ocorr.</th><th class="num">Leituras</th><th class="num">Taxa</th></tr></thead><tbody>';
            foreach ($resumo->colaboradores as $c) {
                $html .= '<tr><td>' . $e($c->nome ?: $c->apelido) . '</td><td class="num">' . $num($c->ocorrencias) . '</td><td class="num">' . $num($c->leituras) . '</td><td class="num">' . $num($c->taxa_erro, 2) . '%</td></tr>';
            }
            if (empty($resumo->colaboradores)) $html .= '<tr><td colspan="4">Nenhuma separação no período.</td></tr>';
            $html .= '</tbody></table></td></tr></table>';
        }

        // Tabelas de até 100 linhas: o Dompdf consome muita memória numa tabela única com milhares de linhas
        $cabecalho = '<table class="lista"><thead><tr><th style="width:11%">Data/hora</th><th style="width:13%">Ocorrência</th><th style="width:25%">Produto / código lido</th><th style="width:15%">Colaborador</th><th class="num" style="width:6%">Pedido</th><th>Mensagem</th></tr></thead><tbody>';
        $html .= '<h3>Ocorrências</h3>';
        foreach ($registros ? array_chunk($registros, 100) : [[]] as $bloco) {
            $html .= $cabecalho;
            foreach ($bloco as $r) {
                $produto = (int) ($r->produto ?? 0) ? $r->produto . ' - ' . ($r->produto_descricao ?? '') : 'Código ' . ($r->codigo_lido ?? '');
                $html .= '<tr><td>' . $e(self::dataHora($r->data_hora ?? '')) . '</td><td>' . $e($r->tipo_rotulo ?? '') . '</td><td>' . $e($produto) . '</td><td>'
                    . $e($r->colaborador ?? '') . '</td><td class="num">' . $e($r->orcamento ?? '') . '</td><td>' . $e($r->mensagem ?? '') . '</td></tr>';
            }
            if (!$bloco) $html .= '<tr><td colspan="6">Nenhuma ocorrência com os filtros aplicados.</td></tr>';
            $html .= '</tbody></table>';
        }

        $estilos = '.indicadores{width:100%;border-collapse:separate;border-spacing:6px 0;margin:0 -6px 8px}'
            . '.indicadores td{border:1px solid #d9dee5;border-radius:6px;padding:6px 8px;width:25%}'
            . '.indicadores span{display:block;font-size:8px;color:#5b6b7c}.indicadores b{font-size:14px;color:#1e1d3f}'
            . '.tipos{font-size:8.5px;margin:0 0 8px}.rankings{width:100%;border-collapse:collapse;margin-bottom:6px}'
            . '.rankings>tbody>tr>td,.rankings>tr>td{width:50%;vertical-align:top;padding-right:8px}'
            . 'h3{font-size:10.5px;margin:8px 0 4px;color:#1e1d3f}.lista{width:100%;border-collapse:collapse;font-size:8px}'
            . '.lista th{background:#eef1f4;text-align:left;padding:3px 4px}.lista td{border-bottom:1px solid #e3e8ee;padding:3px 4px}.lista .num{text-align:right}';

        return $exportacao->pdf($arquivo, 'Ocorrências da separação', [], [], $descricaoFiltros, 'landscape', [
            'corpo' => $html, 'estilos' => $estilos, 'total' => count($registros),
        ]);
    }

    private function descreverFiltros(array $f): string
    {
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $dataBr = fn($d) => implode('/', array_reverse(explode('-', $d)));
        $partes = [];
        if (!empty($f['data_inicial']) || !empty($f['data_final'])) {
            $partes[] = 'Período: ' . (!empty($f['data_inicial']) ? $dataBr($f['data_inicial']) : 'início') . ' a ' . (!empty($f['data_final']) ? $dataBr($f['data_final']) : 'hoje');
        }
        if (!empty($f['tipo_pedido'])) {
            $partes[] = 'Tipo de pedido: ' . (self::TIPOS_PEDIDO[$f['tipo_pedido']] ?? $f['tipo_pedido']);
        }
        if (!empty($f['tipo'])) {
            $partes[] = 'Tipo: ' . implode(', ', array_map(fn($t) => self::TIPOS[$t] ?? $t, explode(',', $f['tipo'])));
        }
        // Nomes do colaborador, do produto e da empresa como aparecem na tela (só para a descrição)
        if (!empty($f['usuario'])) $partes[] = 'Colaborador: ' . ($g('usuario_nome') !== '' ? mb_substr($g('usuario_nome'), 0, 80) : $f['usuario']);
        if (isset($f['produto'])) $partes[] = 'Produto: ' . ($g('produto_nome') !== '' ? mb_substr($g('produto_nome'), 0, 80) : $f['produto']);
        if (!empty($f['orcamento'])) $partes[] = 'Pedido: ' . $f['orcamento'];
        if (!empty($f['empresa'])) $partes[] = 'Empresa: ' . ($g('empresa_nome') !== '' ? mb_substr($g('empresa_nome'), 0, 80) : $f['empresa']);
        if (!empty($f['texto'])) $partes[] = 'Busca: "' . $f['texto'] . '"';
        if (!empty($f['avancado'])) {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($g('avancado_texto') !== '' ? $g('avancado_texto') : 'sim', 0, 400, '…');
        }
        return $partes ? implode(' · ', $partes) : 'Todas as ocorrências';
    }

    private static function dataHora(string $valor): string
    {
        return preg_match('/^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})/', $valor, $m) ? "{$m[3]}/{$m[2]}/{$m[1]} {$m[4]}:{$m[5]}" : '';
    }
}
