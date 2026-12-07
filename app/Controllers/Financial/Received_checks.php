<?php

namespace App\Controllers\Financial;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Financeiro > Recebimentos > Cheques recebidos (TForm_Cheques do desktop, permissão 103): listagem com os filtros do
 * desktop, cadastro (Novo/Alterar), exclusão, devolução/substituição, desfazer substituição, troca no caixa,
 * origem/destino, o relatório (simples ou detalhado, agrupado também pela conta de destino, que cobre o relatório 121 do
 * desktop) e a exportação no layout RGBsys. Os dados e as regras ficam na API /cheque_recebido.
 */
class Received_checks extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Colaboradores > Permissões de Acesso > Aba Financeiro > Recebimentos > 103 - Cheques recebidos
    private const PERMISSAO_CONSULTAR = '103.01';
    private const PERMISSAO_NOVO = '103.02';
    private const PERMISSAO_ALTERAR = '103.03';
    private const PERMISSAO_RELATORIOS = '103.05';
    private const PERMISSAO_RGBSYS = '103.09';
    // Exportação RGBsys: cheques por arquivo (a API confere de novo)
    private const LIMITE_RGBSYS = 500;
    // PDF (Dompdf) com muitas linhas estoura a memória: até este tanto; a planilha leva todas
    private const LIMITE_PDF = 500;
    private const LIMITE_PDF_DETALHADO = 200;

    public const SITUACOES = ['C' => 'Em carteira', 'X' => 'Em caixa', 'D' => 'Depositado', 'P' => 'Usado em pagamento', 'T' => 'Descontado', 'S' => 'Substituído'];
    private const ORDENACOES = ['situacao', 'codigo', 'cliente', 'numero', 'banco', 'agencia', 'conta', 'valor', 'cadastro', 'vencimento', 'baixa', 'alinea', 'emitente'];
    // Agrupamentos do relatório e a ordem de cada um
    public const AGRUPAMENTOS = [
        'nenhum' => ['Sem agrupamento', 'vencimento'], 'vencimento' => ['Vencimento', 'vencimento'], 'cliente' => ['Cliente', 'cliente'],
        'situacao' => ['Situação', 'situacao'], 'banco' => ['Banco', 'banco'],
        // Relatório 121 do desktop (Depósitos/descontos por conta): a conta do depósito ou, sem ela, a do desconto
        'conta_destino' => ['Conta de destino (depósito/desconto)', 'conta_destino'],
    ];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/inputmask/jquery.inputmask.min.js', '/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Cheques recebidos',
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
            return redirect()->to(base_url('financial/received_checks'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'financial/received_checks') === false ? $anterior : base_url('modulos'));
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
        $this->scripts_m[] = '/dist/js/financial/received_checks/index.js';
        $this->context['situacoes'] = self::SITUACOES;
        $this->context['agrupamentos'] = self::AGRUPAMENTOS;
        return $this->tela('financial/received_checks/index');
    }

    public function create()
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/financial/received_checks/create.js';
        return $this->tela('financial/received_checks/form');
    }

    public function edit($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/financial/received_checks/edit.js';
        $this->context['id'] = $id;
        return $this->tela('financial/received_checks/form');
    }

    public function view($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/financial/received_checks/view.js';
        $this->context['id'] = $id;
        return $this->tela('financial/received_checks/form');
    }

    /** Filtros da listagem lidos do GET ou de `$origem` (os mesmos nomes da API), só com valores válidos. */
    private function filtros(?array $origem = null): array
    {
        $g = $origem === null
            ? fn($c) => trim((string) $this->request->getGet($c))
            : fn($c) => is_scalar($origem[$c] ?? null) ? trim((string) $origem[$c]) : '';
        $data = fn($c) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g($c)) ? $g($c) : '';
        $valor = fn($c) => preg_match('/^\d+(\.\d{1,2})?$/', $g($c)) ? $g($c) : '';
        $situacoes = array_values(array_intersect(explode(',', strtoupper($g('situacoes'))), array_keys(self::SITUACOES)));
        return array_filter([
            'situacoes' => $situacoes ? implode(',', $situacoes) : 'C,X',
            'texto' => $g('texto'),
            'historico' => $g('historico'),
            'cliente' => preg_match('/^[A-Za-z0-9]{1,40}$/', $g('cliente')) ? $g('cliente') : '', // número ou código codificado
            'filial' => ctype_digit($g('filial')) ? $g('filial') : '',
            'alinea' => ctype_digit($g('alinea')) ? $g('alinea') : '',
            'vencimento_inicial' => $data('vencimento_inicial'),
            'vencimento_final' => $data('vencimento_final'),
            'cadastro_inicial' => $data('cadastro_inicial'),
            'cadastro_final' => $data('cadastro_final'),
            'baixa_inicial' => $data('baixa_inicial'),
            'baixa_final' => $data('baixa_final'),
            'valor_inicial' => $valor('valor_inicial'),
            'valor_final' => $valor('valor_final'),
            'avancado' => $g('avancado'),
        ], fn($v) => $v !== '');
    }

    /**
     * Exporta os cheques com os filtros, o filtro avançado e a ordem da grid.
     * GET financial/received_checks/exportar/{csv|xlsx|pdf}?<filtros>&colunas=&ordem=&direcao=&cliente_texto=&avancado_texto=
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
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) || in_array($g('ordem'), explode(',', $colunas), true) ? $g('ordem') : 'vencimento';
        $direcao = $g('direcao') === 'desc' ? 'desc' : 'asc';
        $filtros = $this->filtros();
        $dados = $this->consultarApi('cheque_recebido/', array_merge($filtros, array_filter(['colunas' => $colunas]), [
            'offset' => 0, 'limit' => -1, 'sem_resumo' => 1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
        ]));
        if (!is_object($dados)) {
            return $dados;
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'cheques-recebidos-' . date('Ymd-Hi');
        $descricao = $this->descreverFiltros($filtros, $g('cliente_texto'), $g('avancado_texto'));
        $cliente = fn($r) => trim((string) ($r->cliente_nome ?? ''));

        if ($formato === 'pdf') {
            ini_set('memory_limit', '512M');
            if (count($dados->data) > self::LIMITE_PDF) {
                $descricao .= ' · PDF com os primeiros ' . number_format(self::LIMITE_PDF, 0, ',', '.') . ' de ' . number_format(count($dados->data), 0, ',', '.') . ' cheques (use a planilha para todos)';
                $dados->data = array_slice($dados->data, 0, self::LIMITE_PDF);
            }
            $colunasPdf = [
                ['titulo' => 'Número', 'largura' => '9%'], ['titulo' => 'Banco / agência / conta', 'largura' => '16%'], ['titulo' => 'Cliente / emitente', 'largura' => '30%'],
                ['titulo' => 'Cadastro', 'largura' => '8%'], ['titulo' => 'Vencimento', 'largura' => '8%'], ['titulo' => 'Situação', 'largura' => '17%'],
                ['titulo' => 'Valor', 'largura' => '12%', 'classe' => 'num'],
            ];
            $total = 0.0;
            $linhas = array_map(function ($r) use (&$total, $cliente) {
                $total += (float) $r->valor;
                return [
                    $r->numero, ['texto' => (string) ($r->banco ?? ''), 'sub' => trim('Ag. ' . ($r->agencia ?? '') . ' · C/C ' . ($r->conta ?? ''))],
                    ['texto' => $cliente($r) ?: '—', 'sub' => (string) ($r->emitente ?? '')],
                    self::data($r->cadastro ?? null), self::data($r->vencimento ?? null),
                    ['texto' => self::SITUACOES[$r->situacao] ?? $r->situacao, 'sub' => trim((string) ($r->destino ?? '') . (!empty($r->alinea) ? ' · alínea ' . $r->alinea : ''), ' ·')],
                    self::moeda($r->valor),
                ];
            }, $dados->data);
            $linhas[] = ['', '', ['texto' => 'Total', 'sub' => count($dados->data) . ' cheque(s)'], '', '', '', self::moeda($total)];
            return $exportacao->pdf($arquivo, 'Cheques recebidos', $colunasPdf, $linhas, $descricao, 'landscape');
        }

        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('cheques_recebidos', explode(',', $colunas), $dados->data, $colunasTexto, [
                'situacao' => fn($c) => [[$c->rotulo, fn($r) => self::SITUACOES[$r->situacao] ?? $r->situacao, false]],
                'cliente' => fn($c) => [['Cód. cliente', fn($r) => (int) $r->cliente, false], [$c->rotulo, $cliente, false]],
                'alinea' => fn($c) => [[$c->rotulo, fn($r) => (string) ($r->alinea_texto ?? ''), false]],
                'historico' => fn($c) => [[$c->rotulo, fn($r) => (string) ($r->historico ?? ''), false]],
                'moeda' => fn($c) => [[$c->rotulo, fn($r) => isset($r->{$c->dado ?? ''}) ? (float) $r->{$c->dado} : (isset($r->{'col_' . $c->coluna}) ? (float) $r->{'col_' . $c->coluna} : ''), false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Cheques recebidos', $linhas, $descricao, $colunasTexto, 'C2');
            }
        }
        // Colunas da grid do desktop
        $linhas = [['Código', 'Cliente', 'Número', 'Banco', 'Agência', 'Conta', 'Valor', 'Cadastro', 'Vencimento', 'Baixa', 'Alínea', 'Situação']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->codigo, $cliente($r), (string) $r->numero, (string) ($r->banco ?? ''), (string) ($r->agencia ?? ''), (string) ($r->conta ?? ''), (float) $r->valor,
                self::data($r->cadastro ?? null), self::data($r->vencimento ?? null), self::data($r->baixa ?? null), (int) $r->alinea, self::SITUACOES[$r->situacao] ?? $r->situacao];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Cheques recebidos', $linhas, $descricao, ['C', 'D', 'E', 'F'], 'C2');
    }

    /**
     * Relatório de cheques recebidos (Rel_Cheques do desktop): simples ou detalhado (com os títulos recebidos e pagos
     * com cada cheque), agrupado por vencimento, cliente, situação, banco ou sem agrupamento, com subtotal por grupo.
     * GET financial/received_checks/relatorio?<filtros>&agrupar=&tipo=simples|detalhado&cliente_texto=&avancado_texto=
     */
    public function relatorio()
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_RELATORIOS)) {
            return $negado;
        }
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $agrupar = array_key_exists($g('agrupar'), self::AGRUPAMENTOS) ? $g('agrupar') : 'vencimento';
        $detalhado = $g('tipo') === 'detalhado';
        $filtros = $this->filtros();
        ini_set('memory_limit', '512M');
        $dados = $this->consultarApi('cheque_recebido/relatorio', array_merge($filtros, [
            'detalhado' => $detalhado ? 1 : 0, 'limit' => $detalhado ? self::LIMITE_PDF_DETALHADO : self::LIMITE_PDF,
            'ordem' => json_encode([['campo' => self::AGRUPAMENTOS[$agrupar][1], 'ordem' => 'asc']]),
        ]));
        if (!is_object($dados)) {
            return $dados;
        }
        $total = (int) $dados->total;
        $grupos = [];
        foreach ($dados->data as $r) {
            $chave = match ($agrupar) {
                'nenhum' => '',
                'cliente' => trim(($r->cliente ?: '') . ' - ' . ($r->cliente_nome ?? ''), ' -') ?: '(sem cliente)',
                'situacao' => self::SITUACOES[$r->situacao] ?? $r->situacao,
                'banco' => trim((string) ($r->banco ?? '')) ?: '(sem banco)',
                'conta_destino' => !empty($r->conta_destino)
                    ? 'Conta ' . $r->conta_destino . ' - ' . trim((string) ($r->conta_destino_nome ?? ''))
                    : 'Sem conta de destino (carteira, caixa ou pagamento)',
                default => 'Vencimento ' . (self::data($r->vencimento ?? null) ?: '(sem data)'),
            };
            $grupos[$chave][] = $r;
        }
        $descricao = $this->descreverFiltros($filtros, $g('cliente_texto'), $g('avancado_texto'))
            . ' · ' . ($agrupar === 'nenhum' ? 'Sem agrupamento' : 'Agrupado por ' . mb_strtolower(self::AGRUPAMENTOS[$agrupar][0])) . ($detalhado ? ' · detalhado' : '');
        if ($total > count($dados->data)) {
            $descricao .= ' · Mostrando os primeiros ' . number_format(count($dados->data), 0, ',', '.') . ' de ' . number_format($total, 0, ',', '.') . ' cheques: refine os filtros';
        }
        $corpo = view('financial/received_checks/relatorio', ['grupos' => $grupos, 'detalhado' => $detalhado, 'agrupar' => $agrupar]);
        return (new Exportacao($this->curl))->pdf('relatorio-cheques-recebidos-' . date('Ymd-Hi'), 'Relatório de cheques recebidos', [], [], $descricao, 'landscape', [
            'corpo' => $corpo, 'estilos' => Cash_summary::ESTILOS_RELATORIO, 'total' => count($dados->data),
        ]);
    }

    /**
     * Exportação no layout RGBsys (103.09): repassa à API os cheques selecionados ({ codigos }) ou os filtros da grid
     * ({ filtros }, com a ordem) e devolve o arquivo CHEQUES<ddmmaa>.txt (Windows-1252, CRLF) como a API montou.
     * POST JSON financial/received_checks/exportar_rgbsys. Erro: texto com a mensagem e a lista da API.
     */
    public function exportarRgbsys()
    {
        if (!has_permission(self::PERMISSAO_RGBSYS)) {
            return $this->textoErro(403, aviso_permissao(self::PERMISSAO_RGBSYS));
        }
        $pedido = $this->request->getJSON(true) ?: [];
        // Seleção informada sem nenhum código válido: 422 (nunca vira "todos os filtrados")
        $informados = array_values(array_filter(array_map(fn($v) => is_scalar($v) ? trim((string) $v) : '', is_string($pedido['codigos'] ?? null) ? explode(',', $pedido['codigos']) : (array) ($pedido['codigos'] ?? [])), fn($v) => $v !== ''));
        $codigos = array_values(array_unique(array_map('intval', array_filter($informados, fn($v) => ctype_digit($v) && (int) $v > 0))));
        if ($informados && !$codigos) {
            return $this->textoErro(422, 'Nenhum cheque válido selecionado.');
        }
        // Filtros só como objeto JSON ({} vazio vale: os filtros padrão da tela)
        $filtros = $pedido['filtros'] ?? null;
        $temFiltros = is_array($filtros) && ($filtros === [] || !array_is_list($filtros));
        if (!$codigos && !$temFiltros) {
            return $this->textoErro(422, 'Selecione os cheques ou informe os filtros da exportação.');
        }
        if (count($codigos) > self::LIMITE_RGBSYS) {
            return $this->textoErro(422, 'Escolha até ' . self::LIMITE_RGBSYS . ' cheques por arquivo. Filtre ou selecione menos cheques.');
        }
        $corpo = ['codigos' => $codigos];
        if (!$codigos) {
            $origem = $filtros;
            $corpo['filtros'] = $this->filtros($origem);
            $ordem = json_decode((string) ($origem['ordem'] ?? ''), true);
            if (is_array($ordem) && isset($ordem[0]['campo']) && preg_match('/^[a-z_]{1,40}$/', (string) $ordem[0]['campo'])) {
                $corpo['filtros']['ordem'] = json_encode([['campo' => $ordem[0]['campo'], 'ordem' => ($ordem[0]['ordem'] ?? '') === 'desc' ? 'desc' : 'asc']]);
            }
        }
        $resposta = $this->curl->request('POST', 'cheque_recebido/exportar_rgbsys', ['http_errors' => false, 'timeout' => 120, 'json' => $corpo]);
        $tipo = $resposta->getHeaderLine('Content-Type');
        if ($resposta->getStatusCode() !== 200 || stripos($tipo, 'text/plain') === false) {
            $r = json_decode((string) $resposta->getBody());
            $erros = isset($r->erros) && is_array($r->erros) ? $r->erros : [];
            if ($erros && count($erros) === 1 && $erros[0] === ($r->message ?? null)) {
                $erros = [];
            }
            $status = $resposta->getStatusCode();
            return $this->textoErro($status >= 400 ? $status : 502, $r->message ?? 'Não foi possível gerar o arquivo do RGBsys agora. Tente novamente.', $erros);
        }
        $nome = preg_match('/filename="(CHEQUES\d{6}\.txt)"/', $resposta->getHeaderLine('Content-Disposition'), $m) ? $m[1] : 'CHEQUES' . date('dmy') . '.txt';
        return $this->response->setContentType('text/plain; charset=windows-1252')
            ->setHeader('Content-Disposition', 'attachment; filename="' . $nome . '"')
            ->setHeader('X-Quantidade-Cheques', $resposta->getHeaderLine('X-Quantidade-Cheques'))
            ->setBody((string) $resposta->getBody());
    }

    /** Erro em texto para o download (sem HTML e com as entidades decodificadas): mensagem e, depois, a lista. */
    private function textoErro(int $status, string $mensagem, array $erros = [])
    {
        $limpar = fn($t) => html_entity_decode(strip_tags(str_replace(['<br>', '<br/>', '<br />'], ' ', (string) $t)), ENT_QUOTES, 'UTF-8');
        $texto = $limpar($mensagem) . ($erros ? "\n\n- " . implode("\n- ", array_map($limpar, $erros)) : '');
        return $this->response->setStatusCode($status)->setContentType('text/plain; charset=UTF-8')->setBody($texto);
    }

    /** GET na API; devolve os dados ou a resposta de erro pronta para o navegador. */
    private function consultarApi(string $rota, array $query)
    {
        $resposta = $this->curl->request('GET', $rota, ['http_errors' => false, 'query' => $query]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())->setBody(strip_tags($dados->message ?? 'Filtro inválido.') . ' Volte, ajuste e tente de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar o arquivo dos cheques recebidos agora. Volte e tente novamente.');
        }
        return $dados;
    }

    private function descreverFiltros(array $f, string $clienteTexto, string $avancadoTexto): string
    {
        $partes = ['Situação: ' . implode(', ', array_map(fn($s) => self::SITUACOES[$s], explode(',', $f['situacoes'])))];
        if (isset($f['cliente'])) $partes[] = 'Cliente: ' . ($clienteTexto !== '' ? $clienteTexto : $f['cliente']);
        if (isset($f['filial'])) $partes[] = 'Empresa: ' . $f['filial'];
        foreach (['vencimento' => 'Vencimento', 'cadastro' => 'Cadastro', 'baixa' => 'Baixa'] as $campo => $rotulo) {
            if (isset($f["{$campo}_inicial"]) || isset($f["{$campo}_final"])) {
                $partes[] = $rotulo . ': ' . (isset($f["{$campo}_inicial"]) ? self::data($f["{$campo}_inicial"]) : 'início') . ' a ' . (isset($f["{$campo}_final"]) ? self::data($f["{$campo}_final"]) : 'hoje');
            }
        }
        if (isset($f['valor_inicial']) || isset($f['valor_final'])) {
            $partes[] = 'Valor' . (isset($f['valor_inicial']) ? ' de ' . self::moeda($f['valor_inicial']) : '') . (isset($f['valor_final']) ? ' até ' . self::moeda($f['valor_final']) : '');
        }
        if (isset($f['alinea'])) $partes[] = 'Alínea ' . $f['alinea'];
        if (isset($f['texto'])) $partes[] = 'Busca: "' . $f['texto'] . '"';
        if (isset($f['historico'])) $partes[] = 'Histórico: "' . $f['historico'] . '"';
        if (isset($f['avancado'])) $partes[] = 'Filtro avançado: ' . mb_strimwidth($avancadoTexto !== '' ? $avancadoTexto : 'sim', 0, 400, '…');
        return implode(' · ', $partes);
    }

    // Datas "0000-00-00" do desktop ficam em branco
    public static function data($data): string
    {
        return $data && substr((string) $data, 0, 4) > '1900' ? date('d/m/Y', strtotime(substr((string) $data, 0, 10))) : '';
    }

    public static function moeda($valor): string
    {
        return number_format((float) $valor, 2, ',', '.');
    }

    private function tela(string $view)
    {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
