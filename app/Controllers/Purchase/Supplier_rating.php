<?php

namespace App\Controllers\Purchase;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Compras > Avaliação de fornecedores (IQF): painel com a nota de 0 a 100 e a classe A/B/C/D de cada fornecedor no
 * mês e na categoria de compra escolhidos, calculadas pela API (/avaliacao_fornecedor, contrato em
 * api/docs/avaliacao_fornecedores.md). Este controller monta a página e a exportação; a listagem, a prévia e o
 * recálculo são feitos pelo JS na API, que confere as permissões de novo.
 */
class Supplier_rating extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Aba Venda e Faturamento > Compra > 1029 - Avaliação de fornecedores
    private const PERMISSAO_CONSULTAR = '1029.01';
    private const PERMISSAO_RELATORIOS = '1029.02';
    private const TELA = 'purchase/supplier_rating';

    private const ORDENACOES = ['fornecedor', 'classe', 'iqf', 'tendencia', 'otd', 'otif', 'recebimentos', 'nota_qualidade', 'nota_prazo',
        'nota_preco', 'nota_atendimento', 'nota_conformidade', 'atraso_medio', 'aceitacao', 'eliminatorio', 'homologacao', 'fornecedor_cidade', 'calculado_em'];
    public const CLASSES = ['A' => 'A — preferencial', 'B' => 'B — aprovado', 'C' => 'C — com restrição', 'D' => 'D — bloqueado ou em reavaliação', 'O' => 'Em observação'];
    public const CORES = ['A' => '#1e8e3e', 'B' => '#06918b', 'C' => '#b8860b', 'D' => '#c62828', 'O' => '#6c757d'];

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css', '/dist/css/avaliacao_fornecedores.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];

        $this->context = [
            'pagetitle' => 'Avaliação de fornecedores',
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
            return redirect()->to(base_url(self::TELA));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, self::TELA) === false ? $anterior : base_url('purchase/home'));
    }

    public function index() {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }

        $this->styles[] = '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css';
        // Filtro avançado: escolha de campos e valores com busca (select2)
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
        $this->scripts_m[] = '/dist/js/purchase/supplier_rating/index.js';

        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('purchase/supplier_rating/index', $this->context);
    }

    /**
     * Exporta o painel com os mesmos filtros e ordem da grid (todos os fornecedores, sem paginar).
     * GET purchase/supplier_rating/exportar/{csv|xlsx|pdf}?periodo=&categoria=&categoria_nome=&texto=&classe=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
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

        $filtros = $this->lerFiltros();
        $colunas = preg_match('/^[a-z0-9_,]+$/', (string) $this->request->getGet('colunas')) ? (string) $this->request->getGet('colunas') : '';
        $ordem = (string) $this->request->getGet('ordem');
        // Sem ordem escolhida na grid vale a da API: classe (A primeiro) e o maior IQF
        $ordem = in_array($ordem, self::ORDENACOES, true) ? $ordem : '';
        $direcao = $this->request->getGet('direcao') === 'desc' ? 'desc' : 'asc';

        $resposta = $this->curl->request('GET', 'avaliacao_fornecedor', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_filter([
                'texto' => $filtros['texto'], 'classe' => $filtros['classe'], 'avancado' => $filtros['avancado'], 'colunas' => $colunas,
                'ordem' => $ordem !== '' ? json_encode([['campo' => $ordem, 'ordem' => $direcao]]) : '',
            ], fn($v) => $v !== '') + [
                'periodo' => $filtros['periodo'],
                'categoria' => $filtros['categoria'],
                'offset' => 0,
                'limit' => -1,
            ],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() === 403) {
            session()->setFlashdata('error_permissao', $dados->message ?? aviso_permissao(self::PERMISSAO_RELATORIOS));
            return redirect()->to(base_url(self::TELA));
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação da avaliação de fornecedores agora. Volte e tente novamente.');
        }
        if (isset($dados->ativa) && !$dados->ativa) {
            return $this->response->setStatusCode(409)
                ->setBody('A avaliação de fornecedores está desligada (Parâmetros > Parâmetros do sistema > Compras: avaliação de fornecedores).');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'avaliacao-fornecedores-' . $filtros['periodo'] . '-' . date('Ymd-Hi');
        $titulo = 'Avaliação de fornecedores';
        $descricao = $this->descreverFiltros($filtros);

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Fornecedor', 'largura' => '26%'],
                ['titulo' => 'Classe', 'largura' => '10%'],
                ['titulo' => 'IQF', 'largura' => '6%', 'classe' => 'num direita'],
                ['titulo' => 'Variação', 'largura' => '7%', 'classe' => 'num direita'],
                ['titulo' => 'No prazo (OTD)', 'largura' => '8%', 'classe' => 'num direita'],
                ['titulo' => 'OTIF', 'largura' => '6%', 'classe' => 'num direita'],
                ['titulo' => 'Qualidade', 'largura' => '7%', 'classe' => 'num direita'],
                ['titulo' => 'Prazo', 'largura' => '6%', 'classe' => 'num direita'],
                ['titulo' => 'Preço', 'largura' => '6%', 'classe' => 'num direita'],
                ['titulo' => 'Atend.', 'largura' => '6%', 'classe' => 'num direita'],
                ['titulo' => 'Conform.', 'largura' => '6%', 'classe' => 'num direita'],
                ['titulo' => 'Receb.', 'largura' => '6%', 'classe' => 'num direita'],
            ];
            $linhas = array_map(fn($r) => [
                ['texto' => self::nome($r), 'sub' => trim(implode(' · ', array_filter([(string) $r->fornecedor_documento, (string) $r->fornecedor_cidade_uf])))],
                $r->classe !== '' ? ['texto' => $r->classe === 'O' ? 'Em observação' : $r->classe, 'cor' => self::CORES[$r->classe] ?? '#6c757d'] : '—',
                self::numero($r->iqf, 1), self::variacao($r->tendencia), self::percentual($r->otd), self::percentual($r->otif),
                self::numero($r->nota_qualidade, 1), self::numero($r->nota_prazo, 1), self::numero($r->nota_preco, 1),
                self::numero($r->nota_atendimento, 1), self::numero($r->nota_conformidade, 1), (int) $r->recebimentos,
            ], $dados->data);
            $descricao .= ' · Classes: A preferencial, B aprovado, C com restrição, D bloqueado ou em reavaliação; em observação = poucos recebimentos, nota provisória';
            return $exportacao->pdf($arquivo, $titulo, $colunasPdf, $linhas, $descricao, 'landscape');
        }

        $numero = fn($campo) => fn($r) => isset($r->$campo) && $r->$campo !== null && $r->$campo !== '' ? (float) $r->$campo : '';
        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('avaliacao_fornecedor', explode(',', $colunas), $dados->data, $colunasTexto, [
                'fornecedor' => fn($c) => [['Cód. fornecedor', fn($r) => (int) $r->fornecedor, false], [$c->rotulo, fn($r) => self::nome($r), false],
                    ['Razão social', fn($r) => (string) $r->fornecedor_razao, false]],
                'classe'     => fn($c) => [[$c->rotulo, fn($r) => self::CLASSES[$r->classe] ?? '', false]],
                'nota'       => fn($c) => [[$c->rotulo, $numero($c->dado), false]],
                'percentual' => fn($c) => [[substr($c->rotulo, -1) === ')' ? substr($c->rotulo, 0, -1) . ', %)' : $c->rotulo . ' (%)', $numero($c->dado), false]],
                'tendencia'  => fn($c) => [[$c->rotulo . ' do IQF', $numero($c->dado), false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, $colunasTexto, 'C2');
            }
        }

        $linhas = [['Cód. fornecedor', 'Fornecedor', 'Razão social', 'CNPJ/CPF', 'Cidade/UF', 'Classe', 'IQF', 'Variação do IQF', 'No prazo (OTD %)', 'OTIF (%)',
            'Atraso médio (dias)', 'Aceitação (%)', 'Qualidade', 'Prazo / OTIF', 'Preço', 'Atendimento', 'Conformidade', 'Recebimentos', 'Eliminatório',
            'Homologação', 'Calculado em']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->fornecedor, self::nome($r), (string) $r->fornecedor_razao, (string) $r->fornecedor_documento, (string) $r->fornecedor_cidade_uf,
                self::CLASSES[$r->classe] ?? '', $numero('iqf')($r), $numero('tendencia')($r), $numero('otd')($r), $numero('otif')($r),
                $numero('atraso_medio')($r), $numero('aceitacao')($r), $numero('nota_qualidade')($r), $numero('nota_prazo')($r), $numero('nota_preco')($r),
                $numero('nota_atendimento')($r), $numero('nota_conformidade')($r), (int) $r->recebimentos, (string) $r->eliminatorio,
                (string) $r->homologacao_rotulo, (string) $r->calculado_em];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, [4], 'C2');
    }

    /**
     * Scorecard do fornecedor em PDF (etapa 5): IQF e classe do mês, "como foi calculado" por critério, indicadores,
     * evolução de 12 meses, recebimentos, ocorrências e homologação — para enviar ao fornecedor ou levar à reunião.
     * GET purchase/supplier_rating/scorecard/{fornecedor}?periodo=AAAA-MM (1029.02; a API confere de novo).
     */
    public function scorecard($fornecedor = null)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_RELATORIOS)) {
            return $negado;
        }
        $codigo = (int) $fornecedor;
        if ($codigo <= 0) {
            throw PageNotFoundException::forPageNotFound();
        }
        $periodo = (string) $this->request->getGet('periodo');
        $periodo = preg_match('/^\d{4}-(0[1-9]|1[0-2])$/', $periodo) ? $periodo : date('Y-m');

        $get = function (string $url, array $query = []) {
            $r = $this->curl->request('GET', $url, ['http_errors' => false, 'timeout' => 60, 'query' => $query]);
            return [$r->getStatusCode(), json_decode((string) $r->getBody())];
        };
        [$status, $resumo] = $get('avaliacao_fornecedor/' . $codigo . '/resumo', ['periodo' => $periodo]);
        if ($status === 403) {
            session()->setFlashdata('error_permissao', $resumo->message ?? aviso_permissao(self::PERMISSAO_CONSULTAR));
            return redirect()->to(base_url(self::TELA));
        }
        if ($status === 404) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($status !== 200 || !isset($resumo->fornecedor)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar o scorecard agora. Volte e tente novamente.');
        }
        [, $receb] = $get('avaliacao_fornecedor/' . $codigo . '/recebimentos');
        [$stOc, $ocorr] = $get('fornecedor_ocorrencia', ['fornecedor' => $codigo, 'limit' => 20, 'offset' => 0]);
        [$stHom, $homolog] = $get('fornecedor_homologacao/' . $codigo);

        $janela = $resumo->geral->detalhe->janela ?? null;
        $recebimentos = array_values(array_filter($receb->data ?? [], function ($x) use ($janela) {
            return !$janela || ((string) $x->entrega >= (string) $janela->inicio && (string) $x->entrega <= (string) $janela->fim);
        }));

        [$ano, $mes] = array_map('intval', explode('-', $periodo));
        $corpo = view('purchase/supplier_rating/scorecard_pdf', [
            'r'            => $resumo,
            'mes'          => self::MESES[$mes] . ' de ' . $ano,
            'recebimentos' => array_slice($recebimentos, 0, 25),
            'totalReceb'   => count($recebimentos),
            'ocorrencias'  => $stOc === 200 ? ($ocorr->data ?? []) : null,
            'homologacao'  => $stHom === 200 ? $homolog : null,
            'cores'        => self::CORES,
            'classes'      => self::CLASSES,
        ]);
        $nome = self::nome((object) ['fornecedor_nome' => $resumo->fornecedor->nome ?? '', 'fornecedor' => $codigo]);
        $exportacao = new Exportacao($this->curl);
        $arquivo = 'scorecard-' . preg_replace('/[^a-z0-9]+/', '-', strtolower(iconv('UTF-8', 'ASCII//TRANSLIT', $nome) ?: 'fornecedor')) . '-' . $periodo;
        return $exportacao->pdf($arquivo, 'Scorecard do fornecedor', [], [], $nome . ' · ' . self::MESES[$mes] . ' de ' . $ano, 'portrait', [
            'corpo' => $corpo,
            'estilos' => '.sc-bloco{margin:0 0 10px;page-break-inside:avoid} .sc-bloco h3{font-size:11px;margin:8px 0 4px;color:#1e1d3f;border-bottom:1px solid #d5dde5;padding-bottom:2px}
                .sc-topo td{vertical-align:top} .sc-iqf{font-size:26px;font-weight:bold;color:#16283a} .sc-selo{display:inline-block;padding:3px 8px;border-radius:8px;color:#fff;font-weight:bold}
                .sc-tab{width:100%;border-collapse:collapse;font-size:8.5px} .sc-tab th{background:#eef2f5;text-align:left;padding:3px} .sc-tab td{border-bottom:1px solid #e6ecf2;padding:3px}
                .sc-num{text-align:right} .sc-muted{color:#6b7c8c} .sc-alerta{background:#fdecea;color:#8a1c12;padding:4px 6px;border-radius:4px;margin:4px 0}
                .sc-barra{display:inline-block;height:7px;background:#1e1d3f} .sc-fundo{display:inline-block;width:60px;height:7px;background:#e6ecf2}',
            'total' => 1,
        ]);
    }

    /** Filtros da listagem vindos na URL (exportação). */
    private function lerFiltros(): array
    {
        $periodo = (string) $this->request->getGet('periodo');
        $classes = array_values(array_filter(explode(',', strtoupper((string) $this->request->getGet('classe'))), fn($c) => isset(self::CLASSES[$c])));
        return [
            'periodo'        => preg_match('/^\d{4}-(0[1-9]|1[0-2])$/', $periodo) ? $periodo : date('Y-m'),
            'categoria'      => (string) max(0, (int) $this->request->getGet('categoria')),
            'categoria_nome' => trim((string) $this->request->getGet('categoria_nome')),
            'texto'          => trim((string) $this->request->getGet('texto')),
            'classe'         => implode(',', $classes),
            'avancado'       => trim((string) $this->request->getGet('avancado')),
            'avancado_texto' => trim((string) $this->request->getGet('avancado_texto')),
        ];
    }

    private const MESES = [1 => 'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

    private function descreverFiltros(array $filtros): string
    {
        [$ano, $mes] = array_map('intval', explode('-', $filtros['periodo']));
        $partes = ['Mês: ' . self::MESES[$mes] . ' de ' . $ano];
        $partes[] = 'Categoria: ' . ($filtros['categoria'] === '0' ? 'Geral (todas)' : ($filtros['categoria_nome'] !== '' ? mb_strimwidth($filtros['categoria_nome'], 0, 60, '…') : $filtros['categoria']));
        if ($filtros['texto'] !== '') {
            $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        }
        if ($filtros['classe'] !== '') {
            $partes[] = 'Classe: ' . implode(', ', array_map(fn($c) => self::CLASSES[$c], explode(',', $filtros['classe'])));
        }
        if ($filtros['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($filtros['avancado_texto'] !== '' ? $filtros['avancado_texto'] : 'sim', 0, 400, '…');
        }
        return implode(' · ', $partes);
    }

    private static function nome($r): string
    {
        $nome = trim((string) ($r->fornecedor_nome ?? ''));
        return $nome !== '' ? $nome : 'Fornecedor ' . ($r->fornecedor ?? '');
    }

    private static function numero($v, int $casas = 1): string
    {
        return $v === null || $v === '' ? '—' : number_format((float) $v, $casas, ',', '.');
    }

    private static function percentual($v): string
    {
        return $v === null || $v === '' ? '—' : number_format((float) $v, 1, ',', '.') . '%';
    }

    private static function variacao($v): string
    {
        if ($v === null || $v === '') {
            return '—';
        }
        $v = round((float) $v, 1);
        return ($v > 0 ? '▲ +' : ($v < 0 ? '▼ ' : '')) . number_format($v, 1, ',', '.');
    }
}
