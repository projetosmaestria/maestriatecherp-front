<?php

namespace App\Controllers\Accounting;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Contábil e Escrita > Exportação > Cordilheira: arquivos dos lançamentos contábeis para o sistema do escritório de
 * contabilidade, um lote por arquivo. Monta as páginas, a exportação e o relatório do lote; a geração, o encerramento e
 * a exclusão são feitos pelo JS na API (/contabil_cordilheira), que confere a permissão de novo.
 *
 * Permissão 1070: .01 Consultar, .02 Gerar, .03 Excluir, .04 Encerrar, .05 Reabrir, .06 Relatórios.
 */
class Cordilheira extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    private const TELA = 'accounting/cordilheira';
    private const API = 'contabil_cordilheira';
    private const SITUACOES = ['A' => 'Aberto', 'E' => 'Encerrado'];
    private const ORDENACOES = ['lote', 'periodo', 'empresa', 'arquivo', 'qtd_lancamentos', 'total', 'situacao', 'data_geracao', 'responsavel', 'data_encerramento', 'encerrado_por', 'alterados_depois'];
    private const ESTILOS_RELATORIO = '
        h2.secao { font-size: 10pt; margin: 12px 0 5px; color: #3d5170; }
        table.lista tr.total td { background: #fff; border-top: 1px solid #3d5170; font-weight: bold; }
        table.lista .valor { text-align: right; white-space: nowrap; }
        table.duas { width: 100%; border-collapse: collapse; }
        table.duas > tbody > tr > td { width: 50%; vertical-align: top; padding: 0 4px; }
    ';

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Cordilheira',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    private function semPermissao(string $codigo)
    {
        if (has_permission($codigo)) {
            return null;
        }
        session()->setFlashdata('error_permissao', aviso_permissao($codigo));
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, self::TELA) === false ? $anterior : base_url('modulos'));
    }

    public function index() {
        if ($negado = $this->semPermissao('1070.01')) {
            return $negado;
        }
        $this->styles[] = '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css';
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
        $this->scripts_m[] = '/dist/js/accounting/cordilheira/index.js';
        return $this->tela('index');
    }

    public function view($id) {
        if ($negado = $this->semPermissao('1070.01')) {
            return $negado;
        }
        $this->context['id'] = $id;
        $this->scripts_m[] = '/dist/js/accounting/cordilheira/view.js';
        return $this->tela('view');
    }

    /**
     * Exporta os lotes da listagem ou, com ?lote=, os lançamentos de um deles com o resumo por conta.
     * GET accounting/cordilheira/exportar/{csv|xlsx|pdf}?texto=&filial=&situacao=&data_inicial=&data_final=&avancado=&colunas=&ordem=&direcao=
     * GET accounting/cordilheira/exportar/{csv|xlsx|pdf}?lote=&texto=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao('1070.06')) {
            return $negado;
        }
        $lote = $this->parametro('lote');
        return preg_match('/^\d+$/', $lote) ? $this->exportarLote($formato, (int) $lote) : $this->exportarListagem($formato);
    }

    private function parametro(string $nome): string
    {
        return trim((string) $this->request->getGet($nome));
    }

    /** Dados da API ou a resposta de erro para o navegador: [dados, erro]. */
    private function buscar(string $url, array $query = []): array
    {
        $resposta = $this->curl->request('GET', $url, ['http_errors' => false, 'timeout' => 180, 'query' => $query + ['offset' => 0, 'limit' => -1]]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [404, 422], true)) {
            return [null, $this->response->setStatusCode($resposta->getStatusCode())->setBody(esc(strip_tags($dados->message ?? 'Filtro inválido.')) . ' Volte, ajuste o filtro e exporte de novo.')];
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return [null, $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação agora. Volte e tente novamente.')];
        }
        return [$dados, null];
    }

    private function dataBr($v): string
    {
        return $v ? date('d/m/Y', strtotime($v)) : '';
    }

    private function periodo(object $r): string
    {
        return $r->data_inicial === $r->data_final ? $this->dataBr($r->data_inicial) : $this->dataBr($r->data_inicial) . ' a ' . $this->dataBr($r->data_final);
    }

    private function exportarListagem(string $formato)
    {
        $data = fn($nome) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $this->parametro($nome)) ? $this->parametro($nome) : '';
        $filtros = [
            'texto' => $this->parametro('texto'),
            'filial' => preg_match('/^\d+$/', $this->parametro('filial')) ? $this->parametro('filial') : '',
            'situacao' => isset(self::SITUACOES[$this->parametro('situacao')]) ? $this->parametro('situacao') : '',
            'data_inicial' => $data('data_inicial'),
            'data_final' => $data('data_final'),
            'avancado' => $this->parametro('avancado'),
        ];
        $colunas = preg_match('/^[a-z_,]+$/', $this->parametro('colunas')) ? $this->parametro('colunas') : '';
        $ordem = in_array($this->parametro('ordem'), self::ORDENACOES, true) ? $this->parametro('ordem') : 'lote';
        $direcao = $this->parametro('direcao') === 'asc' ? 'asc' : 'desc';
        [$dados, $erro] = $this->buscar(self::API, array_filter($filtros + ['colunas' => $colunas], fn($v) => $v !== '') + ['ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]])]);
        if ($erro) {
            return $erro;
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'cordilheira-lotes-' . date('Ymd-Hi');
        $titulo = 'Exportação para o Cordilheira';
        $descricao = $this->descreverFiltros($filtros);
        $moeda = fn($v) => number_format((float) $v, 2, ',', '.');

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Lote', 'largura' => '7%', 'classe' => 'num'],
                ['titulo' => 'Período', 'largura' => '17%'],
                ['titulo' => 'Empresa', 'largura' => '24%'],
                ['titulo' => 'Arquivo', 'largura' => '19%'],
                ['titulo' => 'Lançamentos', 'largura' => '9%', 'classe' => 'direita'],
                ['titulo' => 'Total', 'largura' => '11%', 'classe' => 'direita'],
                ['titulo' => 'Situação', 'largura' => '13%'],
            ];
            $linhas = array_map(fn($r) => [
                (string) $r->lote, $this->periodo($r), (string) $r->empresa_texto,
                ['texto' => (string) $r->arquivo, 'sub' => 'Gerado em ' . $this->dataBr($r->data_geracao) . ($r->responsavel !== '' ? ' por ' . $r->responsavel : '')],
                number_format($r->qtd_lancamentos, 0, ',', '.'), $moeda($r->total),
                ['texto' => (string) $r->situacao_nome, 'sub' => $r->data_encerramento ? 'Em ' . $this->dataBr($r->data_encerramento) : ''],
            ], $dados->data);
            return $exportacao->pdf($arquivo, $titulo, $colunasPdf, $linhas, $descricao . ' · Total: R$ ' . $moeda($dados->totais->valor ?? 0), 'landscape');
        }

        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas(self::API, explode(',', $colunas), $dados->data, $colunasTexto, [
                'lote' => fn($c) => [['Lote', fn($r) => (int) $r->lote, false]],
                'periodo' => fn($c) => [['Data inicial', fn($r) => $this->dataBr($r->data_inicial), true], ['Data final', fn($r) => $this->dataBr($r->data_final), true]],
                'situacao' => fn($c) => [['Situação', fn($r) => (string) $r->situacao_nome, false]],
                'contagem' => fn($c) => [[$c->rotulo, fn($r) => (int) ($r->{$c->dado} ?? 0), false]],
            ]);
            if ($linhas) {
                return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, $colunasTexto, 'B2');
            }
        }

        $linhas = [['Lote', 'Data inicial', 'Data final', 'Empresa', 'Arquivo', 'Lançamentos', 'Total', 'Situação', 'Gerado em', 'Gerado por', 'Encerrado em', 'Encerrado por']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->lote, $this->dataBr($r->data_inicial), $this->dataBr($r->data_final), (string) $r->empresa_texto, (string) $r->arquivo, (int) $r->qtd_lancamentos, (float) $r->total,
                (string) $r->situacao_nome, $this->dataBr($r->data_geracao), (string) $r->responsavel, $this->dataBr($r->data_encerramento), (string) $r->encerrado_por];
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, [2, 3], 'B2');
    }

    /** Lançamentos do lote e o resumo por conta a débito e a crédito, como o relatório do desktop. */
    private function exportarLote(string $formato, int $id)
    {
        $texto = $this->parametro('texto');
        [$dados, $erro] = $this->buscar(self::API . '/' . $id . '/lancamentos', $texto !== '' ? ['texto' => $texto] : []);
        if ($erro) {
            return $erro;
        }
        // O resumo é sempre do lote inteiro: com a busca, só saem os lançamentos encontrados
        $contas = [];
        if ($texto === '' && $formato !== 'csv') {
            [$resumo, $erro] = $this->buscar(self::API . '/' . $id . '/contas');
            if ($erro) {
                return $erro;
            }
            $contas = $resumo->data;
        }

        $lote = $dados->lote;
        $exportacao = new Exportacao($this->curl);
        $moeda = fn($v) => number_format((float) $v, 2, ',', '.');
        $arquivo = 'cordilheira-lote-' . $id;
        $titulo = 'Lote ' . $id . ' do Cordilheira';
        $partes = [$lote->empresa_texto, 'Período: ' . $this->periodo($lote), 'Arquivo: ' . $lote->arquivo, 'Situação: ' . $lote->situacao_nome, 'Total: R$ ' . $moeda($dados->totais->valor)];
        if ($texto !== '') $partes[] = 'Busca: "' . $texto . '"';
        if ($lote->alterados_depois > 0) $partes[] = $lote->alterados_depois . ' lançamento(s) alterado(s) depois do envio não aparecem';
        $descricao = implode(' · ', $partes);

        if ($formato === 'pdf') {
            $corpo = view(self::TELA . '/relatorio_pdf', ['lancamentos' => $dados->data, 'total' => $dados->totais->valor, 'contas' => $contas]);
            return $exportacao->pdf($arquivo, $titulo, [], [], $descricao, 'landscape', [
                'corpo' => $corpo, 'estilos' => self::ESTILOS_RELATORIO, 'total' => count($dados->data), 'empresa' => $this->empresa($lote->empresa),
            ]);
        }

        $linhas = [['Lançamento', 'Lote contábil', 'Data', 'Conta a débito', 'Nome da conta a débito', 'Código a débito', 'Conta a crédito', 'Nome da conta a crédito', 'Código a crédito', 'Código do histórico', 'Histórico', 'Valor']];
        foreach ($dados->data as $l) {
            $linhas[] = [(int) $l->id, (int) $l->lote_contabil, $this->dataBr($l->data), (string) $l->conta_debito->cod_contabil, (string) $l->conta_debito->nome, (string) $l->conta_debito->cordilheira,
                (string) $l->conta_credito->cod_contabil, (string) $l->conta_credito->nome, (string) $l->conta_credito->cordilheira, (string) $l->historico_codigo, (string) $l->historico, (float) $l->valor];
        }
        if ($formato === 'csv') {
            return $exportacao->csv($arquivo, $linhas);
        }
        $abas = ['Lançamentos' => ['linhas' => $linhas, 'texto' => [3, 4, 6, 7, 9, 10], 'congelar' => 'B2']];
        if ($contas) {
            $resumoLinhas = [['Conta', 'Nome', 'Código no Cordilheira', 'Débito', 'Crédito']];
            foreach ($contas as $c) {
                $resumoLinhas[] = [(string) $c->cod_contabil, (string) $c->nome, (string) $c->cordilheira, (float) $c->debito, (float) $c->credito];
            }
            $abas['Resumo por conta'] = ['linhas' => $resumoLinhas, 'texto' => [1, 3], 'congelar' => 'B2'];
        }
        return $exportacao->xlsxAbas($arquivo, $titulo, $abas, $descricao);
    }

    /** Empresa do lote no cabeçalho do relatório (e não a primeira ativa). */
    private function empresa($filial)
    {
        $resposta = $this->curl->request('GET', 'empresa/' . (int) $filial, ['http_errors' => false]);
        $empresa = json_decode((string) $resposta->getBody());
        return $resposta->getStatusCode() === 200 && isset($empresa->codigo) ? $empresa : null;
    }

    private function descreverFiltros(array $f): string
    {
        $partes = [];
        if ($f['texto'] !== '') {
            $partes[] = 'Busca: "' . $f['texto'] . '"';
        }
        if ($f['filial'] !== '') {
            $partes[] = 'Empresa: ' . ($this->parametro('filial_texto') ?: $f['filial']);
        }
        if ($f['situacao'] !== '') {
            $partes[] = 'Situação: ' . self::SITUACOES[$f['situacao']];
        }
        if ($f['data_inicial'] !== '') {
            $partes[] = 'Lançamentos a partir de ' . $this->dataBr($f['data_inicial']);
        }
        if ($f['data_final'] !== '') {
            $partes[] = 'Lançamentos até ' . $this->dataBr($f['data_final']);
        }
        if ($f['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($this->parametro('avancado_texto') ?: 'sim', 0, 400, '…');
        }
        return $partes ? implode(' · ', $partes) : 'Todos os lotes';
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view(self::TELA . '/' . $view, $this->context);
    }
}
