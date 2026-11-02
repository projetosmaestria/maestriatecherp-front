<?php

namespace App\Controllers\General;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

class Status extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Onde o status aparece no SAX Web (filtro "Usado em" da listagem)
    private const USOS = [
        'exibir_em_orcamentos'   => ['nome' => 'Orçamentos'],
        'exibir_em_pedidos'      => ['nome' => 'Pedidos'],
        'aprovar_ordem_servico'  => ['nome' => 'Aprovação de O.S.'],
        'site'                   => ['nome' => 'Site'],
        'visivel_cliente_online' => ['nome' => 'Cliente online'],
    ];
    // Usos de outros módulos (gravados como "True"/"False")
    private const OUTROS_USOS = [
        'status_projeto'     => 'Projetos',
        'mostrar_financeiro' => 'Financeiro',
        'mostrar_fase'       => 'CRM: fase',
        'mostrar_lead'       => 'CRM: lead',
        'encerra_estrategia' => 'CRM: encerra estratégia',
    ];
    private const ORDENACOES = ['codigo', 'descricao', 'ordem', 'situacao'];

    // Parâmetros > Colaboradores > Configurar Permissões > Venda e Faturamento > Cadastros > 1004 - Status
    private const PERMISSAO_CONSULTAR = '1004.01';
    private const PERMISSAO_NOVO = '1004.02';
    private const PERMISSAO_ALTERAR = '1004.03';
    private const PERMISSAO_EXCLUIR = '1004.04';
    private const PERMISSAO_RELATORIOS = '1004.05';

    public function __construct() {
        $this->styles = [
            '/plugins/toastr/toastr.min.css'
        ];

        $this->scripts = [
            '/plugins/toastr/toastr.min.js'
        ];

        $this->context = [
            'pagetitle' => "Status",
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];

        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    /**
     * Redireciona com a mensagem padrão de permissão quando o colaborador não tem o código informado.
     * Sem acesso à listagem, volta para a página anterior (ou para a escolha de módulos).
     */
    private function semPermissao(string $codigo)
    {
        if (has_permission($codigo)) {
            return null;
        }

        session()->setFlashdata('error_permissao', aviso_permissao($codigo));

        if ($codigo !== self::PERMISSAO_CONSULTAR && has_permission(self::PERMISSAO_CONSULTAR)) {
            return redirect()->to(base_url('general/status'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'general/status') === false ? $anterior : base_url('modulos'));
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
        $this->scripts_m[] = '/dist/js/general/status/index.js';
        $this->context['usos'] = self::USOS;
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR);
        return $this->tela('general/status/index');
    }

    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/status/create.js';
        return $this->tela('general/status/form');
    }

    public function edit($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/status/edit.js';
        $this->context['id'] = $id;
        return $this->tela('general/status/form');
    }

    public function view($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/status/view.js';
        $this->context['id'] = $id;
        return $this->tela('general/status/form');
    }

    /**
     * Exporta os status com os mesmos filtros e ordem da listagem.
     * GET general/status/exportar/{csv|xlsx|pdf}?texto=&situacao=&uso=&ordem=&direcao=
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
            'texto'    => trim((string) $this->request->getGet('texto')),
            'situacao' => (string) ($this->request->getGet('situacao') ?? 'True'),
            'uso'      => array_key_exists((string) $this->request->getGet('uso'), self::USOS) ? (string) $this->request->getGet('uso') : '',
        ];
        $ordem = in_array($this->request->getGet('ordem'), self::ORDENACOES, true) ? $this->request->getGet('ordem') : 'ordem';
        $direcao = $this->request->getGet('direcao') === 'desc' ? 'desc' : 'asc';

        $resposta = $this->curl->request('GET', 'status/', [
            'http_errors' => false,
            'query' => [
                'texto'    => $filtros['texto'],
                'situacao' => $filtros['situacao'],
                'uso'      => $filtros['uso'],
                'offset'   => 0,
                'limit'    => -1,
                'ordem'    => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação de status agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'status-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros);

        if ($formato === 'pdf') {
            $colunas = [
                ['titulo' => 'Cód.', 'largura' => '7%', 'classe' => 'num'],
                ['titulo' => 'Status', 'largura' => '33%'],
                ['titulo' => 'Usado em', 'largura' => '42%'],
                ['titulo' => 'Ordem', 'largura' => '8%', 'classe' => 'num'],
                ['titulo' => 'Situação', 'largura' => '10%'],
            ];
            $linhas = array_map(fn($s) => [
                $s->codigo,
                ['texto' => $s->descricao, 'cor' => self::corHex($s->cor)],
                implode(', ', $this->usosMarcados($s)) ?: '—',
                $s->ordem ?? '—',
                ($s->situacao ?? '') === 'True' ? 'Ativo' : 'Inativo',
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de status', $colunas, $linhas, $descricaoFiltros);
        }

        $linhas = [array_merge(['Código', 'Descrição', 'Cor (#RRGGBB)', 'Ordem', 'Situação'],
            array_column(self::USOS, 'nome'), array_values(self::OUTROS_USOS), ['Data de cadastro', 'Data de alteração'])];
        foreach ($dados->data as $s) {
            $linha = [$s->codigo, $s->descricao, self::corHex($s->cor), $s->ordem ?? '', ($s->situacao ?? '') === 'True' ? 'Ativo' : 'Inativo'];
            foreach (array_keys(self::USOS) as $campo) {
                $linha[] = ($s->$campo ?? '') === 'S' ? 'Sim' : 'Não';
            }
            foreach (array_keys(self::OUTROS_USOS) as $campo) {
                $linha[] = ($s->$campo ?? '') === 'True' ? 'Sim' : 'Não';
            }
            $linha[] = self::data($s->data_cadastro ?? null);
            $linha[] = self::data($s->data_alteracao ?? null);
            $linhas[] = $linha;
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Status', $linhas, $descricaoFiltros, [3], 'C2');
    }

    private function usosMarcados($s): array
    {
        $usos = [];
        foreach (self::USOS as $campo => $uso) {
            if (($s->$campo ?? '') === 'S') {
                $usos[] = $uso['nome'];
            }
        }
        foreach (self::OUTROS_USOS as $campo => $nome) {
            if (($s->$campo ?? '') === 'True') {
                $usos[] = $nome;
            }
        }
        return $usos;
    }

    private function descreverFiltros(array $filtros): string
    {
        $partes = [['True' => 'Ativos', 'False' => 'Inativos'][$filtros['situacao']] ?? 'Ativos e inativos'];
        if ($filtros['uso'] !== '') {
            $partes[] = 'Usados em: ' . self::USOS[$filtros['uso']]['nome'];
        }
        if ($filtros['texto'] !== '') {
            $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        }
        return implode(' · ', $partes);
    }

    // Cor gravada pelo SAX desktop (TColor do Delphi, inteiro BGR) para #RRGGBB
    private static function corHex($cor): string
    {
        $valor = (int) $cor;
        return sprintf('#%02x%02x%02x', $valor & 0xFF, ($valor >> 8) & 0xFF, ($valor >> 16) & 0xFF);
    }

    // Datas "0000-00-00" do desktop ficam em branco
    private static function data($data): string
    {
        return $data && strtotime($data) > 0 && substr($data, 0, 4) !== '0000' ? date('d/m/Y', strtotime($data)) : '';
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }

}
