<?php

namespace App\Controllers\Accounting;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Contábil e Escrita > Relatórios gerenciais > Movimentação de produtos do inventário (SAX desktop:
 * CONTABIL/RelMov_Inventario.pas): para cada produto, a quantidade do último inventário encerrado da empresa antes da
 * data, as notas fiscais do período que contam para o inventário e o saldo. Só leitura: a grid consulta a API
 * (/contabil_movimento_inventario) pelo JS e a exportação (XLSX, CSV e o relatório em PDF) sai daqui, com todos os
 * produtos dos filtros e as notas de cada um.
 *
 * Permissão: 096.05 (Relatórios de Inventários), como a Posição do estoque inventariado (o desktop não pedia nenhuma).
 */
class Inventory_movement extends BaseController
{
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Contábil e Escrita > Escrita Fiscal > 096 - Inventários > 05 - Relatórios
    private const PERMISSAO = '096.05';
    private const TELA = 'accounting/inventory_movement';
    private const UNIDADES = ['entrada' => 'Padrão de entrada', 'saida' => 'Padrão de saída'];
    private const SITUACOES = ['todas' => 'Todas', 'negativo' => 'Negativo', 'positivo' => 'Positivo'];
    private const ORDENS = ['descricao', 'codigo', 'saldo'];
    // Notas que o PDF detalha; acima disso ele sai resumido por produto (o Dompdf não comporta milhares de linhas)
    private const LIMITE_NOTAS_PDF = 1500;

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
            return redirect()->to($anterior && strpos($anterior, self::TELA) === false ? $anterior : base_url('accounting/inventories'));
        }
        return view('accounting/inventory_movement/index', [
            'pagetitle' => 'Movimentação de produtos do inventário',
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
            'scripts_m' => ['/dist/js/accounting/inventory_movement/index.js'],
        ]);
    }

    /** Filtros da tela (os mesmos da grid), já conferidos; a API confere de novo. */
    private function lerFiltros(): array
    {
        $g = fn($nome) => trim((string) $this->request->getGet($nome));
        $tipos = array_values(array_filter(explode(',', $g('tipos')), fn($t) => preg_match('/^\d{1,2}$/', $t)));
        return [
            'filial'        => preg_match('/^\d+$/', $g('filial')) ? $g('filial') : '',
            'data'          => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g('data')) ? $g('data') : '',
            'produto'       => preg_match('/^\d+$/', $g('produto')) ? $g('produto') : '',
            'produto_texto' => mb_substr($g('produto_texto'), 0, 200),
            'tipos'         => implode(',', $tipos),
            'tipos_texto'   => mb_substr($g('tipos_texto'), 0, 400),
            'unidade'       => isset(self::UNIDADES[$g('unidade')]) ? $g('unidade') : 'entrada',
            'situacao'      => isset(self::SITUACOES[$g('situacao')]) ? $g('situacao') : 'todas',
            'sem_movimento' => $g('sem_movimento') === 'S' ? 'S' : 'N',
            'texto'         => mb_substr($g('texto'), 0, 200),
        ];
    }

    private static function data($iso): string
    {
        return $iso ? implode('/', array_reverse(explode('-', substr((string) $iso, 0, 10)))) : '';
    }

    private static function quantidade($valor, int $casas): string
    {
        return number_format((float) $valor, $casas, ',', '.');
    }

    private static function moeda($valor): string
    {
        return $valor === null ? '' : number_format((float) $valor, 2, ',', '.');
    }

    /** Documento da nota como na tela: "NF 1021 · série NF". */
    private static function documento(object $m): string
    {
        return 'NF ' . $m->numero_nf . ($m->serie !== '' ? ' · série ' . $m->serie : '');
    }

    /**
     * Exporta a movimentação com os filtros e a ordem da tela: todos os produtos e as notas de cada um.
     * GET accounting/inventory_movement/exportar/{csv|xlsx|pdf}?filial=&data=&produto=&tipos=&unidade=&situacao=&sem_movimento=&texto=&ordem=&direcao=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = sem_permissao(self::PERMISSAO, 'accounting/inventories')) {
            return $negado;
        }

        $f = $this->lerFiltros();
        $ordem = in_array($this->request->getGet('ordem'), self::ORDENS, true) ? $this->request->getGet('ordem') : 'descricao';
        $direcao = $this->request->getGet('direcao') === 'desc' ? 'desc' : 'asc';
        $resposta = $this->curl->request('GET', 'contabil_movimento_inventario/', [
            'http_errors' => false,
            'timeout' => 600,
            'query' => array_filter([
                'filial' => $f['filial'], 'data' => $f['data'], 'produto' => $f['produto'], 'tipos' => $f['tipos'], 'unidade' => $f['unidade'],
                'situacao' => $f['situacao'], 'sem_movimento' => $f['sem_movimento'], 'texto' => $f['texto'],
            ], fn($v) => $v !== '') + ['limit' => 0, 'com_notas' => 1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]])],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())
                ->setBody(strip_tags(str_replace('<br>', ' ', $dados->message ?? 'Filtros inválidos.')) . ' Volte, ajuste os filtros e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a movimentação de produtos do inventário agora. Volte e tente novamente.');
        }

        $casas = (int) ($dados->casas ?? 2);
        $arquivo = 'movimentacao-produtos-inventario-' . date('Ymd-Hi');
        $descricao = $this->descreverFiltros($f, $dados);
        $exportacao = new Exportacao($this->curl);

        if ($formato === 'pdf') {
            // Muitos produtos e notas: o dompdf precisa de mais memória e tempo que o padrão
            ini_set('memory_limit', '1024M');
            set_time_limit(600);
            return $exportacao->pdf($arquivo, 'Movimentação de produtos do inventário', [], [], $descricao, 'landscape', [
                'empresa' => $this->empresa($f['filial']),
                'corpo' => $this->corpoPdf($dados->data, $casas),
                'estilos' => '.lista tr.produto td { font-weight: bold; background: #e2e8f0; } .lista tr.produto small { font-weight: normal; }
                    .lista tr.saldo td { font-weight: bold; background: #f8fafc; } .lista .neg { color: #b91c1c; } .aviso { margin: 6px 0; color: #92400e; }',
                'total' => count($dados->data),
            ]);
        }

        $linhas = [['Código', 'Cód. de barras', 'Referência', 'Descrição do produto', 'Tipo do produto', 'Unidade', 'No inventário',
            'Data', 'Nota', 'Série', 'Transação', 'E/S', 'Cliente ou fornecedor', 'Setor', 'CFOP', 'Responsável', 'Quantidade', 'Custo fiscal', 'Saldo']];
        foreach ($dados->data as $r) {
            $produto = [(int) $r->produto, (string) $r->num_fabricante, (string) $r->num_original, (string) $r->descricao, (string) $r->tipo_nome,
                (string) $r->unidade, round((float) $r->qtde_inventario, $casas)];
            if (empty($r->movimentos)) {
                $linhas[] = array_merge($produto, ['', '', '', '', '', '', '', '', '', 0.0, '', (float) $r->saldo]);
                continue;
            }
            foreach ($r->movimentos as $m) {
                $linhas[] = array_merge($produto, [
                    self::data($m->data), (int) $m->numero_nf, (string) $m->serie, $m->transacao . ' - ' . $m->transacao_nome, (string) $m->ent_sai,
                    (string) $m->cli_for, $m->setor . ($m->setor_nome !== '' ? ' - ' . $m->setor_nome : ''), (string) $m->cfop, (string) $m->responsavel,
                    round((float) $m->quantidade, $casas), $m->custo_fiscal === null ? '' : round((float) $m->custo_fiscal, 2), (float) $m->saldo,
                ]);
            }
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Movimentação', $linhas, $descricao, [2, 3, 15], 'E2');
    }

    /**
     * Relatório em PDF como o do desktop: por produto, a linha do inventário, as notas e o saldo final, em tabelas de até
     * 100 linhas (o Dompdf consome muita memória numa tabela única). Acima de LIMITE_NOTAS_PDF notas, sai resumido (uma
     * linha por produto) com o aviso para exportar a planilha ou filtrar um produto.
     */
    private function corpoPdf(array $produtos, int $casas): string
    {
        if (!$produtos) {
            return '<p style="text-align:center; padding: 16px">Nenhum produto encontrado com os filtros aplicados.</p>';
        }
        $q = fn($v) => esc(self::quantidade($v, $casas));
        $neg = fn($v) => (float) $v < 0 ? ' neg' : '';
        $totalNotas = array_sum(array_map(fn($p) => count($p->movimentos ?? []), $produtos));
        $resumido = $totalNotas > self::LIMITE_NOTAS_PDF;
        $cabecalho = $resumido
            ? '<tr><th style="width:8%">Código</th><th style="width:44%">Produto</th><th style="width:6%">Unid.</th><th class="num" style="width:9%">No inventário</th>'
                . '<th class="num" style="width:9%">Entradas</th><th class="num" style="width:9%">Saídas</th><th class="num" style="width:9%">Saldo</th><th class="num" style="width:6%">Notas</th></tr>'
            : '<tr><th style="width:8%">Data</th><th style="width:13%">Nota</th><th style="width:22%">Transação</th><th style="width:4%">E/S</th>'
                . '<th style="width:26%">Cliente ou fornecedor</th><th style="width:9%">Setor</th><th class="num" style="width:6%">Quantidade</th>'
                . '<th class="num" style="width:6%">Custo fiscal</th><th class="num" style="width:6%">Saldo</th></tr>';
        $linhas = [];
        foreach ($produtos as $p) {
            if ($resumido) {
                $linhas[] = '<tr><td>' . (int) $p->produto . '</td><td>' . esc($p->descricao) . '</td><td>' . esc($p->unidade) . '</td><td class="num">' . $q($p->qtde_inventario)
                    . '</td><td class="num">' . $q($p->entradas) . '</td><td class="num">' . $q($p->saidas) . '</td><td class="num' . $neg($p->saldo) . '">' . $q($p->saldo)
                    . '</td><td class="num">' . (int) $p->notas . '</td></tr>';
                continue;
            }
            $linhas[] = '<tr class="produto"><td colspan="9">' . esc($p->produto . ' - ' . $p->descricao) . ($p->unidade !== '' ? ' <small>(' . esc($p->unidade) . ')</small>' : '') . '</td></tr>';
            $linhas[] = '<tr class="saldo"><td colspan="7">No inventário</td><td class="num">' . esc(self::moeda($p->custo_inventario ?: null)) . '</td><td class="num">' . $q($p->qtde_inventario) . '</td></tr>';
            foreach ($p->movimentos ?? [] as $m) {
                $linhas[] = '<tr><td>' . esc(self::data($m->data)) . '</td><td>' . esc(self::documento($m)) . '</td><td>' . esc($m->transacao_nome) . '</td><td>' . esc($m->ent_sai)
                    . '</td><td>' . esc($m->cli_for) . '</td><td>' . esc($m->setor_nome !== '' ? $m->setor_nome : (string) $m->setor) . '</td><td class="num' . $neg($m->quantidade) . '">'
                    . $q($m->quantidade) . '</td><td class="num">' . esc(self::moeda($m->custo_fiscal)) . '</td><td class="num' . $neg($m->saldo) . '">' . $q($m->saldo) . '</td></tr>';
            }
            $linhas[] = '<tr class="saldo"><td colspan="8">Saldo · entradas ' . $q($p->entradas) . ' · saídas ' . $q($p->saidas) . ' · ' . (int) $p->notas . ' nota(s)</td><td class="num'
                . $neg($p->saldo) . '">' . $q($p->saldo) . '</td></tr>';
        }
        $html = $resumido
            ? '<p class="aviso">Relatório resumido: os filtros trazem ' . number_format($totalNotas, 0, ',', '.') . ' notas (o PDF mostra as notas até '
                . number_format(self::LIMITE_NOTAS_PDF, 0, ',', '.') . '). Para ver as notas, exporte a planilha (XLSX ou CSV) ou escolha um produto ou menos tipos.</p>'
            : '';
        foreach (array_chunk($linhas, 100) as $bloco) {
            $html .= '<table class="lista"><thead>' . $cabecalho . '</thead><tbody>' . implode('', $bloco) . '</tbody></table>';
        }
        return $html;
    }

    /** Empresa escolhida, para o cabeçalho do PDF (no lugar da primeira ativa); null usa o padrão. */
    private function empresa($filial)
    {
        $resposta = $this->curl->request('GET', 'empresa/' . (int) $filial, ['http_errors' => false]);
        $empresa = json_decode((string) $resposta->getBody());
        return $resposta->getStatusCode() === 200 && isset($empresa->codigo) ? $empresa : null;
    }

    private function descreverFiltros(array $f, object $dados): string
    {
        $empresa = $dados->empresa ?? null;
        $partes = ['Empresa: ' . ($empresa ? $empresa->filial . ($empresa->nome !== '' ? ' - ' . $empresa->nome : '') : $f['filial'])];
        $partes[] = 'Movimentos até ' . self::data($f['data']);
        $partes[] = !empty($dados->inventario)
            ? 'Inventário base: ' . $dados->inventario->codigo . ' (encerrado em ' . self::data($dados->inventario->data_final) . ')'
            : 'Sem inventário encerrado anterior à data';
        $partes[] = 'Período: ' . ($dados->periodo_texto ?? '');
        $partes[] = 'Quantidades no ' . mb_strtolower(self::UNIDADES[$f['unidade']]);
        if ($f['produto'] !== '') {
            $partes[] = 'Produto: ' . ($f['produto_texto'] !== '' ? $f['produto_texto'] : $f['produto']);
        } elseif ($f['tipos_texto'] !== '') {
            $partes[] = 'Tipos: ' . $f['tipos_texto'];
        }
        if ($f['situacao'] !== 'todas') {
            $partes[] = 'Saldo: ' . self::SITUACOES[$f['situacao']];
        }
        $partes[] = $f['sem_movimento'] === 'S' ? 'Com os produtos sem movimento' : 'Só produtos com inventário ou nota';
        if ($f['texto'] !== '') {
            $partes[] = 'Busca: "' . $f['texto'] . '"';
        }
        return implode(' · ', $partes);
    }
}
