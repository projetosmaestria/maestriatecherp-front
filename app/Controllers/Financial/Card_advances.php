<?php

namespace App\Controllers\Financial;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Financeiro > Cartões recebidos > Antecipação (SAX desktop: CadAntecipaCartao.pas e AntecipaCartoes.pas, menu
 * "Antecipar Cartões"). O banco/adquirente adianta recebíveis de cartão de uma conta e cartão, cobrando juros: a
 * antecipação em aberto reserva os recebíveis; ao efetuar, o crédito e os pagamentos dos juros são lançados.
 * Aqui só as páginas (listagem e formulário) e a exportação; dados, regras e gravações ficam na API (/antecipacao_cartao).
 *
 * Permissões (Colaboradores > Permissões de Acesso > Aba Financeiro > Movimentação > Movimento de cartões > 157):
 * 01 consultar, 02 novo, 03 efetuar, 04 alterar, 05 estornar, 06 excluir, 07 relatórios.
 */
class Card_advances extends BaseController
{
    private const ROTA = 'financial/card_advances';
    // PDF (Dompdf) com muitas linhas estoura a memória: até este tanto; a planilha leva todas
    private const LIMITE_PDF = 500;

    public const SITUACOES = ['abertas' => 'Em aberto', 'efetuadas' => 'Efetuadas', 'todas' => 'Todas'];
    public const PERIODOS = ['antecipacao' => 'Antecipação', 'cadastro' => 'Cadastro', 'efetivacao' => 'Efetivação'];
    private const ORDENACOES = ['codigo', 'situacao', 'conta', 'cartao', 'cadastro', 'antecipacao', 'efetivacao', 'bruto', 'juros', 'recebido'];

    protected $curl;

    public function __construct()
    {
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    private function pagina(string $view, string $titulo, array $scripts, array $extras = [])
    {
        return view($view, [
            'pagetitle' => $titulo,
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'styles' => ['/plugins/toastr/toastr.min.css'],
            'scripts' => array_merge($scripts, ['/plugins/toastr/toastr.min.js']),
        ] + $extras);
    }

    /** Listagem (157.01). */
    public function index()
    {
        if ($negado = sem_permissao('157.01', 'financial/home')) {
            return $negado;
        }
        return $this->pagina('financial/card_advances/index', 'Antecipação de cartões', [
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
        ], [
            'situacoes' => self::SITUACOES,
            'periodos' => self::PERIODOS,
            'scripts_m' => ['/dist/js/financial/card_advances/index.js'],
        ]);
    }

    /** Nova antecipação (157.02). */
    public function create()
    {
        if ($negado = sem_permissao('157.02', self::ROTA)) {
            return $negado;
        }
        return $this->formulario(0);
    }

    /** Alterar uma antecipação em aberto (157.04); a API recusa a já efetuada. */
    public function edit($codigo = 0)
    {
        if ($negado = sem_permissao('157.04', self::ROTA)) {
            return $negado;
        }
        return $this->formulario((int) $codigo);
    }

    private function formulario(int $codigo)
    {
        return $this->pagina('financial/card_advances/form', $codigo ? "Alterar antecipação {$codigo}" : 'Nova antecipação de cartões', [], [
            'codigo' => $codigo,
            'scripts_m' => ['/dist/js/financial/card_advances/form.js'],
        ]);
    }

    /** Filtros da listagem lidos do GET (os mesmos nomes da API), só com valores válidos. */
    private function filtros(): array
    {
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $data = fn($c) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g($c)) ? $g($c) : '';
        $numero = fn($c) => ctype_digit($g($c)) ? $g($c) : '';
        $filtros = [
            'situacao' => array_key_exists($g('situacao'), self::SITUACOES) ? $g('situacao') : 'abertas',
            'texto' => mb_substr($g('texto'), 0, 100),
            'conta' => $numero('conta'),
            'cartao' => $numero('cartao'),
            'periodo' => array_key_exists($g('periodo'), self::PERIODOS) ? $g('periodo') : 'antecipacao',
            'inicial' => $data('inicial'),
            'final' => $data('final'),
        ];
        return array_filter($filtros, fn($v) => $v !== '');
    }

    /**
     * Exporta as antecipações com os filtros e a ordem da grid.
     * GET financial/card_advances/exportar/{csv|xlsx|pdf}?<filtros>&ordem=&direcao=&conta_texto=&cartao_texto=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = sem_permissao('157.07', self::ROTA)) {
            return $negado;
        }
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) ? $g('ordem') : 'codigo';
        $direcao = $g('direcao') === 'asc' ? 'asc' : 'desc';
        $filtros = $this->filtros();
        $dados = $this->consultarApi(array_merge($filtros, ['offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]])]));
        if (!is_object($dados)) {
            return $dados;
        }

        $exportacao = new Exportacao($this->curl);
        $titulo = 'Antecipação de cartões';
        $arquivo = 'antecipacao-cartoes-' . date('Ymd-Hi');
        $descricao = $this->descreverFiltros($filtros);

        if ($formato === 'pdf') {
            ini_set('memory_limit', '512M');
            if (count($dados->data) > self::LIMITE_PDF) {
                $descricao .= ' · PDF com as primeiras ' . number_format(self::LIMITE_PDF, 0, ',', '.') . ' de ' . number_format(count($dados->data), 0, ',', '.') . ' antecipações (use a planilha para todas)';
                $dados->data = array_slice($dados->data, 0, self::LIMITE_PDF);
            }
            $colunas = [
                ['titulo' => 'Cód.', 'largura' => '6%'], ['titulo' => 'Conta / cartão', 'largura' => '26%'], ['titulo' => 'Situação', 'largura' => '10%'],
                ['titulo' => 'Antecipação', 'largura' => '9%'], ['titulo' => 'Efetivação', 'largura' => '9%'], ['titulo' => 'Recebíveis', 'largura' => '8%', 'classe' => 'num direita'],
                ['titulo' => 'Bruto', 'largura' => '11%', 'classe' => 'num direita'], ['titulo' => 'Juros', 'largura' => '10%', 'classe' => 'num direita'],
                ['titulo' => 'Recebido', 'largura' => '11%', 'classe' => 'num direita'],
            ];
            $linhas = array_map(fn($r) => [
                $r->codigo,
                ['texto' => (string) $r->cartao_nome, 'sub' => $r->conta . ' - ' . $r->conta_nome],
                (string) $r->situacao_texto, self::data($r->antecipacao), self::data($r->efetivacao), (int) $r->quantidade,
                self::moeda($r->bruto), self::moeda($r->total_juros), self::moeda($r->recebido),
            ], $dados->data);
            $res = $dados->resumo;
            $linhas[] = ['', ['texto' => 'Total', 'sub' => number_format((int) $res->quantidade, 0, ',', '.') . ' antecipação(ões)'], '', '', '', '',
                self::moeda($res->bruto), self::moeda($res->juros), self::moeda($res->recebido)];
            return $exportacao->pdf($arquivo, $titulo, $colunas, $linhas, $descricao, 'landscape', ['total' => count($dados->data)]);
        }

        $linhas = [['Código', 'Situação', 'Conta', 'Cartão', 'Cadastro', 'Antecipação', 'Efetivação', 'Data final', 'Recebíveis', 'Bruto', 'Taxas do cartão',
            'Juros de antecipação', 'Tarifa/juros totais', 'Recebido', 'Centro de custo', 'Histórico']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->codigo, (string) $r->situacao_texto, $r->conta . ' - ' . $r->conta_nome, (string) $r->cartao_nome, self::data($r->cadastro),
                self::data($r->antecipacao), self::data($r->efetivacao), self::data($r->data_final), (int) $r->quantidade, (float) $r->bruto, (float) $r->valor_juros,
                (float) $r->valor_desmembramento, (float) $r->total_juros, (float) $r->recebido, $r->centro ? $r->centro . ' - ' . $r->centro_nome : '', (string) $r->historico];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, ['C', 'D', 'O', 'P'], 'C2');
    }

    /** GET /antecipacao_cartao/; devolve os dados ou a resposta de erro pronta para o navegador. */
    private function consultarApi(array $query)
    {
        $resposta = $this->curl->request('GET', 'antecipacao_cartao/', ['http_errors' => false, 'query' => $query]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())->setBody(strip_tags($dados->message ?? 'Filtro inválido.') . ' Volte, ajuste e tente de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar o arquivo das antecipações agora. Volte e tente novamente.');
        }
        return $dados;
    }

    private function descreverFiltros(array $f): string
    {
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $partes = ['Situação: ' . self::SITUACOES[$f['situacao']]];
        foreach (['conta' => 'Conta', 'cartao' => 'Cartão'] as $campo => $rotulo) {
            if (isset($f[$campo])) $partes[] = $rotulo . ': ' . ($g("{$campo}_texto") !== '' ? mb_substr($g("{$campo}_texto"), 0, 80) : $f[$campo]);
        }
        if (isset($f['inicial']) || isset($f['final'])) {
            $partes[] = self::PERIODOS[$f['periodo']] . ': ' . (isset($f['inicial']) ? self::data($f['inicial']) : 'início') . ' a ' . (isset($f['final']) ? self::data($f['final']) : 'hoje');
        }
        if (isset($f['texto'])) $partes[] = 'Busca: "' . $f['texto'] . '"';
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
}
