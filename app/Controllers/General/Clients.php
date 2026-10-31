<?php

namespace App\Controllers\General;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

class Clients extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Cadastros > Clientes > 001 - Cadastro
    private const PERMISSAO_CONSULTAR = '001.01';
    private const PERMISSAO_NOVO = '001.02';
    private const PERMISSAO_ALTERAR = '001.03';
    private const PERMISSAO_EXCLUIR = '001.04';
    private const PERMISSAO_RELATORIOS = '001.05';

    private const ORDENACOES = ['codigo', 'nome', 'apelido', 'doc', 'cidade', 'estado', 'data_cadastro', 'ativo'];

    public function __construct() {
        $this->styles = [
            '/plugins/toastr/toastr.min.css'
        ];

        $this->scripts = [
            '/plugins/toastr/toastr.min.js'
        ];

        $this->context = [
            'pagetitle' => "Clientes",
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
            return redirect()->to(base_url('general/clients'));
        }
        $anterior = previous_url();
        return redirect()->to($anterior && strpos($anterior, 'general/clients') === false ? $anterior : base_url('modulos'));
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
        $this->scripts_m[] = '/dist/js/general/clients/index.js';
        $this->context['estados'] = get_uf();
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR);
        // Sem "Ver clientes de outros vendedores" a listagem já vem só com a carteira do usuário
        $this->context['ve_outros'] = has_permission('001.18');
        return $this->tela('general/clients/index');
    }

    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/clients/create.js';
        return $this->formulario();
    }

    public function edit($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/clients/edit.js';
        $this->context['id'] = $id;
        return $this->formulario();
    }

    public function view($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/clients/view.js';
        $this->context['id'] = $id;
        return $this->formulario();
    }

    /** Posição do cliente (Mais ações): compras, financeiro, pedidos em aberto e produtos (permissão 001.27). */
    public function posicao($id) {
        if ($negado = $this->semPermissao('001.27')) {
            return $negado;
        }
        $this->scripts[] = '/plugins/chart.js/Chart.min.js';
        $this->scripts_m[] = '/dist/js/general/clients/posicao.js';
        $this->context['pagetitle'] = 'Posição do cliente';
        $this->context['id'] = (int) $id;
        return $this->tela('general/clients/posicao');
    }

    private function formulario() {
        $this->context['estados'] = get_uf();
        return $this->tela('general/clients/form');
    }

    /**
     * Exporta os clientes com os mesmos filtros e ordem da listagem (respeitando a carteira do vendedor na API).
     * GET general/clients/exportar/{csv|xlsx|pdf}?texto=&ativo=&tipo=&estado=&vendedor_id=&vendedor=&rede_grupo_id=&rede=&ordem=&direcao=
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
        $filtros = [
            'texto'         => $g('texto'),
            'ativo'         => in_array($g('ativo'), ['S', 'N', ''], true) ? $g('ativo') : 'S',
            'tipo'          => in_array($g('tipo'), ['F', 'J'], true) ? $g('tipo') : '',
            'estado'        => preg_match('/^[A-Z]{2}$/', $g('estado')) ? $g('estado') : '',
            'vendedor_id'   => (string) (int) $g('vendedor_id'),
            'vendedor'      => $g('vendedor'),
            'rede_grupo_id' => (string) (int) $g('rede_grupo_id'),
            'rede'          => $g('rede'),
            'avancado'      => $g('avancado'),
            'avancado_texto' => $g('avancado_texto'),
        ];
        // Ordem: os campos fixos ou uma das colunas escolhidas na grid (a API confere pelo catálogo)
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) || in_array($g('ordem'), explode(',', $colunas), true) ? $g('ordem') : 'nome';
        $direcao = $g('direcao') === 'desc' ? 'desc' : 'asc';

        $resposta = $this->curl->request('GET', 'cliente/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_filter(['avancado' => $filtros['avancado'], 'colunas' => $colunas], fn($v) => $v !== '') + [
                'texto'         => $filtros['texto'],
                'ativo'         => $filtros['ativo'],
                'tipo'          => $filtros['tipo'],
                'estado'        => $filtros['estado'],
                'vendedor_id'   => $filtros['vendedor_id'] !== '0' ? $filtros['vendedor_id'] : '',
                'rede_grupo_id' => $filtros['rede_grupo_id'] !== '0' ? $filtros['rede_grupo_id'] : '',
                'offset'        => 0,
                'limit'         => -1,
                'ordem'         => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        // Filtro avançado inválido: a API explica o problema
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação de clientes agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'clientes-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros);
        $telefone = fn($c) => self::telefoneValido($c->telefone ?? '') ?: (self::telefoneValido($c->celular ?? '') ?: self::telefoneValido($c->telefone_res ?? ''));

        if ($formato === 'pdf') {
            $colunas = [
                ['titulo' => 'Cód.', 'largura' => '7%', 'classe' => 'num'],
                ['titulo' => 'Cliente', 'largura' => '35%'],
                ['titulo' => 'CPF/CNPJ', 'largura' => '15%', 'classe' => 'num'],
                ['titulo' => 'Cidade/UF', 'largura' => '17%'],
                ['titulo' => 'Telefone', 'largura' => '13%', 'classe' => 'num'],
                ['titulo' => 'Vendedor', 'largura' => '13%'],
            ];
            $linhas = array_map(fn($c) => [
                $c->codigo,
                ['texto' => self::textoValido($c->apelido) ?: $c->nome, 'sub' => self::textoValido($c->apelido) && $c->apelido !== $c->nome ? $c->nome : ''],
                $c->doc,
                trim(($c->cidade ?? '') . ($c->estado ? ' - ' . $c->estado : '')),
                $telefone($c),
                $c->vendedor_nome ?? '',
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de clientes', $colunas, $linhas, $descricaoFiltros, 'landscape');
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('clientes', explode(',', $colunas), $dados->data, $colunasTexto, [
                'cliente'   => fn($col) => [
                    ['Nome fantasia / apelido', fn($c) => self::textoValido($c->apelido ?? ''), false],
                    ['Razão social / nome', fn($c) => trim((string) ($c->nome ?? '')), false],
                ],
                'documento' => fn($col) => [['Tipo', fn($c) => ($c->tipo ?? '') === 'F' ? 'Física' : 'Jurídica', false], [$col->rotulo, fn($c) => (string) ($c->doc ?? ''), true]],
                'cidade'    => fn($col) => [['Cidade', fn($c) => trim((string) ($c->cidade ?? '')), false], ['UF', fn($c) => trim((string) ($c->estado ?? '')), false]],
                'telefone'  => fn($col) => [[$col->rotulo, $col->coluna === 'telefone' ? $telefone : fn($c) => self::telefoneValido($c->{$col->dado} ?? ''), true]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Clientes', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        $linhas = [['Código', 'Tipo', 'Razão social / nome', 'Nome fantasia / apelido', 'CPF/CNPJ', 'IE/RG', 'Telefone', 'Celular', 'E-mail', 'CEP', 'Endereço', 'Número', 'Complemento', 'Bairro', 'Cidade', 'UF', 'Vendedor', 'Rede/grupo', 'Situação', 'Data de cadastro']];
        foreach ($dados->data as $c) {
            $linhas[] = [
                $c->codigo, ($c->tipo ?? '') === 'F' ? 'Física' : 'Jurídica', $c->nome, $c->apelido, $c->doc, $c->rg,
                self::telefoneValido($c->telefone ?? ''), self::telefoneValido($c->celular ?? ''), $c->email, $c->cep,
                $c->endereco, $c->numero, $c->complemento, $c->bairro, $c->cidade, $c->estado,
                $c->vendedor_nome ?? '', $c->rede_grupo_nome ?? '', ($c->ativo ?? 'S') === 'N' ? 'Inativo' : 'Ativo',
                self::data($c->data_cadastro ?? null),
            ];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Clientes', $linhas, $descricaoFiltros, [5, 6, 7, 8, 10], 'D2');
    }

    private function descreverFiltros(array $f): string
    {
        $partes = [['S' => 'Ativos', 'N' => 'Inativos'][$f['ativo']] ?? 'Ativos e inativos'];
        if ($f['tipo'] !== '') {
            $partes[] = $f['tipo'] === 'F' ? 'Pessoas físicas' : 'Pessoas jurídicas';
        }
        if ($f['estado'] !== '') {
            $partes[] = 'UF: ' . $f['estado'];
        }
        if ($f['vendedor_id'] !== '0') {
            $partes[] = 'Vendedor: ' . ($f['vendedor'] !== '' ? $f['vendedor'] : $f['vendedor_id']);
        }
        if ($f['rede_grupo_id'] !== '0') {
            $partes[] = 'Rede/grupo: ' . ($f['rede'] !== '' ? $f['rede'] : $f['rede_grupo_id']);
        }
        if ($f['texto'] !== '') {
            $partes[] = 'Busca: "' . $f['texto'] . '"';
        }
        if (($f['avancado'] ?? '') !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($f['avancado_texto'] !== '' ? $f['avancado_texto'] : 'sim', 0, 400, '…');
        }
        return implode(' · ', $partes);
    }

    // Valores de preenchimento do desktop ("(  )    -", "(00)0000-0000") ficam vazios
    private static function telefoneValido($t): string
    {
        $d = preg_replace('/\D/', '', (string) $t);
        return strlen($d) >= 10 && preg_match('/[1-9]/', substr($d, 2)) ? (string) $t : '';
    }

    private static function textoValido($t): string
    {
        return preg_match('/[\p{L}\p{N}]/u', (string) $t) ? trim((string) $t) : '';
    }

    private static function data($data): string
    {
        $dia = substr((string) $data, 0, 10);
        return preg_match('/^\d{4}-\d{2}-\d{2}$/', $dia) && $dia !== '0000-00-00' ? implode('/', array_reverse(explode('-', $dia))) : '';
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }

}
