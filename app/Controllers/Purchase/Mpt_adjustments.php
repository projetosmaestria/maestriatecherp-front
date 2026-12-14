<?php

namespace App\Controllers\Purchase;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Compras > Estoque > Acertos MPT (mercadoria em poder de terceiros): listagem dos movimentos de clientes ou de
 * fornecedores (de notas e de acertos manuais) com a visão de saldos por produto, filtro avançado, colunas e
 * exportação; Novo acerto (vários produtos de um cliente/fornecedor, com o acerto de estoque junto se pedido) e
 * visualização com o estorno e o histórico. Como o desktop (VENDAS/AcertosSaldos.pas e CadAcertoSaldo.pas, menus
 * "Acertos MPT de Clientes" e "de Fornecedores"): não há alterar nem excluir; a correção é o estorno.
 * Também é o relatório 325 do desktop ("Movimentação de saldo/R.M.A. do cliente/fornecedor", RelAcertosSaldos.pas):
 * abre com a 324.01 ou a 325.01, o item do menu (?relatorio=1) entra no extrato de clientes e fornecedores, e as visões
 * Extrato, Saldos e Resumos (por cliente/fornecedor e por produto) mostram saldo anterior, saldo final e valores
 * (custo médio com 009.11 ou 325.02; valor unitário com 325.03).
 * API: /acerto_mpt (api/controllers/compra/acerto_mpt.js).
 */
class Mpt_adjustments extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Cadastros > Colaboradores > Configurar Permissões > Venda e Faturamento > Estoque > 324 - Acertos de saldos/R.M.A.
    private const PERMISSAO_CONSULTAR = '324.01';
    private const PERMISSAO_NOVO = '324.02';
    private const PERMISSAO_RELATORIOS = '324.03';
    // Venda e Faturamento > Estoque > 325 - Movimentação de saldo/R.M.A.: 01 Acessar, 02 Exibir custo médio, 03 Exibir valor unitário
    private const PERMISSAO_RELATORIO_RMA = '325.01';
    private const PERMISSAO_CUSTO_RMA = '325.02';
    private const PERMISSAO_UNITARIO_RMA = '325.03';
    private const PERMISSAO_CUSTOS = '009.11';

    public const TIPOS = ['C' => 'Clientes', 'F' => 'Fornecedores', 'T' => 'Todos'];
    public const VISOES = [
        'movimentos' => 'Movimentos',
        'extrato' => 'Extrato (saldo anterior e final)',
        'saldos' => 'Saldos por cliente/fornecedor e produto',
        'sintetico_terceiro' => 'Resumo por cliente/fornecedor',
        'sintetico_produto' => 'Resumo por produto',
    ];
    public const FILTROS_SALDO = ['com' => 'Com saldo', 'positivo' => 'Positivo', 'negativo' => 'Negativo', 'zerado' => 'Zerado', 'todos' => 'Todos'];
    private const AGRUPAR = ['saldos' => 'par', 'sintetico_terceiro' => 'terceiro', 'sintetico_produto' => 'produto'];
    private const ENT_SAI = ['E' => 'Entrada', 'S' => 'Saída'];
    public const ORIGENS = ['acerto' => 'Acertos manuais', 'nota' => 'Notas'];
    public const SITUACOES = ['nota' => 'Movimento de nota', 'normal' => 'Acerto', 'estornado' => 'Acerto estornado', 'estorno' => 'Estorno de outro acerto'];
    private const ORDENACOES = ['codigo', 'data', 'terceiro', 'produto', 'ent_sai', 'quantidade', 'quantidade_base', 'origem', 'situacao', 'responsavel', 'empresa'];
    private const ORDENACOES_SALDOS = ['terceiro', 'produto', 'saldo', 'anterior', 'entradas', 'saidas', 'ultimo', 'movimentos', 'produtos', 'terceiros', 'valor_custo', 'valor_unitario'];

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Acertos MPT',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    /** Consultar a tela: 324.01 (Acertos de saldos) ou 325.01 (relatório Movimentação de saldo/R.M.A.). */
    public static function podeConsultar(): bool
    {
        return has_permission(self::PERMISSAO_CONSULTAR) || has_permission(self::PERMISSAO_RELATORIO_RMA);
    }

    /** Exportar: 324.03 (Relatórios dos acertos) ou 325.01 (o relatório é a função da 325). */
    public static function podeExportar(): bool
    {
        return has_permission(self::PERMISSAO_RELATORIOS) || has_permission(self::PERMISSAO_RELATORIO_RMA);
    }

    /** Valores que o usuário vê: custo médio (009.11 ou 325.02) e valor unitário (325.03). */
    public static function valoresPermitidos(): array
    {
        return [
            'custo' => has_permission(self::PERMISSAO_CUSTOS) || has_permission(self::PERMISSAO_CUSTO_RMA),
            'unitario' => has_permission(self::PERMISSAO_UNITARIO_RMA),
        ];
    }

    /** Sem a permissão, volta com a mensagem padrão (para a listagem, se puder consultar). */
    private function semPermissao(string $codigo)
    {
        $tem = $codigo === self::PERMISSAO_CONSULTAR ? self::podeConsultar()
            : ($codigo === self::PERMISSAO_RELATORIOS ? self::podeExportar() : has_permission($codigo));
        if ($tem) {
            return null;
        }
        // Quem chegou pelo item do relatório (?relatorio=1) vê o aviso da 325.01; os demais, o da 324
        $relatorio = $this->request->getGet('relatorio') === '1';
        session()->setFlashdata('error_permissao', aviso_permissao($relatorio && $codigo === self::PERMISSAO_CONSULTAR ? self::PERMISSAO_RELATORIO_RMA : $codigo));
        if ($codigo !== self::PERMISSAO_CONSULTAR && self::podeConsultar()) {
            return redirect()->to(base_url('purchase/mpt_adjustments'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'purchase/mpt_adjustments') === false ? $anterior : base_url('modulos'));
    }

    /** Clientes (C) ou fornecedores (F), pelo ?tipo= do menu; sem ele, null (a tela usa o último escolhido). */
    private function tipo(): ?string
    {
        $tipo = strtoupper(trim((string) $this->request->getGet('tipo')));
        return array_key_exists($tipo, self::TIPOS) ? $tipo : null;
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
        $this->scripts_m[] = '/dist/js/purchase/mpt_adjustments/index.js';
        $this->context['tipo'] = $this->tipo();
        // Item "Movimentação de saldo/R.M.A." do menu (relatório 325 do desktop): extrato de clientes e fornecedores
        $this->context['relatorio'] = $this->request->getGet('relatorio') === '1';
        if ($this->context['relatorio']) {
            $this->context['tipo'] = $this->context['tipo'] ?? 'T';
            $this->context['pagetitle'] = 'Movimentação de saldo/R.M.A.';
        }
        $visao = (string) $this->request->getGet('visao');
        $this->context['visao_inicial'] = array_key_exists($visao, self::VISOES) ? $visao : ($this->context['relatorio'] ? 'extrato' : '');
        $this->context['origens'] = self::ORIGENS;
        $this->context['situacoes'] = self::SITUACOES;
        $this->context['valores'] = self::valoresPermitidos();
        return $this->tela('purchase/mpt_adjustments/index');
    }

    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/purchase/mpt_adjustments/create.js';
        $this->context['tipo'] = in_array($this->tipo(), ['C', 'F'], true) ? $this->tipo() : 'C';
        return $this->tela('purchase/mpt_adjustments/form');
    }

    public function view($codigo) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/purchase/mpt_adjustments/view.js';
        $this->context['id'] = (int) $codigo;
        $this->context['tipo'] = 'C';
        return $this->tela('purchase/mpt_adjustments/form');
    }

    /**
     * Exporta com os mesmos filtros, filtro avançado e ordem da tela. Na visão "Movimentos", a planilha e o CSV seguem
     * as colunas escolhidas na grid e o PDF lista cada movimento; em "Saldos" e nos resumos, os três trazem os saldos do
     * agrupamento com o total; no "Extrato", o PDF tem um bloco por cliente/fornecedor e produto (saldo anterior,
     * movimentos com o saldo corrido e saldo final) e a planilha/CSV uma linha por movimento entre o saldo anterior e o final.
     * GET purchase/mpt_adjustments/exportar/{csv|xlsx|pdf}?visao=movimentos|extrato|saldos|sintetico_terceiro|sintetico_produto
     *     &cli_for=C|F|T&texto=&origem=&ent_sai=&situacao=&data_inicial=&data_final=&codigos=&saldo=&valor=custo|unitario
     *     &avancado=&avancado_texto=&colunas=&ordem=&direcao=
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
        $tipo = array_key_exists($g('cli_for'), self::TIPOS) ? $g('cli_for') : 'C';
        $nomeTipo = ['C' => 'clientes', 'F' => 'fornecedores', 'T' => 'clientes e fornecedores'][$tipo];
        $visao = array_key_exists($g('visao'), self::VISOES) ? $g('visao') : 'movimentos';
        $exportacao = new Exportacao($this->curl);
        // Sem direção: movimentos do mais recente; saldos e extrato em ordem alfabética
        $direcao = in_array($g('direcao'), ['asc', 'desc'], true) ? $g('direcao') : ($visao === 'movimentos' ? 'desc' : 'asc');
        $filtros = array_filter([
            'cli_for' => $tipo === 'T' ? '' : $tipo,
            'texto' => $g('texto'),
            'origem' => array_key_exists($g('origem'), self::ORIGENS) ? $g('origem') : '',
            'ent_sai' => array_key_exists($g('ent_sai'), self::ENT_SAI) ? $g('ent_sai') : '',
            'situacao' => array_key_exists($g('situacao'), self::SITUACOES) ? $g('situacao') : '',
            'data_inicial' => $data('data_inicial'),
            'data_final' => $data('data_final'),
            'avancado' => $g('avancado'),
        ], fn($v) => $v !== '');

        if ($visao !== 'movimentos') {
            $valores = self::valoresPermitidos();
            $valor = in_array($g('valor'), ['custo', 'unitario'], true) && $valores[$g('valor')] ? $g('valor') : '';
            $filtros['saldo'] = array_key_exists($g('saldo'), self::FILTROS_SALDO) ? $g('saldo') : ($visao === 'extrato' ? 'todos' : 'com');
            $descricao = $this->descreverFiltros($filtros, $nomeTipo, $g('avancado_texto'), $visao, $valor);
            return $visao === 'extrato'
                ? $this->exportarExtrato($formato, $exportacao, $filtros, $tipo, $nomeTipo, $valor, $descricao, $direcao)
                : $this->exportarSaldos($formato, $exportacao, $filtros, $tipo, $nomeTipo, $valor, $descricao, $visao, $direcao, $g('ordem'));
        }

        if (preg_match('/^[\d,]+$/', $g('codigos'))) {
            $filtros['codigos'] = $g('codigos');
        }
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) || in_array($g('ordem'), explode(',', $colunas), true) ? $g('ordem') : 'data';
        $resposta = $this->curl->request('GET', 'acerto_mpt/', [
            'http_errors' => false,
            'query' => array_merge($filtros, array_filter(['colunas' => $colunas]), ['offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]])]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($erro = $this->erroApi($resposta, $dados)) {
            return $erro;
        }

        $descricao = $this->descreverFiltros($filtros, $nomeTipo, $g('avancado_texto'));
        $arquivo = 'acertos-mpt-' . str_replace(' ', '-', $nomeTipo) . '-' . date('Ymd-Hi');
        $titulo = 'Movimentos MPT de ' . $nomeTipo;
        $origem = fn($r) => ($r->origem ?? '') === 'nota' ? 'Nota ' . ($r->nota ?? $r->nota_codigo ?? '') : 'Acerto manual';
        $situacao = fn($r) => self::situacaoTexto($r);
        $terceiro = fn($r) => self::terceiroTexto($r, $tipo);
        $rotuloTerceiro = self::rotuloTerceiro($tipo);

        if ($formato === 'pdf') {
            $linhas = array_map(fn($r) => [(int) $r->codigo, self::data($r->data ?? null) . (!empty($r->hora) ? ' ' . $r->hora : ''), $terceiro($r),
                (int) $r->produto . ' - ' . (string) ($r->produto_descricao ?? ''), self::ENT_SAI[$r->ent_sai ?? ''] ?? '',
                self::qtd($r->quantidade ?? 0) . ' ' . (string) ($r->unidade ?? ''), $origem($r), (string) ($r->historico ?? ''), $situacao($r)], $dados->data);
            return $exportacao->pdf($arquivo, $titulo, [
                ['titulo' => 'Nº'], ['titulo' => 'Data'], ['titulo' => $rotuloTerceiro, 'largura' => '18%'], ['titulo' => 'Produto', 'largura' => '20%'],
                ['titulo' => 'E/S'], ['titulo' => 'Quantidade', 'classe' => 'direita'], ['titulo' => 'Origem'], ['titulo' => 'Histórico', 'largura' => '20%'], ['titulo' => 'Situação'],
            ], $linhas, $descricao, 'landscape');
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('acertos_mpt', explode(',', $colunas), $dados->data, $colunasTexto, [
                'data_hora' => fn($c) => [[$c->rotulo, fn($r) => self::data($r->data ?? null) . (!empty($r->hora) ? ' ' . $r->hora : ''), false]],
                'terceiro' => fn($c) => [['Código', fn($r) => (int) $r->cod_cli_for, false], [$c->rotulo, fn($r) => (string) ($r->terceiro_nome ?? ''), false]],
                'produto' => fn($c) => [['Cód. produto', fn($r) => (int) $r->produto, false], ['Produto', fn($r) => (string) ($r->produto_descricao ?? ''), false]],
                'ent_sai' => fn($c) => [[$c->rotulo, fn($r) => self::ENT_SAI[$r->ent_sai ?? ''] ?? '', false]],
                'quantidade_unidade' => fn($c) => [['Quantidade', fn($r) => (float) ($r->quantidade ?? 0), false], ['Unidade', fn($r) => (string) ($r->unidade ?? ''), false]],
                'origem_mpt' => fn($c) => [[$c->rotulo, $origem, false]],
                'historico' => fn($c) => [[$c->rotulo, fn($r) => (string) ($r->historico ?? ''), false]],
                'situacao_mpt' => fn($c) => [[$c->rotulo, $situacao, false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, $colunasTexto, 'C2');
            }
        }

        $linhas = [['Nº', 'Data', 'Hora', 'Tipo', 'Código', $rotuloTerceiro, 'Cód. produto', 'Produto', 'Entrada/saída', 'Quantidade', 'Unidade', 'Origem', 'Responsável', 'Histórico', 'Situação']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->codigo, self::data($r->data ?? null), (string) ($r->hora ?? ''), ($r->cli_for ?? '') === 'F' ? 'Fornecedor' : 'Cliente', (int) $r->cod_cli_for,
                (string) ($r->terceiro_nome ?? ''), (int) $r->produto, (string) ($r->produto_descricao ?? ''), self::ENT_SAI[$r->ent_sai ?? ''] ?? '', (float) ($r->quantidade ?? 0),
                (string) ($r->unidade ?? ''), $origem($r), (string) ($r->responsavel_nome ?? ''), (string) ($r->historico ?? ''), $situacao($r)];
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, [], 'B2');
    }

    /** Saldos (cliente/fornecedor e produto) e resumos por cliente/fornecedor ou por produto, com a linha de total. */
    private function exportarSaldos(string $formato, Exportacao $exportacao, array $filtros, string $tipo, string $nomeTipo, string $valor, string $descricao, string $visao, string $direcao, string $ordem)
    {
        $agrupar = self::AGRUPAR[$visao];
        $ordem = in_array($ordem, self::ORDENACOES_SALDOS, true) ? $ordem : ($agrupar === 'produto' ? 'produto' : 'terceiro');
        $resposta = $this->curl->request('GET', 'acerto_mpt/saldos', [
            'http_errors' => false,
            'query' => array_merge($filtros, ['agrupar' => $agrupar, 'offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]])]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($erro = $this->erroApi($resposta, $dados)) {
            return $erro;
        }
        $comAnterior = isset($filtros['data_inicial']);
        $campoValor = $valor === 'custo' ? 'valor_custo' : ($valor === 'unitario' ? 'valor_unitario' : '');
        $rotuloValor = $valor === 'custo' ? 'Valor (custo médio)' : 'Valor (unitário)';
        $nomes = ['saldos' => 'Saldos MPT', 'sintetico_terceiro' => 'Resumo MPT por cliente/fornecedor', 'sintetico_produto' => 'Resumo MPT por produto'];
        $titulo = $nomes[$visao] . ($visao === 'sintetico_produto' ? '' : ' de ' . $nomeTipo);
        $arquivo = str_replace(['saldos', 'sintetico_terceiro', 'sintetico_produto'], ['saldos-mpt', 'resumo-mpt-terceiros', 'resumo-mpt-produtos'], $visao) . '-' . date('Ymd-Hi');
        $rotuloTerceiro = self::rotuloTerceiro($tipo);

        // Colunas: [título, valor da linha, valor do total, à direita]
        $colunas = [];
        if ($agrupar !== 'produto') {
            $colunas[] = [$rotuloTerceiro, fn($r) => self::terceiroTexto($r, $tipo), 'Total', false];
        }
        if ($agrupar !== 'terceiro') {
            $colunas[] = ['Produto', fn($r) => (int) $r->produto . ' - ' . $r->produto_descricao, $agrupar === 'produto' ? 'Total' : '', false];
            $colunas[] = ['Unid.', fn($r) => (string) ($r->unidade ?? ''), '', false];
        }
        if ($agrupar === 'terceiro') {
            $colunas[] = ['Produtos', fn($r) => (int) $r->produtos, '', true];
        }
        if ($agrupar === 'produto') {
            $colunas[] = [$tipo === 'F' ? 'Fornecedores' : ($tipo === 'C' ? 'Clientes' : 'Clientes/fornec.'), fn($r) => (int) $r->terceiros, '', true];
        }
        if ($comAnterior) {
            $colunas[] = ['Saldo anterior', fn($r) => (float) $r->anterior, (float) ($dados->totais->anterior ?? 0), true];
        }
        $colunas[] = ['Entradas', fn($r) => (float) $r->entradas, (float) ($dados->totais->entradas ?? 0), true];
        $colunas[] = ['Saídas', fn($r) => (float) $r->saidas, (float) ($dados->totais->saidas ?? 0), true];
        $colunas[] = [$comAnterior ? 'Saldo final' : 'Saldo', fn($r) => (float) $r->saldo, (float) ($dados->totais->saldo ?? 0), true];
        if ($campoValor !== '') {
            $colunas[] = [$rotuloValor, fn($r) => (float) ($r->$campoValor ?? 0), (float) ($dados->totais->$campoValor ?? 0), true];
        }
        $colunas[] = ['Último movimento', fn($r) => self::data($r->ultimo ?? null), '', false];

        $ehValor = fn($titulo) => strpos($titulo, 'Valor') === 0;
        if ($formato === 'pdf') {
            $celula = fn($c, $v) => is_float($v) ? ($ehValor($c[0]) ? number_format($v, 2, ',', '.') : self::qtd($v)) : (string) $v;
            $linhas = array_map(fn($r) => array_map(fn($c) => $celula($c, $c[1]($r)), $colunas), $dados->data);
            if ($dados->data) {
                $linhas[] = array_map(fn($c) => ['texto' => $celula($c, $c[2])], $colunas);
            }
            return $exportacao->pdf($arquivo, $titulo, array_map(fn($c) => ['titulo' => $c[0]] + ($c[3] ? ['classe' => 'direita'] : []), $colunas),
                $linhas, $descricao, 'landscape', ['total' => (int) ($dados->total ?? count($dados->data))]);
        }
        // Planilha/CSV: código e nome em colunas separadas
        $cabecalho = [];
        $extrair = [];
        foreach ($colunas as $c) {
            if ($c[0] === $rotuloTerceiro) {
                array_push($cabecalho, 'Tipo', 'Código', $rotuloTerceiro);
                array_push($extrair, fn($r) => ($r->cli_for ?? '') === 'F' ? 'Fornecedor' : 'Cliente', fn($r) => (int) $r->cod_cli_for, fn($r) => (string) $r->terceiro_nome);
            } elseif ($c[0] === 'Produto') {
                array_push($cabecalho, 'Cód. produto', 'Produto');
                array_push($extrair, fn($r) => (int) $r->produto, fn($r) => (string) $r->produto_descricao);
            } else {
                $cabecalho[] = $c[0];
                $extrair[] = $c[1];
            }
        }
        $linhas = [$cabecalho];
        foreach ($dados->data as $r) {
            $linhas[] = array_map(fn($f) => $f($r), $extrair);
        }
        if ($dados->data) {
            $total = [];
            foreach ($colunas as $c) {
                $largura = $c[0] === $rotuloTerceiro ? 3 : ($c[0] === 'Produto' ? 2 : 1);
                $primeira = $c[2];
                $total[] = $primeira;
                for ($i = 1; $i < $largura; $i++) {
                    $total[] = '';
                }
            }
            $linhas[] = $total;
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, [], 'A2');
    }

    /** Extrato: saldo anterior, movimentos com o saldo corrido e saldo final de cada cliente/fornecedor e produto. */
    private function exportarExtrato(string $formato, Exportacao $exportacao, array $filtros, string $tipo, string $nomeTipo, string $valor, string $descricao, string $direcao)
    {
        $ordem = $this->request->getGet('ordem') === 'produto' ? 'produto' : 'terceiro';
        $resposta = $this->curl->request('GET', 'acerto_mpt/extrato', [
            'http_errors' => false,
            'query' => array_merge($filtros, ['offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]])]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($erro = $this->erroApi($resposta, $dados)) {
            return $erro;
        }
        $titulo = 'Extrato MPT de ' . $nomeTipo;
        $arquivo = 'extrato-mpt-' . str_replace(' ', '-', $nomeTipo) . '-' . date('Ymd-Hi');
        $campoValor = $valor === 'custo' ? 'valor_custo' : ($valor === 'unitario' ? 'valor_unitario' : '');
        $origem = fn($m) => ($m->origem ?? '') === 'nota' ? 'Nota ' . ($m->nota ?? $m->nota_codigo ?? '') : 'Acerto manual';

        if ($formato === 'pdf') {
            $corpo = view('purchase/mpt_adjustments/relatorio_extrato', [
                'grupos' => $dados->data, 'totais' => $dados->totais ?? null, 'tipo' => $tipo, 'valor' => $valor, 'campoValor' => $campoValor,
                'comAnterior' => isset($filtros['data_inicial']),
            ]);
            return $exportacao->pdf($arquivo, $titulo, [], [], $descricao, 'landscape', ['corpo' => $corpo, 'total' => (int) ($dados->totais->movimentos ?? 0)]);
        }

        $cabecalho = ['Tipo', 'Código', self::rotuloTerceiro($tipo), 'Cód. produto', 'Produto', 'Unid. base', 'Nº', 'Data', 'Hora', 'Entrada/saída', 'Quantidade', 'Unidade',
            'Quantidade base', 'Saldo', 'Origem', 'Histórico', 'Lotes/séries', 'Responsável'];
        if ($campoValor !== '') {
            array_push($cabecalho, $valor === 'custo' ? 'Custo médio' : 'Valor unitário', $valor === 'custo' ? 'Valor (custo médio)' : 'Valor total');
        }
        $linhas = [$cabecalho];
        foreach ($dados->data as $g) {
            $grupo = [($g->cli_for ?? '') === 'F' ? 'Fornecedor' : 'Cliente', (int) $g->cod_cli_for, (string) $g->terceiro_nome, (int) $g->produto, (string) $g->produto_descricao, (string) ($g->unidade ?? '')];
            $resumo = fn($texto, $saldo) => array_merge($grupo, ['', '', '', '', '', '', '', (float) $saldo, $texto, '', '', ''], $campoValor !== '' ? ['', ''] : []);
            $linhas[] = $resumo('Saldo anterior', $g->anterior);
            foreach ($g->movimentos_lista as $m) {
                $linha = array_merge($grupo, [(int) $m->codigo, self::data($m->data ?? null), (string) ($m->hora ?? ''), self::ENT_SAI[$m->ent_sai ?? ''] ?? '', (float) $m->quantidade,
                    (string) ($m->unidade ?? ''), (float) $m->quantidade_base, (float) $m->saldo, $origem($m), (string) ($m->historico ?? ''), (string) ($m->lotes ?? ''), (string) ($m->responsavel_nome ?? '')]);
                if ($campoValor !== '') {
                    $unitario = $valor === 'custo' ? 'custo' : 'unitario';
                    array_push($linha, (float) ($m->$unitario ?? 0), (float) ($m->$campoValor ?? 0));
                }
                $linhas[] = $linha;
            }
            $linhas[] = $resumo('Saldo final', $g->saldo_final ?? $g->saldo);
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, [], 'D2');
    }

    public static function rotuloTerceiro(string $tipo): string
    {
        return $tipo === 'F' ? 'Fornecedor' : ($tipo === 'C' ? 'Cliente' : 'Cliente/fornecedor');
    }

    /** "123 - Nome"; com clientes e fornecedores juntos, "Cliente 123 - Nome" ou "Fornecedor 123 - Nome". */
    public static function terceiroTexto($r, string $tipo): string
    {
        $prefixo = $tipo === 'T' ? ((($r->cli_for ?? '') === 'F') ? 'Fornecedor ' : 'Cliente ') : '';
        return $prefixo . (int) $r->cod_cli_for . ' - ' . (string) ($r->terceiro_nome ?? '');
    }

    private function erroApi($resposta, $dados)
    {
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())->setBody(strip_tags($dados->message ?? 'Filtro inválido.') . ' Volte, ajuste e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação dos acertos MPT agora. Volte e tente novamente.');
        }
        return null;
    }

    public static function situacaoTexto($r): string
    {
        if (!empty($r->estornado_por)) return 'Estornado pelo acerto ' . $r->estornado_por;
        if (!empty($r->estorno_de)) return 'Estorno do acerto ' . $r->estorno_de;
        return ($r->origem ?? '') === 'nota' ? 'Movimento de nota' : 'Acerto';
    }

    private function descreverFiltros(array $f, string $nomeTipo, string $avancadoTexto, string $visao = 'movimentos', string $valor = ''): string
    {
        $partes = [$visao === 'movimentos' ? 'Movimentos de ' . $nomeTipo : self::VISOES[$visao] . ' · ' . ucfirst($nomeTipo)];
        if (isset($f['codigos'])) $partes[] = count(explode(',', $f['codigos'])) . ' movimento(s) selecionado(s)';
        if (isset($f['data_inicial']) || isset($f['data_final'])) {
            $partes[] = 'Período: ' . (isset($f['data_inicial']) ? self::data($f['data_inicial']) : 'início') . ' a ' . (isset($f['data_final']) ? self::data($f['data_final']) : 'hoje');
        }
        if ($visao !== 'movimentos') {
            if (isset($f['data_inicial'])) $partes[] = 'Saldo anterior: até ' . self::data(date('Y-m-d', strtotime($f['data_inicial'] . ' -1 day')));
            if (isset($f['saldo']) && $f['saldo'] !== 'todos') $partes[] = 'Saldo final: ' . mb_strtolower(self::FILTROS_SALDO[$f['saldo']]);
            if ($valor !== '') $partes[] = 'Valores pelo ' . ($valor === 'custo' ? 'custo médio' : 'valor unitário');
            $partes[] = 'Quantidades e saldos na unidade base do produto';
        }
        if (isset($f['origem'])) $partes[] = 'Origem: ' . self::ORIGENS[$f['origem']];
        if (isset($f['ent_sai'])) $partes[] = self::ENT_SAI[$f['ent_sai']] . 's';
        if (isset($f['situacao'])) $partes[] = 'Situação: ' . self::SITUACOES[$f['situacao']];
        if (isset($f['texto'])) $partes[] = 'Busca: "' . $f['texto'] . '"';
        if (isset($f['avancado'])) $partes[] = 'Filtro avançado: ' . mb_strimwidth($avancadoTexto !== '' ? $avancadoTexto : 'sim', 0, 400, '…');
        return implode(' · ', $partes);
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
