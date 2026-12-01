<?php

namespace App\Controllers\General;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Tributações > Campos extras GNRe (SAX desktop: _Shared/forms_consulta/uFrmConsultaCampoExtraGNRe.pas).
 * Monta as páginas e a exportação; a listagem e a gravação são feitas pelo JS na API (/campo_extra_gnre),
 * que confere as permissões de novo.
 */
class Gnre_extra_fields extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Cadastros > 702 - Campos Extras GNRe (a 702 não tem Relatórios: a exportação usa a Consulta)
    private const PERMISSAO_CONSULTAR = '702.01';
    private const PERMISSAO_NOVO = '702.02';
    private const PERMISSAO_ALTERAR = '702.03';
    private const PERMISSAO_EXCLUIR = '702.04';
    private const PERMISSAO_RELATORIOS = '702.01';

    // Tipos do campo extra (como o desktop: uEnumTipoCampoExtraGNRe.pas)
    private const TIPOS = [
        'CHAVE_NFE' => 'Chave da NFe/CTe',
        'DATA_EMISSAO' => 'Data de emissão',
        'DATA_DESPACHO_ADUANEIRO' => 'Data de despacho aduaneiro',
        'INFORMACAO_COMPLEMENTAR' => 'Informações complementares',
        'OBSERVACAO' => 'Observações',
    ];

    private const ORDENACOES = ['codigo', 'uf', 'receita', 'codigo_gnre', 'descricao', 'tipo'];
    private const TELA = 'general/gnre_extra_fields';

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];

        $this->context = [
            'pagetitle' => "Campos extras GNRe",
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
        $this->scripts_m[] = '/dist/js/general/gnre_extra_fields/index.js';
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR);
        return $this->tela('general/gnre_extra_fields/index');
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
     * Exporta os campos extras GNRe com os mesmos filtros e ordem da listagem.
     * GET general/gnre_extra_fields/exportar/{csv|xlsx|pdf}?texto=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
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
            'uf'       => preg_match('/^[A-Z]{2}$/', (string) $this->request->getGet('uf')) ? (string) $this->request->getGet('uf') : '',
            'tipo'     => in_array($this->request->getGet('tipo'), array_keys(self::TIPOS), true) ? (string) $this->request->getGet('tipo') : '',
            'texto'    => trim((string) $this->request->getGet('texto')),
            'avancado' => trim((string) $this->request->getGet('avancado')),
            'avancado_texto' => trim((string) $this->request->getGet('avancado_texto')),
        ];
        // Ordem: os campos fixos ou uma das colunas escolhidas na grid (a API confere pelo catálogo)
        $colunas = preg_match('/^[a-z_,]+$/', (string) $this->request->getGet('colunas')) ? (string) $this->request->getGet('colunas') : '';
        $ordem = (string) $this->request->getGet('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'descricao';
        $direcao = $this->request->getGet('direcao') === 'desc' ? 'desc' : 'asc';

        $resposta = $this->curl->request('GET', 'campo_extra_gnre/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_filter(['avancado' => $filtros['avancado'], 'colunas' => $colunas, 'uf' => $filtros['uf'], 'tipo' => $filtros['tipo']], fn($v) => $v !== '') + [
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
        // Banco da empresa sem a tabela campos_extras_gnre (desktop desatualizado)
        if ($resposta->getStatusCode() === 409) {
            return $this->response->setStatusCode(409)->setBody(strip_tags($dados->message ?? 'O banco desta empresa não tem o cadastro de campos extras GNRe.'));
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação de campos extras GNRe agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'campos-extras-gnre-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros);

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Cód.', 'largura' => '8%', 'classe' => 'num'],
                ['titulo' => 'UF', 'largura' => '6%'],
                ['titulo' => 'Receita', 'largura' => '11%'],
                ['titulo' => 'Código', 'largura' => '10%'],
                ['titulo' => 'Descrição', 'largura' => '43%'],
                ['titulo' => 'Tipo', 'largura' => '22%'],
            ];
            $linhas = array_map(fn($c) => [$c->codigo, $c->uf, $c->receita, $c->codigo_gnre, $c->descricao, $c->tipo_nome], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de campos extras GNRe', $colunasPdf, $linhas, $descricaoFiltros);
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('campos_extras_gnre', explode(',', $colunas), $dados->data, $colunasTexto, [
                'codigo'   => fn($c) => [[$c->rotulo === 'Cód.' ? 'Código' : $c->rotulo, fn($a) => (int) $a->codigo, false]],
                'campo'        => fn($c) => [[$c->rotulo, fn($a) => (string) $a->descricao, false]],
                'tipo_campo'   => fn($c) => [[$c->rotulo, fn($a) => (string) ($a->tipo_nome ?? ''), false]],
                'contagem'     => fn($c) => [[$c->rotulo, fn($a) => (int) ($a->{$c->dado} ?? 0), false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Campos extras GNRe', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        $linhas = [['Código interno', 'UF', 'Receita', 'Código', 'Descrição', 'Tipo']];
        foreach ($dados->data as $a) {
            $linhas[] = [$a->codigo, $a->uf, $a->receita, $a->codigo_gnre, $a->descricao, $a->tipo_nome];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Campos extras GNRe', $linhas, $descricaoFiltros, [3, 4], 'C2');
    }

    private function descreverFiltros(array $filtros): string
    {
        $partes = [];
        if ($filtros['uf'] !== '') {
            $partes[] = 'UF ' . $filtros['uf'];
        }
        if ($filtros['tipo'] !== '') {
            $partes[] = 'Tipo: ' . self::TIPOS[$filtros['tipo']];
        }
        if ($filtros['texto'] !== '') {
            $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        }
        if ($filtros['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($filtros['avancado_texto'] !== '' ? $filtros['avancado_texto'] : 'sim', 0, 400, '…');
        }
        return $partes ? implode(' · ', $partes) : 'Todos os campos extras GNRe';
    }

    private function formulario(string $modo, $id = null) {
        $this->scripts_m[] = '/dist/js/general/gnre_extra_fields/' . $modo . '.js';
        if ($id !== null) {
            $this->context['id'] = $id;
        }
        return $this->tela('general/gnre_extra_fields/form');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
