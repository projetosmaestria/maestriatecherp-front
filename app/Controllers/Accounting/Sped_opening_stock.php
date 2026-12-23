<?php

namespace App\Controllers\Accounting;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Contábil e Escrita > SPED > Estoque de abertura da CBS (registro F150 do SPED PIS/COFINS): crédito presumido sobre o estoque
 * de 31/12/2026, conferido item a item. Monta a página e a exportação (itens e memória de cálculo); o cálculo e a conferência
 * são feitos pelo JS na API (/contabil_sped_estoque_abertura), que confere a permissão de novo.
 *
 * Permissão 383.01, a mesma da geração do arquivo.
 */
class Sped_opening_stock extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    private const PERMISSAO = '383.01';
    private const TELA = 'accounting/sped_opening_stock';
    private const ORDENACOES = ['produto', 'quantidade', 'valor_estoque', 'valor_base', 'descricao_estoque', 'situacao', 'credito', 'empresa', 'ncm', 'tipo_produto', 'custo', 'custo_insumos', 'valor_inventario',
        'valor_sem_direito', 'valor_devolvido', 'motivo', 'origem_compra', 'observacao', 'conferido_por'];
    private const SITUACOES = ['CONFERIR' => 'Para conferir', 'SUGERIDO' => 'Sugeridos', 'CONFERIDO' => 'Conferidos'];

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css', '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css', '/plugins/select2/css/select2.min.css', '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css'];
        $this->scripts = [
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
            '/plugins/datatables-checkboxes/js/dataTables.checkboxes.min.js',
            '/plugins/select2/js/select2.full.min.js',
            '/plugins/select2/js/i18n/pt-BR.js',
            '/plugins/toastr/toastr.min.js',
        ];
        $this->context = [
            'pagetitle' => 'Estoque de abertura da CBS',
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
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, self::TELA) === false ? $anterior : base_url('modulos'));
    }

    public function index() {
        if ($negado = $this->semPermissao(self::PERMISSAO)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/accounting/sped_opening_stock/index.js';
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view(self::TELA . '/index', $this->context);
    }

    /**
     * Exporta os itens dos filtros ou, com memoria=1, a memória de cálculo (uma linha por nota de compra).
     * GET accounting/sped_opening_stock/exportar/{csv|xlsx|pdf}?filial=&empresa=&texto=&situacao=&descricao_estoque=&com_direito=&avancado=&colunas=&ordem=&direcao=&memoria=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao(self::PERMISSAO)) {
            return $negado;
        }
        $numero = fn($nome) => preg_match('/^\d+$/', $this->parametro($nome)) ? $this->parametro($nome) : '';
        $filtros = [
            'filial' => $numero('filial'),
            'empresa' => $numero('empresa'),
            'texto' => $this->parametro('texto'),
            'situacao' => isset(self::SITUACOES[$this->parametro('situacao')]) ? $this->parametro('situacao') : '',
            'descricao_estoque' => preg_match('/^[A-Z_]+$/', $this->parametro('descricao_estoque')) ? $this->parametro('descricao_estoque') : '',
            'com_direito' => in_array($this->parametro('com_direito'), ['S', 'N'], true) ? $this->parametro('com_direito') : '',
            'avancado' => $this->parametro('avancado'),
        ];
        $memoria = $this->parametro('memoria') === '1';
        $ordem = in_array($this->parametro('ordem'), self::ORDENACOES, true) ? $this->parametro('ordem') : 'produto';
        $direcao = $this->parametro('direcao') === 'desc' ? 'desc' : 'asc';
        [$dados, $erro] = $this->buscar(array_filter($filtros, fn($v) => $v !== '') + ['ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]])] + ($memoria ? ['memoria' => 1] : []));
        if ($erro) {
            return $erro;
        }
        $descricao = $this->descreverFiltros($filtros);
        $exportacao = new Exportacao($this->curl);
        return $memoria ? $this->memoria($exportacao, $formato, $dados->data, $descricao) : $this->itens($exportacao, $formato, $dados->data, $descricao);
    }

    /** Itens com as colunas da grid (planilha) ou no layout do relatório (PDF). */
    private function itens(Exportacao $exportacao, string $formato, array $registros, string $descricao)
    {
        $titulo = 'Estoque de abertura da CBS';
        $arquivo = 'estoque-abertura-cbs-' . date('Ymd-Hi');
        if ($formato === 'pdf') {
            $colunas = [
                ['titulo' => 'Produto', 'largura' => '29%'],
                ['titulo' => 'Quantidade', 'largura' => '9%', 'classe' => 'num'],
                ['titulo' => 'Estoque', 'largura' => '11%', 'classe' => 'num'],
                ['titulo' => 'Sem direito', 'largura' => '11%', 'classe' => 'num'],
                ['titulo' => 'Base', 'largura' => '11%', 'classe' => 'num'],
                ['titulo' => 'Descrição do estoque', 'largura' => '29%'],
            ];
            $linhas = array_map(fn($r) => [
                ['texto' => (string) $r->produto_nome, 'sub' => 'Cód. ' . $r->produto . ($r->ncm ? ' · NCM ' . $r->ncm : '') . ' · ' . $r->empresa], $this->quantidade($r->quantidade), $this->moeda($r->valor_estoque),
                $this->moeda($r->valor_sem_direito + $r->valor_devolvido), $this->moeda($r->valor_base), ['texto' => (string) $r->descricao_nome, 'sub' => trim($r->situacao_nome . ($r->motivo_nome ? ' · ' . $r->motivo_nome : ''))],
            ], $registros);
            return $exportacao->pdf($arquivo, $titulo, $colunas, $linhas, $descricao, 'landscape');
        }
        $colunas = preg_match('/^[a-z_,]+$/', $this->parametro('colunas')) ? $this->parametro('colunas') : '';
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('contabil_sped_estoque_abertura', explode(',', $colunas), $registros, $colunasTexto, [
                'produto' => fn($c) => [['Código', fn($r) => (int) $r->produto, false], ['Produto', fn($r) => (string) $r->produto_nome, true]],
                'direito' => fn($c) => [['Descrição do estoque', fn($r) => (string) $r->descricao_nome, true], ['Motivo sem direito', fn($r) => (string) $r->motivo_nome, true]],
                'situacao_item' => fn($c) => [['Situação', fn($r) => (string) $r->situacao_nome, true]],
            ]);
            if ($linhas) {
                return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, $colunasTexto, 'C2');
            }
        }
        $linhas = [['Código', 'Produto', 'Empresa', 'NCM', 'Tipo', 'Quantidade', 'Custo', 'Valor do estoque', 'Valor sem direito', 'Valor devolvido', 'Base do crédito', 'PIS', 'COFINS', 'Descrição do estoque', 'Motivo sem direito', 'Situação']];
        foreach ($registros as $r) {
            $linhas[] = [(int) $r->produto, (string) $r->produto_nome, (string) $r->empresa, (string) $r->ncm, (string) $r->tipo_nome, (float) $r->quantidade, (float) $r->custo, (float) $r->valor_estoque, (float) $r->valor_sem_direito,
                (float) $r->valor_devolvido, (float) $r->valor_base, (float) $r->valor_pis, (float) $r->valor_cofins, (string) $r->descricao_nome, (string) $r->motivo_nome, (string) $r->situacao_nome];
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, [2, 3, 4, 5, 14, 15, 16], 'C2');
    }

    /** Memória de cálculo: uma linha por nota de compra que cobre o item; os valores do item só na primeira, para poder somar. */
    private function memoria(Exportacao $exportacao, string $formato, array $registros, string $descricao)
    {
        $titulo = 'Estoque de abertura da CBS: memória de cálculo';
        $arquivo = 'memoria-estoque-abertura-cbs-' . date('Ymd-Hi');
        $data = fn($v) => $v ? date('d/m/Y', strtotime((string) $v)) : '';
        $linhas = [];
        foreach ($registros as $r) {
            foreach ($r->compras ?: [null] as $k => $c) {
                $linhas[] = [$r, $c, $k === 0];
            }
        }
        if ($formato === 'pdf') {
            $colunas = [
                ['titulo' => 'Produto', 'largura' => '25%'],
                ['titulo' => 'Quantidade', 'largura' => '8%', 'classe' => 'num'],
                ['titulo' => 'Estoque', 'largura' => '10%', 'classe' => 'num'],
                ['titulo' => 'Base', 'largura' => '10%', 'classe' => 'num'],
                ['titulo' => 'Nota de compra', 'largura' => '25%'],
                ['titulo' => 'Qtd. usada', 'largura' => '8%', 'classe' => 'num'],
                ['titulo' => 'Direito pela nota', 'largura' => '14%'],
            ];
            $corpo = array_map(fn($l) => [
                $l[2] ? ['texto' => (string) $l[0]->produto_nome, 'sub' => 'Cód. ' . $l[0]->produto . ' · ' . $l[0]->empresa] : '',
                $l[2] ? $this->quantidade($l[0]->quantidade) : '', $l[2] ? $this->moeda($l[0]->valor_estoque) : '', $l[2] ? $this->moeda($l[0]->valor_base) : '',
                $l[1] ? ['texto' => $l[1]->numero . ' de ' . $data($l[1]->data), 'sub' => (string) $l[1]->fornecedor_nome] : 'Sem nota de compra', $l[1] ? $this->quantidade($l[1]->quantidade) : '',
                $l[1] ? ($l[1]->motivo_nome ?: 'Sim') : (string) $l[0]->motivo_nome,
            ], $linhas);
            return $exportacao->pdf($arquivo, $titulo, $colunas, $corpo, $descricao, 'landscape');
        }
        $saida = [['Código', 'Produto', 'Empresa', 'NCM', 'Tipo', 'Quantidade em estoque', 'Custo do inventário', 'Custo de matéria-prima e embalagem', 'Valor do estoque', 'Valor sem direito', 'Valor devolvido', 'Base do crédito', 'PIS', 'COFINS',
            'Descrição do estoque', 'Situação', 'Motivo do item', 'Observação', 'Conferido por', 'Nota de compra', 'Chave da nota', 'Data da compra', 'Empresa da compra', 'Fornecedor', 'Item', 'CFOP', 'CST no XML', 'CST na entrada', 'Quantidade usada', 'Valor da parte', 'Direito pela nota']];
        foreach ($linhas as [$r, $c, $primeira]) {
            $valores = [(float) $r->quantidade, (float) $r->custo, $r->custo_insumos === null ? '' : (float) $r->custo_insumos, (float) $r->valor_estoque, (float) $r->valor_sem_direito, (float) $r->valor_devolvido, (float) $r->valor_base, (float) $r->valor_pis, (float) $r->valor_cofins];
            $saida[] = array_merge([(int) $r->produto, (string) $r->produto_nome, (string) $r->empresa, (string) $r->ncm, (string) $r->tipo_nome], $primeira ? $valores : array_fill(0, count($valores), ''),
                [(string) $r->descricao_nome, (string) $r->situacao_nome, (string) $r->motivo_nome, (string) $r->observacao, (string) $r->conferido_por],
                $c ? [(string) $c->numero, (string) $c->chave, $data($c->data), (int) $c->filial, (string) $c->fornecedor_nome, (int) $c->item, (string) $c->cfop, (string) $c->cst_xml, (string) $c->cst_entrada, (float) $c->quantidade, (float) $c->valor, $c->motivo_nome ?: 'Sim'] : array_fill(0, 12, ''));
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $saida) : $exportacao->xlsx($arquivo, $titulo, $saida, $descricao, [2, 3, 4, 5, 15, 16, 17, 18, 19, 20, 21, 22, 24, 26, 27, 28, 31], 'C2');
    }

    private function moeda($v): string
    {
        return number_format((float) $v, 2, ',', '.');
    }

    private function quantidade($v): string
    {
        return rtrim(rtrim(number_format((float) $v, 3, ',', '.'), '0'), ',');
    }

    private function parametro(string $nome): string
    {
        return trim((string) $this->request->getGet($nome));
    }

    /** Dados da API ou a resposta de erro para o navegador: [dados, erro]. */
    private function buscar(array $query): array
    {
        $resposta = $this->curl->request('GET', 'contabil_sped_estoque_abertura', ['http_errors' => false, 'timeout' => 120, 'query' => $query + ['offset' => 0, 'limit' => -1]]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [404, 422], true)) {
            return [null, $this->response->setStatusCode($resposta->getStatusCode())->setBody(esc(strip_tags($dados->message ?? 'Filtro inválido.')) . ' Volte, ajuste o filtro e exporte de novo.')];
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return [null, $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação do estoque de abertura agora. Volte e tente novamente.')];
        }
        return [$dados, null];
    }

    private function descreverFiltros(array $f): string
    {
        $partes = ['CNPJ: ' . ($this->parametro('pessoa_texto') ?: 'empresa ' . $f['filial'])];
        if ($f['texto'] !== '') $partes[] = 'Busca: "' . $f['texto'] . '"';
        if ($f['empresa'] !== '') $partes[] = 'Empresa: ' . ($this->parametro('empresa_texto') ?: $f['empresa']);
        if ($f['situacao'] !== '') $partes[] = 'Situação: ' . self::SITUACOES[$f['situacao']];
        if ($f['descricao_estoque'] !== '') $partes[] = 'Descrição do estoque: ' . ($this->parametro('descricao_texto') ?: $f['descricao_estoque']);
        if ($f['com_direito'] !== '') $partes[] = $f['com_direito'] === 'S' ? 'Com direito ao crédito' : 'Sem direito ao crédito';
        if ($f['avancado'] !== '') $partes[] = 'Filtro avançado: ' . mb_strimwidth($this->parametro('avancado_texto') ?: 'sim', 0, 400, '…');
        return implode(' · ', $partes);
    }
}
