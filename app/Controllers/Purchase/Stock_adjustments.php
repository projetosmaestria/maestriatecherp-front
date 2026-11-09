<?php

namespace App\Controllers\Purchase;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Compras > Estoque > Acertos de estoque: listagem (prévia, Mais ações, filtro avançado, colunas e exportação), Novo
 * acerto (vários produtos de uma vez, um acerto por produto) e visualização com o estorno e o histórico.
 * Como o desktop (VENDAS/ACERTOS.pas, CADACERTOS.pas e RELACERTOS.pas): não há alterar nem excluir; a correção é o
 * estorno (novo acerto no sentido oposto). API: /acerto_estoque (api/controllers/compra/acerto_estoque.js), gravação
 * pela rotina única de estoque.
 */
class Stock_adjustments extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Cadastros > Colaboradores > Configurar Permissões > Venda e Faturamento > Estoque > 049 - Acertos de estoque
    private const PERMISSAO_CONSULTAR = '049.01';
    private const PERMISSAO_NOVO = '049.02';
    private const PERMISSAO_RELATORIOS = '049.03';

    private const ENT_SAI = ['E' => 'Entrada', 'S' => 'Saída'];
    public const SITUACOES = ['normal' => 'Acerto', 'estornado' => 'Estornado', 'estorno' => 'Estorno de outro acerto'];
    private const ORDENACOES = ['item', 'data', 'produto', 'setor', 'ent_sai', 'quantidade', 'quantidade_base', 'usuario', 'situacao', 'empresa'];

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Acertos de estoque',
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
            return redirect()->to(base_url('purchase/stock_adjustments'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'purchase/stock_adjustments') === false ? $anterior : base_url('modulos'));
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
        $this->scripts_m[] = '/dist/js/purchase/stock_adjustments/index.js';
        $this->context['situacoes'] = self::SITUACOES;
        $this->context['setores'] = $this->setores();
        return $this->tela('purchase/stock_adjustments/index');
    }

    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/purchase/stock_adjustments/create.js';
        return $this->tela('purchase/stock_adjustments/form');
    }

    public function view($item) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/purchase/stock_adjustments/view.js';
        $this->context['id'] = (int) $item;
        return $this->tela('purchase/stock_adjustments/form');
    }

    /** Setores do filtro: os ativos das empresas liberadas (e os vinculados ao usuário), pela API do acerto. */
    private function setores(): array
    {
        $resposta = $this->curl->request('GET', 'acerto_estoque/setores', ['http_errors' => false]);
        $dados = json_decode((string) $resposta->getBody());
        $setores = [];
        foreach (($dados->data ?? []) as $s) {
            $setores[(int) $s->codigo] = trim((string) $s->nome);
        }
        return $setores;
    }

    /**
     * Exporta os acertos com os mesmos filtros, filtro avançado e ordem da listagem. O PDF é o relatório do desktop
     * (botão Relatórios): analítico (cada acerto) ou sintético (por produto), com a valorização só para quem vê custos.
     * GET purchase/stock_adjustments/exportar/{csv|xlsx|pdf}?relatorio=analitico|sintetico&texto=&setor=&ent_sai=&usuario=
     *     &situacao=&data_inicial=&data_final=&itens=&avancado=&avancado_texto=&setor_texto=&colunas=&ordem=&direcao=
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
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) || in_array($g('ordem'), explode(',', $colunas), true) ? $g('ordem') : 'item';
        $direcao = $g('direcao') === 'asc' ? 'asc' : 'desc';
        $filtros = array_filter([
            'texto' => $g('texto'),
            'setor' => ctype_digit($g('setor')) ? $g('setor') : '',
            'ent_sai' => array_key_exists($g('ent_sai'), self::ENT_SAI) ? $g('ent_sai') : '',
            'usuario' => ctype_digit($g('usuario')) ? $g('usuario') : '',
            'situacao' => array_key_exists($g('situacao'), self::SITUACOES) ? $g('situacao') : '',
            'data_inicial' => $data('data_inicial'),
            'data_final' => $data('data_final'),
            'itens' => preg_match('/^[\d,]+$/', $g('itens')) ? $g('itens') : '',
            'avancado' => $g('avancado'),
        ], fn($v) => $v !== '');
        $descricaoFiltros = $this->descreverFiltros($filtros, $g('setor_texto'), $g('usuario_texto'), $g('avancado_texto'));
        $ordemApi = json_encode([['campo' => $ordem, 'ordem' => $direcao]]);
        $exportacao = new Exportacao($this->curl);

        if ($formato === 'pdf') {
            $tipo = $g('relatorio') === 'sintetico' ? 'sintetico' : 'analitico';
            $resposta = $this->curl->request('GET', 'acerto_estoque/relatorio', [
                'http_errors' => false,
                'query' => array_merge($filtros, ['tipo' => $tipo, 'ordem' => $ordemApi]),
            ]);
            $dados = json_decode((string) $resposta->getBody());
            if ($erro = $this->erroApi($resposta, $dados)) {
                return $erro;
            }
            $corpo = view('purchase/stock_adjustments/relatorio_pdf', ['tipo' => $tipo, 'dados' => $dados]);
            $titulo = $tipo === 'sintetico' ? 'Acertos de estoque - sintético por produto' : 'Acertos de estoque - analítico';
            return $exportacao->pdf('acertos-de-estoque-' . $tipo . '-' . date('Ymd-Hi'), $titulo, [], [], $descricaoFiltros, 'landscape', [
                'corpo' => $corpo,
                'total' => $tipo === 'sintetico' ? count($dados->data ?? []) : (int) ($dados->totais->acertos ?? 0),
                'estilos' => '.totais td { font-weight: bold; background: #e5e9f0 !important; } .ent { color: #15803d; } .sai { color: #b91c1c; } h2.secao { font-size: 9pt; color: #3d5170; margin: 10px 0 4px; }',
            ]);
        }

        $resposta = $this->curl->request('GET', 'acerto_estoque/', [
            'http_errors' => false,
            'query' => array_merge($filtros, array_filter(['colunas' => $colunas]), ['offset' => 0, 'limit' => -1, 'ordem' => $ordemApi]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($erro = $this->erroApi($resposta, $dados)) {
            return $erro;
        }

        $arquivo = 'acertos-de-estoque-' . date('Ymd-Hi');
        $lotes = fn($r) => implode('; ', array_map(fn($l) => trim(implode(' / ', array_filter([$l->lote ?? '', $l->serie ?? '']))) . ' (' . self::qtd($l->quantidade ?? 0) . ')', $r->lotes ?? []));
        $situacao = fn($r) => self::situacaoTexto($r);

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('acertos_estoque', explode(',', $colunas), $dados->data, $colunasTexto, [
                'data_hora' => fn($c) => [[$c->rotulo, fn($r) => self::data($r->data ?? null) . (!empty($r->hora) ? ' ' . $r->hora : ''), false]],
                'produto' => fn($c) => [['Cód. produto', fn($r) => (int) $r->produto, false], ['Produto', fn($r) => (string) ($r->produto_descricao ?? ''), false]],
                'ent_sai' => fn($c) => [[$c->rotulo, fn($r) => self::ENT_SAI[$r->ent_sai ?? ''] ?? '', false]],
                'quantidade_unidade' => fn($c) => [['Quantidade', fn($r) => (float) ($r->quantidade ?? 0), false], ['Unidade', fn($r) => (string) ($r->unidade ?? ''), false]],
                'historico' => fn($c) => [[$c->rotulo, fn($r) => (string) ($r->historico ?? ''), false]],
                'situacao_acerto' => fn($c) => [[$c->rotulo, $situacao, false]],
                'lotes' => fn($c) => [[$c->rotulo, $lotes, false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Acertos de estoque', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        $linhas = [['Acerto', 'Data', 'Hora', 'Cód. produto', 'Produto', 'Setor', 'Entrada/saída', 'Quantidade', 'Unidade', 'Fator', 'Quantidade base', 'Usuário', 'Histórico', 'Situação', 'Lotes/séries']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->item, self::data($r->data ?? null), (string) ($r->hora ?? ''), (int) $r->produto, (string) ($r->produto_descricao ?? ''),
                (string) ($r->setor_nome ?? ''), self::ENT_SAI[$r->ent_sai ?? ''] ?? '', (float) ($r->quantidade ?? 0), (string) ($r->unidade ?? ''),
                (float) ($r->fator ?? 1), (float) ($r->quantidade_base ?? 0), (string) ($r->usuario_nome ?? ''), (string) ($r->historico ?? ''), $situacao($r), $lotes($r)];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Acertos de estoque', $linhas, $descricaoFiltros, [], 'B2');
    }

    private function erroApi($resposta, $dados)
    {
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())->setBody(strip_tags($dados->message ?? 'Filtro inválido.') . ' Volte, ajuste e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação dos acertos de estoque agora. Volte e tente novamente.');
        }
        return null;
    }

    public static function situacaoTexto($r): string
    {
        if (!empty($r->estornado_por)) return 'Estornado pelo acerto ' . $r->estornado_por;
        if (!empty($r->estorno_de)) return 'Estorno do acerto ' . $r->estorno_de;
        return 'Acerto';
    }

    private function descreverFiltros(array $f, string $setorTexto, string $usuarioTexto, string $avancadoTexto): string
    {
        $partes = [];
        if (isset($f['itens'])) $partes[] = count(explode(',', $f['itens'])) . ' acerto(s) selecionado(s)';
        if (isset($f['data_inicial']) || isset($f['data_final'])) {
            $partes[] = 'Período: ' . (isset($f['data_inicial']) ? self::data($f['data_inicial']) : 'início') . ' a ' . (isset($f['data_final']) ? self::data($f['data_final']) : 'hoje');
        }
        if (isset($f['setor'])) $partes[] = 'Setor: ' . ($setorTexto !== '' ? $setorTexto : $f['setor']);
        if (isset($f['ent_sai'])) $partes[] = self::ENT_SAI[$f['ent_sai']] . 's';
        if (isset($f['usuario'])) $partes[] = 'Usuário: ' . ($usuarioTexto !== '' ? $usuarioTexto : $f['usuario']);
        if (isset($f['situacao'])) $partes[] = 'Situação: ' . self::SITUACOES[$f['situacao']];
        if (isset($f['texto'])) $partes[] = 'Busca: "' . $f['texto'] . '"';
        if (isset($f['avancado'])) $partes[] = 'Filtro avançado: ' . mb_strimwidth($avancadoTexto !== '' ? $avancadoTexto : 'sim', 0, 400, '…');
        return $partes ? implode(' · ', $partes) : 'Todos os acertos';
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
