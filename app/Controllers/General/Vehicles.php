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

    private function semPermissao(string $codigo)
    {
        if (has_permission($codigo)) {
            return null;
        }

        session()->setFlashdata('error_permissao', aviso_permissao($codigo));

        if ($codigo !== self::PERMISSAO_CONSULTAR && has_permission(self::PERMISSAO_CONSULTAR)) {
            return redirect()->to(base_url('general/vehicles'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'general/vehicles') === false ? $anterior : base_url('modulos'));
    }

    // Só o que muda o comportamento da tela; os demais botões ficam visíveis e avisam no clique (bloqueio_permissao)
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
        $this->scripts_m[] = '/dist/js/general/vehicles/index.js';
        $this->context['combustiveis'] = self::COMBUSTIVEIS;
        $this->context['permissoes'] = $this->permissoesTela();
        return $this->tela('general/vehicles/index');
    }

    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/vehicles/create.js';
        return $this->formulario();
    }

    public function edit($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/vehicles/edit.js';
        $this->context['id'] = $id;
        return $this->formulario();
    }

    public function view($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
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
        if ($negado = $this->semPermissao(self::PERMISSAO_RELATORIOS)) {
            return $negado;
        }

        $filtros = [
            'texto'       => trim((string) $this->request->getGet('texto')),
            'marca_id'    => (string) (int) $this->request->getGet('marca_id'),
            'marca'       => trim((string) $this->request->getGet('marca')),
            'combustivel' => in_array($this->request->getGet('combustivel'), self::COMBUSTIVEIS, true) ? (string) $this->request->getGet('combustivel') : '',
            'avancado'    => trim((string) $this->request->getGet('avancado')),
            'avancado_texto' => trim((string) $this->request->getGet('avancado_texto')),
        ];
        // Ordem: os campos fixos ou uma das colunas escolhidas na grid (a API confere pelo catálogo)
        $colunas = preg_match('/^[a-z_,]+$/', (string) $this->request->getGet('colunas')) ? (string) $this->request->getGet('colunas') : '';
        $ordem = (string) $this->request->getGet('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'placa';
        $direcao = $this->request->getGet('direcao') === 'desc' ? 'desc' : 'asc';

        $resposta = $this->curl->request('GET', 'veiculos/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_filter(['avancado' => $filtros['avancado'], 'colunas' => $colunas], fn($v) => $v !== '') + [
                'texto'       => $filtros['texto'],
                'marca_id'    => $filtros['marca_id'] !== '0' ? $filtros['marca_id'] : '',
                'combustivel' => $filtros['combustivel'],
                'offset'      => 0,
                'limit'       => -1,
                'ordem'       => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        // Filtro avançado inválido: a API explica o problema
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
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
        if ($filtros['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($filtros['avancado_texto'] !== '' ? $filtros['avancado_texto'] : 'sim', 0, 400, '…');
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

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('veiculos', explode(',', $colunas), $dados->data, $colunasTexto, [
                'placa'       => fn($c) => [['Placa', fn($v) => (string) $v->placa, true], ['UF', fn($v) => (string) ($v->uf_placa ?? ''), false]],
                'veiculo'     => fn($c) => [['Marca', fn($v) => $v->marca->descricao ?? '', false], ['Modelo', fn($v) => $v->modelo->descricao ?? '', false]],
                'cliente'     => fn($c) => [[$c->rotulo, $cliente, false]],
                'combustivel' => fn($c) => [[$c->rotulo, fn($v) => (string) ($v->combustivel ?? ''), false]],
                // Cor do desktop (número BGR) em hexadecimal
                'cor'         => fn($c) => [[$c->rotulo, fn($v) => is_numeric($v->cor ?? null) ? sprintf('#%02x%02x%02x', $v->cor & 0xff, ($v->cor >> 8) & 0xff, ($v->cor >> 16) & 0xff) : '', false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Veículos', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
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
