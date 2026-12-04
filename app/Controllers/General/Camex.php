<?php

namespace App\Controllers\General;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Vendas > Tributações > Tabela Camex: listagem, cadastro (criar/editar/visualizar) e exportação.
 * Dados na API (/camex, tabela camex do banco principal, a mesma do SAX desktop). A atualização da tabela pelos
 * scripts da MaestriaTech continua no desktop; a tela só mostra a versão.
 */
class Camex extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Cadastros > Colaboradores > Configurar Permissões > Venda e Faturamento > Cadastros > Legislações > Federais >
    // 473 - Tabela CAMEX / CEST (o mesmo item libera a Tabela CEST; não há função de relatórios: exporta quem consulta)
    private const PERMISSAO_CONSULTAR = '473.01';
    private const PERMISSAO_NOVO = '473.02';
    private const PERMISSAO_ALTERAR = '473.03';
    private const PERMISSAO_EXCLUIR = '473.04';

    private const ORDENACOES = ['codigo', 'ncm', 'ex', 'descricao', 'aliquota', 'tipo', 'produtos', 'importados'];

    public function __construct() {
        $this->styles = [
            '/plugins/toastr/toastr.min.css'
        ];

        $this->scripts = [
            '/plugins/toastr/toastr.min.js'
        ];

        $this->context = [
            'pagetitle' => "Tabela Camex",
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];

        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    /**
     * Redireciona com a mensagem padrão de permissão quando o colaborador não tem o código informado.
     * Sem acesso à listagem, volta para a página anterior (ou para a escolha de módulos).
     */
    private function semPermissao(string $codigo)
    {
        if (has_permission($codigo)) {
            return null;
        }

        session()->setFlashdata('error_permissao', aviso_permissao($codigo));

        if ($codigo !== self::PERMISSAO_CONSULTAR && has_permission(self::PERMISSAO_CONSULTAR)) {
            return redirect()->to(base_url('general/camex'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'general/camex') === false ? $anterior : base_url('modulos'));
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
        $this->scripts_m[] = '/dist/js/general/camex/index.js';
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR);
        return $this->tela('general/camex/index');
    }

    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/camex/create.js';
        return $this->tela('general/camex/form');
    }

    public function edit($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/camex/edit.js';
        $this->context['id'] = $id;
        return $this->tela('general/camex/form');
    }

    public function view($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/camex/view.js';
        $this->context['id'] = $id;
        return $this->tela('general/camex/form');
    }

    /**
     * Exporta os itens com os mesmos filtros e ordem da listagem.
     * GET general/camex/exportar/{csv|xlsx|pdf}?texto=&tipo=&uso=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }

        $g = fn($nome) => trim((string) $this->request->getGet($nome));
        $filtros = [
            'texto'    => $g('texto'),
            'tipo'     => in_array($g('tipo'), ['M', 'S'], true) ? $g('tipo') : '',
            'uso'      => in_array($g('uso'), ['S', 'I', 'N'], true) ? $g('uso') : '',
            'avancado' => $g('avancado'),
            'avancado_texto' => $g('avancado_texto'),
        ];
        // Ordem: os campos da listagem (a API confere pelo catálogo)
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) ? $g('ordem') : 'ncm';
        $direcao = $g('direcao') === 'desc' ? 'desc' : 'asc';

        $resposta = $this->curl->request('GET', 'camex/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_filter([
                'texto' => $filtros['texto'], 'tipo' => $filtros['tipo'], 'uso' => $filtros['uso'], 'avancado' => $filtros['avancado'],
            ], fn($v) => $v !== '') + [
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
                ->setBody('Não foi possível gerar a exportação da tabela Camex agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'tabela-camex-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros);
        $aliquota = fn($v) => $v === null ? '' : number_format((float) $v, 2, ',', '.') . '%';
        $origem = fn($t) => $t === 'M' ? 'Manual' : 'Script do Maestria ERP';

        if ($formato === 'pdf') {
            // A tabela completa tem milhares de itens: o PDF é para recortes (busca ou filtros)
            if (count($dados->data) > 3000) {
                return $this->response->setStatusCode(422)
                    ->setBody('O relatório em PDF aceita até 3.000 itens. Refine a busca ou exporte em XLSX/CSV.');
            }
            $colunasPdf = [
                ['titulo' => 'NCM', 'largura' => '12%'],
                ['titulo' => 'EX', 'largura' => '5%', 'classe' => 'num'],
                ['titulo' => 'Descrição', 'largura' => '53%'],
                ['titulo' => 'Alíquota', 'largura' => '10%', 'classe' => 'num'],
                ['titulo' => 'Origem', 'largura' => '11%'],
                ['titulo' => 'Produtos', 'largura' => '9%', 'classe' => 'num'],
            ];
            $linhas = array_map(fn($c) => [
                $c->ncm,
                $c->ex,
                ['texto' => $c->descricao, 'sub' => $c->ncm_descricao ?? ''],
                $aliquota($c->aliquota),
                $origem($c->tipo),
                $c->produtos,
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Tabela Camex', $colunasPdf, $linhas, $descricaoFiltros, 'landscape');
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('camex', explode(',', $colunas), $dados->data, $colunasTexto, [
                'codigo'   => fn($c) => [['Código', fn($r) => (int) $r->codigo, false]],
                'ncm'      => fn($c) => [[$c->rotulo, fn($r) => (string) $r->ncm, true]],
                'item'     => fn($c) => [[$c->rotulo, fn($r) => (string) $r->descricao, false]],
                'aliquota' => fn($c) => [[$c->rotulo . ' (%)', fn($r) => $r->aliquota === null ? '' : (float) $r->aliquota, false]],
                'origem'   => fn($c) => [[$c->rotulo, fn($r) => $origem($r->tipo), false]],
                'contagem' => fn($c) => [[$c->rotulo, fn($r) => (int) ($r->{$c->dado} ?? 0), false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Tabela Camex', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        $linhas = [['Código', 'NCM', 'EX', 'Descrição', 'Alíquota (%)', 'Origem do registro', 'Produtos']];
        foreach ($dados->data as $c) {
            $linhas[] = [$c->codigo, $c->ncm, $c->ex, $c->descricao, $c->aliquota === null ? '' : (float) $c->aliquota, $origem($c->tipo), $c->produtos];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Tabela Camex', $linhas, $descricaoFiltros, [2], 'C2');
    }

    private function descreverFiltros(array $f): string
    {
        $partes = [];
        if ($f['texto'] !== '') {
            $partes[] = 'Busca: "' . $f['texto'] . '"';
        }
        if ($f['tipo'] !== '') {
            $partes[] = 'Origem: ' . ($f['tipo'] === 'M' ? 'manual' : 'script do Maestria ERP');
        }
        if ($f['uso'] !== '') {
            $partes[] = ['S' => 'Com produtos', 'I' => 'Com produtos importados', 'N' => 'Sem produtos'][$f['uso']];
        }
        if ($f['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($f['avancado_texto'] !== '' ? $f['avancado_texto'] : 'sim', 0, 400, '…');
        }
        return $partes ? implode(' · ', $partes) : 'Todos os itens';
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }

}
