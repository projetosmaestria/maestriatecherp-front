<?php

namespace App\Controllers\Financial;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

class Financial_plan extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Cadastros > Colaboradores > Configurar Permissões > Aba Financeiro > Cadastros > 064 - Plano financeiro
    // (o grupo não tem Excluir; no desktop a exclusão não confere permissão: aqui a remoção exige Alterar, como na API)
    private const PERMISSAO_CONSULTAR = '064.01';
    private const PERMISSAO_NOVO = '064.02';
    private const PERMISSAO_ALTERAR = '064.03';
    private const PERMISSAO_RELATORIOS = '064.04';
    private const PERMISSAO_EXCLUIR = '064.06';

    private const SITUACOES = ['S' => 'Ativos', 'N' => 'Inativos'];
    private const TIPOS = ['T' => 'Titular', 'O' => 'Operacional'];
    private const TIPOS_CONTA = ['A' => 'Ativo', 'P' => 'Passivo', 'R' => 'Resultado'];
    private const RECEITA_DESPESA = ['R' => 'Receita', 'D' => 'Despesa'];

    public function __construct() {
        $this->styles = [
            '/plugins/toastr/toastr.min.css'
        ];

        $this->scripts = [
            '/plugins/toastr/toastr.min.js'
        ];

        $this->context = [
            'pagetitle' => "Plano financeiro",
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
            return redirect()->to(base_url('financial/financial_plan'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'financial/financial_plan') === false ? $anterior : base_url('financial/home'));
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
        $this->scripts_m[] = '/dist/js/financial/financial_plan/index.js';
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR);
        return $this->tela('financial/financial_plan/index');
    }

    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/financial/financial_plan/create.js';
        return $this->tela('financial/financial_plan/form');
    }

    public function edit($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/financial/financial_plan/edit.js';
        $this->context['id'] = $id;
        return $this->tela('financial/financial_plan/form');
    }

    public function view($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/financial/financial_plan/view.js';
        $this->context['id'] = $id;
        return $this->tela('financial/financial_plan/form');
    }

    /**
     * Exporta os planos com os mesmos filtros da listagem (rápidos e avançado), sempre na ordem pai -> filho (código contábil).
     * Planilha e CSV seguem as colunas escolhidas na lista; o PDF mantém o layout do relatório.
     * GET financial/financial_plan/exportar/{csv|xlsx|pdf}?texto=&tipo=&tipo_conta=&ativo=&avancado=&avancado_texto=&colunas=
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

        $g = fn($nome) => trim((string) $this->request->getGet($nome));
        $opcao = fn(string $nome, array $validos) => array_key_exists($g($nome), $validos) ? $g($nome) : '';
        $filtros = [
            'texto'      => $g('texto'),
            'tipo'       => $opcao('tipo', self::TIPOS),
            'tipo_conta' => $opcao('tipo_conta', self::TIPOS_CONTA),
            'ativo'      => $opcao('ativo', self::SITUACOES),
        ];
        // Colunas da lista do usuário (a API confere pelo catálogo)
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';

        // A busca por texto é aplicada aqui, igual à tela (início do código ou parte da descrição, sem acento)
        $resposta = $this->curl->request('GET', 'plano_financeiro/', [
            'http_errors' => false,
            'query' => array_filter(array_diff_key($filtros, ['texto' => '']) + ['avancado' => $g('avancado'), 'colunas' => $colunas], fn($v) => $v !== '') + [
                'offset' => 0,
                'limit'  => -1,
                'ordem'  => json_encode([['campo' => 'cod_contabil', 'ordem' => 'asc']]),
            ],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        // Filtro avançado inválido: a API explica o problema
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação do plano financeiro agora. Volte e tente novamente.');
        }

        // A API ordena o código como texto; aqui a ordem é por segmento (01.02 antes de 01.10)
        $planos = $dados->data;
        if ($filtros['texto'] !== '') {
            $termo = $this->semAcento($filtros['texto']);
            $planos = array_values(array_filter($planos, fn($p) =>
                strpos((string) $p->cod_contabil, $filtros['texto']) === 0
                || strpos($this->semAcento((string) $p->nome), $termo) !== false
                || (string) $p->codigo === $filtros['texto']
            ));
        }
        usort($planos, fn($a, $b) => strnatcmp(trim((string) $a->cod_contabil), trim((string) $b->cod_contabil)));

        $descricao = [];
        if ($filtros['texto'] !== '') $descricao[] = 'Busca: "' . $filtros['texto'] . '"';
        if ($filtros['tipo'] !== '') $descricao[] = 'Tipo: ' . self::TIPOS[$filtros['tipo']];
        if ($filtros['tipo_conta'] !== '') $descricao[] = 'Tipo de conta: ' . self::TIPOS_CONTA[$filtros['tipo_conta']];
        $descricao[] = 'Situação: ' . (self::SITUACOES[$filtros['ativo']] ?? 'Todos');
        if ($g('avancado') !== '') {
            $descricao[] = 'Filtro avançado: ' . mb_strimwidth($g('avancado_texto') !== '' ? $g('avancado_texto') : 'sim', 0, 400, '…');
        }
        $descricaoFiltros = implode(' · ', $descricao);

        $nivel = fn($p) => substr_count(trim((string) $p->cod_contabil), '.') + 1;
        $receitaDespesa = fn($p) => self::RECEITA_DESPESA[$p->receita_despesa ?? ''] ?? '';
        $situacao = fn($p) => ($p->ativo ?? 'S') === 'N' ? 'Inativo' : 'Ativo';
        $linha = fn($p) => [
            trim((string) $p->cod_contabil),
            trim((string) $p->nome),
            $nivel($p),
            self::TIPOS[$p->tipo] ?? $p->tipo,
            self::TIPOS_CONTA[$p->tipo_conta] ?? $p->tipo_conta,
            $receitaDespesa($p),
            $situacao($p),
        ];

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'plano-financeiro-' . date('Ymd-Hi');

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Código', 'largura' => '15%', 'classe' => 'num'],
                ['titulo' => 'Descrição', 'largura' => '37%'],
                ['titulo' => 'Nível', 'largura' => '6%', 'classe' => 'num'],
                ['titulo' => 'Tipo', 'largura' => '11%'],
                ['titulo' => 'Tipo de conta', 'largura' => '11%'],
                ['titulo' => 'Rec./Desp.', 'largura' => '10%'],
                ['titulo' => 'Situação', 'largura' => '10%'],
            ];
            return $exportacao->pdf($arquivo, 'Plano financeiro', $colunasPdf, array_map($linha, $planos), $descricaoFiltros, 'landscape');
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na lista
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('planos_financeiros', explode(',', $colunas), $planos, $colunasTexto, [
                'codigo_plano'    => fn($c) => [['Código', fn($p) => trim((string) $p->cod_contabil), true]],
                'plano'           => fn($c) => [['Descrição', fn($p) => trim((string) $p->nome), false]],
                'natureza'        => fn($c) => [['Tipo de conta', fn($p) => self::TIPOS_CONTA[$p->tipo_conta] ?? $p->tipo_conta, false], ['Receita/despesa', $receitaDespesa, false]],
                'situacao'        => fn($c) => [['Situação', $situacao, false]],
                'tipo_plano'      => fn($c) => [['Tipo', fn($p) => self::TIPOS[$p->tipo] ?? $p->tipo, false]],
                'receita_despesa' => fn($c) => [['Receita/despesa', $receitaDespesa, false]],
                'plano_contas'    => fn($c) => [['Plano de contas', fn($p) => ($p->plano_contas ?? 'P') === 'A' ? 'Alternativo' : 'Padrão', false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Plano financeiro', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        $linhas = [['Código', 'Descrição', 'Nível', 'Tipo', 'Tipo de conta', 'Receita/Despesa', 'Situação']];
        foreach ($planos as $p) {
            $linhas[] = $linha($p);
        }

        // Código como texto (ex.: 01.01.001) para a planilha não converter em número
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Plano financeiro', $linhas, $descricaoFiltros, [1], 'C2');
    }

    private function semAcento(string $texto): string
    {
        $texto = mb_strtolower(trim($texto), 'UTF-8');
        return strtr($texto, [
            'á' => 'a', 'à' => 'a', 'â' => 'a', 'ã' => 'a', 'ä' => 'a', 'é' => 'e', 'è' => 'e', 'ê' => 'e', 'ë' => 'e',
            'í' => 'i', 'ì' => 'i', 'î' => 'i', 'ï' => 'i', 'ó' => 'o', 'ò' => 'o', 'ô' => 'o', 'õ' => 'o', 'ö' => 'o',
            'ú' => 'u', 'ù' => 'u', 'û' => 'u', 'ü' => 'u', 'ç' => 'c',
        ]);
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }

}
