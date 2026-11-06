<?php

namespace App\Controllers\Financial;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Financeiro > Fornecedores > Créditos de fornecedores (TForm_CreditosFornec do desktop): extrato dos lançamentos de
 * crédito e débito dos fornecedores com o saldo, e os lançamentos manuais. Os dados vêm da API /credito_fornecedor.
 */
class Provider_credits extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Cadastros > Colaboradores > Configurar Permissões > Financeiro > Movimentação > Movimento de créditos/débitos > 111 - Fornecedores
    private const PERMISSAO_CONSULTAR = '111.01';
    private const PERMISSAO_NOVO = '111.02';
    private const PERMISSAO_ALTERAR = '111.03';
    private const PERMISSAO_EXCLUIR = '111.04';
    private const PERMISSAO_RELATORIOS = '111.05';

    private const ORDENACOES = ['codigo', 'data', 'fornecedor', 'credito', 'debito', 'valor', 'origem'];
    private const TIPOS = ['C' => 'Crédito', 'D' => 'Débito'];
    private const ORIGENS = ['manual' => 'Manual ou sem vínculo', 'baixa' => 'Baixa de pagamento', 'nota' => 'Nota fiscal'];

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/inputmask/jquery.inputmask.min.js', '/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Créditos de fornecedores',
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
            return redirect()->to(base_url('financial/provider_credits'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'financial/provider_credits') === false ? $anterior : base_url('modulos'));
    }

    public function index() {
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
        $this->scripts_m[] = '/dist/js/financial/provider_credits/index.js';
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR);
        return $this->tela('financial/provider_credits/index');
    }

    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/financial/provider_credits/create.js';
        // Novo a partir de um fornecedor (menu da listagem ou cadastro do fornecedor): o fornecedor já vem escolhido
        $this->context['fornecedor'] = (int) $this->request->getGet('fornecedor');
        return $this->tela('financial/provider_credits/form');
    }

    public function edit($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/financial/provider_credits/edit.js';
        $this->context['id'] = $id;
        return $this->tela('financial/provider_credits/form');
    }

    public function view($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/financial/provider_credits/view.js';
        $this->context['id'] = $id;
        return $this->tela('financial/provider_credits/form');
    }

    /**
     * Exporta os lançamentos com os mesmos filtros, filtro avançado e ordem da listagem (o "Relatórios" do desktop).
     * GET financial/provider_credits/exportar/{csv|xlsx|pdf}?texto=&fornecedor=&fornecedor_texto=&tipo=&origem=
     *     &valor_inicial=&valor_final=&data_inicial=&data_final=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
     * Planilha e CSV seguem as colunas escolhidas na grid; o PDF é o extrato com o resumo dos saldos.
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
        $data = fn($c) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g($c)) ? $g($c) : '';
        $valor = fn($c) => preg_match('/^\d+(\.\d{1,2})?$/', $g($c)) ? $g($c) : '';
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) || in_array($g('ordem'), explode(',', $colunas), true) ? $g('ordem') : 'data';
        $direcao = $g('direcao') === 'asc' ? 'asc' : 'desc';
        $filtros = array_filter([
            'texto' => $g('texto'),
            'fornecedor' => ctype_digit($g('fornecedor')) ? $g('fornecedor') : '',
            'tipo' => array_key_exists($g('tipo'), self::TIPOS) ? $g('tipo') : '',
            'origem' => array_key_exists($g('origem'), self::ORIGENS) ? $g('origem') : '',
            'valor_inicial' => $valor('valor_inicial'),
            'valor_final' => $valor('valor_final'),
            'data_inicial' => $data('data_inicial'),
            'data_final' => $data('data_final'),
            'avancado' => $g('avancado'),
        ], fn($v) => $v !== '');

        // O PDF sempre traz o saldo do fornecedor logo depois de cada lançamento
        $consulta = $formato === 'pdf' ? 'codigo,data,fornecedor,credito,debito,saldo_apos,historico,origem' : $colunas;
        $resposta = $this->curl->request('GET', 'credito_fornecedor/', [
            'http_errors' => false,
            'query' => array_merge($filtros, array_filter(['colunas' => $consulta]), [
                'offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())->setBody(strip_tags($dados->message ?? 'Filtro inválido.') . ' Volte, ajuste e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação dos créditos de fornecedores agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'creditos-de-fornecedores-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros, $g('fornecedor_texto'), $g('avancado_texto'));
        $origem = fn($r) => self::ORIGENS[$r->origem ?? 'manual'] ?? '';
        $fornecedor = fn($r) => trim(($r->fornecedor ?? '') . ' - ' . ($r->fornecedor_nome ?? ''));
        $moedaLanc = fn($r) => isset($r->moeda) && $r->moeda ? trim($r->moeda->simbolo . ' ' . number_format((float) ($r->moeda->valor_moeda ?? 0), 2, ',', '.') . ' (cotação ' . number_format((float) $r->moeda->indice, 4, ',', '.') . ')') : '';

        if ($formato === 'pdf') {
            $moeda = fn($v) => $v === null || $v === '' || (float) $v == 0 ? '' : number_format((float) $v, 2, ',', '.');
            $colunasPdf = [
                ['titulo' => 'Cód.', 'largura' => '7%', 'classe' => 'num'],
                ['titulo' => 'Data', 'largura' => '9%'],
                ['titulo' => 'Fornecedor / histórico', 'largura' => '50%'],
                ['titulo' => 'Crédito', 'largura' => '11%', 'classe' => 'num'],
                ['titulo' => 'Débito', 'largura' => '11%', 'classe' => 'num'],
                ['titulo' => 'Saldo do fornecedor', 'largura' => '12%', 'classe' => 'num'],
            ];
            $linhas = array_map(fn($r) => [
                $r->codigo, self::data($r->data ?? null),
                ['texto' => $fornecedor($r), 'sub' => mb_strimwidth((string) ($r->historico ?? ''), 0, 160, '…') . ' · ' . $origem($r)],
                $moeda($r->credito ?? 0), $moeda($r->debito ?? 0), number_format((float) ($r->saldo_apos ?? 0), 2, ',', '.'),
            ], $dados->data);
            $resumo = $dados->resumo ?? null;
            if ($resumo) {
                $linhas[] = ['', '', ['texto' => 'Totais', 'sub' => 'Saldo anterior ' . number_format((float) $resumo->anterior, 2, ',', '.') . ' · saldo final ' . number_format((float) $resumo->final, 2, ',', '.')],
                    number_format((float) $resumo->creditos, 2, ',', '.'), number_format((float) $resumo->debitos, 2, ',', '.'), ''];
            }
            return $exportacao->pdf($arquivo, 'Extrato de créditos de fornecedores', $colunasPdf, $linhas, $descricaoFiltros, 'landscape');
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('creditos_fornecedores', explode(',', $colunas), $dados->data, $colunasTexto, [
                'fornecedor' => fn($c) => [['Cód. fornecedor', fn($r) => (int) $r->fornecedor, false], ['Fornecedor', fn($r) => (string) ($r->fornecedor_nome ?? ''), false]],
                'origem' => fn($c) => [[$c->rotulo, $origem, false]],
                'historico' => fn($c) => [[$c->rotulo, fn($r) => (string) ($r->historico ?? ''), false]],
                'moeda_lanc' => fn($c) => [[$c->rotulo, $moedaLanc, false]],
                'moeda' => fn($c) => [[$c->rotulo, fn($r) => isset($r->{$c->dado}) && $r->{$c->dado} !== null ? (float) $r->{$c->dado} : '', false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Créditos de fornecedores', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        $linhas = [['Código', 'Data', 'Cód. fornecedor', 'Fornecedor', 'Crédito', 'Débito', 'Histórico', 'Origem']];
        foreach ($dados->data as $r) {
            $linhas[] = [$r->codigo, self::data($r->data ?? null), (int) $r->fornecedor, (string) ($r->fornecedor_nome ?? ''), (float) ($r->credito ?? 0), (float) ($r->debito ?? 0),
                (string) ($r->historico ?? ''), $origem($r)];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Créditos de fornecedores', $linhas, $descricaoFiltros, [], 'C2');
    }

    private function descreverFiltros(array $f, string $fornecedorTexto, string $avancadoTexto): string
    {
        $partes = [];
        if (isset($f['data_inicial']) || isset($f['data_final'])) {
            $partes[] = 'Período: ' . (isset($f['data_inicial']) ? self::data($f['data_inicial']) : 'início') . ' a ' . (isset($f['data_final']) ? self::data($f['data_final']) : 'hoje');
        }
        if (isset($f['fornecedor'])) {
            $partes[] = 'Fornecedor: ' . ($fornecedorTexto !== '' ? $fornecedorTexto : $f['fornecedor']);
        }
        if (isset($f['tipo'])) $partes[] = self::TIPOS[$f['tipo']] . 's';
        if (isset($f['origem'])) $partes[] = 'Origem: ' . self::ORIGENS[$f['origem']];
        if (isset($f['valor_inicial']) || isset($f['valor_final'])) {
            $partes[] = 'Valor ' . (isset($f['valor_inicial']) ? 'de ' . number_format((float) $f['valor_inicial'], 2, ',', '.') : '') . (isset($f['valor_final']) ? ' até ' . number_format((float) $f['valor_final'], 2, ',', '.') : '');
        }
        if (isset($f['texto'])) $partes[] = 'Busca: "' . $f['texto'] . '"';
        if (isset($f['avancado'])) $partes[] = 'Filtro avançado: ' . mb_strimwidth($avancadoTexto !== '' ? $avancadoTexto : 'sim', 0, 400, '…');
        return $partes ? implode(' · ', $partes) : 'Todos os lançamentos';
    }

    // Datas "0000-00-00" do desktop ficam em branco
    private static function data($data): string
    {
        return $data && substr((string) $data, 0, 4) > '1900' ? date('d/m/Y', strtotime(substr((string) $data, 0, 10))) : '';
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
