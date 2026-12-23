<?php

namespace App\Controllers\Purchase;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Compras e Estoque > Montagem > Necessidades de montagem (desktop VENDAS/NecProducao.pas, permissão 335): um item de
 * pedido de venda por linha, com o não faturado, o estoque real no setor do pedido, o que está montando, o mínimo, o
 * que já está em lote para o item e a necessidade (conta na API: /necessidade_montagem). Com os itens marcados, gera um
 * lote de montagem (formulário do lote já preenchido, 063.02) ou acrescenta a um lote aberto (063.03); relatório em PDF
 * e exportação XLSX/CSV com a 063.05 (o 335 só tem a função Acessar).
 */
class Assembly_needs extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Cadastros > Colaboradores > Configurar Permissões > Venda e Faturamento > Montagem
    private const PERMISSAO_CONSULTAR = '335.01';
    private const PERMISSAO_RELATORIOS = '063.05';
    private const ROTA = 'purchase/assembly_needs';
    private const SITUACOES = ['aberto' => 'Em aberto', 'parcial' => 'Faturado parcial', 'orcamento' => 'Orçamentos'];
    // ORDENS de api/controllers/compra/necessidade_montagem_filtros.js
    private const ORDENS = [
        'previsao', 'pedido', 'data_pedido', 'data_cadastro', 'id_interna', 'empresa', 'setor', 'vendedor', 'transportadora', 'pronta_entrega', 'cliente', 'cidade_uf',
        'produto', 'codigo', 'referencia', 'descr_reduz', 'complemento', 'grupo', 'subgrupo', 'marca', 'tipo', 'nao_faturado', 'estoque_real', 'montando', 'minimo',
        'em_lote', 'falta', 'disponivel', 'necessidade', 'montar',
    ];

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Necessidades de montagem',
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
        $this->scripts_m[] = '/dist/js/purchase/assembly_needs/index.js';
        return $this->tela('purchase/assembly_needs/index');
    }

    /**
     * Exporta as necessidades com os filtros e a ordem da tela (ou só as linhas marcadas) e as quantidades "Montar" da
     * grid. GET purchase/assembly_needs/exportar/{csv|xlsx|pdf}?setor=&empresa=&cliente=&vendedor=&data_pedido_inicial=
     *     &data_pedido_final=&data_cadastro_inicial=&data_cadastro_final=&situacao=&destacados=&acabados=&considerar=&texto=
     *     &avancado=&avancado_texto=&colunas=&linhas=&montar=&ordem=&direcao=&modelo=(pedido|produto)
     * A planilha segue as colunas da grid (sempre com "Montar"); sem elas, sai com todos os campos.
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        if ($negado = $this->semPermissao(self::PERMISSAO_RELATORIOS)) {
            return $negado;
        }

        $filtros = $this->filtrosDaListagem();
        $dados = $this->listar($filtros);
        if (!isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível calcular as necessidades de montagem para exportar agora. Volte e tente novamente.');
        }
        // Quantidades "Montar" alteradas na grid (sessionStorage da tela): { "pedido:sequencia": quantidade }
        $editados = json_decode((string) $this->request->getGet('montar'), true);
        foreach ($dados->data as $l) {
            $l->montar_sugerido = $l->montar;
            if (is_array($editados) && isset($editados[$l->chave]) && is_numeric($editados[$l->chave])) {
                $l->montar = max(0, (float) $editados[$l->chave]);
            }
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'necessidades-de-montagem-' . date('Ymd-Hi');
        $descricao = $this->descreverFiltros($filtros, $dados->contexto ?? null);

        if ($formato === 'pdf') {
            return $this->pdf($exportacao, $arquivo, $dados, $descricao);
        }
        if ($filtros['colunas'] !== '') {
            $linhas = $this->linhasDaGrid($exportacao, explode(',', $filtros['colunas']), $dados->data, $colunasTexto);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Necessidades de montagem', $linhas, $descricao, $colunasTexto, 'C2');
            }
        }
        $linhas = [[
            'Pedido', 'Item', 'ID interna', 'Situação', 'Cliente', 'Vendedor', 'Transportadora', 'Data do pedido', 'Previsão', 'Setor',
            'Código', 'Produto', 'Referência', 'Complemento', 'Unidade', 'Não faturado', 'Já em lote', 'Estoque real', 'Montando', 'Mínimo',
            'Disponível', 'Necessidade', 'Montar', 'Sugerido',
        ]];
        $num = fn($v) => $v === null ? '' : (float) $v;
        foreach ($dados->data as $o) {
            $linhas[] = [
                (int) $o->pedido, (int) $o->sequencia, $o->id_interna ?? '', $o->situacao_texto ?? '', $o->cliente_nome ?? '', $o->vendedor_nome ?? '',
                $o->transportadora_nome ?? '', self::data($o->data_pedido ?? null), self::data($o->previsao ?? null), $o->setor_nome ?? '',
                (int) $o->produto, $o->descricao ?? '', $o->referencia ?? '', $o->complemento ?? '', $o->unidade ?? '',
                (float) $o->nao_faturado, (float) $o->em_lote, $num($o->estoque_real ?? null), $num($o->montando ?? null), $num($o->minimo ?? null),
                $num($o->disponivel ?? null), (float) $o->necessidade, (float) $o->montar, (float) $o->montar_sugerido,
            ];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Necessidades de montagem', $linhas, $descricao, [3, 4, 5, 6, 7, 8, 9, 10, 12, 13, 14, 15], 'C2');
    }

    /**
     * Linhas da planilha pelas colunas da grid. As colunas que reúnem dados (pedido, produto, previsão, necessidade) viram
     * uma por dado, sem repetir o que o usuário já escolheu como coluna própria.
     */
    private function linhasDaGrid(Exportacao $exportacao, array $colunas, array $registros, ?array &$colunasTexto): array
    {
        if (!in_array('montar', $colunas, true)) $colunas[] = 'montar';
        $sem = fn(array $porColuna) => array_values(array_diff_key($porColuna, array_flip($colunas)));
        $texto = fn($rotulo, $campo) => [$rotulo, fn($o) => (string) ($o->$campo ?? ''), true];
        return $exportacao->linhasDasColunas('necessidade_montagem', $colunas, $registros, $colunasTexto, [
            'pedido_montagem' => fn($c) => array_merge([
                ['Pedido', fn($o) => (int) $o->pedido, false],
                ['Item', fn($o) => (int) $o->sequencia, false],
                $texto('Situação', 'situacao_texto'),
            ], $sem(['id_interna' => $texto('ID interna', 'id_interna'), 'cliente' => $texto('Cliente', 'cliente_nome')])),
            'previsao_montagem' => fn($c) => array_merge([['Previsão', fn($o) => self::data($o->previsao ?? null), true]],
                $sem(['data_pedido' => ['Data do pedido', fn($o) => self::data($o->data_pedido ?? null), true]])),
            'produto_montagem' => fn($c) => array_merge(
                $sem(['codigo' => ['Código', fn($o) => (int) $o->produto, false]]),
                [$texto('Produto', 'descricao')],
                $sem(['referencia' => $texto('Referência', 'referencia'), 'complemento' => $texto('Complemento', 'complemento'), 'setor' => $texto('Setor', 'setor_nome')]),
                [['Composição', fn($o) => ($o->tem_composicao ?? 'S') === 'N' ? 'Sem composição' : (($o->composicao_personalizada ?? 'N') === 'S' ? 'Do pedido' : 'Da engenharia'), true]]
            ),
            'necessidade_montagem' => fn($c) => array_merge(
                $sem(['disponivel' => ['Disponível', fn($o) => isset($o->disponivel) ? (float) $o->disponivel : '', false]]),
                [['Necessidade', fn($o) => (float) $o->necessidade, false]]
            ),
            'montar_editavel' => fn($c) => [
                ['Montar', fn($o) => (float) $o->montar, false],
                ['Sugerido', fn($o) => (float) $o->montar_sugerido, false],
            ],
        ]);
    }

    /**
     * Relatório em PDF nos dois modelos do desktop: por pedido (cabeçalho do pedido com cliente, transportadora e previsão
     * e os itens) ou por produto (os pedidos de cada produto e o total).
     */
    private function pdf(Exportacao $exportacao, string $arquivo, $dados, string $descricao)
    {
        $modelo = $this->request->getGet('modelo') === 'produto' ? 'produto' : 'pedido';
        $e = fn($t) => htmlspecialchars((string) $t, ENT_QUOTES, 'UTF-8');
        $q = fn($v) => $v === null ? '—' : self::quantidade($v);
        $grupos = [];
        foreach ($dados->data as $o) {
            $chave = $modelo === 'pedido' ? (string) $o->pedido : (string) $o->produto;
            $grupos[$chave][] = $o;
        }
        $corpo = '';
        foreach ($grupos as $itens) {
            $p = $itens[0];
            if ($modelo === 'pedido') {
                $titulo = 'Pedido ' . $e($p->pedido) . ($p->id_interna ? ' · ' . $e($p->id_interna) : '') . ' · ' . $e($p->cliente_nome ?: 'Cliente ' . $p->cliente)
                    . '<small>' . (!empty($p->cidade_uf) ? ' · ' . $e($p->cidade_uf) : '') . ' · ' . $e($p->situacao_texto) . ' · ' . $e($p->previsao ? 'previsão ' . self::data($p->previsao) : 'sem previsão')
                    . ($p->transportadora_nome ? ' · transportadora ' . $e($p->transportadora_nome) : '') . ($p->setor_nome ? ' · ' . $e($p->setor_nome) : '') . '</small>';
                $cab = '<tr><th style="width:38%">Produto</th><th>Un.</th><th class="num">Não faturado</th><th class="num">Disponível</th><th class="num">Necessidade</th><th class="num">Montar</th></tr>';
                $linhas = '';
                foreach ($itens as $o) {
                    $linhas .= '<tr><td><b>' . $e($o->produto . ' - ' . $o->descricao) . '</b>' . ($o->complemento ? '<br><small>' . $e($o->complemento) . '</small>' : '') . '<br><small>item ' . (int) $o->sequencia . '</small></td>'
                        . '<td>' . $e($o->unidade) . '</td><td class="num">' . $q($o->nao_faturado) . '</td><td class="num">' . $q($o->disponivel) . '</td>'
                        . '<td class="num">' . $q($o->necessidade) . '</td><td class="num"><b>' . $q($o->montar) . '</b></td></tr>';
                }
            } else {
                $titulo = $e($p->produto . ' - ' . $p->descricao) . ($p->referencia ? ' <small>ref. ' . $e($p->referencia) . '</small>' : '');
                $cab = '<tr><th style="width:30%">Pedido · cliente</th><th>Previsão</th><th>Transportadora</th><th class="num">Não faturado</th><th class="num">Disponível</th><th class="num">Necessidade</th><th class="num">Montar</th></tr>';
                $linhas = '';
                $total = 0;
                foreach ($itens as $o) {
                    $total += (float) $o->montar;
                    $linhas .= '<tr><td><b>' . $e($o->pedido) . '/' . (int) $o->sequencia . '</b> · ' . $e($o->cliente_nome) . ($o->complemento ? '<br><small>' . $e($o->complemento) . '</small>' : '') . '</td>'
                        . '<td>' . $e(self::data($o->previsao) ?: '—') . '</td><td>' . $e($o->transportadora_nome ?: '—') . '</td><td class="num">' . $q($o->nao_faturado) . ' ' . $e($o->unidade) . '</td>'
                        . '<td class="num">' . $q($o->disponivel) . '</td><td class="num">' . $q($o->necessidade) . '</td><td class="num"><b>' . $q($o->montar) . '</b></td></tr>';
                }
                $linhas .= '<tr><td colspan="6" class="num"><b>Total a montar</b></td><td class="num"><b>' . $q($total) . ' ' . $e($p->unidade) . '</b></td></tr>';
            }
            $corpo .= '<h3 class="grupo">' . $titulo . '</h3><table class="tabela"><thead>' . $cab . '</thead><tbody>' . $linhas . '</tbody></table>';
        }
        $corpo .= '<p><small>Quantidades na unidade base do produto. Disponível = o que sobra do estoque real do setor para o item, '
            . 'consumido da previsão de entrega mais antiga para a mais nova.</small></p>';
        $estilos = '.grupo{font-size:11px;margin:10px 0 4px;color:#375265}.grupo small{color:#6b7280;font-weight:normal}.tabela{width:100%;border-collapse:collapse;font-size:8.5px}'
            . '.tabela th{background:#eef2f6;text-align:left;padding:3px}.tabela td{border-bottom:1px solid #e5e7eb;padding:3px;vertical-align:top}'
            . '.num,.tabela th.num{text-align:right}.tabela small{color:#6b7280}';
        $titulo = 'Necessidades de montagem — por ' . ($modelo === 'pedido' ? 'pedido' : 'produto');
        return $exportacao->pdf($arquivo, $titulo, [], [], $descricao, 'landscape', ['corpo' => $corpo, 'estilos' => $estilos, 'total' => count($dados->data)]);
    }

    private function filtrosDaListagem(): array
    {
        $g = fn($nome) => trim((string) $this->request->getGet($nome));
        $data = fn($nome) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g($nome)) ? $g($nome) : '';
        $situacao = implode(',', array_values(array_intersect(explode(',', $g('situacao')), array_keys(self::SITUACOES))));
        return [
            'setor'                 => ctype_digit($g('setor')) ? $g('setor') : '',
            'empresa'               => $g('empresa') === 'qualquer' || ctype_digit($g('empresa')) ? $g('empresa') : '',
            'cliente'               => ctype_digit($g('cliente')) ? $g('cliente') : '',
            'vendedor'              => ctype_digit($g('vendedor')) ? $g('vendedor') : '',
            'data_pedido_inicial'   => $data('data_pedido_inicial'),
            'data_pedido_final'     => $data('data_pedido_final'),
            'data_cadastro_inicial' => $data('data_cadastro_inicial'),
            'data_cadastro_final'   => $data('data_cadastro_final'),
            'situacao'              => $situacao !== '' ? $situacao : 'aberto,parcial',
            'destacados'            => $g('destacados') === 'S' ? 'S' : '',
            'acabados'              => $g('acabados') === 'N' ? 'N' : 'S',
            'considerar'            => $g('considerar') === 'N' ? 'N' : 'S',
            'texto'                 => mb_substr($g('texto'), 0, 100),
            'avancado'              => mb_substr($g('avancado'), 0, 20000),
            'colunas'               => preg_match('/^[a-z0-9_,]+$/', $g('colunas')) ? $g('colunas') : '',
            'linhas'                => preg_match('/^[\d:,]+$/', $g('linhas')) ? $g('linhas') : '',
            'ordem'                 => in_array($g('ordem'), self::ORDENS, true) ? $g('ordem') : 'previsao',
            'direcao'               => $g('direcao') === 'desc' ? 'desc' : 'asc',
        ];
    }

    private function listar(array $filtros)
    {
        $consulta = array_diff_key($filtros, ['ordem' => 1, 'direcao' => 1]);
        $resposta = $this->curl->request('GET', 'necessidade_montagem/', [
            'http_errors' => false,
            'timeout' => 180,
            'query' => array_merge(array_filter($consulta, fn($v) => $v !== ''), [
                'offset' => 0,
                'limit'  => -1,
                'ordem'  => json_encode([['campo' => $filtros['ordem'], 'ordem' => $filtros['direcao']]]),
            ]),
        ]);
        return $resposta->getStatusCode() === 200 ? json_decode((string) $resposta->getBody()) : null;
    }

    private function descreverFiltros(array $f, $contexto): string
    {
        $partes = [implode(', ', array_map(fn($s) => self::SITUACOES[$s], explode(',', $f['situacao'])))];
        if ($f['setor'] !== '' && $contexto && !empty($contexto->setores)) {
            $partes[] = 'Setor: ' . implode(', ', array_map(fn($s) => $s->nome, $contexto->setores));
        }
        $nome = fn($campo, $rotulo) => $f[$campo] !== '' ? $rotulo . ': ' . (trim((string) $this->request->getGet($campo . '_nome')) ?: $f[$campo]) : '';
        $partes[] = $f['empresa'] === 'qualquer' ? 'Empresa: (qualquer)' : $nome('empresa', 'Empresa');
        $partes[] = $nome('cliente', 'Cliente');
        $partes[] = $nome('vendedor', 'Vendedor');
        $periodo = fn($ini, $fim, $rotulo) => ($f[$ini] !== '' || $f[$fim] !== '') ? $rotulo . ': ' . (self::data($f[$ini]) ?: '…') . ' a ' . (self::data($f[$fim]) ?: '…') : '';
        $partes[] = $periodo('data_pedido_inicial', 'data_pedido_final', 'Data do pedido');
        $partes[] = $periodo('data_cadastro_inicial', 'data_cadastro_final', 'Cadastro');
        if ($f['destacados'] === 'S') $partes[] = 'Só destacados';
        $partes[] = $f['acabados'] === 'S' ? 'Só produtos acabados' : 'Todos os tipos de produto';
        $partes[] = $f['considerar'] === 'S' ? 'Considerando estoque e montagens' : 'Sem considerar o estoque';
        if ($f['texto'] !== '') $partes[] = 'Busca: "' . $f['texto'] . '"';
        if ($f['avancado'] !== '') {
            $texto = trim((string) $this->request->getGet('avancado_texto'));
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($texto !== '' ? $texto : 'sim', 0, 400, '…');
        }
        if ($f['linhas'] !== '') $partes[] = 'Itens marcados: ' . count(explode(',', $f['linhas']));
        return implode(' · ', array_filter($partes));
    }

    private static function data($d): string
    {
        return preg_match('/^(\d{4})-(\d{2})-(\d{2})/', (string) $d, $m) ? "$m[3]/$m[2]/$m[1]" : '';
    }

    private static function quantidade($valor): string
    {
        $v = (float) $valor;
        $casas = strlen(rtrim(substr(strrchr(number_format($v, 4, '.', ''), '.'), 1), '0'));
        return number_format($v, $casas, ',', '.');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
