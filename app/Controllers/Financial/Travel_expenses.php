<?php

namespace App\Controllers\Financial;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Financeiro > Cadastros > Despesas de viagem (SAX desktop: _Shared/DespesasViagem.pas e CadDespesasViagem.pas).
 * Monta as páginas e a exportação; a listagem e a gravação são feitas pelo JS na API (/despesa_viagem),
 * que confere as permissões de novo. O item 200 do desktop não tem função de consulta nem de relatórios:
 * a listagem, a visualização e a exportação ficam livres, como no desktop.
 */
class Travel_expenses extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Aba Financeiro > Cadastros > 200 - Despesas de Viagem
    private const PERMISSAO_NOVO = '200.01';
    private const PERMISSAO_ALTERAR = '200.02';
    private const PERMISSAO_EXCLUIR = '200.03';

    private const ORDENACOES = ['codigo', 'descricao', 'valor', 'ativo'];
    private const TELA = 'financial/travel_expenses';

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];

        $this->context = [
            'pagetitle' => "Despesas de viagem",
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
        return redirect()->to(base_url(self::TELA));
    }

    public function index() {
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
        $this->scripts_m[] = '/dist/js/financial/travel_expenses/index.js';
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR);
        return $this->tela('financial/travel_expenses/index');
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
        return $this->formulario('view', $id);
    }

    /**
     * Exporta as despesas com os mesmos filtros e ordem da listagem.
     * GET financial/travel_expenses/exportar/{csv|xlsx|pdf}?texto=&ativo=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }

        $ativo = (string) $this->request->getGet('ativo');
        $filtros = [
            'texto'    => trim((string) $this->request->getGet('texto')),
            'ativo'    => in_array($ativo, ['S', 'N'], true) ? $ativo : '',
            'avancado' => trim((string) $this->request->getGet('avancado')),
            'avancado_texto' => trim((string) $this->request->getGet('avancado_texto')),
        ];
        // Ordem: os campos fixos ou uma das colunas escolhidas na grid (a API confere pelo catálogo)
        $colunas = preg_match('/^[a-z_,]+$/', (string) $this->request->getGet('colunas')) ? (string) $this->request->getGet('colunas') : '';
        $ordem = (string) $this->request->getGet('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'descricao';
        $direcao = $this->request->getGet('direcao') === 'desc' ? 'desc' : 'asc';

        $resposta = $this->curl->request('GET', 'despesa_viagem/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_filter(['avancado' => $filtros['avancado'], 'colunas' => $colunas, 'ativo' => $filtros['ativo']], fn($v) => $v !== '') + [
                'texto'  => $filtros['texto'],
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
        // Banco da empresa sem a tabela despesas_viagem (desktop desatualizado)
        if ($resposta->getStatusCode() === 409) {
            return $this->response->setStatusCode(409)->setBody(strip_tags($dados->message ?? 'O banco desta empresa não tem o cadastro de despesas de viagem.'));
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação de despesas de viagem agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'despesas-viagem-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros);
        $simNao = fn($v) => $v === 'N' ? 'Não' : 'Sim';

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Cód.', 'largura' => '10%', 'classe' => 'num'],
                ['titulo' => 'Despesa', 'largura' => '60%'],
                ['titulo' => 'Valor padrão', 'largura' => '18%', 'classe' => 'num'],
                ['titulo' => 'Ativa', 'largura' => '12%'],
            ];
            $linhas = array_map(fn($d) => [$d->codigo, $d->descricao, number_format((float) $d->valor, 2, ',', '.'), $simNao($d->ativo)], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de despesas de viagem', $colunasPdf, $linhas, $descricaoFiltros);
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('despesas_viagem', explode(',', $colunas), $dados->data, $colunasTexto, [
                'codigo'   => fn($c) => [[$c->rotulo === 'Cód.' ? 'Código' : $c->rotulo, fn($d) => (int) $d->codigo, false]],
                'despesa'  => fn($c) => [['Despesa', fn($d) => (string) $d->descricao, true]],
                'contagem' => fn($c) => [[$c->rotulo, fn($d) => (int) ($d->{$c->dado} ?? 0), false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Despesas de viagem', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        $linhas = [['Código', 'Despesa', 'Valor padrão', 'Ativa']];
        foreach ($dados->data as $d) {
            $linhas[] = [$d->codigo, $d->descricao, (float) $d->valor, $simNao($d->ativo)];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Despesas de viagem', $linhas, $descricaoFiltros, [2, 4], 'C2');
    }

    private function descreverFiltros(array $filtros): string
    {
        $partes = [];
        if ($filtros['texto'] !== '') {
            $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        }
        if ($filtros['ativo'] !== '') {
            $partes[] = $filtros['ativo'] === 'S' ? 'Só as ativas' : 'Só as inativas';
        }
        if ($filtros['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($filtros['avancado_texto'] !== '' ? $filtros['avancado_texto'] : 'sim', 0, 400, '…');
        }
        return $partes ? implode(' · ', $partes) : 'Todas as despesas de viagem';
    }

    private function formulario(string $modo, $id = null) {
        $this->scripts_m[] = '/dist/js/financial/travel_expenses/' . $modo . '.js';
        if ($id !== null) {
            $this->context['id'] = $id;
        }
        return $this->tela('financial/travel_expenses/form');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
