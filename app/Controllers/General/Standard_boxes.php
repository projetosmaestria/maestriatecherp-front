<?php

namespace App\Controllers\General;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Vendas > Cadastros > Caixas padronizadas: caixas de embalagem com medidas fixas, por empresa, escolhidas para
 * cada volume na conferência do SAX Separação. Monta as páginas e a exportação; a listagem e a gravação são feitas
 * pelo JS na API (/caixa_padrao), que confere as permissões e as empresas liberadas de novo.
 */
class Standard_boxes extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Cadastros > Colaboradores > Configurar Permissões > Venda e Faturamento > Separação de Pedido > 1036 - Caixas padronizadas
    private const PERMISSAO_CONSULTAR = '1036.01';
    private const PERMISSAO_NOVO = '1036.02';
    private const PERMISSAO_ALTERAR = '1036.03';
    private const PERMISSAO_EXCLUIR = '1036.04';
    private const PERMISSAO_RELATORIOS = '1036.05';

    private const ORDENACOES = ['id', 'codigo', 'nome', 'empresa', 'comprimento', 'largura', 'altura', 'tara', 'ativo', 'volume', 'data_cadastro', 'data_alteracao'];
    private const TELA = 'general/standard_boxes';

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];

        $this->context = [
            'pagetitle' => "Caixas padronizadas",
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
        $this->scripts_m[] = '/dist/js/general/standard_boxes/index.js';
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR);
        return $this->tela('general/standard_boxes/index');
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
     * Exporta as caixas com os mesmos filtros e ordem da listagem.
     * GET general/standard_boxes/exportar/{csv|xlsx|pdf}?texto=&empresa=&empresa_nome=&ativo=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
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

        $ativo = (string) $this->request->getGet('ativo');
        $filtros = [
            'texto'    => trim((string) $this->request->getGet('texto')),
            'empresa'  => preg_match('/^\d+$/', (string) $this->request->getGet('empresa')) ? (string) $this->request->getGet('empresa') : '',
            'empresa_nome' => trim((string) $this->request->getGet('empresa_nome')),
            'ativo'    => in_array($ativo, ['S', 'N'], true) ? $ativo : '',
            'avancado' => trim((string) $this->request->getGet('avancado')),
            'avancado_texto' => trim((string) $this->request->getGet('avancado_texto')),
        ];
        // Ordem: os campos fixos ou uma das colunas escolhidas na grid (a API confere pelo catálogo)
        $colunas = preg_match('/^[a-z_,]+$/', (string) $this->request->getGet('colunas')) ? (string) $this->request->getGet('colunas') : '';
        $ordem = (string) $this->request->getGet('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'nome';
        $direcao = $this->request->getGet('direcao') === 'desc' ? 'desc' : 'asc';

        $resposta = $this->curl->request('GET', 'caixa_padrao/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_filter([
                'texto' => $filtros['texto'], 'empresa' => $filtros['empresa'], 'ativo' => $filtros['ativo'],
                'avancado' => $filtros['avancado'], 'colunas' => $colunas,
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
        if ($resposta->getStatusCode() === 403) {
            return $this->response->setStatusCode(403)->setBody(strip_tags(str_replace('&gt;', '>', $dados->message ?? 'Sem permissão para exportar as caixas padronizadas.')));
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação das caixas padronizadas agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'caixas-padronizadas-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros);
        $numero = fn($v) => $v === null || $v === '' ? '' : number_format((float) $v, 2, ',', '.');

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Código', 'largura' => '9%'],
                ['titulo' => 'Caixa', 'largura' => '31%'],
                ['titulo' => 'Comp. (cm)', 'largura' => '10%', 'classe' => 'num'],
                ['titulo' => 'Larg. (cm)', 'largura' => '10%', 'classe' => 'num'],
                ['titulo' => 'Alt. (cm)', 'largura' => '10%', 'classe' => 'num'],
                ['titulo' => 'Volume (L)', 'largura' => '10%', 'classe' => 'num'],
                ['titulo' => 'Peso vazia (kg)', 'largura' => '10%', 'classe' => 'num'],
                ['titulo' => 'Situação', 'largura' => '10%'],
            ];
            // Mais de uma empresa no relatório: a empresa vai junto do nome
            $variasEmpresas = count(array_unique(array_map(fn($c) => $c->empresa_id, $dados->data))) > 1;
            $linhas = array_map(fn($c) => [
                $c->codigo, $c->nome . ($variasEmpresas ? ' · ' . $c->empresa_nome : ''),
                $numero($c->comprimento), $numero($c->largura), $numero($c->altura), $numero($c->volume_litros),
                $c->tara === null ? '' : number_format((float) $c->tara, 3, ',', '.'), $c->ativo === 'N' ? 'Inativa' : 'Ativa',
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de caixas padronizadas', $colunasPdf, $linhas, $descricaoFiltros);
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('caixas_padronizadas', explode(',', $colunas), $dados->data, $colunasTexto, [
                'caixa'   => fn($c) => [['Código / número', fn($r) => (string) $r->codigo, true], ['Caixa', fn($r) => (string) $r->nome, false]],
                'medidas' => fn($c) => [
                    ['Comprimento (cm)', fn($r) => (float) $r->comprimento, false],
                    ['Largura (cm)', fn($r) => (float) $r->largura, false],
                    ['Altura (cm)', fn($r) => (float) $r->altura, false],
                ],
                'situacao' => fn($c) => [[$c->rotulo, fn($r) => ($r->ativo ?? 'S') === 'N' ? 'Inativa' : 'Ativa', false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Caixas padronizadas', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        $linhas = [['Código / número', 'Caixa', 'Empresa', 'Comprimento (cm)', 'Largura (cm)', 'Altura (cm)', 'Volume (L)', 'Peso vazia (kg)', 'Situação']];
        foreach ($dados->data as $c) {
            $linhas[] = [$c->codigo, $c->nome, $c->empresa_nome, (float) $c->comprimento, (float) $c->largura, (float) $c->altura,
                (float) $c->volume_litros, $c->tara === null ? '' : (float) $c->tara, $c->ativo === 'N' ? 'Inativa' : 'Ativa'];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Caixas padronizadas', $linhas, $descricaoFiltros, [1, 2, 3, 9], 'C2');
    }

    private function descreverFiltros(array $filtros): string
    {
        $partes = [];
        if ($filtros['texto'] !== '') {
            $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        }
        if ($filtros['empresa'] !== '') {
            $partes[] = 'Empresa: ' . ($filtros['empresa_nome'] !== '' ? $filtros['empresa_nome'] : $filtros['empresa']);
        }
        if ($filtros['ativo'] !== '') {
            $partes[] = $filtros['ativo'] === 'S' ? 'Só ativas' : 'Só inativas';
        }
        if ($filtros['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($filtros['avancado_texto'] !== '' ? $filtros['avancado_texto'] : 'sim', 0, 400, '…');
        }
        return $partes ? implode(' · ', $partes) : 'Todas as caixas padronizadas';
    }

    private function formulario(string $modo, $id = null) {
        $this->scripts_m[] = '/dist/js/general/standard_boxes/' . $modo . '.js';
        if ($id !== null) {
            $this->context['id'] = $id;
        }
        return $this->tela('general/standard_boxes/form');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
