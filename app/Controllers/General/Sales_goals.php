<?php

namespace App\Controllers\General;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Venda e Faturamento > Cadastros > Metas de vendas (TFRM_ConsultaMetasVendas / TFRM_CadastroMetasVendas do desktop,
 * permissão 393): o período, a empresa e o valor da meta de cada vendedor e departamento, com as transações que contam.
 * O Dashboard de metas (393.06) mostra o realizado de cada meta. Os dados e as regras ficam na API /meta_venda.
 */
class Sales_goals extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Colaboradores > Permissões de Acesso > Aba Venda e Faturamento > Faturamento > 393 - Metas de Vendas
    private const PERMISSAO_CONSULTAR = '393.01';
    private const PERMISSAO_NOVA = '393.02';
    private const PERMISSAO_ALTERAR = '393.03';
    private const PERMISSAO_RELATORIOS = '393.05';
    private const PERMISSAO_DASHBOARD = '393.06';
    private const LIMITE_PDF = 500;
    private const ORDENACOES = ['codigo', 'descricao', 'periodo', 'empresa', 'total'];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/inputmask/jquery.inputmask.min.js', '/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Metas de vendas',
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
        if ($codigo !== self::PERMISSAO_CONSULTAR && has_permission(self::PERMISSAO_CONSULTAR)) {
            return redirect()->to(base_url('general/sales_goals'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'general/sales_goals') === false ? $anterior : base_url('modulos'));
    }

    public function index()
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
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
        $this->scripts_m[] = '/dist/js/general/sales_goals/index.js';
        return $this->tela('general/sales_goals/index');
    }

    /** Nova (?copiar= parte de outra meta, como o "Duplicar" do desktop). */
    public function create()
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVA)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/sales_goals/create.js';
        $this->context['copiar'] = (int) $this->request->getGet('copiar');
        return $this->tela('general/sales_goals/form');
    }

    public function edit($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/sales_goals/edit.js';
        $this->context['id'] = $id;
        return $this->tela('general/sales_goals/form');
    }

    public function view($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/sales_goals/view.js';
        $this->context['id'] = $id;
        return $this->tela('general/sales_goals/form');
    }

    /**
     * Exporta as metas com a busca, a situação, o filtro avançado e a ordem da grid (o "Imprimir" do desktop, 393.05).
     * GET general/sales_goals/exportar/{csv|xlsx|pdf}?texto=&situacao=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao(self::PERMISSAO_RELATORIOS)) {
            return $negado;
        }
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) || in_array($g('ordem'), explode(',', $colunas), true) ? $g('ordem') : 'codigo';
        $direcao = $g('direcao') === 'asc' ? 'asc' : 'desc';
        $filtros = array_filter(['texto' => $g('texto'), 'situacao' => in_array($g('situacao'), ['S', 'N'], true) ? $g('situacao') : '', 'avancado' => $g('avancado')], fn($v) => $v !== '');

        $resposta = $this->curl->request('GET', 'meta_venda/', [
            'http_errors' => false,
            'query' => array_merge($filtros, array_filter(['colunas' => $colunas]), [
                'offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())->setBody(strip_tags($dados->message ?? 'Filtro inválido.') . ' Volte, ajuste e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação das metas de vendas agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'metas-vendas-' . date('Ymd-Hi');
        $partes = ['Ordenado por ' . $ordem . ($direcao === 'desc' ? ' (decrescente)' : '')];
        if (isset($filtros['situacao'])) $partes[] = $filtros['situacao'] === 'S' ? 'Só as ativas' : 'Só as inativas';
        if (isset($filtros['texto'])) $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        if (isset($filtros['avancado'])) $partes[] = 'Filtro avançado: ' . mb_strimwidth($g('avancado_texto') ?: 'sim', 0, 400, '…');
        $descricao = implode(' · ', $partes);

        if ($formato === 'pdf') {
            ini_set('memory_limit', '512M');
            if (count($dados->data) > self::LIMITE_PDF) {
                $descricao .= ' · PDF com as primeiras ' . self::LIMITE_PDF . ' de ' . number_format(count($dados->data), 0, ',', '.') . ' (use a planilha para todas)';
                $dados->data = array_slice($dados->data, 0, self::LIMITE_PDF);
            }
            $colunasPdf = [
                ['titulo' => 'Cód.', 'largura' => '6%', 'classe' => 'num'], ['titulo' => 'Descrição', 'largura' => '28%'], ['titulo' => 'Período', 'largura' => '18%'],
                ['titulo' => 'Empresa', 'largura' => '16%'], ['titulo' => 'Metas', 'largura' => '20%', 'classe' => 'num'], ['titulo' => 'Considera', 'largura' => '12%'],
            ];
            $linhas = array_map(fn($r) => [
                $r->codigo, ['texto' => (string) $r->descricao, 'sub' => $r->ativo === 'N' ? 'Inativa' : ''], $r->periodo->texto, $r->texto_empresa,
                ['texto' => self::moeda($r->metas->total_vendedores + $r->metas->total_departamentos), 'sub' => self::resumoMetas($r)], self::calculo($r),
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Metas de vendas', $colunasPdf, $linhas, $descricao, 'landscape');
        }
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('metas_vendas', explode(',', $colunas), $dados->data, $colunasTexto, [
                'meta' => fn($c) => [[$c->rotulo, fn($r) => (string) $r->descricao, false], ['Ativa', fn($r) => $r->ativo === 'N' ? 'Não' : 'Sim', false]],
                'periodo' => fn($c) => [['Data inicial', fn($r) => self::data($r->periodo->inicial), false], ['Data final', fn($r) => self::data($r->periodo->final), false]],
                'metas' => fn($c) => [
                    ['Vendedores', fn($r) => (int) $r->metas->vendedores, false], ['Total dos vendedores (R$)', fn($r) => (float) $r->metas->total_vendedores, false],
                    ['Departamentos', fn($r) => (int) $r->metas->departamentos, false], ['Total dos departamentos (R$)', fn($r) => (float) $r->metas->total_departamentos, false],
                    ['Transações', fn($r) => $r->metas->transacoes ? (string) $r->metas->transacoes : 'Todas', false],
                ],
                'calculo' => fn($c) => [[$c->rotulo, fn($r) => self::calculo($r), false]],
            ]);
            if ($linhas) {
                return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, 'Metas de vendas', $linhas, $descricao, $colunasTexto, 'C2');
            }
        }
        $linhas = [['Código', 'Descrição', 'Ativa', 'Data inicial', 'Data final', 'Empresa', 'Vendedores', 'Total dos vendedores (R$)', 'Departamentos', 'Total dos departamentos (R$)', 'Transações', 'Considera']];
        foreach ($dados->data as $r) {
            $linhas[] = [$r->codigo, (string) $r->descricao, $r->ativo === 'N' ? 'Não' : 'Sim', self::data($r->periodo->inicial), self::data($r->periodo->final), $r->texto_empresa,
                (int) $r->metas->vendedores, (float) $r->metas->total_vendedores, (int) $r->metas->departamentos, (float) $r->metas->total_departamentos,
                $r->metas->transacoes ? (string) $r->metas->transacoes : 'Todas', self::calculo($r)];
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, 'Metas de vendas', $linhas, $descricao, ['B'], 'C2');
    }

    /**
     * Dashboard de metas (TFRM_DashboardMetasVendas do desktop, 393.06): realizado por vendedor e por departamento,
     * gráfico acumulado × meta e as notas. Sem código abre a meta vigente. O cálculo e as travas (033.17, empresas
     * liberadas) ficam na API /meta_venda/:id/dashboard.
     */
    public function dashboard($id = null)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_DASHBOARD)) {
            return $negado;
        }
        array_unshift($this->scripts, '/plugins/chart.js/Chart.min.js');
        $this->scripts_m[] = '/dist/js/general/sales_goals/dashboard.js';
        $this->context['pagetitle'] = 'Dashboard de metas';
        $this->context['meta_id'] = (int) $id;
        return $this->tela('general/sales_goals/dashboard');
    }

    /**
     * Exporta o dashboard com os filtros da tela. GET general/sales_goals/exportar_dashboard/{csv|xlsx|pdf}?meta=&empresa=&vendedor=&visao=
     * XLSX com uma aba para os vendedores e outra para os departamentos; CSV e PDF da visão escolhida.
     */
    public function exportarDashboard($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao(self::PERMISSAO_DASHBOARD)) {
            return $negado;
        }
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $meta = (int) $g('meta');
        $query = array_filter(['empresa' => $g('empresa'), 'vendedor' => $g('vendedor')], fn($v) => $v !== '');
        $resposta = $this->curl->request('GET', 'meta_venda/' . $meta . '/dashboard', ['http_errors' => false, 'query' => $query, 'timeout' => 300]);
        $d = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($d->vendedores)) {
            $mensagem = strip_tags(str_replace('<br>', ' ', $d->message ?? 'Não foi possível gerar a exportação agora.'));
            return $this->response->setStatusCode(in_array($resposta->getStatusCode(), [403, 404, 422], true) ? $resposta->getStatusCode() : 502)
                ->setBody($mensagem . ' Volte, ajuste e exporte de novo.');
        }
        $pdf = $formato === 'pdf';
        $valor = fn($v) => $v === null ? ($pdf ? '—' : '') : ($pdf ? self::moeda($v) : round((float) $v, 2));
        $percentual = fn($v) => $v === null ? '' : ($pdf ? number_format((float) $v, 1, ',', '.') . '%' : round((float) $v, 2));
        $situacoes = ['atingida' => 'Atingida', 'no_ritmo' => 'No ritmo', 'abaixo' => 'Abaixo do ritmo', 'nao_atingida' => 'Não atingida', 'futura' => 'Ainda não começou', 'sem_meta' => 'Sem meta'];
        $comuns = ['Meta', 'Realizado', '% atingido', 'Falta', 'Esperado até hoje', 'Projeção', 'Necessário por dia útil', 'Situação'];
        $valores = fn($r) => [$valor($r->meta), $valor($r->realizado), $percentual($r->percentual), $valor($r->falta), $valor($r->esperado), $valor($r->projecao), $valor($r->necessario_dia), $situacoes[$r->situacao] ?? $r->situacao];
        $vendedores = [array_merge(['Código', 'Vendedor', 'Departamento', 'Vendas', 'Devoluções'], $comuns)];
        foreach ($d->vendedores as $r) {
            $nome = trim((string) ($r->apelido ?? '')) !== '' ? $r->apelido . ' (' . $r->nome . ')' : $r->nome;
            $vendedores[] = array_merge([(int) $r->codigo, $nome, (string) ($r->departamento_nome ?? ''), $valor($r->vendas->valor), $valor($r->devolucoes->valor)], $valores($r));
        }
        $departamentos = [array_merge(['Código', 'Departamento', 'Vendedores'], $comuns)];
        foreach ($d->departamentos as $r) {
            $departamentos[] = array_merge([(int) $r->codigo, $r->nome, (int) $r->vendedores], $valores($r));
        }
        $calculo = array_keys(array_filter(['impostos descontados' => $d->meta->calculo->impostos, 'devoluções descontadas' => $d->meta->calculo->devolucoes, 'frete somado' => $d->meta->calculo->fretes]));
        $descricao = sprintf('Meta %d - %s · %s · Empresa: %s · %s', $d->meta->codigo, $d->meta->descricao, $d->meta->periodo->texto, $d->meta->texto_empresa, $calculo ? ucfirst(implode(', ', $calculo)) : 'Só as vendas');
        if ($g('descricao_filtros') !== '') {
            $descricao .= ' · ' . mb_strimwidth($g('descricao_filtros'), 0, 300, '…');
        }
        if (!empty($d->filtros->restrito)) {
            $descricao .= ' · Só as vendas do próprio vendedor (sem a permissão 033.17)';
        }
        $arquivo = 'dashboard-meta-' . $d->meta->codigo . '-' . date('Ymd-Hi');
        $titulo = 'Dashboard de metas';
        $porDepto = $g('visao') === 'departamento' && count($departamentos) > 1;
        $linhas = $porDepto ? $departamentos : $vendedores;
        $exportacao = new Exportacao($this->curl);
        if ($pdf) {
            $cabecalho = array_shift($linhas);
            $texto = $porDepto ? ['Departamento'] : ['Vendedor', 'Departamento'];
            $colunas = array_map(fn($t) => ['titulo' => $t, 'classe' => in_array($t, $texto, true) || $t === 'Situação' ? '' : 'num'], $cabecalho);
            return $exportacao->pdf($arquivo, $titulo . ($porDepto ? ' por departamento' : ' por vendedor'), $colunas, $linhas, $descricao, 'landscape');
        }
        if ($formato === 'csv') {
            return $exportacao->csv($arquivo, $linhas);
        }
        $abas = ['Vendedores' => ['linhas' => $vendedores, 'congelar' => 'C2']];
        if (count($departamentos) > 1) {
            $abas['Departamentos'] = ['linhas' => $departamentos, 'congelar' => 'C2'];
        }
        return $exportacao->xlsxAbas($arquivo, $titulo, $abas, $descricao);
    }

    private static function data(string $iso): string
    {
        return $iso ? implode('/', array_reverse(explode('-', $iso))) : '';
    }

    private static function moeda($valor): string
    {
        return 'R$ ' . number_format((float) $valor, 2, ',', '.');
    }

    private static function resumoMetas($r): string
    {
        $partes = [];
        if ($r->metas->vendedores) $partes[] = $r->metas->vendedores . ' vendedor(es)';
        if ($r->metas->departamentos) $partes[] = $r->metas->departamentos . ' departamento(s)';
        $partes[] = $r->metas->transacoes ? $r->metas->transacoes . ' transação(ões)' : 'todas as transações';
        return implode(' · ', $partes);
    }

    private static function calculo($r): string
    {
        $itens = array_keys(array_filter(['impostos' => $r->calculo->impostos, 'devoluções' => $r->calculo->devolucoes, 'fretes' => $r->calculo->fretes]));
        return $itens ? implode(', ', $itens) : 'Só as vendas';
    }

    private function tela(string $view)
    {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
