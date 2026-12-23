<?php

namespace App\Controllers\Accounting;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Contábil e Escrita > SPED > Ressarcimento de ST: ICMS ST recuperado nas vendas de mercadoria com o imposto já retido,
 * uma apuração por empresa e mês. Monta as páginas e a exportação; o cálculo e a gravação são feitos pelo JS na API
 * (/contabil_ressarcimento_st), que confere a permissão de novo.
 *
 * Permissão 1066: .01 Consultar, .02 Apurar, .03 Fechar e reabrir o mês, .04 Relatórios.
 */
class Ressarcimento_st extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    private const ORDENACOES = ['periodo', 'empresa', 'itens', 'pendentes', 'valor_icms', 'valor_st', 'valor_total', 'valor_fcp_st', 'situacao', 'uf', 'metodo',
        'protocolo', 'data_apuracao', 'apurado_por', 'data_fechamento', 'fechado_por'];
    private const SITUACOES = ['DESATUALIZADA' => 'Apurar de novo', 'PENDENTE' => 'Com pendências', 'PRONTA' => 'Pronta para fechar', 'FECHADA' => 'Fechada'];
    private const SITUACOES_ITEM = ['CALCULADO' => 'Calculados', 'PENDENTE' => 'Com pendência', 'SEM_ICMS_DESTACADO' => 'Venda sem ICMS destacado'];
    private const MOTIVOS = ['SAIDA_OUTRA_UF' => 'Venda para outra UF', 'EXPORTACAO' => 'Exportação', 'SAIDA_INTERNA_NOVA_ST' => 'Saída interna com nova ST'];
    private const TELA = 'accounting/ressarcimento_st';

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Ressarcimento de ST',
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
        if ($negado = $this->semPermissao('1066.01')) {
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
        $this->scripts_m[] = '/dist/js/accounting/ressarcimento_st/index.js';
        return $this->tela('index');
    }

    public function view($id) {
        if ($negado = $this->semPermissao('1066.01')) {
            return $negado;
        }
        $this->context['id'] = $id;
        $this->scripts_m[] = '/dist/js/accounting/ressarcimento_st/view.js';
        return $this->tela('view');
    }

    /**
     * Exporta as apurações da listagem ou, com ?apuracao=, os itens de uma delas com as compras usadas.
     * GET accounting/ressarcimento_st/exportar/{csv|xlsx|pdf}?texto=&filial=&situacao=&mes_inicial=&mes_final=&avancado=&colunas=&ordem=&direcao=
     * GET accounting/ressarcimento_st/exportar/{csv|xlsx|pdf}?apuracao=&texto=&situacao=&motivo=
     * GET accounting/ressarcimento_st/exportar/{csv|xlsx}?apuracao=&dados=conta_grafica
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao('1066.04')) {
            return $negado;
        }
        $apuracao = (string) $this->request->getGet('apuracao');
        if (preg_match('/^\d+$/', $apuracao) && $formato !== 'pdf' && $this->parametro('dados') === 'conta_grafica') {
            return $this->exportarContaGrafica($formato, (int) $apuracao);
        }
        return preg_match('/^\d+$/', $apuracao) ? $this->exportarItens($formato, (int) $apuracao) : $this->exportarListagem($formato);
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
            return [null, $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação do ressarcimento de ST agora. Volte e tente novamente.')];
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

        [$dados, $erro] = $this->buscar('contabil_ressarcimento_st/', array_filter($filtros + ['colunas' => $colunas], fn($v) => $v !== '')
            + ['ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]])]);
        if ($erro) {
            return $erro;
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'ressarcimento-st-' . date('Ymd-Hi');
        $descricao = $this->descreverFiltros($filtros);
        $moeda = fn($v) => number_format((float) $v, 2, ',', '.');
        $periodo = fn($r) => sprintf('%02d/%d', $r->mes, $r->ano);
        $dataBr = fn($v) => $v ? date('d/m/Y', strtotime($v)) : '';

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Mês', 'largura' => '9%'],
                ['titulo' => 'Empresa', 'largura' => '27%'],
                ['titulo' => 'Itens', 'largura' => '7%', 'classe' => 'num'],
                ['titulo' => 'Pendências', 'largura' => '9%', 'classe' => 'num'],
                ['titulo' => 'ICMS próprio', 'largura' => '12%', 'classe' => 'num'],
                ['titulo' => 'ICMS ST', 'largura' => '12%', 'classe' => 'num'],
                ['titulo' => 'Total a recuperar', 'largura' => '12%', 'classe' => 'num'],
                ['titulo' => 'Situação', 'largura' => '12%'],
            ];
            $linhas = array_map(fn($r) => [
                $periodo($r), ['texto' => (string) $r->empresa, 'sub' => $r->uf . ' · ' . $r->metodo_nome], (string) $r->itens, (string) $r->pendentes,
                $moeda($r->valor_icms), $moeda($r->valor_st), $moeda($r->valor_total), (string) $r->situacao_nome,
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Ressarcimento de ST', $colunasPdf, $linhas, $descricao . ' · Total a recuperar: R$ ' . $moeda($dados->totais->valor ?? 0), 'landscape');
        }

        if ($colunas !== '') {
            $contagem = fn($c) => [[$c->rotulo, fn($r) => (int) ($r->{$c->dado} ?? 0), false]];
            $linhas = $exportacao->linhasDasColunas('contabil_ressarcimento_st', explode(',', $colunas), $dados->data, $colunasTexto, [
                'periodo' => fn($c) => [['Mês', $periodo, true]],
                'situacao' => fn($c) => [['Situação', fn($r) => (string) $r->situacao_nome, false]],
                'contagem' => $contagem,
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Ressarcimento de ST', $linhas, $descricao, $colunasTexto, 'B2');
            }
        }

        $linhas = [['Mês', 'Empresa', 'UF', 'Forma de cálculo', 'Itens', 'Pendências', 'ICMS próprio', 'ICMS ST', 'Total a recuperar', 'FCP ST (fora do total)', 'Situação', 'Protocolo', 'Apurada em', 'Fechada em']];
        foreach ($dados->data as $r) {
            $linhas[] = [$periodo($r), (string) $r->empresa, (string) $r->uf, (string) $r->metodo_nome, (int) $r->itens, (int) $r->pendentes, (float) $r->valor_icms, (float) $r->valor_st,
                (float) $r->valor_total, (float) $r->valor_fcp_st, (string) $r->situacao_nome, (string) $r->protocolo, $dataBr($r->data_apuracao), $dataBr($r->data_fechamento)];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Ressarcimento de ST', $linhas, $descricao, [1, 12], 'B2');
    }

    /** Itens de uma apuração: no PDF, uma linha por item; na planilha, uma por compra usada, para conferir o cálculo. */
    private function exportarItens(string $formato, int $id)
    {
        $texto = $this->parametro('texto');
        $situacao = isset(self::SITUACOES_ITEM[$this->parametro('situacao')]) ? $this->parametro('situacao') : '';
        $motivo = isset(self::MOTIVOS[$this->parametro('motivo')]) ? $this->parametro('motivo') : '';
        [$dados, $erro] = $this->buscar('contabil_ressarcimento_st/' . $id . '/itens', array_filter(['texto' => $texto, 'situacao' => $situacao, 'motivo' => $motivo], fn($v) => $v !== ''));
        if ($erro) {
            return $erro;
        }

        $a = $dados->apuracao;
        $exportacao = new Exportacao($this->curl);
        $moeda = fn($v) => number_format((float) $v, 2, ',', '.');
        $qtd = fn($v) => rtrim(rtrim(number_format((float) $v, 4, ',', '.'), '0'), ',');
        $dataBr = fn($v) => $v ? date('d/m/Y', strtotime($v)) : '';
        $devolvida = fn($i) => (float) ($i->quantidade_devolvida ?? 0);
        $mes = sprintf('%02d/%d', $a->mes, $a->ano);
        $arquivo = sprintf('ressarcimento-st-%d-%02d-empresa-%d', $a->ano, $a->mes, $a->filial);
        $partes = [$a->empresa, 'Mês ' . $mes, $a->metodo_nome, 'Situação: ' . $a->situacao_nome];
        if ($a->protocolo !== '') $partes[] = 'Protocolo: ' . $a->protocolo;
        if ($texto !== '') $partes[] = 'Busca: "' . $texto . '"';
        if ($situacao !== '') $partes[] = 'Itens: ' . self::SITUACOES_ITEM[$situacao];
        if ($motivo !== '') $partes[] = 'Motivo: ' . self::MOTIVOS[$motivo];
        $partes[] = 'ICMS próprio: R$ ' . $moeda($dados->totais->valor_icms) . ', ICMS ST: R$ ' . $moeda($dados->totais->valor_st) . ', total: R$ ' . $moeda($dados->totais->valor_total);
        $descricao = implode(' · ', $partes);
        $titulo = 'Ressarcimento de ST ' . $mes;

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Nota', 'largura' => '9%'],
                ['titulo' => 'Produto', 'largura' => '26%'],
                ['titulo' => 'Motivo', 'largura' => '14%'],
                ['titulo' => 'Quantidade', 'largura' => '8%', 'classe' => 'num'],
                ['titulo' => 'Compras usadas', 'largura' => '16%'],
                ['titulo' => 'ICMS próprio', 'largura' => '9%', 'classe' => 'num'],
                ['titulo' => 'ICMS ST', 'largura' => '9%', 'classe' => 'num'],
                ['titulo' => 'Total', 'largura' => '9%', 'classe' => 'num'],
            ];
            $linhas = array_map(function ($i) use ($moeda, $qtd, $dataBr, $devolvida) {
                $compras = implode(', ', array_map(fn($c) => 'NF ' . $c->numero_nf . ($c->quantidade > 0 ? ' (' . $qtd($c->quantidade) . ')' : ' (sem o valor)'), $i->compras));
                return [
                    ['texto' => 'NF ' . $i->numero_nf, 'sub' => $dataBr($i->data)],
                    ['texto' => (string) $i->produto_nome, 'sub' => 'Código ' . $i->produto . ' · CFOP ' . $i->cfop],
                    ['texto' => (string) $i->motivo_nome, 'sub' => $i->situacao === 'CALCULADO' ? (string) $i->uf_destino : (string) $i->situacao_nome],
                    $devolvida($i) > 0 ? ['texto' => $qtd($i->quantidade), 'sub' => 'Devolvida: ' . $qtd($devolvida($i))] : $qtd($i->quantidade), $compras, $moeda($i->valor_icms), $moeda($i->valor_st), $moeda($i->valor_total),
                ];
            }, $dados->data);
            return $exportacao->pdf($arquivo, $titulo, $colunasPdf, $linhas, $descricao, 'landscape');
        }

        $linhas = [['Nota de saída', 'Data', 'UF de destino', 'Item', 'Código do produto', 'Produto', 'CFOP', 'Motivo', 'Situação', 'Quantidade vendida', 'Quantidade devolvida',
            'Nota de compra', 'Data da compra', 'Item da compra', 'Origem do valor', 'Quantidade usada', 'ICMS próprio', 'ICMS ST', 'Total']];
        foreach ($dados->data as $i) {
            $saida = [(int) $i->numero_nf, $dataBr($i->data), (string) $i->uf_destino, (int) $i->item, (int) $i->produto, (string) $i->produto_nome, (string) $i->cfop,
                (string) $i->motivo_nome, (string) $i->situacao_nome, (float) $i->quantidade, $devolvida($i)];
            // Item sem compra (falta quantidade) também sai, com o lado da compra vazio
            foreach ($i->compras ?: [null] as $c) {
                $linhas[] = $c
                    ? [...$saida, (int) $c->numero_nf, $dataBr($c->data), (int) $c->item, (string) $c->origem_nome, (float) $c->quantidade, (float) $c->valor_icms, (float) $c->valor_st, round($c->valor_icms + $c->valor_st, 2)]
                    : [...$saida, '', '', '', '', '', 0.0, 0.0, 0.0];
            }
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, [7], 'B2');
    }

    /** Planilha da conta gráfica (Anexo I do desktop): vendas do mês com CFOP 6.403 e CST 10 e o ICMS da compra a recuperar. */
    private function exportarContaGrafica(string $formato, int $id)
    {
        [$dados, $erro] = $this->buscar('contabil_ressarcimento_st/' . $id . '/conta_grafica', []);
        if ($erro) {
            return $erro;
        }
        $a = $dados->apuracao;
        $exportacao = new Exportacao($this->curl);
        $dataBr = fn($v) => $v ? date('d/m/Y', strtotime($v)) : '';
        $mes = sprintf('%02d/%d', $a->mes, $a->ano);
        $descricao = implode(' · ', [$a->empresa, 'Mês ' . $mes, 'Situação: ' . $a->situacao_nome, 'Vendas com CFOP 6.403 e CST 10', 'ICMS a recuperar: R$ ' . number_format((float) $dados->totais->icms_recuperar, 2, ',', '.')]);
        $linhas = [['Chave NF-e', 'Nº da NF-e', 'Data NF-e', 'Destinatário', 'CNPJ/CPF', 'UF destinatário', 'Nº do item', 'Código de barras', 'Código do produto', 'Descrição do produto', 'CFOP', 'Quantidade', 'Unidade',
            'Base de cálculo da operação própria', 'ICMS da operação própria', 'Alíquota do ICMS', 'ICMS a recuperar', 'Situação']];
        foreach ($dados->data as $i) {
            $linhas[] = [(string) $i->chave, (int) $i->numero_nf, $dataBr($i->emissao), (string) $i->destinatario, (string) $i->documento, (string) $i->uf, (int) $i->item, (string) $i->codigo_barras, (string) $i->produto,
                (string) $i->produto_nome, (string) $i->cfop, (float) $i->quantidade, (string) $i->unidade, (float) $i->base_icms, (float) $i->icms, (float) $i->aliquota, (float) $i->icms_recuperar, (string) $i->situacao_nome];
        }
        $arquivo = sprintf('conta-grafica-%d-%02d-empresa-%d', $a->ano, $a->mes, $a->filial);
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Conta gráfica ' . $mes, $linhas, $descricao, [1, 5, 8, 9, 11], 'C2');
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
