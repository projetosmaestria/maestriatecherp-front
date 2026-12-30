<?php

namespace App\Controllers\General;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Venda e Faturamento > Vendas > Mapa de carga (TForm_MapaCarga / TCad_MapaCarga / TRel_MapaCarga do desktop, permissão
 * 356 - Mapas de entrega): junta pedidos numa carga (responsável, transportadora, veículo e a ordem de entrega), marca
 * como entregue ou aguardando, imprime o mapa (Detalhado ou Simples) e o relatório de mapas. Os dados e as regras ficam
 * na API /mapa_carga. A separação de caixas do mapa não existe na web (no desktop ela gravava
 * na expedição de mesmo número) e não impede a entrega.
 */
class Load_maps extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Colaboradores > Permissões de Acesso > Aba Venda e Faturamento > Venda > 356 - Mapas de entrega
    private const PERMISSAO_CONSULTAR = '356.01';
    private const PERMISSAO_NOVA = '356.02';
    private const PERMISSAO_ALTERAR = '356.03';
    private const PERMISSAO_RELATORIOS = '356.05';
    private const ORDENACOES = ['codigo', 'cadastro', 'responsavel', 'transportadora', 'placa', 'situacao'];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Mapa de carga',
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
            return redirect()->to(base_url('general/load_maps'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'general/load_maps') === false ? $anterior : base_url('modulos'));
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
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->comGrid();
        $this->scripts_m[] = '/dist/js/general/load_maps/index.js';
        return $this->tela('general/load_maps/index');
    }

    public function create()
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVA)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/load_maps/create.js';
        return $this->tela('general/load_maps/form');
    }

    public function edit($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/load_maps/edit.js';
        $this->context['id'] = $id;
        return $this->tela('general/load_maps/form');
    }

    public function view($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/load_maps/view.js';
        $this->context['id'] = $id;
        return $this->tela('general/load_maps/view');
    }

    /**
     * Imprime o mapa em PDF (o "Visualizar/imprimir" do desktop): Detalhado (empresa, pedido, cadastro, cliente, peso,
     * volume e valor, com subtotal por empresa, endereços e a ordem de entrega se pedidos) ou Simples (por região, com a
     * lista dos pedidos). Os dois terminam com a assinatura do responsável.
     * GET general/load_maps/imprimir/{id}?modelo=detalhado|simples&endereco_cliente=S&endereco_transportadora=S&ordenar_sequencia=S
     */
    public function imprimir($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $query = ['modelo' => $g('modelo') === 'simples' ? 'simples' : 'detalhado'];
        foreach (['endereco_cliente', 'endereco_transportadora', 'ordenar_sequencia'] as $opcao) {
            $query[$opcao] = $g($opcao) === 'S' ? 'S' : 'N';
        }
        $resposta = $this->curl->request('GET', 'mapa_carga/' . (int) $id . '/impressao', ['http_errors' => false, 'query' => $query]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->mapa)) {
            return $this->response->setStatusCode($resposta->getStatusCode() === 404 ? 404 : 502)->setBody(strip_tags($dados->message ?? 'Não foi possível imprimir o mapa de carga agora.') . ' Volte e tente novamente.');
        }
        $m = $dados->mapa;
        $o = $dados->opcoes;
        $detalhado = $o->modelo === 'detalhado';
        $descricao = implode(' · ', array_filter([
            'Cadastro: ' . $this->dataHora($m->cadastro), 'Situação: ' . $m->texto_situacao,
            'Transportadora: ' . ($m->texto_transportadora ?: '-'), 'Veículo: ' . ($m->texto_veiculo ?: '-'),
            $o->endereco_transportadora && $m->endereco_transportadora ? 'Endereço da transportadora: ' . $m->endereco_transportadora : '',
            $m->caracteristica_peso ? 'Característica de peso: ' . $m->texto_caracteristica_peso : '',
            $m->caracteristica_volume ? 'Característica de volume: ' . $m->texto_caracteristica_volume : '',
            $m->vendedor ? 'Vendedor: ' . $m->texto_vendedor : '', 'Observação: ' . ($m->observacao ?: '-'),
            $o->ordenar_sequencia ? 'Na ordem de entrega' : '',
        ]));
        $corpo = $detalhado ? $this->corpoDetalhado($dados->pedidos, $o) : $this->corpoSimples($dados->pedidos);
        $corpo .= '<table class="assinatura"><tr><td></td><td><div class="linha-assinatura"></div>Responsável: ' . esc($m->texto_responsavel) . '</td></tr></table>';
        $estilos = '.subtotal td { font-weight: bold; background: #eef2f7 !important; } .total td { font-weight: bold; border-top: 2px solid #3d5170; }
            .assinatura { width: 100%; margin-top: 45px; } .assinatura td { width: 50%; text-align: center; } .linha-assinatura { border-top: 1px solid #1f2937; margin: 0 20px 4px; }
            .pedidos-lista { margin-top: 6px; color: #374151; }';
        return (new Exportacao($this->curl))->pdf('mapa-carga-' . $m->codigo . '-' . date('Ymd-Hi'), 'Mapa de carga ' . $m->codigo . ($detalhado ? '' : ' (simples)'),
            [], [], $descricao, 'portrait', ['corpo' => $corpo, 'estilos' => $estilos, 'total' => count($dados->pedidos)]);
    }

    /**
     * Relatório de mapas de carga (TRel_MapaCarga, 356.05): os pedidos dos mapas do período (por região) ou os produtos
     * somados, com os filtros da tela.
     * GET general/load_maps/relatorio?filial=&de=&ate=&situacao=&responsavel=&transportadora=&regiao=&subregiao=&agrupar=pedido|produto
     *     (e os *_texto para mostrar os nomes nos filtros do PDF)
     */
    public function relatorio()
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_RELATORIOS)) {
            return $negado;
        }
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $query = ['agrupar' => $g('agrupar') === 'produto' ? 'produto' : 'pedido'];
        foreach (['filial', 'responsavel', 'transportadora', 'regiao', 'subregiao'] as $c) {
            if (ctype_digit($g($c)) && (int) $g($c) > 0) $query[$c] = (int) $g($c);
        }
        foreach (['de', 'ate'] as $c) {
            if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $g($c))) $query[$c] = $g($c);
        }
        if (in_array($g('situacao'), ['A', 'E'], true)) $query['situacao'] = $g('situacao');
        $resposta = $this->curl->request('GET', 'mapa_carga/relatorio', ['http_errors' => false, 'query' => $query]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->linhas)) {
            return $this->response->setStatusCode(in_array($resposta->getStatusCode(), [403, 422], true) ? $resposta->getStatusCode() : 502)
                ->setBody(strip_tags($dados->message ?? 'Não foi possível gerar o relatório de mapas de carga agora.') . ' Volte e tente novamente.');
        }
        $data = fn($v) => $v ? date('d/m/Y', strtotime($v)) : '';
        $nomeOu = fn($c, $padrao) => $g($c . '_texto') !== '' ? $g($c . '_texto') : $padrao;
        $descricao = implode(' · ', array_filter([
            'Empresa: ' . (isset($query['filial']) ? $nomeOu('filial', $query['filial']) : 'todas'),
            'Período: ' . (isset($query['de']) || isset($query['ate']) ? trim(($data($query['de'] ?? '') ?: '...') . ' até ' . ($data($query['ate'] ?? '') ?: '...')) : 'todos'),
            'Situação: ' . (['A' => 'aguardando entrega', 'E' => 'entregue'][$query['situacao'] ?? ''] ?? 'todas'),
            isset($query['responsavel']) ? 'Responsável: ' . $nomeOu('responsavel', $query['responsavel']) : '',
            isset($query['transportadora']) ? 'Transportadora: ' . $nomeOu('transportadora', $query['transportadora']) : '',
            isset($query['regiao']) ? 'Região: ' . $nomeOu('regiao', $query['regiao']) : '',
            isset($query['subregiao']) ? 'Sub-região: ' . $nomeOu('subregiao', $query['subregiao']) : '',
            'Agrupado por ' . $query['agrupar'],
        ]));
        $moeda = fn($v) => number_format((float) $v, 2, ',', '.');
        $exportacao = new Exportacao($this->curl);
        $arquivo = 'mapas-carga-' . date('Ymd-Hi');
        if ($query['agrupar'] === 'produto') {
            $colunas = [['titulo' => 'Código', 'largura' => '8%', 'classe' => 'num'], ['titulo' => 'C. barras / fabricante', 'largura' => '14%'], ['titulo' => 'Descrição', 'largura' => '38%'],
                ['titulo' => 'Quantidade', 'largura' => '10%', 'classe' => 'num direita'], ['titulo' => 'Peso un.', 'largura' => '9%', 'classe' => 'num direita'],
                ['titulo' => 'Peso total', 'largura' => '9%', 'classe' => 'num direita'], ['titulo' => 'Total c/ desc.', 'largura' => '12%', 'classe' => 'num direita']];
            $linhas = array_map(fn($r) => [$r->codigo, (string) $r->fabricante, (string) $r->descricao, number_format((float) $r->quantidade, 2, ',', '.'),
                number_format((float) $r->peso, 3, ',', '.'), $moeda($r->peso_total), $moeda($r->total)], $dados->linhas);
            $linhas[] = ['', '', 'Total', '', '', $moeda(array_sum(array_column($dados->linhas, 'peso_total'))), $moeda(array_sum(array_column($dados->linhas, 'total')))];
            return $exportacao->pdf($arquivo, 'Relatório de mapas de carga', $colunas, $linhas, $descricao, 'landscape', ['total' => count($dados->linhas)]);
        }
        $colunas = [['titulo' => 'Mapa', 'largura' => '7%', 'classe' => 'num'], ['titulo' => 'Empresa', 'largura' => '15%'], ['titulo' => 'Pedido', 'largura' => '9%', 'classe' => 'num'],
            ['titulo' => 'Emissão', 'largura' => '9%'], ['titulo' => 'Cliente', 'largura' => '35%'], ['titulo' => 'Peso líq.', 'largura' => '10%', 'classe' => 'num direita'],
            ['titulo' => 'Valor', 'largura' => '15%', 'classe' => 'num direita']];
        $linhas = array_map(fn($r) => [$r->mapa, $r->empresa, str_pad((string) $r->codigo, 9, '0', STR_PAD_LEFT), $data($r->data),
            ['texto' => (string) $r->cliente, 'sub' => trim($r->regiao . ($r->subregiao ? ' · ' . $r->subregiao : ''))], $moeda($r->peso), $moeda($r->total)], $dados->linhas);
        $linhas[] = ['', '', '', '', 'Total', $moeda(array_sum(array_column($dados->linhas, 'peso'))), $moeda(array_sum(array_column($dados->linhas, 'total')))];
        return $exportacao->pdf($arquivo, 'Relatório de mapas de carga', $colunas, $linhas, $descricao, 'portrait', ['total' => count($dados->linhas)]);
    }

    /**
     * Exporta a lista de mapas com a busca, as situações e o filtro avançado (356.05).
     * GET general/load_maps/exportar/{csv|xlsx|pdf}?texto=&situacoes=&avancado=&avancado_texto=&ordem=&direcao=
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
        $ordem = $g('ordem') !== '' && in_array($g('ordem'), self::ORDENACOES, true) ? $g('ordem') : 'codigo';
        $direcao = $g('direcao') === 'asc' ? 'asc' : 'desc';
        $filtros = array_filter(['texto' => $g('texto'), 'avancado' => $g('avancado'), 'situacoes' => preg_replace('/[^AE,]/', '', $g('situacoes'))], fn($v) => $v !== '');
        $resposta = $this->curl->request('GET', 'mapa_carga/', [
            'http_errors' => false, 'query' => array_merge($filtros, ['offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]])]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())->setBody(strip_tags($dados->message ?? 'Filtro inválido.') . ' Volte, ajuste e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação dos mapas de carga agora. Volte e tente novamente.');
        }
        $exportacao = new Exportacao($this->curl);
        $arquivo = 'mapas-carga-' . date('Ymd-Hi');
        $partes = ['Ordenado por ' . $ordem . ($direcao === 'desc' ? ' (decrescente)' : '')];
        if (isset($filtros['situacoes'])) $partes[] = 'Situações: ' . str_replace(['A', 'E', ','], ['aguardando entrega', 'entregue', ', '], $filtros['situacoes']);
        if (isset($filtros['texto'])) $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        if (isset($filtros['avancado'])) $partes[] = 'Filtro avançado: ' . mb_strimwidth($g('avancado_texto') ?: 'sim', 0, 400, '…');
        $descricao = implode(' · ', $partes);
        if ($formato === 'pdf') {
            $colunas = [['titulo' => 'Mapa', 'largura' => '6%', 'classe' => 'num'], ['titulo' => 'Cadastro', 'largura' => '11%'], ['titulo' => 'Responsável', 'largura' => '20%'],
                ['titulo' => 'Transportadora', 'largura' => '22%'], ['titulo' => 'Veículo', 'largura' => '9%'], ['titulo' => 'Situação', 'largura' => '12%'],
                ['titulo' => 'Pedidos', 'largura' => '7%', 'classe' => 'num direita'], ['titulo' => 'Total', 'largura' => '13%', 'classe' => 'num direita']];
            $linhas = array_map(fn($r) => [$r->codigo, $this->dataHora($r->cadastro), $r->texto_responsavel, $r->texto_transportadora, $r->placa, $r->texto_situacao, $r->qtd_pedidos,
                'R$ ' . number_format((float) $r->total, 2, ',', '.')], array_slice($dados->data, 0, 1000));
            return $exportacao->pdf($arquivo, 'Mapas de carga', $colunas, $linhas, $descricao, 'landscape');
        }
        $linhas = [['Mapa', 'Cadastro', 'Situação', 'Responsável', 'Vendedor', 'Transportadora', 'Veículo', 'Pedidos', 'Total', 'Peso líquido', 'Observação']];
        foreach ($dados->data as $r) {
            $linhas[] = [$r->codigo, $this->dataHora($r->cadastro), $r->texto_situacao, $r->texto_responsavel, $r->texto_vendedor, $r->texto_transportadora, $r->placa,
                $r->qtd_pedidos, (float) $r->total, (float) $r->peso, (string) $r->observacao];
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, 'Mapas de carga', $linhas, $descricao, [], 'B2');
    }

    private function dataHora($v): string
    {
        return $v ? date('d/m/Y H:i', strtotime($v)) : '';
    }

    private static function numero($v, int $casas = 2): string
    {
        return number_format((float) $v, $casas, ',', '.');
    }

    /** Linhas de uma tabela do PDF (já escapadas). $celulas: [texto, classe]. */
    private static function linhaTabela(array $celulas, string $classe = ''): string
    {
        return '<tr' . ($classe ? ' class="' . $classe . '"' : '') . '>' . implode('', array_map(fn($c) => '<td' . (!empty($c[1]) ? ' class="' . $c[1] . '"' : '') . '>' . $c[0] . '</td>', $celulas)) . '</tr>';
    }

    /** Detalhado: subtotal de peso e volume por empresa (fora da ordem de entrega) e o total geral. */
    private function corpoDetalhado(array $pedidos, $o): string
    {
        $seq = !empty($o->ordenar_sequencia);
        $cab = array_merge($seq ? ['<th style="width:5%" class="direita">Seq.</th>'] : [], ['<th style="width:16%">Empresa</th>', '<th style="width:10%">Pedido</th>',
            '<th style="width:10%">Cadastro</th>', '<th>Cliente</th>', '<th style="width:9%" class="direita">Peso líq.</th>', '<th style="width:9%" class="direita">Volume</th>',
            '<th style="width:11%" class="direita">Valor</th>']);
        $html = '<table class="lista"><thead><tr>' . implode('', $cab) . '</tr></thead><tbody>';
        $vazias = $seq ? 5 : 4;
        $subtotal = fn($peso, $volume) => self::linhaTabela(array_merge(array_fill(0, $vazias - 1, ['', '']), [['Subtotal da empresa', 'direita'],
            [self::numero($peso), 'num direita'], [self::numero($volume), 'num direita'], ['', '']]), 'subtotal');
        $peso = $volume = $total = $pesoFilial = $volumeFilial = 0;
        foreach ($pedidos as $i => $p) {
            $cliente = esc($p->cliente) . (!empty($o->endereco_cliente) && $p->endereco ? '<div class="sub">' . esc($p->endereco) . '</div>' : '');
            $html .= self::linhaTabela(array_merge($seq ? [[$p->sequencia ?: '', 'num direita']] : [], [[esc($p->empresa), ''], [str_pad((string) $p->codigo, 9, '0', STR_PAD_LEFT), 'num'],
                [$p->data ? date('d/m/Y', strtotime($p->data)) : '', 'num'], [$cliente, ''], [self::numero($p->peso), 'num direita'], [self::numero($p->volume), 'num direita'],
                [self::numero($p->total), 'num direita']]));
            $peso += $p->peso; $volume += $p->volume; $total += $p->total; $pesoFilial += $p->peso; $volumeFilial += $p->volume;
            $proximo = $pedidos[$i + 1] ?? null;
            if (!$seq && (!$proximo || $proximo->filial !== $p->filial)) {
                $html .= $subtotal($pesoFilial, $volumeFilial);
                $pesoFilial = $volumeFilial = 0;
            }
        }
        $html .= self::linhaTabela(array_merge(array_fill(0, $vazias - 1, ['', '']), [['Total (' . count($pedidos) . ' pedidos)', 'direita'], [self::numero($peso), 'num direita'],
            [self::numero($volume), 'num direita'], [self::numero($total), 'num direita']]), 'total');
        return $html . '</tbody></table>';
    }

    /** Simples: empresa, pedido, emissão, cliente, peso e valor, com a lista dos pedidos no fim (como o desktop). */
    private function corpoSimples(array $pedidos): string
    {
        $html = '<table class="lista"><thead><tr><th style="width:18%">Empresa</th><th style="width:11%">Pedido</th><th style="width:11%">Emissão</th><th>Cliente</th>'
            . '<th style="width:11%" class="direita">Peso líq.</th><th style="width:12%" class="direita">Valor</th></tr></thead><tbody>';
        $peso = $total = 0;
        foreach ($pedidos as $p) {
            $html .= self::linhaTabela([[esc($p->empresa), ''], [str_pad((string) $p->codigo, 9, '0', STR_PAD_LEFT), 'num'], [$p->data ? date('d/m/Y', strtotime($p->data)) : '', 'num'],
                [esc($p->cliente), ''], [self::numero($p->peso), 'num direita'], [self::numero($p->total), 'num direita']]);
            $peso += $p->peso; $total += $p->total;
        }
        $html .= self::linhaTabela([['', ''], ['', ''], ['', ''], ['Total (' . count($pedidos) . ' pedidos)', 'direita'], [self::numero($peso), 'num direita'], [self::numero($total), 'num direita']], 'total');
        return $html . '</tbody></table><div class="pedidos-lista"><b>Pedidos:</b> ' . esc(implode('; ', array_map(fn($p) => $p->codigo, $pedidos))) . '</div>';
    }

    private function tela(string $view)
    {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
