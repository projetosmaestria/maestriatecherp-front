<?php

namespace App\Controllers\Accounting;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Contábil e Escrita > Relatórios gerenciais > Apuração do NCM (SAX desktop: CONTABIL/ApuracaoNCM.pas): quantidade e
 * valores dos itens das notas de um período por NCM do produto e CFOP. Só leitura: a tela consulta a API
 * (/contabil_apuracao_ncm) pelo JS e a exportação (XLSX, CSV e o relatório em PDF) sai daqui, com todas as linhas.
 *
 * Permissão: 1050.01 (Apuração por NCM > Acessar), código do Maestria ERP (o desktop não conferia permissão neste relatório).
 */
class Ncm_assessment extends BaseController
{
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Contábil e Escrita > Escrita Fiscal > Relatórios > 1050 - Apuração por NCM > 01 - Acessar
    private const PERMISSAO = '1050.01';
    private const TELA = 'accounting/ncm_assessment';
    private const TIPOS = ['A' => 'Entradas e saídas', 'E' => 'Entradas', 'S' => 'Saídas'];
    private const ORDENS = ['ncm', 'cfop', 'quantidade', 'total'];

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
        return view('accounting/ncm_assessment/index', [
            'pagetitle' => 'Apuração do NCM',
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
            'scripts_m' => ['/dist/js/accounting/ncm_assessment/index.js'],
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

    /**
     * Exporta a apuração com os filtros e a ordem da tela, com todas as linhas.
     * GET accounting/ncm_assessment/exportar/{csv|xlsx|pdf}?filial=&inicio=&fim=&tipo=&texto=&ordem=&direcao=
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

        $g = fn($nome) => trim((string) $this->request->getGet($nome));
        $data = fn($v) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $v) ? $v : '';
        $ordem = in_array($g('ordem'), self::ORDENS, true) ? $g('ordem') : 'ncm';
        $filtros = [
            'filial' => preg_match('/^\d+$/', $g('filial')) ? $g('filial') : '',
            'inicio' => $data($g('inicio')),
            'fim' => $data($g('fim')),
            'tipo' => isset(self::TIPOS[$g('tipo')]) ? $g('tipo') : 'A',
            'texto' => mb_substr($g('texto'), 0, 100),
        ];
        $resposta = $this->curl->request('GET', 'contabil_apuracao_ncm/', [
            'http_errors' => false,
            'timeout' => 600,
            'query' => array_filter($filtros, fn($v) => $v !== '')
                + ['ordem' => json_encode([['campo' => $ordem, 'ordem' => $g('direcao') === 'desc' ? 'desc' : 'asc']])],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())
                ->setBody(strip_tags(str_replace('<br>', ' ', $dados->message ?? 'Filtros inválidos.')) . ' Volte, ajuste os filtros e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a apuração por NCM agora. Volte e tente novamente.');
        }

        $arquivo = 'apuracao-ncm-' . date('Ymd-Hi');
        $descricao = $this->descreverFiltros($filtros, $dados);
        $exportacao = new Exportacao($this->curl);
        $t = $dados->totais;

        if ($formato === 'pdf') {
            $colunas = [
                ['titulo' => 'NCM', 'largura' => '10%', 'classe' => 'num'],
                ['titulo' => 'Descrição do NCM', 'largura' => '38%'],
                ['titulo' => 'CFOP', 'largura' => '7%', 'classe' => 'num'],
                ['titulo' => 'Quantidade', 'largura' => '11%', 'classe' => 'num direita'],
                ['titulo' => 'Total', 'largura' => '11%', 'classe' => 'num direita'],
                ['titulo' => 'Descontos', 'largura' => '11%', 'classe' => 'num direita'],
                ['titulo' => 'Total com desconto', 'largura' => '12%', 'classe' => 'num direita'],
            ];
            $linhas = array_map(fn($r) => [
                (string) $r->ncm, ['texto' => mb_strimwidth((string) $r->descricao, 0, 160, '…'), 'sub' => $r->notas . ((int) $r->notas === 1 ? ' nota' : ' notas')], (string) $r->cfop,
                self::valor($r->qtde, 3), self::valor($r->total), self::valor($r->descontos), self::valor($r->totliq),
            ], $dados->data);
            $linhas[] = [['texto' => 'Total geral'], '', '', self::valor($t->qtde, 3), self::valor($t->total), self::valor($t->descontos), self::valor($t->totliq)];
            return $exportacao->pdf($arquivo, 'Apuração por NCM', $colunas, $linhas, $descricao, 'landscape', [
                'empresa' => $this->empresa($filtros['filial']),
                'total' => count($dados->data),
            ]);
        }

        $linhas = [['NCM', 'Descrição do NCM', 'CFOP', 'Notas', 'Produtos', 'Quantidade', 'Total', 'Descontos', 'Total com desconto']];
        foreach ($dados->data as $r) {
            $linhas[] = [(string) $r->ncm, (string) $r->descricao, (string) $r->cfop, (int) $r->notas, (int) $r->produtos,
                (float) $r->qtde, (float) $r->total, (float) $r->descontos, (float) $r->totliq];
        }
        $linhas[] = ['Total geral', '', '', '', '', (float) $t->qtde, (float) $t->total, (float) $t->descontos, (float) $t->totliq];
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Apuração por NCM', $linhas, $descricao, [1, 3], 'B2');
    }

    /** Empresa escolhida, para o cabeçalho do PDF (no lugar da primeira ativa); null usa o padrão. */
    private function empresa($filial)
    {
        $resposta = $this->curl->request('GET', 'empresa/' . (int) $filial, ['http_errors' => false]);
        $empresa = json_decode((string) $resposta->getBody());
        return $resposta->getStatusCode() === 200 && isset($empresa->codigo) ? $empresa : null;
    }

    private function descreverFiltros(array $f, object $d): string
    {
        $e = $d->empresa;
        $partes = ['Empresa: ' . $e->filial . ($e->nome !== '' ? ' - ' . $e->nome : '')];
        $partes[] = 'Período: ' . self::data($f['inicio']) . ' até ' . self::data($f['fim']);
        $partes[] = self::TIPOS[$f['tipo']] . ($f['tipo'] === 'A' ? ' (as entradas subtraem)' : '');
        if ($f['texto'] !== '') {
            $partes[] = 'Busca: "' . $f['texto'] . '"';
        }
        $partes[] = number_format((int) $d->ncms, 0, ',', '.') . ' NCMs';
        return implode(' · ', $partes);
    }
}
