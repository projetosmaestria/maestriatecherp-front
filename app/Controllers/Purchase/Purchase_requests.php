<?php

namespace App\Controllers\Purchase;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Compras > Solicitações de compra: listagem, cadastro (criar com vários produtos e serviços / editar / visualizar) e
 * exportação. Dados na API (/solicitacoes_compra: produtos em solic_compra do SAX desktop e serviços em solic_servico,
 * só da web; chaves tipadas P-123 / S-12). Permissão 343 para os dois tipos.
 */
class Purchase_requests extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Cadastros > Colaboradores > Configurar Permissões > Venda e Faturamento > Compra > 343 - Solicitações de compra
    private const PERMISSAO_CONSULTAR = '343.01';
    private const PERMISSAO_NOVO = '343.02';
    private const PERMISSAO_ALTERAR = '343.03';
    private const PERMISSAO_RELATORIOS = '343.05';

    private const ORDENACOES = ['codigo', 'data', 'produto', 'produto_codigo', 'quantidade', 'solicitante', 'data_expec_receb', 'data_prevista', 'empresa', 'cotacao', 'situacao', 'geracao', 'tipo',
        'compra_numero', 'compra_tipo', 'compra_situacao', 'compra_fornecedor', 'previsao_entrega', 'nota_entrada', 'data_atendimento', 'qtde_recebida'];

    public const TIPOS = ['P' => 'Produto', 'S' => 'Serviço', 'N' => 'Produto sem cadastro'];

    // Situação calculada pela API (situacao_calculada): "Em compra" entre aguardando e atendida
    public const SITUACOES = [
        'W' => ['Aguardando', '#f59e0b'],
        'C' => ['Em compra', '#1d4ed8'],
        'A' => ['Atendida', '#16a34a'],
        'R' => ['Rejeitada', '#dc2626'],
    ];

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Solicitações de compra',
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
            return redirect()->to(base_url('purchase/purchase_requests'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'purchase/purchase_requests') === false ? $anterior : base_url('modulos'));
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
        $this->scripts_m[] = '/dist/js/purchase/purchase_requests/index.js';
        return $this->tela('purchase/purchase_requests/index');
    }

    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/purchase/purchase_requests/create.js';
        return $this->tela('purchase/purchase_requests/form');
    }

    public function edit($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/purchase/purchase_requests/edit.js';
        $this->context['id'] = (int) $id;
        return $this->tela('purchase/purchase_requests/form');
    }

    public function view($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/purchase/purchase_requests/view.js';
        $this->context['id'] = (int) $id;
        return $this->tela('purchase/purchase_requests/form');
    }

    /** Solicitação de serviço (solic_servico): o mesmo formulário, com o tipo fixo. */
    public function editServico($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/purchase/purchase_requests/edit.js';
        $this->context['id'] = (int) $id;
        $this->context['tipo'] = 'S';
        $this->context['method'] = 'edit';
        return $this->tela('purchase/purchase_requests/form');
    }

    public function viewServico($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/purchase/purchase_requests/view.js';
        $this->context['id'] = (int) $id;
        $this->context['tipo'] = 'S';
        $this->context['method'] = 'view';
        return $this->tela('purchase/purchase_requests/form');
    }

    /**
     * Solicitação de produto sem cadastro (solic_compra_sem_cadastro, chave "N-12"): o mesmo formulário, com o tipo fixo.
     * As rotas são as dos avisos do sino (purchase/purchase_requests/sem_cadastro/view/:id); depois que o produto é
     * cadastrado ou associado, a tela abre a solicitação de produto criada no lugar.
     */
    public function editSemCadastro($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/purchase/purchase_requests/edit.js';
        $this->context['id'] = (int) $id;
        $this->context['tipo'] = 'N';
        $this->context['method'] = 'edit';
        return $this->tela('purchase/purchase_requests/form');
    }

    public function viewSemCadastro($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/purchase/purchase_requests/view.js';
        $this->context['id'] = (int) $id;
        $this->context['tipo'] = 'N';
        $this->context['method'] = 'view';
        return $this->tela('purchase/purchase_requests/form');
    }

    /**
     * Exporta as solicitações com os mesmos filtros e ordem da listagem.
     * GET purchase/purchase_requests/exportar/{csv|xlsx|pdf}?tipo=P|S&texto=&situacao=&filial=&solicitante=&em_cotacao=&urgente=S&data_inicio=&data_fim=&avancado=&colunas=&ordem=&direcao=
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

        $filtros = $this->filtrosDaListagem();
        $dados = $this->listar($filtros, -1);
        if (!isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação de solicitações de compra agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'solicitacoes-de-compra-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros);

        if ($formato === 'pdf') {
            $colunas = [
                ['titulo' => 'Nº', 'largura' => '6%', 'classe' => 'num'],
                ['titulo' => 'Data', 'largura' => '8%'],
                ['titulo' => 'Tipo', 'largura' => '6%'],
                ['titulo' => 'Item (produto ou serviço)', 'largura' => '24%'],
                ['titulo' => 'Quantidade', 'largura' => '10%', 'classe' => 'num'],
                ['titulo' => 'Solicitante / empresa', 'largura' => '18%'],
                ['titulo' => 'Data esperada', 'largura' => '8%'],
                ['titulo' => 'Cotação', 'largura' => '6%', 'classe' => 'num'],
                ['titulo' => 'Situação', 'largura' => '14%'],
            ];
            $linhas = array_map(fn($s) => [
                self::numero($s),
                self::data($s->data ?? null),
                self::TIPOS[$s->tipo ?? 'P'] ?? '',
                ['texto' => self::item($s), 'sub' => self::observacaoCurta($s)],
                self::quantidade($s->quantidade ?? 0) . ' ' . ($s->unidade ?? ''),
                ['texto' => $s->solicitante_nome ?? '', 'sub' => $s->empresa ?: ('Empresa ' . $s->filial)],
                !empty($s->urgente)
                    ? ['texto' => self::data($s->data_expec_receb ?? null), 'sub' => 'Urgente', 'cor' => self::SITUACOES['R'][1] ?? '#b91c1c']
                    : self::data($s->data_expec_receb ?? null),
                $s->cotacao ?? '',
                ['texto' => self::SITUACOES[self::sc($s)][0] ?? self::sc($s), 'sub' => self::linhaSituacao($s), 'cor' => self::SITUACOES[self::sc($s)][1] ?? '#6b7280'],
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de solicitações de compra', $colunas, $linhas, $descricaoFiltros, 'landscape');
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($filtros['colunas'] !== '') {
            $linhas = $exportacao->linhasDasColunas('solicitacoes_compra', explode(',', $filtros['colunas']), $dados->data, $colunasTexto, [
                'numero_solicitacao' => fn($c) => [['Número', fn($o) => self::numero($o), false], ['Data', fn($o) => self::data($o->data ?? null), false]],
                'tipo_item'          => fn($c) => [['Tipo do item', fn($o) => self::TIPOS[$o->tipo ?? 'P'] ?? '', false]],
                'produto_solicitado' => fn($c) => [
                    ['Código do item', fn($o) => ($o->tipo ?? 'P') === 'S' ? ($o->servico ?: '') : ((int) ($o->produto ?? 0) ?: ''), false],
                    ['Item', fn($o) => self::descricaoItem($o), true],
                    ['Referência', fn($o) => $o->referencia ?? '', true],
                ],
                'quantidade_unidade' => fn($c) => [['Quantidade', fn($o) => (float) ($o->quantidade ?? 0), false], ['Unidade', fn($o) => $o->unidade ?? '', true]],
                'cotacao_ligada'     => fn($c) => [['Cotação', fn($o) => $o->cotacao ?? '', false]],
                'situacao_solicitacao' => fn($c) => [['Situação', fn($o) => self::situacao($o), false]],
                'compra_ligada'      => fn($c) => [
                    ['Orçamento/pedido', fn($o) => $o->compra_numero ?? '', false],
                    ['Orçamento ou pedido', fn($o) => $o->compra_tipo ?? '', false],
                    ['Fornecedor da compra', fn($o) => $o->compra_fornecedor ?? '', true],
                ],
                'previsao_entrega'   => fn($c) => [['Previsão de entrega', fn($o) => self::data($o->previsao_entrega ?? null), false]],
                'recebido'           => fn($c) => [
                    ['Quantidade pedida', fn($o) => isset($o->compra->quantidade_pedida) ? (float) $o->compra->quantidade_pedida : '', false],
                    ['Quantidade recebida', fn($o) => isset($o->compra->quantidade_recebida) ? (float) $o->compra->quantidade_recebida : '', false],
                ],
                'geracao'            => fn($c) => [['Origem', fn($o) => $o->geracao_nome ?? '', false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Solicitações de compra', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        $linhas = [[
            'Número', 'Data', 'Empresa', 'Solicitante', 'Tipo do item', 'Código do item', 'Item', 'Referência', 'Quantidade', 'Unidade',
            'Data esperada', 'Cotação', 'Situação', 'Orçamento/pedido', 'Orçamento ou pedido', 'Fornecedor da compra', 'Previsão de entrega',
            'Quantidade recebida', 'Nota de entrada', 'Atendida em', 'Motivo da rejeição', 'Origem', 'Observação', 'Escopo do serviço', 'Local de execução',
            'Data prevista', 'Urgente', 'Justificativa da urgência',
        ]];
        foreach ($dados->data as $s) {
            $servico = ($s->tipo ?? 'P') === 'S';
            $linhas[] = [
                self::numero($s),
                self::data($s->data ?? null),
                trim(($s->filial ?: '') . ' - ' . ($s->empresa ?? ''), ' -'),
                $s->solicitante_nome ?? '',
                self::TIPOS[$s->tipo ?? 'P'] ?? '',
                $servico ? ($s->servico ?: '') : ($s->produto ?: ''),
                self::descricaoItem($s),
                $s->referencia ?? '',
                (float) ($s->quantidade ?? 0),
                $s->unidade ?? '',
                self::data($s->data_expec_receb ?? null),
                $s->cotacao ?? '',
                self::situacao($s),
                $s->compra_numero ?? '',
                $s->compra_tipo ?? '',
                $s->compra_fornecedor ?? '',
                self::data($s->previsao_entrega ?? null),
                isset($s->qtde_recebida) ? (float) $s->qtde_recebida : '',
                $s->nota_entrada ?? '',
                self::data($s->data_atendimento ?? null),
                $s->motivo_rejeicao ?? '',
                $s->geracao_nome ?? '',
                $s->observacao ?? '',
                $s->escopo ?? '',
                $s->local_execucao ?? '',
                self::data($s->data_prevista ?? null),
                !empty($s->urgente) ? 'Sim' : 'Não',
                $s->justificativa_urgencia ?? '',
            ];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Solicitações de compra', $linhas, $descricaoFiltros, [7, 8, 16, 23, 24, 25, 28], 'B2');
    }

    /** Filtros e ordem da listagem vindos da URL. */
    private function filtrosDaListagem(): array
    {
        $g = fn($nome) => trim((string) $this->request->getGet($nome));
        $data = fn($nome) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g($nome)) ? $g($nome) : '';
        // Situação calculada (W, C, A, R; "W,C" = pendentes); sem nenhuma válida, todas
        $situacoes = array_values(array_intersect(explode(',', strtoupper($g('situacao'))), array_keys(self::SITUACOES)));
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        return [
            'tipo'        => in_array(strtoupper($g('tipo')), ['P', 'S', 'N'], true) ? strtoupper($g('tipo')) : '',
            'texto'       => $g('texto'),
            'situacao'    => $situacoes ? implode(',', $situacoes) : 'todas',
            'filial'      => ctype_digit($g('filial')) ? $g('filial') : '',
            'solicitante' => ctype_digit($g('solicitante')) ? $g('solicitante') : '',
            'em_cotacao'  => in_array($g('em_cotacao'), ['S', 'N'], true) ? $g('em_cotacao') : '',
            'urgente'     => $g('urgente') === 'S' ? 'S' : '',
            'data_inicio' => $data('data_inicio'),
            'data_fim'    => $data('data_fim'),
            'avancado'    => $g('avancado'),
            'colunas'     => $colunas,
            'ordem'       => in_array($g('ordem'), self::ORDENACOES, true)
                || ($colunas !== '' && in_array($g('ordem'), explode(',', $colunas), true)) ? $g('ordem') : 'codigo',
            'direcao'     => $g('direcao') === 'asc' ? 'asc' : 'desc',
        ];
    }

    /** Solicitações da listagem da API (limit -1 = todas). */
    private function listar(array $filtros, int $limite)
    {
        $consulta = array_diff_key($filtros, ['ordem' => 1, 'direcao' => 1]);
        $resposta = $this->curl->request('GET', 'solicitacoes_compra/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_merge(array_filter($consulta, fn($v) => $v !== ''), [
                'offset' => 0,
                'limit'  => $limite,
                'ordem'  => json_encode([['campo' => $filtros['ordem'], 'ordem' => $filtros['direcao']]]),
            ]),
        ]);
        return $resposta->getStatusCode() === 200 ? json_decode((string) $resposta->getBody()) : null;
    }

    private function descreverFiltros(array $f): string
    {
        $nomes = ['W' => 'Aguardando', 'C' => 'Em compra', 'A' => 'Atendidas', 'R' => 'Rejeitadas'];
        $partes = [$f['situacao'] !== 'todas' ? implode(', ', array_map(fn($s) => $nomes[$s] ?? $s, explode(',', $f['situacao']))) : 'Todas as situações'];
        if ($f['tipo'] !== '') $partes[] = ['S' => 'Só serviços', 'N' => 'Só itens sem cadastro'][$f['tipo']] ?? 'Só produtos';
        if ($f['filial'] !== '') $partes[] = 'Empresa ' . $f['filial'];
        if ($f['solicitante'] !== '') {
            $nome = trim((string) $this->request->getGet('solicitante_nome'));
            $partes[] = 'Solicitante ' . ($nome !== '' ? $nome : $f['solicitante']);
        }
        if ($f['em_cotacao'] === 'S') $partes[] = 'em cotação';
        if ($f['em_cotacao'] === 'N') $partes[] = 'fora de cotação';
        if ($f['urgente'] === 'S') $partes[] = 'Somente urgentes';
        if ($f['data_inicio'] !== '' || $f['data_fim'] !== '') {
            $partes[] = 'Solicitadas ' . ($f['data_inicio'] !== '' ? 'de ' . self::data($f['data_inicio']) : '')
                . ($f['data_inicio'] !== '' && $f['data_fim'] !== '' ? ' ' : '')
                . ($f['data_fim'] !== '' ? 'até ' . self::data($f['data_fim']) : '');
        }
        if ($f['texto'] !== '') $partes[] = 'Busca: "' . $f['texto'] . '"';
        if ($f['avancado'] !== '') {
            $texto = trim((string) $this->request->getGet('avancado_texto'));
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($texto !== '' ? $texto : 'sim', 0, 400, '…');
        }
        return implode(' · ', $partes);
    }

    /** Situação calculada pela API (a gravada só se a API não mandar a calculada). */
    private static function sc($s): string
    {
        return (string) ($s->situacao_calculada ?? $s->situacao ?? '');
    }

    /** Linha secundária: "pedido 8919 · entrega 17/06/2025", "nota 4-45085 · 30/06/2025", "pedido X cancelado" ou o motivo da rejeição. */
    private static function linhaSituacao($s): string
    {
        $sc = self::sc($s);
        if ($sc === 'R') {
            return (string) ($s->motivo_rejeicao ?? '');
        }
        if ($sc === 'W') {
            return (string) ($s->aviso_compra ?? '');
        }
        return (string) ($s->linha_situacao ?? '');
    }

    private static function situacao($s): string
    {
        $nome = self::SITUACOES[self::sc($s)][0] ?? self::sc($s);
        $linha = self::linhaSituacao($s);
        return $linha !== '' ? $nome . ': ' . $linha : $nome;
    }

    /** Número exibido: o puro para produto e "S-12" para serviço. */
    private static function numero($s): string
    {
        $tipo = $s->tipo ?? 'P';
        return (string) ($s->numero ?? ($tipo === 'S' || $tipo === 'N' ? $tipo . '-' . $s->codigo : $s->codigo));
    }

    private static function item($s): string
    {
        $codigo = ($s->tipo ?? 'P') === 'S' ? ($s->servico ?: '') : ($s->produto ?? '');
        $texto = trim($codigo . ' - ' . ($s->descricao ?? ''), ' -');
        if (($s->tipo ?? 'P') === 'N') {
            return $texto . ' (produto sem cadastro)';
        }
        return $texto . (!empty($s->nao_cadastrado) ? ' (serviço não cadastrado)' : '');
    }

    /** Descrição do item com o aviso de "sem cadastro" (produto pedido sem cadastro ou serviço com descrição livre). */
    private static function descricaoItem($s): string
    {
        $tipo = $s->tipo ?? 'P';
        $aviso = $tipo === 'N' ? ' (produto sem cadastro)' : (!empty($s->nao_cadastrado) ? ' (serviço não cadastrado)' : '');
        return ($s->descricao ?? '') . $aviso;
    }

    private static function observacaoCurta($s): string
    {
        $tipo = $s->tipo ?? 'P';
        $obs = trim((string) ($tipo === 'S' ? ($s->escopo ?? '') : ($tipo === 'N' && !empty($s->especificacao) ? $s->especificacao : ($s->observacao ?? ''))));
        return $obs !== '' ? mb_strimwidth($obs, 0, 120, '…') : '';
    }

    private static function quantidade($valor): string
    {
        $v = (float) $valor;
        $casas = strlen(rtrim(substr(strrchr(number_format($v, 5, '.', ''), '.'), 1), '0'));
        return number_format($v, $casas, ',', '.');
    }

    private static function data($data): string
    {
        return $data && strtotime($data) > 0 && substr($data, 0, 4) !== '0000' ? date('d/m/Y', strtotime(substr($data, 0, 10))) : '';
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
