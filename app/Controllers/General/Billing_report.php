<?php

namespace App\Controllers\General;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;
use CodeIgniter\HTTP\ResponseInterface;

/**
 * Relatórios gerenciais > Relatório Gerenciador de Faturamento (TRel_NotasFiscais do desktop, permissão 033.05): as
 * notas dos filtros do desktop numa grid com os totais, o relatório em PDF (o Imprimir, agrupado e com produtos,
 * serviços, parcelas e vendedores de cada nota) e as seis planilhas do desktop. Os dados ficam na API
 * /relatorio_faturamentos, que confere a permissão e as notas que o usuário pode ver.
 */
class Billing_report extends BaseController
{
    protected $curl;

    // Colaboradores > Permissões de Acesso > Aba Venda e Faturamento > 033 - Gerenciador de faturamentos > 05 - Relatórios
    private const PERMISSAO = '033.05';

    /** Filtros e opções aceitos da tela, repassados à API. */
    private const FILTROS = ['empresa', 'data', 'de', 'ate', 'numero_de', 'numero_ate', 'ent_sai', 'tipo', 'situacao', 'transacoes', 'series', 'plano', 'centro_custo',
        'vendedor', 'cli_for', 'clifor', 'sem_compartilhadas', 'projeto', 'atividade', 'divergencia', 'filtrar_status', 'status_produtos', 'grupo', 'subgrupo', 'marca',
        'ordem', 'agrupar', 'nome_clifor', 'nome_vendedor', 'contato', 'detalhes', 'codigo_produto', 'custos'];

    private const PLANILHAS = ['geral', 'transacao', 'plano', 'transportadora', 'produtos', 'categorias'];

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
        return view('general/billing_report/index', [
            'pagetitle' => 'Relatório gerenciador de faturamento',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'styles' => [
                '/plugins/toastr/toastr.min.css',
                '/plugins/select2/css/select2.min.css',
                '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css',
            ],
            'scripts' => [
                '/plugins/datatables/jquery.dataTables.min.js',
                '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
                '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
                '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
                '/plugins/toastr/toastr.min.js',
                '/plugins/select2/js/select2.full.min.js',
                '/plugins/select2/js/i18n/pt-BR.js',
            ],
            'scripts_m' => ['/dist/js/general/billing_report/index.js'],
        ]);
    }

    /** Dados da API (relatório ou planilha) com os filtros da tela; ou a resposta de erro pronta (ResponseInterface). */
    private function daApi(string $caminho)
    {
        $query = [];
        foreach (self::FILTROS as $f) {
            $valor = trim((string) $this->request->getGet($f));
            if ($valor !== '') {
                $query[$f] = mb_substr($valor, 0, 4000);
            }
        }
        $resposta = $this->curl->request('GET', $caminho, ['http_errors' => false, 'query' => $query, 'timeout' => 600]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->descricao)) {
            $status = in_array($resposta->getStatusCode(), [403, 404, 422], true) ? $resposta->getStatusCode() : 502;
            $mensagem = strip_tags(str_replace('<br>', ' ', $dados->message ?? 'Não foi possível gerar o relatório agora.'));
            return $this->response->setStatusCode($status)->setBody($mensagem . ' Volte e tente de novo.');
        }
        return $dados;
    }

    public static function data($v): string
    {
        return $v ? date('d/m/Y', strtotime(substr((string) $v, 0, 10))) : '';
    }

    public static function mes($v): string
    {
        return $v ? substr((string) $v, 5, 2) . '/' . substr((string) $v, 0, 4) : '';
    }

    public static function moeda($v): string
    {
        return number_format((float) $v, 2, ',', '.');
    }

    public static function quantidade($v): string
    {
        $texto = number_format((float) $v, 4, ',', '.');
        return rtrim(rtrim($texto, '0'), ',');
    }

    public static function numeroNota($r): string
    {
        return trim(($r->serie_nome !== '' ? $r->serie_nome . '-' : '') . str_pad((string) $r->numero, 9, '0', STR_PAD_LEFT));
    }

    public static function cliFor($r): string
    {
        return trim(($r->clifor ? $r->clifor . ' - ' : '') . $r->clifor_nome);
    }

    /**
     * Relatório em PDF (o Imprimir do desktop) ou uma das planilhas do desktop.
     * GET general/billing_report/exportar/relatorio/pdf | exportar/{geral|transacao|plano|transportadora|produtos|categorias}/{xlsx|csv}
     */
    public function exportar($tipo = 'relatorio', $formato = 'pdf')
    {
        $tipo = strtolower((string) $tipo);
        $formato = strtolower((string) $formato);
        $valido = ($tipo === 'relatorio' && $formato === 'pdf') || (in_array($tipo, self::PLANILHAS, true) && in_array($formato, ['xlsx', 'csv'], true));
        if (!$valido) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = sem_permissao(self::PERMISSAO)) {
            return $negado;
        }
        $dados = $this->daApi($tipo === 'relatorio' ? 'relatorio_faturamentos/relatorio' : 'relatorio_faturamentos/planilha/' . $tipo);
        if ($dados instanceof ResponseInterface) {
            return $dados;
        }
        if ($tipo === 'relatorio') {
            return $this->relatorioPdf($dados);
        }
        [$linhas, $texto] = $this->linhasDaPlanilha($tipo, $dados);
        $arquivo = 'faturamentos-' . $tipo . '-' . date('Ymd-Hi');
        $descricao = $dados->descricao . ($dados->limitado ? ' · Só as primeiras ' . (count($linhas) - 1) . ' linhas: refine os filtros.' : '');
        $exportacao = new Exportacao($this->curl);
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, mb_substr($dados->titulo, 0, 31), $linhas, $descricao, $texto);
    }

    private function relatorioPdf(object $dados)
    {
        // Até 2.000 notas (600 com detalhes): o dompdf precisa de mais memória e tempo que o padrão
        ini_set('memory_limit', '1024M');
        set_time_limit(600);
        $descricao = $dados->descricao . ($dados->limitado ? ' · Só as primeiras ' . count($dados->linhas) . ' de ' . $dados->total . ' notas: refine os filtros.' : '');
        $corpo = view('general/billing_report/relatorio_pdf', ['dados' => $dados]);
        return (new Exportacao($this->curl))->pdf('relatorio-faturamentos-' . date('Ymd-Hi'), 'Relatório de faturamentos', [], [], $descricao, 'landscape', [
            'corpo' => $corpo, 'estilos' => self::ESTILOS, 'total' => count($dados->linhas),
        ]);
    }

    /** Cabeçalho e linhas de cada planilha (as colunas das planilhas do desktop) e as colunas gravadas como texto. */
    private function linhasDaPlanilha(string $tipo, object $dados): array
    {
        $o = $dados->opcoes;
        $rotuloData = $o->data === 'saida' ? 'Data saída/entrada' : 'Data emissão';
        $dataDe = fn($r) => self::data($o->data === 'saida' ? $r->saida : $r->emissao);
        switch ($tipo) {
            case 'geral':
                $linhas = [['Número NF', $rotuloData, 'Filial', 'Setor', 'Cliente/fornecedor', $o->contato === 'telefone' ? 'Telefone' : 'CPF/CNPJ', 'Transação', 'CFOP', 'Vendedor',
                    'Pedido', 'Produtos', 'Desc. produtos', 'Serviços', 'Desc. serviços', 'Outros', 'Total NF', 'Tipo recebimento']];
                foreach ($dados->linhas as $r) {
                    $linhas[] = [self::numeroNota($r), $dataDe($r), (int) $r->filial, (int) ($r->setor ?? 0), self::cliFor($r), $o->contato === 'telefone' ? $r->telefone : $r->documento,
                        $r->transacao_nome, $r->cfop, $r->vendedor_nome, (int) $r->pedido, (float) $r->produtos, (float) $r->desc_prod, (float) $r->servicos, (float) $r->desc_serv,
                        (float) $r->frete + (float) $r->outras_despesas + (float) $r->seguro + (float) $r->icms_st, (float) $r->total, (string) ($r->formas ?? '')];
                }
                return [$linhas, [1, 6, 8]];
            case 'transportadora':
                $linhas = [['Número NF', $rotuloData, 'Filial', 'Cliente/fornecedor', 'Transportadora', 'Vendedor', 'Pedido', 'Produtos', 'Serviços', 'Descontos', 'Outros', 'Total NF']];
                foreach ($dados->linhas as $r) {
                    $linhas[] = [self::numeroNota($r), $dataDe($r), (int) $r->filial, self::cliFor($r), $r->transportadora_nome, $r->vendedor_nome, (int) $r->pedido,
                        (float) $r->produtos, (float) $r->servicos, (float) $r->desc_prod + (float) $r->desc_serv,
                        (float) $r->frete + (float) $r->outras_despesas + (float) $r->seguro + (float) $r->icms_st, (float) $r->total];
                }
                return [$linhas, [1]];
            case 'transacao':
            case 'plano':
                $linhas = [[$tipo === 'plano' ? 'Plano financeiro' : 'Transação', 'Cliente/fornecedor', 'Período', 'Notas', 'Total']];
                foreach ($dados->linhas as $r) {
                    $linhas[] = [$r->grupo, self::cliFor($r), self::mes($r->mes), (int) $r->notas, (float) $r->total];
                }
                return [$linhas, [3]];
            case 'produtos':
                $linhas = [['Número NF', $rotuloData, 'Cód. cli/for', 'Cliente/fornecedor', 'Item', 'Produto', 'Descrição', 'Unid.', 'Quantidade', 'Valor unit.', 'Total',
                    'Total c/ desconto', 'Custo médio', 'Custo total', 'Projeto']];
                $quantidade = 0;
                $comDesconto = 0;
                foreach ($dados->linhas as $r) {
                    $linhas[] = [self::numeroNota($r), $dataDe($r), (int) $r->clifor, $r->clifor_nome, (int) $r->item, (int) $r->produto, $r->descricao, $r->unidade,
                        (float) $r->quantidade, (float) $r->unitario, (float) $r->total, (float) $r->total_desconto, (float) $r->custo_medio, (float) $r->custo_total,
                        $r->projeto ? $r->projeto . ' - ' . $r->projeto_nome : ''];
                    $quantidade += (float) $r->quantidade;
                    $comDesconto += (float) $r->total_desconto;
                }
                $linhas[] = ['Total', '', '', '', '', '', '', '', round($quantidade, 4), '', '', round($comDesconto, 2), '', '', ''];
                return [$linhas, [1]];
            default: // categorias
                $linhas = [['Transação', 'Cliente/fornecedor', 'Categoria do produto', 'Produto', 'Período', 'Quantidade', 'Valor total', 'Total c/ desconto']];
                foreach ($dados->linhas as $r) {
                    $linhas[] = [$r->transacao_nome, self::cliFor($r), $r->categoria_nome, trim($r->produto . ' - ' . $r->descricao), self::mes($r->mes),
                        (float) $r->quantidade, (float) $r->total, (float) $r->total_desconto];
                }
                return [$linhas, [5]];
        }
    }

    public const ESTILOS = 'table.fat{width:100%;border-collapse:collapse;margin-bottom:8px;font-size:7pt}
        table.fat th{background:#eef2f6;text-align:left;padding:3px 3px;font-size:6.5pt}table.fat td{padding:2px 3px;vertical-align:top}
        table.fat tr.fat-linha td{border-top:1px solid #d9dee5}table.fat .num{text-align:right;white-space:nowrap}table.fat tr.fat-cancelada td{color:#9ca3af}
        table.fat tr.fat-imp td{color:#4b5563;font-size:6.5pt;padding-top:0}
        table.det{width:100%;border-collapse:collapse;font-size:6.5pt;margin:1px 0 4px}table.det th{color:#3d5170;font-weight:bold;text-align:left;padding:1px 3px;border-bottom:1px solid #cfd6df}
        table.det td{padding:1px 3px;color:#374151}table.det .num{text-align:right;white-space:nowrap}
        .fat-grupo{font-weight:bold;font-size:8.5pt;margin:8px 0 3px;color:#3d5170}
        table.fat tbody.fat-bloco{page-break-inside:avoid}table.fat tr.fat-total td{border-top:1.5px solid #3d5170;font-weight:bold;padding-top:4px}
        table.fat-geral{width:100%;border-collapse:collapse;font-size:8pt;margin-top:6px}table.fat-geral td{padding:3px 4px;font-weight:bold;border-top:2px solid #3d5170}
        table.fat-geral .num{text-align:right;white-space:nowrap}table.fat tr.fat-larguras th{background:none;padding:0;height:0;font-size:0;line-height:0}table.fat.fat-segue{margin-bottom:0}table.det.det-fora{width:97%;margin:1px 0 4px 3%}';
}
