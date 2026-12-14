<?php

namespace App\Controllers\Accounting;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Contábil e Escrita > Relatórios gerenciais > Apuração do PIS/PASEP e da COFINS (SAX desktop:
 * CONTABIL/ApuracaoPisPasep.pas, menus "Apuração PIS/PASEP" e "Apuração COFINS"): base e valor dos dois impostos nos
 * itens das notas do período, agrupados por CST ou por CFOP. Só leitura: a tela consulta a API
 * (/contabil_apuracao_pis_cofins) pelo JS e a exportação sai daqui, com todos os itens dos filtros: XLSX com as abas
 * Resumo e Itens, CSV dos itens (as colunas do Excel do desktop) e o relatório em PDF com os itens por grupo,
 * os subtotais e o total geral.
 *
 * Permissão: 1051.01 (Apuração de PIS/COFINS > Acessar), código do Maestria ERP (o desktop não conferia permissão).
 */
class Pis_cofins_assessment extends BaseController
{
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Contábil e Escrita > Escrita Fiscal > Relatórios > 1051 - Apuração de PIS/COFINS > 01 - Acessar
    private const PERMISSAO = '1051.01';
    private const TELA = 'accounting/pis_cofins_assessment';
    private const TIPOS = ['S' => 'Saídas', 'E' => 'Entradas'];
    private const AGRUPAMENTOS = ['cst' => 'CST', 'cfop' => 'CFOP'];
    private const POR_PAGINA = 500;
    // Itens no PDF: acima disso o relatório sai só com o resumo (o Dompdf não comporta dezenas de milhares de linhas)
    private const MAX_ITENS_PDF = 3000;

    public function __construct()
    {
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    public function index()
    {
        if (!has_permission(self::PERMISSAO)) {
            session()->setFlashdata('error_permissao', aviso_permissao(self::PERMISSAO));
            $anterior = url_anterior();
            return redirect()->to($anterior && strpos($anterior, self::TELA) === false ? $anterior : base_url('modulos'));
        }
        return view('accounting/pis_cofins_assessment/index', [
            'pagetitle' => 'Apuração do PIS/PASEP e da COFINS',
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
            'scripts_m' => ['/dist/js/accounting/pis_cofins_assessment/index.js'],
        ]);
    }

    private static function data($iso): string
    {
        return $iso ? implode('/', array_reverse(explode('-', substr((string) $iso, 0, 10)))) : '';
    }

    private static function valor($v, int $casas = 2): string
    {
        return number_format((float) $v, $casas, ',', '.');
    }

    private static function aliquota($v): string
    {
        return $v === null ? 'várias' : rtrim(rtrim(number_format((float) $v, 4, ',', '.'), '0'), ',') . '%';
    }

    /** Nome do grupo como aparece na tela: "CST 01" (ou "PIS 01 · COFINS 50") ou "CFOP 5.102". */
    private static function nomeGrupo(object $g, string $agrupar): string
    {
        if ($agrupar === 'cfop') {
            return 'CFOP ' . ($g->cfop !== '' ? $g->cfop : '(sem CFOP)');
        }
        $pis = $g->cst_pis !== '' ? $g->cst_pis : '—';
        $cofins = $g->cst_cofins !== '' ? $g->cst_cofins : '—';
        return $pis === $cofins ? 'CST ' . $pis : 'PIS ' . $pis . ' · COFINS ' . $cofins;
    }

    private function filtros(): array
    {
        $g = fn($nome) => trim((string) $this->request->getGet($nome));
        $data = fn($v) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $v) ? $v : '';
        $pares = fn($v) => implode(',', array_filter(explode(',', $v), fn($p) => preg_match('/^\d{1,4}\/\d{1,6}$/', trim($p))));
        return [
            'filial' => preg_match('/^\d+$/', $g('filial')) ? $g('filial') : '',
            'inicio' => $data($g('inicio')),
            'fim' => $data($g('fim')),
            'tipo' => isset(self::TIPOS[$g('tipo')]) ? $g('tipo') : 'S',
            'agrupar' => isset(self::AGRUPAMENTOS[$g('agrupar')]) ? $g('agrupar') : 'cst',
            'transacoes' => $pares($g('transacoes')),
            'series' => $pares($g('series')),
        ];
    }

    /** GET na API; devolve [status, corpo]. */
    private function consultar(string $url, array $query): array
    {
        $resposta = $this->curl->request('GET', $url, ['http_errors' => false, 'timeout' => 600, 'query' => $query]);
        return [$resposta->getStatusCode(), json_decode((string) $resposta->getBody())];
    }

    /**
     * Exporta a apuração com os filtros da tela e todos os itens.
     * GET accounting/pis_cofins_assessment/exportar/{csv|xlsx|pdf}?filial=&inicio=&fim=&tipo=&agrupar=&transacoes=&series=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = sem_permissao(self::PERMISSAO, 'modulos')) {
            return $negado;
        }

        $filtros = $this->filtros();
        $query = array_filter($filtros, fn($v) => $v !== '');
        [$status, $resumo] = $this->consultar('contabil_apuracao_pis_cofins/', $query);
        if (in_array($status, [403, 422], true)) {
            return $this->response->setStatusCode($status)
                ->setBody(strip_tags(str_replace('<br>', ' ', $resumo->message ?? 'Filtros inválidos.')) . ' Volte, ajuste os filtros e exporte de novo.');
        }
        if ($status !== 200 || !isset($resumo->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a apuração do PIS/PASEP e da COFINS agora. Volte e tente novamente.');
        }

        // Itens: todos (página a página), salvo no PDF grande, que sai só com o resumo
        $itens = [];
        $comItens = $formato !== 'pdf' || (int) $resumo->totais->itens <= self::MAX_ITENS_PDF;
        for ($offset = 0; $comItens; $offset += self::POR_PAGINA) {
            [$status, $pagina] = $this->consultar('contabil_apuracao_pis_cofins/itens', $query + ['offset' => $offset, 'limit' => self::POR_PAGINA]);
            if ($status !== 200 || !isset($pagina->data)) {
                return $this->response->setStatusCode(502)->setBody('Não foi possível ler os itens da apuração agora. Volte e tente novamente.');
            }
            array_push($itens, ...$pagina->data);
            if (count($pagina->data) < self::POR_PAGINA || count($itens) >= (int) $pagina->total) {
                break;
            }
        }

        $arquivo = 'apuracao-pis-cofins-' . date('Ymd-Hi');
        $titulo = 'Apuração do PIS/PASEP e da COFINS';
        $descricao = $this->descreverFiltros($resumo, $filtros);
        $exportacao = new Exportacao($this->curl);

        if ($formato === 'pdf') {
            // O Dompdf consome muita memória nas tabelas de itens (como Inventory_position e Journal)
            ini_set('memory_limit', '1024M');
            $corpo = view('accounting/pis_cofins_assessment/relatorio_pdf', [
                'resumo' => $resumo,
                'itens' => $itens,
                'comItens' => $comItens,
                'maxItens' => self::MAX_ITENS_PDF,
                'grupo' => fn($g) => self::nomeGrupo($g, $filtros['agrupar']),
                'chaveItem' => fn($i) => (string) $i->grupo,
                'valor' => fn($v, $c = 2) => self::valor($v, $c),
                'aliquota' => fn($v) => self::aliquota($v),
                'data' => fn($v) => self::data($v),
            ]);
            return $exportacao->pdf($arquivo, $titulo, [], [], $descricao, 'landscape', [
                'empresa' => $filtros['filial'] ? $this->empresa($filtros['filial']) : null,
                'total' => (int) $resumo->totais->itens,
                'corpo' => $corpo,
                'estilos' => 'table.itens td { padding-top: 2px; padding-bottom: 2px; } table.itens td .sub { margin-top: 0; }'
                    . ' h3.grupo { font-size: 10px; margin: 12px 0 4px; } h3.grupo small { font-weight: normal; color: #555; }'
                    . ' tr.subtotal td { font-weight: bold; border-top: 1px solid #999; } h2.secao { font-size: 11px; margin: 16px 0 6px; }'
                    . ' table.lista td.direita, table.lista th.direita { text-align: right; } .aviso { color: #8a5a00; margin: 6px 0; }',
            ]);
        }

        // Itens, como o Excel do desktop (os dois impostos lado a lado)
        $linhasItens = [[
            'Empresa', 'Data de emissão', 'Data de entrada', 'Modelo', 'Número NF', 'Série', 'Cliente / fornecedor', 'Total da NF',
            'Total dos produtos', 'Chave NF-e', 'Produto', 'Descrição', 'NCM', 'CFOP', 'CST PIS', 'CST COFINS', 'Total do item',
            'Base PIS', 'Alíquota PIS', 'Valor PIS', 'Base COFINS', 'Alíquota COFINS', 'Valor COFINS', 'Sem impostos gravados',
        ]];
        foreach ($itens as $i) {
            $linhasItens[] = [
                (int) $i->filial, self::data($i->emissao), self::data($i->data), (string) $i->modelo, (string) $i->numero, (string) $i->serie,
                (string) $i->pessoa, (float) $i->total_nf, (float) $i->total_produtos, (string) $i->chave_nfe, (int) $i->produto,
                (string) $i->descricao, (string) $i->ncm, (string) $i->cfop, (string) $i->cst_pis, (string) $i->cst_cofins,
                (float) $i->total, (float) $i->base_pis, (float) $i->aliq_pis, (float) $i->valor_pis, (float) $i->base_cofins,
                (float) $i->aliq_cofins, (float) $i->valor_cofins, $i->sem_tributos ? 'Sim' : '',
            ];
        }
        $t = $resumo->totais;
        $linhasItens[] = ['Total geral', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', (float) $t->total,
            (float) $t->base_pis, '', (float) $t->valor_pis, (float) $t->base_cofins, '', (float) $t->valor_cofins, ''];

        if ($formato === 'csv') {
            return $exportacao->csv($arquivo, $linhasItens);
        }

        $agrupar = $filtros['agrupar'];
        $linhasResumo = [[self::AGRUPAMENTOS[$agrupar], 'Descrição', 'Notas', 'Itens', 'Total dos itens', 'Base PIS', 'Alíquota PIS',
            'Valor PIS', 'Base COFINS', 'Alíquota COFINS', 'Valor COFINS', 'Itens sem impostos gravados']];
        foreach ($resumo->data as $g) {
            $linhasResumo[] = [self::nomeGrupo($g, $agrupar), (string) $g->descricao, (int) $g->notas, (int) $g->itens, (float) $g->total,
                (float) $g->base_pis, $g->aliq_pis === null ? 'várias' : (float) $g->aliq_pis, (float) $g->valor_pis, (float) $g->base_cofins,
                $g->aliq_cofins === null ? 'várias' : (float) $g->aliq_cofins, (float) $g->valor_cofins, (int) $g->sem_tributos];
        }
        $linhasResumo[] = ['Total geral', '', (int) $t->notas, (int) $t->itens, (float) $t->total, (float) $t->base_pis, '',
            (float) $t->valor_pis, (float) $t->base_cofins, '', (float) $t->valor_cofins, (int) $t->sem_tributos];

        return $exportacao->xlsxAbas($arquivo, $titulo, [
            'Resumo' => ['linhas' => $linhasResumo, 'texto' => [0], 'congelar' => 'B2'],
            'Itens' => ['linhas' => $linhasItens, 'texto' => [3, 4, 5, 9, 12, 13, 14, 15], 'congelar' => 'F2'],
        ], $descricao);
    }

    /** Empresa escolhida, para o cabeçalho do PDF (no lugar da primeira ativa); null usa o padrão. */
    private function empresa($filial)
    {
        $resposta = $this->curl->request('GET', 'empresa/' . (int) $filial, ['http_errors' => false]);
        $empresa = json_decode((string) $resposta->getBody());
        return $resposta->getStatusCode() === 200 && isset($empresa->codigo) ? $empresa : null;
    }

    private function descreverFiltros(object $d, array $f): string
    {
        $partes = ['Empresa: ' . $d->empresa_texto];
        $partes[] = 'Período: ' . $d->periodo_texto . ' (' . $d->data_texto . ')';
        $partes[] = $d->tipo_nome;
        $partes[] = 'Agrupado por ' . $d->agrupar_nome;
        if ($f['transacoes'] !== '') {
            $partes[] = 'Transações: ' . str_replace(',', ', ', $f['transacoes']);
        }
        if ($f['series'] !== '') {
            $partes[] = 'Séries: ' . str_replace(',', ', ', $f['series']);
        }
        return implode(' · ', $partes);
    }
}
