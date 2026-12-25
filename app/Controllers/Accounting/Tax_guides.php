<?php

namespace App\Controllers\Accounting;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Contábil e Escrita > Escrita fiscal > Apurações > Guias e impostos: as guias que o contador (ou a empresa) envia com o PDF,
 * até virarem conta a pagar e serem pagas. Monta as páginas e a exportação; a gravação é feita pelo JS na API
 * (/contador_guia), que confere a permissão de novo.
 *
 * Permissão 1076 (01 consultar, 02 enviar, 03 excluir ou cancelar, 04 gerar conta a pagar). A guia enviada não é alterada: a
 * correção é uma guia nova que substitui a anterior (create?substitui=ID).
 */
class Tax_guides extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    private const ORDENACOES = ['guia', 'competencia', 'empresa', 'vencimento', 'valor', 'situacao', 'pagamento', 'envio', 'enviado_por', 'observacao', 'codigo'];
    private const TIPOS = [
        'DAS' => 'DAS do Simples Nacional', 'PIS_COFINS' => 'PIS e COFINS', 'IRPJ_CSLL' => 'IRPJ e CSLL', 'IRRF' => 'IRRF', 'INSS' => 'INSS', 'FGTS' => 'FGTS',
        'ICMS' => 'ICMS', 'ICMS_ST' => 'ICMS ST', 'DIFAL_FCP' => 'DIFAL e FCP', 'ISS' => 'ISS', 'OUTRA' => 'Outra guia',
    ];
    private const SITUACOES = ['A_PAGAR' => 'A pagar', 'RECEBIDA' => 'Recebida', 'GERADA' => 'Conta gerada', 'PAGA' => 'Paga', 'SUBSTITUIDA' => 'Substituída', 'CANCELADA' => 'Cancelada'];
    private const TELA = 'accounting/tax_guides';

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Guias e impostos',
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
        if ($negado = $this->semPermissao('1076.01')) {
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
        $this->scripts_m[] = '/dist/js/accounting/tax_guides/index.js';
        return $this->tela('index');
    }

    /** Envio de uma guia. Com ?substitui=ID, a guia corrige a de código ID. */
    public function create() {
        $substitui = $this->parametro('substitui');
        return $this->formulario('', 'create', '1076.02', preg_match('/^\d+$/', $substitui) ? $substitui : '');
    }

    public function view($id) {
        return $this->formulario($id, 'view', '1076.01');
    }

    private function formulario($id, string $modo, string $permissao, string $substitui = '') {
        if ($negado = $this->semPermissao($permissao)) {
            return $negado;
        }
        $this->context['id'] = $id;
        $this->context['substitui'] = $substitui;
        $this->scripts_m[] = '/dist/js/accounting/tax_guides/' . $modo . '.js';
        return $this->tela('form');
    }

    /**
     * Exporta as guias da listagem.
     * GET accounting/tax_guides/exportar/{csv|xlsx|pdf}?texto=&filial=&tipo=&situacao=&mes_inicial=&mes_final=&avancado=&colunas=&ordem=&direcao=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao('1076.01')) {
            return $negado;
        }
        $mesValido = fn($nome) => preg_match('/^\d{4}-\d{2}$/', $this->parametro($nome)) ? $this->parametro($nome) : '';
        $filtros = [
            'texto' => $this->parametro('texto'),
            'filial' => preg_match('/^\d+$/', $this->parametro('filial')) ? $this->parametro('filial') : '',
            'tipo' => isset(self::TIPOS[$this->parametro('tipo')]) ? $this->parametro('tipo') : '',
            'situacao' => isset(self::SITUACOES[$this->parametro('situacao')]) ? $this->parametro('situacao') : '',
            'mes_inicial' => $mesValido('mes_inicial'),
            'mes_final' => $mesValido('mes_final'),
            'avancado' => $this->parametro('avancado'),
        ];
        $colunas = preg_match('/^[a-z_,]+$/', $this->parametro('colunas')) ? $this->parametro('colunas') : '';
        $ordem = in_array($this->parametro('ordem'), self::ORDENACOES, true) ? $this->parametro('ordem') : 'vencimento';
        $direcao = $this->parametro('direcao') === 'asc' ? 'asc' : 'desc';
        [$dados, $erro] = $this->buscar('contador_guia', array_filter($filtros + ['colunas' => $colunas], fn($v) => $v !== '')
            + ['ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]])]);
        if ($erro) {
            return $erro;
        }

        $exportacao = new Exportacao($this->curl);
        $titulo = 'Guias e impostos';
        $arquivo = 'guias-e-impostos-' . date('Ymd-Hi');
        $moeda = fn($v) => number_format((float) $v, 2, ',', '.');
        $mes = fn($v) => $v ? substr($v, 5, 2) . '/' . substr($v, 0, 4) : '';
        $data = fn($v) => $v ? implode('/', array_reverse(explode('-', substr($v, 0, 10)))) : '';
        $descricao = $this->descreverFiltros($filtros);

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Guia', 'largura' => '28%'],
                ['titulo' => 'Mês', 'largura' => '9%'],
                ['titulo' => 'Empresa', 'largura' => '26%'],
                ['titulo' => 'Vencimento', 'largura' => '11%'],
                ['titulo' => 'Valor', 'largura' => '12%', 'classe' => 'num'],
                ['titulo' => 'Situação', 'largura' => '14%'],
            ];
            $linhas = array_map(fn($r) => [
                (string) $r->nome, $mes($r->competencia), (string) $r->empresa, $data($r->vencimento), $moeda($r->valor),
                ['texto' => (string) $r->situacao_nome, 'sub' => $r->data_pagamento ? 'em ' . $data($r->data_pagamento) : ''],
            ], $dados->data);
            return $exportacao->pdf($arquivo, $titulo, $colunasPdf, $linhas, $descricao, 'landscape');
        }

        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('contador_guia', explode(',', $colunas), $dados->data, $colunasTexto, [
                'guia' => fn($c) => [['Guia', fn($r) => (string) $r->nome, true]],
                'mes' => fn($c) => [[$c->rotulo, fn($r) => $mes($r->{$c->dado} ?? ''), true]],
                'vencimento' => fn($c) => [[$c->rotulo, fn($r) => $data($r->vencimento), true]],
                'situacao_guia' => fn($c) => [[$c->rotulo, fn($r) => (string) $r->situacao_nome, true]],
                'codigo' => fn($c) => [['Código', fn($r) => (int) $r->codigo, false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, $colunasTexto, 'B2');
            }
        }

        $linhas = [['Código', 'Guia', 'Mês', 'Empresa', 'Vencimento', 'Valor', 'Situação', 'Pagamento', 'Linha digitável', 'Observação', 'Enviada por', 'Envio']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->codigo, (string) $r->nome, $mes($r->competencia), (string) $r->empresa, $data($r->vencimento), (float) $r->valor, (string) $r->situacao_nome, $data($r->data_pagamento),
                (string) $r->linha_digitavel, (string) $r->observacao, (string) $r->enviada_por, $data($r->enviada_em)];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, [2, 3, 4, 5, 7, 8, 9, 10, 11, 12], 'C2');
    }

    private function parametro(string $nome): string
    {
        return trim((string) $this->request->getGet($nome));
    }

    /** Dados da API ou a resposta de erro para o navegador: [dados, erro]. */
    private function buscar(string $url, array $query): array
    {
        $resposta = $this->curl->request('GET', $url, ['http_errors' => false, 'timeout' => 120, 'query' => $query + ['offset' => 0, 'limit' => -1]]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 422) {
            return [null, $this->response->setStatusCode(422)->setBody(esc(strip_tags($dados->message ?? 'Filtro inválido.')) . ' Volte, ajuste o filtro e exporte de novo.')];
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return [null, $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação das guias agora. Volte e tente novamente.')];
        }
        return [$dados, null];
    }

    private function descreverFiltros(array $f): string
    {
        $mes = fn($v) => substr($v, 5) . '/' . substr($v, 0, 4);
        $partes = [];
        if ($f['texto'] !== '') $partes[] = 'Busca: "' . $f['texto'] . '"';
        if ($f['filial'] !== '') $partes[] = 'Empresa: ' . ($this->parametro('filial_texto') ?: $f['filial']);
        if ($f['tipo'] !== '') $partes[] = 'Tipo: ' . self::TIPOS[$f['tipo']];
        if ($f['situacao'] !== '') $partes[] = 'Situação: ' . self::SITUACOES[$f['situacao']];
        if ($f['mes_inicial'] !== '') $partes[] = 'A partir de ' . $mes($f['mes_inicial']);
        if ($f['mes_final'] !== '') $partes[] = 'Até ' . $mes($f['mes_final']);
        if ($f['avancado'] !== '') $partes[] = 'Filtro avançado: ' . mb_strimwidth($this->parametro('avancado_texto') ?: 'sim', 0, 400, '…');
        return $partes ? implode(' · ', $partes) : 'Todas as guias';
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view(self::TELA . '/' . $view, $this->context);
    }
}
