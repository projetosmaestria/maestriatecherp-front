<?php

namespace App\Controllers\Purchase;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Compras > Necessidade para produção (desktop _Shared/u_necessidadecompra.pas, "Necessidade de Compra para Produção",
 * só com o módulo PPCP). Dados os produtos a produzir, explode a engenharia em todos os níveis e mostra os subprodutos a
 * produzir e as matérias-primas a comprar, descontando o estoque real do setor; as matérias-primas marcadas viram uma
 * cotação de compra. O cálculo é da API (/necessidade_producao, que confere o módulo PPCP); esta tela tem a lista de
 * produtos, o resultado e a exportação em PDF (como o fr3 do desktop), Excel e CSV.
 */
class Production_purchase_needs extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Aba Compra > 060 - Necessidade de compra > Acessar
    private const PERMISSAO = '060.01';
    private const LIMITE_PRODUTOS = 100;

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Necessidade para produção',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    private function semPermissao()
    {
        if (has_permission(self::PERMISSAO)) {
            return null;
        }
        session()->setFlashdata('error_permissao', aviso_permissao(self::PERMISSAO));
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'purchase/production_purchase_needs') === false ? $anterior : base_url('modulos'));
    }

    public function index() {
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        $this->styles[] = '/plugins/select2/css/select2.min.css';
        $this->styles[] = '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css';
        array_unshift($this->scripts,
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
            '/plugins/select2/js/select2.full.min.js',
            '/plugins/select2/js/i18n/pt-BR.js'
        );
        $this->scripts_m[] = '/dist/js/purchase/production_purchase_needs/index.js';
        return $this->tela('purchase/production_purchase_needs/index');
    }

    /**
     * Exporta o cálculo: produtos a produzir, subprodutos e matérias-primas.
     * GET purchase/production_purchase_needs/exportar/{csv|xlsx|pdf}?setor=&descontar=S|N&produtos=codigo:quantidade,...
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao()) {
            return $negado;
        }

        $filtros = $this->filtrosDaTela();
        if ($filtros['produtos'] === '' || $filtros['setor'] === '') {
            return $this->response->setStatusCode(422)->setBody('Informe o setor e ao menos um produto a produzir com a quantidade.');
        }
        $dados = $this->calcular($filtros);
        if (!isset($dados->materias_primas)) {
            return $this->response->setStatusCode(502)
                ->setBody(strip_tags($dados->message ?? 'Não foi possível calcular a necessidade para produção agora. Volte e tente novamente.'));
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'necessidade-producao-' . date('Ymd-Hi');
        $descricao = $this->descreverFiltros($dados);
        if ($formato === 'pdf') {
            return $this->pdf($exportacao, $arquivo, $dados, $descricao);
        }

        $custos = !empty($dados->contexto->ver_custos);
        $descontar = !empty($dados->contexto->descontar);
        $cabecalho = array_merge(
            ['Tipo', 'Nível', 'Código', 'Identificação 1', 'Descrição', 'Unidade', 'Necessário'],
            $descontar ? ['Estoque real', 'Estoque usado'] : [],
            ['A produzir / comprar', 'Unidade de compra', 'Comprar na unidade de compra', 'Usado em'],
            $custos ? ['Último custo', 'Custo da compra'] : []
        );
        $linha = function ($i) use ($descontar, $custos) {
            return array_merge(
                [$i->tipo === 'subproduto' ? 'Subproduto' : 'Matéria-prima', (int) $i->nivel, (int) $i->produto, $i->identificacao_1 ?? '', $i->descricao ?? '', $i->unidade ?? '', (float) $i->necessario],
                $descontar ? [(float) $i->estoque, (float) $i->usado] : [],
                [(float) $i->quantidade, $i->compra->sigla ?? '', isset($i->compra) ? (float) $i->compra->quantidade : '', $this->origens($i)],
                $custos ? [(float) $i->ult_custo, $i->custo_total === null ? '' : (float) $i->custo_total] : []
            );
        };
        $subprodutos = [$cabecalho];
        foreach ($dados->subprodutos as $i) $subprodutos[] = $linha($i);
        $materias = [$cabecalho];
        foreach ($dados->materias_primas as $i) $materias[] = $linha($i);

        if ($formato === 'csv') {
            return $exportacao->csv($arquivo, array_merge($materias, array_slice($subprodutos, 1)));
        }
        $produtos = [['Código', 'Identificação 1', 'Descrição', 'Unidade', 'Produzir', 'Tem engenharia']];
        foreach ($dados->produtos as $p) {
            $produtos[] = [(int) $p->produto, $p->identificacao_1 ?? '', $p->descricao ?? '', $p->unidade ?? '', (float) $p->quantidade, empty($p->composto) ? 'Não' : 'Sim'];
        }
        // Identificação e unidades como texto no Excel (colunas 1-based)
        $texto = [4, 6, $descontar ? 11 : 9];
        return $exportacao->xlsxAbas($arquivo, 'Necessidade para produção', [
            'Matérias-primas' => ['linhas' => $materias, 'texto' => $texto, 'congelar' => 'F2'],
            'Subprodutos' => ['linhas' => $subprodutos, 'texto' => $texto, 'congelar' => 'F2'],
            'Produtos a produzir' => ['linhas' => $produtos, 'texto' => [2, 4], 'congelar' => 'D2'],
        ], $descricao);
    }

    /**
     * PDF como o fr3 do desktop ("NECESSIDADE DE COMPRA PARA PRODUÇÃO"): os produtos a produzir e a lista de
     * matérias-primas (código, produto, seu estoque, necessário, comprar), mais os subprodutos a produzir. Tabelas em
     * blocos de 50 linhas e sem aninhar (dompdf).
     */
    private function pdf(Exportacao $exportacao, string $arquivo, $dados, string $descricao)
    {
        $e = fn($t) => htmlspecialchars((string) $t, ENT_QUOTES, 'UTF-8');
        $q = fn($v) => self::quantidade($v);
        $r = fn($v) => number_format((float) $v, 2, ',', '.');
        $custos = !empty($dados->contexto->ver_custos);
        $descontar = !empty($dados->contexto->descontar);
        $nome = fn($i) => $e($i->descricao ?? '') . (!empty($i->identificacao_1) ? ' <small>' . $e($i->identificacao_1) . '</small>' : '')
            . (isset($i->ativo) && !$i->ativo ? ' <small>(inativo)</small>' : '');
        $blocos = function (string $titulo, string $cab, array $linhas) {
            if (!$linhas) {
                return '';
            }
            $html = '<h3>' . $titulo . '</h3>';
            foreach (array_chunk($linhas, 50) as $bloco) {
                $html .= '<table class="tabela"><thead>' . $cab . '</thead><tbody>' . implode('', $bloco) . '</tbody></table>';
            }
            return $html;
        };

        $linhasProdutos = array_map(fn($p) => '<tr><td>' . (int) $p->produto . '</td><td>' . $nome($p) . (empty($p->composto) ? ' <small>(sem engenharia)</small>' : '') . '</td>'
            . '<td>' . $e($p->unidade ?? '') . '</td><td class="num">' . $q($p->quantidade) . '</td></tr>', $dados->produtos);
        $corpo = $blocos('Produtos a produzir', '<tr><th style="width:9%">Código</th><th>Descrição</th><th style="width:6%">Un.</th><th class="num" style="width:12%">Produzir</th></tr>', $linhasProdutos);

        $cabItens = fn($rotulo) => '<tr><th style="width:8%">Código</th><th>Produto</th><th style="width:5%">Un.</th>'
            . ($descontar ? '<th class="num" style="width:11%">Seu estoque</th>' : '')
            . '<th class="num" style="width:11%">Necessário</th><th class="num" style="width:11%">' . $rotulo . '</th>'
            . ($custos && $rotulo === 'Comprar' ? '<th class="num" style="width:11%">Custo R$</th>' : '') . '</tr>';
        $linhaItem = fn($i, $compra) => '<tr><td>' . (int) $i->produto . '</td><td>' . $nome($i)
            . (!empty($i->compra) && $compra ? ' <small>= ' . $q($i->compra->quantidade) . ' ' . $e($i->compra->sigla) . '</small>' : '') . '</td>'
            . '<td>' . $e($i->unidade ?? '') . '</td>'
            . ($descontar ? '<td class="num' . ((float) $i->estoque < 0 ? ' neg' : '') . '">' . $q($i->estoque) . '</td>' : '')
            . '<td class="num">' . $q($i->necessario) . '</td><td class="num"><b>' . $q($i->quantidade) . '</b></td>'
            . ($custos && $compra ? '<td class="num">' . $r($i->custo_total) . '</td>' : '') . '</tr>';

        $corpo .= $blocos('Lista de matérias-primas necessárias', $cabItens('Comprar'), array_map(fn($i) => $linhaItem($i, true), $dados->materias_primas));
        $corpo .= $blocos('Subprodutos a produzir', $cabItens('Produzir'), array_map(fn($i) => $linhaItem($i, false), $dados->subprodutos));
        if (!$dados->materias_primas && !$dados->subprodutos) {
            $corpo .= '<p>Os produtos informados não têm engenharia (composição): não há o que comprar.</p>';
        }
        $t = $dados->totais;
        $corpo .= '<p class="num"><b>' . (int) $t->comprar . ' matéria(s)-prima(s) a comprar · ' . (int) $t->produzir . ' subproduto(s) a produzir</b>'
            . ($custos && $t->custo_total !== null ? ' · custo estimado da compra: R$ ' . $r($t->custo_total) : '') . '</p>';
        foreach ($dados->avisos ?? [] as $aviso) {
            $corpo .= '<p><small>' . $e($aviso) . '</small></p>';
        }
        $corpo .= '<p><small>Quantidades na unidade base de cada produto, com a perda da engenharia. Necessário = soma do que todos os produtos acima pedem.'
            . ($descontar ? ' O estoque real positivo do setor é descontado uma vez de cada item.' : '') . '</small></p>';
        $estilos = 'h3{font-size:10px;margin:8px 0 3px;color:#375265;text-transform:uppercase}'
            . '.tabela{width:100%;border-collapse:collapse;font-size:8px;margin-bottom:6px}'
            . '.tabela th{background:#eef2f6;text-align:left;padding:3px;border:1px solid #d8dee6}'
            . '.tabela td{border-bottom:1px solid #e5e7eb;padding:3px;vertical-align:top}.num{text-align:right}.tabela th.num{text-align:right}'
            . '.tabela small{color:#6b7280}.neg{color:#b91c1c}';
        return $exportacao->pdf($arquivo, 'Necessidade de compra para produção', [], [], $descricao, 'portrait',
            ['corpo' => $corpo, 'estilos' => $estilos, 'total' => count($dados->materias_primas)]);
    }

    /** Filtros da URL, validados: setor, descontar e a lista "codigo:quantidade" (até 100 produtos). */
    private function filtrosDaTela(): array
    {
        $g = fn($nome) => trim((string) $this->request->getGet($nome));
        $produtos = array_filter(explode(',', $g('produtos')), fn($p) => preg_match('/^\d+:\d+(\.\d+)?$/', trim($p)));
        return [
            'setor' => ctype_digit($g('setor')) ? $g('setor') : '',
            'descontar' => strtoupper($g('descontar')) === 'N' ? 'N' : 'S',
            'produtos' => implode(',', array_slice(array_map('trim', $produtos), 0, self::LIMITE_PRODUTOS)),
        ];
    }

    private function calcular(array $filtros)
    {
        $resposta = $this->curl->request('GET', 'necessidade_producao/', ['http_errors' => false, 'timeout' => 300, 'query' => $filtros]);
        $corpo = json_decode((string) $resposta->getBody());
        return $resposta->getStatusCode() === 200 ? $corpo : (object) ['message' => $corpo->message ?? null];
    }

    /** "Usado em" de um item: os produtos acima dele, com a quantidade que cada um pede. */
    private function origens($item): string
    {
        return implode('; ', array_map(fn($o) => (int) $o->produto . ' - ' . ($o->descricao ?? '') . ' (' . self::quantidade($o->quantidade) . ')', $item->origens ?? []));
    }

    private function descreverFiltros($dados): string
    {
        $s = $dados->contexto->setor ?? null;
        $partes = [];
        if ($s) {
            $partes[] = 'Setor: ' . (int) $s->codigo . ' - ' . ($s->nome ?? '') . (($s->empresa ?? '') !== '' ? ' (' . $s->empresa . ')' : '');
        }
        $partes[] = !empty($dados->contexto->descontar) ? 'Descontando o estoque real do setor' : 'Sem descontar o estoque';
        $partes[] = count($dados->produtos) . ' produto(s) a produzir';
        return implode(' · ', $partes);
    }

    private static function quantidade($valor): string
    {
        $v = (float) $valor;
        $casas = strlen(rtrim(substr(strrchr(number_format($v, 4, '.', ''), '.'), 1), '0'));
        return number_format($v, $casas, ',', '.');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
