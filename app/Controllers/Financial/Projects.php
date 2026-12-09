<?php

namespace App\Controllers\Financial;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Cadastro de projetos (obras): o mesmo cadastro de projetos do desktop (publico.projeto), completo (status,
 * planejamento, textos, outras informações, interessados, clientes vinculados e cidades). Dados pela API /projeto.
 * Decisões em ../api/docs/projetos/decisoes.md.
 *
 * Abre por dois menus com o mesmo controller: Financeiro > Cadastros > Projetos (financial/projects) e
 * Gerenciamento de Projetos > Cadastros > Projetos (project/projects); os links da tela seguem a rota usada.
 */
class Projects extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Cadastros > Colaboradores > Configurar Permissões > Financeiro > Cadastros > 1023 - Projetos (obras)
    private const PERMISSAO_CONSULTAR = '1023.01';
    private const PERMISSAO_NOVO = '1023.02';
    private const PERMISSAO_ALTERAR = '1023.03';
    private const PERMISSAO_EXCLUIR = '1023.04';
    private const PERMISSAO_RELATORIOS = '1023.05';

    private const ORDENACOES = [
        'id_projeto', 'descricao', 'ativo', 'data_cadastro', 'data_inicio_estimado', 'data_fim_estimado', 'data_inicio_real',
        'data_fim_real', 'nome_cliente', 'nome_responsavel', 'nome_centro_custo', 'qtd_lancamentos',
    ];

    public function __construct() {
        $this->styles = [
            '/plugins/toastr/toastr.min.css'
        ];

        $this->scripts = [
            '/plugins/inputmask/jquery.inputmask.min.js',
            '/plugins/toastr/toastr.min.js'
        ];

        $this->context = [
            'pagetitle' => "Projetos",
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];

        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
        $this->context['rota'] = self::rota();
    }

    /** Rota da tela conforme o menu usado: project/projects (módulo Projetos) ou financial/projects (Financeiro). */
    public static function rota(string $tela = 'projects'): string
    {
        return (strpos(trim(uri_string(), '/'), 'project/') === 0 ? 'project/' : 'financial/') . $tela;
    }

    private function semPermissao(string $codigo)
    {
        if (has_permission($codigo)) {
            return null;
        }

        session()->setFlashdata('error_permissao', aviso_permissao($codigo));

        if ($codigo !== self::PERMISSAO_CONSULTAR && has_permission(self::PERMISSAO_CONSULTAR)) {
            return redirect()->to(base_url(self::rota()));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, '/projects') === false ? $anterior : base_url('modulos'));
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
        $this->scripts_m[] = '/dist/js/financial/projects/index.js';
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR);
        return $this->tela('financial/projects/index');
    }

    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/financial/projects/create.js';
        return $this->tela('financial/projects/form');
    }

    public function edit($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/financial/projects/edit.js';
        $this->context['id'] = $id;
        return $this->tela('financial/projects/form');
    }

    public function view($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/financial/projects/view.js';
        $this->context['id'] = $id;
        return $this->tela('financial/projects/form');
    }

    /**
     * Exporta projetos com os mesmos filtros, filtro avançado e ordem da listagem.
     * GET financial/projects/exportar/{csv|xlsx|pdf}?texto=&ativo=&modelo=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
     * modelo=S exporta os modelos de projeto (sem ele, só os projetos, como a listagem).
     * Planilha e CSV seguem as colunas escolhidas na grid; o PDF mantém o layout do relatório.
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

        $g = fn($c) => trim((string) $this->request->getGet($c));
        $ativo = in_array($g('ativo'), ['S', 'N', ''], true) ? $g('ativo') : 'S';
        $modelo = $g('modelo') === 'S' ? 'S' : '';
        // Ordem: os campos fixos ou uma das colunas escolhidas na grid (a API confere pelo catálogo)
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) || in_array($g('ordem'), explode(',', $colunas), true) ? $g('ordem') : 'descricao';
        $direcao = $g('direcao') === 'desc' ? 'desc' : 'asc';

        $resposta = $this->curl->request('GET', 'projeto/', [
            'http_errors' => false,
            'query' => array_merge(array_filter(['texto' => $g('texto'), 'ativo' => $ativo, 'modelo' => $modelo, 'avancado' => $g('avancado'), 'colunas' => $colunas], fn($v) => $v !== ''), [
                'offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        // Filtro avançado inválido: a API explica o problema
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação de projetos agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = ($modelo === 'S' ? 'modelos-de-projeto-' : 'projetos-') . date('Ymd-Hi');
        $partes = [['S' => 'Ativos', 'N' => 'Inativos'][$ativo] ?? 'Ativos e inativos'];
        if ($modelo === 'S') {
            array_unshift($partes, 'Modelos de projeto');
        }
        if ($g('texto') !== '') {
            $partes[] = 'Busca: "' . $g('texto') . '"';
        }
        if ($g('avancado') !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($g('avancado_texto') !== '' ? $g('avancado_texto') : 'sim', 0, 400, '…');
        }
        $descricaoFiltros = implode(' · ', $partes);
        $situacao = fn($r) => ($r->ativo ?? 'S') === 'N' ? 'Inativo' : 'Ativo';
        $vinculo = fn($codigo, $nome) => (int) $codigo > 0 ? trim((string) ($nome ?? '')) : '';

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Cód.', 'largura' => '7%', 'classe' => 'num'],
                ['titulo' => 'Projeto', 'largura' => '26%'],
                ['titulo' => 'Status', 'largura' => '11%'],
                ['titulo' => 'Cliente', 'largura' => '17%'],
                ['titulo' => 'Responsável', 'largura' => '11%'],
                ['titulo' => 'Início est.', 'largura' => '9%'],
                ['titulo' => 'Fim est.', 'largura' => '9%'],
                ['titulo' => 'Situação', 'largura' => '10%'],
            ];
            $linhas = array_map(fn($r) => [
                $r->id_projeto, $r->descricao, $vinculo($r->lig_id_status ?? 0, $r->nome_status ?? ''), $vinculo($r->lig_id_cliente ?? 0, $r->nome_cliente ?? ''),
                $vinculo($r->lig_id_responsavel ?? 0, $r->nome_responsavel ?? ''), self::data($r->data_inicio_estimado ?? null), self::data($r->data_fim_estimado ?? null), $situacao($r),
            ], $dados->data);
            return $exportacao->pdf($arquivo, $modelo === 'S' ? 'Relação de modelos de projeto' : 'Relação de projetos', $colunasPdf, $linhas, $descricaoFiltros);
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('projetos', explode(',', $colunas), $dados->data, $colunasTexto, [
                'projeto' => fn($c) => [['Projeto', fn($r) => $r->descricao, false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Projetos', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        $linhas = [['Código', 'Projeto', 'Status', 'Cliente', 'Centro de custo', 'Responsável', 'Início estimado', 'Fim estimado', 'Início real', 'Fim real', 'Lançamentos', 'Situação', 'Data de cadastro']];
        foreach ($dados->data as $r) {
            $linhas[] = [
                $r->id_projeto, $r->descricao, $vinculo($r->lig_id_status ?? 0, $r->nome_status ?? ''), $vinculo($r->lig_id_cliente ?? 0, $r->nome_cliente ?? ''), $vinculo($r->id_centrocusto ?? 0, $r->nome_centro_custo ?? ''),
                $vinculo($r->lig_id_responsavel ?? 0, $r->nome_responsavel ?? ''), self::data($r->data_inicio_estimado ?? null), self::data($r->data_fim_estimado ?? null),
                self::data($r->data_inicio_real ?? null), self::data($r->data_fim_real ?? null), $r->qtd_lancamentos ?? 0, $situacao($r), self::data($r->data_cadastro ?? null),
            ];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Projetos', $linhas, $descricaoFiltros, [], 'C2');
    }

    // Datas "0000-00-00" do desktop ficam em branco
    private static function data($data): string
    {
        return $data && substr((string) $data, 0, 4) > '1900' ? date('d/m/Y', strtotime(substr((string) $data, 0, 10))) : '';
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }

}
