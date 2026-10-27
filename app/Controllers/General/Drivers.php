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

    // Parâmetros > Colaboradores > Configurar Permissões > Cadastros > Veículos > 1000 - Motoristas (faixa do SAX Web)
    private const PERMISSAO_CONSULTAR = '1000.01';
    private const PERMISSAO_NOVO = '1000.02';
    private const PERMISSAO_ALTERAR = '1000.03';
    private const PERMISSAO_EXCLUIR = '1000.04';
    private const PERMISSAO_RELATORIOS = '1000.05';

    private const SITUACOES_CNH = ['vencida' => 'CNH vencida', 'a_vencer' => 'CNH vence em até 30 dias', 'valida' => 'CNH válida'];
    private const ORDENACOES = ['codigo', 'nome', 'validade', 'categoria'];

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

    private function semPermissao(string $codigo, string $acao, string $funcao)
    {
        if (has_permission($codigo)) {
            return null;
        }

        session()->setFlashdata('error_permissao', 'Você não tem permissão para ' . $acao . '.<br><br><b>Solicite a um supervisor a liberação no caminho:</b><br><small>Módulo Parâmetros e Configurações &gt; Colaboradores &gt; Busque o Vendedor &gt; Coluna de Ações &gt; Permissões de Acesso &gt; Aba Venda e Faturamento &gt; Cadastros &gt; Veículos &gt; 1000 - Motoristas &gt; Marcar ' . $funcao . '</small>');

        if ($codigo !== self::PERMISSAO_CONSULTAR && has_permission(self::PERMISSAO_CONSULTAR)) {
            return redirect()->to(base_url('general/drivers'));
        }
        $anterior = previous_url();
        return redirect()->to($anterior && strpos($anterior, 'general/drivers') === false ? $anterior : base_url('modulos'));
    }

    private function permissoesTela(): array
    {
        return [
            'pode_novo'      => has_permission(self::PERMISSAO_NOVO),
            'pode_alterar'   => has_permission(self::PERMISSAO_ALTERAR),
            'pode_excluir'   => has_permission(self::PERMISSAO_EXCLUIR),
            'pode_relatorio' => has_permission(self::PERMISSAO_RELATORIOS),
        ];
    }

    public function index() {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR, 'consultar motoristas', 'Consultar (1000.01)')) {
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
        $this->scripts_m[] = '/dist/js/general/drivers/index.js';
        $this->context['situacoes_cnh'] = self::SITUACOES_CNH;
        $this->context['permissoes'] = $this->permissoesTela();
        return $this->tela('general/drivers/index');
    }

    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO, 'cadastrar motoristas', 'Novo (1000.02)')) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/drivers/create.js';
        $this->context['permissoes'] = $this->permissoesTela();
        return $this->tela('general/drivers/form');
    }

    public function edit($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR, 'alterar motoristas', 'Alterar (1000.03)')) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/drivers/edit.js';
        $this->context['id'] = $id;
        $this->context['permissoes'] = $this->permissoesTela();
        return $this->tela('general/drivers/form');
    }

    public function view($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR, 'consultar motoristas', 'Consultar (1000.01)')) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/drivers/view.js';
        $this->context['id'] = $id;
        $this->context['permissoes'] = $this->permissoesTela();
        return $this->tela('general/drivers/form');
    }

    /**
     * Exporta os motoristas com os mesmos filtros e ordem da listagem.
     * GET general/drivers/exportar/{csv|xlsx|pdf}?texto=&cnh=&ordem=&direcao=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao(self::PERMISSAO_RELATORIOS, 'emitir relatórios de motoristas', 'Relatórios (1000.05)')) {
            return $negado;
        }

        $filtros = [
            'texto' => trim((string) $this->request->getGet('texto')),
            'cnh'   => array_key_exists((string) $this->request->getGet('cnh'), self::SITUACOES_CNH) ? (string) $this->request->getGet('cnh') : '',
        ];
        $ordem = in_array($this->request->getGet('ordem'), self::ORDENACOES, true) ? $this->request->getGet('ordem') : 'nome';
        $direcao = $this->request->getGet('direcao') === 'desc' ? 'desc' : 'asc';

        $resposta = $this->curl->request('GET', 'motorista/', [
            'http_errors' => false,
            'query' => [
                'texto'  => $filtros['texto'],
                'cnh'    => $filtros['cnh'],
                'offset' => 0,
                'limit'  => -1,
                'ordem'  => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ],
        ]);
        $dados = json_decode((string) $resposta->getBody());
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
