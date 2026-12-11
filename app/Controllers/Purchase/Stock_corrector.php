<?php

namespace App\Controllers\Purchase;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Compras > Estoque > Corretor de estoque: listagem (prévia, Mais ações, filtro avançado, colunas e exportação), Nova
 * correção (com a prévia das diferenças antes de confirmar) e visualização com as diferenças, o movimento gerado e o
 * histórico. Como o desktop (TFRM_ConsultaCorretorEstoque e TFRM_CadastroCorretorEstoque): a correção encerrada não
 * se altera, não se exclui e não tem estorno. API: /corretor_estoque (api/controllers/compra/corretor_estoque.js),
 * gravação pela rotina única de estoque.
 */
class Stock_corrector extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Cadastros > Colaboradores > Configurar Permissões > Venda e Faturamento > Estoque > 379 - Corretor de estoque
    private const PERMISSAO_CONSULTAR = '379.01';
    private const PERMISSAO_CORRIGIR = '379.02';
    private const PERMISSAO_RELATORIO = '379.03';

    public const TIPOS = ['E' => 'Considerar o estoque atual', 'M' => 'Considerar a movimentação', 'B' => 'Balanço', 'Z' => 'Sem diferenças'];
    public const SITUACOES = ['A' => 'Em processamento', 'E' => 'Encerrado', 'R' => 'Não concluído'];
    private const ORDENACOES = ['codigo', 'data', 'tipo', 'setor', 'produtos', 'entradas', 'saidas', 'responsavel', 'situacao', 'data_encerramento', 'empresa'];

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Corretor de estoque',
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
            return redirect()->to(base_url('purchase/stock_corrector'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'purchase/stock_corrector') === false ? $anterior : base_url('modulos'));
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
        $this->scripts_m[] = '/dist/js/purchase/stock_corrector/index.js';
        $this->context['tipos'] = self::TIPOS;
        $this->context['situacoes'] = self::SITUACOES;
        return $this->tela('purchase/stock_corrector/index');
    }

    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_CORRIGIR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/purchase/stock_corrector/create.js';
        return $this->tela('purchase/stock_corrector/form');
    }

    public function view($codigo) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/purchase/stock_corrector/view.js';
        $this->context['id'] = (int) $codigo;
        return $this->tela('purchase/stock_corrector/form');
    }

    /**
     * Exporta as correções com os mesmos filtros, filtro avançado e ordem da listagem. XLSX/CSV seguem as colunas da
     * grid; o PDF é a lista das correções (selecionadas ou filtradas).
     * GET purchase/stock_corrector/exportar/{csv|xlsx|pdf}?texto=&setor=&tipo=&situacao=&responsavel=&com_diferenca=
     *     &data_inicial=&data_final=&codigos=&avancado=&avancado_texto=&setor_texto=&responsavel_texto=&colunas=&ordem=&direcao=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao(self::PERMISSAO_RELATORIO)) {
            return $negado;
        }

        $g = fn($c) => trim((string) $this->request->getGet($c));
        $data = fn($c) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g($c)) ? $g($c) : '';
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) || in_array($g('ordem'), explode(',', $colunas), true) ? $g('ordem') : 'codigo';
        $direcao = $g('direcao') === 'asc' ? 'asc' : 'desc';
        $filtros = array_filter([
            'texto' => $g('texto'),
            'setor' => ctype_digit($g('setor')) ? $g('setor') : '',
            'tipo' => array_key_exists($g('tipo'), self::TIPOS) ? $g('tipo') : '',
            'situacao' => array_key_exists($g('situacao'), self::SITUACOES) ? $g('situacao') : '',
            'responsavel' => ctype_digit($g('responsavel')) ? $g('responsavel') : '',
            'com_diferenca' => in_array($g('com_diferenca'), ['S', 'N'], true) ? $g('com_diferenca') : '',
            'data_inicial' => $data('data_inicial'),
            'data_final' => $data('data_final'),
            'codigos' => preg_match('/^[\d,]+$/', $g('codigos')) ? $g('codigos') : '',
            'avancado' => $g('avancado'),
        ], fn($v) => $v !== '');
        $descricaoFiltros = $this->descreverFiltros($filtros, $g('setor_texto'), $g('responsavel_texto'), $g('avancado_texto'));

        $resposta = $this->curl->request('GET', 'corretor_estoque/', [
            'http_errors' => false,
            'query' => array_merge($filtros, array_filter(['colunas' => $colunas]), [
                'offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($erro = $this->erroApi($resposta, $dados)) {
            return $erro;
        }

        $arquivo = 'corretor-de-estoque-' . date('Ymd-Hi');
        $exportacao = new Exportacao($this->curl);
        $dataHora = fn($r) => self::data($r->data ?? null) . (!empty($r->hora) ? ' ' . $r->hora : '');

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Nº', 'largura' => '6%', 'classe' => 'num'],
                ['titulo' => 'Data', 'largura' => '11%'],
                ['titulo' => 'Tipo de correção', 'largura' => '15%'],
                ['titulo' => 'Setor', 'largura' => '12%'],
                ['titulo' => 'Filtros', 'largura' => '22%'],
                ['titulo' => 'Produtos', 'largura' => '7%', 'classe' => 'num'],
                ['titulo' => 'Responsável', 'largura' => '13%'],
                ['titulo' => 'Situação', 'largura' => '14%'],
            ];
            $linhas = array_map(fn($r) => [
                (int) $r->codigo, $dataHora($r), self::TIPOS[$r->tipo ?? ''] ?? (string) ($r->tipo ?? ''),
                (string) ($r->setor_nome ?? ''), ['texto' => (string) ($r->filtros_texto ?? ''), 'sub' => (string) ($r->observacao ?? '')],
                (int) ($r->produtos ?? 0), (string) ($r->responsavel_nome ?? ''), self::SITUACOES[$r->situacao ?? ''] ?? '',
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Corretor de estoque', $colunasPdf, $linhas, $descricaoFiltros, 'landscape', ['total' => count($linhas)]);
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('corretor_estoque', explode(',', $colunas), $dados->data, $colunasTexto, [
                'data_hora' => fn($c) => [[$c->rotulo, $dataHora, false]],
                'tipo_corretor' => fn($c) => [[$c->rotulo, fn($r) => self::TIPOS[$r->tipo ?? ''] ?? '', false]],
                'situacao_corretor' => fn($c) => [[$c->rotulo, fn($r) => self::SITUACOES[$r->situacao ?? ''] ?? '', false]],
                'filtros_corretor' => fn($c) => [[$c->rotulo, fn($r) => (string) ($r->filtros_texto ?? ''), false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Corretor de estoque', $linhas, $descricaoFiltros, $colunasTexto, 'B2');
            }
        }

        $linhas = [['Nº', 'Data', 'Tipo de correção', 'Setor', 'Filtros', 'Produtos corrigidos', 'Com entrada', 'Com saída', 'Responsável', 'Situação', 'Encerramento', 'Observação']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->codigo, $dataHora($r), self::TIPOS[$r->tipo ?? ''] ?? '', (string) ($r->setor_nome ?? ''), (string) ($r->filtros_texto ?? ''),
                (int) ($r->produtos ?? 0), (int) ($r->entradas ?? 0), (int) ($r->saidas ?? 0), (string) ($r->responsavel_nome ?? ''),
                self::SITUACOES[$r->situacao ?? ''] ?? '', self::data($r->data_encerramento ?? null), (string) ($r->observacao ?? '')];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Corretor de estoque', $linhas, $descricaoFiltros, [], 'B2');
    }

    /**
     * Relatório de uma correção em PDF (o "Relatório" do desktop): dados do corretor e as diferenças apuradas por produto.
     * GET purchase/stock_corrector/relatorio/{codigo}
     */
    public function relatorio($codigo)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_RELATORIO)) {
            return $negado;
        }
        $resposta = $this->curl->request('GET', 'corretor_estoque/' . (int) $codigo, ['http_errors' => false]);
        $d = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 404) {
            throw PageNotFoundException::forPageNotFound();
        }
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())->setBody(strip_tags($d->message ?? 'Sem acesso.'));
        }
        if ($resposta->getStatusCode() !== 200 || !isset($d->codigo)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar o relatório do corretor agora. Volte e tente novamente.');
        }
        $balanco = ($d->tipo ?? '') === 'B';
        $colunas = array_merge([
            ['titulo' => 'Produto', 'largura' => $balanco ? '30%' : '38%'],
            ['titulo' => 'Un.', 'largura' => '5%'],
            ['titulo' => 'Entradas', 'largura' => '8%', 'classe' => 'num'],
            ['titulo' => 'Saídas', 'largura' => '8%', 'classe' => 'num'],
            ['titulo' => 'Saldo do movimento', 'largura' => '10%', 'classe' => 'num'],
            ['titulo' => 'Estoque antes', 'largura' => '9%', 'classe' => 'num'],
        ], $balanco ? [['titulo' => 'Contado no balanço', 'largura' => '9%', 'classe' => 'num']] : [], [
            ['titulo' => 'Estoque correto', 'largura' => '9%', 'classe' => 'num'],
            ['titulo' => ($d->tipo ?? '') === 'M' ? 'Ajuste do saldo' : 'Diferença lançada', 'largura' => '12%', 'classe' => 'num'],
        ]);
        $linhas = array_map(fn($r) => array_merge([
            ['texto' => $r->produto . ' - ' . ($r->descricao ?? ''), 'sub' => !empty($r->referencia) ? 'Ref. ' . $r->referencia : ''],
            (string) ($r->unidade ?? ''), self::qtd($r->entradas ?? 0), self::qtd($r->saidas ?? 0), self::qtd($r->saldo_mvto ?? 0), self::qtd($r->estoque ?? 0),
        ], $balanco ? [isset($r->estoque_balanco) ? self::qtd($r->estoque_balanco) : '—'] : [], [
            self::qtd($r->estoque_correto ?? 0),
            self::sentido($r, $d->tipo ?? ''),
        ]), $d->diferencas ?? []);
        $partes = [
            'Tipo: ' . (self::TIPOS[$d->tipo] ?? $d->tipo),
            'Setor: ' . ($d->setor_nome ?? $d->setor),
            'Data: ' . self::data($d->data) . ' ' . ($d->hora ?? ''),
            'Responsável: ' . ($d->responsavel_nome ?? ''),
            'Situação: ' . (self::SITUACOES[$d->situacao] ?? $d->situacao),
        ];
        if (!empty($d->filtros_texto)) $partes[] = 'Filtros: ' . $d->filtros_texto;
        if (!empty($d->observacao)) $partes[] = 'Observação: ' . $d->observacao;
        return (new Exportacao($this->curl))->pdf('corretor-de-estoque-' . (int) $d->codigo, 'Corretor de estoque nº ' . (int) $d->codigo, $colunas, $linhas,
            implode(' · ', $partes), 'landscape', ['total' => count($linhas)]);
    }

    /**
     * Sentido da diferença no relatório. A diferença é gravada como no desktop: E = o estoque do setor era maior que a
     * movimentação. No tipo "Considerar a movimentação" quem muda é o saldo, no sentido oposto ("Saldo −/+").
     */
    private static function sentido($r, string $tipo): array
    {
        $saida = ($r->ent_sai ?? '') === 'S';
        if ($tipo === 'M') {
            return ['texto' => 'Saldo ' . ($saida ? '+' : '−') . self::qtd($r->diferenca ?? 0), 'cor' => $saida ? '#15803d' : '#b91c1c'];
        }
        return ['texto' => ($saida ? 'Saída ' : 'Entrada ') . self::qtd($r->diferenca ?? 0), 'cor' => $saida ? '#b91c1c' : '#15803d'];
    }

    private function erroApi($resposta, $dados)
    {
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())->setBody(strip_tags($dados->message ?? 'Filtro inválido.') . ' Volte, ajuste e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação do corretor de estoque agora. Volte e tente novamente.');
        }
        return null;
    }

    private function descreverFiltros(array $f, string $setorTexto, string $responsavelTexto, string $avancadoTexto): string
    {
        $partes = [];
        if (isset($f['codigos'])) $partes[] = count(explode(',', $f['codigos'])) . ' correção(ões) selecionada(s)';
        if (isset($f['data_inicial']) || isset($f['data_final'])) {
            $partes[] = 'Período: ' . (isset($f['data_inicial']) ? self::data($f['data_inicial']) : 'início') . ' a ' . (isset($f['data_final']) ? self::data($f['data_final']) : 'hoje');
        }
        if (isset($f['setor'])) $partes[] = 'Setor: ' . ($setorTexto !== '' ? $setorTexto : $f['setor']);
        if (isset($f['tipo'])) $partes[] = 'Tipo: ' . self::TIPOS[$f['tipo']];
        if (isset($f['situacao'])) $partes[] = 'Situação: ' . self::SITUACOES[$f['situacao']];
        if (isset($f['responsavel'])) $partes[] = 'Responsável: ' . ($responsavelTexto !== '' ? $responsavelTexto : $f['responsavel']);
        if (isset($f['com_diferenca'])) $partes[] = $f['com_diferenca'] === 'S' ? 'Com diferenças' : 'Sem diferenças';
        if (isset($f['texto'])) $partes[] = 'Busca: "' . $f['texto'] . '"';
        if (isset($f['avancado'])) $partes[] = 'Filtro avançado: ' . mb_strimwidth($avancadoTexto !== '' ? $avancadoTexto : 'sim', 0, 400, '…');
        return $partes ? implode(' · ', $partes) : 'Todas as correções';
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
