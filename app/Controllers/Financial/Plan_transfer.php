<?php

namespace App\Controllers\Financial;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Financeiro > Transferir plano financeiro ("Transferência de movimentação de conta" do desktop,
 * FINANCEIRO/forms_cadastro/u_transferemovimentocontas.pas): leva recebimentos, pagamentos e lançamentos de conta de um
 * plano financeiro para outro, com a prévia do que muda. A tela lê e grava pela API (/transferir_plano); este controller
 * também exporta a prévia. Permissão 125.01, a mesma do menu do desktop.
 */
class Plan_transfer extends BaseController
{
    private const PERMISSAO = '125.01';
    private const TIPOS = ['R' => 'Recebimentos', 'P' => 'Pagamentos', 'L' => 'Lançamentos de conta'];
    // Filtros repassados à API (ela valida cada um), com o formato que cada um pode ter
    private const FILTROS = [
        'origem' => '/^\d{1,9}$/',
        'destino' => '/^\d{1,9}$/',
        'data_inicial' => '/^\d{4}-\d{2}-\d{2}$/',
        'data_final' => '/^\d{4}-\d{2}-\d{2}$/',
        'filial' => '/^\d{1,6}$/',
        'cliente' => '/^\d{1,9}$/',
        'fornecedor' => '/^\d{1,9}$/',
        'situacao_receber' => '/^[a-z]{1,15}$/',
        'situacao_pagar' => '/^[a-z]{1,15}$/',
        'conciliacao' => '/^[a-z]{1,15}$/',
        'natureza' => '/^(todos|C|D)$/',
        'junto' => '/^[SN]$/',
    ];
    protected $curl;

    public function __construct()
    {
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    public function index()
    {
        if ($negado = sem_permissao(self::PERMISSAO, 'financial/home')) {
            return $negado;
        }
        return view('financial/plan_transfer/index', [
            'pagetitle' => 'Transferir plano financeiro',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'styles' => ['/plugins/toastr/toastr.min.css'],
            'scripts' => [
                '/plugins/toastr/toastr.min.js',
                '/plugins/datatables/jquery.dataTables.min.js',
                '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
                '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
                '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
            ],
            'scripts_m' => ['/dist/js/financial/plan_transfer/index.js'],
        ]);
    }

    /**
     * Exporta a prévia: o que muda, o que fica de fora e o motivo.
     * GET financial/plan_transfer/exportar/{csv|xlsx|pdf}?<filtros>&tipos=R,P,L&desmarcados=P12,L30&descricao=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = sem_permissao(self::PERMISSAO, 'financial/home')) {
            return $negado;
        }

        $resposta = $this->curl->request('POST', 'transferir_plano/previa', [
            'http_errors' => false,
            'timeout' => 300,
            'json' => $this->pedido(),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())
                ->setBody(strip_tags(str_replace(['<br>', '&gt;'], [' ', '>'], $dados->message ?? 'Não foi possível exportar.')) . ' Volte, ajuste e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->itens)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a prévia agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'transferir-plano-financeiro-' . date('Ymd-Hi');
        $titulo = 'Transferir plano financeiro - prévia';
        $descricao = 'De ' . $dados->origem->codigo . ' - ' . $dados->origem->nome . ' para ' . $dados->destino->codigo . ' - ' . $dados->destino->nome;
        $texto = trim((string) preg_replace('/\s+/u', ' ', mb_substr((string) $this->request->getGet('descricao'), 0, 500)));
        if ($texto !== '') {
            $descricao .= ' | ' . $texto;
        }

        if ($formato === 'pdf') {
            return $this->pdf($exportacao, $arquivo, $titulo, $dados, $descricao);
        }
        $linhas = [['Tipo', 'Código', 'Documento', 'Cliente, fornecedor ou conta', 'Histórico', 'Empresa', 'Data', 'Vencimento', 'Valor', 'Situação', 'Transferência', 'Motivo']];
        foreach ($dados->itens as $i) {
            $linhas[] = [
                self::TIPOS[$i->tipo], (int) $i->codigo, (string) ($i->documento ?? ''), (string) ($i->pessoa ?? $i->conta ?? ''), (string) ($i->historico ?? ''),
                (string) ($i->empresa ?? ''), self::dataBr($i->data ?? ''), self::dataBr($i->vencimento ?? ''),
                self::oculto($i) ? '' : (float) $i->valor, self::situacao($i), self::acontece($i), (string) ($i->motivo ?? ''),
            ];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, [0, 2, 3, 4, 5, 6, 7, 9, 10, 11], 'C2');
    }

    /** Corpo da prévia a partir da querystring da tela. */
    private function pedido(): array
    {
        $pedido = [];
        foreach (self::FILTROS as $campo => $formato) {
            $valor = trim((string) $this->request->getGet($campo));
            if ($valor !== '' && preg_match($formato, $valor)) {
                $pedido[$campo] = $valor;
            }
        }
        $pedido['tipos'] = array_values(array_intersect(array_keys(self::TIPOS), explode(',', (string) $this->request->getGet('tipos'))));
        $pedido['desmarcados'] = ['R' => [], 'P' => [], 'L' => []];
        preg_match_all('/\b([RPL])(\d{1,9})\b/', (string) $this->request->getGet('desmarcados'), $codigos, PREG_SET_ORDER);
        foreach ($codigos as [, $tipo, $codigo]) {
            $pedido['desmarcados'][$tipo][] = (int) $codigo;
        }
        return $pedido;
    }

    /** Lançamento de conta não liberada ao usuário: a API manda só o código, sem valor nem conta. */
    private static function oculto($i): bool
    {
        return $i->tipo === 'L' && empty($i->liberado);
    }

    private static function situacao($i): string
    {
        if (self::oculto($i)) {
            return '';
        }
        if ($i->tipo === 'L') {
            return ($i->natureza === 'C' ? 'Entrada' : 'Saída') . (empty($i->conciliado) ? ', não conciliada' : ', conciliada');
        }
        return empty($i->pago) ? 'Em aberto' : ($i->tipo === 'R' ? 'Recebido' : 'Pago');
    }

    private static function acontece($i): string
    {
        return ['muda' => 'Muda de plano', 'desmarcado' => 'Desmarcado'][$i->estado] ?? 'Fica de fora';
    }

    private static function dataBr($data): string
    {
        return $data ? implode('/', array_reverse(explode('-', (string) $data))) : '';
    }

    private static function numero($valor): string
    {
        return number_format((float) $valor, 2, ',', '.');
    }

    /** PDF com um bloco por tipo e o total do que muda em cada um. */
    private function pdf(Exportacao $exportacao, string $arquivo, string $titulo, object $dados, string $descricao)
    {
        $e = fn($t) => esc((string) $t);
        $thead = '<thead><tr><th style="width:8%">Código</th><th style="width:12%">Documento</th><th style="width:30%">Cliente, fornecedor ou conta</th><th style="width:8%">Data</th>'
            . '<th style="width:10%" class="num direita">Valor</th><th style="width:12%">Situação</th><th style="width:20%">Transferência</th></tr></thead>';
        $partes = [];
        foreach (self::TIPOS as $tipo => $nome) {
            $itens = array_values(array_filter($dados->itens, fn($i) => $i->tipo === $tipo));
            if (!$itens) continue;
            $partes[] = '<h3 class="tp-tipo">' . $e($nome) . '</h3>';
            // Tabelas de até ~100 linhas: o Dompdf consome muita memória numa tabela única com milhares de linhas
            foreach (array_chunk($itens, 100) as $bloco) {
                $partes[] = '<table class="lista">' . $thead . '<tbody>';
                foreach ($bloco as $i) {
                    $sub = !empty($i->historico) ? '<br><span class="sub">' . $e($i->historico) . '</span>' : '';
                    $partes[] = '<tr><td>' . (int) $i->codigo . '</td><td>' . $e($i->documento ?? '') . '</td><td>' . $e($i->pessoa ?? $i->conta ?? '') . $sub . '</td><td>' . self::dataBr($i->data ?? '')
                        . '</td><td class="num direita">' . (self::oculto($i) ? '' : self::numero($i->valor)) . '</td><td>' . $e(self::situacao($i)) . '</td><td>' . $e(self::acontece($i))
                        . (!empty($i->motivo) ? '<br><span class="sub">' . $e($i->motivo) . '</span>' : '') . '</td></tr>';
                }
                $partes[] = '</tbody></table>';
            }
            $r = $dados->resumo->$tipo;
            $valor = $tipo === 'L' ? 'entradas ' . self::numero($r->entradas) . ' e saídas ' . self::numero($r->saidas) : 'valor ' . self::numero($r->valor);
            $partes[] = '<p class="tp-total">Mudam de plano: ' . number_format($r->mudam, 0, ',', '.') . ' de ' . number_format($r->total, 0, ',', '.') . ' (' . $valor . ')</p>';
        }
        if (!$dados->itens) {
            $partes[] = '<p style="text-align:center; padding: 16px">Nenhum registro no plano de origem com os filtros aplicados.</p>';
        }
        $estilos = '.sub { color: #555; } .tp-tipo { background: #1e1d3f; color: #fff; padding: 4px 6px; margin: 10px 0 0; font-size: 10px; } .tp-total { font-weight: bold; margin: 4px 0 10px; }';
        return $exportacao->pdf($arquivo, $titulo, [], [], $descricao, 'landscape', ['corpo' => implode('', $partes), 'estilos' => $estilos, 'total' => count($dados->itens)]);
    }
}
