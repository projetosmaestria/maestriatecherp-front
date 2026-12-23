<?php

namespace App\Controllers\Financial;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Financeiro > DRE Gerencial (SAX desktop: Análise financeira, FINANCEIRO/DRE.pas). O cálculo é feito na API
 * (GET /dre_modelo/:id/apurar): a tela e a exportação mostram o mesmo número. Só as empresas liberadas ao usuário.
 */
class Dre extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Cadastros > Colaboradores > Configurar Permissões > Financeiro > Movimentação > 149 - Análise financeira (função DRE)
    private const PERMISSAO_ACESSAR = '149.01';
    private const REGIMES = ['competencia' => 'Competência', 'pagamento' => 'Pagamento (caixa)', 'vencimento' => 'Vencimento'];
    private const SITUACOES = ['todos' => 'Todos os títulos', 'pagos' => 'Só os pagos/recebidos', 'abertos' => 'Só os em aberto'];
    private const MESES = ['', 'jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

    public function __construct() {
        $this->styles = [
            '/plugins/select2/css/select2.min.css',
            '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css',
            '/plugins/toastr/toastr.min.css'
        ];
        $this->scripts = [
            '/plugins/select2/js/select2.full.min.js',
            '/plugins/select2/js/i18n/pt-BR.js',
            '/plugins/toastr/toastr.min.js'
        ];

        $this->context = [
            'pagetitle' => "DRE Gerencial",
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];

        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    public function index() {
        if ($negado = sem_permissao(self::PERMISSAO_ACESSAR, 'financial/home')) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/financial/dre/index.js';
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('financial/dre/index', $this->context);
    }

    /**
     * Exporta o DRE apurado (mesmos filtros da tela): XLSX, CSV ou PDF.
     * GET financial/dre/exportar/{xlsx|csv|pdf}?modelo=&de=&ate=&regime=&situacao=&filial=&projeto=&centro_custo=&transacoes=&custo=&descontar_devolucoes=&exibir_zeradas=
     * (filial, projeto e centro_custo aceitam vários códigos separados por vírgula)
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = sem_permissao(self::PERMISSAO_ACESSAR, 'financial/home')) {
            return $negado;
        }
        $modelo = (int) $this->request->getGet('modelo');
        if ($modelo <= 0) {
            return $this->response->setStatusCode(422)->setBody('Escolha o modelo de DRE antes de exportar.');
        }
        $query = [];
        foreach (['de', 'ate', 'regime', 'situacao', 'filial', 'projeto', 'centro_custo', 'transacoes', 'custo', 'descontar_devolucoes', 'exibir_zeradas'] as $campo) {
            $valor = trim((string) $this->request->getGet($campo));
            if ($valor !== '') {
                $query[$campo] = $valor;
            }
        }
        $resposta = $this->curl->request('GET', 'dre_modelo/' . $modelo . '/apurar', ['http_errors' => false, 'timeout' => 180, 'query' => $query]);
        $dre = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dre->linhas)) {
            $mensagem = isset($dre->message) ? strip_tags(str_replace(['<br>', '&gt;'], [' ', '>'], $dre->message)) : 'Não foi possível gerar o DRE agora. Volte e tente novamente.';
            return $this->response->setStatusCode(in_array($resposta->getStatusCode(), [403, 404, 422], true) ? $resposta->getStatusCode() : 502)->setBody($mensagem);
        }

        $periodos = (array) $dre->periodos;
        $rotulosMes = array_map([self::class, 'mes'], $periodos);
        $base = (int) ($dre->base ?? 0);
        $baseNome = '';
        foreach ($dre->linhas as $l) {
            if ((int) $l->ordem === $base) $baseNome = $l->nome;
        }
        $filtros = $this->descreverFiltros($dre, $query, $baseNome);
        $arquivo = 'dre-gerencial-' . preg_replace('/[^a-z0-9]+/', '-', strtolower(self::semAcento($dre->modelo->nome))) . '-' . date('Ymd-Hi');
        $exportacao = new Exportacao($this->curl);

        if ($formato === 'pdf') {
            return $exportacao->pdf($arquivo, 'DRE Gerencial — ' . $dre->modelo->nome, [], [], $filtros, count($periodos) > 3 ? 'landscape' : 'portrait', [
                'corpo' => $this->corpoPdf($dre, $periodos, $rotulosMes),
                'estilos' => $this->estilosPdf(count($periodos)),
                'total' => count($dre->linhas),
            ]);
        }

        // Planilha/CSV: linha, um valor por mês, acumulado e % sobre a receita líquida (acumulado)
        $linhas = [array_merge(['Linha', 'Tipo'], $rotulosMes, count($periodos) > 1 ? ['Acumulado'] : [], ['% s/ ' . ($baseNome ?: 'base')])];
        $acumBase = 0.0;
        foreach ($dre->linhas as $l) {
            if ((int) $l->ordem === $base) $acumBase = (float) $l->acumulado;
        }
        foreach ($dre->linhas as $l) {
            $valores = array_map(fn($p) => round((float) ($l->valores->$p ?? 0), 2), $periodos);
            $linhas[] = array_merge(
                [$l->nome, ['contas' => 'Contas', 'variavel' => 'Variável', 'formula' => 'Fórmula', 'misto' => 'Misto'][$l->tipo] ?? $l->tipo],
                $valores,
                count($periodos) > 1 ? [round((float) $l->acumulado, 2)] : [],
                [$l->percentual_acumulado === null ? '' : round((float) $l->percentual_acumulado, 2)]
            );
            // Composição do bloco (partes do misto, variáveis, contas e blocos da fórmula), recuada pelo nível da árvore
            foreach (self::composicaoDaLinha($l) as $item) {
                $doMes = array_map(fn($p) => round((float) ($item['valores']->$p ?? 0), 2), $periodos);
                $linhas[] = array_merge(
                    [str_repeat('    ', $item['nivel']) . $item['nome'], $item['tipo']],
                    $doMes,
                    count($periodos) > 1 ? [round(array_sum($doMes), 2)] : [],
                    [$item['percentual'] && $acumBase ? round(array_sum($doMes) / $acumBase * 100, 2) : '']
                );
            }
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'DRE Gerencial', $linhas, $filtros, [], 'C2');
    }

    /**
     * Exporta os títulos (contas a pagar e a receber) que compõem uma linha ou uma conta do DRE — o detalhamento aberto
     * ao clicar na linha, no mês ou na conta: XLSX, CSV ou PDF, com todos os títulos (não só a página da janela).
     * GET financial/dre/exportar/titulos/{xlsx|csv|pdf}?modelo=&bloco=&periodo=&plano= + os filtros do DRE
     */
    public function exportarTitulos($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = sem_permissao(self::PERMISSAO_ACESSAR, 'financial/home')) {
            return $negado;
        }
        $modelo = (int) $this->request->getGet('modelo');
        if ($modelo <= 0 || (int) $this->request->getGet('bloco') <= 0) {
            return $this->response->setStatusCode(422)->setBody('Escolha a linha do DRE antes de exportar.');
        }
        $query = [];
        foreach (['de', 'ate', 'regime', 'situacao', 'filial', 'projeto', 'centro_custo', 'bloco', 'periodo', 'plano'] as $campo) {
            $valor = trim((string) $this->request->getGet($campo));
            if ($valor !== '') {
                $query[$campo] = $valor;
            }
        }

        // Todas as páginas da API (até 500 por vez)
        $titulos = [];
        $dados = null;
        for ($offset = 0, $volta = 0; $volta < 400; $volta++) {
            $resposta = $this->curl->request('GET', 'dre_modelo/' . $modelo . '/titulos', [
                'http_errors' => false, 'timeout' => 180, 'query' => $query + ['limit' => 500, 'offset' => $offset],
            ]);
            $pagina = json_decode((string) $resposta->getBody());
            if ($resposta->getStatusCode() !== 200 || !isset($pagina->data)) {
                $mensagem = isset($pagina->message) ? strip_tags(str_replace(['<br>', '&gt;'], [' ', '>'], $pagina->message)) : 'Não foi possível buscar os títulos agora. Volte e tente novamente.';
                return $this->response->setStatusCode(in_array($resposta->getStatusCode(), [403, 404, 422], true) ? $resposta->getStatusCode() : 502)->setBody($mensagem);
            }
            $dados = $pagina;
            $titulos = array_merge($titulos, $pagina->data);
            $offset += 500;
            if (count($pagina->data) < 500 || $offset >= (int) $pagina->total) {
                break;
            }
        }

        // Nome do modelo para os filtros do relatório
        $nomeModelo = '';
        $respModelo = $this->curl->request('GET', 'dre_modelo/' . $modelo, ['http_errors' => false, 'timeout' => 30]);
        if ($respModelo->getStatusCode() === 200) {
            $m = json_decode((string) $respModelo->getBody());
            $nomeModelo = $m->nome ?? ($m->data->nome ?? '');
        }

        $conta = $dados->conta ?? null;
        $assunto = $conta ? $conta->cod_contabil . ' - ' . $conta->nome : ($dados->bloco->nome ?? 'Linha do DRE');
        $f = $dados->filtros;
        $periodo = !empty($query['periodo']) ? self::mes($query['periodo']) : self::mes($f->de) . ($f->ate !== $f->de ? ' a ' . self::mes($f->ate) : '');
        $partes = array_filter([
            $nomeModelo !== '' ? 'Modelo: ' . $nomeModelo : null,
            $conta ? 'Linha: ' . ($dados->bloco->nome ?? '') : null,
            'Período: ' . $periodo,
            'Regime: ' . (self::REGIMES[$f->regime] ?? $f->regime),
            'Situação: ' . (self::SITUACOES[$f->situacao] ?? $f->situacao),
            !empty($f->empresas) ? (count((array) $f->empresas) > 1 ? 'Empresas: ' : 'Empresa: ') . implode(', ', (array) $f->empresas) : 'Empresas: liberadas',
            !empty($f->projetos) ? 'Projetos: ' . implode(', ', (array) $f->projetos) : null,
            !empty($query['centro_custo']) ? 'Centros de custo: ' . $query['centro_custo'] : null,
            ($dados->bloco->tipo ?? '') === 'misto' ? 'Total das contas no DRE (sem as variáveis e a fórmula do bloco): R$ ' . self::moeda((float) $dados->soma) : 'Total no DRE: R$ ' . self::moeda((float) $dados->soma),
            'Receitas positivas, despesas negativas',
        ]);
        $filtros = implode(' · ', $partes);
        $titulo = 'Títulos de "' . $assunto . '"';
        $arquivo = 'dre-titulos-' . trim(preg_replace('/[^a-z0-9]+/', '-', strtolower(self::semAcento($assunto))), '-') . '-' . date('Ymd-Hi');
        $exportacao = new Exportacao($this->curl);
        $data = fn($d) => preg_match('/^(\d{4})-(\d{2})-(\d{2})/', (string) $d, $x) ? "$x[3]/$x[2]/$x[1]" : '';
        $tipo = fn($t) => ($t->origem ?? '') === 'R' ? 'Receber' : 'Pagar';

        if ($formato === 'pdf') {
            $colunas = [
                ['titulo' => 'Título', 'largura' => '15%'], ['titulo' => 'Cliente / fornecedor', 'largura' => '19%'], ['titulo' => 'Plano', 'largura' => '19%'],
                ['titulo' => 'Vencimento', 'classe' => 'num'], ['titulo' => 'Pagamento', 'classe' => 'num'],
                ['titulo' => 'Valor', 'classe' => 'num direita'], ['titulo' => 'Pago', 'classe' => 'num direita'], ['titulo' => 'No DRE', 'classe' => 'num direita'],
            ];
            $linhas = array_map(fn($t) => [
                ['texto' => $tipo($t) . ' ' . $t->codigo, 'sub' => trim(($t->documento ?? '') . (!empty($t->parcela) ? ' · parc. ' . $t->parcela : '') . ' · emp. ' . $t->filial . (!empty($t->rateio) ? ' · rateio' : ''), ' ·')],
                $t->pessoa ?: '—',
                $t->plano ?? '',
                ['texto' => $data($t->vencimento) ?: '—', 'sub' => 'comp. ' . ($t->competencia ?: '—')],
                $data($t->data_pagamento) ?: '—',
                self::moeda((float) $t->valor),
                (float) $t->valor_pago ? self::moeda((float) $t->valor_pago) : '—',
                self::moeda((float) $t->considerado),
            ], $titulos);
            return $exportacao->pdf($arquivo, $titulo, $colunas, $linhas, $filtros, 'landscape');
        }

        $linhas = [['Tipo', 'Título', 'Documento', 'Parcela', 'Empresa', 'Cliente / fornecedor', 'Plano financeiro', 'Vencimento', 'Competência', 'Pagamento', 'Valor', 'Pago', 'Juros', 'Desconto', 'No DRE', 'Rateio']];
        foreach ($titulos as $t) {
            $linhas[] = [
                $tipo($t), (int) $t->codigo, (string) ($t->documento ?? ''), (string) ($t->parcela ?? ''), (int) $t->filial, (string) ($t->pessoa ?? ''), (string) ($t->plano ?? ''),
                $data($t->vencimento), (string) ($t->competencia ?? ''), $data($t->data_pagamento),
                round((float) $t->valor, 2), round((float) $t->valor_pago, 2), round((float) ($t->juros ?? 0), 2), round((float) ($t->desconto ?? 0), 2),
                round((float) $t->considerado, 2), !empty($t->rateio) ? 'Sim' : 'Não',
            ];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, mb_substr($titulo, 0, 120), $linhas, $filtros, [3, 4], 'C2');
    }

    private function corpoPdf($dre, array $periodos, array $rotulos): string
    {
        $varios = count($periodos) > 1;
        $cab = '<th class="linha">Linha</th>';
        foreach ($rotulos as $r) {
            $cab .= '<th class="num">' . esc($r) . '</th>';
        }
        if ($varios) $cab .= '<th class="num">Acumulado</th>';
        $cab .= '<th class="num">%</th>';
        $corpo = '';
        $acumBase = 0.0;
        foreach ($dre->linhas as $l) {
            if ((int) $l->ordem === (int) ($dre->base ?? 0)) $acumBase = (float) $l->acumulado;
        }
        foreach ($dre->linhas as $l) {
            $classe = !empty($l->destaque) ? ' class="destaque"' : '';
            $tr = '<td class="linha">' . esc($l->nome) . '</td>';
            foreach ($periodos as $p) {
                $tr .= '<td class="num">' . self::moeda((float) ($l->valores->$p ?? 0)) . '</td>';
            }
            if ($varios) $tr .= '<td class="num">' . self::moeda((float) $l->acumulado) . '</td>';
            $tr .= '<td class="num">' . ($l->percentual_acumulado === null ? '—' : number_format((float) $l->percentual_acumulado, 2, ',', '.') . '%') . '</td>';
            $corpo .= "<tr{$classe}>{$tr}</tr>";
            foreach (self::composicaoDaLinha($l) as $item) {
                $tr = '<td class="linha" style="padding-left:' . (5 + $item['nivel'] * 10) . 'px">' . esc($item['nome']) . '</td>';
                $soma = 0.0;
                foreach ($periodos as $p) {
                    $soma += (float) ($item['valores']->$p ?? 0);
                    $tr .= '<td class="num">' . self::moeda((float) ($item['valores']->$p ?? 0)) . '</td>';
                }
                if ($varios) $tr .= '<td class="num">' . self::moeda($soma) . '</td>';
                $tr .= '<td class="num">' . ($item['percentual'] && $acumBase ? number_format($soma / $acumBase * 100, 2, ',', '.') . '%' : '—') . '</td>';
                $corpo .= '<tr class="conta">' . $tr . '</tr>';
            }
        }
        $avisos = '';
        foreach (($dre->avisos ?? []) as $a) {
            $avisos .= '<p class="aviso">' . esc($a) . '</p>';
        }
        $cmv = '';
        if (!empty($dre->cmv)) {
            $cmv = '<p class="nota">CMV: custo ' . (($dre->filtros->custo ?? 'medio') === 'ultimo' ? 'pelo último custo' : 'médio') . ' dos produtos das notas de venda (' . count((array) $dre->cmv->transacoes) . ' transação(ões)), pela data de saída'
                . (($dre->filtros->descontarDevolucoes ?? true) ? ', menos as devoluções de venda' : '') . '.</p>';
        }
        return '<table class="dre"><thead><tr>' . $cab . '</tr></thead><tbody>' . $corpo . '</tbody></table>' . $cmv . $avisos;
    }

    /**
     * O que compõe uma linha do DRE, na ordem da tela: [nivel, nome, tipo, valores por mês, percentual (mostra o % s/ base)].
     * No bloco misto, cada parte (contas, variáveis e fórmula) vem com o valor dela e o conteúdo um nível abaixo.
     */
    private static function composicaoDaLinha($linha): array
    {
        $variaveis = array_map(fn($v) => ['nivel' => 1, 'nome' => self::nomeVariavel($linha, $v), 'tipo' => 'Variável', 'valores' => $v->valores ?? null, 'percentual' => false], array_values(self::variaveisDoBloco($linha)));
        $contas = array_map(fn($c) => ['nivel' => $c[0], 'nome' => $c[1]->cod_contabil . ' - ' . $c[1]->nome, 'tipo' => 'Conta', 'valores' => $c[1]->valores ?? null, 'percentual' => true], self::contasDaArvore($linha));
        if ($linha->tipo !== 'misto' || empty($linha->composicao)) return array_merge($variaveis, $contas);

        $c = $linha->composicao;
        $referencias = array_map(fn($r) => ['nivel' => 1, 'nome' => $r->nome . ' (bloco ' . $r->ordem . ', ' . ($r->operador === '-' ? 'abate' : 'soma') . ')', 'tipo' => 'Bloco', 'valores' => $r->valores, 'percentual' => true], (array) ($c->referencias ?? []));
        $itens = [];
        $partes = [
            ['Contas do plano financeiro', $c->contas ?? null, $contas, !empty($linha->contas)],
            ['Variáveis', $c->variaveis ?? null, $variaveis, $variaveis !== []],
            ['Fórmula', $c->formula ?? null, $referencias, $referencias !== []],
        ];
        foreach ($partes as [$nome, $valores, $conteudo, $usa]) {
            if (!$usa) continue;
            $itens[] = ['nivel' => 1, 'nome' => $nome, 'tipo' => 'Parte do bloco', 'valores' => $valores, 'percentual' => true];
            foreach ($conteudo as $item) $itens[] = ['nivel' => $item['nivel'] + 1] + $item;
        }
        return $itens;
    }

    /** Variáveis de um bloco, cada uma com os valores por mês (a API antiga devolvia só uma, em "variavel"). */
    private static function variaveisDoBloco($linha): array
    {
        if (!in_array($linha->tipo, ['variavel', 'misto'], true)) return [];
        if (isset($linha->variaveis)) return (array) $linha->variaveis;
        $v = $linha->variavel ?? null;
        return $v ? [(object) array_merge((array) $v, ['operador' => '+', 'editavel' => !empty($linha->editavel), 'valores' => $linha->brutos ?? null])] : [];
    }

    /** Nome da variável do bloco no item da árvore (identificador - nome, a origem e a operação). */
    private static function nomeVariavel($linha, $v): string
    {
        $nome = trim((!empty($v->identificador) ? $v->identificador . ' - ' : '') . ($v->nome ?: $linha->nome));
        $operacao = $v->operador === '-' ? ', subtrai' : ($linha->tipo === 'misto' || count(self::variaveisDoBloco($linha)) > 1 ? ', soma' : '');
        return $nome . ' (' . (!empty($v->editavel) ? 'digitada' : 'calculada') . $operacao . ')';
    }

    /** Contas da árvore do bloco (pai antes dos filhos): lista de [nível, nó], com nível 1 para as contas raiz. */
    private static function contasDaArvore($linha): array
    {
        $lista = [];
        $visitar = function ($nos, int $nivel) use (&$visitar, &$lista) {
            foreach ((array) $nos as $no) {
                $lista[] = [$nivel, $no];
                $visitar($no->filhos ?? [], $nivel + 1);
            }
        };
        $visitar($linha->arvore ?? [], 1);
        return $lista;
    }

    private function estilosPdf(int $meses): string
    {
        $fonte = $meses > 8 ? 6.5 : ($meses > 4 ? 7.5 : 9);
        return "table.dre { width: 100%; border-collapse: collapse; font-size: {$fonte}pt; }
            table.dre th { background: #375265; color: #fff; padding: 4px 5px; text-align: left; }
            table.dre td { padding: 3px 5px; border-bottom: 1px solid #e3e8ee; }
            table.dre .num { text-align: right; white-space: nowrap; }
            table.dre tr.conta td { color: #4b5563; font-size: 0.92em; padding-top: 2px; padding-bottom: 2px; }
            table.dre tr.destaque td { font-weight: bold; background: #e8eef4; border-top: 1px solid #cfd8e2; }
            p.nota, p.aviso { font-size: 7.5pt; color: #4b5563; margin: 6px 0 0; }";
    }

    private function descreverFiltros($dre, array $query, string $baseNome): string
    {
        $f = $dre->filtros;
        $periodo = self::mes($f->de) . ($f->ate !== $f->de ? ' a ' . self::mes($f->ate) : '');
        $partes = [
            'Modelo: ' . $dre->modelo->nome,
            'Período: ' . $periodo,
            'Regime: ' . (self::REGIMES[$f->regime] ?? $f->regime),
            'Situação: ' . (self::SITUACOES[$f->situacao] ?? $f->situacao),
        ];
        // Nomes das empresas, projetos e centros de custo escolhidos (a API devolve em "rotulos")
        $rotulos = $dre->rotulos ?? null;
        $empresas = $rotulos && !empty($rotulos->empresas) ? (array) $rotulos->empresas : (array) ($f->empresas ?? []);
        $partes[] = ($empresas !== [] ? (count($empresas) > 1 ? 'Empresas: ' : 'Empresa: ') . implode(', ', $empresas)
            : 'Empresas: ' . (isset($f->filiais) && is_array($f->filiais) ? 'liberadas (' . implode(', ', $f->filiais) . ')' : 'todas'));
        $projetos = $rotulos && !empty($rotulos->projetos) ? (array) $rotulos->projetos : (array) ($f->projetos ?? []);
        if ($projetos !== []) $partes[] = (count($projetos) > 1 ? 'Projetos: ' : 'Projeto: ') . implode(', ', $projetos);
        $centros = $rotulos && !empty($rotulos->centros_custo) ? (array) $rotulos->centros_custo : (array) ($f->centrosCusto ?? []);
        if ($centros !== []) $partes[] = 'Centros de custo: ' . implode(', ', $centros);
        if (!empty($dre->cmv)) $partes[] = 'CMV: ' . (($f->custo ?? 'medio') === 'ultimo' ? 'último custo' : 'custo médio') . (($f->descontarDevolucoes ?? true) ? ', menos devoluções' : '');
        $partes[] = 'Contas zeradas: ' . (($query['exibir_zeradas'] ?? 'N') === 'S' ? 'exibidas' : 'ocultas');
        if ($baseNome !== '') $partes[] = '% sobre: ' . $baseNome;
        return implode(' · ', $partes);
    }

    private static function mes(string $periodo): string
    {
        [$ano, $mes] = array_pad(explode('-', $periodo), 2, '01');
        return (self::MESES[(int) $mes] ?? $mes) . '/' . $ano;
    }

    private static function moeda(float $valor): string
    {
        return ($valor < 0 ? '-' : '') . number_format(abs($valor), 2, ',', '.');
    }

    private static function semAcento(string $texto): string
    {
        return strtr($texto, ['á' => 'a', 'à' => 'a', 'â' => 'a', 'ã' => 'a', 'é' => 'e', 'ê' => 'e', 'í' => 'i', 'ó' => 'o', 'ô' => 'o', 'õ' => 'o', 'ú' => 'u', 'ç' => 'c', 'Á' => 'A', 'É' => 'E', 'Í' => 'I', 'Ó' => 'O', 'Ú' => 'U', 'Ç' => 'C', 'Ã' => 'A', 'Õ' => 'O']);
    }
}
