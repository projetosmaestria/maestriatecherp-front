<?php

namespace App\Controllers\Accounting;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Contábil e Escrita > Cadastros > Plano contábil Receita Federal (SAX desktop: _Shared/forms_consulta/
 * u_consultaPlanoContabilReceita.pas, com as correções do commit 2b321739c do desktop). Só consulta, como no desktop:
 * o plano de contas referencial da Receita é um catálogo oficial, igual em todas as bases. Monta a página e a
 * exportação; a listagem e a prévia são feitas pelo JS na API (/plano_contabil_receita). O vínculo com a empresa é a
 * conta da Receita escolhida no cadastro do plano financeiro (Financeiro > Cadastros > Plano financeiro).
 *
 * Permissões (as do desktop, que abre a tela pelo menu Contábil com a 064): 064 - Plano financeiro (.01 abre a tela,
 * .04 exportação).
 */
class Referential_plan extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Financeiro > Cadastros > 064 - Plano financeiro
    private const PERMISSAO_CONSULTAR = '064.01';
    private const PERMISSAO_RELATORIO = '064.04';

    private const ORDENACOES = ['codigo', 'descricao', 'tipo', 'natureza', 'nivel', 'superior', 'dt_ini', 'dt_fim'];
    private const TIPOS = ['A' => 'Analíticas', 'S' => 'Sintéticas'];
    private const NATUREZAS = ['1' => 'Ativo', '2' => 'Passivo', '3' => 'Patrimônio líquido', '4' => 'Resultado'];
    private const LIGADAS = ['S' => 'Ligadas ao plano financeiro', 'N' => 'Sem ligação com o plano financeiro'];
    private const TELA = 'accounting/referential_plan';

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css', '/dist/css/plano_contabil.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];

        $this->context = [
            'pagetitle' => "Plano contábil Receita Federal",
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
        $this->scripts_m[] = '/dist/js/accounting/referential_plan/index.js';

        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('accounting/referential_plan/index', $this->context);
    }

    /** Filtros da listagem (os mesmos da grid), já conferidos. */
    private function lerFiltros(): array
    {
        $g = fn($nome) => trim((string) $this->request->getGet($nome));
        return [
            'texto'          => $g('texto'),
            'tipo'           => isset(self::TIPOS[$g('tipo')]) ? $g('tipo') : '',
            'natureza'       => isset(self::NATUREZAS[$g('natureza')]) ? $g('natureza') : '',
            'ligada'         => isset(self::LIGADAS[$g('ligada')]) ? $g('ligada') : '',
            'avancado'       => $g('avancado'),
            'avancado_texto' => $g('avancado_texto'),
        ];
    }

    /**
     * Exporta as contas com os mesmos filtros e ordem da listagem.
     * GET accounting/referential_plan/exportar/{csv|xlsx|pdf}?texto=&tipo=&natureza=&ligada=&avancado=&colunas=&ordem=&direcao=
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
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'codigo';
        $direcao = $this->request->getGet('direcao') === 'desc' ? 'desc' : 'asc';
        // O PDF sempre traz o plano financeiro ligado
        $colunasApi = $formato === 'pdf' ? 'plano_financeiro' : $colunas;

        $parametros = array_filter([
            'tipo' => $filtros['tipo'], 'natureza' => $filtros['natureza'], 'ligada' => $filtros['ligada'],
            'avancado' => $filtros['avancado'], 'colunas' => $colunasApi,
        ], fn($v) => $v !== '');
        $resposta = $this->curl->request('GET', 'plano_contabil_receita/', [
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
                ->setBody('Não foi possível gerar a exportação do plano contábil da Receita Federal agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'plano-contabil-receita-federal-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros);
        $data = fn($iso) => $iso ? implode('/', array_reverse(explode('-', substr((string) $iso, 0, 10)))) : '';

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Código', 'largura' => '15%'],
                ['titulo' => 'Conta', 'largura' => '45%'],
                ['titulo' => 'Sint./anal.', 'largura' => '9%'],
                ['titulo' => 'Natureza', 'largura' => '11%'],
                ['titulo' => 'Plano financeiro ligado', 'largura' => '20%'],
            ];
            // Descrição recuada pelo nível, como a árvore do plano (espaços que o PDF não junta)
            $recuo = fn($r) => str_repeat("\u{00A0}\u{00A0}\u{00A0}", max((int) $r->nivel - 1, 0));
            $linhas = array_map(fn($r) => [
                $r->codigo,
                $recuo($r) . $r->descricao,
                $r->tipo_nome,
                $r->natureza_nome,
                (string) ($r->col_plano_financeiro ?? ''),
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Plano contábil Receita Federal', $colunasPdf, $linhas, $descricaoFiltros, 'portrait');
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('plano_contabil_receita', explode(',', $colunas), $dados->data, $colunasTexto, [
                'conta'    => fn($c) => [['Código', fn($r) => (string) $r->codigo, true], ['Descrição', fn($r) => (string) $r->descricao, false]],
                'tipo'     => fn($c) => [[$c->rotulo, fn($r) => (string) $r->tipo_nome, false]],
                'natureza' => fn($c) => [[$c->rotulo, fn($r) => (string) $r->natureza_nome, false]],
                'contagem' => fn($c) => [[$c->rotulo, fn($r) => (int) ($r->{$c->dado} ?? 0), false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Plano contábil Receita Federal', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        $linhas = [['Código', 'Descrição', 'Sintética/analítica', 'Natureza', 'Nível', 'Conta superior', 'Início da validade', 'Fim da validade', 'Orientações']];
        foreach ($dados->data as $r) {
            $linhas[] = [
                $r->codigo, $r->descricao, $r->tipo_nome, $r->natureza_nome, (int) $r->nivel, $r->superior_texto,
                $data($r->dt_ini), $data($r->dt_fim), $r->orientacoes,
            ];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Plano contábil Receita Federal', $linhas, $descricaoFiltros, [1], 'C2');
    }

    private function descreverFiltros(array $filtros): string
    {
        $partes = [];
        if ($filtros['texto'] !== '') {
            $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        }
        if ($filtros['tipo'] !== '') {
            $partes[] = self::TIPOS[$filtros['tipo']];
        }
        if ($filtros['natureza'] !== '') {
            $partes[] = 'Natureza: ' . self::NATUREZAS[$filtros['natureza']];
        }
        if ($filtros['ligada'] !== '') {
            $partes[] = self::LIGADAS[$filtros['ligada']];
        }
        if ($filtros['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($filtros['avancado_texto'] !== '' ? $filtros['avancado_texto'] : 'sim', 0, 400, '…');
        }
        return $partes ? implode(' · ', $partes) : 'Todas as contas';
    }
}
