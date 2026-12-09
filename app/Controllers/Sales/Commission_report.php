<?php

namespace App\Controllers\Sales;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;
use CodeIgniter\HTTP\ResponseInterface;

/**
 * Relatórios gerenciais > Comissões (TForm_RelComis do desktop, permissão 365.01): as comissões a pagar com os filtros e
 * as opções do relatório do desktop, a grid com os totais, o relatório em PDF agrupado por vendedor (com o total de cada
 * vendedor e o geral, e os produtos e serviços de cada comissão) e a planilha. Os dados ficam na API /relatorio_comissoes,
 * que confere a permissão, as empresas liberadas e o vendedor (sem a 072.02, só as comissões do próprio usuário).
 */
class Commission_report extends BaseController
{
    protected $curl;

    // Colaboradores > Permissões de Acesso > Aba Venda e Faturamento > Relatório Gerencial > 365 - Relatório de comissões
    private const PERMISSAO = '365.01';

    /** Filtros e opções aceitos da tela, repassados à API. */
    private const FILTROS = ['empresa', 'vendedor', 'liberado', 'pago', 'atacado_varejo', 'texto', 'ordem', 'base', 'cliente', 'pedido', 'parcela', 'itens', 'pagina_vendedor',
        'cadastro_de', 'cadastro_ate', 'vencimento_de', 'vencimento_ate', 'pagamento_de', 'pagamento_ate', 'titulo_de', 'titulo_ate', 'liberacao_de', 'liberacao_ate'];

    public function __construct()
    {
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    public function index()
    {
        if ($negado = sem_permissao(self::PERMISSAO)) {
            return $negado;
        }
        return view('sales/commission_report/index', [
            'pagetitle' => 'Relatório de comissões',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'styles' => ['/plugins/toastr/toastr.min.css'],
            'scripts' => [
                '/plugins/datatables/jquery.dataTables.min.js',
                '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
                '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
                '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
                '/plugins/toastr/toastr.min.js',
            ],
            'scripts_m' => ['/dist/js/sales/commission_report/index.js'],
        ]);
    }

    /** Dados da API com os filtros da tela; ou a resposta de erro pronta (ResponseInterface). */
    private function daApi(string $caminho)
    {
        $query = [];
        foreach (self::FILTROS as $f) {
            $valor = trim((string) $this->request->getGet($f));
            if ($valor !== '') {
                $query[$f] = mb_substr($valor, 0, 200);
            }
        }
        $resposta = $this->curl->request('GET', $caminho, ['http_errors' => false, 'query' => $query, 'timeout' => 600]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->descricao)) {
            $status = in_array($resposta->getStatusCode(), [403, 404, 422], true) ? $resposta->getStatusCode() : 502;
            $mensagem = strip_tags(str_replace('<br>', ' ', $dados->message ?? 'Não foi possível gerar o relatório de comissões agora.'));
            return $this->response->setStatusCode($status)->setBody($mensagem . ' Volte e tente de novo.');
        }
        return $dados;
    }

    public static function data($v): string
    {
        return $v ? date('d/m/Y', strtotime(substr((string) $v, 0, 10))) : '';
    }

    public static function moeda($v): string
    {
        return number_format((float) $v, 2, ',', '.');
    }

    public static function quantidade($v): string
    {
        return rtrim(rtrim(number_format((float) $v, 4, ',', '.'), '0'), ',');
    }

    /**
     * Relatório em PDF ou planilha.
     * GET sales/commission_report/exportar/relatorio/pdf | exportar/planilha/{xlsx|csv}
     */
    public function exportar($tipo = 'relatorio', $formato = 'pdf')
    {
        $tipo = strtolower((string) $tipo);
        $formato = strtolower((string) $formato);
        $valido = ($tipo === 'relatorio' && $formato === 'pdf') || ($tipo === 'planilha' && in_array($formato, ['xlsx', 'csv'], true));
        if (!$valido) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = sem_permissao(self::PERMISSAO)) {
            return $negado;
        }
        $dados = $this->daApi($tipo === 'relatorio' ? 'relatorio_comissoes/relatorio' : 'relatorio_comissoes/planilha');
        if ($dados instanceof ResponseInterface) {
            return $dados;
        }
        return $tipo === 'relatorio' ? $this->relatorioPdf($dados) : $this->planilha($dados, $formato);
    }

    private function relatorioPdf(object $dados)
    {
        // Até 2.000 comissões (600 com os itens): o dompdf precisa de mais memória e tempo que o padrão
        ini_set('memory_limit', '1024M');
        set_time_limit(600);
        $descricao = $dados->descricao . ($dados->limitado ? ' · Só as primeiras ' . number_format($dados->limite, 0, ',', '.') . ' comissões: refine os filtros ou use a planilha.' : '');
        $corpo = view('sales/commission_report/relatorio_pdf', ['dados' => $dados]);
        return (new Exportacao($this->curl))->pdf('relatorio-comissoes-' . date('Ymd-Hi'), 'Relatório de comissões', [], [], $descricao, 'landscape', [
            'corpo' => $corpo, 'estilos' => self::ESTILOS, 'total' => $dados->geral->quantidade,
        ]);
    }

    private function planilha(object $dados, string $formato)
    {
        $o = $dados->opcoes;
        $cab = ['Vendedor', 'Indicação', 'Empresa', 'Cadastro', 'Vencimento', 'Faturamento', 'Emissão'];
        if ($o->pedido) $cab[] = 'Pedido';
        array_push($cab, 'Cliente', 'Localidade-UF', $o->base === 'efetiva' ? 'Base efetiva' : 'Base (venda/parcela)', '%', 'Comissão', 'Comissão paga', 'Pago em', 'Liberada', 'Liberação');
        if ($o->parcela) $cab[] = 'Parcela';
        $linhas = [$cab];
        $itens = [['Vendedor', 'Faturamento', 'Parcela', 'Tipo', 'Código', 'Descrição', 'Pedido', 'Un.', 'Quantidade', 'Unitário', 'Desconto', 'Total c/ desc.', 'Base', '%', 'Comissão']];
        foreach ($dados->linhas as $r) {
            $linha = [$r->vendedor . ' - ' . $r->vendedor_nome, $r->indicacao ? 'Sim' : 'Não', $r->filial, self::data($r->data_cadastro), self::data($r->vencimento), $r->faturamento, self::data($r->emissao)];
            if ($o->pedido) $linha[] = implode(', ', $r->pedidos ?? []);
            array_push($linha, $r->cliente, $r->cidade_uf, (float) $r->base, (float) $r->percentual, (float) $r->comissao, (float) $r->comissao_paga, self::data($r->data_pgto),
                $r->liberado ? 'Sim' : 'Não', self::data($r->data_lib));
            if ($o->parcela) $linha[] = $r->parcela;
            $linhas[] = $linha;
            foreach ($r->itens ?? [] as $i) {
                $itens[] = [$r->vendedor . ' - ' . $r->vendedor_nome, $r->faturamento, $r->parcela, $i->tipo, $i->item, (string) $i->descricao, $i->pedido ?: '', $i->unidade,
                    (float) $i->quantidade, $i->unitario === null ? '' : (float) $i->unitario, $i->desconto === null ? '' : (float) $i->desconto,
                    $i->total === null ? '' : (float) $i->total, (float) $i->base, (float) $i->percentual, (float) $i->comissao];
            }
        }
        $arquivo = 'comissoes-' . date('Ymd-Hi');
        $descricao = $dados->descricao . ($dados->limitado ? ' · Só as primeiras ' . (count($linhas) - 1) . ' comissões: refine os filtros.' : '');
        $exportacao = new Exportacao($this->curl);
        if ($formato === 'csv') {
            return $exportacao->csv($arquivo, $linhas);
        }
        $abas = ['Comissões' => ['linhas' => $linhas, 'texto' => [6], 'congelar' => 'B2']];
        if (count($itens) > 1) {
            $abas['Itens'] = ['linhas' => $itens, 'texto' => [2], 'congelar' => 'C2'];
        }
        return $exportacao->xlsxAbas($arquivo, 'Relatório de comissões', $abas, $descricao);
    }

    public const ESTILOS = 'table.com{width:100%;border-collapse:collapse;margin-bottom:2px;font-size:7pt}
        table.com th{background:#eef2f6;text-align:left;padding:3px 3px;font-size:6.5pt}table.com td{padding:2px 3px;vertical-align:top}
        table.com tr.com-linha td{border-top:1px solid #d9dee5}table.com .num{text-align:right;white-space:nowrap}table.com tr.com-devolucao td{color:#a8322a}
        table.det{width:100%;border-collapse:collapse;font-size:6.5pt;margin:0 0 4px}table.det th{color:#3d5170;font-weight:bold;text-align:left;padding:1px 3px;border-bottom:1px solid #cfd6df}
        table.det td{padding:1px 3px;color:#374151}table.det .num{text-align:right;white-space:nowrap}
        .grupo{font-weight:bold;font-size:8pt;color:#1f2937;background:#e6ecf3;padding:4px 6px;margin-top:8px}
        table.tot{width:100%;border-collapse:collapse;font-size:7pt;margin-bottom:6px}table.tot td{padding:3px;font-weight:bold;border-top:2px solid #3d5170}table.tot .num{text-align:right;white-space:nowrap}
        .quebra{page-break-before:always}';
}
