<?php

namespace App\Controllers\Accounting;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Contábil e Escrita > Cadastros > Plano contábil (SAX desktop: FINANCEIRO/forms_consulta/u_consultaPlanoContabil.pas e
 * forms_cadastro/u_cadastroPlanoContabil.pas, com as correções do commit 5f8a1eee2 do desktop). Monta as páginas e a
 * exportação; a listagem, a gravação, a exclusão e as ações do plano (atualizar titular, sincronizar, gerar idêntico e
 * ajustar estrutura) são feitas pelo JS na API (/plano_contabil), que confere as permissões e o parâmetro de novo.
 *
 * Permissões (as do desktop): 064 - Plano financeiro (.01 abre a tela, .02 inclui, .03 altera e as ações do plano,
 * .04 exportação, .06 exclui) e 174.01 - Gerar plano contábil idêntico ao plano financeiro. Com o parâmetro "Plano
 * contábil idêntico ao plano financeiro" em Sim (todos os clientes hoje), incluir, alterar e excluir ficam com o aviso
 * de que a conta é cadastrada no plano financeiro, como no desktop.
 */
class Accounting_plan extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Financeiro > Cadastros > 064 - Plano financeiro
    private const PERMISSAO_CONSULTAR = '064.01';
    private const PERMISSAO_NOVO = '064.02';
    private const PERMISSAO_ALTERAR = '064.03';
    private const PERMISSAO_RELATORIO = '064.04';

    private const ORDENACOES = ['cod_contabil', 'codigo', 'nome', 'tipo_conta', 'ana_sin', 'deb_cre', 'ativa', 'nivel', 'superior', 'cod_relacional', 'data_cadastro', 'data_alteracao'];
    private const TIPOS_CONTA = ['A' => 'Ativo', 'P' => 'Passivo', 'R' => 'Resultado', 'L' => 'Patrimônio líquido', 'C' => 'Compensação'];
    private const ANA_SIN = ['S' => 'Sintéticas', 'A' => 'Analíticas'];
    private const NATUREZAS = ['D' => 'Devedoras', 'C' => 'Credoras', 'N' => 'Sem natureza'];
    private const SITUACOES = ['S' => 'Ativas', 'N' => 'Inativas'];
    private const TELA = 'accounting/accounting_plan';

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css', '/dist/css/plano_contabil.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];

        $this->context = [
            'pagetitle' => "Plano contábil",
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
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, self::TELA) === false ? $anterior : base_url(self::TELA));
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
        $this->scripts_m[] = '/dist/js/accounting/accounting_plan/index.js';
        return $this->tela('accounting/accounting_plan/index');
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

    /** Filtros da listagem (os mesmos da grid), já conferidos. */
    private function lerFiltros(): array
    {
        $g = fn($nome) => trim((string) $this->request->getGet($nome));
        return [
            'texto'          => $g('texto'),
            'tipo_conta'     => isset(self::TIPOS_CONTA[$g('tipo_conta')]) ? $g('tipo_conta') : '',
            'ana_sin'        => isset(self::ANA_SIN[$g('ana_sin')]) ? $g('ana_sin') : '',
            'deb_cre'        => isset(self::NATUREZAS[$g('deb_cre')]) ? $g('deb_cre') : '',
            'ativa'          => isset(self::SITUACOES[$g('ativa')]) ? $g('ativa') : '',
            'avancado'       => $g('avancado'),
            'avancado_texto' => $g('avancado_texto'),
        ];
    }

    /**
     * Exporta as contas com os mesmos filtros e ordem da listagem.
     * GET accounting/accounting_plan/exportar/{csv|xlsx|pdf}?texto=&tipo_conta=&ana_sin=&deb_cre=&ativa=&avancado=&colunas=&ordem=&direcao=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao(self::PERMISSAO_RELATORIO)) {
            return $negado;
        }

        $filtros = $this->lerFiltros();
        // Ordem: os campos fixos ou uma das colunas escolhidas na grid (a API confere pelo catálogo)
        $colunas = preg_match('/^[a-z_,]+$/', (string) $this->request->getGet('colunas')) ? (string) $this->request->getGet('colunas') : '';
        $ordem = (string) $this->request->getGet('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'cod_contabil';
        $direcao = $this->request->getGet('direcao') === 'desc' ? 'desc' : 'asc';

        $parametros = array_filter([
            'tipo_conta' => $filtros['tipo_conta'], 'ana_sin' => $filtros['ana_sin'], 'deb_cre' => $filtros['deb_cre'],
            'ativa' => $filtros['ativa'], 'avancado' => $filtros['avancado'], 'colunas' => $colunas,
        ], fn($v) => $v !== '');
        $resposta = $this->curl->request('GET', 'plano_contabil/', [
            'http_errors' => false,
            'timeout' => 180,
            'query' => $parametros + [
                'texto'  => $filtros['texto'],
                'offset' => 0,
                'limit'  => -1,
                'ordem'  => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação do plano contábil agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'plano-contabil-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros);
        $data = fn($iso) => $iso ? implode('/', array_reverse(explode('-', substr((string) $iso, 0, 10)))) : '';
        $natureza = fn($r) => $r->deb_cre ? (string) $r->deb_cre_nome : '';

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Código contábil', 'largura' => '15%'],
                ['titulo' => 'Conta', 'largura' => '37%'],
                ['titulo' => 'Reduzido', 'largura' => '8%', 'classe' => 'num'],
                ['titulo' => 'Tipo', 'largura' => '14%'],
                ['titulo' => 'Sint./anal.', 'largura' => '9%'],
                ['titulo' => 'Natureza', 'largura' => '9%'],
                ['titulo' => 'Situação', 'largura' => '8%'],
            ];
            // Nome recuado pelo nível, como a árvore do plano (espaços que o PDF não junta)
            $recuo = fn($r) => str_repeat("\u{00A0}\u{00A0}\u{00A0}", max((int) $r->nivel - 1, 0));
            $linhas = array_map(fn($r) => [
                $r->cod_contabil,
                $r->ana_sin === 'S' ? ['texto' => $recuo($r) . $r->nome, 'sub' => $r->cod_relacional !== '' ? 'Relacional ' . $r->cod_relacional : ''] : $recuo($r) . $r->nome,
                (int) $r->reduzido,
                $r->tipo_conta_nome,
                $r->ana_sin_nome,
                $natureza($r),
                $r->situacao_nome,
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Plano contábil', $colunasPdf, $linhas, $descricaoFiltros, 'portrait');
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('plano_contabil', explode(',', $colunas), $dados->data, $colunasTexto, [
                'conta'      => fn($c) => [['Código contábil', fn($r) => (string) $r->cod_contabil, true], ['Nome da conta', fn($r) => (string) $r->nome, false]],
                'codigo'     => fn($c) => [[$c->rotulo, fn($r) => (int) ($r->{$c->dado} ?? 0), false]],
                'tipo_conta' => fn($c) => [[$c->rotulo, fn($r) => (string) $r->tipo_conta_nome, false]],
                'ana_sin'    => fn($c) => [[$c->rotulo, fn($r) => (string) $r->ana_sin_nome, false]],
                'natureza'   => fn($c) => [[$c->rotulo, $natureza, false]],
                'situacao'   => fn($c) => [[$c->rotulo, fn($r) => (string) $r->situacao_nome, false]],
                'contagem'   => fn($c) => [[$c->rotulo, fn($r) => (int) ($r->{$c->dado} ?? 0), false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Plano contábil', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        $linhas = [['Código contábil', 'Nome da conta', 'Reduzido', 'Nível', 'Sintética/analítica', 'Tipo de conta', 'Natureza', 'Situação', 'Conta superior', 'Código relacional', 'Sai nos relatórios', 'Cadastro', 'Última alteração']];
        foreach ($dados->data as $r) {
            $linhas[] = [
                $r->cod_contabil, $r->nome, (int) $r->reduzido, (int) $r->nivel, $r->ana_sin_nome, $r->tipo_conta_nome, $natureza($r), $r->situacao_nome,
                $r->superior_texto, $r->cod_relacional, $r->relatorios_texto, $data($r->data_cadastro), $data($r->data_alteracao),
            ];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Plano contábil', $linhas, $descricaoFiltros, [1, 10], 'C2');
    }

    private function descreverFiltros(array $filtros): string
    {
        $partes = [];
        if ($filtros['texto'] !== '') {
            $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        }
        if ($filtros['tipo_conta'] !== '') {
            $partes[] = 'Tipo: ' . self::TIPOS_CONTA[$filtros['tipo_conta']];
        }
        if ($filtros['ana_sin'] !== '') {
            $partes[] = self::ANA_SIN[$filtros['ana_sin']];
        }
        if ($filtros['deb_cre'] !== '') {
            $partes[] = self::NATUREZAS[$filtros['deb_cre']];
        }
        if ($filtros['ativa'] !== '') {
            $partes[] = self::SITUACOES[$filtros['ativa']];
        }
        if ($filtros['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($filtros['avancado_texto'] !== '' ? $filtros['avancado_texto'] : 'sim', 0, 400, '…');
        }
        return $partes ? implode(' · ', $partes) : 'Todas as contas';
    }

    private function formulario(string $modo, $id = null) {
        $this->scripts_m[] = '/dist/js/accounting/accounting_plan/' . $modo . '.js';
        if ($id !== null) {
            $this->context['id'] = $id;
        }
        return $this->tela('accounting/accounting_plan/form');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
