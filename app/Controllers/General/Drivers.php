<?php

namespace App\Controllers\General;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

class Drivers extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Cadastros > Colaboradores > Configurar Permissões > Cadastros > Veículos > 1000 - Motoristas (faixa do Maestria ERP)
    private const PERMISSAO_CONSULTAR = '1000.01';
    private const PERMISSAO_NOVO = '1000.02';
    private const PERMISSAO_ALTERAR = '1000.03';
    private const PERMISSAO_EXCLUIR = '1000.04';
    private const PERMISSAO_RELATORIOS = '1000.05';

    private const SITUACOES_CNH = ['vencida' => 'CNH vencida', 'a_vencer' => 'CNH vence em até 30 dias', 'valida' => 'CNH válida'];
    // Textos curtos do seletor segmentado do filtro (o resumo e o relatório usam os textos completos acima)
    private const ROTULOS_CNH = ['vencida' => 'Vencida', 'a_vencer' => 'A vencer', 'valida' => 'Válida'];
    // Situação da CNH calculada pela API (coluna "Situação da CNH" da grid)
    private const SITUACOES_CNH_API = ['V' => 'Vencida', 'A' => 'Vence em até 30 dias', 'OK' => 'Válida', 'S' => 'Sem validade'];
    private const ORDENACOES = ['codigo', 'nome', 'validade', 'categoria', 'cnh', 'cpf', 'data_cadastro', 'qtd_veiculos'];

    public function __construct() {
        $this->styles = [
            '/plugins/toastr/toastr.min.css'
        ];

        $this->scripts = [
            '/plugins/toastr/toastr.min.js'
        ];

        $this->context = [
            'pagetitle' => "Motoristas",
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
            return redirect()->to(base_url('general/drivers'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'general/drivers') === false ? $anterior : base_url('modulos'));
    }

    private function permissoesTela(): array
    {
        return [
            'pode_excluir'   => has_permission(self::PERMISSAO_EXCLUIR),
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
        $this->scripts_m[] = '/dist/js/general/drivers/index.js';
        $this->context['situacoes_cnh'] = self::SITUACOES_CNH;
        $this->context['rotulos_cnh'] = self::ROTULOS_CNH;
        $this->context['permissoes'] = $this->permissoesTela();
        return $this->tela('general/drivers/index');
    }

    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/drivers/create.js';
        $this->context['permissoes'] = $this->permissoesTela();
        return $this->tela('general/drivers/form');
    }

    public function edit($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/drivers/edit.js';
        $this->context['id'] = $id;
        $this->context['permissoes'] = $this->permissoesTela();
        return $this->tela('general/drivers/form');
    }

    public function view($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/drivers/view.js';
        $this->context['id'] = $id;
        $this->context['permissoes'] = $this->permissoesTela();
        return $this->tela('general/drivers/form');
    }

    /**
     * Exporta os motoristas com os mesmos filtros e ordem da listagem.
     * GET general/drivers/exportar/{csv|xlsx|pdf}?texto=&cnh=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
     * A planilha e o CSV seguem as colunas e a ordem da grid do usuário; o PDF mantém o layout do relatório.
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
            'texto' => trim((string) $this->request->getGet('texto')),
            'cnh'   => array_key_exists((string) $this->request->getGet('cnh'), self::SITUACOES_CNH) ? (string) $this->request->getGet('cnh') : '',
            'avancado' => trim((string) $this->request->getGet('avancado')),
            'avancado_texto' => trim((string) $this->request->getGet('avancado_texto')),
        ];
        // Ordem: os campos fixos ou uma das colunas escolhidas na grid (a API confere pelo catálogo)
        $colunas = preg_match('/^[a-z_,]+$/', (string) $this->request->getGet('colunas')) ? (string) $this->request->getGet('colunas') : '';
        $ordem = (string) $this->request->getGet('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'nome';
        $direcao = $this->request->getGet('direcao') === 'desc' ? 'desc' : 'asc';

        $resposta = $this->curl->request('GET', 'motorista/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_filter(['avancado' => $filtros['avancado'], 'colunas' => $colunas], fn($v) => $v !== '') + [
                'texto'  => $filtros['texto'],
                'cnh'    => $filtros['cnh'],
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
                ->setBody('Não foi possível gerar a exportação de motoristas agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'motoristas-' . date('Ymd-Hi');
        $partes = [];
        if ($filtros['cnh'] !== '') {
            $partes[] = self::SITUACOES_CNH[$filtros['cnh']];
        }
        if ($filtros['texto'] !== '') {
            $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        }
        if ($filtros['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . ($filtros['avancado_texto'] !== '' ? $filtros['avancado_texto'] : 'aplicado');
        }
        $descricaoFiltros = $partes ? implode(' · ', $partes) : 'Todos os motoristas';

        if ($formato === 'pdf') {
            $colunas = [
                ['titulo' => 'Cód.', 'largura' => '7%', 'classe' => 'num'],
                ['titulo' => 'Motorista', 'largura' => '35%'],
                ['titulo' => 'CNH', 'largura' => '18%', 'classe' => 'num'],
                ['titulo' => 'Validade', 'largura' => '20%'],
                ['titulo' => 'Veículos', 'largura' => '10%', 'classe' => 'num'],
                ['titulo' => 'Cadastro', 'largura' => '10%', 'classe' => 'num'],
            ];
            $linhas = array_map(fn($m) => [
                $m->codigo,
                ['texto' => $m->nome, 'sub' => $m->cpf ? 'CPF ' . $m->cpf : ''],
                ['texto' => $m->cnh, 'sub' => $m->categoria ? 'Categoria ' . $m->categoria : ''],
                self::situacaoCnh($m->validade ?? null),
                $m->qtd_veiculos ?? 0,
                self::data($m->data_cadastro ?? null),
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de motoristas', $colunas, $linhas, $descricaoFiltros);
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('motoristas', explode(',', $colunas), $dados->data, $colunasTexto, [
                'codigo'       => fn($c) => [['Código', fn($m) => (int) $m->codigo, false]],
                'motorista'    => fn($c) => [['Nome', fn($m) => (string) $m->nome, false], ['CPF', fn($m) => (string) ($m->cpf ?? ''), true]],
                'cnh'          => fn($c) => [['CNH', fn($m) => (string) ($m->cnh ?? ''), true], ['Categoria', fn($m) => (string) ($m->categoria ?? ''), false]],
                'validade'     => fn($c) => [['Validade da CNH', fn($m) => self::data($m->validade ?? null), false], ['Situação da CNH', fn($m) => self::situacaoCnh($m->validade ?? null, false), false]],
                'situacao_cnh' => fn($c) => [[$c->rotulo, fn($m) => self::SITUACOES_CNH_API[$m->{$c->dado} ?? ''] ?? '', false]],
                'contagem'     => fn($c) => [[$c->rotulo, fn($m) => (int) ($m->{$c->dado} ?? 0), false]],
                'data'         => fn($c) => [[$c->rotulo, fn($m) => self::data($m->{$c->dado} ?? null), false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Motoristas', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        $linhas = [['Código', 'Nome', 'CPF', 'CNH', 'Categoria', 'Validade da CNH', 'Situação da CNH', 'Veículos', 'Data de cadastro']];
        foreach ($dados->data as $m) {
            $linhas[] = [
                $m->codigo, $m->nome, $m->cpf, $m->cnh, $m->categoria, self::data($m->validade ?? null),
                self::situacaoCnh($m->validade ?? null, false), $m->qtd_veiculos ?? 0, self::data($m->data_cadastro ?? null),
            ];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Motoristas', $linhas, $descricaoFiltros, [3, 4], 'C2');
    }

    // "10/11/2026 (vencida)" ou só a situação, para a planilha
    private static function situacaoCnh($validade, bool $comData = true): string
    {
        $data = self::data($validade);
        if ($data === '') {
            return $comData ? '—' : '';
        }
        $hoje = date('Y-m-d');
        if ($validade < $hoje) {
            $situacao = 'Vencida';
        } elseif ($validade <= date('Y-m-d', strtotime('+30 days'))) {
            $situacao = 'Vence em até 30 dias';
        } else {
            $situacao = 'Válida';
        }
        return $comData ? $data . ' (' . mb_strtolower($situacao) . ')' : $situacao;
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
