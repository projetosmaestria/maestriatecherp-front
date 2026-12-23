<?php

namespace App\Controllers\Accounting;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Contábil e Escrita > SPED > Estoque do bloco K: saldo de cada produto no fim do mês, uma apuração por empresa e mês. Monta as
 * páginas e a exportação; o cálculo e a gravação são feitos pelo JS na API (/contabil_estoque_sped), que confere a
 * permissão de novo.
 *
 * Permissão 1067: .01 Consultar, .02 Apurar, .03 Fechar e reabrir o mês, .04 Relatórios.
 */
class Estoque_sped extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    private const ORDENACOES = ['periodo', 'empresa', 'origem', 'itens', 'negativos', 'terceiros', 'correcoes', 'situacao', 'leiaute', 'producoes', 'producoes_fora', 'data_apuracao', 'apurado_por', 'data_fechamento', 'fechado_por'];
    private const SITUACOES = ['ABERTA' => 'Aberta', 'FECHADA' => 'Fechada'];
    private const SITUACOES_SALDO = ['ARQUIVO' => 'No arquivo', 'NEGATIVO' => 'Negativos'];
    private const SITUACOES_PRODUCAO = ['ARQUIVO' => 'No arquivo', 'FORA' => 'Fora do arquivo'];
    private const TIPOS_ESTOQUE = ['PROPRIO' => 'Próprio, na empresa', 'PROPRIO_COM_TERCEIROS' => 'Próprio, com terceiros', 'DE_TERCEIROS' => 'De terceiros, na empresa'];
    private const TIPOS_ITEM = ['00' => 'Mercadoria para revenda', '01' => 'Matéria-prima', '02' => 'Embalagem', '03' => 'Produto em processo', '04' => 'Produto acabado',
        '05' => 'Subproduto', '06' => 'Produto intermediário', '10' => 'Outros insumos'];
    private const TELA = 'accounting/estoque_sped';

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Estoque do bloco K',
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
        if ($negado = $this->semPermissao('1067.01')) {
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
        $this->scripts_m[] = '/dist/js/accounting/estoque_sped/index.js';
        return $this->tela('index');
    }

    public function view($id) {
        if ($negado = $this->semPermissao('1067.01')) {
            return $negado;
        }
        $this->context['id'] = $id;
        $this->context['tipos_estoque'] = self::TIPOS_ESTOQUE;
        $this->context['tipos_item'] = self::TIPOS_ITEM;
        $this->scripts_m[] = '/dist/js/accounting/estoque_sped/view.js';
        return $this->tela('view');
    }

    /**
     * Exporta as apurações da listagem ou, com ?apuracao=, os saldos ou a produção de uma delas.
     * GET accounting/estoque_sped/exportar/{csv|xlsx|pdf}?texto=&filial=&situacao=&mes_inicial=&mes_final=&avancado=&colunas=&ordem=&direcao=
     * GET accounting/estoque_sped/exportar/{csv|xlsx|pdf}?apuracao=&texto=&situacao=&tipo_estoque=&tipo_item=
     * GET accounting/estoque_sped/exportar/{csv|xlsx|pdf}?apuracao=&dados=producao&texto=&situacao=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao('1067.04')) {
            return $negado;
        }
        $apuracao = (string) $this->request->getGet('apuracao');
        if (!preg_match('/^\d+$/', $apuracao)) {
            return $this->exportarListagem($formato);
        }
        return $this->parametro('dados') === 'producao' ? $this->exportarProducao($formato, (int) $apuracao) : $this->exportarSaldos($formato, (int) $apuracao);
    }

    private function parametro(string $nome): string
    {
        return trim((string) $this->request->getGet($nome));
    }

    /** Dados da API ou a resposta de erro para o navegador: [dados, erro]. */
    private function buscar(string $url, array $query): array
    {
        $resposta = $this->curl->request('GET', $url, ['http_errors' => false, 'timeout' => 120, 'query' => $query + ['offset' => 0, 'limit' => -1]]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [404, 422], true)) {
            return [null, $this->response->setStatusCode($resposta->getStatusCode())->setBody(esc(strip_tags($dados->message ?? 'Filtro inválido.')) . ' Volte, ajuste o filtro e exporte de novo.')];
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return [null, $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação do estoque do bloco K agora. Volte e tente novamente.')];
        }
        return [$dados, null];
    }

    private function exportarListagem(string $formato)
    {
        $mes = fn($nome) => preg_match('/^\d{4}-\d{2}$/', $this->parametro($nome)) ? $this->parametro($nome) : '';
        $filtros = [
            'texto' => $this->parametro('texto'),
            'filial' => preg_match('/^\d+$/', $this->parametro('filial')) ? $this->parametro('filial') : '',
            'situacao' => isset(self::SITUACOES[$this->parametro('situacao')]) ? $this->parametro('situacao') : '',
            'mes_inicial' => $mes('mes_inicial'),
            'mes_final' => $mes('mes_final'),
            'avancado' => $this->parametro('avancado'),
        ];
        $colunas = preg_match('/^[a-z_,]+$/', $this->parametro('colunas')) ? $this->parametro('colunas') : '';
        $ordem = $this->parametro('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, array_filter(explode(',', $colunas)), true) ? $ordem : 'periodo';
        $direcao = $this->parametro('direcao') === 'asc' ? 'asc' : 'desc';

        [$dados, $erro] = $this->buscar('contabil_estoque_sped/', array_filter($filtros + ['colunas' => $colunas], fn($v) => $v !== '')
            + ['ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]])]);
        if ($erro) {
            return $erro;
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'estoque-bloco-k-' . date('Ymd-Hi');
        $descricao = $this->descreverFiltros($filtros);
        $periodo = fn($r) => sprintf('%02d/%d', $r->mes, $r->ano);
        $dataBr = fn($v) => $v ? date('d/m/Y', strtotime($v)) : '';

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Mês', 'largura' => '9%'],
                ['titulo' => 'Empresa', 'largura' => '28%'],
                ['titulo' => 'Origem do saldo', 'largura' => '23%'],
                ['titulo' => 'Saldos', 'largura' => '10%', 'classe' => 'num'],
                ['titulo' => 'Negativos', 'largura' => '10%', 'classe' => 'num'],
                ['titulo' => 'Diferenças', 'largura' => '10%', 'classe' => 'num'],
                ['titulo' => 'Situação', 'largura' => '10%'],
            ];
            $linhas = array_map(fn($r) => [$periodo($r), (string) $r->empresa, (string) $r->origem_nome, (string) $r->itens, (string) $r->negativos, (string) $r->correcoes, (string) $r->situacao_nome], $dados->data);
            return $exportacao->pdf($arquivo, 'Estoque do bloco K', $colunasPdf, $linhas, $descricao, 'landscape');
        }

        if ($colunas !== '') {
            $contagem = fn($c) => [[$c->rotulo, fn($r) => (int) ($r->{$c->dado} ?? 0), false]];
            $linhas = $exportacao->linhasDasColunas('contabil_estoque_sped', explode(',', $colunas), $dados->data, $colunasTexto, [
                'periodo' => fn($c) => [['Mês', $periodo, true]],
                'situacao' => fn($c) => [['Situação', fn($r) => (string) $r->situacao_nome, false]],
                'contagem' => $contagem,
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Estoque do bloco K', $linhas, $descricao, $colunasTexto, 'B2');
            }
        }

        $linhas = [['Mês', 'Empresa', 'Origem do saldo', 'Saldos no arquivo', 'Saldos negativos', 'Com terceiros', 'Diferenças em meses transmitidos', 'Situação', 'Apurada em', 'Apurada por', 'Fechada em', 'Fechada por']];
        foreach ($dados->data as $r) {
            $linhas[] = [$periodo($r), (string) $r->empresa, (string) $r->origem_nome, (int) $r->itens, (int) $r->negativos, (int) $r->terceiros, (int) $r->correcoes, (string) $r->situacao_nome,
                $dataBr($r->data_apuracao), (string) $r->apurado_por, $dataBr($r->data_fechamento), (string) $r->fechado_por];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Estoque do bloco K', $linhas, $descricao, [1], 'B2');
    }

    /** Saldos de uma apuração, com os filtros da página. */
    private function exportarSaldos(string $formato, int $id)
    {
        $opcao = fn(string $nome, array $validas) => isset($validas[$this->parametro($nome)]) ? $this->parametro($nome) : '';
        $texto = $this->parametro('texto');
        $situacao = $opcao('situacao', self::SITUACOES_SALDO);
        $tipoEstoque = $opcao('tipo_estoque', self::TIPOS_ESTOQUE);
        $tipoItem = $opcao('tipo_item', self::TIPOS_ITEM);
        [$dados, $erro] = $this->buscar('contabil_estoque_sped/' . $id . '/saldos', array_filter(['texto' => $texto, 'situacao' => $situacao, 'tipo_estoque' => $tipoEstoque, 'tipo_item' => $tipoItem], fn($v) => $v !== ''));
        if ($erro) {
            return $erro;
        }

        $a = $dados->apuracao;
        $exportacao = new Exportacao($this->curl);
        $qtd = fn($v) => number_format((float) $v, 3, ',', '.');
        $mes = sprintf('%02d/%d', $a->mes, $a->ano);
        $arquivo = sprintf('estoque-bloco-k-%d-%02d-empresa-%d', $a->ano, $a->mes, $a->filial);
        $partes = [$a->empresa, 'Estoque de ' . date('d/m/Y', strtotime($a->data_estoque)), $a->origem_nome, 'Situação: ' . $a->situacao_nome];
        if ($texto !== '') $partes[] = 'Busca: "' . $texto . '"';
        if ($situacao !== '') $partes[] = 'Saldos: ' . self::SITUACOES_SALDO[$situacao];
        if ($tipoEstoque !== '') $partes[] = self::TIPOS_ESTOQUE[$tipoEstoque];
        if ($tipoItem !== '') $partes[] = 'Tipo: ' . $tipoItem . ' ' . self::TIPOS_ITEM[$tipoItem];
        $descricao = implode(' · ', $partes);
        $titulo = 'Estoque do bloco K ' . $mes;
        $noArquivo = fn($s) => $s->no_arquivo ? 'Sim' : 'Não';

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Produto', 'largura' => '40%'],
                ['titulo' => 'Tipo do item', 'largura' => '18%'],
                ['titulo' => 'Onde está', 'largura' => '22%'],
                ['titulo' => 'Quantidade', 'largura' => '12%', 'classe' => 'num'],
                ['titulo' => 'No arquivo', 'largura' => '8%'],
            ];
            $linhas = array_map(fn($s) => [
                ['texto' => (string) $s->produto_nome, 'sub' => 'Código ' . $s->produto], $s->tipo_item . ' ' . $s->tipo_item_nome,
                ['texto' => (string) $s->tipo_estoque_nome, 'sub' => (string) $s->participante_nome], $qtd($s->quantidade) . ' ' . $s->unidade, $noArquivo($s),
            ], $dados->data);
            return $exportacao->pdf($arquivo, $titulo, $colunasPdf, $linhas, $descricao);
        }

        $linhas = [['Código', 'Produto', 'Tipo do item', 'Nome do tipo', 'Onde está', 'Participante', 'Nome do participante', 'Quantidade', 'Unidade', 'No arquivo']];
        foreach ($dados->data as $s) {
            $linhas[] = [(int) $s->produto, (string) $s->produto_nome, (string) $s->tipo_item, (string) $s->tipo_item_nome, (string) $s->tipo_estoque_nome, (string) $s->participante,
                (string) $s->participante_nome, (float) $s->quantidade, (string) $s->unidade, $noArquivo($s)];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, [3], 'B2');
    }

    /** Produção de uma apuração: no PDF, uma linha por ordem; na planilha e no CSV, uma por componente consumido. */
    private function exportarProducao(string $formato, int $id)
    {
        $texto = $this->parametro('texto');
        $situacao = isset(self::SITUACOES_PRODUCAO[$this->parametro('situacao')]) ? $this->parametro('situacao') : '';
        [$dados, $erro] = $this->buscar('contabil_estoque_sped/' . $id . '/producao', array_filter(['texto' => $texto, 'situacao' => $situacao], fn($v) => $v !== ''));
        if ($erro) {
            return $erro;
        }

        $a = $dados->apuracao;
        $exportacao = new Exportacao($this->curl);
        $dataBr = fn($v) => $v ? date('d/m/Y', strtotime($v)) : '';
        $arquivo = sprintf('producao-bloco-k-%d-%02d-empresa-%d', $a->ano, $a->mes, $a->filial);
        $titulo = 'Produção do bloco K ' . sprintf('%02d/%d', $a->mes, $a->ano);
        $partes = [$a->empresa, 'Leiaute: ' . $a->leiaute_nome, 'Situação: ' . $a->situacao_nome];
        if ($texto !== '') $partes[] = 'Busca: "' . $texto . '"';
        if ($situacao !== '') $partes[] = 'Ordens: ' . self::SITUACOES_PRODUCAO[$situacao];
        $descricao = implode(' · ', $partes);
        $origem = fn($o) => $o->origem === 'MONTAGEM' ? 'Lote de montagem' : 'Ordem de produção';
        $numero = fn($o) => preg_replace('/^LM/', '', (string) $o->documento);

        if ($formato === 'pdf') {
            $qtd = fn($v) => rtrim(rtrim(number_format((float) $v, 6, ',', '.'), '0'), ',');
            $colunasPdf = [
                ['titulo' => 'Ordem', 'largura' => '15%'],
                ['titulo' => 'Produto', 'largura' => '33%'],
                ['titulo' => 'Início', 'largura' => '10%'],
                ['titulo' => 'Conclusão', 'largura' => '10%'],
                ['titulo' => 'Produzido', 'largura' => '12%', 'classe' => 'num'],
                ['titulo' => 'No arquivo', 'largura' => '20%'],
            ];
            $linhas = array_map(fn($o) => [
                ['texto' => $numero($o), 'sub' => $origem($o)], ['texto' => (string) $o->produto_nome, 'sub' => 'Código ' . $o->produto],
                $dataBr($o->inicio), $o->conclusao ? $dataBr($o->conclusao) : 'Em andamento', $qtd($o->quantidade) . ' ' . $o->unidade, $o->no_arquivo ? 'Sim' : 'Não: ' . $o->motivo_nome,
            ], $dados->data);
            return $exportacao->pdf($arquivo, $titulo, $colunasPdf, $linhas, $descricao);
        }

        $linhas = [['Origem', 'Número', 'Código', 'Produto', 'Início', 'Conclusão', 'Produzido no mês', 'Unidade', 'No arquivo', 'Motivo', 'Data do consumo', 'Código do componente', 'Componente', 'Quantidade consumida', 'Unidade do componente']];
        foreach ($dados->data as $o) {
            $ordem = [$origem($o), $numero($o), (int) $o->produto, (string) $o->produto_nome, $dataBr($o->inicio), $dataBr($o->conclusao), (float) $o->quantidade, (string) $o->unidade,
                $o->no_arquivo ? 'Sim' : 'Não', (string) $o->motivo_nome];
            foreach ($o->consumos ?: [null] as $c) {
                $linhas[] = array_merge($ordem, $c ? [$dataBr($c->data), (int) $c->produto, (string) $c->produto_nome, (float) $c->quantidade, (string) $c->unidade] : ['', '', '', '', '']);
            }
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, [2], 'C2');
    }

    private function descreverFiltros(array $f): string
    {
        $mes = fn($v) => substr($v, 5) . '/' . substr($v, 0, 4);
        $partes = [];
        if ($f['texto'] !== '') {
            $partes[] = 'Busca: "' . $f['texto'] . '"';
        }
        if ($f['filial'] !== '') {
            $partes[] = 'Empresa: ' . ($this->parametro('filial_texto') ?: $f['filial']);
        }
        if ($f['situacao'] !== '') {
            $partes[] = 'Situação: ' . self::SITUACOES[$f['situacao']];
        }
        if ($f['mes_inicial'] !== '') {
            $partes[] = 'A partir de ' . $mes($f['mes_inicial']);
        }
        if ($f['mes_final'] !== '') {
            $partes[] = 'Até ' . $mes($f['mes_final']);
        }
        if ($f['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($this->parametro('avancado_texto') ?: 'sim', 0, 400, '…');
        }
        return $partes ? implode(' · ', $partes) : 'Todas as apurações';
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view(self::TELA . '/' . $view, $this->context);
    }
}
