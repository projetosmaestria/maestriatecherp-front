<?php

namespace App\Controllers\Purchase;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Compras / Estoque > Custos e Preços > Tabelas de preços (cadastro do desktop TabPrecos/CadTabPrecos).
 * Os dados vêm da API /tabela_preco_cadastro; as vendas continuam usando /tabela_precos.
 */
class Price_tables extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Cadastros > Produtos > 024 - Tabelas de preços
    private const PERMISSAO_CONSULTAR = '024.01';
    private const PERMISSAO_NOVO = '024.02';
    private const PERMISSAO_ALTERAR = '024.03';
    private const PERMISSAO_EXCLUIR = '024.04';
    private const PERMISSAO_RELATORIOS = '024.05';

    public const AJUSTES_CUSTO = ['L' => 'Lucro bruto', 'P' => 'Preços de venda'];
    public const AJUSTES_DESC = ['P' => 'Percentual', 'V' => 'Valor'];
    private const ORDENACOES = ['codigo', 'descricao', 'data_cadastro', 'tabela_base', 'produtos', 'clientes', 'vendedores', 'dependentes', 'codigo_externo', 'site'];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Tabelas de preços',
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
            return redirect()->to(base_url('purchase/price_tables'));
        }
        $anterior = previous_url();
        return redirect()->to($anterior && strpos($anterior, 'purchase/price_tables') === false ? $anterior : base_url('modulos'));
    }

    // Só o que muda o comportamento da tela; os demais botões ficam visíveis e avisam no clique (bloqueio_permissao)
    private function permissoesTela(): array
    {
        return ['pode_excluir' => has_permission(self::PERMISSAO_EXCLUIR)];
    }

    public function index()
    {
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
        $this->scripts_m[] = '/dist/js/purchase/price_tables/index.js';
        $this->context['permissoes'] = $this->permissoesTela();
        return $this->tela('purchase/price_tables/index');
    }

    public function create()
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/purchase/price_tables/create.js';
        return $this->formulario();
    }

    public function edit($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/purchase/price_tables/edit.js';
        $this->context['id'] = $id;
        return $this->formulario();
    }

    public function view($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/purchase/price_tables/view.js';
        $this->context['id'] = $id;
        return $this->formulario();
    }

    private function formulario()
    {
        $this->context['ajustes_custo'] = self::AJUSTES_CUSTO;
        $this->context['ajustes_desc'] = self::AJUSTES_DESC;
        $this->context['permissoes'] = $this->permissoesTela();
        return $this->tela('purchase/price_tables/form');
    }

    /**
     * Exporta as tabelas com os mesmos filtros e ordem da listagem.
     * GET purchase/price_tables/exportar/{csv|xlsx|pdf}?texto=&ativo=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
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

        $ativo = in_array($this->request->getGet('ativo'), ['S', 'N'], true) ? (string) $this->request->getGet('ativo') : '';
        $filtros = [
            'texto' => trim((string) $this->request->getGet('texto')),
            'avancado' => trim((string) $this->request->getGet('avancado')),
            'avancado_texto' => trim((string) $this->request->getGet('avancado_texto')),
        ];
        $colunas = preg_match('/^[a-z_,]+$/', (string) $this->request->getGet('colunas')) ? (string) $this->request->getGet('colunas') : '';
        $ordem = (string) $this->request->getGet('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'descricao';
        $direcao = $this->request->getGet('direcao') === 'desc' ? 'desc' : 'asc';

        $resposta = $this->curl->request('GET', 'tabela_preco_cadastro/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_filter(['avancado' => $filtros['avancado'], 'colunas' => $colunas], fn($v) => $v !== '') + [
                'texto' => $filtros['texto'],
                'ativo' => $ativo,
                'offset' => 0,
                'limit' => -1,
                'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação das tabelas de preços agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'tabelas-de-precos-' . date('Ymd-Hi');
        $partes = [];
        if ($ativo !== '') {
            $partes[] = $ativo === 'S' ? 'Só ativas' : 'Só inativas';
        }
        if ($filtros['texto'] !== '') {
            $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        }
        if ($filtros['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($filtros['avancado_texto'] !== '' ? $filtros['avancado_texto'] : 'sim', 0, 400, '…');
        }
        $descricaoFiltros = $partes ? implode(' · ', $partes) : 'Todas as tabelas de preços';

        $selos = function ($t) {
            $s = [];
            if ($t->padrao === 'S') $s[] = 'Padrão';
            if ($t->consulta1 === 'S') $s[] = 'Consulta 1';
            if ($t->consulta2 === 'S') $s[] = 'Consulta 2';
            if ($t->ativo === 'N') $s[] = 'Inativa';
            return implode(', ', $s);
        };
        $reajuste = fn($t) => $t->tabela_base_id
            ? ($t->tipo_reajuste === 'VALOR' ? 'R$ ' . number_format((float) $t->reajuste, 2, ',', '.') : number_format((float) $t->reajuste, 3, ',', '.') . '%')
            : '';
        $data = fn($d) => $d ? implode('/', array_reverse(explode('-', substr($d, 0, 10)))) : '';

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Tabela de preços', 'largura' => '30%'],
                ['titulo' => 'Tabela base', 'largura' => '22%'],
                ['titulo' => 'Ajustes', 'largura' => '16%'],
                ['titulo' => 'Produtos', 'largura' => '9%', 'classe' => 'num'],
                ['titulo' => 'Clientes', 'largura' => '8%', 'classe' => 'num'],
                ['titulo' => 'Colab.', 'largura' => '7%', 'classe' => 'num'],
                ['titulo' => 'Cadastro', 'largura' => '8%', 'classe' => 'num'],
            ];
            $linhas = array_map(fn($t) => [
                ['texto' => $t->descricao, 'sub' => trim('Cód. ' . $t->codigo . ($selos($t) ? ' · ' . $selos($t) : ''))],
                $t->tabela_base ? ['texto' => $t->tabela_base, 'sub' => 'Reajuste ' . $reajuste($t)] : '—',
                ['texto' => self::AJUSTES_CUSTO[$t->ajuste_custo] ?? '', 'sub' => 'Desconto em ' . mb_strtolower(self::AJUSTES_DESC[$t->ajuste_desc] ?? '')],
                number_format((int) $t->produtos, 0, ',', '.'),
                number_format((int) $t->clientes, 0, ',', '.'),
                number_format((int) $t->vendedores, 0, ',', '.'),
                $data($t->data_cadastro) ?: '—',
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de tabelas de preços', $colunasPdf, $linhas, $descricaoFiltros, 'landscape');
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('tabelas_preco', explode(',', $colunas), $dados->data, $colunasTexto, [
                'tabela' => fn($c) => [[$c->rotulo, fn($t) => (string) $t->descricao, false], ['Situação', $selos, false]],
                'base' => fn($c) => [[$c->rotulo, fn($t) => (string) ($t->tabela_base ?? ''), false], ['Reajuste sobre a base', $reajuste, false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Tabelas de preços', $linhas, $descricaoFiltros, $colunasTexto, 'B2');
            }
        }

        $linhas = [['Código', 'Descrição', 'Situação', 'Código externo', 'Usada no site', 'Ajuste pelo custo', 'Desconto máximo em', 'Tabela base',
            'Reajuste sobre a base', 'Produtos com preço', 'Clientes', 'Colaboradores', 'Tabelas dependentes', 'Data de cadastro']];
        foreach ($dados->data as $t) {
            $linhas[] = [
                $t->codigo, $t->descricao, $selos($t), $t->codigo_externo, $t->site === 'S' ? 'Sim' : 'Não',
                self::AJUSTES_CUSTO[$t->ajuste_custo] ?? '', self::AJUSTES_DESC[$t->ajuste_desc] ?? '', $t->tabela_base ?? '', $reajuste($t),
                (int) $t->produtos, (int) $t->clientes, (int) $t->vendedores, (int) $t->dependentes, $data($t->data_cadastro),
            ];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Tabelas de preços', $linhas, $descricaoFiltros, [4], 'C2');
    }

    private function tela(string $view)
    {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
