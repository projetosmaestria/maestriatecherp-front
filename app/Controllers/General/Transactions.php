<?php

namespace App\Controllers\General;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

class Transactions extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Cadastros > Colaboradores > Configurar Permissões > Cadastros > 035 - Transações
    private const PERMISSAO_CONSULTAR = '035.01';
    private const PERMISSAO_NOVO = '035.02';
    private const PERMISSAO_ALTERAR = '035.03';
    private const PERMISSAO_EXCLUIR = '035.04';
    private const PERMISSAO_RELATORIOS = '035.05';

    public const TIPOS = ['V' => 'Venda/Prestação de serviços', 'C' => 'Compra/Aquisição', 'D' => 'Devolução', 'T' => 'Transferência', 'O' => 'Outras entradas/saídas', 'H' => 'Conhecimento de transporte', 'L' => 'Complemento', 'P' => 'Permuta'];
    private const ORDENACOES = ['codigo', 'nome', 'natureza', 'tipo', 'ent_sai', 'cli_for', 'filial', 'ativa'];

    public function __construct() {
        $this->styles = [
            '/plugins/toastr/toastr.min.css'
        ];

        $this->scripts = [
            '/plugins/toastr/toastr.min.js'
        ];

        $this->context = [
            'pagetitle' => "Transações",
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
            return redirect()->to(base_url('general/transactions'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'general/transactions') === false ? $anterior : base_url('modulos'));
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
        $this->scripts_m[] = '/dist/js/general/transactions/index.js';
        $this->context['tipos'] = self::TIPOS;
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR);
        return $this->tela('general/transactions/index');
    }

    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/transactions/create.js';
        // Duplicar (?modelo=<ID>): o cadastro já vem com a transação modelo escolhida
        $modelo = (string) $this->request->getGet('modelo');
        $this->context['modelo_inicial'] = preg_match('/^[A-Za-z0-9]{1,40}$/', $modelo) ? $modelo : '';
        return $this->formulario();
    }

    public function edit($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/transactions/edit.js';
        $this->context['id'] = $id;
        return $this->formulario();
    }

    public function view($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/transactions/view.js';
        $this->context['id'] = $id;
        return $this->formulario();
    }

    private function formulario() {
        $this->context['tipos'] = self::TIPOS;
        return $this->tela('general/transactions/form');
    }

    /**
     * Exporta as transações com os mesmos filtros e ordem da listagem.
     * GET general/transactions/exportar/{csv|xlsx|pdf}?texto=&filial=&filial_nome=&ent_sai=&tipo=&ativa=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
     * A planilha e o CSV seguem as colunas e a ordem da grid do usuário; o PDF mantém o layout do relatório.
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

        $filtros = [
            'texto'       => trim((string) $this->request->getGet('texto')),
            'filial'      => (string) (int) $this->request->getGet('filial'),
            'filial_nome' => trim((string) $this->request->getGet('filial_nome')),
            'ent_sai'     => in_array($this->request->getGet('ent_sai'), ['E', 'S'], true) ? (string) $this->request->getGet('ent_sai') : '',
            'tipo'        => array_key_exists((string) $this->request->getGet('tipo'), self::TIPOS) ? (string) $this->request->getGet('tipo') : '',
            'ativa'       => in_array($this->request->getGet('ativa'), ['S', 'N', ''], true) ? (string) $this->request->getGet('ativa') : 'S',
            'avancado'    => trim((string) $this->request->getGet('avancado')),
            'avancado_texto' => trim((string) $this->request->getGet('avancado_texto')),
        ];
        // Ordem: os campos fixos ou uma das colunas escolhidas na grid (a API confere pelo catálogo)
        $colunas = preg_match('/^[a-z_,]+$/', (string) $this->request->getGet('colunas')) ? (string) $this->request->getGet('colunas') : '';
        $ordem = (string) $this->request->getGet('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'nome';
        $direcao = $this->request->getGet('direcao') === 'desc' ? 'desc' : 'asc';

        $resposta = $this->curl->request('GET', 'transacoes/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_filter(['avancado' => $filtros['avancado'], 'colunas' => $colunas], fn($v) => $v !== '') + [
                'texto'   => $filtros['texto'],
                'filial'  => $filtros['filial'] !== '0' ? $filtros['filial'] : '',
                'ent_sai' => $filtros['ent_sai'],
                'tipo'    => $filtros['tipo'],
                'ativa'   => $filtros['ativa'],
                'offset'  => 0,
                'limit'   => -1,
                'ordem'   => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        // Filtro avançado inválido: a API explica o problema
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação de transações agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'transacoes-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros);
        $entSai = ['E' => 'Entrada', 'S' => 'Saída'];
        $cliFor = ['C' => 'Cliente', 'F' => 'Fornecedor'];
        $nome = fn($o, $campo = 'nome') => is_object($o) ? ($o->$campo ?? '') : '';

        if ($formato === 'pdf') {
            $colunas = [
                ['titulo' => 'Cód. / empresa', 'largura' => '14%'],
                ['titulo' => 'Transação', 'largura' => '34%'],
                ['titulo' => 'Tipo', 'largura' => '20%'],
                ['titulo' => 'Entrada/Saída', 'largura' => '12%'],
                ['titulo' => 'Cliente/Fornecedor', 'largura' => '12%'],
                ['titulo' => 'Situação', 'largura' => '8%'],
            ];
            $linhas = array_map(fn($t) => [
                ['texto' => (string) $t->codigo, 'sub' => $t->empresa_nome ?? ('Empresa ' . $t->filial)],
                ['texto' => $t->nome, 'sub' => $t->natureza !== $t->nome ? $t->natureza : ''],
                self::TIPOS[$t->tipo] ?? $t->tipo,
                $entSai[$t->ent_sai] ?? $t->ent_sai,
                $cliFor[$t->cli_for] ?? $t->cli_for,
                ($t->ativa ?? 'S') === 'N' ? 'Inativa' : 'Ativa',
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de transações', $colunas, $linhas, $descricaoFiltros, 'landscape');
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('transacoes', explode(',', $colunas), $dados->data, $colunasTexto, [
                'codigo'    => fn($c) => [['Empresa', fn($t) => (string) ($t->empresa_nome ?? $t->filial), false], ['Código', fn($t) => (int) $t->codigo, false]],
                'transacao' => fn($c) => [['Nome', fn($t) => (string) $t->nome, false]],
                'tipo'      => fn($c) => [[$c->rotulo, fn($t) => self::TIPOS[$t->tipo] ?? (string) $t->tipo, false]],
                'movimento' => fn($c) => [['Entrada/Saída', fn($t) => $entSai[$t->ent_sai] ?? (string) $t->ent_sai, false], ['Cliente/Fornecedor', fn($t) => $cliFor[$t->cli_for] ?? (string) $t->cli_for, false]],
                'ativa'     => fn($c) => [[$c->rotulo, fn($t) => ($t->ativa ?? 'S') === 'N' ? 'Inativa' : 'Ativa', false]],
                'contagem'  => fn($c) => [[$c->rotulo, fn($t) => (int) ($t->{$c->dado} ?? 0), false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Transações', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        $linhas = [['ID', 'Filial', 'Código', 'Nome', 'Natureza da operação', 'Tipo', 'Entrada/Saída', 'Cliente/Fornecedor', 'Situação', 'Plano de contas', 'Setor', 'Centro de custo', 'Série 1', 'Série 2', 'Série 3', 'Série 4', 'Série 5']];
        foreach ($dados->data as $t) {
            $linhas[] = [
                $t->id, $t->filial, $t->codigo, $t->nome, $t->natureza, self::TIPOS[$t->tipo] ?? $t->tipo, $entSai[$t->ent_sai] ?? $t->ent_sai,
                $cliFor[$t->cli_for] ?? $t->cli_for, ($t->ativa ?? 'S') === 'N' ? 'Inativa' : 'Ativa',
                $nome($t->centro_custo), $nome($t->setor), $nome($t->depart),
                $t->serie1 ?: '', $t->serie2 ?: '', $t->serie3 ?: '', $t->serie4 ?: '', $t->serie5 ?: '',
            ];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Transações', $linhas, $descricaoFiltros, [], 'D2');
    }

    private function descreverFiltros(array $filtros): string
    {
        $partes = [['S' => 'Ativas', 'N' => 'Inativas'][$filtros['ativa']] ?? 'Ativas e inativas'];
        if ($filtros['filial'] !== '0') {
            $partes[] = 'Empresa: ' . ($filtros['filial_nome'] !== '' ? $filtros['filial_nome'] : $filtros['filial']);
        }
        if ($filtros['ent_sai'] !== '') {
            $partes[] = $filtros['ent_sai'] === 'E' ? 'Entradas' : 'Saídas';
        }
        if ($filtros['tipo'] !== '') {
            $partes[] = 'Tipo: ' . self::TIPOS[$filtros['tipo']];
        }
        if ($filtros['texto'] !== '') {
            $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        }
        if ($filtros['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . ($filtros['avancado_texto'] !== '' ? $filtros['avancado_texto'] : 'aplicado');
        }
        return implode(' · ', $partes);
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }

}
