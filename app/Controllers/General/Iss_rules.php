<?php

namespace App\Controllers\General;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Tributações > Regras de ISS (SAX desktop: VENDAS/RegrasISSQN.pas e CadRegraISSQN.pas).
 * Monta as páginas e a exportação; a listagem e a gravação são feitas pelo JS na API (/regra_iss),
 * que confere as permissões de novo.
 */
class Iss_rules extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Legislações > Municipais > 1020 - Regras de tributação do ISS
    private const PERMISSAO_CONSULTAR = '1020.01';
    private const PERMISSAO_NOVO = '1020.02';
    private const PERMISSAO_ALTERAR = '1020.03';
    private const PERMISSAO_EXCLUIR = '1020.04';
    private const PERMISSAO_RELATORIOS = '1020.05';

    private const ORDENACOES = ['codigo', 'descricao', 'aliq_issqn', 'reter_issqn'];
    // Colunas que o relatório em PDF sempre mostra (pedidas à API junto com as da grid)
    private const COLUNAS_PDF = ['uf_emit', 'uf_dest', 'aplic_serv', 'aplicacao_cidade', 'item_lista'];
    private const TELA = 'general/iss_rules';

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];

        $this->context = [
            'pagetitle' => "Regras de ISS",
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
        $this->scripts_m[] = '/dist/js/general/iss_rules/index.js';
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR);
        return $this->tela('general/iss_rules/index');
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

    /** Nova regra a partir de outra (o formulário vem preenchido com os dados da regra de origem). */
    public function duplicate($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $this->context['origem'] = $id;
        return $this->formulario('create');
    }

    /**
     * Exporta as regras de ISS com os mesmos filtros e ordem da listagem (sem ordem: prioridade do Maestria ERP).
     * GET general/iss_rules/exportar/{csv|xlsx|pdf}?texto=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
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
            'texto'    => trim((string) $this->request->getGet('texto')),
            'avancado' => trim((string) $this->request->getGet('avancado')),
            'avancado_texto' => trim((string) $this->request->getGet('avancado_texto')),
        ];
        // Ordem: os campos fixos ou uma das colunas escolhidas na grid (a API confere pelo catálogo); vazia = prioridade
        $colunas = preg_match('/^[a-z_,]+$/', (string) $this->request->getGet('colunas')) ? (string) $this->request->getGet('colunas') : '';
        $ordem = (string) $this->request->getGet('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : '';
        $direcao = $this->request->getGet('direcao') === 'desc' ? 'desc' : 'asc';
        $pedidas = implode(',', array_unique(array_filter(array_merge(explode(',', $colunas), self::COLUNAS_PDF))));

        $resposta = $this->curl->request('GET', 'regra_iss/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_filter([
                'avancado' => $filtros['avancado'],
                'colunas'  => $pedidas,
                'ordem'    => $ordem !== '' ? json_encode([['campo' => $ordem, 'ordem' => $direcao]]) : '',
            ], fn($v) => $v !== '') + [
                'texto'  => $filtros['texto'],
                'offset' => 0,
                'limit'  => -1,
            ],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        // Filtro avançado inválido: a API explica o problema
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        // Sem permissão na API ou banco da empresa sem a tabela regras_issqn (desktop desatualizado)
        if (in_array($resposta->getStatusCode(), [403, 409], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())->setBody(strip_tags($dados->message ?? 'Não foi possível exportar as regras de ISS.'));
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação de regras de ISS agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'regras-iss-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros);
        $aliquota = fn($r) => number_format((float) $r->aliq_issqn, 2, ',', '.');
        $reter = fn($r) => ($r->reter_issqn ?? 'N') === 'S' ? 'Sim' : 'Não';

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Cód.', 'largura' => '6%', 'classe' => 'num'],
                ['titulo' => 'Regra', 'largura' => '30%'],
                ['titulo' => 'UF emit.', 'largura' => '8%'],
                ['titulo' => 'UF dest.', 'largura' => '8%'],
                ['titulo' => 'Serviços', 'largura' => '16%'],
                ['titulo' => 'Cidades', 'largura' => '16%'],
                ['titulo' => 'Alíq. (%)', 'largura' => '8%', 'classe' => 'num'],
                ['titulo' => 'Reter', 'largura' => '8%'],
            ];
            $linhas = array_map(fn($r) => [
                $r->codigo,
                ['texto' => $r->descricao, 'sub' => (string) ($r->col_item_lista ?? '') !== '' ? mb_strimwidth((string) $r->col_item_lista, 0, 90, '…') : ''],
                $r->col_uf_emit ?? '', $r->col_uf_dest ?? '', $r->col_aplic_serv ?? '', $r->col_aplicacao_cidade ?? '', $aliquota($r), $reter($r),
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de regras de ISS', $colunasPdf, $linhas, $descricaoFiltros, 'landscape');
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('regras_iss', explode(',', $colunas), $dados->data, $colunasTexto, [
                'codigo' => fn($c) => [[$c->rotulo === 'Cód.' ? 'Código' : $c->rotulo, fn($r) => (int) $r->codigo, false]],
                'regra'  => fn($c) => [[$c->rotulo, fn($r) => (string) $r->descricao, false]],
                'contagem' => fn($c) => [[$c->rotulo, fn($r) => (int) ($r->{$c->dado} ?? 0), false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Regras de ISS', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        $linhas = [['Código', 'Regra', 'UF emitente', 'UF destinatário', 'Serviços', 'Cidades', 'Alíquota (%)', 'Reter ISS', 'Item da lista de serviços']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->codigo, $r->descricao, $r->col_uf_emit ?? '', $r->col_uf_dest ?? '', $r->col_aplic_serv ?? '', $r->col_aplicacao_cidade ?? '',
                (float) $r->aliq_issqn, $reter($r), $r->col_item_lista ?? ''];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Regras de ISS', $linhas, $descricaoFiltros, [3, 4, 9], 'C2');
    }

    private function descreverFiltros(array $filtros): string
    {
        $partes = [];
        if ($filtros['texto'] !== '') {
            $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        }
        if ($filtros['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($filtros['avancado_texto'] !== '' ? $filtros['avancado_texto'] : 'sim', 0, 400, '…');
        }
        return $partes ? implode(' · ', $partes) : 'Todas as regras de ISS';
    }

    private function formulario(string $modo, $id = null) {
        $this->styles[] = '/plugins/select2/css/select2.min.css';
        $this->styles[] = '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css';
        $this->scripts[] = '/plugins/select2/js/select2.full.min.js';
        $this->scripts[] = '/plugins/select2/js/i18n/pt-BR.js';
        $this->scripts_m[] = '/dist/js/general/iss_rules/' . $modo . '.js';
        if ($id !== null) {
            $this->context['id'] = $id;
        }
        return $this->tela('general/iss_rules/form');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
