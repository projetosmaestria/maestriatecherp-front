<?php

namespace App\Controllers\Realty;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Style\Alignment;
use PhpOffice\PhpSpreadsheet\Style\Fill;

/**
 * Imobiliária > Relatórios gerenciais > Movimento de aluguel por período (SAX desktop: IMOBILIARIA/forms_relatorio/
 * u_relMovimentoAluguel.pas e relatorioMovimentoAluguel.fr3). Monta a página e as exportações: XLSX/CSV da grid, o PDF
 * do desktop (por empresa e proprietário, lançamentos de cada ordem, subtotais, "Exibir taxa" e "Total por proprietário")
 * e a planilha anual (GerarExcel). A listagem, os totais e a prévia são feitos pelo JS na API (/movimento_aluguel), que
 * confere a permissão e as empresas liberadas de novo.
 * Permissão (Aba Imobiliária > Relatórios > 457 - Gerenciais): 457.01.
 */
class Rent_movement extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    private const PERMISSAO = '457.01';
    private const TELA = 'realty/rent_movement';
    private const ORDENACOES = ['ordem', 'filial', 'imovel', 'locatario', 'proprietario', 'bruto', 'desconto', 'parcela', 'ir', 'outros', 'taxa', 'lancamentos',
        'vencimento_inicial', 'vencimento_final'];
    private const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];

        $this->context = [
            'pagetitle' => 'Movimento de aluguel por período',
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
        return redirect()->to($anterior && strpos($anterior, self::TELA) === false ? $anterior : base_url('modulos'));
    }

    public function index() {
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        $this->styles[] = '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css';
        // Filtro avançado: escolha de campos e valores com busca (select2)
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
        $this->scripts_m[] = '/dist/js/realty/rent_movement/index.js';
        return $this->tela('realty/rent_movement/index');
    }

    /**
     * Exportações com os filtros da tela (e os selecionados, quando houver):
     *   xlsx/csv — as linhas da grid, com as colunas e a ordem do usuário;
     *   pdf      — o relatório do desktop (exibir_taxa=S, total_proprietario=S);
     *   anual    — a planilha anual: os 12 meses por locação (aluguel, desconto, outros e líquido).
     * GET realty/rent_movement/exportar/{csv|xlsx|pdf|anual}?data_inicio=&data_fim=&filial=&filial_nome=&proprietario=
     *     &proprietario_nome=&locatario=&locatario_nome=&imovel=&imovel_nome=&servico=&servico_nome=&texto=&ids=&avancado=
     *     &avancado_texto=&colunas=&ordem=&direcao=&exibir_taxa=&total_proprietario=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf', 'anual'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        $f = $this->lerFiltros();
        $exportacao = new Exportacao($this->curl);
        $descricaoFiltros = $this->descreverFiltros($f);
        $base = array_filter([
            'data_inicio' => $f['data_inicio'], 'data_fim' => $f['data_fim'], 'filial' => $f['filial'], 'proprietario' => $f['proprietario'],
            'locatario' => $f['locatario'], 'imovel' => $f['imovel'], 'servico' => $f['servico'],
        ], fn($v) => $v !== '');

        if ($formato === 'anual') {
            [$status, $dados] = $this->api('GET', 'movimento_aluguel/planilha_anual', ['query' => $base]);
            if ($resposta = $this->falhou($status, $dados, 'data')) {
                return $resposta;
            }
            return $exportacao->planilha('movimento-aluguel-anual-' . (int) $dados->ano . '-' . date('Ymd-Hi'), $this->planilhaAnual($dados, $f));
        }

        $consulta = $base + array_filter(['texto' => $f['texto'], 'ids' => $f['ids'], 'avancado' => $f['avancado']], fn($v) => $v !== '');
        if ($formato === 'pdf') {
            [$status, $dados] = $this->api('GET', 'movimento_aluguel/relatorio', ['query' => $consulta]);
            if ($resposta = $this->falhou($status, $dados, 'data')) {
                return $resposta;
            }
            $corpo = view('realty/rent_movement/relatorio_pdf', [
                'linhas' => $dados->data,
                'exibirTaxa' => $this->request->getGet('exibir_taxa') === 'S',
                'totalProprietario' => $this->request->getGet('total_proprietario') === 'S',
            ]);
            return $exportacao->pdf('movimento-aluguel-' . date('Ymd-Hi'), 'Faturamento das locações por período', [], [], $descricaoFiltros, 'portrait',
                ['corpo' => $corpo, 'total' => (int) ($dados->total ?? 0)]);
        }

        $colunas = preg_match('/^[a-z0-9_,]+$/', (string) $this->request->getGet('colunas')) ? (string) $this->request->getGet('colunas') : '';
        $ordem = (string) $this->request->getGet('ordem');
        $consulta += ['colunas' => $colunas, 'offset' => 0, 'limit' => -1];
        if (in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true)) {
            $consulta['ordem'] = json_encode([['campo' => $ordem, 'ordem' => $this->request->getGet('direcao') === 'desc' ? 'desc' : 'asc']]);
        }
        [$status, $dados] = $this->api('GET', 'movimento_aluguel/', ['query' => array_filter($consulta, fn($v) => $v !== '')]);
        if ($resposta = $this->falhou($status, $dados, 'data')) {
            return $resposta;
        }
        $arquivo = 'movimento-aluguel-' . date('Ymd-Hi');
        $t = $dados->totais ?? new \stdClass();
        $descricaoFiltros .= ' · Locação: R$ ' . self::moeda($t->parcela ?? 0) . ' · I.R.: R$ ' . self::moeda($t->ir ?? 0) . ' · Outros: R$ ' . self::moeda($t->outros ?? 0);
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('movimento_aluguel', explode(',', $colunas), $dados->data, $colunasTexto, [
                'ordem'  => fn($c) => [['Ordem', fn($r) => (int) $r->ordem, false], ['Descrição da ordem', fn($r) => (string) $r->ordem_descricao, false],
                    ['Empresa', fn($r) => (int) $r->filial, false]],
                'pessoa' => fn($c) => $c->coluna === 'locatario'
                    ? [['Cód. locatário', fn($r) => (int) $r->locatario, false], [$c->rotulo, fn($r) => (string) $r->locatario_nome, false]]
                    : [['Cód. proprietário', fn($r) => (int) $r->proprietario, false], [$c->rotulo, fn($r) => (string) $r->proprietario_nome, false]],
                'imovel' => fn($c) => [['Imóvel', fn($r) => (string) $r->imovel_nome, false], ['Locação', fn($r) => (int) $r->locacao, false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Movimento de aluguel', $linhas, $descricaoFiltros, $colunasTexto, 'B2');
            }
        }
        $linhas = [['Empresa', 'Ordem', 'Descrição da ordem', 'Vencimento inicial', 'Cód. proprietário', 'Proprietário', 'Cód. locatário', 'Locatário', 'Imóvel',
            'Locação', 'Bruto', 'Desconto', 'Locação (parcela)', 'I.R.', 'Outros', 'Taxa adm.']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->filial, (int) $r->ordem, (string) $r->ordem_descricao, self::data($r->vencimento_inicial), (int) $r->proprietario,
                (string) $r->proprietario_nome, (int) $r->locatario, (string) $r->locatario_nome, (string) $r->imovel_nome, (int) $r->locacao, (float) $r->bruto,
                (float) $r->desconto, (float) $r->parcela, (float) $r->ir, (float) $r->outros, (float) $r->taxa];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Movimento de aluguel', $linhas, $descricaoFiltros, [], 'B2');
    }

    /**
     * Planilha anual (GerarExcel do desktop): empresa, data, filtros e período no alto; uma linha por locação, imóvel e
     * proprietário, com aluguel, desconto, outros e líquido de cada mês (meses alternando a cor) e o total do ano.
     */
    private function planilhaAnual($dados, array $f): Spreadsheet
    {
        $planilha = new Spreadsheet();
        $aba = $planilha->getActiveSheet();
        $aba->setTitle('Movimento ' . (int) $dados->ano);
        $ano = (int) $dados->ano;
        $aba->setCellValue('A1', 'Empresa: ' . ($f['filial'] !== '' ? ($f['filial_nome'] ?: $f['filial']) : 'todas as liberadas'));
        $aba->setCellValue('E1', 'Emitida em ' . date('d/m/Y H:i'));
        $aba->setCellValue('A2', $this->descreverFiltros($f, false));
        $aba->setCellValue('E2', 'Período: ' . self::data($dados->data_inicio) . ' a ' . self::data($dados->data_fim));
        $aba->getStyle('A1:A2')->getFont()->setBold(true);
        $fixas = ['Box/Imóvel', 'Razão social (locatário)', 'Fantasia', 'Locação', 'Proprietário'];
        $qtdFixas = count($fixas);
        foreach ($fixas as $i => $titulo) {
            $aba->setCellValue([$i + 1, 4], $titulo);
            $aba->mergeCells([$i + 1, 4, $i + 1, 5]);
        }
        $campos = ['aluguel' => 'Aluguel', 'desconto' => 'Desconto', 'outros' => 'Outros', 'liquido' => 'Líquido'];
        $coluna = $qtdFixas;
        foreach (self::MESES as $m => $nome) {
            $inicio = $coluna + 1;
            $aba->setCellValue([$inicio, 4], sprintf('%02d/%04d', $m + 1, $ano));
            $aba->mergeCells([$inicio, 4, $inicio + 3, 4]);
            foreach ($campos as $rotulo) {
                $aba->setCellValue([++$coluna, 5], $rotulo);
            }
        }
        $inicioTotal = $coluna + 1;
        $aba->setCellValue([$inicioTotal, 4], 'Total do ano');
        $aba->mergeCells([$inicioTotal, 4, $inicioTotal + 3, 4]);
        foreach ($campos as $rotulo) {
            $aba->setCellValue([++$coluna, 5], $rotulo);
        }
        $ultima = $coluna;
        $linha = 5;
        foreach ($dados->data as $r) {
            $linha++;
            $aba->setCellValue([1, $linha], (string) $r->imoveis_agrupados);
            $aba->setCellValue([2, $linha], (string) $r->locatario_nome);
            $aba->setCellValue([3, $linha], (string) $r->locatario_fantasia);
            $aba->setCellValueExplicit([4, $linha], sprintf('%03d', (int) $r->locacao), \PhpOffice\PhpSpreadsheet\Cell\DataType::TYPE_STRING);
            $aba->setCellValue([5, $linha], trim((int) $r->proprietario . ' - ' . $r->proprietario_nome, ' -'));
            $total = array_fill_keys(array_keys($campos), 0.0);
            $c = $qtdFixas;
            foreach ($r->meses as $mes) {
                foreach (array_keys($campos) as $campo) {
                    $aba->setCellValue([++$c, $linha], round((float) $mes->{$campo}, 2));
                    $total[$campo] += (float) $mes->{$campo};
                }
            }
            foreach ($total as $valor) {
                $aba->setCellValue([++$c, $linha], round($valor, 2));
            }
        }
        $ultimaLinha = max($linha, 5);
        // Totais de cada coluna
        if ($linha > 5) {
            $linha++;
            $aba->setCellValue([1, $linha], 'Total');
            for ($c = $qtdFixas + 1; $c <= $ultima; $c++) {
                $letra = \PhpOffice\PhpSpreadsheet\Cell\Coordinate::stringFromColumnIndex($c);
                $aba->setCellValue([$c, $linha], "=SUM({$letra}6:{$letra}{$ultimaLinha})");
            }
            $aba->getStyle([1, $linha, $ultima, $linha])->getFont()->setBold(true);
        }
        $fim = max($linha, 5);
        $aba->getStyle([1, 4, $ultima, 5])->getFont()->setBold(true);
        $aba->getStyle([1, 4, $ultima, 5])->getAlignment()->setHorizontal(Alignment::HORIZONTAL_CENTER)->setVertical(Alignment::VERTICAL_CENTER);
        $aba->getStyle([$qtdFixas + 1, 6, $ultima, $fim])->getNumberFormat()->setFormatCode('#,##0.00');
        // Meses alternando a cor, como o desktop
        foreach (range(0, 12) as $m) {
            $c1 = $qtdFixas + 1 + $m * 4;
            $cor = $m === 12 ? 'FFF2CC' : ($m % 2 === 0 ? 'CDF0FF' : 'E0E0E0');
            $aba->getStyle([$c1, 4, $c1 + 3, $fim])->getFill()->setFillType(Fill::FILL_SOLID)->getStartColor()->setRGB($cor);
        }
        $aba->getColumnDimension('A')->setWidth(22);
        $aba->getColumnDimension('B')->setWidth(42);
        $aba->getColumnDimension('C')->setWidth(22);
        $aba->getColumnDimension('D')->setWidth(9);
        $aba->getColumnDimension('E')->setWidth(36);
        for ($c = $qtdFixas + 1; $c <= $ultima; $c++) {
            $aba->getColumnDimensionByColumn($c)->setWidth(13);
        }
        $aba->freezePane('F6');
        return $planilha;
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }

    /** Chamada à API: [status, corpo decodificado]. */
    private function api(string $metodo, string $caminho, array $opcoes = []): array
    {
        $resposta = $this->curl->request($metodo, $caminho, ['http_errors' => false, 'timeout' => $opcoes['timeout'] ?? 300] + $opcoes);
        return [$resposta->getStatusCode(), json_decode((string) $resposta->getBody())];
    }

    /** Resposta de erro da exportação (422 com a mensagem da API; demais, 502), ou null se a API respondeu bem. */
    private function falhou(int $status, $dados, string $campo)
    {
        if ($status === 422) {
            return $this->texto(422, strip_tags($dados->message ?? 'Filtro inválido.') . ' Volte, ajuste os filtros e exporte de novo.');
        }
        if ($status !== 200 || !isset($dados->{$campo})) {
            return $this->texto(502, 'Não foi possível gerar a exportação do movimento de aluguel agora. Volte e tente novamente.');
        }
        return null;
    }

    private function texto(int $status, string $mensagem)
    {
        return $this->response->setStatusCode($status)->setContentType('text/plain; charset=utf-8')->setBody($mensagem);
    }

    /** Filtros da listagem vindos na URL (exportação). */
    private function lerFiltros(): array
    {
        $numero = fn($k) => (int) $this->request->getGet($k) > 0 ? (string) (int) $this->request->getGet($k) : '';
        $texto = fn($k) => trim((string) $this->request->getGet($k));
        $data = fn($k) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $texto($k)) ? $texto($k) : '';
        $ids = implode(',', array_filter(explode(',', $texto('ids')), fn($v) => preg_match('/^\d+-\d+-\d+-\d+$/', $v)));
        return [
            'data_inicio' => $data('data_inicio'), 'data_fim' => $data('data_fim'),
            'filial' => $numero('filial'), 'filial_nome' => $texto('filial_nome'),
            'proprietario' => $numero('proprietario'), 'proprietario_nome' => $texto('proprietario_nome'),
            'locatario' => $numero('locatario'), 'locatario_nome' => $texto('locatario_nome'),
            'imovel' => $numero('imovel'), 'imovel_nome' => $texto('imovel_nome'),
            'servico' => $numero('servico'), 'servico_nome' => $texto('servico_nome'),
            'texto' => $texto('texto'), 'ids' => $ids,
            'avancado' => $texto('avancado'), 'avancado_texto' => $texto('avancado_texto'),
        ];
    }

    private function descreverFiltros(array $f, bool $comPeriodo = true): string
    {
        $partes = [];
        $limitar = fn($t) => mb_strimwidth($t, 0, 80, '…');
        if ($comPeriodo) {
            $partes[] = 'Vencimento inicial da ordem: ' . self::data($f['data_inicio']) . ' a ' . self::data($f['data_fim']);
            $partes[] = 'Empresa: ' . ($f['filial'] !== '' ? ($f['filial_nome'] !== '' ? $limitar($f['filial_nome']) : $f['filial']) : 'todas as liberadas');
        }
        foreach (['proprietario' => 'Proprietário', 'locatario' => 'Locatário', 'imovel' => 'Imóvel', 'servico' => 'Serviço'] as $campo => $rotulo) {
            if ($f[$campo] !== '') $partes[] = $rotulo . ': ' . ($f[$campo . '_nome'] !== '' ? $limitar($f[$campo . '_nome']) : $f[$campo]);
        }
        if ($comPeriodo) {
            if ($f['texto'] !== '') $partes[] = 'Busca: "' . $f['texto'] . '"';
            if ($f['ids'] !== '') $partes[] = 'Só os selecionados (' . count(explode(',', $f['ids'])) . ')';
            if ($f['avancado'] !== '') $partes[] = 'Filtro avançado: ' . mb_strimwidth($f['avancado_texto'] !== '' ? $f['avancado_texto'] : 'sim', 0, 400, '…');
        }
        return $partes ? implode(' · ', $partes) : 'Sem outros filtros';
    }

    public static function data($d): string
    {
        return $d && substr((string) $d, 0, 4) > '1900' ? date('d/m/Y', strtotime(substr((string) $d, 0, 10))) : '';
    }

    public static function moeda($v): string
    {
        return number_format((float) $v, 2, ',', '.');
    }
}
