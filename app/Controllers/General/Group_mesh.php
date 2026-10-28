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
        $anterior = previous_url();
        return redirect()->to($anterior && strpos($anterior, 'general/group_mesh') === false ? $anterior : base_url('modulos'));
    }

    public function index() {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }

        $this->styles[] = '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css';
        array_unshift($this->scripts,
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
            '/plugins/datatables-checkboxes/js/dataTables.checkboxes.min.js'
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

        $texto = trim((string) $this->request->getGet('texto'));
        $ativo = in_array($this->request->getGet('ativo'), ['S', 'N', ''], true) ? $this->request->getGet('ativo') : 'S';
        $ordem = in_array($this->request->getGet('ordem'), self::ORDENACOES, true) ? $this->request->getGet('ordem') : 'nome';
        $direcao = $this->request->getGet('direcao') === 'desc' ? 'desc' : 'asc';

        $resposta = $this->curl->request('GET', 'rede_grupo/', [
            'http_errors' => false,
            'query' => ['texto' => $texto, 'ativo' => $ativo, 'offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]])],
        ]);
        $dados = json_decode((string) $resposta->getBody());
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
        $descricaoFiltros = implode(' · ', $partes);
        $centro = fn($r) => $r->centro_custo_id ? $r->centro_custo_id . ($r->centro_custo_nome ? ' - ' . $r->centro_custo_nome : '') : '';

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
