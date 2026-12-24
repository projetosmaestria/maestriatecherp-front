<?php

namespace App\Controllers\Accounting;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Contábil > Balanço patrimonial (o desktop não tem; decisões em
 * ../api/docs/contabil/balanco_dre_encerramento/01_levantamento.md): ativo, passivo e patrimônio líquido no fim do mês,
 * ao lado do fim do exercício anterior. Só leitura: a tela consulta a API (/contabil_balanco) pelo JS e a exportação
 * (PDF, XLSX e CSV) sai daqui.
 *
 * Permissão: 167.04 (167 - Relatório Balancete > Balanço patrimonial); a API confere de novo.
 */
class Balance_sheet extends BaseController
{
    protected $curl;

    private const PERMISSAO = '167.04';
    private const TELA = 'accounting/balance_sheet';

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
        return view('accounting/balance_sheet/index', [
            'pagetitle' => 'Balanço patrimonial',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'styles' => ['/plugins/toastr/toastr.min.css'],
            'scripts' => ['/plugins/toastr/toastr.min.js'],
            'scripts_m' => ['/dist/js/accounting/balance_sheet/index.js'],
        ]);
    }

    /**
     * Exporta o balanço com os filtros da tela.
     * GET accounting/balance_sheet/exportar/{csv|xlsx|pdf}?filial=&exercicio=&mes=&nivel=&zeradas=&comparar=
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

        $g = fn($nome) => trim((string) $this->request->getGet($nome));
        $numero = fn($nome) => preg_match('/^\d{1,9}$/', $g($nome)) ? $g($nome) : '';
        $comparar = $g('comparar') !== 'N';
        $resposta = $this->curl->request('GET', 'contabil_balanco', [
            'http_errors' => false,
            'timeout' => 300,
            'query' => array_filter([
                'filial' => $numero('filial'), 'exercicio' => $numero('exercicio'), 'mes' => $numero('mes'),
                'nivel' => $numero('nivel'), 'zeradas' => $g('zeradas') === 'S' ? 'S' : 'N',
            ], fn($v) => $v !== ''),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())
                ->setBody(strip_tags(str_replace('<br>', ' ', $dados->message ?? 'Filtros inválidos.')) . ' Volte, ajuste os filtros e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->secoes)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar o balanço agora. Volte e tente novamente.');
        }

        $arquivo = sprintf('balanco-patrimonial-%04d-%02d-', $dados->exercicio, $dados->mes) . date('Ymd-Hi');
        $titulo = 'Balanço patrimonial';
        $empresa = $dados->empresa->filial . ($dados->empresa->nome !== '' ? ' - ' . $dados->empresa->nome : '');
        $descricao = implode(' · ', array_filter([
            'Empresa: ' . $empresa,
            'Posição em ' . $dados->atual->data . ($dados->atual->provisorio ? ' (provisório)' : ''),
            $comparar ? 'Comparado com ' . $dados->anterior->data . ($dados->anterior->provisorio ? ' (provisório)' : '') : '',
            $dados->filtros->nivel_texto,
            $dados->filtros->zeradas === 'S' ? 'Com as contas zeradas' : '',
        ]));
        $exportacao = new Exportacao($this->curl);

        if ($formato === 'pdf') {
            return $exportacao->pdf($arquivo, $titulo, [], [], $descricao, 'portrait', [
                'corpo' => view('accounting/balance_sheet/relatorio_pdf', ['dados' => $dados, 'comparar' => $comparar]),
                'estilos' => self::ESTILOS_PDF,
                'total' => (int) $dados->total,
                'empresa' => $this->empresa($dados->empresa->filial),
            ]);
        }

        $linha = function ($codigo, $nome, $saldo, $anterior) use ($comparar) {
            return array_merge([(string) $codigo, $nome, (float) $saldo], $comparar ? [(float) $anterior] : []);
        };
        $coluna = fn($c) => $c->data . ($c->provisorio ? ' (provisório)' : '');
        $linhas = [array_merge(['Código contábil', 'Conta', $coluna($dados->atual)], $comparar ? [$coluna($dados->anterior)] : [])];
        foreach ($dados->secoes as $s) {
            foreach ($s->linhas as $c) {
                $linhas[] = $linha($c->cod_contabil, str_repeat('   ', max(0, (int) $c->nivel)) . $c->nome . ($c->ativa ? '' : ' (inativa)'), $c->saldo, $c->anterior);
            }
            foreach ($s->resultado ?? [] as $r) {
                $linhas[] = $linha('', $r->nome, $r->saldo, $r->anterior);
            }
            $linhas[] = $linha('', 'Total: ' . $s->nome, $s->saldo, $s->anterior);
        }
        $t = $dados->totais;
        $linhas[] = $linha('', 'Total do passivo e do patrimônio líquido', $t->saldo->passivo_pl, $t->anterior->passivo_pl);
        if (!$t->saldo->confere || ($comparar && !$t->anterior->confere)) {
            $linhas[] = $linha('', 'Diferença (ativo menos passivo e patrimônio líquido)', $t->saldo->diferenca, $t->anterior->diferenca);
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, [1], 'C2');
    }

    // Layout do balanço no PDF (por cima do modelo padrão includes/relatorio_pdf.php)
    private const ESTILOS_PDF = '
        table.balanco { width: 100%; border-collapse: collapse; margin-bottom: 10px; }
        table.balanco th { background: #3d5170; color: #fff; font-size: 7.5pt; text-align: left; padding: 4px 6px; }
        table.balanco td { padding: 2.5px 6px; border-bottom: 1px solid #e5e9ef; vertical-align: top; font-size: 7.5pt; }
        table.balanco thead { display: table-header-group; }
        table.balanco tr { page-break-inside: avoid; }
        table.balanco tr.sintetica td { font-weight: bold; }
        table.balanco tr.total td { font-weight: bold; background: #eef2f6; border-top: 1px solid #3d5170; }
        table.balanco .v { text-align: right; white-space: nowrap; width: 17%; }
        table.balanco .cod { width: 13%; }
        .aviso { margin-top: 6px; padding: 5px 8px; border: 1px solid #c9d3de; font-size: 7.5pt; }
        .aviso.erro { border-color: #b42318; color: #b42318; }
        table.assinaturas { width: 100%; margin-top: 45px; page-break-inside: avoid; }
        table.assinaturas td { width: 50%; text-align: center; padding: 0 25px; font-size: 7.5pt; }
        table.assinaturas div { border-top: 1px solid #333; padding-top: 3px; }
    ';

    /** Empresa do balanço, para o cabeçalho do PDF; null usa o padrão. */
    private function empresa($filial)
    {
        $resposta = $this->curl->request('GET', 'empresa/' . (int) $filial, ['http_errors' => false]);
        $empresa = json_decode((string) $resposta->getBody());
        return $resposta->getStatusCode() === 200 && isset($empresa->codigo) ? $empresa : null;
    }
}
