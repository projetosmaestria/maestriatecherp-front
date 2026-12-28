<?php

namespace App\Controllers\General;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Venda e Faturamento > Vendas > Controle de Sucata (TFrmConsultaControleSucata do desktop): extrato da sucata por
 * cliente com saldo anterior e saldo corrido em quantidade, lançamento direto, vencimento e aceite. Os dados, as regras
 * e as demais permissões (718.02 a 718.08 e 464.10) ficam na API /controle_sucata.
 *
 * Permissão da tela: 718.01 (Consulta), a do menu do desktop.
 */
class Scrap_control extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    private const PERMISSAO = '718.01';
    private const ROTA = 'general/scrap_control';
    private const FILTROS = ['cliente', 'vendedor', 'empresa', 'data', 'de', 'ate', 'aceite', 'texto', 'tipos', 'movimentos', 'numero_faturamento',
        'valor_entrada_de', 'valor_entrada_ate', 'valor_saida_de', 'valor_saida_ate', 'qtd_entrada_de', 'qtd_entrada_ate', 'qtd_saida_de', 'qtd_saida_ate',
        'avancado'];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Controle de Sucata',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    private function semPermissao()
    {
        if (has_permission(self::PERMISSAO)) {
            return null;
        }
        session()->setFlashdata('error_permissao', aviso_permissao(self::PERMISSAO));
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, self::ROTA) === false ? $anterior : base_url('modulos'));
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
        $this->scripts_m[] = '/dist/js/general/scrap_control/index.js';
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('general/scrap_control/index', $this->context);
    }

    /**
     * Exporta o extrato com os filtros da tela (o saldo anterior abre a lista; o saldo corrido em quantidade vem da API).
     * GET general/scrap_control/exportar/{csv|xlsx|pdf}?<filtros>&avancado=&avancado_texto=&direcao=&descricao_filtros=
     * Com agrupar=cliente o PDF sai por cliente, em ordem alfabética, com o saldo anterior e o saldo de cada um (chamado 52350).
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
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $query = ['offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => 'data', 'ordem' => $g('direcao') === 'desc' ? 'desc' : 'asc']])];
        foreach (self::FILTROS as $campo) {
            if ($g($campo) !== '') $query[$campo] = $g($campo);
        }
        $porCliente = $formato === 'pdf' && $g('agrupar') === 'cliente';
        if ($porCliente) {
            $query['agrupar'] = 'cliente';
        }
        $resposta = $this->curl->request('GET', 'controle_sucata/', ['http_errors' => false, 'query' => $query, 'timeout' => 300]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            $mensagem = strip_tags(str_replace('<br>', ' ', $dados->message ?? 'Não foi possível gerar a exportação agora.'));
            return $this->response->setStatusCode(in_array($resposta->getStatusCode(), [403, 404, 422], true) ? $resposta->getStatusCode() : 502)
                ->setBody($mensagem . ' Volte, ajuste e exporte de novo.');
        }
        $exportacao = new Exportacao($this->curl);
        $arquivo = 'controle-sucata-' . date('Ymd-Hi');
        $descricao = $g('descricao_filtros') !== '' ? mb_strimwidth($g('descricao_filtros'), 0, 600, '…') : 'Com os filtros da tela';
        if ($g('avancado') !== '') {
            $descricao .= ' · Filtro avançado: ' . ($g('avancado_texto') !== '' ? mb_strimwidth($g('avancado_texto'), 0, 400, '…') : 'aplicado');
        }
        $data = fn($v) => $v ? date('d/m/Y', strtotime(substr((string) $v, 0, 10))) : '';
        $num = fn($v) => number_format((float) $v, 2, ',', '.');
        $sinal = fn($r) => $r->movimento === 'DEBITO' ? -1 : 1;
        $modo = $dados->filtros->data ?? 'vencimento';
        $campoData = ['vencimento' => 'vencimento', 'lancamento' => 'data_lancamento', 'faturamento' => 'data_faturamento'][$modo] ?? 'vencimento';
        $anterior = 'Saldo anterior até ' . date('d/m/Y', strtotime(($dados->filtros->de ?? date('Y-m-d')) . ' -1 day'));
        $t = $dados->totais ?? null;
        $totais = $t ? 'Créditos: ' . $num($t->qtd_creditos) . ' (R$ ' . $num($t->valor_creditos) . ') · Débitos: ' . $num($t->qtd_debitos)
            . ' (R$ ' . $num($t->valor_debitos) . ') · Saldo final: ' . $num($t->saldo_final) : '';
        if ($porCliente) {
            return $exportacao->pdf($arquivo . '-por-cliente', 'Controle de Sucata por cliente', [], [], $descricao . ' · Clientes em ordem alfabética · ' . $totais,
                'landscape', $this->corpoPorCliente($dados, $campoData, $anterior));
        }
        if ($formato === 'pdf') {
            $colunas = [['titulo' => 'Data', 'largura' => '8%'], ['titulo' => 'Documento', 'largura' => '12%'], ['titulo' => 'Cliente / descrição', 'largura' => '32%'],
                ['titulo' => 'Faturamento', 'largura' => '9%'], ['titulo' => 'Situação', 'largura' => '8%'], ['titulo' => 'Quantidade', 'largura' => '10%', 'classe' => 'num'],
                ['titulo' => 'Valor', 'largura' => '10%', 'classe' => 'num'], ['titulo' => 'Saldo', 'largura' => '11%', 'classe' => 'num']];
            $linhas = [['', $anterior, '', '', '', '', '', $num($dados->saldo_anterior ?? 0)]];
            foreach (array_slice($dados->data, 0, 5000) as $r) {
                $linhas[] = [$data($r->{$campoData}), $r->tipo_documento_nome . ' · ' . $r->movimento_nome, trim($r->cliente_texto . ($r->descricao ? ' · ' . $r->descricao : '')),
                    (string) $r->faturamento, $r->aceite === 'S' ? 'Aceito' : 'Não aceito', $num($sinal($r) * $r->quantidade), $num($sinal($r) * $r->valor), $num($r->saldo)];
            }
            return $exportacao->pdf($arquivo, 'Controle de Sucata', $colunas, $linhas, $descricao . ' · ' . $totais, 'landscape');
        }
        $linhas = [['Código', 'Vencimento', 'Vencimento original', 'Data do lançamento', 'Data do faturamento', 'Empresa', 'Tipo de documento', 'Débito/crédito',
            'Faturamento', 'Pedido', 'Cliente', 'Vendedor', 'Descrição', 'Quantidade', 'Valor', 'Cotação', 'Saldo (quantidade)', 'Aceite', 'Títulos no financeiro',
            'Lançado por', 'Lançado em', 'Observação']];
        $linhas[] = ['', '', '', '', '', '', $anterior, '', '', '', '', '', '', '', '', '', (float) ($dados->saldo_anterior ?? 0), '', '', '', '', ''];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->id, $data($r->vencimento), $data($r->vencimento_original), $data($r->data_lancamento), $data($r->data_faturamento),
                trim($r->empresa . ' - ' . $r->empresa_nome), (string) $r->tipo_documento_nome, (string) $r->movimento_nome, (string) $r->faturamento,
                $r->pedido ? (int) $r->pedido : '', (string) $r->cliente_texto, $r->vendedor ? trim($r->vendedor . ' - ' . $r->vendedor_nome) : '',
                (string) $r->descricao, $sinal($r) * (float) $r->quantidade, $sinal($r) * (float) $r->valor, (float) $r->valor_cotacao, (float) $r->saldo,
                $r->aceite === 'S' ? 'Sim' : 'Não', (int) $r->titulos, $r->usuario ? trim($r->usuario . ' - ' . $r->usuario_nome) : '', (string) $r->data_hora,
                (string) $r->observacao];
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, 'Controle de sucata', $linhas, $descricao . ' · ' . $totais, [], 'B2');
    }

    /**
     * Corpo do relatório por cliente: um bloco por cliente (na ordem alfabética que a API devolve), com o saldo
     * anterior, os lançamentos, o saldo corrido e os totais do cliente. Até 5.000 lançamentos, como o extrato.
     */
    private function corpoPorCliente($dados, string $campoData, string $anterior): array
    {
        $data = fn($v) => $v ? date('d/m/Y', strtotime(substr((string) $v, 0, 10))) : '';
        $num = fn($v) => number_format((float) $v, 2, ',', '.');
        $linhas = array_slice($dados->data ?? [], 0, 5000);
        $html = '';
        $posicao = 0;
        foreach ($dados->grupos ?? [] as $grupo) {
            $doCliente = array_slice($linhas, $posicao, (int) $grupo->linhas);
            $posicao += (int) $grupo->linhas;
            if (!$doCliente) {
                break;
            }
            // Cliente com poucos lançamentos não é dividido entre páginas (o nome não fica sozinho no fim da folha)
            $html .= '<div' . (count($doCliente) <= 30 ? ' class="inteiro"' : '') . '><div class="cliente">' . esc(trim($grupo->cliente . ' - ' . $grupo->nome)) . '</div><table class="lista"><thead><tr>'
                . '<th style="width: 9%">Data</th><th style="width: 15%">Documento</th><th>Descrição</th><th style="width: 10%">Faturamento</th>'
                . '<th style="width: 9%">Situação</th><th style="width: 10%" class="direita">Quantidade</th><th style="width: 10%" class="direita">Valor</th>'
                . '<th style="width: 10%" class="direita">Saldo</th></tr></thead><tbody>'
                . '<tr><td></td><td colspan="6">' . esc($anterior) . '</td><td class="num direita">' . $num($grupo->saldo_anterior) . '</td></tr>';
            foreach ($doCliente as $r) {
                $sinal = $r->movimento === 'DEBITO' ? -1 : 1;
                $html .= '<tr><td class="num">' . esc($data($r->{$campoData})) . '</td><td>' . esc($r->tipo_documento_nome . ' · ' . $r->movimento_nome) . '</td><td>'
                    . esc((string) $r->descricao) . '</td><td class="num">' . esc((string) $r->faturamento) . '</td><td>' . ($r->aceite === 'S' ? 'Aceito' : 'Não aceito')
                    . '</td><td class="num direita">' . $num($sinal * $r->quantidade) . '</td><td class="num direita">' . $num($sinal * $r->valor)
                    . '</td><td class="num direita">' . $num($r->saldo) . '</td></tr>';
            }
            $html .= '<tr class="total"><td></td><td colspan="4">Créditos: ' . $num($grupo->qtd_creditos) . ' (R$ ' . $num($grupo->valor_creditos) . ') · Débitos: '
                . $num($grupo->qtd_debitos) . ' (R$ ' . $num($grupo->valor_debitos) . ')</td><td colspan="2" class="direita">Saldo do cliente</td>'
                . '<td class="num direita">' . $num($grupo->saldo_final) . '</td></tr></tbody></table></div>';
        }
        if ($html === '') {
            $html = '<p style="text-align: center; padding: 16px">Nenhum registro encontrado com os filtros aplicados.</p>';
        }
        return [
            'corpo' => $html,
            'total' => count($linhas),
            'estilos' => '.inteiro { page-break-inside: avoid; } .cliente { margin: 10px 0 3px; font-size: 9.5pt; font-weight: bold; color: #111827; page-break-after: avoid; }'
                . ' table.lista tr.total td { font-weight: bold; background: #e8edf3; border-top: 1px solid #3d5170; }',
        ];
    }
}
