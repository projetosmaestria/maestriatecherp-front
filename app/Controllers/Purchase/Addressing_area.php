<?php

namespace App\Controllers\Purchase;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/*
 * Compras > Estoque > Áreas de endereçamento (API /enderecamento_area; decisões em api/docs/enderecamento/decisoes.md).
 * A área pertence a um setor de estoque e herda a empresa dele; abaixo dela ficam os setores de endereçamento e os
 * endereços. Cadastro auxiliar pequeno: sem prévia; Mais ações "Endereços desta área" e "Setores desta área".
 * Permissões: Aba Venda e Faturamento > Estoque > 1040 - Áreas de endereçamento.
 */
class Addressing_area extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    private const PERMISSAO_CONSULTAR = '1040.01';
    private const PERMISSAO_NOVO = '1040.02';
    private const PERMISSAO_ALTERAR = '1040.03';
    private const PERMISSAO_EXCLUIR = '1040.04';
    private const PERMISSAO_RELATORIOS = '1040.05';

    private const ORDENACOES = ['codigo', 'descricao', 'setor_nome', 'empresa_nome', 'exige_qtd_min_max', 'qtd_setores', 'qtd_enderecos', 'ativo'];

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => "Áreas de endereçamento",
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
            return redirect()->to(base_url('purchase/addressing_area'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'purchase/addressing_area') === false ? $anterior : base_url('modulos'));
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
        $this->scripts_m[] = '/dist/js/purchase/addressing_area/index.js';
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR);
        return $this->tela('purchase/addressing_area/index');
    }

    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/purchase/addressing_area/create.js';
        return $this->tela('purchase/addressing_area/form');
    }

    public function edit($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/purchase/addressing_area/edit.js';
        $this->context['id'] = $id;
        return $this->tela('purchase/addressing_area/form');
    }

    public function view($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/purchase/addressing_area/view.js';
        $this->context['id'] = $id;
        return $this->tela('purchase/addressing_area/form');
    }

    /**
     * Exporta as áreas com os mesmos filtros e ordem da listagem.
     * GET purchase/addressing_area/exportar/{csv|xlsx|pdf}?texto=&filial_id=&setor_id=&ativo=&exige_qtd_min_max=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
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
        $sn = fn($k) => in_array($g($k), ['S', 'N'], true) ? $g($k) : '';
        $num = fn($k) => ctype_digit($g($k)) ? $g($k) : '';
        $filtros = [
            'texto' => $g('texto'), 'filial_id' => $num('filial_id'), 'setor_id' => $num('setor_id'),
            'ativo' => $sn('ativo'), 'exige_qtd_min_max' => $sn('exige_qtd_min_max'),
            'avancado' => $g('avancado'), 'avancado_texto' => $g('avancado_texto'),
        ];
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = $g('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'descricao';
        $direcao = $g('direcao') === 'desc' ? 'desc' : 'asc';

        $resposta = $this->curl->request('GET', 'enderecamento_area', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_filter([
                'texto' => $filtros['texto'], 'filial_id' => $filtros['filial_id'], 'setor_id' => $filtros['setor_id'],
                'ativo' => $filtros['ativo'], 'exige_qtd_min_max' => $filtros['exige_qtd_min_max'],
                'avancado' => $filtros['avancado'], 'colunas' => $colunas,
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
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação das áreas de endereçamento agora. Volte e tente novamente.');
        }

        $partes = [];
        if ($filtros['ativo'] !== '') {
            $partes[] = $filtros['ativo'] === 'S' ? 'Ativas' : 'Inativas';
        }
        if ($filtros['filial_id'] !== '') {
            $partes[] = 'Empresa: ' . ($g('filial_nome') !== '' ? $g('filial_nome') : $filtros['filial_id']);
        }
        if ($filtros['setor_id'] !== '') {
            $partes[] = 'Setor de estoque: ' . ($g('setor_nome') !== '' ? $g('setor_nome') : $filtros['setor_id']);
        }
        if ($filtros['exige_qtd_min_max'] !== '') {
            $partes[] = $filtros['exige_qtd_min_max'] === 'S' ? 'Exigem mínimo e máximo' : 'Não exigem mínimo e máximo';
        }
        if ($filtros['texto'] !== '') {
            $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        }
        if ($filtros['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . ($filtros['avancado_texto'] !== '' ? $filtros['avancado_texto'] : 'aplicado');
        }
        $descricaoFiltros = $partes ? implode(' · ', $partes) : 'Todas as áreas de endereçamento';

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'areas-enderecamento-' . date('Ymd-Hi');
        $situacao = fn($a) => ($a->ativo ?? 'S') === 'N' ? 'Inativa' : 'Ativa';

        if ($formato === 'pdf') {
            $cols = [
                ['titulo' => 'Cód.', 'largura' => '7%', 'classe' => 'num'],
                ['titulo' => 'Área', 'largura' => '33%'],
                ['titulo' => 'Empresa', 'largura' => '22%'],
                ['titulo' => 'Exige mín./máx.', 'largura' => '10%'],
                ['titulo' => 'Setores', 'largura' => '9%', 'classe' => 'num'],
                ['titulo' => 'Endereços', 'largura' => '10%', 'classe' => 'num'],
                ['titulo' => 'Situação', 'largura' => '9%'],
            ];
            $linhas = array_map(fn($a) => [
                $a->codigo,
                ['texto' => $a->descricao, 'sub' => 'Setor de estoque: ' . ($a->setor_nome ?? '')],
                $a->empresa_nome ?? '',
                ($a->exige_qtd_min_max ?? 'N') === 'S' ? 'Sim' : 'Não',
                $a->qtd_setores ?? 0,
                $a->qtd_enderecos ?? 0,
                $situacao($a),
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de áreas de endereçamento', $cols, $linhas, $descricaoFiltros);
        }

        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('areas_enderecamento', explode(',', $colunas), $dados->data, $colunasTexto, [
                'area'     => fn($c) => [['Área', fn($a) => (string) $a->descricao, false]],
                'empresa'  => fn($c) => [[$c->rotulo, fn($a) => (string) ($a->empresa_nome ?? ''), false]],
                'contagem' => fn($c) => [[$c->rotulo, fn($a) => (int) ($a->{$c->dado} ?? 0), false]],
                'codigo'   => fn($c) => [[$c->rotulo, fn($a) => (int) $a->codigo, false]],
                'situacao' => fn($c) => [[$c->rotulo, $situacao, false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Áreas de endereçamento', $linhas, $descricaoFiltros, $colunasTexto, 'B2');
            }
        }

        $linhas = [['Código', 'Área', 'Setor de estoque', 'Empresa', 'Exige mín./máx.', 'Setores', 'Endereços', 'Situação']];
        foreach ($dados->data as $a) {
            $linhas[] = [
                $a->codigo, $a->descricao, $a->setor_nome ?? '', $a->empresa_nome ?? '',
                ($a->exige_qtd_min_max ?? 'N') === 'S' ? 'Sim' : 'Não', $a->qtd_setores ?? 0, $a->qtd_enderecos ?? 0, $situacao($a),
            ];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Áreas de endereçamento', $linhas, $descricaoFiltros, [], 'B2');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
