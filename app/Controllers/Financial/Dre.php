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
     * GET financial/dre/exportar/{xlsx|csv|pdf}?modelo=&de=&ate=&regime=&situacao=&filial=&projeto=&centro_custo=&transacoes=&custo=&descontar_devolucoes=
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
        foreach (['de', 'ate', 'regime', 'situacao', 'filial', 'projeto', 'centro_custo', 'transacoes', 'custo', 'descontar_devolucoes'] as $campo) {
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
                [$l->nome, ['contas' => 'Contas', 'variavel' => 'Variável', 'formula' => 'Fórmula'][$l->tipo] ?? $l->tipo],
                $valores,
                count($periodos) > 1 ? [round((float) $l->acumulado, 2)] : [],
                [$l->percentual_acumulado === null ? '' : round((float) $l->percentual_acumulado, 2)]
            );
            // Variável do bloco e contas do plano financeiro, recuadas pelo nível da árvore
            if ($l->tipo === 'variavel') {
                $brutos = array_map(fn($p) => round((float) ($l->brutos->$p ?? 0), 2), $periodos);
                $linhas[] = array_merge(
                    ['    ' . self::nomeVariavel($l), 'Variável'],
                    $brutos,
                    count($periodos) > 1 ? [round(array_sum($brutos), 2)] : [],
                    ['']
                );
            }
            foreach (self::contasDaArvore($l) as [$nivel, $no]) {
                $linhas[] = array_merge(
                    [str_repeat('    ', $nivel) . $no->cod_contabil . ' - ' . $no->nome, 'Conta'],
                    array_map(fn($p) => round((float) ($no->valores->$p ?? 0), 2), $periodos),
                    count($periodos) > 1 ? [round((float) $no->acumulado, 2)] : [],
                    [$acumBase ? round((float) $no->acumulado / $acumBase * 100, 2) : '']
                );
            }
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'DRE Gerencial', $linhas, $filtros, [], 'C2');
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
            if ($l->tipo === 'variavel') {
                $tr = '<td class="linha" style="padding-left:15px">' . esc(self::nomeVariavel($l)) . '</td>';
                $soma = 0.0;
                foreach ($periodos as $p) {
                    $soma += (float) ($l->brutos->$p ?? 0);
                    $tr .= '<td class="num">' . self::moeda((float) ($l->brutos->$p ?? 0)) . '</td>';
                }
                if ($varios) $tr .= '<td class="num">' . self::moeda($soma) . '</td>';
                $corpo .= '<tr class="conta">' . $tr . '<td class="num">—</td></tr>';
            }
            foreach (self::contasDaArvore($l) as [$nivel, $no]) {
                $tr = '<td class="linha" style="padding-left:' . (5 + $nivel * 10) . 'px">' . esc($no->cod_contabil . ' - ' . $no->nome) . '</td>';
                foreach ($periodos as $p) {
                    $tr .= '<td class="num">' . self::moeda((float) ($no->valores->$p ?? 0)) . '</td>';
                }
                if ($varios) $tr .= '<td class="num">' . self::moeda((float) $no->acumulado) . '</td>';
                $tr .= '<td class="num">' . ($acumBase ? number_format((float) $no->acumulado / $acumBase * 100, 2, ',', '.') . '%' : '—') . '</td>';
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

    /** Nome da variável do bloco no item da árvore (identificador - nome, e a origem). */
    private static function nomeVariavel($linha): string
    {
        $v = $linha->variavel ?? null;
        $nome = $v ? trim(($v->identificador ? $v->identificador . ' - ' : '') . ($v->nome ?: $linha->nome)) : $linha->nome;
        return $nome . (!empty($linha->editavel) ? ' (digitada)' : ' (calculada)');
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
