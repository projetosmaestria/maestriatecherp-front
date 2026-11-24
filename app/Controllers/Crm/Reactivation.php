<?php

namespace App\Controllers\Crm;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * CRM e BI > Vendas e Faturamento > Reativação de clientes: carteira por dias sem comprar (ativos, em risco,
 * inativos, nunca compraram), valor que deixou de comprar, reativados, gráficos e a lista "Clientes para reativar"
 * (GET /clientes_reativacao, /clientes_reativacao/lista e /opcoes; regra de compra em utils/compras_cliente.js da API).
 * Permissões: 394.01 acessar; valores com 394.04; data de clientes de outros vendedores com 477.02 (conferidas na API).
 */
class Reactivation extends BaseController
{
    private const PERMISSAO_ACESSAR = '394.01';
    // Filtros repassados à API (painel e lista)
    private const PARAMETROS = ['filial', 'vendedor', 'estado', 'cidade', 'rede', 'segmento', 'situacao', 'avancado', 'faixa', 'valor_minimo', 'ordem', 'periodo_reativados'];
    private const PDF_MAXIMO = 3000;

    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    public function __construct()
    {
        $this->styles = [
            '/plugins/toastr/toastr.min.css',
            '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css',
            // Filtro avançado de clientes: escolha de campos e valores com busca (select2)
            '/plugins/select2/css/select2.min.css',
            '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css',
        ];
        $this->scripts = [
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
            '/plugins/datatables-checkboxes/js/dataTables.checkboxes.min.js',
            '/plugins/select2/js/select2.full.min.js',
            '/plugins/select2/js/i18n/pt-BR.js',
            '/plugins/chart.js/Chart.min.js',
            '/plugins/toastr/toastr.min.js',
        ];
        $this->context = [
            'pagetitle' => 'Reativação de clientes',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url', 'Curl', 'Params']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    public function index()
    {
        if ($negado = sem_permissao(self::PERMISSAO_ACESSAR, 'crm/home')) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/crm/reativacao.js';
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        $this->context['estados'] = get_uf();
        return view('crm/reactivation', $this->context);
    }

    /**
     * Lista "Clientes para reativar" com os filtros da tela em XLSX, CSV ou PDF (PDF com o resumo das faixas).
     * Acima de 1.000 clientes a tela agenda a exportação (Notificacoes::exportar chama este mesmo método).
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = sem_permissao(self::PERMISSAO_ACESSAR, 'crm/home')) {
            return $negado;
        }

        $query = [];
        foreach (self::PARAMETROS as $p) {
            $valor = trim((string) $this->request->getGet($p));
            if ($valor !== '') {
                $query[$p] = $valor;
            }
        }
        // A faixa vazia é um filtro (em risco e inativos): vai sempre
        $query['faixa'] = trim((string) $this->request->getGet('faixa'));
        $resposta = $this->curl->request('GET', 'clientes_reativacao/lista', ['http_errors' => false, 'timeout' => 300, 'query' => $query + ['limit' => -1, 'offset' => 0]]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            $motivo = isset($dados->message) ? strip_tags(str_replace('<br>', ' ', $dados->message)) : '';
            return $this->response->setStatusCode(in_array($resposta->getStatusCode(), [403, 422], true) ? $resposta->getStatusCode() : 502)
                ->setBody('Não foi possível gerar a exportação da reativação de clientes agora. ' . ($motivo ?: 'Volte e tente novamente.'));
        }

        $p = $dados->parametros ?? (object) ['dias_risco' => 90, 'dias_inativo' => 180];
        $situacoes = ['ativo' => 'Ativo', 'risco' => 'Em risco', 'inativo' => 'Inativo', 'nunca' => 'Nunca comprou'];
        $faixas = ['0_30' => '0 a 30 dias', '31_90' => '31 a 90 dias', '91_180' => '91 a 180 dias', '181_365' => '181 a 365 dias', '365' => 'Mais de 365 dias', 'nunca' => 'Nunca compraram'];
        $filtros = mb_substr(trim((string) $this->request->getGet('filtros_texto')), 0, 600);
        $filtros = ($filtros !== '' ? $filtros . ' · ' : '') . 'Ativo até ' . $p->dias_risco . ' dias, em risco até ' . $p->dias_inativo . ', inativo acima'
            . ' · Compras pelas notas de saída não canceladas das empresas liberadas ao usuário';
        $valor = fn($v) => $v === null ? '' : (float) $v;

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'reativacao-clientes-' . date('Ymd-Hi');

        if ($formato === 'pdf') {
            ini_set('memory_limit', '512M');
            // Resumo das faixas (mesmos filtros, sem os da lista)
            $resumo = $this->curl->request('GET', 'clientes_reativacao', ['http_errors' => false, 'timeout' => 300, 'query' => array_diff_key($query, ['faixa' => 1, 'valor_minimo' => 1, 'ordem' => 1])]);
            $painel = json_decode((string) $resumo->getBody());
            $lista = array_slice($dados->data, 0, self::PDF_MAXIMO);
            return $exportacao->pdf($arquivo, 'Reativação de clientes', [], [], $filtros, 'landscape', [
                'corpo' => $this->corpoPdf($painel, $lista, count($dados->data), $situacoes, $faixas),
                'estilos' => '.resumo td, .resumo th { text-align: center; } .resumo { margin-bottom: 10px; } h2 { font-size: 9pt; margin: 8px 0 4px; }',
                'total' => count($dados->data),
            ]);
        }

        $linhas = [['Código', 'Cliente', 'Razão social / nome', 'Cidade', 'UF', 'Vendedor', 'Última compra', 'Dias sem comprar', 'Faixa', 'Situação',
            'Qtd. notas', 'Valor nos 12 meses antes da última compra', 'Ticket médio', 'Total comprado', 'Valor que deixou de comprar (até 12 meses)', 'Celular', 'Telefone', 'Bloqueado', 'Não recebe WhatsApp']];
        foreach ($dados->data as $c) {
            $linhas[] = [
                (string) $c->codigo, $c->titulo, $c->nome, $c->cidade, $c->estado, $c->vendedor_nome,
                !empty($c->data_bloqueada) ? 'Sem permissão' : self::data($c->ultima), !empty($c->data_bloqueada) || $c->dias === null ? '' : (int) $c->dias,
                !empty($c->data_bloqueada) ? '' : ($faixas[$c->faixa] ?? ''), !empty($c->data_bloqueada) ? '' : ($situacoes[$c->situacao] ?? ''),
                (int) $c->notas, $valor($c->valor_historico), $valor($c->ticket), $valor($c->total), $valor($c->valor_parado),
                self::telefone($c->celular), self::telefone($c->telefone ?: $c->telefone_res), $c->bloqueado === 'S' ? 'Sim' : 'Não', $c->nao_receber_whatsapp === 'S' ? 'Sim' : 'Não',
            ];
        }
        if ($formato === 'csv') {
            return $exportacao->csv($arquivo, $linhas);
        }
        return $exportacao->xlsx($arquivo, 'Reativação de clientes', $linhas, $filtros, [1, 16, 17], 'C2');
    }

    /** Corpo do PDF: indicadores, quadro das faixas e a lista em blocos de 100 linhas. */
    private function corpoPdf($painel, array $lista, int $total, array $situacoes, array $faixas): string
    {
        $e = fn($t) => esc((string) $t);
        $html = '';
        if ($painel && isset($painel->indicadores)) {
            $i = $painel->indicadores;
            $html .= '<h2>Resumo da carteira</h2><table class="lista resumo"><thead><tr><th>Carteira</th><th>Ativos</th><th>Em risco</th><th>Inativos</th><th>Nunca compraram</th><th>Valor que deixou de comprar*</th><th>Reativados (' . (int) $painel->periodo_reativados . ' dias)</th></tr></thead><tbody><tr>'
                . '<td>' . (int) $i->carteira . '</td><td>' . (int) $i->ativos . '</td><td>' . (int) $i->risco . '</td><td>' . (int) $i->inativos . '</td><td>' . (int) $i->nunca . '</td>'
                . '<td>' . ($i->valor_parado === null ? 'Sem permissão' : self::moeda($i->valor_parado)) . '</td><td>' . (int) $i->reativados . '</td></tr></tbody></table>'
                . '<p style="font-size:8pt;color:#555;margin:2px 0 8px">* Só dos inativos: média mensal dos 12 meses antes da última compra × meses sem comprar, no máximo 12 meses.</p>';
            $html .= '<h2>Clientes por faixa de dias sem comprar</h2><table class="lista resumo"><thead><tr>';
            foreach ($painel->faixas as $f) {
                $html .= '<th>' . $e($f->rotulo) . '</th>';
            }
            $html .= '</tr></thead><tbody><tr>';
            foreach ($painel->faixas as $f) {
                $html .= '<td>' . (int) $f->clientes . '</td>';
            }
            $html .= '</tr></tbody></table>';
        }
        $html .= '<h2>Clientes para reativar' . ($total > count($lista) ? ' (os ' . count($lista) . ' primeiros de ' . $total . '; exporte em XLSX para a lista completa)' : '') . '</h2>';
        $cab = '<table class="lista"><thead><tr><th style="width:5%">Cód.</th><th style="width:22%">Cliente</th><th>Cidade/UF</th><th>Vendedor</th><th>Última compra</th>'
            . '<th class="num direita">Dias</th><th>Situação</th><th class="num direita">Notas</th><th class="num direita">12 meses antes</th><th class="num direita">Ticket médio</th><th>Telefone</th></tr></thead><tbody>';
        foreach (array_chunk($lista ?: [null], 100) as $bloco) {
            $html .= $cab;
            foreach ($bloco as $c) {
                if ($c === null) {
                    $html .= '<tr><td colspan="11" style="text-align:center; padding: 16px">Nenhum cliente com os filtros aplicados.</td></tr>';
                    continue;
                }
                $bloqueada = !empty($c->data_bloqueada);
                $html .= '<tr><td class="num">' . $e($c->codigo) . '</td><td>' . $e($c->titulo) . ($c->nome !== $c->titulo ? '<div class="sub">' . $e($c->nome) . '</div>' : '') . '</td>'
                    . '<td>' . $e(trim($c->cidade . ($c->estado ? ' - ' . $c->estado : ''))) . '</td><td>' . $e($c->vendedor_nome) . '</td>'
                    . '<td>' . ($bloqueada ? 'Sem permissão' : $e(self::data($c->ultima))) . '</td><td class="num direita">' . ($bloqueada || $c->dias === null ? '' : (int) $c->dias) . '</td>'
                    . '<td>' . ($bloqueada ? '' : $e($situacoes[$c->situacao] ?? '')) . '</td><td class="num direita">' . (int) $c->notas . '</td>'
                    . '<td class="num direita">' . ($c->valor_historico === null ? '' : number_format((float) $c->valor_historico, 2, ',', '.')) . '</td>'
                    . '<td class="num direita">' . ($c->ticket === null ? '' : number_format((float) $c->ticket, 2, ',', '.')) . '</td>'
                    . '<td style="white-space: nowrap">' . $e(self::telefone($c->celular) ?: self::telefone($c->telefone ?: $c->telefone_res)) . '</td></tr>';
            }
            $html .= '</tbody></table>';
        }
        return $html;
    }

    private static function moeda($valor): string
    {
        return 'R$ ' . number_format((float) $valor, 2, ',', '.');
    }

    private static function data($data): string
    {
        return $data && strtotime($data) > 0 && substr($data, 0, 4) > '1900' ? date('d/m/Y', strtotime($data)) : '';
    }

    // Telefones de preenchimento ((00)0000-0000, "(  )    -") ficam vazios
    private static function telefone($t): string
    {
        $d = preg_replace('/\D/', '', (string) $t);
        return strlen($d) >= 10 && !preg_match('/^0+$/', substr($d, 2)) ? trim((string) $t) : '';
    }
}
