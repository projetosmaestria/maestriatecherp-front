<?php

namespace App\Controllers\General;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

class Order_types extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Cadastros > Colaboradores > Configurar Permissões > 432 - Tipos de Pedidos (não há o item Relatórios)
    private const PERMISSAO_CONSULTAR = '432.01';
    private const PERMISSAO_NOVO = '432.02';
    private const PERMISSAO_ALTERAR = '432.03';
    private const PERMISSAO_EXCLUIR = '432.04';

    private const USOS = ['vendas' => 'Vendas', 'compras' => 'Compras'];
    // Campos de ordenação da listagem (as colunas calculadas escolhidas na grid também ordenam; a API confere pelo catálogo)
    private const ORDENACOES = ['codigo', 'descricao', 'ativo', 'data_cadastro', 'vendas', 'compras', 'site',
        'dias_parcela_faturamento', 'obrigatorio_anexo_pedido', 'codigo_externo'];

    public function __construct() {
        $this->styles = [
            '/plugins/toastr/toastr.min.css'
        ];

        $this->scripts = [
            '/plugins/toastr/toastr.min.js'
        ];

        $this->context = [
            'pagetitle' => "Tipos de pedido",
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
            return redirect()->to(base_url('general/order_types'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'general/order_types') === false ? $anterior : base_url('modulos'));
    }

    private function permissoesTela(): array
    {
        return [
            'pode_excluir' => has_permission(self::PERMISSAO_EXCLUIR),
        ];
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
        $this->scripts_m[] = '/dist/js/general/order_types/index.js';
        $this->context['usos'] = self::USOS;
        $this->context['permissoes'] = $this->permissoesTela();
        return $this->tela('general/order_types/index');
    }

    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/order_types/create.js';
        return $this->tela('general/order_types/form');
    }

    public function edit($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/order_types/edit.js';
        $this->context['id'] = $id;
        return $this->tela('general/order_types/form');
    }

    public function view($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/order_types/view.js';
        $this->context['id'] = $id;
        $this->context['permissoes'] = $this->permissoesTela();
        return $this->tela('general/order_types/form');
    }

    /**
     * Exporta os tipos de pedido com os mesmos filtros e ordem da listagem.
     * GET general/order_types/exportar/{csv|xlsx|pdf}?texto=&ativo=&uso=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
     * XLSX e CSV seguem as colunas e a ordem da grid do usuário; o PDF mantém o layout do relatório.
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }

        $filtros = [
            'texto' => trim((string) $this->request->getGet('texto')),
            'ativo' => in_array($this->request->getGet('ativo'), ['1', '0', ''], true) ? (string) $this->request->getGet('ativo') : '1',
            'uso'   => array_key_exists((string) $this->request->getGet('uso'), self::USOS) ? (string) $this->request->getGet('uso') : '',
            'avancado' => trim((string) $this->request->getGet('avancado')),
            'avancado_texto' => trim((string) $this->request->getGet('avancado_texto')),
        ];
        // Ordem: os campos fixos ou uma das colunas escolhidas na grid (a API confere pelo catálogo)
        $colunas = preg_match('/^[a-z_,]+$/', (string) $this->request->getGet('colunas')) ? (string) $this->request->getGet('colunas') : '';
        $ordem = (string) $this->request->getGet('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'descricao';
        $direcao = $this->request->getGet('direcao') === 'desc' ? 'desc' : 'asc';

        $resposta = $this->curl->request('GET', 'tipo_pedido/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_filter(['avancado' => $filtros['avancado'], 'colunas' => $colunas], fn($v) => $v !== '') + [
                'texto'  => $filtros['texto'],
                'ativo'  => $filtros['ativo'],
                'uso'    => $filtros['uso'],
                'offset' => 0,
                'limit'  => -1,
                'ordem'  => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        // Filtro avançado inválido: a API explica o problema
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação de tipos de pedido agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'tipos-de-pedido-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros);

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Cód.', 'largura' => '7%', 'classe' => 'num'],
                ['titulo' => 'Tipo de pedido', 'largura' => '41%'],
                ['titulo' => 'Aplicado em', 'largura' => '18%'],
                ['titulo' => 'Dias p/ parcela', 'largura' => '12%', 'classe' => 'num'],
                ['titulo' => 'Anexo obrig.', 'largura' => '10%'],
                ['titulo' => 'Situação', 'largura' => '12%'],
            ];
            $linhas = array_map(fn($t) => [
                $t->codigo,
                $t->tipo,
                implode(', ', $this->usosMarcados($t)) ?: '—',
                $t->dias_parcela_faturamento ?? '—',
                ($t->obrigatorio_anexo_pedido ?? '') === 'S' ? 'Sim' : 'Não',
                (int) $t->ativo === 1 ? 'Ativo' : 'Inativo',
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de tipos de pedido', $colunasPdf, $linhas, $descricaoFiltros);
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('tipos_pedido', explode(',', $colunas), $dados->data, $colunasTexto, [
                'codigo'      => fn($c) => [['Código', fn($t) => (int) $t->codigo, false]],
                'tipo_pedido' => fn($c) => [['Descrição', fn($t) => (string) $t->tipo, false]],
                'usos'        => fn($c) => [[$c->rotulo, fn($t) => implode(', ', $this->usosMarcados($t)), false]],
                'ativo'       => fn($c) => [[$c->rotulo, fn($t) => (int) $t->ativo === 1 ? 'Ativo' : 'Inativo', false]],
                'dias'        => fn($c) => [[$c->rotulo, fn($t) => isset($t->dias_parcela_faturamento) && (int) $t->dias_parcela_faturamento > 0 ? (int) $t->dias_parcela_faturamento : '', false]],
                'contagem'    => fn($c) => [[$c->rotulo, fn($t) => (int) ($t->{$c->dado} ?? 0), false]],
                'data'        => fn($c) => [[$c->rotulo, fn($t) => self::data($t->{$c->dado} ?? null), false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Tipos de pedido', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        $linhas = [['Código', 'Descrição', 'Vendas', 'Compras', 'Dias para a parcela no faturamento', 'Anexo obrigatório no pedido', 'Site', 'Código externo', 'Situação', 'Data de cadastro']];
        foreach ($dados->data as $t) {
            $linhas[] = [
                $t->codigo,
                $t->tipo,
                ($t->vendas ?? '') === 'S' ? 'Sim' : 'Não',
                ($t->compras ?? '') === 'S' ? 'Sim' : 'Não',
                $t->dias_parcela_faturamento ?? '',
                ($t->obrigatorio_anexo_pedido ?? '') === 'S' ? 'Sim' : 'Não',
                ($t->site ?? '') === 'S' ? 'Sim' : 'Não',
                $t->codigo_externo ?? '',
                (int) $t->ativo === 1 ? 'Ativo' : 'Inativo',
                self::data($t->data_cadastro ?? null),
            ];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Tipos de pedido', $linhas, $descricaoFiltros, [8], 'C2');
    }

    private function usosMarcados($t): array
    {
        $usos = [];
        foreach (self::USOS as $campo => $nome) {
            if (($t->$campo ?? '') === 'S') {
                $usos[] = $nome;
            }
        }
        return $usos;
    }

    private function descreverFiltros(array $filtros): string
    {
        $partes = [['1' => 'Ativos', '0' => 'Inativos'][$filtros['ativo']] ?? 'Ativos e inativos'];
        if ($filtros['uso'] !== '') {
            $partes[] = 'Aplicados em: ' . self::USOS[$filtros['uso']];
        }
        if ($filtros['texto'] !== '') {
            $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        }
        if ($filtros['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . ($filtros['avancado_texto'] !== '' ? $filtros['avancado_texto'] : 'aplicado');
        }
        return implode(' · ', $partes);
    }

    // A API devolve a data gravada como "AAAA-MM-DDT00:00:00.000Z" (sem fuso no banco _publico): vale só a parte da data.
    // Datas "0000-00-00" do desktop ficam em branco.
    private static function data($data): string
    {
        $dia = substr((string) $data, 0, 10);
        return preg_match('/^\d{4}-\d{2}-\d{2}$/', $dia) && $dia !== '0000-00-00' ? implode('/', array_reverse(explode('-', $dia))) : '';
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }

}
