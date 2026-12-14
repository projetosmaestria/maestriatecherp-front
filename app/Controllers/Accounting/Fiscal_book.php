<?php

namespace App\Controllers\Accounting;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Contábil e Escrita > Livro fiscal > Registros de entrada (069.01) e Registros de saída (097.01). SAX desktop:
 * CONTABIL/RelRegLivroFiscal.pas + relatorioLivroFiscal.fr3. Só leitura: a tela consulta a API
 * (/contabil_livro_fiscal/livro/E|S) pelo JS e a exportação (XLSX com os resumos em abas, CSV e o PDF no layout do
 * livro) sai daqui, do mesmo motor da API (decisão 2 de 12/12/2026).
 */
class Fiscal_book extends BaseController
{
    protected $curl;

    private const LIVROS = [
        'entradas' => ['letra' => 'E', 'permissao' => '069.01', 'titulo' => 'Registros de entrada', 'livro' => 'entradas'],
        'saidas' => ['letra' => 'S', 'permissao' => '097.01', 'titulo' => 'Registros de saída', 'livro' => 'saídas'],
    ];
    private const RESUMOS = [
        'cfop' => 'Resumo por CFOP',
        'cst' => 'Resumo por CST, CFOP e alíquota',
        'uf' => 'Resumo por UF, CST, CFOP e alíquota',
    ];

    public function __construct()
    {
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    public function entradas()
    {
        return $this->tela('entradas');
    }

    public function saidas()
    {
        return $this->tela('saidas');
    }

    private function tela(string $chave)
    {
        $l = self::LIVROS[$chave];
        if (!has_permission($l['permissao'])) {
            session()->setFlashdata('error_permissao', aviso_permissao($l['permissao']));
            $anterior = url_anterior();
            return redirect()->to($anterior && strpos($anterior, 'accounting/fiscal_book/' . $chave) === false ? $anterior : base_url('modulos'));
        }
        return view('accounting/fiscal_book/index', [
            'pagetitle' => $l['titulo'],
            'livro' => $l['letra'],
            'chave' => $chave,
            'titulo' => $l['titulo'],
            'nome_livro' => $l['livro'],
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'styles' => ['/plugins/toastr/toastr.min.css', '/plugins/datatables-rowgroup/css/rowGroup.bootstrap4.min.css'],
            'scripts' => [
                '/plugins/datatables/jquery.dataTables.min.js',
                '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
                '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
                '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
                '/plugins/datatables-rowgroup/js/dataTables.rowGroup.min.js',
                '/plugins/datatables-rowgroup/js/rowGroup.bootstrap4.min.js',
                '/plugins/toastr/toastr.min.js',
            ],
            'scripts_m' => ['/dist/js/accounting/fiscal_book/index.js'],
        ]);
    }

    /**
     * Exporta o livro com os filtros da tela.
     * GET accounting/fiscal_book/exportar/{entradas|saidas}/{csv|xlsx|pdf}?filial=&inicio=&fim=&numero=&cfop=&series=
     *     &situacoes=&suprimir=&origem=espelho|notas&agrupar=&texto=&resumos=cfop,cst,uf (resumos no PDF)
     */
    public function exportar($chave = 'saidas', $formato = 'xlsx')
    {
        $chave = strtolower((string) $chave);
        $formato = strtolower((string) $formato);
        if (!isset(self::LIVROS[$chave]) || !in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        $l = self::LIVROS[$chave];
        if ($negado = sem_permissao($l['permissao'], 'modulos')) {
            return $negado;
        }

        $g = fn($nome) => trim((string) $this->request->getGet($nome));
        $filtros = [
            'filial' => preg_match('/^\d+$/', $g('filial')) ? $g('filial') : '',
            'inicio' => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g('inicio')) ? $g('inicio') : '',
            'fim' => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g('fim')) ? $g('fim') : '',
            'numero' => preg_match('/^\d{1,6}$/', $g('numero')) ? $g('numero') : '',
            'cfop' => preg_match('/^\d\.?\d{3}$/', $g('cfop')) ? $g('cfop') : '',
            'series' => preg_match('/^\d+(,\d+)*$/', $g('series')) ? $g('series') : '',
            'situacoes' => preg_match('/^[ANDRC](,[ANDRC])*$/', $g('situacoes')) ? $g('situacoes') : '',
            'suprimir' => $g('suprimir') === 'S' ? 'S' : '',
            'origem' => $g('origem') === 'notas' ? 'notas' : 'espelho',
            'agrupar' => in_array($g('agrupar'), ['nenhum', 'data', 'uf', 'cfop', 'natureza'], true) ? $g('agrupar') : '',
            'texto' => mb_substr($g('texto'), 0, 100),
        ];
        $resumos = array_values(array_intersect(explode(',', $g('resumos')), array_keys(self::RESUMOS)));

        $resposta = $this->curl->request('GET', 'contabil_livro_fiscal/livro/' . $l['letra'], [
            'http_errors' => false,
            'timeout' => 600,
            'query' => array_filter($filtros, fn($v) => $v !== '') + ['todos' => 1],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())
                ->setBody(strip_tags(str_replace('<br>', ' ', $dados->message ?? 'Filtros inválidos.')) . ' Volte, ajuste os filtros e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar o livro fiscal agora. Volte e tente novamente.');
        }

        $arquivo = 'livro-' . $chave . '-' . str_replace('-', '', $dados->periodo->inicio) . '-' . str_replace('-', '', $dados->periodo->fim) . '-' . date('Ymd-Hi');
        $descricao = $this->descreverFiltros($dados);
        $exportacao = new Exportacao($this->curl);

        if ($formato === 'pdf') {
            $corpo = view('accounting/fiscal_book/livro_pdf', ['d' => $dados, 'resumos' => array_intersect_key(self::RESUMOS, array_flip($resumos))]);
            return $exportacao->pdf($arquivo, 'Livro ' . $dados->titulo, [], [], $descricao, 'landscape', [
                'empresa' => $this->empresa($dados->empresa->filial ?? 0),
                'corpo' => $corpo,
                'estilos' => self::ESTILOS_PDF,
                'total' => (int) $dados->total,
            ]);
        }

        $pessoa = $l['letra'] === 'E' ? 'Fornecedor / remetente' : 'Cliente / destinatário';
        $linhas = [array_merge(
            ['Data', 'Emissão', 'Número', 'Série', 'Modelo', $pessoa, 'UF', 'Natureza da operação', 'CFOP', 'CST', 'Alíquota'],
            self::CABECALHO_VALORES,
            ['Cancelada', 'Origem da linha']
        )];
        if ($dados->filtros->agrupar !== 'nenhum') {
            array_unshift($linhas[0], 'Grupo (' . $dados->filtros->agrupar_nome . ')');
        }
        foreach ($dados->data as $r) {
            $linha = array_merge(
                [$this->dataBr($r->data), $this->dataBr($r->emissao), (string) $r->numero, (string) $r->serie, (string) $r->modelo,
                    (string) $r->pessoa, (string) $r->uf, (string) $r->natureza, (string) $r->cfop, (string) $r->cst, (float) $r->aliquota],
                $this->valores($r),
                [$r->cancelada ? 'Sim' : 'Não', self::ORIGENS[$r->origem] ?? $r->origem]
            );
            if ($dados->filtros->agrupar !== 'nenhum') {
                array_unshift($linha, (string) $r->grupo_rotulo);
            }
            $linhas[] = $linha;
        }

        if ($formato === 'csv') {
            return $exportacao->csv($arquivo, $linhas);
        }

        // Colunas gravadas como texto (zeros à esquerda): número, série, modelo, CFOP e CST
        $deslocamento = $dados->filtros->agrupar !== 'nenhum' ? 1 : 0;
        $abas = ['Livro' => ['linhas' => $linhas, 'texto' => array_map(fn($c) => $c + $deslocamento, [3, 4, 5, 9, 10]), 'congelar' => 'A2']];
        $abas['Por CFOP'] = ['linhas' => array_merge(
            [array_merge(['CFOP', 'Natureza da operação', 'Notas'], self::CABECALHO_VALORES)],
            array_map(fn($r) => array_merge([(string) $r->cfop, (string) $r->descricao, (int) $r->notas], $this->valores($r)), $dados->resumos->cfop)
        ), 'texto' => [1], 'congelar' => 'B2'];
        $abas['Por CST, CFOP e alíquota'] = ['linhas' => array_merge(
            [array_merge(['CST', 'CFOP', 'Alíquota', 'Notas'], self::CABECALHO_VALORES)],
            array_map(fn($r) => array_merge([(string) $r->cst, (string) $r->cfop, (float) $r->aliquota, (int) $r->notas], $this->valores($r)), $dados->resumos->cst)
        ), 'texto' => [1, 2], 'congelar' => 'D2'];
        $abas['Por UF'] = ['linhas' => array_merge(
            [array_merge(['UF', 'CST', 'CFOP', 'Alíquota', 'Notas'], self::CABECALHO_VALORES)],
            array_map(fn($r) => array_merge([(string) $r->uf, (string) $r->cst, (string) $r->cfop, (float) $r->aliquota, (int) $r->notas], $this->valores($r)), $dados->resumos->uf)
        ), 'texto' => [2, 3], 'congelar' => 'E2'];
        return $exportacao->xlsxAbas($arquivo, 'Livro ' . $dados->titulo, $abas, $descricao);
    }

    private const CABECALHO_VALORES = ['Valor contábil', 'Base do ICMS', 'ICMS', 'Outras', 'Base do ICMS ST', 'ICMS ST', 'IPI', 'PIS', 'COFINS', 'FCP', 'FCP ST', 'ISS'];
    private const CAMPOS_VALORES = ['valor_contabil', 'base_icms', 'icms', 'outras', 'base_st', 'st', 'ipi', 'pis', 'cofins', 'fcp', 'fcp_st', 'iss'];
    private const ORIGENS = [
        'produtos' => 'Produtos', 'servicos' => 'Serviços', 'conhecimento' => 'Conhecimento de transporte',
        'complemento' => 'Complemento', 'cabecalho' => 'Nota sem itens',
    ];

    private function valores(object $r): array
    {
        return array_map(fn($c) => (float) ($r->{$c} ?? 0), self::CAMPOS_VALORES);
    }

    private function dataBr($iso): string
    {
        return $iso ? implode('/', array_reverse(explode('-', substr((string) $iso, 0, 10)))) : '';
    }

    private const ESTILOS_PDF = '
        body { font-size: 6.5pt; }
        table.livro { width: 100%; border-collapse: collapse; margin-bottom: 8px; }
        table.livro th { background: #3d5170; color: #fff; font-size: 6pt; text-align: center; padding: 3px 2px; border: 1px solid #fff; }
        table.livro td { padding: 2px 3px; border-bottom: 1px solid #dde2e8; vertical-align: top; }
        table.livro tr.par td { background: #f3f6fa; }
        table.livro tr.grupo td { background: #e7ecf3; font-weight: bold; font-size: 7pt; padding-top: 4px; }
        table.livro tr.subtotal td { background: #eef2f7; font-weight: bold; }
        table.livro tr.total td { background: #d5deea; font-weight: bold; border-top: 2px solid #3d5170; }
        table.livro tr.cancelada td { color: #9a3412; text-decoration: line-through; }
        table.livro thead { display: table-header-group; }
        table.livro tr { page-break-inside: avoid; }
        table.livro td.n { text-align: right; white-space: nowrap; }
        h2.resumo { font-size: 8pt; color: #3d5170; margin: 10px 0 4px; page-break-after: avoid; }
        .aviso { margin: 0 0 6px; padding: 4px 8px; border: 1px solid #f0c36d; background: #fff8e6; }
    ';

    /** Empresa escolhida, para o cabeçalho do PDF (no lugar da primeira ativa); null usa o padrão. */
    private function empresa($filial)
    {
        $resposta = $this->curl->request('GET', 'empresa/' . (int) $filial, ['http_errors' => false]);
        $empresa = json_decode((string) $resposta->getBody());
        return $resposta->getStatusCode() === 200 && isset($empresa->codigo) ? $empresa : null;
    }

    private function descreverFiltros(object $d): string
    {
        $e = $d->empresa;
        $f = $d->filtros;
        $partes = ['Empresa: ' . $e->filial . ($e->nome !== '' ? ' - ' . $e->nome : '')];
        if (!empty($e->cnpj)) {
            $partes[] = 'CNPJ ' . $e->cnpj;
        }
        if (!empty($e->inscricao)) {
            $partes[] = 'Inscr. estadual ' . $e->inscricao;
        }
        $partes[] = 'Período: ' . $d->periodo_texto;
        if ((int) $d->numero > 0) {
            $partes[] = 'Livro nº ' . str_pad((string) $d->numero, 6, '0', STR_PAD_LEFT);
        }
        if ($f->cfop !== '') {
            $partes[] = 'CFOP ' . $f->cfop;
        }
        if ($f->series) {
            $partes[] = 'Séries: ' . implode(', ', array_map(fn($s) => $s->nome !== '' ? $s->nome : (string) $s->codigo, $f->series));
        }
        $partes[] = 'Situação: ' . $f->situacoes_texto;
        $partes[] = 'Origem: ' . ($f->origem_nome ?? 'Espelho fiscal');
        if (!empty($d->espelho->mensagem)) {
            $partes[] = 'Atenção: ' . $d->espelho->mensagem;
        }
        if ($f->suprimir) {
            $partes[] = 'ICMS dos CFOP 1.403 e 2.403 suprimido';
        }
        if ($f->agrupar !== 'nenhum') {
            $partes[] = 'Agrupado por ' . $f->agrupar_nome;
        }
        if ($f->texto !== '') {
            $partes[] = 'Busca: "' . $f->texto . '"';
        }
        $partes[] = number_format((int) $d->notas, 0, ',', '.') . ' notas';
        return implode(' · ', $partes);
    }
}
