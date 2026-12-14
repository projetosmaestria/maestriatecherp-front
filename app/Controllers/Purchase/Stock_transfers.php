<?php

namespace App\Controllers\Purchase;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Compras e Estoque > Transferências entre setores: listagem (prévia, Mais ações, filtro avançado, colunas e exportação),
 * formulário (novo, alterar em aberto e visualizar com o histórico) e o relatório da transferência em PDF.
 * Como o desktop (VENDAS/TransferenciaEntreSetores.pas e CadTransferenciaEntreSetores.pas): não há exclusão; a em aberto
 * é efetuada (o estoque sai da origem e entra no destino) ou cancelada, e a efetuada é estornada.
 * API: /transferencia_setores (api/controllers/compra/transferencia_setores.js), estoque pela rotina única.
 */
class Stock_transfers extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Cadastros > Colaboradores > Configurar Permissões > Venda e Faturamento > Estoque > Movimentação interna > 053
    private const PERMISSAO_CONSULTAR = '053.01';
    private const PERMISSAO_NOVO = '053.02';
    private const PERMISSAO_ALTERAR = '053.03';
    private const PERMISSAO_RELATORIOS = '053.04';

    public const SITUACOES = ['A' => 'Em aberto', 'E' => 'Efetuada', 'C' => 'Cancelada', 'X' => 'Estornada'];
    private const ORDENACOES = ['codigo', 'data_mov', 'data_efetuacao', 'origem', 'destino', 'requerente', 'responsavel', 'situacao', 'empresa', 'centro_custo', 'producao', 'pedido', 'itens',
        'data_requisicao', 'data_impressao', 'data_transferencia', 'recebedor'];
    private const ROTA = 'purchase/stock_transfers';

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Transferências entre setores',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    /** Sem a permissão, volta com a mensagem padrão (para a listagem, se puder consultar). */
    private function semPermissao(string $codigo)
    {
        if (has_permission($codigo)) {
            return null;
        }
        session()->setFlashdata('error_permissao', aviso_permissao($codigo));
        if ($codigo !== self::PERMISSAO_CONSULTAR && has_permission(self::PERMISSAO_CONSULTAR)) {
            return redirect()->to(base_url(self::ROTA));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, self::ROTA) === false ? $anterior : base_url('modulos'));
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
        $this->scripts_m[] = '/dist/js/purchase/stock_transfers/index.js';
        $this->context['situacoes'] = self::SITUACOES;
        $this->context['setores'] = $this->setores();
        return $this->tela('purchase/stock_transfers/index');
    }

    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        array_unshift($this->scripts, '/plugins/select2/js/select2.full.min.js', '/plugins/select2/js/i18n/pt-BR.js');
        $this->scripts_m[] = '/dist/js/purchase/stock_transfers/create.js';
        return $this->tela('purchase/stock_transfers/form');
    }

    public function edit($codigo) {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        array_unshift($this->scripts, '/plugins/select2/js/select2.full.min.js', '/plugins/select2/js/i18n/pt-BR.js');
        $this->scripts_m[] = '/dist/js/purchase/stock_transfers/edit.js';
        $this->context['id'] = (int) $codigo;
        return $this->tela('purchase/stock_transfers/form');
    }

    public function view($codigo) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/purchase/stock_transfers/view.js';
        $this->context['id'] = (int) $codigo;
        return $this->tela('purchase/stock_transfers/form');
    }

    /** Setores do filtro: os das empresas liberadas, pela API da transferência, com o ativo (S/N). */
    private function setores(): array
    {
        $resposta = $this->curl->request('GET', 'transferencia_setores/setores', ['http_errors' => false]);
        $dados = json_decode((string) $resposta->getBody());
        $setores = [];
        foreach (($dados->data ?? []) as $s) {
            $setores[(int) $s->codigo] = ['nome' => trim((string) $s->nome), 'ativo' => ($s->ativo ?? 'S') === 'N' ? 'N' : 'S'];
        }
        return $setores;
    }

    /**
     * Relatório da transferência (botão Imprimir do desktop): cabeçalho com logo, dados, itens, lotes e as assinaturas
     * "Entregue por" / "Recebido por". Custo só com 053.08 e preço de venda (tabela padrão) só com 053.09 (a API confere).
     * GET purchase/stock_transfers/imprimir?codigos=1,2&valores=custo|preco|
     */
    public function imprimir()
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_RELATORIOS)) {
            return $negado;
        }
        $codigos = preg_match('/^[\d,]+$/', (string) $this->request->getGet('codigos')) ? (string) $this->request->getGet('codigos') : '';
        if ($codigos === '') {
            throw PageNotFoundException::forPageNotFound();
        }
        $valores = in_array($this->request->getGet('valores'), ['custo', 'preco'], true) ? $this->request->getGet('valores') : '';
        $resposta = $this->curl->request('GET', 'transferencia_setores/0/relatorio', ['http_errors' => false, 'query' => ['codigos' => $codigos, 'valores' => $valores]]);
        $dados = json_decode((string) $resposta->getBody());
        if ($erro = $this->erroApi($resposta, $dados, 'o relatório da transferência')) {
            return $erro;
        }
        $corpo = view('purchase/stock_transfers/relatorio_pdf', ['dados' => $dados]);
        $lista = $dados->data;
        $titulo = count($lista) === 1 ? 'Transferência entre setores nº ' . $lista[0]->codigo : 'Transferências entre setores (' . count($lista) . ')';
        $filtro = $valores !== '' && ($dados->valores ?? '') === ''
            ? 'Sem valores: você não tem a permissão para ver o ' . ($valores === 'custo' ? 'custo (053.08)' : 'preço de venda (053.09)')
            : (($dados->valores ?? '') === 'custo' ? 'Valores pelo custo médio gravado no item' : (($dados->valores ?? '') === 'preco' ? 'Valores pelo preço de venda da tabela padrão' : 'Sem valores'));
        return (new Exportacao($this->curl))->pdf('transferencia-' . str_replace(',', '-', mb_strimwidth($codigos, 0, 40, '')) . '-' . date('Ymd-Hi'), $titulo, [], [], $filtro, 'portrait', [
            'corpo' => $corpo,
            'total' => array_sum(array_map(fn($t) => count($t->itens ?? []), $lista)),
            'estilos' => '.dados td { padding: 2px 6px; vertical-align: top; } .dados td.r { color: #6b7280; width: 18%; } h2.secao { font-size: 10pt; color: #3d5170; margin: 12px 0 4px; }
                .assinaturas { width: 100%; margin-top: 36px; } .assinaturas td { width: 50%; text-align: center; padding: 0 16px; } .assinaturas .linha { border-top: 1px solid #374151; padding-top: 4px; }
                .quebra { page-break-after: always; } .totais td { font-weight: bold; background: #e5e9f0 !important; }',
        ]);
    }

    /**
     * Exporta as transferências com os mesmos filtros, filtro avançado e ordem da listagem (053.04). XLSX/CSV com as
     * colunas da grid do usuário; o PDF é a lista (o relatório de cada transferência sai pelo Imprimir).
     * GET purchase/stock_transfers/exportar/{csv|xlsx|pdf}?texto=&situacao=&origem=&destino=&requerente=&data_inicial=
     *     &data_final=&codigos=&avancado=&avancado_texto=&origem_texto=&destino_texto=&requerente_texto=&colunas=&ordem=&direcao=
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
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) || in_array($g('ordem'), explode(',', $colunas), true) ? $g('ordem') : 'codigo';
        $direcao = $g('direcao') === 'asc' ? 'asc' : 'desc';
        $situacoes = implode(',', array_filter(explode(',', $g('situacao')), fn($s) => isset(self::SITUACOES[$s])));
        $filtros = array_filter([
            'texto' => $g('texto'),
            'situacao' => $situacoes,
            'origem' => ctype_digit($g('origem')) ? $g('origem') : '',
            'destino' => ctype_digit($g('destino')) ? $g('destino') : '',
            'requerente' => ctype_digit($g('requerente')) ? $g('requerente') : '',
            'data_inicial' => $data('data_inicial'),
            'data_final' => $data('data_final'),
            'codigos' => preg_match('/^[\d,]+$/', $g('codigos')) ? $g('codigos') : '',
            'avancado' => $g('avancado'),
        ], fn($v) => $v !== '');
        $descricaoFiltros = $this->descreverFiltros($filtros, $g('origem_texto'), $g('destino_texto'), $g('requerente_texto'), $g('avancado_texto'));
        $ordemApi = json_encode([['campo' => $ordem, 'ordem' => $direcao]]);
        $exportacao = new Exportacao($this->curl);

        $resposta = $this->curl->request('GET', 'transferencia_setores/', [
            'http_errors' => false,
            'query' => array_merge($filtros, array_filter(['colunas' => $colunas]), ['offset' => 0, 'limit' => -1, 'ordem' => $ordemApi]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($erro = $this->erroApi($resposta, $dados, 'a exportação das transferências')) {
            return $erro;
        }
        $arquivo = 'transferencias-entre-setores-' . date('Ymd-Hi');
        $situacao = fn($r) => self::SITUACOES[$r->situacao ?? ''] ?? (string) ($r->situacao ?? '');
        $setor = fn($codigo, $nome) => $codigo ? $codigo . ' - ' . $nome : '';

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Nº', 'largura' => '6%', 'classe' => 'num'], ['titulo' => 'Data', 'largura' => '8%'], ['titulo' => 'Origem → destino', 'largura' => '22%'],
                ['titulo' => 'Requerente', 'largura' => '14%'], ['titulo' => 'Produtos', 'largura' => '6%', 'classe' => 'num direita'], ['titulo' => 'Histórico'],
                ['titulo' => 'Situação', 'largura' => '12%'],
            ];
            $cores = ['A' => '#2563eb', 'E' => '#15803d', 'C' => '#6b7280', 'X' => '#b45309'];
            $linhas = array_map(fn($r) => [
                (int) $r->codigo, self::data($r->data_mov ?? null),
                ['texto' => $setor($r->origem, $r->origem_nome ?? '') . ' → ' . $setor($r->destino, $r->destino_nome ?? ''), 'sub' => !empty($r->producao) ? 'OP ' . $r->producao : ''],
                (string) ($r->requerente_nome ?? ''), (int) ($r->itens ?? 0), mb_strimwidth((string) ($r->historico ?? ''), 0, 160, '…'),
                ['texto' => $situacao($r), 'cor' => $cores[$r->situacao ?? ''] ?? '#6b7280', 'sub' => !empty($r->data_efetuacao) ? self::data($r->data_efetuacao) . (!empty($r->responsavel_nome) ? ' · ' . $r->responsavel_nome : '') : ''],
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Transferências entre setores', $colunasPdf, $linhas, $descricaoFiltros, 'landscape');
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('transferencias_setores', explode(',', $colunas), $dados->data, $colunasTexto, [
                'setores' => fn($c) => [['Setor de origem', fn($r) => $setor($r->origem, $r->origem_nome ?? ''), false], ['Setor de destino', fn($r) => $setor($r->destino, $r->destino_nome ?? ''), false]],
                'historico' => fn($c) => [[$c->rotulo, fn($r) => (string) ($r->historico ?? ''), false]],
                'situacao_transf' => fn($c) => [[$c->rotulo, $situacao, false]],
                'produtos' => fn($c) => [[$c->rotulo, fn($r) => (string) ($r->col_produtos ?? ''), false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Transferências entre setores', $linhas, $descricaoFiltros, $colunasTexto, 'B2');
            }
        }

        $linhas = [['Nº', 'Data', 'Setor de origem', 'Setor de destino', 'Requerente', 'Centro de custo', 'OP', 'Pedido', 'Produtos', 'Histórico', 'Situação', 'Efetuação', 'Responsável']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->codigo, self::data($r->data_mov ?? null), $setor($r->origem, $r->origem_nome ?? ''), $setor($r->destino, $r->destino_nome ?? ''),
                (string) ($r->requerente_nome ?? ''), (string) ($r->centro_custo_nome ?? ''), (int) ($r->producao ?? 0) ?: '', (int) ($r->pedido ?? 0) ?: '', (int) ($r->itens ?? 0),
                (string) ($r->historico ?? ''), $situacao($r), self::data($r->data_efetuacao ?? null), (string) ($r->responsavel_nome ?? '')];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Transferências entre setores', $linhas, $descricaoFiltros, [], 'B2');
    }

    private function erroApi($resposta, $dados, string $oque)
    {
        if (in_array($resposta->getStatusCode(), [403, 404, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())->setBody(strip_tags($dados->message ?? 'Filtro inválido.') . ' Volte, ajuste e tente de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar ' . $oque . ' agora. Volte e tente novamente.');
        }
        return null;
    }

    private function descreverFiltros(array $f, string $origem, string $destino, string $requerente, string $avancado): string
    {
        $partes = [];
        if (isset($f['codigos'])) $partes[] = count(explode(',', $f['codigos'])) . ' transferência(s) selecionada(s)';
        if (isset($f['situacao'])) $partes[] = 'Situação: ' . implode(', ', array_map(fn($s) => self::SITUACOES[$s], explode(',', $f['situacao'])));
        if (isset($f['data_inicial']) || isset($f['data_final'])) {
            $partes[] = 'Período: ' . (isset($f['data_inicial']) ? self::data($f['data_inicial']) : 'início') . ' a ' . (isset($f['data_final']) ? self::data($f['data_final']) : 'hoje');
        }
        if (isset($f['origem'])) $partes[] = 'Origem: ' . ($origem !== '' ? $origem : $f['origem']);
        if (isset($f['destino'])) $partes[] = 'Destino: ' . ($destino !== '' ? $destino : $f['destino']);
        if (isset($f['requerente'])) $partes[] = 'Requerente: ' . ($requerente !== '' ? $requerente : $f['requerente']);
        if (isset($f['texto'])) $partes[] = 'Busca: "' . $f['texto'] . '"';
        if (isset($f['avancado'])) $partes[] = 'Filtro avançado: ' . mb_strimwidth($avancado !== '' ? $avancado : 'sim', 0, 400, '…');
        return $partes ? implode(' · ', $partes) : 'Todas as transferências';
    }

    public static function qtd($v): string
    {
        $t = number_format((float) $v, 4, ',', '.');
        return rtrim(rtrim($t, '0'), ',');
    }

    public static function data($data): string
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
