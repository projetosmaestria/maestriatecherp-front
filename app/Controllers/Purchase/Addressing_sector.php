<?php

namespace App\Controllers\Purchase;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/*
 * Compras > Estoque > Setores de endereçamento (API /enderecamento_setor; decisões em api/docs/enderecamento/decisoes.md).
 * O setor pertence a uma área e herda a empresa dela; os endereços ficam num setor. Cadastro auxiliar pequeno: sem
 * prévia; Mais ações "Endereços deste setor" e "Abrir área".
 * Permissões: Aba Venda e Faturamento > Estoque > 1041 - Setores de endereçamento.
 */
class Addressing_sector extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    private const PERMISSAO_CONSULTAR = '1041.01';
    private const PERMISSAO_NOVO = '1041.02';
    private const PERMISSAO_ALTERAR = '1041.03';
    private const PERMISSAO_EXCLUIR = '1041.04';
    private const PERMISSAO_RELATORIOS = '1041.05';

    private const ORDENACOES = ['codigo', 'descricao', 'area_descricao', 'setor_estoque_nome', 'empresa_nome', 'qtd_enderecos', 'ativo'];

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => "Setores de endereçamento",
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
            return redirect()->to(base_url('purchase/addressing_sector'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'purchase/addressing_sector') === false ? $anterior : base_url('modulos'));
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
        $this->scripts_m[] = '/dist/js/purchase/addressing_sector/index.js';
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR);
        return $this->tela('purchase/addressing_sector/index');
    }

    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/purchase/addressing_sector/create.js';
        return $this->tela('purchase/addressing_sector/form');
    }

    public function edit($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/purchase/addressing_sector/edit.js';
        $this->context['id'] = $id;
        return $this->tela('purchase/addressing_sector/form');
    }

    public function view($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/purchase/addressing_sector/view.js';
        $this->context['id'] = $id;
        return $this->tela('purchase/addressing_sector/form');
    }

    /**
     * Exporta os setores com os mesmos filtros e ordem da listagem.
     * GET purchase/addressing_sector/exportar/{csv|xlsx|pdf}?texto=&filial_id=&area_id=&ativo=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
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
            'texto' => $g('texto'), 'filial_id' => $num('filial_id'), 'area_id' => $num('area_id'),
            'ativo' => in_array($g('ativo'), ['S', 'N'], true) ? $g('ativo') : '',
            'avancado' => $g('avancado'), 'avancado_texto' => $g('avancado_texto'),
        ];
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = $g('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'descricao';
        $direcao = $g('direcao') === 'desc' ? 'desc' : 'asc';

        $resposta = $this->curl->request('GET', 'enderecamento_setor', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_filter([
                'texto' => $filtros['texto'], 'filial_id' => $filtros['filial_id'], 'area_id' => $filtros['area_id'],
                'ativo' => $filtros['ativo'], 'avancado' => $filtros['avancado'], 'colunas' => $colunas,
            ], fn($v) => $v !== '') + [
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
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação dos setores de endereçamento agora. Volte e tente novamente.');
        }

        $partes = [];
        if ($filtros['ativo'] !== '') {
            $partes[] = $filtros['ativo'] === 'S' ? 'Ativos' : 'Inativos';
        }
        if ($filtros['filial_id'] !== '') {
            $partes[] = 'Empresa: ' . ($g('filial_nome') !== '' ? $g('filial_nome') : $filtros['filial_id']);
        }
        if ($filtros['area_id'] !== '') {
            $partes[] = 'Área: ' . ($g('area_nome') !== '' ? $g('area_nome') : $filtros['area_id']);
        }
        if ($filtros['texto'] !== '') {
            $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        }
        if ($filtros['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . ($filtros['avancado_texto'] !== '' ? $filtros['avancado_texto'] : 'aplicado');
        }
        $descricaoFiltros = $partes ? implode(' · ', $partes) : 'Todos os setores de endereçamento';

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'setores-enderecamento-' . date('Ymd-Hi');
        $situacao = fn($s) => ($s->ativo ?? 'S') === 'N' ? 'Inativo' : 'Ativo';

        if ($formato === 'pdf') {
            $cols = [
                ['titulo' => 'Cód.', 'largura' => '7%', 'classe' => 'num'],
                ['titulo' => 'Setor', 'largura' => '26%'],
                ['titulo' => 'Área', 'largura' => '25%'],
                ['titulo' => 'Empresa', 'largura' => '22%'],
                ['titulo' => 'Endereços', 'largura' => '10%', 'classe' => 'num'],
                ['titulo' => 'Situação', 'largura' => '10%'],
            ];
            $linhas = array_map(fn($s) => [
                $s->codigo,
                $s->descricao,
                ['texto' => $s->area_descricao ?? '', 'sub' => 'Setor de estoque: ' . ($s->setor_estoque_nome ?? '')],
                $s->empresa_nome ?? '',
                $s->qtd_enderecos ?? 0,
                $situacao($s),
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de setores de endereçamento', $cols, $linhas, $descricaoFiltros);
        }

        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('setores_enderecamento', explode(',', $colunas), $dados->data, $colunasTexto, [
                'setor'    => fn($c) => [['Setor', fn($s) => (string) $s->descricao, false]],
                'empresa'  => fn($c) => [[$c->rotulo, fn($s) => (string) ($s->empresa_nome ?? ''), false]],
                'contagem' => fn($c) => [[$c->rotulo, fn($s) => (int) ($s->{$c->dado} ?? 0), false]],
                'codigo'   => fn($c) => [[$c->rotulo, fn($s) => (int) $s->codigo, false]],
                'situacao' => fn($c) => [[$c->rotulo, $situacao, false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Setores de endereçamento', $linhas, $descricaoFiltros, $colunasTexto, 'B2');
            }
        }

        $linhas = [['Código', 'Setor', 'Área', 'Setor de estoque', 'Empresa', 'Endereços', 'Situação']];
        foreach ($dados->data as $s) {
            $linhas[] = [$s->codigo, $s->descricao, $s->area_descricao ?? '', $s->setor_estoque_nome ?? '', $s->empresa_nome ?? '', $s->qtd_enderecos ?? 0, $situacao($s)];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Setores de endereçamento', $linhas, $descricaoFiltros, [], 'B2');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
