<?php

namespace App\Controllers\General;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

class Boxes extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Separação de Pedido > 1001 - Caixas / Carrinhos (faixa do SAX Web)
    private const PERMISSAO_CONSULTAR = '1001.01';
    private const PERMISSAO_NOVO = '1001.02';
    private const PERMISSAO_ALTERAR = '1001.03';
    private const PERMISSAO_EXCLUIR = '1001.04';
    private const PERMISSAO_RELATORIOS = '1001.05';
    private const PERMISSAO_HISTORICO = '1001.06';

    private const SITUACOES = ['L' => 'Livre', 'U' => 'Em uso', 'M' => 'Manutenção', 'AC' => 'Aguardando conferência'];
    private const ORDENACOES = ['id', 'codigo', 'nome', 'situacao', 'ativo', 'empresa_id'];

    public function __construct() {
        $this->styles = [
            '/plugins/toastr/toastr.min.css'
        ];

        $this->scripts = [
            '/plugins/toastr/toastr.min.js'
        ];

        $this->context = [
            'pagetitle' => "Caixas / carrinhos",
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

        session()->setFlashdata('error_permissao', 'Você não tem permissão para ' . $acao . '.<br><br><b>Solicite a um supervisor a liberação no caminho:</b><br><small>Módulo Parâmetros e Configurações &gt; Colaboradores &gt; Busque o Vendedor &gt; Coluna de Ações &gt; Permissões de Acesso &gt; Aba Venda e Faturamento &gt; Separação de Pedido &gt; 1001 - Caixas / Carrinhos &gt; Marcar ' . $funcao . '</small>');

        if ($codigo !== self::PERMISSAO_CONSULTAR && has_permission(self::PERMISSAO_CONSULTAR)) {
            return redirect()->to(base_url('general/boxes'));
        }
        $anterior = previous_url();
        return redirect()->to($anterior && strpos($anterior, 'general/boxes') === false ? $anterior : base_url('modulos'));
    }

    private function permissoesTela(): array
    {
        return [
            'pode_novo'      => has_permission(self::PERMISSAO_NOVO),
            'pode_alterar'   => has_permission(self::PERMISSAO_ALTERAR),
            'pode_excluir'   => has_permission(self::PERMISSAO_EXCLUIR),
            'pode_relatorio' => has_permission(self::PERMISSAO_RELATORIOS),
            'pode_historico' => has_permission(self::PERMISSAO_HISTORICO),
        ];
    }

    public function index() {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR, 'consultar caixas/carrinhos', 'Consultar (1001.01)')) {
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
        $this->scripts_m[] = '/dist/js/general/boxes/index.js';
        $this->context['situacoes'] = self::SITUACOES;
        $this->context['permissoes'] = $this->permissoesTela();
        return $this->tela('general/boxes/index');
    }

    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO, 'cadastrar caixas/carrinhos', 'Novo (1001.02)')) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/boxes/create.js';
        $this->context['permissoes'] = $this->permissoesTela();
        return $this->tela('general/boxes/form');
    }

    public function edit($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR, 'alterar caixas/carrinhos', 'Alterar (1001.03)')) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/boxes/edit.js';
        $this->context['id'] = $id;
        $this->context['permissoes'] = $this->permissoesTela();
        return $this->tela('general/boxes/form');
    }

    public function view($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR, 'consultar caixas/carrinhos', 'Consultar (1001.01)')) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/boxes/view.js';
        $this->context['id'] = $id;
        $this->context['permissoes'] = $this->permissoesTela();
        return $this->tela('general/boxes/form');
    }

    // O histórico de uso agora é uma seção da tela do caixa (link antigo continua funcionando)
    public function history($id) {
        return redirect()->to(base_url('general/boxes/view/' . $id) . '#secao_uso');
    }

    /**
     * Exporta os caixas/carrinhos com os mesmos filtros e ordem da listagem.
     * GET general/boxes/exportar/{csv|xlsx|pdf}?texto=&empresa_id=&situacao=&ativo=&empresa=&ordem=&direcao=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao(self::PERMISSAO_RELATORIOS, 'emitir relatórios de caixas/carrinhos', 'Relatórios (1001.05)')) {
            return $negado;
        }

        $filtros = [
            'texto'      => trim((string) $this->request->getGet('texto')),
            'empresa_id' => (string) (int) $this->request->getGet('empresa_id'),
            'empresa'    => trim((string) $this->request->getGet('empresa')),
            'situacao'   => array_key_exists((string) $this->request->getGet('situacao'), self::SITUACOES) ? (string) $this->request->getGet('situacao') : '',
            'ativo'      => in_array($this->request->getGet('ativo'), ['S', 'N', ''], true) ? (string) $this->request->getGet('ativo') : 'S',
        ];
        $ordem = in_array($this->request->getGet('ordem'), self::ORDENACOES, true) ? $this->request->getGet('ordem') : 'codigo';
        $direcao = $this->request->getGet('direcao') === 'desc' ? 'desc' : 'asc';

        $resposta = $this->curl->request('GET', 'caixa_carrinho/', [
            'http_errors' => false,
            'query' => [
                'texto'      => $filtros['texto'],
                'empresa_id' => $filtros['empresa_id'] !== '0' ? $filtros['empresa_id'] : '',
                'situacao'   => $filtros['situacao'],
                'ativo'      => $filtros['ativo'],
                'offset'     => 0,
                'limit'      => -1,
                'ordem'      => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação de caixas/carrinhos agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'caixas-carrinhos-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros);
        $usuario = fn($c) => isset($c->usuario_atual) && $c->usuario_atual ? ($c->usuario_atual->apelido ?: $c->usuario_atual->nome) : '';

        if ($formato === 'pdf') {
            $colunas = [
                ['titulo' => 'Código / QR', 'largura' => '16%', 'classe' => 'num'],
                ['titulo' => 'Caixa / carrinho', 'largura' => '30%'],
                ['titulo' => 'Situação', 'largura' => '18%'],
                ['titulo' => 'Em uso por', 'largura' => '24%'],
                ['titulo' => 'Ativo', 'largura' => '12%'],
            ];
            $linhas = array_map(fn($c) => [
                $c->codigo,
                ['texto' => $c->nome, 'sub' => 'Empresa ' . $c->empresa_id],
                self::SITUACOES[$c->situacao] ?? $c->situacao,
                ['texto' => $usuario($c) ?: '—', 'sub' => $c->pedido_atual_id ? 'Pedido ' . $c->pedido_atual_id : ''],
                $c->ativo === 'S' ? 'Sim' : 'Não',
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de caixas e carrinhos', $colunas, $linhas, $descricaoFiltros);
        }

        $linhas = [['ID', 'Código / QR Code', 'Nome', 'Empresa', 'Situação', 'Em uso por', 'Pedido atual', 'Em uso desde', 'Ativo', 'Data de cadastro']];
        foreach ($dados->data as $c) {
            $linhas[] = [
                $c->id, $c->codigo, $c->nome, $c->empresa_id, self::SITUACOES[$c->situacao] ?? $c->situacao,
                $usuario($c), $c->pedido_atual_id ?: '', self::dataHora($c->data_vinculo ?? null),
                $c->ativo === 'S' ? 'Sim' : 'Não', self::dataHora($c->data_cadastro ?? null),
            ];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Caixas e carrinhos', $linhas, $descricaoFiltros, [2], 'C2');
    }

    private function descreverFiltros(array $filtros): string
    {
        $partes = [['S' => 'Ativos', 'N' => 'Inativos'][$filtros['ativo']] ?? 'Ativos e inativos'];
        if ($filtros['empresa_id'] !== '0') {
            $partes[] = 'Empresa: ' . ($filtros['empresa'] !== '' ? $filtros['empresa'] : $filtros['empresa_id']);
        }
        if ($filtros['situacao'] !== '') {
            $partes[] = 'Situação: ' . self::SITUACOES[$filtros['situacao']];
        }
        if ($filtros['texto'] !== '') {
            $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        }
        return implode(' · ', $partes);
    }

    private static function dataHora($valor): string
    {
        return $valor && strtotime($valor) ? date('d/m/Y H:i', strtotime($valor)) : '';
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }

}
