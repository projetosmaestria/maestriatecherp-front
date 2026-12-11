<?php

namespace App\Controllers\Accounting;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Contábil > Relatório razão (SAX desktop: CONTABIL/forms_relatorio/u_relRazaoContabil.pas e relatorioRazaoContabil.fr3,
 * com as correções do commit 3fe4df6d7 do desktop): o resumo por conta (saldo anterior, débitos, créditos e saldo final)
 * e o razão de cada conta, lançamento a lançamento. Só leitura: a tela consulta a API (/contabil_razao) pelo JS e a
 * exportação (XLSX com o resumo e o razão, CSV com o razão e o relatório em PDF como o do desktop, com a opção de uma
 * conta por página) sai daqui, com todas as contas e lançamentos dos filtros.
 *
 * Permissão: 166.01 (166 - Relatório Razão > Visualizar), a única do item no desktop; a API confere de novo.
 */
class Ledger extends BaseController
{
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Contábil e Escrita > Contábil > 166 - Relatório Razão > Visualizar
    private const PERMISSAO = '166.01';
    private const TELA = 'accounting/ledger';
    private const ORDENS = ['contabil' => 'Código contábil', 'reduzido' => 'Código reduzido', 'nome' => 'Nome da conta'];
    // Lançamentos por arquivo: o PDF fica pesado acima disso; planilha e CSV vão até o limite da API
    private const LIMITE_PDF = 20000;
    private const LIMITE_PLANILHA = 100000;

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
        return view('accounting/ledger/index', [
            'pagetitle' => 'Relatório razão',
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
            'scripts_m' => ['/dist/js/accounting/ledger/index.js'],
        ]);
    }

    /** Filtros da tela, já conferidos no formato; a API confere de novo (e responde 422 com a lista). */
    private function lerFiltros(): array
    {
        $g = fn($nome) => trim((string) $this->request->getGet($nome));
        $data = fn($nome) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g($nome)) ? $g($nome) : '';
        return [
            'filial'         => preg_match('/^\d+$/', $g('filial')) ? $g('filial') : '',
            'competencia'    => preg_match('/^\d{4}-\d{2}$/', $g('competencia')) ? $g('competencia') : '',
            'data_inicial'   => $data('data_inicial'),
            'data_final'     => $data('data_final'),
            'conta'          => preg_match('/^\d+$/', $g('conta')) ? $g('conta') : '',
            'conta_texto'    => mb_substr($g('conta_texto'), 0, 200),
            'contrapartidas' => $g('contrapartidas') === 'S' ? 'S' : 'N',
            'ordem'          => isset(self::ORDENS[$g('ordem')]) ? $g('ordem') : 'contabil',
            'texto'          => mb_substr($g('texto'), 0, 100),
            'separar'        => $g('separar') === 'S' ? 'S' : 'N',
        ];
    }

    private static function data($iso): string
    {
        return $iso ? implode('/', array_reverse(explode('-', substr((string) $iso, 0, 10)))) : '';
    }

    private static function valor($v): string
    {
        return number_format((float) $v, 2, ',', '.');
    }

    private static function empresaTexto($conta): string
    {
        return $conta->filial . ($conta->empresa_nome !== '' ? ' - ' . $conta->empresa_nome : '');
    }

    /**
     * Exporta o razão com os filtros da tela: todas as contas e todos os lançamentos.
     * GET accounting/ledger/exportar/{csv|xlsx|pdf}?filial=&competencia=&data_inicial=&data_final=&conta=&contrapartidas=&ordem=&texto=&separar=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = sem_permissao(self::PERMISSAO)) {
            return $negado;
        }

        $f = $this->lerFiltros();
        $resposta = $this->curl->request('GET', 'contabil_razao/completo', [
            'http_errors' => false,
            'timeout' => 600,
            'query' => array_filter([
                'filial' => $f['filial'], 'competencia' => $f['competencia'], 'data_inicial' => $f['data_inicial'], 'data_final' => $f['data_final'],
                'conta' => $f['conta'], 'contrapartidas' => $f['contrapartidas'], 'ordem' => $f['ordem'], 'texto' => $f['texto'],
            ], fn($v) => $v !== '') + ['limite' => $formato === 'pdf' ? self::LIMITE_PDF : self::LIMITE_PLANILHA],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())
                ->setBody(strip_tags(str_replace('<br>', ' ', $dados->message ?? 'Filtros inválidos.')) . ' Volte, ajuste os filtros e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar o relatório razão agora. Volte e tente novamente.');
        }

        $arquivo = 'razao-contabil-' . date('Ymd-Hi');
        $descricao = $this->descreverFiltros($f, $dados);
        $exportacao = new Exportacao($this->curl);

        if ($formato === 'pdf') {
            // Muitas contas e lançamentos: o dompdf precisa de mais memória e tempo que o padrão
            ini_set('memory_limit', '1024M');
            set_time_limit(600);
            $corpo = view('accounting/ledger/relatorio_pdf', ['dados' => $dados, 'separar' => $f['separar'] === 'S']);
            return $exportacao->pdf($arquivo, 'Razão contábil', [], [], $descricao, 'portrait', [
                'corpo' => $corpo,
                'estilos' => self::ESTILOS_PDF,
                'total' => (int) $dados->quantidade,
                'empresa' => $f['filial'] !== '' ? $this->empresa($f['filial']) : null,
            ]);
        }

        $razao = [['Empresa', 'Conta (reduzido)', 'Código contábil', 'Conta', 'Data', 'Lote', 'Lançamento', 'Competência',
            'Contrapartida (reduzido)', 'Contrapartida (código contábil)', 'Contrapartida', 'Histórico', 'Débito', 'Crédito', 'Saldo', 'D/C']];
        $resumo = [['Empresa', 'Conta (reduzido)', 'Código contábil', 'Conta', 'Natureza', 'Saldo anterior', 'D/C', 'Débitos', 'Créditos',
            'Saldo final', 'D/C', 'Lançamentos']];
        foreach ($dados->data as $c) {
            $conta = [self::empresaTexto($c), (int) $c->conta, (string) $c->cod_contabil, (string) $c->nome];
            $resumo[] = array_merge($conta, [$c->natureza === 'C' ? 'Credora' : 'Devedora', (float) $c->saldo_anterior, $c->saldo_anterior_dc,
                (float) $c->debitos, (float) $c->creditos, (float) $c->saldo_final, $c->saldo_final_dc, (int) $c->quantidade]);
            $base = 'Saldo anterior (' . ($c->base_texto ?? '') . ')';
            $razao[] = array_merge($conta, ['', '', '', '', '', '', '', $base, null, null, (float) $c->saldo_anterior, $c->saldo_anterior_dc]);
            foreach ($c->lancamentos as $l) {
                $razao[] = array_merge($conta, [self::data($l->data_lancamento), (int) $l->lote, (int) $l->numero, (string) $l->competencia,
                    (int) $l->contrapartida->codigo, (string) $l->contrapartida->cod_contabil, (string) $l->contrapartida->nome, (string) $l->historico,
                    (float) $l->debito, (float) $l->credito, (float) $l->saldo, $l->saldo_dc]);
            }
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $razao)
            : $exportacao->xlsxAbas($arquivo, 'Razão contábil', [
                'Resumo por conta' => ['linhas' => $resumo, 'texto' => [3], 'congelar' => 'E2'],
                'Razão' => ['linhas' => $razao, 'texto' => [3, 10], 'congelar' => 'E2'],
            ], $descricao);
    }

    // Layout do razão no PDF (por cima do modelo padrão includes/relatorio_pdf.php)
    private const ESTILOS_PDF = '
        .conta { margin-bottom: 10px; }
        .conta-nova-pagina { page-break-before: always; }
        table.conta-cab { width: 100%; border-collapse: collapse; background: #eef2f6; border: 1px solid #c9d3de; margin-bottom: 2px; }
        table.conta-cab td { padding: 4px 6px; vertical-align: top; }
        .conta-nome { font-size: 9pt; font-weight: bold; color: #111827; }
        table.razao { width: 100%; border-collapse: collapse; }
        table.razao th { background: #3d5170; color: #fff; font-size: 6.5pt; text-transform: uppercase; text-align: left; padding: 3px 4px; }
        table.razao td { padding: 3px 4px; border-bottom: 1px solid #e5e9ef; vertical-align: top; font-size: 7pt; }
        table.razao thead { display: table-header-group; }
        table.razao tr { page-break-inside: avoid; }
        table.razao td.v, table.razao th.v { text-align: right; white-space: nowrap; }
        table.razao tr.total td { background: #f3f6fa; font-weight: bold; border-top: 1px solid #9aa8b8; }
        .geral { margin-top: 8px; padding: 6px 8px; border: 1px solid #3d5170; background: #f3f6fa; font-weight: bold; }
    ';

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
        $partes = ['Empresa: ' . ($empresa ? $empresa->filial . ($empresa->nome !== '' ? ' - ' . $empresa->nome : '') : 'todas as liberadas')];
        $partes[] = $dados->periodo_texto ?? '';
        if ($f['conta'] !== '') {
            $conta = $dados->conta ?? null;
            $texto = $conta ? trim($conta->cod_contabil . ' ' . $conta->nome) : ($f['conta_texto'] !== '' ? $f['conta_texto'] : $f['conta']);
            $partes[] = 'Conta: ' . $texto . ($f['contrapartidas'] === 'S' ? ' (com as contrapartidas)' : '');
        }
        $partes[] = 'Ordem: ' . self::ORDENS[$f['ordem']];
        if ($f['texto'] !== '') {
            $partes[] = 'Busca: "' . $f['texto'] . '"';
        }
        $partes[] = number_format((int) $dados->total, 0, ',', '.') . ((int) $dados->total === 1 ? ' conta' : ' contas');
        $partes[] = 'Débitos ' . self::valor($dados->debitos) . ' · Créditos ' . self::valor($dados->creditos);
        if ($f['separar'] === 'S') {
            $partes[] = 'Uma conta por página';
        }
        return implode(' · ', $partes);
    }
}
