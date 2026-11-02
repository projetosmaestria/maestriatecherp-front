<?php

namespace App\Controllers\General;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

class Group_mesh extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Cadastros > Clientes > 351 - Redes/Grupos
    private const PERMISSAO_CONSULTAR = '351.01';
    private const PERMISSAO_NOVO = '351.02';
    private const PERMISSAO_ALTERAR = '351.03';
    private const PERMISSAO_EXCLUIR = '351.04';
    private const PERMISSAO_RELATORIOS = '351.05';

    private const ORDENACOES = ['codigo', 'nome', 'ativo', 'data_cadastro', 'qtd_clientes'];

    public function __construct() {
        $this->styles = [
            '/plugins/toastr/toastr.min.css'
        ];

        $this->scripts = [
            '/plugins/toastr/toastr.min.js'
        ];

        $this->context = [
            'pagetitle' => "Redes e grupos",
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
            return redirect()->to(base_url('general/group_mesh'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'general/group_mesh') === false ? $anterior : base_url('modulos'));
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
        $this->scripts_m[] = '/dist/js/general/group_mesh/index.js';
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR);
        return $this->tela('general/group_mesh/index');
    }

    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/group_mesh/create.js';
        return $this->tela('general/group_mesh/form');
    }

    public function edit($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/group_mesh/edit.js';
        $this->context['id'] = $id;
        return $this->tela('general/group_mesh/form');
    }

    public function view($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/group_mesh/view.js';
        $this->context['id'] = $id;
        return $this->tela('general/group_mesh/form');
    }

    /**
     * Exporta as redes/grupos com os mesmos filtros e ordem da listagem.
     * GET general/group_mesh/exportar/{csv|xlsx|pdf}?texto=&ativo=&ordem=&direcao=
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
        $texto = $g('texto');
        $ativo = in_array($g('ativo'), ['S', 'N', ''], true) ? $g('ativo') : 'S';
        // Ordem: os campos fixos ou uma das colunas escolhidas na grid (a API confere pelo catálogo)
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) || in_array($g('ordem'), explode(',', $colunas), true) ? $g('ordem') : 'nome';
        $direcao = $g('direcao') === 'desc' ? 'desc' : 'asc';

        $resposta = $this->curl->request('GET', 'rede_grupo/', [
            'http_errors' => false,
            'query' => array_filter(['avancado' => $g('avancado'), 'colunas' => $colunas], fn($v) => $v !== '') + [
                'texto' => $texto, 'ativo' => $ativo, 'offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        // Filtro avançado inválido: a API explica o problema
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação de redes/grupos agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'redes-grupos-' . date('Ymd-Hi');
        $partes = [['S' => 'Ativas', 'N' => 'Inativas'][$ativo] ?? 'Ativas e inativas'];
        if ($texto !== '') {
            $partes[] = 'Busca: "' . $texto . '"';
        }
        if ($g('avancado') !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($g('avancado_texto') !== '' ? $g('avancado_texto') : 'sim', 0, 400, '…');
        }
        $descricaoFiltros = implode(' · ', $partes);
        $centro = fn($r) => $r->centro_custo_id ? $r->centro_custo_id . ($r->centro_custo_nome ? ' - ' . $r->centro_custo_nome : '') : '';
        $situacao = fn($r) => ($r->ativo ?? 'S') === 'N' ? 'Inativa' : 'Ativa';

        if ($formato === 'pdf') {
            $colunas = [
                ['titulo' => 'Cód.', 'largura' => '8%', 'classe' => 'num'],
                ['titulo' => 'Rede/grupo', 'largura' => '34%'],
                ['titulo' => 'E-mail', 'largura' => '22%'],
                ['titulo' => 'Centro de custo', 'largura' => '18%'],
                ['titulo' => 'Clientes', 'largura' => '9%', 'classe' => 'num'],
                ['titulo' => 'Situação', 'largura' => '9%'],
            ];
            $linhas = array_map(fn($r) => [$r->codigo, $r->nome, $r->email ?? '', $centro($r), $r->qtd_clientes ?? 0, ($r->ativo ?? 'S') === 'N' ? 'Inativa' : 'Ativa'], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de redes/grupos', $colunas, $linhas, $descricaoFiltros);
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('redes_grupos', explode(',', $colunas), $dados->data, $colunasTexto, [
                'rede'         => fn($c) => [['Rede/grupo', fn($r) => $r->nome, false], ['E-mail', fn($r) => $r->email ?? '', false]],
                'centro_custo' => fn($c) => [['Centro de custo', $centro, false]],
                'situacao'     => fn($c) => [['Situação', $situacao, false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Redes e grupos', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        $linhas = [['Código', 'Rede/grupo', 'E-mail', 'Centro de custo', 'Clientes', 'Situação', 'Data de cadastro']];
        foreach ($dados->data as $r) {
            $data = substr((string) ($r->data_cadastro ?? ''), 0, 10);
            $linhas[] = [$r->codigo, $r->nome, $r->email ?? '', $centro($r), $r->qtd_clientes ?? 0, ($r->ativo ?? 'S') === 'N' ? 'Inativa' : 'Ativa',
                preg_match('/^\d{4}-\d{2}-\d{2}$/', $data) && $data !== '0000-00-00' ? implode('/', array_reverse(explode('-', $data))) : ''];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Redes e grupos', $linhas, $descricaoFiltros, [], 'C2');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }

}
