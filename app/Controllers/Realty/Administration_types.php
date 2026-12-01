<?php

namespace App\Controllers\Realty;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Imobiliária > Cadastros > Tipos de administração (SAX desktop: IMOBILIARIA/forms_cadastro/u_cadastroTipoAdmin.pas
 * e forms_consulta/u_consultaTipoAdmin.pas). Monta as páginas e a exportação; a listagem e a gravação são feitas
 * pelo JS na API (/tipo_administracao), que confere as permissões e as empresas liberadas de novo.
 */
class Administration_types extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Imobiliária > Cadastros > 444 - Tipo de Loja/Box.
    // A 444 não tem a função Relatórios: a exportação usa a de consulta.
    private const PERMISSAO_CONSULTAR = '444.01';
    private const PERMISSAO_NOVO = '444.02';
    private const PERMISSAO_ALTERAR = '444.03';
    private const PERMISSAO_EXCLUIR = '444.04';

    private const ORDENACOES = ['codigo', 'tipo', 'filial', 'imoveis', 'aluguel_gerar_receber', 'aluguel_contabilizar_recebimento',
        'repasse_gerar', 'repasse_contabilizar_pagamento', 'taxa_contabilizar_repasse'];
    private const TIPOS = ['P' => 'Própria', 'A' => 'Administrada'];
    private const TELA = 'realty/administration_types';

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];

        $this->context = [
            'pagetitle' => "Tipos de administração",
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
        return redirect()->to($anterior && strpos($anterior, self::TELA) === false ? $anterior : base_url('modulos'));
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
        $this->scripts_m[] = '/dist/js/realty/administration_types/index.js';
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR);
        return $this->tela('realty/administration_types/index');
    }

    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        return $this->formulario('create');
    }

    public function edit($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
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
     * Exporta os tipos com os mesmos filtros e ordem da listagem.
     * GET realty/administration_types/exportar/{csv|xlsx|pdf}?texto=&tipo=&filial=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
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

        $tipo = (string) $this->request->getGet('tipo');
        $filtros = [
            'texto'    => trim((string) $this->request->getGet('texto')),
            'tipo'     => isset(self::TIPOS[$tipo]) ? $tipo : '',
            'filial'   => (int) $this->request->getGet('filial') > 0 ? (string) (int) $this->request->getGet('filial') : '',
            'filial_nome' => trim((string) $this->request->getGet('filial_nome')),
            'avancado' => trim((string) $this->request->getGet('avancado')),
            'avancado_texto' => trim((string) $this->request->getGet('avancado_texto')),
        ];
        // Ordem: os campos fixos ou uma das colunas escolhidas na grid (a API confere pelo catálogo)
        $colunas = preg_match('/^[a-z_,]+$/', (string) $this->request->getGet('colunas')) ? (string) $this->request->getGet('colunas') : '';
        $ordem = (string) $this->request->getGet('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'filial';
        $direcao = $this->request->getGet('direcao') === 'desc' ? 'desc' : 'asc';

        $resposta = $this->curl->request('GET', 'tipo_administracao/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_filter([
                'avancado' => $filtros['avancado'], 'colunas' => $colunas, 'tipo' => $filtros['tipo'], 'filial' => $filtros['filial'],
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
                ->setBody('Não foi possível gerar a exportação de tipos de administração agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'tipos-de-administracao-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros);
        $simNao = fn($v) => ($v ?? '') === 'S' ? 'Sim' : 'Não';
        $empresa = fn($t) => trim($t->filial . ($t->empresa_nome !== '' ? ' - ' . $t->empresa_nome : ''));
        $tipoNome = fn($t) => self::TIPOS[$t->tipo] ?? (string) $t->tipo;

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Empresa', 'largura' => '22%'],
                ['titulo' => 'Tipo', 'largura' => '13%'],
                ['titulo' => 'Gera contas a receber', 'largura' => '11%'],
                ['titulo' => 'Contabiliza o recebimento', 'largura' => '11%'],
                ['titulo' => 'Gera repasse', 'largura' => '10%'],
                ['titulo' => 'Contabiliza o pagamento do repasse', 'largura' => '12%'],
                ['titulo' => 'Contabiliza a taxa no repasse', 'largura' => '12%'],
                ['titulo' => 'Imóveis', 'largura' => '9%', 'classe' => 'num'],
            ];
            $linhas = array_map(fn($t) => [
                $empresa($t), $tipoNome($t), $simNao($t->aluguel_gerar_receber), $simNao($t->aluguel_contabilizar_recebimento),
                $simNao($t->repasse_gerar), $simNao($t->repasse_contabilizar_pagamento), $simNao($t->taxa_contabilizar_repasse), $t->qtd_imoveis ?? 0,
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de tipos de administração', $colunasPdf, $linhas, $descricaoFiltros);
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('tipos_administracao', explode(',', $colunas), $dados->data, $colunasTexto, [
                'codigo'     => fn($c) => [['Código', fn($t) => (int) $t->codigo, false]],
                'tipo_admin' => fn($c) => [[$c->rotulo, $tipoNome, false]],
                'empresa'    => fn($c) => [['Cód. empresa', fn($t) => (int) $t->filial, false], [$c->rotulo, fn($t) => (string) $t->empresa_nome, false]],
                'contagem'   => fn($c) => [[$c->rotulo, fn($t) => (int) ($t->{$c->dado} ?? 0), false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Tipos de administração', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        $linhas = [['Código', 'Cód. empresa', 'Empresa', 'Tipo', 'Gera contas a receber', 'Contabiliza o recebimento', 'Gera repasse',
            'Contabiliza o pagamento do repasse', 'Contabiliza a taxa no repasse', 'Imóveis']];
        foreach ($dados->data as $t) {
            $linhas[] = [$t->codigo, $t->filial, $t->empresa_nome, $tipoNome($t), $simNao($t->aluguel_gerar_receber), $simNao($t->aluguel_contabilizar_recebimento),
                $simNao($t->repasse_gerar), $simNao($t->repasse_contabilizar_pagamento), $simNao($t->taxa_contabilizar_repasse), $t->qtd_imoveis ?? 0];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Tipos de administração', $linhas, $descricaoFiltros, [], 'C2');
    }

    private function descreverFiltros(array $filtros): string
    {
        $partes = [];
        if ($filtros['texto'] !== '') {
            $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        }
        if ($filtros['tipo'] !== '') {
            $partes[] = 'Tipo: ' . self::TIPOS[$filtros['tipo']];
        }
        if ($filtros['filial'] !== '') {
            $partes[] = 'Empresa: ' . ($filtros['filial_nome'] !== '' ? mb_strimwidth($filtros['filial_nome'], 0, 80, '…') : $filtros['filial']);
        }
        if ($filtros['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($filtros['avancado_texto'] !== '' ? $filtros['avancado_texto'] : 'sim', 0, 400, '…');
        }
        return $partes ? implode(' · ', $partes) : 'Todos os tipos';
    }

    private function formulario(string $modo, $id = null) {
        $this->scripts_m[] = '/dist/js/realty/administration_types/' . $modo . '.js';
        if ($id !== null) {
            $this->context['id'] = $id;
        }
        return $this->tela('realty/administration_types/form');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
