<?php

namespace App\Controllers\General;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Venda e Faturamento > Faturamento > Expedição (TForm_Expedicoes / TCad_Expedicao / TForm_ExpedicoesPendentes /
 * TRel_Expedicoes do desktop, permissão 356 - Mapas de entrega): junta notas numa expedição (responsável, transportadora,
 * veículo e a ordem de entrega), marca como entregue (com as notas entregues e as pendentes) ou aguardando, imprime o
 * romaneio e os canhotos das notas, exporta a planilha de roteirização, as etiquetas das notas e o relatório de expedições. Os dados e as regras
 * ficam na API /expedicoes. A tela antiga general/expedition (entregas do responsável) continua como está.
 */
class Expeditions extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Colaboradores > Permissões de Acesso > Aba Venda e Faturamento > Venda > 356 - Mapas de entrega
    private const PERMISSAO_CONSULTAR = '356.01';
    private const PERMISSAO_NOVA = '356.02';
    private const PERMISSAO_ALTERAR = '356.03';
    private const PERMISSAO_RELATORIOS = '356.05';
    private const ORDENACOES = ['codigo', 'cadastro', 'responsavel', 'transportadora', 'placa', 'situacao'];
    // O PDF do relatório vai até aqui (o dompdf esgota a memória com tabelas muito longas); acima, a planilha
    private const LIMITE_PDF_RELATORIO = 2000;
    private const LINHAS_POR_TABELA = 50;

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Expedição',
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
            return redirect()->to(base_url('general/expeditions'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'general/expeditions') === false ? $anterior : base_url('modulos'));
    }

    private function comGrid(): void
    {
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
    }

    public function index()
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->comGrid();
        $this->scripts_m[] = '/dist/js/general/expeditions/index.js';
        return $this->tela('general/expeditions/index');
    }

    public function create()
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVA)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/expeditions/create.js';
        return $this->tela('general/expeditions/form');
    }

    public function edit($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/expeditions/edit.js';
        $this->context['id'] = (int) $id;
        return $this->tela('general/expeditions/form');
    }

    public function view($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/expeditions/view.js';
        $this->context['id'] = (int) $id;
        return $this->tela('general/expeditions/view');
    }

    /** Dados do romaneio e da roteirização (GET /expedicoes/:id/impressao) ou a resposta de erro. */
    private function dadosImpressao($id)
    {
        $resposta = $this->curl->request('GET', 'expedicoes/' . (int) $id . '/impressao', ['http_errors' => false]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->expedicao)) {
            return $this->response->setStatusCode(in_array($resposta->getStatusCode(), [403, 404], true) ? $resposta->getStatusCode() : 502)
                ->setBody(strip_tags($dados->message ?? 'Não foi possível montar a impressão da expedição agora.') . ' Volte e tente novamente.');
        }
        return $dados;
    }

    /**
     * Romaneio da expedição em PDF (o "Visualizar/imprimir > Detalhado" do desktop): as notas na ordem de entrega, com o
     * cliente, o endereço da nota, o telefone, a janela de entrega e as observações, o peso e o valor, o total e a
     * assinatura do responsável.
     * GET general/expeditions/imprimir/{id}
     */
    public function imprimir($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $dados = $this->dadosImpressao($id);
        if (!is_object($dados) || !isset($dados->expedicao)) {
            return $dados;
        }
        $x = $dados->expedicao;
        $descricao = implode(' · ', array_filter([
            'Cadastro: ' . $this->dataHora($x->cadastro), 'Situação: ' . $x->texto_situacao, 'Responsável: ' . $x->texto_responsavel,
            'Transportadora: ' . ($x->texto_transportadora ?: '-'), $x->endereco_transportadora ? 'Endereço da transportadora: ' . $x->endereco_transportadora : '',
            'Veículo: ' . ($x->texto_veiculo ?: '-'), $x->vendedor ? 'Vendedor: ' . $x->texto_vendedor : '',
        ]));
        $corpo = $this->corpoRomaneio($dados->notas);
        $corpo .= '<table class="assinatura"><tr><td></td><td><div class="linha-assinatura"></div>Responsável: ' . esc($x->texto_responsavel) . '</td></tr></table>';
        $estilos = '.total td { font-weight: bold; border-top: 2px solid #3d5170; } .obs { color: #4b5563; font-style: italic; }
            .assinatura { width: 100%; margin-top: 45px; } .assinatura td { width: 50%; text-align: center; } .linha-assinatura { border-top: 1px solid #1f2937; margin: 0 20px 4px; }';
        return (new Exportacao($this->curl))->pdf('expedicao-' . $x->codigo . '-' . date('Ymd-Hi'), 'Expedição ' . $x->codigo, [], [], $descricao, 'portrait',
            ['corpo' => $corpo, 'estilos' => $estilos, 'total' => count($dados->notas)]);
    }

    /**
     * Canhotos das notas da expedição em PDF (o "Visualizar/imprimir > Canhotos das NFs" do desktop, 356.05): vários por
     * página, na ordem de entrega, com os mesmos dados do canhoto do DANFE. Notas canceladas não entram.
     * GET general/expeditions/canhotos/{id}
     */
    public function canhotos($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_RELATORIOS)) {
            return $negado;
        }
        $resposta = $this->curl->request('GET', 'expedicoes/' . (int) $id . '/canhotos', ['http_errors' => false]);
        $dados = json_decode((string) $resposta->getBody());
        $status = $resposta->getStatusCode();
        if ($status !== 200 || !isset($dados->notas)) {
            return $this->response->setStatusCode(in_array($status, [403, 404], true) ? $status : 502)
                ->setBody(strip_tags($dados->message ?? 'Não foi possível montar os canhotos da expedição agora.') . ' Volte e tente novamente.');
        }
        if (!$dados->notas) {
            return $this->response->setStatusCode(422)->setBody('A expedição não tem notas para imprimir o canhoto (notas canceladas não entram). Volte e confira as notas.');
        }
        $x = $dados->expedicao;
        $html = view('general/expeditions/canhotos_pdf', ['notas' => $dados->notas, 'codigo' => $x->codigo]);
        $rodape = 'Expedição ' . $x->codigo . ($x->texto_responsavel ? ' · Responsável: ' . $x->texto_responsavel : '')
            . ($dados->canceladas ? ' · ' . $dados->canceladas . ' nota(s) cancelada(s) fora da impressão' : '');
        return (new Exportacao($this->curl))->pdfHtml('canhotos-expedicao-' . $x->codigo, $html, 'portrait', $rodape);
    }

    /**
     * Planilha de roteirização (o "Visualizar/imprimir > Exportar Excel" do desktop, "EXPEDIÇÃO/ROTEIRIZAÇÃO"): uma linha por
     * nota, na ordem de entrega, com o cliente, o endereço da nota, o telefone, as instruções e a janela de entrega.
     * GET general/expeditions/roteirizacao/{id}
     */
    public function roteirizacao($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $dados = $this->dadosImpressao($id);
        if (!is_object($dados) || !isset($dados->expedicao)) {
            return $dados;
        }
        $linhas = [['Ordem', 'Cliente', 'Rua e número', 'Bairro', 'Cidade', 'CEP', 'Telefone', 'Instruções', 'Janela de entrega']];
        foreach ($dados->notas as $n) {
            $instrucoes = trim($n->numero . ($n->observacoes !== '' ? ', ' . $n->observacoes : ''));
            $linhas[] = [$n->ordem, $n->fantasia, $n->endereco, $n->bairro, trim($n->cidade_nota . ($n->uf ? '/' . $n->uf : '')), $n->cep, $n->telefone, $instrucoes, $n->janela];
        }
        $x = $dados->expedicao;
        return (new Exportacao($this->curl))->xlsx('roteirizacao-expedicao-' . $x->codigo, 'Roteirização expedição ' . $x->codigo, $linhas,
            'Responsável: ' . $x->texto_responsavel . ' · Transportadora: ' . ($x->texto_transportadora ?: '-') . ' · Veículo: ' . ($x->texto_veiculo ?: '-'), [6, 7], 'C2');
    }

    /**
     * Relatório de expedições (TRel_Expedicoes, 356.05): uma linha por nota (com o tipo de recebimento e a lista dos
     * pedidos) ou os produtos somados, em PDF (até LIMITE_PDF_RELATORIO linhas) ou planilha.
     * GET general/expeditions/relatorio/{pdf|xlsx}?filial=&de=&ate=&situacao=&responsavel=&transportadora=&regiao=&subregiao=&agrupar=faturamento|produto
     *     (e os *_texto para mostrar os nomes nos filtros)
     */
    public function relatorio($formato = 'pdf')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['pdf', 'xlsx'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao(self::PERMISSAO_RELATORIOS)) {
            return $negado;
        }
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $query = ['agrupar' => $g('agrupar') === 'faturamento' ? 'faturamento' : 'produto'];
        foreach (['filial', 'responsavel', 'transportadora', 'regiao', 'subregiao', 'expedicao'] as $c) {
            if (ctype_digit($g($c)) && (int) $g($c) > 0) $query[$c] = (int) $g($c);
        }
        foreach (['de', 'ate'] as $c) {
            if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $g($c))) $query[$c] = $g($c);
        }
        if (in_array($g('situacao'), ['A', 'E'], true)) $query['situacao'] = $g('situacao');
        $resposta = $this->curl->request('GET', 'expedicoes/relatorio', ['http_errors' => false, 'query' => $query]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->linhas)) {
            return $this->response->setStatusCode(in_array($resposta->getStatusCode(), [403, 422], true) ? $resposta->getStatusCode() : 502)
                ->setBody(strip_tags($dados->message ?? 'Não foi possível gerar o relatório de expedições agora.') . ' Volte e tente novamente.');
        }
        $produto = $query['agrupar'] === 'produto';
        if ($formato === 'pdf') {
            // O dompdf precisa de mais memória e tempo para relatórios de milhares de linhas
            ini_set('memory_limit', '1024M');
            set_time_limit(600);
        }
        if ($formato === 'pdf' && count($dados->linhas) > self::LIMITE_PDF_RELATORIO) {
            return $this->response->setStatusCode(422)->setBody('O relatório tem ' . number_format(count($dados->linhas), 0, ',', '.') . ' linhas; o PDF vai até '
                . number_format(self::LIMITE_PDF_RELATORIO, 0, ',', '.') . '. Volte e gere a planilha, ou diminua o período.');
        }
        $data = fn($v) => $v ? date('d/m/Y', strtotime($v)) : '';
        $nomeOu = fn($c, $padrao) => $g($c . '_texto') !== '' ? $g($c . '_texto') : $padrao;
        $descricao = implode(' · ', array_filter([
            'Empresa: ' . (isset($query['filial']) ? $nomeOu('filial', $query['filial']) : 'todas'),
            'Período: ' . (isset($query['de']) || isset($query['ate']) ? trim(($data($query['de'] ?? '') ?: '...') . ' até ' . ($data($query['ate'] ?? '') ?: '...')) : 'todos'),
            'Situação: ' . (['A' => 'aguardando entrega', 'E' => 'entregue'][$query['situacao'] ?? ''] ?? 'todas'),
            isset($query['expedicao']) ? 'Expedição: ' . $query['expedicao'] : '',
            isset($query['responsavel']) ? 'Responsável: ' . $nomeOu('responsavel', $query['responsavel']) : '',
            isset($query['transportadora']) ? 'Transportadora: ' . $nomeOu('transportadora', $query['transportadora']) : '',
            isset($query['regiao']) ? 'Região: ' . $nomeOu('regiao', $query['regiao']) : '',
            isset($query['subregiao']) ? 'Sub-região: ' . $nomeOu('subregiao', $query['subregiao']) : '',
            'Agrupado por ' . $query['agrupar'],
        ]));
        $exportacao = new Exportacao($this->curl);
        $arquivo = 'expedicoes-' . date('Ymd-Hi');
        $somar = fn($campo) => array_sum(array_map(fn($r) => (float) $r->$campo, $dados->linhas));
        if ($produto) {
            if ($formato === 'xlsx') {
                $linhas = [['Código', 'C. barras / fabricante', 'Descrição', 'Quantidade', 'Peso un.', 'Peso total', 'Total c/ desc.']];
                foreach ($dados->linhas as $r) $linhas[] = [$r->codigo, (string) $r->fabricante, (string) $r->descricao, (float) $r->quantidade, (float) $r->peso, (float) $r->peso_total, (float) $r->total];
                return $exportacao->xlsx($arquivo, 'Relatório de expedições por produto', $linhas, $descricao, [2]);
            }
            $colunas = [['titulo' => 'Código', 'largura' => '8%', 'classe' => 'num'], ['titulo' => 'C. barras / fabricante', 'largura' => '14%'], ['titulo' => 'Descrição', 'largura' => '38%'],
                ['titulo' => 'Quantidade', 'largura' => '10%', 'classe' => 'num direita'], ['titulo' => 'Peso un.', 'largura' => '9%', 'classe' => 'num direita'],
                ['titulo' => 'Peso total', 'largura' => '9%', 'classe' => 'num direita'], ['titulo' => 'Total c/ desc.', 'largura' => '12%', 'classe' => 'num direita']];
            $linhas = array_map(fn($r) => [$r->codigo, (string) $r->fabricante, (string) $r->descricao, self::numero($r->quantidade), self::numero($r->peso, 3),
                self::numero($r->peso_total), self::numero($r->total)], $dados->linhas);
            $linhas[] = ['', '', 'Total', '', '', self::numero($somar('peso_total')), self::numero($somar('total'))];
            return $exportacao->pdf($arquivo, 'Relatório de expedições', $colunas, $linhas, $descricao, 'landscape', ['total' => count($dados->linhas)]);
        }
        if ($formato === 'xlsx') {
            $linhas = [['Expedição', 'Situação da expedição', 'Empresa', 'Faturamento', 'Emissão', 'Pedido', 'Cliente', 'Cidade', 'Região', 'Tipo de recebimento', 'Peso líquido', 'Valor']];
            foreach ($dados->linhas as $r) {
                $linhas[] = [$r->expedicao, $r->situacao_expedicao, $r->empresa, $r->numero, $data($r->emissao), $r->pedido ?: '', $r->cliente, $r->cidade,
                    trim($r->regiao . ($r->subregiao ? ' · ' . $r->subregiao : '')), $r->tipo_recebimento, (float) $r->peso, (float) $r->total];
            }
            return $exportacao->xlsx($arquivo, 'Relatório de expedições', $linhas, $descricao, [4]);
        }
        $colunas = [['titulo' => 'Expedição', 'largura' => '7%', 'classe' => 'num'], ['titulo' => 'Empresa', 'largura' => '13%'], ['titulo' => 'Faturamento', 'largura' => '12%', 'classe' => 'num'],
            ['titulo' => 'Emissão', 'largura' => '8%'], ['titulo' => 'Cliente', 'largura' => '30%'], ['titulo' => 'Tipo de recebimento', 'largura' => '12%'],
            ['titulo' => 'Peso líq.', 'largura' => '8%', 'classe' => 'num direita'], ['titulo' => 'Valor', 'largura' => '10%', 'classe' => 'num direita']];
        $linhas = array_map(fn($r) => [$r->expedicao, $r->empresa, $r->numero, $data($r->emissao),
            ['texto' => (string) $r->cliente, 'sub' => trim($r->cidade . ($r->regiao ? ' · ' . $r->regiao : ''))], $r->tipo_recebimento, self::numero($r->peso), self::numero($r->total)], $dados->linhas);
        $linhas[] = ['', '', '', '', 'Total', '', self::numero($somar('peso')), self::numero($somar('total'))];
        // Como o desktop: a lista dos pedidos no rodapé
        $pedidos = array_values(array_unique(array_filter(array_map(fn($r) => $r->pedido, $dados->linhas))));
        if ($pedidos) $linhas[] = ['', '', '', '', ['texto' => 'Pedidos', 'sub' => mb_strimwidth(implode('; ', $pedidos), 0, 4000, '…')], '', '', ''];
        return $exportacao->pdf($arquivo, 'Relatório de expedições', $colunas, $linhas, $descricao, 'landscape', ['total' => count($dados->linhas)]);
    }

    /**
     * Exporta a lista de expedições com a busca, as situações, o período, o responsável e o filtro avançado (356.05).
     * GET general/expeditions/exportar/{csv|xlsx|pdf}?texto=&situacoes=&de=&ate=&responsavel=&avancado=&avancado_texto=&ordem=&direcao=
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
        $ordem = $g('ordem') !== '' && in_array($g('ordem'), self::ORDENACOES, true) ? $g('ordem') : 'codigo';
        $direcao = $g('direcao') === 'asc' ? 'asc' : 'desc';
        $filtros = array_filter([
            'texto' => $g('texto'), 'avancado' => $g('avancado'), 'situacoes' => preg_replace('/[^AE,]/', '', $g('situacoes')),
            'de' => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g('de')) ? $g('de') : '', 'ate' => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g('ate')) ? $g('ate') : '',
            'responsavel' => ctype_digit($g('responsavel')) ? $g('responsavel') : '',
        ], fn($v) => $v !== '');
        $resposta = $this->curl->request('GET', 'expedicoes/', [
            'http_errors' => false, 'query' => array_merge($filtros, ['offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]])]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())->setBody(strip_tags($dados->message ?? 'Filtro inválido.') . ' Volte, ajuste e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação das expedições agora. Volte e tente novamente.');
        }
        $exportacao = new Exportacao($this->curl);
        $arquivo = 'expedicoes-' . date('Ymd-Hi');
        $data = fn($v) => $v ? date('d/m/Y', strtotime($v)) : '...';
        $partes = ['Ordenado por ' . $ordem . ($direcao === 'desc' ? ' (decrescente)' : '')];
        if (isset($filtros['situacoes'])) $partes[] = 'Situações: ' . str_replace(['A', 'E', ','], ['aguardando entrega', 'entregue', ', '], $filtros['situacoes']);
        if (isset($filtros['de']) || isset($filtros['ate'])) $partes[] = 'Cadastro: ' . $data($filtros['de'] ?? '') . ' até ' . $data($filtros['ate'] ?? '');
        if (isset($filtros['responsavel'])) $partes[] = 'Responsável: ' . ($g('responsavel_texto') ?: $filtros['responsavel']);
        if (isset($filtros['texto'])) $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        if (isset($filtros['avancado'])) $partes[] = 'Filtro avançado: ' . mb_strimwidth($g('avancado_texto') ?: 'sim', 0, 400, '…');
        $descricao = implode(' · ', $partes);
        if ($formato === 'pdf') {
            $colunas = [['titulo' => 'Expedição', 'largura' => '8%', 'classe' => 'num'], ['titulo' => 'Cadastro', 'largura' => '11%'], ['titulo' => 'Responsável', 'largura' => '20%'],
                ['titulo' => 'Transportadora', 'largura' => '21%'], ['titulo' => 'Veículo', 'largura' => '8%'], ['titulo' => 'Situação', 'largura' => '12%'],
                ['titulo' => 'Notas', 'largura' => '7%', 'classe' => 'num direita'], ['titulo' => 'Total', 'largura' => '13%', 'classe' => 'num direita']];
            $linhas = array_map(fn($r) => [$r->codigo, $this->dataHora($r->cadastro), $r->texto_responsavel, $r->texto_transportadora, $r->placa, $r->texto_situacao, $r->qtd_notas,
                'R$ ' . self::numero($r->total)], array_slice($dados->data, 0, 1000));
            return $exportacao->pdf($arquivo, 'Expedições', $colunas, $linhas, $descricao, 'landscape');
        }
        $linhas = [['Expedição', 'Cadastro', 'Situação', 'Responsável', 'Vendedor', 'Transportadora', 'Veículo', 'Notas', 'Total', 'Peso líquido']];
        foreach ($dados->data as $r) {
            $linhas[] = [$r->codigo, $this->dataHora($r->cadastro), $r->texto_situacao, $r->texto_responsavel, $r->texto_vendedor, $r->texto_transportadora, $r->placa,
                $r->qtd_notas, (float) $r->total, (float) $r->peso];
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, 'Expedições', $linhas, $descricao, [], 'B2');
    }

    private function dataHora($v): string
    {
        return $v ? date('d/m/Y H:i', strtotime($v)) : '';
    }

    private static function numero($v, int $casas = 2): string
    {
        return number_format((float) $v, $casas, ',', '.');
    }

    /**
     * Notas do romaneio em tabelas de LINHAS_POR_TABELA linhas (o dompdf esgota a memória com uma tabela muito longa),
     * com o total no fim. Texto já escapado.
     */
    private function corpoRomaneio(array $notas): string
    {
        $cabecalho = '<thead><tr><th style="width:5%" class="direita">Seq.</th><th style="width:14%">Nota</th><th style="width:9%">Emissão</th><th>Cliente e entrega</th>'
            . '<th style="width:9%" class="direita">Peso líq.</th><th style="width:12%" class="direita">Valor</th></tr></thead>';
        $html = '';
        $peso = $total = 0;
        foreach (array_chunk($notas, self::LINHAS_POR_TABELA) as $bloco) {
            $html .= '<table class="lista">' . $cabecalho . '<tbody>';
            foreach ($bloco as $n) {
                $endereco = implode(' · ', array_filter([$n->endereco, $n->complemento, $n->bairro, trim($n->cidade_nota . ($n->uf ? '/' . $n->uf : '')), $n->cep ? 'CEP ' . $n->cep : '']));
                $contato = implode(' · ', array_filter([$n->telefone ? 'Tel. ' . $n->telefone : '', $n->janela ? 'Janela: ' . $n->janela : '', $n->pedido ? 'Pedido ' . $n->pedido : '']));
                $cliente = esc($n->cliente)
                    . ($endereco ? '<div class="sub">' . esc($endereco) . '</div>' : '')
                    . ($contato ? '<div class="sub">' . esc($contato) . '</div>' : '')
                    . ($n->observacoes !== '' ? '<div class="sub obs">' . esc(mb_strimwidth($n->observacoes, 0, 300, '…')) . '</div>' : '');
                $html .= '<tr><td class="num direita">' . (int) $n->ordem . '</td><td class="num">' . esc($n->numero) . '<div class="sub">' . esc($n->empresa) . '</div></td>'
                    . '<td class="num">' . ($n->emissao ? date('d/m/Y', strtotime($n->emissao)) : '') . '</td><td>' . $cliente . '</td>'
                    . '<td class="num direita">' . self::numero($n->peso) . '</td><td class="num direita">' . self::numero($n->total) . '</td></tr>';
                $peso += $n->peso;
                $total += $n->total;
            }
            $html .= '</tbody></table>';
        }
        $html .= '<table class="lista"><tbody><tr class="total"><td style="width:5%"></td><td style="width:14%"></td><td style="width:9%"></td><td class="direita">Total (' . count($notas)
            . ' notas)</td><td style="width:9%" class="num direita">' . self::numero($peso) . '</td><td style="width:12%" class="num direita">' . self::numero($total) . '</td></tr></tbody></table>';
        return $html;
    }

    private function tela(string $view)
    {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
