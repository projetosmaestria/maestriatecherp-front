<?php

namespace App\Controllers\General;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

class Vehicles extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Cadastros > Veículos > 006 - Cadastro
    private const PERMISSAO_CONSULTAR = '006.01';
    private const PERMISSAO_NOVO = '006.02';
    private const PERMISSAO_ALTERAR = '006.03';
    private const PERMISSAO_EXCLUIR = '006.04';
    private const PERMISSAO_RELATORIOS = '006.05';
    private const PERMISSAO_OBS_CONSULTAR = '006.06';
    private const PERMISSAO_OBS_EXCLUIR = '006.07';

    // Valores usados pelo SAX desktop
    public const COMBUSTIVEIS = ['GASOLINA', 'ÁLCOOL', 'DIESEL', 'BI-COMBUSTÍVEL', 'GNV', 'ELÉTRICO', 'OUTRO'];
    public const TIPOS_PROPRIETARIO = ['0' => 'TAC agregado', '1' => 'TAC independente', '2' => 'Outros', '3' => 'Próprio'];
    public const TIPOS_RODADO = ['01' => 'Truck', '02' => 'Toco', '03' => 'Cavalo mecânico', '04' => 'Van', '05' => 'Utilitário', '06' => 'Outros'];
    public const TIPOS_CARROCERIA = ['00' => 'Não aplicável', '01' => 'Aberta', '02' => 'Fechada / baú', '03' => 'Granelera', '04' => 'Porta-contêiner', '05' => 'Sider'];
    private const ORDENACOES = ['codigo', 'placa', 'frota', 'ano', 'marca', 'cliente'];

    public function __construct() {
        $this->styles = [
            '/plugins/toastr/toastr.min.css'
        ];

        $this->scripts = [
            '/plugins/toastr/toastr.min.js'
        ];

        $this->context = [
            'pagetitle' => "Veículos",
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];

        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    private function semPermissao(string $codigo, string $acao, string $funcao)
    {
        if (has_permission($codigo)) {
            return null;
        }

        session()->setFlashdata('error_permissao', 'Você não tem permissão para ' . $acao . '.<br><br><b>Solicite a um supervisor a liberação no caminho:</b><br><small>Módulo Parâmetros e Configurações &gt; Colaboradores &gt; Busque o Vendedor &gt; Coluna de Ações &gt; Permissões de Acesso &gt; Aba Venda e Faturamento &gt; Cadastros &gt; Veículos &gt; 006 - Cadastro &gt; Marcar ' . $funcao . '</small>');

        if ($codigo !== self::PERMISSAO_CONSULTAR && has_permission(self::PERMISSAO_CONSULTAR)) {
            return redirect()->to(base_url('general/vehicles'));
        }
        $anterior = previous_url();
        return redirect()->to($anterior && strpos($anterior, 'general/vehicles') === false ? $anterior : base_url('modulos'));
    }

    private function permissoesTela(): array
    {
        return [
            'pode_novo'        => has_permission(self::PERMISSAO_NOVO),
            'pode_alterar'     => has_permission(self::PERMISSAO_ALTERAR),
            'pode_excluir'     => has_permission(self::PERMISSAO_EXCLUIR),
            'pode_relatorio'   => has_permission(self::PERMISSAO_RELATORIOS),
            'pode_obs'         => has_permission(self::PERMISSAO_OBS_CONSULTAR),
            'pode_obs_excluir' => has_permission(self::PERMISSAO_OBS_EXCLUIR),
        ];
    }

    public function index() {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR, 'consultar veículos', 'Consultar (006.01)')) {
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
        $this->scripts_m[] = '/dist/js/general/vehicles/index.js';
        $this->context['combustiveis'] = self::COMBUSTIVEIS;
        $this->context['permissoes'] = $this->permissoesTela();
        return $this->tela('general/vehicles/index');
    }

    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO, 'cadastrar veículos', 'Novo (006.02)')) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/vehicles/create.js';
        return $this->formulario();
    }

    public function edit($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR, 'alterar veículos', 'Alterar (006.03)')) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/vehicles/edit.js';
        $this->context['id'] = $id;
        return $this->formulario();
    }

    public function view($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR, 'consultar veículos', 'Consultar (006.01)')) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/vehicles/view.js';
        $this->context['id'] = $id;
        return $this->formulario();
    }

    private function formulario() {
        $this->context['estados'] = get_uf();
        $this->context['combustiveis'] = self::COMBUSTIVEIS;
        $this->context['tipos_proprietario'] = self::TIPOS_PROPRIETARIO;
        $this->context['tipos_rodado'] = self::TIPOS_RODADO;
        $this->context['tipos_carroceria'] = self::TIPOS_CARROCERIA;
        $this->context['permissoes'] = $this->permissoesTela();
        return $this->tela('general/vehicles/form');
    }

    /**
     * Exporta os veículos com os mesmos filtros e ordem da listagem.
     * GET general/vehicles/exportar/{csv|xlsx|pdf}?texto=&marca_id=&marca=&combustivel=&ordem=&direcao=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao(self::PERMISSAO_RELATORIOS, 'emitir relatórios de veículos', 'Relatórios (006.05)')) {
            return $negado;
        }

        $filtros = [
            'texto'       => trim((string) $this->request->getGet('texto')),
            'marca_id'    => (string) (int) $this->request->getGet('marca_id'),
            'marca'       => trim((string) $this->request->getGet('marca')),
            'combustivel' => in_array($this->request->getGet('combustivel'), self::COMBUSTIVEIS, true) ? (string) $this->request->getGet('combustivel') : '',
        ];
        $ordem = in_array($this->request->getGet('ordem'), self::ORDENACOES, true) ? $this->request->getGet('ordem') : 'placa';
        $direcao = $this->request->getGet('direcao') === 'desc' ? 'desc' : 'asc';

        $resposta = $this->curl->request('GET', 'veiculos/', [
            'http_errors' => false,
            'query' => [
                'texto'       => $filtros['texto'],
                'marca_id'    => $filtros['marca_id'] !== '0' ? $filtros['marca_id'] : '',
                'combustivel' => $filtros['combustivel'],
                'offset'      => 0,
                'limit'       => -1,
                'ordem'       => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação de veículos agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'veiculos-' . date('Ymd-Hi');
        $partes = [];
        if ($filtros['marca_id'] !== '0') {
            $partes[] = 'Marca: ' . ($filtros['marca'] !== '' ? $filtros['marca'] : $filtros['marca_id']);
        }
        if ($filtros['combustivel'] !== '') {
            $partes[] = 'Combustível: ' . $filtros['combustivel'];
        }
        if ($filtros['texto'] !== '') {
            $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        }
        $descricaoFiltros = $partes ? implode(' · ', $partes) : 'Todos os veículos';
        $cliente = fn($v) => $v->cliente && $v->cliente->nome ? ($v->cliente->apelido ?: $v->cliente->nome) : '';
        $fornecedor = fn($f) => $f ? ($f->nome_fantasia ?: $f->razao_social) : '';

        if ($formato === 'pdf') {
            $colunas = [
                ['titulo' => 'Placa', 'largura' => '12%', 'classe' => 'num'],
                ['titulo' => 'Marca / modelo', 'largura' => '28%'],
                ['titulo' => 'Ano', 'largura' => '7%', 'classe' => 'num'],
                ['titulo' => 'Combustível', 'largura' => '13%'],
                ['titulo' => 'Cliente', 'largura' => '28%'],
                ['titulo' => 'Frota', 'largura' => '12%'],
            ];
            $linhas = array_map(fn($v) => [
                ['texto' => $v->placa, 'sub' => $v->uf_placa ?: ''],
                ['texto' => $v->modelo->descricao ?: '—', 'sub' => $v->marca->descricao ?: ''],
                $v->ano ?: '—',
                $v->combustivel,
                $cliente($v) ?: '—',
                $v->frota ?: '—',
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de veículos', $colunas, $linhas, $descricaoFiltros, 'landscape');
        }

        $linhas = [['Código', 'Placa', 'UF', 'Renavam', 'Marca', 'Modelo', 'Ano', 'Combustível', 'Frota', 'Cliente', 'Transportadora',
            'Tipo de proprietário', 'Peso (kg)', 'Tara (kg)', 'Controle de revisão', 'Tipo de rodado', 'Tipo de carroceria', 'Placa do reboque', 'Data de cadastro']];
        foreach ($dados->data as $v) {
            $linhas[] = [
                $v->codigo, $v->placa, $v->uf_placa, $v->renavam, $v->marca->descricao, $v->modelo->descricao, $v->ano, $v->combustivel, $v->frota,
                $cliente($v), $fornecedor($v->transportadora), self::TIPOS_PROPRIETARIO[(string) $v->tipo_proprietario] ?? '',
                $v->peso, $v->tara, $v->controle_revisao === 'HORAS' ? 'Horas' : 'Quilômetros',
                self::TIPOS_RODADO[$v->tipo_rodado] ?? '', self::TIPOS_CARROCERIA[$v->tipo_carroceria] ?? '', $v->reboque_placa,
                $v->data_cadastro ? implode('/', array_reverse(explode('-', $v->data_cadastro))) : '',
            ];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Veículos', $linhas, $descricaoFiltros, [2, 4], 'C2');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }

}
