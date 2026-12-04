<?php

namespace App\Controllers\Sales;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Vendas > Comissões > Gerenciador de comissões (desktop VENDAS/GerencComiss.pas; decisões em api/docs/comissoes/decisoes.md).
 * Lista as comissões a pagar (principal.comis_pgto), libera/bloqueia à mão, ajusta o valor, gera e estorna o pagamento.
 * Os dados e as ações vêm de /comissao_gerenciador da API, que confere de novo cada permissão:
 *   072.01 acessar · .02 outros vendedores · .03 liberar/bloquear, ajustar, gerar e estornar pagamento · .04 dados restritos ·
 *   .05 base efetiva · .06 produtos e serviços no relatório em PDF · .07 total com desconto dos itens · .08 exportação ·
 *   365.01 relatório em PDF · 115.04 excluir título (estorno).
 */
class Commissions extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Cadastros > Colaboradores > Configurar Permissões > Venda e Faturamento > Faturamento > Comissões > 072 - Gerenciador de comissão
    private const PERMISSAO_CONSULTAR = '072.01';
    private const PERMISSAO_OUTROS_VENDEDORES = '072.02';
    private const PERMISSAO_RESTRITOS = '072.04';
    private const PERMISSAO_BASE_EFETIVA = '072.05';
    private const PERMISSAO_ITENS_RELATORIO = '072.06';
    private const PERMISSAO_EXPORTAR = '072.08';
    // Opção "Contas a receber do vendedor" do relatório: consultar o contas a receber (a API confere de novo, com a 072.04)
    private const PERMISSAO_RECEBER = '102.01';
    private const SITUACOES_RECEBER = ['pendentes' => 'Pendentes', 'recebidos' => 'Recebidos', 'perdidos' => 'Perdidos', 'caucao' => 'Caução', 'cartorio' => 'Cartório', 'todos' => 'Todos'];
    // Venda e Faturamento > Relatório Gerencial > 365 - Relatório de comissões
    private const PERMISSAO_RELATORIO = '365.01';

    private const TIPOS_DATA = [
        'cadastro' => 'Cadastro', 'vencimento' => 'Vencimento', 'liberacao' => 'Liberação',
        'pagamento' => 'Pagamento ao vendedor', 'pagamento_titulo' => 'Pagamento do título',
    ];
    private const ORDENACOES = [
        'codigo', 'data_cadastro', 'faturamento', 'vendedor', 'parcela', 'transacao', 'vencimento', 'base', 'percentual', 'comissao',
        'comissao_paga', 'data_pgto', 'liberacao', 'empresa', 'cliente_fantasia', 'cidade', 'pedido', 'total_produtos', 'total_servicos',
        'pgto_titulo', 'prazo_medio', 'placa', 'tipo_recebimento', 'centro_custo', 'projeto',
    ];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Gerenciador de comissões',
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
            return redirect()->to(base_url('sales/commissions'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'sales/commissions') === false ? $anterior : base_url('modulos'));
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
        $this->scripts_m[] = '/dist/js/sales/commissions/index.js';
        $usuario = session()->get('user_data') ?? [];
        $this->context['tipos_data'] = self::TIPOS_DATA;
        $this->context['restritos'] = has_permission(self::PERMISSAO_RESTRITOS);
        $this->context['base_efetiva'] = has_permission(self::PERMISSAO_BASE_EFETIVA);
        $this->context['outros_vendedores'] = has_permission(self::PERMISSAO_OUTROS_VENDEDORES);
        // Produtos e serviços no relatório e na planilha (072.06, com os dados restritos da 072.04)
        $this->context['itens_relatorio'] = has_permission(self::PERMISSAO_ITENS_RELATORIO) && $this->context['restritos'];
        $this->context['usuario'] = ['codigo' => (int) ($usuario['id'] ?? 0), 'nome' => (string) ($usuario['nome'] ?? '')];
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('sales/commissions/index', $this->context);
    }

    /** Parâmetros da API a partir da querystring da tela (os mesmos da grid). */
    private function filtros(): array
    {
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $data = fn($c) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g($c)) ? $g($c) : '';
        $lista = fn($c, $padrao) => preg_match($padrao, $g($c)) ? $g($c) : '';
        return array_filter([
            'vendedor' => $lista('vendedor', '/^\d+$/'),
            'filial' => $lista('filial', '/^\d+$/'),
            'liberado' => $lista('liberado', '/^[SN]$/'),
            'pago' => $lista('pago', '/^[SN]$/'),
            'tipo_data' => array_key_exists($g('tipo_data'), self::TIPOS_DATA) ? $g('tipo_data') : '',
            'data_inicial' => $data('data_inicial'),
            'data_final' => $data('data_final'),
            'faturamento' => $lista('faturamento', '/^\d{1,12}$/'),
            'parcela' => $lista('parcela', '/^\d{1,4}$/'),
            'base' => $lista('base', '/^(efetiva|venda)$/'),
            // Opção do relatório e da planilha: clientes de atacado (A) ou de varejo (V)
            'atacado_varejo' => $lista('atacado_varejo', '/^[AV]$/'),
            'texto' => mb_substr($g('texto'), 0, 100),
            'avancado' => $g('avancado'),
        ], fn($v) => $v !== '');
    }

    /**
     * Exporta as comissões com os filtros, o filtro avançado e a ordem da grid.
     * GET sales/commissions/exportar/{csv|xlsx|pdf}?<filtros>&colunas=&ordem=&direcao=&avancado_texto=&vendedor_nome=&filial_nome=
     *     &com_itens=1&exibir_regra=1&pagina_vendedor=1&mostrar_parcela=0|1&atacado_varejo=A|V
     *     &contas_receber=1&receber_situacao=pendentes|recebidos|perdidos|caucao|cartorio|todos&receber_<lancamento|vencimento|recebimento>_<inicio|fim>
     * Planilha e CSV (072.08) seguem as colunas escolhidas; o PDF (365.01) é o relatório agrupado por vendedor. Opções (modal
     * antes do PDF e da planilha): com_itens = produtos e serviços de cada comissão (072.06 + 072.04; na planilha, a aba
     * "Itens"; o CSV não tem itens), exibir_regra = a regra de comissão que o cálculo aplica hoje em cada item (código e %,
     * calculada pela API como o Gerador de comissões; só com os itens), pagina_vendedor = uma página por vendedor no PDF, mostrar_parcela = coluna da parcela
     * no PDF (padrão sim), atacado_varejo = só clientes de atacado ou de varejo, contas_receber = "Contas a receber do
     * vendedor" do desktop (títulos dos clientes com o CPF de cada vendedor do relatório; 072.04 + 102.01; no PDF depois
     * das comissões de cada vendedor, na planilha a aba "Contas a receber").
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao($formato === 'pdf' ? self::PERMISSAO_RELATORIO : self::PERMISSAO_EXPORTAR)) {
            return $negado;
        }

        $g = fn($c) => trim((string) $this->request->getGet($c));
        $filtros = $this->filtros();
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) ? $g('ordem') : 'data_cadastro';
        $direcao = $g('direcao') === 'desc' ? 'desc' : 'asc';
        // O relatório em PDF sai agrupado por vendedor (dentro dele, na ordem da grid)
        $ordemApi = $formato === 'pdf' ? [['campo' => 'vendedor', 'ordem' => 'asc']] : [['campo' => $ordem, 'ordem' => $direcao]];
        // Com 072.06 o PDF e a planilha listam os produtos e serviços de cada comissão quando pedido (a API confere de novo a 072.06 e a 072.04)
        $comItens = in_array($formato, ['pdf', 'xlsx'], true) && $g('com_itens') === '1' && has_permission(self::PERMISSAO_ITENS_RELATORIO);
        $comRegra = $comItens && $g('exibir_regra') === '1';

        $resposta = $this->curl->request('GET', 'comissao_gerenciador/', [
            'http_errors' => false,
            'query' => array_merge($filtros, array_filter(['colunas' => $formato === 'pdf' ? '' : $colunas, 'itens' => $comItens ? '1' : '', 'regra' => $comRegra ? '1' : '']), [
                'offset' => 0, 'limit' => -1, 'ordem' => json_encode($ordemApi),
            ]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())
                ->setBody(strip_tags(str_replace('<br>', ' ', $dados->message ?? 'Não foi possível exportar.')) . ' Volte, ajuste e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação das comissões agora. Volte e tente novamente.');
        }

        // Contas a receber do vendedor (opção do PDF e da planilha): os vendedores do relatório e o do filtro
        $receber = null;
        if (in_array($formato, ['pdf', 'xlsx'], true) && $g('contas_receber') === '1') {
            foreach ([self::PERMISSAO_RESTRITOS, self::PERMISSAO_RECEBER] as $codigo) {
                if ($negado = $this->semPermissao($codigo)) {
                    return $negado;
                }
            }
            $receber = $this->contasReceber($dados->data, (int) ($filtros['vendedor'] ?? 0));
            if (is_string($receber)) {
                return $this->response->setStatusCode(502)->setBody($receber);
            }
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'comissoes-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros, $dados, $receber);

        if ($formato === 'pdf') {
            return $this->pdf($exportacao, $arquivo, $dados, $descricaoFiltros, [
                'pagina_vendedor' => $g('pagina_vendedor') === '1', 'parcela' => $g('mostrar_parcela') !== '0', 'receber' => $receber,
            ]);
        }
        // Abas a mais da planilha: "Itens" (uma linha por produto/serviço de cada comissão) e "Contas a receber"
        $abasExtras = [];
        if ($formato === 'xlsx' && !empty($dados->itens)) {
            $abasExtras['Itens'] = $this->linhasItensPlanilha($dados->data, !empty($dados->itens_total_visivel), !empty($dados->itens_regra));
        }
        if ($formato === 'xlsx' && $receber) {
            $abasExtras['Contas a receber'] = $this->linhasReceberPlanilha($receber);
        }

        $data = fn($v) => !empty($v) && substr((string) $v, 0, 4) > '1900' ? date('d/m/Y', strtotime(substr((string) $v, 0, 10))) : '';
        $valor = fn($v) => $v === null || $v === '' ? '' : (float) $v;
        $faturamento = fn($r) => $r->numero_nf !== null && $r->numero_nf !== '' ? trim(($r->serie ?? '') . ' ' . $r->numero_nf) : '';
        $cliente = fn($r) => trim((string) ($r->cliente_fantasia ?? '')) !== '' ? $r->cliente_fantasia : (string) ($r->cliente_nome ?? '');

        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('vendas_comissoes', explode(',', $colunas), $dados->data, $colunasTexto, [
                'faturamento' => fn($c) => [
                    ['Faturamento', $faturamento, true],
                    ['Cliente', $cliente, false],
                    ['Situação', fn($r) => self::situacao($r), false],
                ],
                'vendedor' => fn($c) => [[$c->rotulo, fn($r) => (string) ($r->vendedor_nome ?? ''), false]],
                'parcela' => fn($c) => [[$c->rotulo, fn($r) => (string) ($r->parcela_texto ?? ''), true]],
                'liberacao' => fn($c) => [
                    ['Liberada', fn($r) => ($r->liberado ?? '') === 'S' ? 'Sim' : 'Não', false],
                    ['Tipo de liberação', fn($r) => (string) ($r->tipo_lib_texto ?? ''), false],
                    ['Data de liberação', fn($r) => $data($r->data_lib ?? ''), false],
                ],
            ]);
            if ($linhas) {
                if ($formato === 'csv') return $exportacao->csv($arquivo, $linhas);
                return $abasExtras
                    ? $exportacao->xlsxAbas($arquivo, 'Comissões', ['Comissões' => ['linhas' => $linhas, 'texto' => $colunasTexto, 'congelar' => 'C2']] + $abasExtras, $descricaoFiltros)
                    : $exportacao->xlsx($arquivo, 'Comissões', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        $linhas = [['Código', 'Cadastro', 'Faturamento', 'Cliente', 'Vendedor/indicação', 'Parcela', 'Transação', 'Vencimento', 'Base de cálculo', 'Comis. (%)',
            'Comissão', 'Comissão paga', 'Pagamento gerado em', 'Liberada', 'Tipo de liberação', 'Data de liberação', 'Situação']];
        foreach ($dados->data as $r) {
            $linhas[] = [
                (int) $r->codigo, $data($r->data_cadastro ?? ''), $faturamento($r), $cliente($r), (string) ($r->vendedor_nome ?? ''), (string) ($r->parcela_texto ?? ''),
                (string) ($r->transacao_tipo ?? ''), $data($r->vencimento ?? ''), $valor($r->base ?? null), $valor($r->percentual ?? null), $valor($r->comissao ?? null),
                $valor($r->comissao_paga ?? null), $data($r->data_pgto ?? ''), ($r->liberado ?? '') === 'S' ? 'Sim' : 'Não', (string) ($r->tipo_lib_texto ?? ''),
                $data($r->data_lib ?? ''), self::situacao($r),
            ];
        }
        if ($formato === 'csv') return $exportacao->csv($arquivo, $linhas);
        return $abasExtras
            ? $exportacao->xlsxAbas($arquivo, 'Comissões', ['Comissões' => ['linhas' => $linhas, 'texto' => [3, 6], 'congelar' => 'C2']] + $abasExtras, $descricaoFiltros)
            : $exportacao->xlsx($arquivo, 'Comissões', $linhas, $descricaoFiltros, [3, 6], 'C2');
    }

    /**
     * "Contas a receber do vendedor" (desktop RelComiss): GET /comissao_gerenciador/contas_receber_vendedor com os vendedores
     * das comissões do relatório (e o do filtro, mesmo sem comissão), a situação e os períodos escolhidos. Devolve o objeto
     * da API ou o texto do erro.
     */
    private function contasReceber(array $registros, int $vendedorFiltro)
    {
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $vendedores = array_values(array_unique(array_filter(array_merge(array_map(fn($r) => (int) ($r->vendedor ?? 0), $registros), [$vendedorFiltro]))));
        if (!$vendedores) {
            return (object) ['vendedores' => [], 'situacao' => 'pendentes', 'situacao_texto' => 'Pendentes'];
        }
        $query = ['vendedores' => implode(',', array_slice($vendedores, 0, 300)),
            'situacao' => array_key_exists($g('receber_situacao'), self::SITUACOES_RECEBER) ? $g('receber_situacao') : 'pendentes'];
        foreach (['lancamento', 'vencimento', 'recebimento'] as $campo) {
            foreach (['inicio', 'fim'] as $ponta) {
                $v = $g("receber_{$campo}_{$ponta}");
                if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $v)) $query["{$campo}_{$ponta}"] = $v;
            }
        }
        $resposta = $this->curl->request('GET', 'comissao_gerenciador/contas_receber_vendedor', ['http_errors' => false, 'query' => $query]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->vendedores)) {
            return strip_tags(str_replace('<br>', ' ', $dados->message ?? 'Não foi possível ler as contas a receber dos vendedores agora.')) . ' Volte e tente novamente.';
        }
        $dados->periodos = array_intersect_key($query, array_flip(['lancamento_inicio', 'lancamento_fim', 'vencimento_inicio', 'vencimento_fim', 'recebimento_inicio', 'recebimento_fim']));
        return $dados;
    }

    /** Aba "Contas a receber" da planilha: os títulos de cada vendedor. */
    private function linhasReceberPlanilha($receber): array
    {
        $data = fn($v) => !empty($v) ? date('d/m/Y', strtotime((string) $v)) : '';
        $linhas = [['Vendedor', 'Cliente', 'Documento', 'Parcela', 'Lançamento', 'Vencimento', 'Valor', 'Juros', 'Acréscimo', 'Desconto', 'Recebimento', 'Valor pago']];
        foreach ($receber->vendedores ?? [] as $v) {
            foreach ($v->titulos ?? [] as $t) {
                $linhas[] = [$v->vendedor . ' - ' . $v->nome, (string) ($t->cliente_nome ?? ''), (string) ($t->documento ?? ''), (string) ($t->parcela ?? ''),
                    $data($t->lancamento), $data($t->vencimento), (float) $t->valor, (float) $t->juros, (float) $t->acrescimo, (float) $t->desconto,
                    $data($t->data_pgto), (float) $t->valor_pago];
            }
        }
        return ['linhas' => $linhas, 'texto' => [1, 2, 3, 4], 'congelar' => 'B2'];
    }

    /** Bloco "Contas a receber do vendedor" do PDF, depois das comissões do vendedor (como o desktop). */
    private function blocoReceber($v, string $situacao): string
    {
        $e = fn($t) => esc((string) $t);
        $moeda = fn($x) => number_format((float) $x, 2, ',', '.');
        $data = fn($x) => !empty($x) ? date('d/m/Y', strtotime((string) $x)) : '';
        $titulo = '<p class="receber-titulo">Contas a receber do vendedor · ' . $e($v->nome) . ' · ' . $e(mb_strtolower($situacao)) . '</p>';
        if (empty($v->cpf_informado)) {
            return $titulo . '<p class="sub">Sem CPF no cadastro do vendedor: não há como ligar aos clientes.</p>';
        }
        if (empty($v->titulos)) {
            return $titulo . '<p class="sub">Nenhum título a receber dos clientes com o CPF deste vendedor.</p>';
        }
        $html = '';
        foreach (array_chunk($v->titulos, 100) as $bloco) {
            $html .= '<table class="lista receber"><thead><tr><th style="width:9%">Lançamento</th><th>Documento / cliente</th><th class="num" style="width:10%">Valor</th>'
                . '<th class="num" style="width:8%">Juros</th><th class="num" style="width:8%">Acréscimo</th><th class="num" style="width:8%">Desconto</th>'
                . '<th style="width:9%">Vencimento</th><th style="width:9%">Recebimento</th><th class="num" style="width:10%">Valor pago</th></tr></thead><tbody>';
            foreach ($bloco as $t) {
                $html .= '<tr><td>' . $e($data($t->lancamento)) . '</td><td>' . $e($t->documento ?? '') . ($t->parcela ? ' <span class="sub">parcela ' . $e($t->parcela) . '</span>' : '')
                    . '<div class="sub">' . $e($t->cliente_nome ?? '') . '</div></td><td class="num">' . $moeda($t->valor) . '</td><td class="num">' . $moeda($t->juros) . '</td>'
                    . '<td class="num">' . $moeda($t->acrescimo) . '</td><td class="num">' . $moeda($t->desconto) . '</td><td>' . $e($data($t->vencimento)) . '</td>'
                    . '<td>' . $e($data($t->data_pgto)) . '</td><td class="num">' . $moeda($t->valor_pago) . '</td></tr>';
            }
            $html .= '</tbody></table>';
        }
        // Poucos títulos: o título do bloco não fica sozinho no fim da página
        $fechar = '';
        if (count($v->titulos) <= 15) {
            $html = '<div class="receber-bloco">' . $titulo . $html;
            $titulo = '';
            $fechar = '</div>';
        }
        $tt = $v->totais;
        $html .= '<p class="subtotal">Contas a receber: ' . (int) $tt->quantidade . ' título' . ((int) $tt->quantidade === 1 ? '' : 's') . ' · valor <b>' . $moeda($tt->valor) . '</b>'
            . ' · juros ' . $moeda($tt->juros) . ' · acréscimo ' . $moeda($tt->acrescimo) . ' · desconto ' . $moeda($tt->desconto) . ' · pago <b>' . $moeda($tt->valor_pago) . '</b></p>'
            . $fechar;
        return $titulo . $html;
    }

    /** Aba "Itens" da planilha: a comissão (código, faturamento, vendedor) e cada produto/serviço que a formou. */
    private function linhasItensPlanilha(array $registros, bool $comTotal, bool $comRegra = false): array
    {
        $cab = ['Comissão', 'Faturamento', 'Vendedor/indicação', 'Cliente', 'Parcela', 'Tipo', 'Código', 'Produto/serviço', 'Pedido', 'Quantidade'];
        if ($comTotal) $cab[] = 'Total do item';
        array_push($cab, 'Base', 'Comis. (%)', 'Comissão do item');
        if ($comRegra) array_push($cab, 'Regra de hoje', '% da regra de hoje');
        $linhas = [$cab];
        foreach ($registros as $r) {
            $fat = $r->numero_nf !== null && $r->numero_nf !== '' ? trim(($r->serie ?? '') . ' ' . $r->numero_nf) : '';
            $cliente = trim((string) ($r->cliente_fantasia ?? '')) !== '' ? $r->cliente_fantasia : (string) ($r->cliente_nome ?? '');
            foreach ($r->itens ?? [] as $i) {
                $linha = [(int) $r->codigo, $fat, (string) ($r->vendedor_nome ?? ''), $cliente, (string) ($r->parcela_texto ?? ''), (string) ($i->tipo ?? ''),
                    (string) ($i->item ?? ''), (string) ($i->descricao ?? ''), $i->pedido ? (int) $i->pedido : '', $i->quantidade === null ? '' : (float) $i->quantidade];
                if ($comTotal) $linha[] = $i->total === null ? '' : (float) $i->total;
                array_push($linha, (float) ($i->base ?? 0), (float) ($i->percentual ?? 0), (float) ($i->comissao ?? 0));
                if ($comRegra) array_push($linha, self::textoRegra($i->regra ?? null), isset($i->regra->percentual) ? (float) $i->regra->percentual : '');
                $linhas[] = $linha;
            }
        }
        return ['linhas' => $linhas, 'texto' => [2, 5, 7], 'congelar' => 'C2'];
    }

    /** Regra do item no relatório: "12 - Descrição" ou "Sem regra" (sem cálculo: vazio). */
    private static function textoRegra($regra): string
    {
        if (!$regra) return '';
        if (empty($regra->codigo)) return 'Sem regra';
        return trim($regra->codigo . (!empty($regra->descricao) ? ' - ' . $regra->descricao : ''));
    }

    /** Selos da linha em texto (paga, devolução, cancelada, faturamento ou título excluído). */
    private static function situacao($r): string
    {
        $s = $r->selos ?? null;
        if (!$s) return '';
        $partes = [];
        if (!empty($s->paga)) $partes[] = 'Paga';
        if (!empty($s->devolucao)) $partes[] = 'Devolução';
        if (!empty($s->cancelada)) $partes[] = 'Faturamento cancelado';
        if (!empty($s->faturamento_excluido)) $partes[] = 'Faturamento excluído';
        if (!empty($s->titulo_excluido)) $partes[] = 'Título excluído';
        return implode(', ', $partes);
    }

    /** PDF "Relatório de comissões": uma tabela por vendedor/indicação, com o subtotal de cada um e o total geral. */
    private function pdf(Exportacao $exportacao, string $arquivo, $dados, string $descricaoFiltros, array $opcoes = [])
    {
        $porPagina = !empty($opcoes['pagina_vendedor']);
        $comParcela = $opcoes['parcela'] ?? true;
        // Contas a receber do vendedor: por código do vendedor (os sem comissão no relatório saem no fim)
        $receber = $opcoes['receber'] ?? null;
        $receberPor = [];
        foreach ($receber->vendedores ?? [] as $v) {
            $receberPor[(int) $v->vendedor] = $v;
        }
        $e = fn($t) => esc((string) $t);
        $moeda = fn($v) => $v === null ? '—' : number_format((float) $v, 2, ',', '.');
        $data = fn($v) => !empty($v) && substr((string) $v, 0, 4) > '1900' ? date('d/m/Y', strtotime(substr((string) $v, 0, 10))) : '';
        $restritos = !empty($dados->restritos);
        $baseVenda = ($dados->base_exibida ?? 'venda') === 'venda';
        // Produtos e serviços de cada comissão (072.06; a API só os devolve com 072.06 e 072.04); total do item só com 072.07
        $comItens = !empty($dados->itens);
        $totalItens = !empty($dados->itens_total_visivel);

        $grupos = [];
        foreach ($dados->data as $r) {
            $chave = (int) ($r->vendedor ?? 0);
            if (!isset($grupos[$chave])) {
                $grupos[$chave] = ['nome' => (string) ($r->vendedor_nome ?? ('Colaborador ' . $chave)), 'indicacao' => ($r->vendedor_tipo ?? '') === 'I', 'linhas' => []];
            }
            $grupos[$chave]['linhas'][] = $r;
        }

        $cabecalho = '<table class="lista"><thead><tr><th style="width:8%">Cadastro</th><th style="width:' . ($comParcela ? 20 : 27) . '%">Faturamento / cliente</th>' . ($comParcela ? '<th style="width:7%">Parcela</th>' : '')
            . '<th style="width:8%">Vencimento</th><th class="num" style="width:10%">Base</th><th class="num" style="width:6%">%</th><th class="num" style="width:10%">Comissão</th>'
            . '<th class="num" style="width:10%">Paga</th><th style="width:9%">Pago em</th><th>Liberação</th></tr></thead><tbody>';
        $html = '';
        $geral = ['qtd' => 0, 'comissao' => 0.0, 'paga' => 0.0];
        $primeiroGrupo = true;
        foreach ($grupos ?: [] as $codigo => $grupo) {
            $soma = ['comissao' => 0.0, 'paga' => 0.0];
            // "Uma página por vendedor": cada vendedor começa numa página nova (o primeiro segue o resumo)
            $html .= '<h3' . ($porPagina && !$primeiroGrupo ? ' style="page-break-before:always"' : '') . '>' . $e($codigo . ' - ' . $grupo['nome']) . ($grupo['indicacao'] ? ' <small>(indicação)</small>' : '') . '</h3>';
            // Tabelas de até 100 linhas: o Dompdf consome muita memória numa tabela única com milhares de linhas
            foreach (array_chunk($grupo['linhas'], 100) as $bloco) {
                $html .= $cabecalho;
                foreach ($bloco as $r) {
                    $soma['comissao'] += (float) ($r->comissao ?? 0);
                    $soma['paga'] += (float) ($r->comissao_paga ?? 0);
                    $fat = $r->numero_nf !== null && $r->numero_nf !== '' ? trim(($r->serie ?? '') . ' ' . $r->numero_nf) : 'Faturamento ' . ((int) ($r->nota ?? 0) ?: '');
                    $cliente = trim((string) ($r->cliente_fantasia ?? '')) !== '' ? $r->cliente_fantasia : ($r->cliente_nome ?? '');
                    $situacao = self::situacao($r);
                    $liberacao = ($r->liberado ?? '') === 'S' ? 'Liberada' . (!empty($r->tipo_lib_texto) ? ' (' . $r->tipo_lib_texto . ')' : '') . (!empty($r->data_lib) ? ' ' . $data($r->data_lib) : '') : 'Bloqueada';
                    $html .= '<tr' . ((float) ($r->comissao ?? 0) < 0 ? ' class="neg"' : '') . '><td>' . $e($data($r->data_cadastro ?? '')) . '</td>'
                        . '<td>' . $e($fat) . '<div class="sub">' . $e($cliente) . ($situacao !== '' ? ' · ' . $e($situacao) : '') . '</div></td>'
                        . ($comParcela ? '<td>' . $e($r->parcela_texto ?? '') . '</td>' : '') . '<td>' . $e($data($r->vencimento ?? '')) . '</td>'
                        . '<td class="num">' . $moeda($r->base ?? 0) . '</td><td class="num">' . ($r->percentual === null ? '—' : number_format((float) $r->percentual, 2, ',', '.')) . '</td>'
                        . '<td class="num">' . $moeda($r->comissao ?? null) . '</td><td class="num">' . $moeda($r->comissao_paga ?? null) . '</td>'
                        . '<td>' . $e($data($r->data_pgto ?? '')) . '</td><td>' . $e($liberacao) . '</td></tr>';
                    if ($comItens) {
                        $html .= $this->linhaItens($r->itens ?? [], $totalItens, $comParcela ? 9 : 8, !empty($dados->itens_regra));
                    }
                }
                $html .= '</tbody></table>';
            }
            $qtd = count($grupo['linhas']);
            $geral['qtd'] += $qtd;
            $geral['comissao'] += $soma['comissao'];
            $geral['paga'] += $soma['paga'];
            $primeiroGrupo = false;
            $html .= '<p class="subtotal">' . $e($grupo['nome']) . ': ' . $qtd . ' comiss' . ($qtd === 1 ? 'ão' : 'ões')
                . ($restritos ? ' · comissão <b>' . $moeda($soma['comissao']) . '</b> · paga <b>' . $moeda($soma['paga']) . '</b> · a pagar <b>' . $moeda($soma['comissao'] - $soma['paga']) . '</b>' : '')
                . '</p>';
            if (isset($receberPor[$codigo])) {
                $html .= $this->blocoReceber($receberPor[$codigo], (string) ($receber->situacao_texto ?? ''));
                unset($receberPor[$codigo]);
            }
        }
        if (!$grupos) {
            $html .= '<p>Nenhuma comissão com os filtros aplicados.</p>';
        }
        foreach ($receberPor as $codigo => $v) {
            $html .= '<h3>' . $e($codigo . ' - ' . $v->nome) . '</h3>' . $this->blocoReceber($v, (string) ($receber->situacao_texto ?? ''));
        }
        if ($receber && !empty($receber->limite_excedido)) {
            $html .= '<p class="sub">Contas a receber: mostrados os primeiros ' . number_format((int) ($receber->limite ?? 0), 0, ',', '.') . ' títulos; filtre por vendedor ou por período para ver os demais.</p>';
        }

        $t = $dados->totais ?? null;
        $resumo = '<table class="indicadores"><tr>'
            . '<td><span>Comissões</span><b>' . number_format((float) ($t->quantidade ?? $geral['qtd']), 0, ',', '.') . '</b></td>'
            . '<td><span>Base (' . ($baseVenda ? 'venda/parcela' : 'efetiva') . ')</span><b>' . $moeda($t->base ?? 0) . '</b></td>'
            . '<td><span>Comissão</span><b>' . ($restritos ? $moeda($t->comissao ?? 0) . ' <small>(' . number_format((float) ($t->percentual ?? 0), 2, ',', '.') . '%)</small>' : '—') . '</b></td>'
            . '<td><span>Paga</span><b>' . ($restritos ? $moeda($t->paga ?? 0) : '—') . '</b></td>'
            . '</tr></table>';

        $estilos = '.indicadores{width:100%;border-collapse:separate;border-spacing:6px 0;margin:0 -6px 8px}'
            . '.indicadores td{border:1px solid #d9dee5;border-radius:6px;padding:6px 8px;width:25%}'
            . '.indicadores span{display:block;font-size:8px;color:#5b6b7c}.indicadores b{font-size:13px;color:#1e1d3f}.indicadores small{font-size:8px;font-weight:normal}'
            . 'h3{font-size:10.5px;margin:10px 0 4px;color:#1e1d3f}h3 small{font-weight:normal;color:#5b6b7c}'
            . '.lista{width:100%;border-collapse:collapse;font-size:7.5px}.lista th{background:#eef1f4;text-align:left;padding:3px 4px}'
            . '.lista td{border-bottom:1px solid #e3e8ee;padding:3px 4px;vertical-align:top}.lista .num{text-align:right}.lista .sub{color:#5b6b7c;font-size:7px}'
            . '.lista tr.neg td{color:#b42318}.subtotal{font-size:8.5px;text-align:right;margin:3px 0 8px;color:#1e1d3f}'
            // Itens da comissão (072.06): tabela leve dentro da linha, sem o cabeçalho escuro da lista
            . 'table.lista tr.itens td{border-bottom:1px solid #e3e8ee;padding:0 4px 4px;background:#fff}'
            . 'table.lista table.itens-tabela{width:100%;border-collapse:collapse;font-size:7px;color:#3d4b5a}'
            . 'table.lista table.itens-tabela th{background:#f3f6fa;color:#5b6b7c;font-size:6.5px;font-weight:normal;text-transform:none;letter-spacing:0;text-align:left;padding:2px 3px}'
            . 'table.lista table.itens-tabela td{background:#fff;border-bottom:1px dotted #e3e8ee;padding:2px 3px}'
            . 'table.lista table.itens-tabela .num{text-align:right}'
            // Contas a receber do vendedor
            . '.receber-titulo{font-size:8.5px;font-weight:bold;color:#1e1d3f;margin:6px 0 3px;border-top:1px dashed #c8d0da;padding-top:5px}'
            . '.sub{color:#5b6b7c;font-size:7px}.receber-bloco{page-break-inside:avoid}';

        return $exportacao->pdf($arquivo, 'Relatório de comissões', [], [], $descricaoFiltros, 'landscape', [
            'corpo' => $resumo . $html, 'estilos' => $estilos, 'total' => count($dados->data),
        ]);
    }

    /** Linha com os produtos e serviços que formaram a comissão (relatório em PDF com 072.06). */
    private function linhaItens(array $itens, bool $comTotal, int $colunas = 9, bool $comRegra = false): string
    {
        $e = fn($t) => esc((string) $t);
        $moeda = fn($v) => number_format((float) $v, 2, ',', '.');
        if (!$itens) {
            return '<tr class="itens"><td></td><td colspan="' . $colunas . '"><span class="sub">Nenhum produto ou serviço registrado para esta comissão.</span></td></tr>';
        }
        $linhas = '';
        foreach ($itens as $i) {
            $qtd = $i->quantidade === null ? '' : rtrim(rtrim(number_format((float) $i->quantidade, 4, ',', '.'), '0'), ',');
            $linhas .= '<tr><td>' . $e($i->tipo ?? '') . '</td><td>' . $e($i->item ?? '') . '</td><td>' . $e($i->descricao ?? '') . (!empty($i->pedido) ? ' <span class="sub">(pedido ' . $e($i->pedido) . ')</span>' : '') . '</td>'
                . '<td class="num">' . $e($qtd) . '</td>'
                . ($comTotal ? '<td class="num">' . ($i->total === null ? '' : $moeda($i->total)) . '</td>' : '')
                . '<td class="num">' . $moeda($i->base ?? 0) . '</td><td class="num">' . number_format((float) ($i->percentual ?? 0), 2, ',', '.') . '</td>'
                . '<td class="num">' . $moeda($i->comissao ?? 0) . '</td>'
                . ($comRegra ? '<td>' . $e(self::textoRegra($i->regra ?? null)) . (isset($i->regra->percentual) && !empty($i->regra->codigo) ? ' <span class="sub">(' . number_format((float) $i->regra->percentual, 2, ',', '.') . '%)</span>' : '') . '</td>' : '')
                . '</tr>';
        }
        return '<tr class="itens"><td></td><td colspan="' . $colunas . '"><table class="itens-tabela"><thead><tr><th style="width:9%">Tipo</th><th style="width:11%">Código</th><th>Produto/serviço</th>'
            . '<th class="num" style="width:8%">Qtd.</th>' . ($comTotal ? '<th class="num" style="width:10%">Total c/ desc.</th>' : '')
            . '<th class="num" style="width:10%">Base</th><th class="num" style="width:6%">%</th><th class="num" style="width:10%">Comissão</th>'
            . ($comRegra ? '<th style="width:16%">Regra de hoje</th>' : '') . '</tr></thead><tbody>'
            . $linhas . '</tbody></table></td></tr>';
    }

    private function descreverFiltros(array $f, $dados, $receber = null): string
    {
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $dataBr = fn($d) => implode('/', array_reverse(explode('-', $d)));
        $partes = [];
        $vendedor = (int) ($dados->vendedor ?? ($f['vendedor'] ?? 0));
        if ($vendedor) {
            $partes[] = 'Vendedor/indicação: ' . ($g('vendedor_nome') !== '' ? mb_substr($g('vendedor_nome'), 0, 80) : $vendedor);
        }
        if (!empty($f['filial'])) $partes[] = 'Empresa: ' . ($g('filial_nome') !== '' ? mb_substr($g('filial_nome'), 0, 80) : $f['filial']);
        if (!empty($f['liberado'])) $partes[] = 'Liberadas: ' . ($f['liberado'] === 'S' ? 'sim' : 'não');
        if (!empty($f['pago'])) $partes[] = 'Pagas: ' . ($f['pago'] === 'S' ? 'sim' : 'não');
        if (!empty($f['data_inicial']) || !empty($f['data_final'])) {
            $tipo = self::TIPOS_DATA[$f['tipo_data'] ?? 'cadastro'] ?? 'Cadastro';
            $partes[] = $tipo . ': ' . (!empty($f['data_inicial']) ? $dataBr($f['data_inicial']) : 'início') . ' a ' . (!empty($f['data_final']) ? $dataBr($f['data_final']) : 'hoje');
        }
        if (!empty($f['faturamento'])) $partes[] = 'Faturamento: ' . $f['faturamento'];
        if (!empty($f['parcela'])) $partes[] = 'Parcela: ' . $f['parcela'];
        if (!empty($f['texto'])) $partes[] = 'Busca: "' . $f['texto'] . '"';
        if (!empty($f['atacado_varejo'])) $partes[] = 'Clientes: ' . ($f['atacado_varejo'] === 'A' ? 'atacado' : 'varejo');
        if (!empty($dados->itens)) $partes[] = 'Com os produtos e serviços';
        if (!empty($dados->itens_regra)) $partes[] = 'Com a regra de comissão que o cálculo aplica hoje em cada item';
        if ($receber) {
            $periodos = [];
            $p = (array) ($receber->periodos ?? []);
            foreach (['lancamento' => 'lançamento', 'vencimento' => 'vencimento', 'recebimento' => 'recebimento'] as $campo => $rotulo) {
                $ini = $p["{$campo}_inicio"] ?? '';
                $fim = $p["{$campo}_fim"] ?? '';
                if ($ini || $fim) $periodos[] = $rotulo . ' ' . ($ini ? 'de ' . $dataBr($ini) : '') . ($ini && $fim ? ' ' : '') . ($fim ? 'até ' . $dataBr($fim) : '');
            }
            $partes[] = 'Contas a receber do vendedor: ' . mb_strtolower((string) ($receber->situacao_texto ?? 'pendentes')) . ($periodos ? ' (' . implode('; ', $periodos) . ')' : '');
        }
        if (!empty($f['avancado'])) {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($g('avancado_texto') !== '' ? $g('avancado_texto') : 'sim', 0, 400, '…');
        }
        $partes[] = 'Base exibida: ' . (($dados->base_exibida ?? 'venda') === 'efetiva' ? 'efetiva' : 'venda/parcela');
        foreach ($dados->avisos ?? [] as $aviso) {
            $partes[] = $aviso;
        }
        return implode(' · ', $partes);
    }
}
