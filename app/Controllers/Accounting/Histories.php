<?php

namespace App\Controllers\Accounting;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Contábil > Histórico contábil (SAX desktop: CONTABIL/forms_consulta/u_consultaHistoricoContabil.pas e
 * forms_cadastro/u_cadastroHistoricoContabil.pas): textos padrão dos lançamentos contábeis, compartilhados por todas
 * as empresas. Monta as páginas e a exportação; a listagem e a gravação são feitas pelo JS na API
 * (/contabil_historico), que confere a permissão de novo.
 *
 * Permissão como no desktop: a 172.01 (Histórico Contábil > Acessar) abre a tela e libera consultar, cadastrar,
 * alterar, excluir e exportar (o desktop não tem outra função para o cadastro).
 */
class Histories extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Contábil e Escrita > Contábil > 172 - Histórico Contábil
    private const PERMISSAO = '172.01';

    private const ORDENACOES = ['descricao', 'cod_relacional', 'imprimir_descricao', 'data_cadastro', 'data_alteracao', 'codigo'];
    private const SIM_NAO = ['S' => 'Sim', 'N' => 'Não'];
    private const TELA = 'accounting/histories';

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];

        $this->context = [
            'pagetitle' => "Histórico contábil",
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
        return redirect()->to($anterior && strpos($anterior, self::TELA) === false ? $anterior : base_url('modulos'));
    }

    public function index() {
        if ($negado = $this->semPermissao()) {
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
        $this->scripts_m[] = '/dist/js/accounting/histories/index.js';
        return $this->tela('accounting/histories/index');
    }

    public function create() {
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        return $this->formulario('create');
    }

    public function edit($id) {
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        return $this->formulario('edit', $id);
    }

    public function view($id) {
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        return $this->formulario('view', $id);
    }

    /**
     * Exporta os históricos com os mesmos filtros e ordem da listagem.
     * GET accounting/histories/exportar/{csv|xlsx|pdf}?texto=&imprimir_descricao=&em_uso=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        // O desktop não tem função de relatório própria: quem acessa a tela exporta
        if ($negado = $this->semPermissao()) {
            return $negado;
        }

        $imprimir = (string) $this->request->getGet('imprimir_descricao');
        $emUso = (string) $this->request->getGet('em_uso');
        $filtros = [
            'texto'    => trim((string) $this->request->getGet('texto')),
            'imprimir_descricao' => isset(self::SIM_NAO[$imprimir]) ? $imprimir : '',
            'em_uso'   => isset(self::SIM_NAO[$emUso]) ? $emUso : '',
            'avancado' => trim((string) $this->request->getGet('avancado')),
            'avancado_texto' => trim((string) $this->request->getGet('avancado_texto')),
        ];
        // Ordem: os campos fixos ou uma das colunas escolhidas na grid (a API confere pelo catálogo)
        $colunas = preg_match('/^[a-z_,]+$/', (string) $this->request->getGet('colunas')) ? (string) $this->request->getGet('colunas') : '';
        $ordem = (string) $this->request->getGet('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'descricao';
        $direcao = $this->request->getGet('direcao') === 'desc' ? 'desc' : 'asc';

        $resposta = $this->curl->request('GET', 'contabil_historico/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_filter([
                'avancado' => $filtros['avancado'], 'colunas' => $colunas,
                'imprimir_descricao' => $filtros['imprimir_descricao'], 'em_uso' => $filtros['em_uso'],
            ], fn($v) => $v !== '') + [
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
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação de históricos contábeis agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'historicos-contabeis-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros);
        $data = fn($iso) => $iso ? implode('/', array_reverse(explode('-', substr((string) $iso, 0, 10)))) : '';
        $simNao = fn($valor) => $valor === 'S' ? 'Sim' : 'Não';

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Código', 'largura' => '9%'],
                ['titulo' => 'Descrição', 'largura' => '49%'],
                ['titulo' => 'Código relacional', 'largura' => '14%'],
                ['titulo' => 'Imprime a descrição', 'largura' => '12%'],
                ['titulo' => 'Cadastro', 'largura' => '8%'],
                ['titulo' => 'Alteração', 'largura' => '8%'],
            ];
            $linhas = array_map(fn($r) => [
                (string) $r->numero, $r->descricao, $r->cod_relacional . ($r->relacional_repetido ? ' (repetido)' : ''),
                $simNao($r->imprimir_descricao), $data($r->data_cadastro), $data($r->data_alteracao),
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de históricos contábeis', $colunasPdf, $linhas, $descricaoFiltros);
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('historicos_contabeis', explode(',', $colunas), $dados->data, $colunasTexto, [
                'historico'  => fn($c) => [['Descrição', fn($r) => (string) $r->descricao, false]],
                'relacional' => fn($c) => [[$c->rotulo, fn($r) => (string) $r->cod_relacional, true], ['Código relacional repetido', fn($r) => $r->relacional_repetido ? 'Sim' : 'Não', false]],
                'codigo'     => fn($c) => [['Código', fn($r) => (int) $r->numero, false]],
                'contagem'   => fn($c) => [[$c->rotulo, fn($r) => (int) ($r->{$c->dado} ?? 0), false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Históricos', $linhas, $descricaoFiltros, $colunasTexto, 'B2');
            }
        }

        $linhas = [['Código', 'Descrição', 'Código relacional', 'Imprime a descrição antes do complemento', 'Cadastro', 'Alteração']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->numero, $r->descricao, $r->cod_relacional, $simNao($r->imprimir_descricao), $data($r->data_cadastro), $data($r->data_alteracao)];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Históricos', $linhas, $descricaoFiltros, [2], 'B2');
    }

    private function descreverFiltros(array $filtros): string
    {
        $partes = [];
        if ($filtros['texto'] !== '') {
            $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        }
        if ($filtros['imprimir_descricao'] !== '') {
            $partes[] = $filtros['imprimir_descricao'] === 'S' ? 'Imprimem a descrição antes do complemento' : 'Não imprimem a descrição';
        }
        if ($filtros['em_uso'] !== '') {
            $partes[] = $filtros['em_uso'] === 'S' ? 'Em uso' : 'Sem uso';
        }
        if ($filtros['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($filtros['avancado_texto'] !== '' ? $filtros['avancado_texto'] : 'sim', 0, 400, '…');
        }
        return $partes ? implode(' · ', $partes) : 'Todos os históricos';
    }

    private function formulario(string $modo, $id = null) {
        $this->scripts_m[] = '/dist/js/accounting/histories/' . $modo . '.js';
        if ($id !== null) {
            $this->context['id'] = $id;
        }
        return $this->tela('accounting/histories/form');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
