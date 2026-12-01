<?php

namespace App\Controllers\Purchase;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/*
 * Compras > Estoque > Endereços (API /enderecamento, /vinculo_prod_enderecamento e /vinculo_prod_ender_requisicao;
 * decisões em api/docs/enderecamento/decisoes.md). O endereço fica num setor de endereçamento e herda dele a área e a
 * empresa. Listagem com prévia e Mais ações; o formulário tem a seção "Produtos do endereço" (antiga tela
 * "Vincular produtos") e a reposição (antiga tela "Requisições solicitadas").
 * Permissões: Aba Venda e Faturamento > Estoque > 1039 - Endereços (01 Consultar, 02 Novo, 03 Alterar, 04 Excluir,
 * 05 Relatórios e etiquetas, 06 Vincular produtos, 07 Reposição).
 */
class Addressing extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    private const PERMISSAO_CONSULTAR = '1039.01';
    private const PERMISSAO_NOVO = '1039.02';
    private const PERMISSAO_ALTERAR = '1039.03';
    private const PERMISSAO_EXCLUIR = '1039.04';
    private const PERMISSAO_RELATORIOS = '1039.05';
    private const PERMISSAO_VINCULAR = '1039.06';
    private const PERMISSAO_REPOSICAO = '1039.07';

    private const ORDENACOES = ['codigo', 'nome', 'setor_estoque_nome', 'empresa_nome', 'seta', 'ativo', 'area_descricao', 'setor_descricao',
        'qtd_produtos', 'reposicoes_pendentes', 'exige_qtd_min_max', 'data_cadastro'];
    // Seta da etiqueta (enderecamento.seta)
    public const SETAS = ['C' => 'Cima', 'B' => 'Baixo', 'D' => 'Direita', 'E' => 'Esquerda', 'CD' => 'Cima e direita', 'CE' => 'Cima e esquerda', 'BD' => 'Baixo e direita', 'BE' => 'Baixo e esquerda'];

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => "Endereços",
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
            return redirect()->to(base_url('purchase/addressing'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'purchase/addressing') === false ? $anterior : base_url('modulos'));
    }

    private function permissoesTela(): array
    {
        return [
            'pode_excluir'  => has_permission(self::PERMISSAO_EXCLUIR),
            'pode_alterar'  => has_permission(self::PERMISSAO_ALTERAR),
            'pode_vincular' => has_permission(self::PERMISSAO_VINCULAR),
            'pode_repor'    => has_permission(self::PERMISSAO_REPOSICAO),
        ];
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
        $this->scripts_m[] = '/dist/js/purchase/addressing/index.js';
        $this->context['permissoes'] = $this->permissoesTela();
        return $this->tela('purchase/addressing/index');
    }

    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/purchase/addressing/create.js';
        $this->context['permissoes'] = $this->permissoesTela();
        $this->context['setas'] = self::SETAS;
        return $this->tela('purchase/addressing/form');
    }

    /** Editar: com Alterar (1039.03) ou só com Vincular produtos (1039.06), que altera só os produtos do endereço. */
    public function edit($id) {
        if (!has_permission(self::PERMISSAO_VINCULAR) && ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR))) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/purchase/addressing/edit.js';
        $this->context['id'] = $id;
        $this->context['permissoes'] = $this->permissoesTela();
        $this->context['setas'] = self::SETAS;
        return $this->tela('purchase/addressing/form');
    }

    public function view($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/purchase/addressing/view.js';
        $this->context['id'] = $id;
        $this->context['permissoes'] = $this->permissoesTela();
        $this->context['setas'] = self::SETAS;
        return $this->tela('purchase/addressing/form');
    }

    /**
     * Exporta os endereços com os mesmos filtros e ordem da listagem.
     * GET purchase/addressing/exportar/{csv|xlsx|pdf}?texto=&id_filial=&setor_estoque_id=&id_area=&id_setor=&ativo=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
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

        $g = fn($k) => trim((string) $this->request->getGet($k));
        $num = fn($k) => ctype_digit($g($k)) ? $g($k) : '';
        $filtros = [
            'texto' => $g('texto'), 'id_filial' => $num('id_filial'), 'setor_estoque_id' => $num('setor_estoque_id'),
            'id_area' => $num('id_area'), 'id_setor' => $num('id_setor'),
            'ativo' => in_array($g('ativo'), ['S', 'N'], true) ? $g('ativo') : '',
            'avancado' => $g('avancado'), 'avancado_texto' => $g('avancado_texto'),
        ];
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = $g('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'nome';
        $direcao = $g('direcao') === 'desc' ? 'desc' : 'asc';

        $consulta = $filtros;
        unset($consulta['avancado_texto']);
        $consulta['colunas'] = $colunas;
        $resposta = $this->curl->request('GET', 'enderecamento', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_filter($consulta, fn($v) => $v !== '') + [
                'offset' => 0,
                'limit' => -1,
                'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação dos endereços agora. Volte e tente novamente.');
        }

        $partes = [];
        if ($filtros['ativo'] !== '') {
            $partes[] = $filtros['ativo'] === 'S' ? 'Ativos' : 'Inativos';
        }
        foreach (['id_filial' => ['Empresa', 'filial_nome'], 'setor_estoque_id' => ['Setor de estoque', 'setor_estoque_nome'],
            'id_area' => ['Área', 'area_nome'], 'id_setor' => ['Setor de endereçamento', 'setor_nome']] as $campo => [$rotulo, $nome]) {
            if ($filtros[$campo] !== '') {
                $partes[] = $rotulo . ': ' . ($g($nome) !== '' ? $g($nome) : $filtros[$campo]);
            }
        }
        if ($filtros['texto'] !== '') {
            $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        }
        if ($filtros['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . ($filtros['avancado_texto'] !== '' ? $filtros['avancado_texto'] : 'aplicado');
        }
        $descricaoFiltros = $partes ? implode(' · ', $partes) : 'Todos os endereços';

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'enderecos-' . date('Ymd-Hi');
        $situacao = fn($e) => !empty($e->ativo) ? 'Ativo' : 'Inativo';
        $seta = fn($e) => self::SETAS[$e->seta ?? ''] ?? '';
        $areaSetor = fn($e) => trim(($e->area_descricao ?? '') . ' / ' . ($e->setor_descricao ?? ''), ' /');

        if ($formato === 'pdf') {
            $cols = [
                ['titulo' => 'Cód.', 'largura' => '6%', 'classe' => 'num'],
                ['titulo' => 'Endereço', 'largura' => '28%'],
                ['titulo' => 'Setor de estoque', 'largura' => '18%'],
                ['titulo' => 'Empresa', 'largura' => '18%'],
                ['titulo' => 'Seta', 'largura' => '10%'],
                ['titulo' => 'Produtos', 'largura' => '7%', 'classe' => 'num'],
                ['titulo' => 'Reposições', 'largura' => '7%', 'classe' => 'num'],
                ['titulo' => 'Situação', 'largura' => '6%'],
            ];
            $linhas = array_map(fn($e) => [
                $e->codigo,
                ['texto' => $e->nome, 'sub' => $areaSetor($e)],
                $e->setor_estoque_nome ?? '',
                $e->empresa_nome ?? '',
                $seta($e),
                $e->qtd_produtos ?? 0,
                $e->reposicoes_pendentes ?? 0,
                $situacao($e),
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de endereços', $cols, $linhas, $descricaoFiltros, 'landscape');
        }

        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('enderecos', explode(',', $colunas), $dados->data, $colunasTexto, [
                'endereco' => fn($c) => [['Endereço', fn($e) => (string) $e->nome, true], ['Área / setor', $areaSetor, false]],
                'empresa'  => fn($c) => [[$c->rotulo, fn($e) => (string) ($e->empresa_nome ?? ''), false]],
                'seta'     => fn($c) => [[$c->rotulo, $seta, false]],
                'contagem' => fn($c) => [[$c->rotulo, fn($e) => (int) ($e->{$c->dado} ?? 0), false]],
                'codigo'   => fn($c) => [[$c->rotulo, fn($e) => (int) $e->codigo, false]],
                'situacao' => fn($c) => [[$c->rotulo, $situacao, false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Endereços', $linhas, $descricaoFiltros, $colunasTexto, 'B2');
            }
        }

        $linhas = [['Código', 'Endereço', 'Área', 'Setor de endereçamento', 'Setor de estoque', 'Empresa', 'Seta', 'Produtos', 'Reposições pendentes', 'Situação']];
        foreach ($dados->data as $e) {
            $linhas[] = [
                $e->codigo, $e->nome, $e->area_descricao ?? '', $e->setor_descricao ?? '', $e->setor_estoque_nome ?? '', $e->empresa_nome ?? '',
                $seta($e), $e->qtd_produtos ?? 0, $e->reposicoes_pendentes ?? 0, $situacao($e),
            ];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Endereços', $linhas, $descricaoFiltros, [2], 'C2');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
