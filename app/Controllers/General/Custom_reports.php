<?php

namespace App\Controllers\General;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Meus relatórios: gerador de relatórios montado pelo usuário, sem SQL. Tela única, com atalho no menu dos módulos.
 * Monta as páginas e a exportação; o cadastro e a prévia são feitos pelo JS na API (/relatorios_personalizados), que
 * confere a 1071 e, a cada execução, a permissão e a visibilidade da tela de onde vêm os dados.
 *
 * Permissão 1071: .01 Consultar, .02 Novo, .03 Alterar, .04 Excluir, .05 Exportar, .06 Compartilhar com todos, .07 Agendar envio.
 * O arquivo do envio por e-mail é montado na API (services/relatorios/agendamento/arquivo.js e pdf.js) com o mesmo conteúdo
 * da exportação daqui: ao mudar um, mude o outro.
 */
class Custom_reports extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    private const TELA = 'general/custom_reports';
    private const API = 'relatorios_personalizados';
    private const ORDENACOES = ['id', 'nome', 'fonte', 'usuario_nome', 'compartilhado', 'data_alteracao', 'ativo', 'data_cadastro', 'ultima_execucao', 'execucoes'];
    private const DONOS = ['meus' => 'Criados por mim', 'outros' => 'Criados por outros'];
    private const SITUACOES = ['S' => 'Ativos', 'N' => 'Inativos'];
    // O Dompdf não dá conta de tabelas maiores (o mesmo limite de custom_reports/view.js)
    private const LIMITE_PDF = 5000;
    private const NUMERICOS = ['numero', 'quantidade', 'moeda', 'percentual'];
    private const ESTILOS_PDF = '
        table.lista { margin-bottom: 0; }
        table.lista tr.grupo td { background: #f3f6fa; font-weight: bold; }
        table.lista tr.grupo.n1 td { background: #dfe6ee; }
        table.lista tr.grupo .rotulo { font-weight: normal; color: #4b5563; }
        table.lista tr.grupo .totais { font-weight: normal; float: right; }
        table.grafico { width: 100%; margin: 0 0 10px; border-collapse: collapse; }
        table.grafico td { padding: 2px 4px; border: 0; vertical-align: middle; font-size: 9px; }
        table.grafico .nome { width: 32%; text-align: right; }
        table.grafico .valor { width: 16%; text-align: right; white-space: nowrap; }
        table.grafico .barra { height: 9px; background: #257de0; }
        table.grafico .barra.outros { background: #8a94a0; }
        table.grafico .barra.negativa { background: #c2603f; }
        .grafico-titulo { font-weight: bold; margin: 0 0 4px; }
        .grafico-nota { color: #4b5563; font-size: 9px; margin: 0 0 8px; }
        .geral { margin-top: 6px; padding: 6px 8px; background: #3d5170; color: #fff; font-weight: bold; }
    ';

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css', '/dist/css/relatorios_personalizados.css?' . @filemtime(FCPATH . 'dist/css/relatorios_personalizados.css')];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Meus relatórios',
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

    /** Bibliotecas da montagem e do relatório aberto. */
    private function select2(): void
    {
        if (service('router')->methodName() !== 'index') {
            $this->scripts[] = '/plugins/chart.js/Chart.min.js';
        }
        $this->styles[] = '/plugins/select2/css/select2.min.css';
        $this->styles[] = '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css';
        array_unshift($this->scripts, '/plugins/select2/js/select2.full.min.js', '/plugins/select2/js/i18n/pt-BR.js');
    }

    public function index() {
        if ($negado = $this->semPermissao('1071.01')) {
            return $negado;
        }
        $this->select2();
        $this->styles[] = '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css';
        array_unshift($this->scripts,
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
            '/plugins/datatables-checkboxes/js/dataTables.checkboxes.min.js'
        );
        return $this->tela('index', 'index');
    }

    /** Montagem de um relatório novo; com ?copiar=<id>, a partir de outro. */
    public function create() {
        if ($negado = $this->semPermissao('1071.02')) {
            return $negado;
        }
        $this->select2();
        return $this->tela('form', 'create');
    }

    public function edit($id) {
        if ($negado = $this->semPermissao('1071.03')) {
            return $negado;
        }
        $this->select2();
        $this->context['id'] = $id;
        return $this->tela('form', 'edit');
    }

    public function view($id) {
        if ($negado = $this->semPermissao('1071.01')) {
            return $negado;
        }
        $this->select2();
        $this->context['id'] = $id;
        return $this->tela('view', 'view');
    }

    /**
     * Exporta a listagem ou, com ?relatorio=, o relatório inteiro com as respostas dadas na tela.
     * GET general/custom_reports/exportar/{csv|xlsx|pdf}?texto=&fonte=&dono=&ativo=&avancado=&colunas=&ordem=&direcao=
     * GET general/custom_reports/exportar/{csv|xlsx|pdf}?relatorio=&periodo=<JSON>&respostas=<JSON>
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao('1071.05')) {
            return $negado;
        }
        $id = $this->parametro('relatorio');
        return ctype_digit($id) ? $this->exportarRelatorio($formato, (int) $id) : $this->exportarListagem($formato);
    }

    private function parametro(string $nome): string
    {
        return trim((string) $this->request->getGet($nome));
    }

    private function dataBr($v): string
    {
        return $v ? date('d/m/Y', strtotime($v)) : '';
    }

    private function recusa(int $status, string $mensagem)
    {
        return $this->response->setStatusCode($status)->setBody(esc($mensagem));
    }

    /** Mensagem da API (com HTML) como texto simples. */
    private function semHtml(string $mensagem): string
    {
        return html_entity_decode(trim(strip_tags(str_replace('<br>', ' ', $mensagem))), ENT_QUOTES, 'UTF-8');
    }

    /* ------------------------------------------------------------------ relatório */

    private function exportarRelatorio(string $formato, int $id)
    {
        $corpo = ['id' => $id, 'modo' => 'arquivo'];
        foreach (['periodo', 'respostas'] as $nome) {
            $valor = json_decode($this->parametro($nome), true);
            if (is_array($valor)) {
                $corpo[$nome] = (object) $valor;
            }
        }
        $resposta = $this->curl->request('POST', self::API . '/executar', ['http_errors' => false, 'timeout' => 180, 'json' => $corpo]);
        $r = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($r->geral)) {
            $status = $resposta->getStatusCode();
            return in_array($status, [403, 404, 422, 503], true) && !empty($r->message)
                ? $this->recusa($status, $this->semHtml($r->message))
                : $this->recusa(502, 'Não foi possível gerar o relatório agora. Volte e tente novamente.');
        }

        $qtd = $r->detalhe ? count($r->linhas) : count($r->subtotais);
        if ($formato === 'pdf' && $qtd > self::LIMITE_PDF) {
            return $this->recusa(422, 'O PDF comporta até ' . number_format(self::LIMITE_PDF, 0, ',', '.') . ' linhas. Use a planilha Excel ou o CSV, ou reduza o período.');
        }
        $titulo = (string) ($r->nome ?: 'Relatório');
        $arquivo = (trim(preg_replace('/[^a-z0-9]+/', '-', strtolower(iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $titulo) ?: '')), '-') ?: 'relatorio') . '-' . date('Ymd-Hi');
        $partes = [$r->periodo ? $r->periodo->data . ' de ' . $this->dataBr($r->periodo->inicio) . ' a ' . $this->dataBr($r->periodo->fim) : 'Posição atual'];
        if (($perguntas = $this->parametro('respostas_texto')) !== '') {
            $partes[] = mb_strimwidth($perguntas, 0, 400, '…');
        }
        if (!empty($r->aviso)) {
            $partes[] = $r->aviso;
        }
        $descricao = implode(' · ', $partes);
        $exportacao = new Exportacao($this->curl);

        if ($formato === 'pdf') {
            $colunas = $r->detalhe ? count($r->colunas) : 1 + count($r->totais);
            $html = view(self::TELA . '/relatorio_pdf', ['r' => $r, 'formatar' => fn($v, $tipo, $total) => $this->formatar($v, $tipo, $total), 'numerico' => fn($tipo) => in_array($tipo, self::NUMERICOS, true)]);
            return $exportacao->pdf($arquivo, $titulo, [], [], $descricao, $colunas > 5 ? 'landscape' : 'portrait', ['corpo' => $html, 'estilos' => self::ESTILOS_PDF, 'total' => $r->geral->quantidade]);
        }

        [$linhas, $texto] = $r->detalhe ? $this->planilhaLinhas($r) : $this->planilhaTotais($r);
        if ($formato === 'csv') {
            return $exportacao->csv($arquivo, array_map(fn($l) => array_map([$this, 'semFormula'], $l), $linhas));
        }
        $abas = [($r->detalhe ? 'Linhas' : 'Totais') => ['linhas' => $linhas, 'texto' => $texto, 'congelar' => 'A2']];
        if ($r->detalhe && $r->totais) {
            [$linhasTotais, $textoTotais] = $this->planilhaTotais($r);
            $abas['Totais'] = ['linhas' => $linhasTotais, 'texto' => $textoTotais, 'congelar' => 'A2'];
        }
        return $exportacao->xlsxAbas($arquivo, $titulo, $abas, $descricao);
    }

    /** O Excel executa como fórmula o texto que começa com = + - @: no CSV ele vai com apóstrofo. */
    private function semFormula($v)
    {
        return is_string($v) && $v !== '' && strpos("=+-@\t\r", $v[0]) !== false ? "'" . $v : $v;
    }

    /** Valor como na tela (custom_reports/utils/resultado.js). */
    private function formatar($v, string $tipo, bool $total): string
    {
        if ($v === null || $v === '') {
            return '';
        }
        $decimais = fn($max) => rtrim(rtrim(number_format((float) $v, $max, ',', '.'), '0'), ',');
        switch ($tipo) {
            case 'moeda': return number_format((float) $v, 2, ',', '.');
            case 'percentual': return number_format((float) $v, 2, ',', '.') . '%';
            case 'quantidade': return $decimais(3);
            case 'numero': return $total ? $decimais(2) : (string) $v;
            case 'data': return $this->dataBr($v);
            case 'sn': return $v === 'S' ? 'Sim' : 'Não';
            default: return (string) $v;
        }
    }

    /** Valor para a planilha: números como número, o resto como texto. */
    private function celula($v, string $tipo)
    {
        if ($v === null || $v === '') {
            return '';
        }
        return in_array($tipo, self::NUMERICOS, true) ? round((float) $v, $tipo === 'quantidade' ? 4 : 2) : $this->formatar($v, $tipo, false);
    }

    /** Linhas com os grupos repetidos nas primeiras colunas, prontas para filtrar e somar no Excel: [linhas, colunas de texto]. */
    private function planilhaLinhas(object $r): array
    {
        $nomes = [];
        foreach ($r->subtotais as $s) {
            $nomes[json_encode($s->chaves)] = $s->textos;
        }
        // Grupo que também é coluna não se repete (exceto data agrupada por mês, trimestre ou ano)
        $colunas = array_column($r->colunas, 'campo');
        $grupos = array_filter($r->grupos, fn($g) => !in_array($g->campo, $colunas, true) || ($g->intervalo ?? null));
        $linhas = [array_merge(array_values(array_column($grupos, 'rotulo')), array_column($r->colunas, 'rotulo'))];
        foreach ($r->linhas as $l) {
            $textos = $nomes[json_encode($l->grupos)] ?? [];
            $linha = array_map(fn($i) => (string) ($textos[$i] ?? ''), array_keys($grupos));
            foreach ($l->valores as $i => $v) {
                $linha[] = $this->celula($v, $r->colunas[$i]->tipo);
            }
            $linhas[] = $linha;
        }
        $tipos = array_merge(array_fill(0, count($grupos), 'texto'), array_column($r->colunas, 'tipo'));
        return [$linhas, $this->colunasTexto($tipos)];
    }

    /** Uma linha por grupo, com uma coluna para cada nível, e o total geral no fim: [linhas, colunas de texto]. */
    private function planilhaTotais(object $r): array
    {
        $niveis = count($r->grupos);
        $linhas = [array_merge(array_column($r->grupos, 'rotulo') ?: ['Total'], array_column($r->totais, 'rotulo'))];
        $valores = fn($totais) => array_map(fn($v, $t) => $this->celula($v, $t->tipo), $totais, $r->totais);
        foreach ($r->subtotais as $s) {
            $nomes = array_pad($s->textos, $niveis, '');
            if ($s->nivel < $niveis) {
                $nomes[$s->nivel] = 'Total';
            }
            $linhas[] = array_merge($nomes, $valores($s->totais));
        }
        $linhas[] = array_merge(array_pad(['Total geral'], max($niveis, 1), ''), $valores($r->geral->totais));
        return [$linhas, $this->colunasTexto(array_fill(0, max($niveis, 1), 'texto'))];
    }

    private function colunasTexto(array $tipos): array
    {
        return array_map(fn($i) => $i + 1, array_keys(array_filter($tipos, fn($t) => !in_array($t, self::NUMERICOS, true))));
    }

    /* ------------------------------------------------------------------ listagem */

    private function exportarListagem(string $formato)
    {
        $filtros = [
            'texto' => $this->parametro('texto'),
            'fonte' => preg_match('/^[a-z_]+$/', $this->parametro('fonte')) ? $this->parametro('fonte') : '',
            'dono' => isset(self::DONOS[$this->parametro('dono')]) ? $this->parametro('dono') : '',
            'ativo' => isset(self::SITUACOES[$this->parametro('ativo')]) ? $this->parametro('ativo') : '',
            'avancado' => $this->parametro('avancado'),
        ];
        $colunas = preg_match('/^[a-z_,]+$/', $this->parametro('colunas')) ? $this->parametro('colunas') : '';
        $ordem = in_array($this->parametro('ordem'), self::ORDENACOES, true) ? $this->parametro('ordem') : 'nome';
        $direcao = $this->parametro('direcao') === 'desc' ? 'desc' : 'asc';
        $resposta = $this->curl->request('GET', self::API, ['http_errors' => false, 'timeout' => 180, 'query' => array_filter($filtros + ['colunas' => $colunas], fn($v) => $v !== '')
            + ['offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]])]]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $resposta->getStatusCode() === 422
                ? $this->recusa(422, $this->semHtml($dados->message ?? 'Filtro inválido.') . ' Volte, ajuste o filtro e exporte de novo.')
                : $this->recusa(502, 'Não foi possível gerar a exportação agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'meus-relatorios-' . date('Ymd-Hi');
        $titulo = 'Meus relatórios';
        $descricao = $this->descreverFiltros($filtros);
        if ($formato === 'pdf') {
            $linhas = array_map(fn($r) => [
                ['texto' => (string) $r->nome, 'sub' => (string) $r->descricao], (string) $r->fonte_nome, (string) $r->usuario_nome,
                $r->compartilhado === 'S' ? 'Sim' : 'Não', $this->dataBr($r->data_alteracao), $r->ativo === 'N' ? 'Inativo' : 'Ativo',
            ], $dados->data);
            return $exportacao->pdf($arquivo, $titulo, [
                ['titulo' => 'Relatório', 'largura' => '38%'], ['titulo' => 'Assunto', 'largura' => '18%'], ['titulo' => 'Criado por', 'largura' => '18%'],
                ['titulo' => 'Para todos', 'largura' => '8%'], ['titulo' => 'Alterado em', 'largura' => '10%'], ['titulo' => 'Situação', 'largura' => '8%'],
            ], $linhas, $descricao);
        }
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas(self::API, explode(',', $colunas), $dados->data, $colunasTexto, [
                'relatorio' => fn($c) => [['Relatório', fn($r) => (string) $r->nome, true], ['Descrição', fn($r) => (string) $r->descricao, true]],
                'codigo' => fn($c) => [[$c->rotulo, fn($r) => (int) $r->id, false]],
                'contagem' => fn($c) => [[$c->rotulo, fn($r) => (int) ($r->{$c->dado} ?? 0), false]],
            ]);
        }
        if (empty($linhas)) {
            $colunasTexto = [1, 2, 3, 4];
            $linhas = [['Relatório', 'Descrição', 'Assunto', 'Criado por', 'Para todos', 'Alterado em', 'Situação']];
            foreach ($dados->data as $r) {
                $linhas[] = [(string) $r->nome, (string) $r->descricao, (string) $r->fonte_nome, (string) $r->usuario_nome, $r->compartilhado === 'S' ? 'Sim' : 'Não', $this->dataBr($r->data_alteracao), $r->ativo === 'N' ? 'Inativo' : 'Ativo'];
            }
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, array_map(fn($l) => array_map([$this, 'semFormula'], $l), $linhas)) : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, $colunasTexto, 'B2');
    }

    private function descreverFiltros(array $f): string
    {
        $partes = [];
        if ($f['texto'] !== '') {
            $partes[] = 'Busca: "' . $f['texto'] . '"';
        }
        if ($f['fonte'] !== '') {
            $partes[] = 'Assunto: ' . ($this->parametro('fonte_texto') ?: $f['fonte']);
        }
        if ($f['dono'] !== '') {
            $partes[] = self::DONOS[$f['dono']];
        }
        if ($f['ativo'] !== '') {
            $partes[] = self::SITUACOES[$f['ativo']];
        }
        if ($f['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($this->parametro('avancado_texto') ?: 'sim', 0, 400, '…');
        }
        return $partes ? implode(' · ', $partes) : 'Todos os relatórios';
    }

    private function tela(string $view, string $script) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = array_merge($this->scripts_m, ['/dist/js/' . self::TELA . '/' . $script . '.js']);
        return view(self::TELA . '/' . $view, $this->context);
    }
}
