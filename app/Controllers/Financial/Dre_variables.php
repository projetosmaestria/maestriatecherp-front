<?php

namespace App\Controllers\Financial;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Financeiro > Variáveis de DRE: valores usados nos blocos dos modelos, calculados pelo sistema (CMV) ou digitados
 * no DRE Gerencial. Monta as páginas e a exportação; a listagem e a gravação são feitas pelo JS na API
 * (/dre_variavel), que confere as permissões de novo.
 */
class Dre_variables extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Cadastros > Colaboradores > Configurar Permissões > Financeiro > Movimentação > 1006 - Variáveis de DRE
    private const PERMISSAO_CONSULTAR = '1006.01';
    private const PERMISSAO_NOVO = '1006.02';
    private const PERMISSAO_ALTERAR = '1006.03';
    private const PERMISSAO_EXCLUIR = '1006.04';
    private const PERMISSAO_RELATORIOS = '1006.05';

    private const ORDENACOES = ['codigo', 'nome', 'identificador', 'origem', 'descricao', 'data_cadastro', 'ativo'];
    private const ORIGENS = ['C' => 'Calculada pelo sistema', 'D' => 'Digitada no DRE'];
    private const TELA = 'financial/dre_variables';

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];

        $this->context = [
            'pagetitle' => "Variáveis de DRE",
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
        $this->scripts_m[] = '/dist/js/financial/dre_variables/index.js';
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR);
        return $this->tela('financial/dre_variables/index');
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
     * Exporta as variáveis com os mesmos filtros e ordem da listagem.
     * GET financial/dre_variables/exportar/{csv|xlsx|pdf}?texto=&ativo=&origem=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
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

        $ativo = (string) ($this->request->getGet('ativo') ?? 'S');
        $origem = (string) $this->request->getGet('origem');
        $filtros = [
            'texto' => trim((string) $this->request->getGet('texto')),
            'ativo' => in_array($ativo, ['S', 'N'], true) ? $ativo : '',
            'origem' => isset(self::ORIGENS[$origem]) ? $origem : '',
            'avancado' => trim((string) $this->request->getGet('avancado')),
            'avancado_texto' => trim((string) $this->request->getGet('avancado_texto')),
        ];
        $colunas = preg_match('/^[a-z_,]+$/', (string) $this->request->getGet('colunas')) ? (string) $this->request->getGet('colunas') : '';
        $ordem = (string) $this->request->getGet('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'nome';
        $direcao = $this->request->getGet('direcao') === 'desc' ? 'desc' : 'asc';
        $padrao = 'codigo,nome,origem,modelos,data_cadastro,ativo';
        $pedidas = $formato === 'pdf' ? $padrao : ($colunas ?: $padrao);

        $resposta = $this->curl->request('GET', 'dre_variavel/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_filter(['avancado' => $filtros['avancado'], 'origem' => $filtros['origem']], fn($v) => $v !== '') + [
                'texto'   => $filtros['texto'],
                'ativo'   => $filtros['ativo'],
                'colunas' => $pedidas,
                'offset'  => 0,
                'limit'   => -1,
                'ordem'   => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação de variáveis de DRE agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'variaveis-de-dre-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros);

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Cód.', 'largura' => '7%', 'classe' => 'num'],
                ['titulo' => 'Variável', 'largura' => '38%'],
                ['titulo' => 'Origem', 'largura' => '20%'],
                ['titulo' => 'Modelos', 'largura' => '10%', 'classe' => 'num'],
                ['titulo' => 'Cadastro', 'largura' => '12%', 'classe' => 'num'],
                ['titulo' => 'Situação', 'largura' => '13%'],
            ];
            $linhas = array_map(fn($v) => [
                $v->codigo,
                ['texto' => $v->nome, 'sub' => 'Identificador: ' . ($v->identificador ?? '')],
                self::ORIGENS[$v->origem ?? 'D'] ?? '',
                (int) ($v->col_modelos ?? 0),
                self::data($v->data_cadastro ?? null) ?: '—',
                ($v->ativo ?? 'S') === 'N' ? 'Inativa' : 'Ativa',
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Variáveis de DRE', $colunasPdf, $linhas, $descricaoFiltros);
        }

        $linhas = $exportacao->linhasDasColunas('dre_variaveis', explode(',', $pedidas), $dados->data, $colunasTexto, [
            'codigo' => fn($c) => [['Código', fn($v) => (int) $v->codigo, false]],
            'variavel' => fn($c) => [['Variável', fn($v) => (string) $v->nome, false], ['Identificador', fn($v) => (string) ($v->identificador ?? ''), true]],
            'origem' => fn($c) => [['Origem', fn($v) => self::ORIGENS[$v->origem ?? 'D'] ?? '', false]],
            'contagem' => fn($c) => [[$c->rotulo, fn($v) => (int) ($v->{$c->dado} ?? 0), false]],
        ]);
        if (!$linhas) {
            $colunasTexto = [3];
            $linhas = [['Código', 'Variável', 'Identificador', 'Origem', 'Cadastro', 'Situação']];
            foreach ($dados->data as $v) {
                $linhas[] = [$v->codigo, $v->nome, $v->identificador ?? '', self::ORIGENS[$v->origem ?? 'D'] ?? '', self::data($v->data_cadastro ?? null), ($v->ativo ?? 'S') === 'N' ? 'Inativa' : 'Ativa'];
            }
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Variáveis de DRE', $linhas, $descricaoFiltros, $colunasTexto ?? [], 'C2');
    }

    private function descreverFiltros(array $filtros): string
    {
        $partes = [['S' => 'Ativas', 'N' => 'Inativas'][$filtros['ativo']] ?? 'Ativas e inativas'];
        if ($filtros['origem'] !== '') {
            $partes[] = 'Origem: ' . self::ORIGENS[$filtros['origem']];
        }
        if ($filtros['texto'] !== '') {
            $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        }
        if ($filtros['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($filtros['avancado_texto'] !== '' ? $filtros['avancado_texto'] : 'sim', 0, 400, '…');
        }
        return implode(' · ', $partes);
    }

    private static function data($data): string
    {
        return $data && strtotime($data) > 0 && substr($data, 0, 4) !== '0000' ? date('d/m/Y', strtotime(substr($data, 0, 10))) : '';
    }

    private function formulario(string $modo, $id = null) {
        // Lista própria de transações da variável calculada (seleção múltipla)
        $this->styles[] = '/plugins/select2/css/select2.min.css';
        $this->styles[] = '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css';
        array_unshift($this->scripts, '/plugins/select2/js/select2.full.min.js', '/plugins/select2/js/i18n/pt-BR.js');
        $this->scripts_m[] = '/dist/js/financial/dre_variables/' . $modo . '.js';
        if ($id !== null) {
            $this->context['id'] = $id;
        }
        return $this->tela('financial/dre_variables/form');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
