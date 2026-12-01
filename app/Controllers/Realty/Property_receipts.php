<?php

namespace App\Controllers\Realty;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Imobiliária > Relatórios gerenciais > Recebimentos por imóvel (SAX desktop: IMOBILIARIA/forms_relatorio/
 * u_relRecebimentoPorImovel.pas e relatorioRecebimentoPorImovel.fr3). Monta a página e as exportações; a listagem, os
 * totais e a prévia são feitos pelo JS na API (/recebimento_imovel), que confere a permissão e as empresas liberadas de novo.
 * Permissão (Aba Imobiliária > Relatórios > 457 - Gerenciais): 457.01.
 */
class Property_receipts extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    private const PERMISSAO = '457.01';
    private const TELA = 'realty/property_receipts';
    private const ORDENACOES = ['codigo', 'documento', 'filial', 'parcela', 'locatario', 'proprietario', 'imovel', 'valor', 'juros', 'multa', 'desconto',
        'valor_pago', 'data_lancamento', 'vencimento', 'data_pagamento', 'ordem_repasse'];
    private const TIPOS_DATA = ['vencimento' => 'Vencimento', 'pagamento' => 'Pagamento', 'lancamento' => 'Lançamento'];
    private const PAGAMENTOS = ['pagos' => 'Pagos', 'pendentes' => 'Pendentes'];
    private const SITUACOES = ['descontado' => 'Descontados', 'cartorio' => 'Em cartório', 'caucao' => 'Em caução', 'perdido' => 'Perdidos'];
    private const TIPOS_LOJA = ['propria' => 'Lojas próprias', 'administrada' => 'Lojas administradas'];
    private const AGRUPAMENTOS = ['imovel' => 'Imóvel', 'proprietario' => 'Proprietário', 'locatario' => 'Locatário'];

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];

        $this->context = [
            'pagetitle' => 'Recebimentos por imóvel',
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
        $this->scripts_m[] = '/dist/js/realty/property_receipts/index.js';
        return $this->tela('realty/property_receipts/index');
    }

    /**
     * Exporta todos os títulos dos filtros. XLSX/CSV com as colunas e a ordem da grid do usuário; o PDF segue o relatório
     * do desktop (relatorioRecebimentoPorImovel.fr3): o agrupamento escolhido na tela com subtotal por grupo, total geral e
     * a ordem do relatório (grupo, data escolhida e documento).
     * GET realty/property_receipts/exportar/{csv|xlsx|pdf}?tipo_data=&data_inicio=&data_fim=&filial=&filial_nome=&imovel=
     *     &imovel_nome=&locatario=&locatario_nome=&proprietario=&proprietario_nome=&pagamento=&situacao=&tipo_loja=
     *     &nao_repassados=&agrupar=&ordem_data=&texto=&ids=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        $f = $this->lerFiltros();
        $colunas = preg_match('/^[a-z0-9_,]+$/', (string) $this->request->getGet('colunas')) ? (string) $this->request->getGet('colunas') : '';
        $ordem = (string) $this->request->getGet('ordem');
        $direcao = $this->request->getGet('direcao') === 'desc' ? 'desc' : 'asc';
        $consulta = array_filter([
            'tipo_data' => $f['tipo_data'], 'data_inicio' => $f['data_inicio'], 'data_fim' => $f['data_fim'], 'filial' => $f['filial'],
            'imovel' => $f['imovel'], 'locatario' => $f['locatario'], 'proprietario' => $f['proprietario'], 'pagamento' => $f['pagamento'],
            'situacao' => $f['situacao'], 'tipo_loja' => $f['tipo_loja'], 'nao_repassados' => $f['nao_repassados'], 'agrupar' => $f['agrupar'],
            'ordem_data' => $f['ordem_data'], 'texto' => $f['texto'], 'ids' => $f['ids'], 'avancado' => $f['avancado'],
            'colunas' => $formato === 'pdf' ? '' : $colunas,
        ], fn($v) => $v !== '') + ['offset' => 0, 'limit' => -1];
        // O PDF segue a ordem do relatório; XLSX/CSV, a da grid (quando o usuário ordenou por uma coluna)
        if ($formato !== 'pdf' && (in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true))) {
            $consulta['ordem'] = json_encode([['campo' => $ordem, 'ordem' => $direcao]]);
        }

        [$status, $dados] = $this->api('GET', 'recebimento_imovel/', ['query' => $consulta]);
        if ($status === 422) {
            return $this->texto(422, strip_tags($dados->message ?? 'Filtro inválido.') . ' Volte, ajuste os filtros e exporte de novo.');
        }
        if ($status !== 200 || !isset($dados->data)) {
            return $this->texto(502, 'Não foi possível gerar a exportação dos recebimentos por imóvel agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'recebimentos-por-imovel-' . date('Ymd-Hi');
        $t = $dados->totais ?? new \stdClass();
        $descricaoFiltros = $this->descreverFiltros($f);

        if ($formato === 'pdf') {
            $corpo = view('realty/property_receipts/relatorio_pdf', [
                'linhas' => $dados->data,
                'agrupar' => $dados->agrupar ?? 'nenhum',
                'totais' => $t,
            ]);
            return $exportacao->pdf($arquivo, 'Recebimentos por imóvel', [], [], $descricaoFiltros, 'landscape',
                ['corpo' => $corpo, 'total' => (int) ($dados->total ?? 0)]);
        }

        $descricaoFiltros .= ' · Valor: R$ ' . self::moeda($t->valor ?? 0) . ' · Pago: R$ ' . self::moeda($t->valor_pago ?? 0);
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('recebimentos_imovel', explode(',', $colunas), $dados->data, $colunasTexto, [
                'titulo'   => fn($c) => [['Empresa', fn($r) => (int) $r->filial, false], ['Documento', fn($r) => (string) $r->documento, true],
                    ['Cód. título', fn($r) => (int) $r->codigo, false]],
                'pessoa'   => fn($c) => $c->coluna === 'locatario'
                    ? [['Cód. locatário', fn($r) => (int) $r->locatario, false], [$c->rotulo, fn($r) => (string) $r->locatario_nome, false]]
                    : [['Cód. proprietário', fn($r) => (int) $r->proprietario, false], [$c->rotulo, fn($r) => (string) $r->proprietario_nome, false],
                        ['Qtd. proprietários do título', fn($r) => (int) $r->proprietarios, false]],
                'imovel'   => fn($c) => [['Imóvel', fn($r) => (string) $r->imovel_nome, false], ['Locação', fn($r) => (int) $r->locacao, false]],
                'situacao' => fn($c) => [[$c->rotulo, fn($r) => $this->situacao($r), false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Recebimentos por imóvel', $linhas, $descricaoFiltros, $colunasTexto, 'B2');
            }
        }

        $linhas = [['Empresa', 'Documento', 'Cód. título', 'Cód. locatário', 'Locatário', 'Imóvel', 'Locação', 'Cód. proprietário', 'Proprietário', 'Valor', 'Juros',
            'Multa', 'Desconto', 'Valor pago', 'Lançamento', 'Vencimento', 'Pagamento', 'Situação', 'Ordem de repasse']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->filial, (string) $r->documento, (int) $r->codigo, (int) $r->locatario, (string) $r->locatario_nome, (string) $r->imovel_nome,
                (int) $r->locacao, (int) $r->proprietario, (string) $r->proprietario_nome, (float) $r->valor, (float) $r->juros, (float) $r->multa,
                (float) $r->desconto, (float) $r->valor_pago, self::data($r->data_lancamento), self::data($r->vencimento), self::data($r->data_pagamento),
                $this->situacao($r), (int) $r->ordem_repasse ?: ''];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Recebimentos por imóvel', $linhas, $descricaoFiltros, [2], 'B2');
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
        $opcao = fn($k, array $lista) => array_key_exists($texto($k), $lista) ? $texto($k) : '';
        $ids = implode(',', array_filter(array_map('intval', explode(',', $texto('ids'))), fn($v) => $v > 0));
        return [
            'tipo_data' => $opcao('tipo_data', self::TIPOS_DATA) ?: 'vencimento', 'data_inicio' => $data('data_inicio'), 'data_fim' => $data('data_fim'),
            'filial' => $numero('filial'), 'filial_nome' => $texto('filial_nome'),
            'imovel' => $numero('imovel'), 'imovel_nome' => $texto('imovel_nome'),
            'locatario' => $numero('locatario'), 'locatario_nome' => $texto('locatario_nome'),
            'proprietario' => $numero('proprietario'), 'proprietario_nome' => $texto('proprietario_nome'),
            'pagamento' => $opcao('pagamento', self::PAGAMENTOS), 'situacao' => $opcao('situacao', self::SITUACOES),
            'tipo_loja' => $opcao('tipo_loja', self::TIPOS_LOJA), 'nao_repassados' => $texto('nao_repassados') === 'S' ? 'S' : '',
            'agrupar' => $opcao('agrupar', self::AGRUPAMENTOS), 'ordem_data' => $opcao('ordem_data', self::TIPOS_DATA),
            'texto' => $texto('texto'), 'ids' => $ids,
            'avancado' => $texto('avancado'), 'avancado_texto' => $texto('avancado_texto'),
        ];
    }

    private function descreverFiltros(array $f): string
    {
        $partes = [];
        $limitar = fn($t) => mb_strimwidth($t, 0, 80, '…');
        $partes[] = self::TIPOS_DATA[$f['tipo_data']] . ': ' . self::data($f['data_inicio']) . ' a ' . self::data($f['data_fim']);
        $partes[] = 'Empresa: ' . ($f['filial'] !== '' ? ($f['filial_nome'] !== '' ? $limitar($f['filial_nome']) : $f['filial']) : 'todas as liberadas');
        foreach (['imovel' => 'Imóvel', 'locatario' => 'Locatário', 'proprietario' => 'Proprietário'] as $campo => $rotulo) {
            if ($f[$campo] !== '') $partes[] = $rotulo . ': ' . ($f[$campo . '_nome'] !== '' ? $limitar($f[$campo . '_nome']) : $f[$campo]);
        }
        if ($f['pagamento'] !== '') $partes[] = self::PAGAMENTOS[$f['pagamento']];
        if ($f['situacao'] !== '') $partes[] = self::SITUACOES[$f['situacao']];
        if ($f['tipo_loja'] !== '') $partes[] = self::TIPOS_LOJA[$f['tipo_loja']];
        if ($f['nao_repassados'] === 'S') $partes[] = 'Não repassados';
        if ($f['texto'] !== '') $partes[] = 'Busca: "' . $f['texto'] . '"';
        if ($f['ids'] !== '') $partes[] = 'Só os selecionados (' . count(explode(',', $f['ids'])) . ')';
        if ($f['avancado'] !== '') $partes[] = 'Filtro avançado: ' . mb_strimwidth($f['avancado_texto'] !== '' ? $f['avancado_texto'] : 'sim', 0, 400, '…');
        $partes[] = ($f['agrupar'] !== '' ? 'Agrupado por ' . mb_strtolower(self::AGRUPAMENTOS[$f['agrupar']]) . ' · ' : '')
            . 'Ordem: ' . mb_strtolower(self::TIPOS_DATA[$f['ordem_data'] ?: $f['tipo_data']]);
        return implode(' · ', $partes);
    }

    private function situacao($r): string
    {
        $partes = [($r->pago ?? 'N') === 'S' ? 'Pago' : 'Pendente'];
        foreach (['descontado' => 'descontado', 'cartorio' => 'em cartório', 'caucao' => 'em caução', 'perdido' => 'perdido'] as $campo => $rotulo) {
            if (($r->{$campo} ?? 'N') === 'S') $partes[] = $rotulo;
        }
        if (($r->pago ?? 'N') === 'S' && ($r->repassar ?? 'N') === 'S') $partes[] = ($r->repassado ?? 'N') === 'S' ? 'repassado' : 'não repassado';
        return implode(', ', $partes);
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
