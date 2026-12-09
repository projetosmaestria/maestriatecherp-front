<?php

namespace App\Controllers\Financial;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Financeiro > Cadastros > Vencimentos/descontos (SAX desktop: Financeiro > Gestão de Pessoal > Cadastro
 * Vencimentos/Descontos, FINANCEIRO/VencDesc.pas e CadVencDesc.pas).
 * Monta as páginas e a exportação; a listagem e a gravação são feitas pelo JS na API (/vencimento_desconto), que
 * confere as permissões de novo. Como o desktop: a tela exige a 139.01 (o menu confere), e Novo, Alterar e Excluir
 * a 139.02, .03 e .04; a exportação usa a 139.05 (Relatórios).
 */
class Payroll_items extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Aba Financeiro > Pagamentos > Holerites > 139 - Vencimentos/descontos
    private const PERMISSAO_CONSULTAR = '139.01';
    private const PERMISSAO_NOVO = '139.02';
    private const PERMISSAO_ALTERAR = '139.03';
    private const PERMISSAO_EXCLUIR = '139.04';
    private const PERMISSAO_RELATORIO = '139.05';

    private const ORDENACOES = ['codigo', 'descricao', 'tipo', 'referencia'];
    private const TELA = 'financial/payroll_items';
    private const TIPOS = ['V' => 'Vencimento', 'D' => 'Desconto'];

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];

        $this->context = [
            'pagetitle' => "Vencimentos/descontos",
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];

        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    /** Sem a permissão: aviso e volta para a listagem (ou, sem a consulta, para a tela anterior). */
    private function semPermissao(string $codigo)
    {
        if ($codigo === self::PERMISSAO_CONSULTAR) {
            return sem_permissao($codigo, 'financial/home');
        }
        if (has_permission($codigo)) {
            return null;
        }
        session()->setFlashdata('error_permissao', aviso_permissao($codigo));
        return redirect()->to(base_url(self::TELA));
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
        $this->scripts_m[] = '/dist/js/financial/payroll_items/index.js';
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR);
        return $this->tela('financial/payroll_items/index');
    }

    public function create() {
        foreach ([self::PERMISSAO_CONSULTAR, self::PERMISSAO_NOVO] as $codigo) {
            if ($negado = $this->semPermissao($codigo)) {
                return $negado;
            }
        }
        return $this->formulario('create');
    }

    public function edit($id) {
        foreach ([self::PERMISSAO_CONSULTAR, self::PERMISSAO_ALTERAR] as $codigo) {
            if ($negado = $this->semPermissao($codigo)) {
                return $negado;
            }
        }
        return $this->formulario('edit', $id);
    }

    public function view($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        return $this->formulario('view', $id);
    }

    /**
     * Exporta os vencimentos/descontos com os mesmos filtros e ordem da listagem.
     * GET financial/payroll_items/exportar/{csv|xlsx|pdf}?texto=&tipo=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        foreach ([self::PERMISSAO_CONSULTAR, self::PERMISSAO_RELATORIO] as $codigo) {
            if (!has_permission($codigo)) {
                return $this->response->setStatusCode(403)->setBody(strip_tags(str_replace(['<br>', '&gt;'], ["\n", '>'], aviso_permissao($codigo))));
            }
        }

        $tipo = (string) $this->request->getGet('tipo');
        $filtros = [
            'texto'    => trim((string) $this->request->getGet('texto')),
            'tipo'     => isset(self::TIPOS[$tipo]) ? $tipo : '',
            'avancado' => trim((string) $this->request->getGet('avancado')),
            'avancado_texto' => trim((string) $this->request->getGet('avancado_texto')),
        ];
        // Ordem: os campos fixos ou uma das colunas escolhidas na grid (a API confere pelo catálogo)
        $colunas = preg_match('/^[a-z_,]+$/', (string) $this->request->getGet('colunas')) ? (string) $this->request->getGet('colunas') : '';
        $ordem = (string) $this->request->getGet('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'descricao';
        $direcao = $this->request->getGet('direcao') === 'desc' ? 'desc' : 'asc';

        $resposta = $this->curl->request('GET', 'vencimento_desconto/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_filter(['avancado' => $filtros['avancado'], 'tipo' => $filtros['tipo']], fn($v) => $v !== '') + [
                // O relatório em PDF sempre mostra o uso nos holerites
                'colunas' => $formato === 'pdf' ? 'holerites' : $colunas,
                'texto'  => $filtros['texto'],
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
        // Banco da empresa sem a tabela cad_venc_desc (desktop desatualizado)
        if ($resposta->getStatusCode() === 409) {
            return $this->response->setStatusCode(409)->setBody(strip_tags($dados->message ?? 'O banco desta empresa não tem o cadastro de vencimentos/descontos.'));
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação de vencimentos/descontos agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'vencimentos-descontos-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros);
        $tipoTexto = fn($e) => self::TIPOS[$e->tipo ?? ''] ?? 'Vencimento';
        $codigos = fn($e) => implode('; ', array_map(
            fn($r) => trim(($r->sistema_nome ?? '') . ': ' . $r->codigo . ' - ' . $r->descricao),
            (array) ($e->referencias ?? [])
        ));

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Cód.', 'largura' => '7%', 'classe' => 'num'],
                ['titulo' => 'Descrição', 'largura' => '30%'],
                ['titulo' => 'Tipo', 'largura' => '10%'],
                ['titulo' => 'Referência', 'largura' => '9%'],
                ['titulo' => 'Códigos nos sistemas de folha', 'largura' => '34%'],
                ['titulo' => 'Holerites', 'largura' => '10%', 'classe' => 'num'],
            ];
            $linhas = array_map(fn($e) => [$e->codigo, $e->descricao, $tipoTexto($e), $e->referencia, $codigos($e), (int) ($e->col_holerites ?? 0)], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de vencimentos/descontos', $colunasPdf, $linhas, $descricaoFiltros);
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('vencimentos_descontos', explode(',', $colunas), $dados->data, $colunasTexto, [
                'codigo'   => fn($c) => [[$c->rotulo === 'Cód.' ? 'Código' : $c->rotulo, fn($e) => (int) $e->codigo, false]],
                'evento'   => fn($c) => [['Descrição', fn($e) => (string) $e->descricao, true]],
                'tipo'     => fn($c) => [[$c->rotulo, $tipoTexto, true]],
                'sistemas' => fn($c) => [[$c->rotulo, $codigos, true]],
                'contagem' => fn($c) => [[$c->rotulo, fn($e) => (int) ($e->{$c->dado} ?? 0), false]],
                'alerta'   => fn($c) => [[$c->rotulo, fn($e) => ($e->{$c->dado} ?? 'N') === 'S' ? 'Sim' : 'Não', true]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Vencimentos e descontos', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        $linhas = [['Código', 'Descrição', 'Tipo', 'Referência', 'Códigos nos sistemas de folha']];
        foreach ($dados->data as $e) {
            $linhas[] = [$e->codigo, $e->descricao, $tipoTexto($e), $e->referencia, $codigos($e)];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Vencimentos e descontos', $linhas, $descricaoFiltros, [2, 3, 4, 5], 'C2');
    }

    private function descreverFiltros(array $filtros): string
    {
        $partes = [];
        if ($filtros['tipo'] !== '') {
            $partes[] = 'Tipo: ' . ($filtros['tipo'] === 'D' ? 'descontos' : 'vencimentos');
        }
        if ($filtros['texto'] !== '') {
            $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        }
        if ($filtros['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($filtros['avancado_texto'] !== '' ? $filtros['avancado_texto'] : 'sim', 0, 400, '…');
        }
        return $partes ? implode(' · ', $partes) : 'Todos os vencimentos/descontos';
    }

    private function formulario(string $modo, $id = null) {
        $this->scripts_m[] = '/dist/js/financial/payroll_items/' . $modo . '.js';
        if ($id !== null) {
            $this->context['id'] = $id;
        }
        return $this->tela('financial/payroll_items/form');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
