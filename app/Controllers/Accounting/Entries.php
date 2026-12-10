<?php

namespace App\Controllers\Accounting;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Contábil > Lançamentos contábeis: a consulta por lançamento (SAX desktop: CONTABIL/forms_consulta/
 * u_consultaMvtoContabil.pas e forms_cadastro/u_cadastroMvtoContabil.pas, com as correções dos commits fd39eaa9e e
 * 3bd6b633f do desktop). Monta as páginas e a exportação; a listagem e a alteração são feitas pelo JS na API
 * (/contabil_lancamento), que confere as permissões de novo. O relatório de conferência é o do Lote de lançamentos
 * (accounting/lots/conferencia), com os lotes dos lançamentos escolhidos.
 *
 * Permissões do Lote de lançamentos (164 - Consulta Lançamentos): .01 abre a tela, .03 altera o lançamento, .05
 * exportação e relatório de conferência, .06 altera o lançamento de um lote da integração (pagar, receber e arquivo
 * retorno). Os lançamentos são incluídos e excluídos pelo Lote de lançamentos.
 */
class Entries extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Contábil e Escrita > Contábil > 164 - Consulta Lançamentos
    private const PERMISSAO_CONSULTAR = '164.01';
    private const PERMISSAO_ALTERAR = '164.03';
    private const PERMISSAO_RELATORIO = '164.05';

    private const ORDENACOES = ['codigo', 'lote', 'data_lancamento', 'periodo', 'empresa', 'debito', 'credito', 'valor', 'situacao', 'origem', 'titulo'];
    private const SITUACOES = ['A' => 'Abertos', 'E' => 'Encerrados'];
    private const ORIGENS = ['M' => 'Lotes manuais', 'P' => 'Pagar', 'R' => 'Receber', 'I' => 'Imobiliária (arquivo retorno)'];
    private const TELA = 'accounting/entries';

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css', '/dist/css/lote_contabil.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];

        $this->context = [
            'pagetitle' => "Lançamentos contábeis",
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
        $this->scripts_m[] = '/dist/js/accounting/entries/index.js';
        return $this->tela('accounting/entries/index');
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
        $data = fn($v) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $v) ? $v : '';
        $numero = fn($v) => preg_match('/^\d{1,10}$/', $v) ? $v : '';
        $valor = fn($v) => preg_match('/^\d{1,12}([.,]\d{1,2})?$/', $v) ? $v : '';
        return [
            'texto'          => $g('texto'),
            'filial'         => preg_match('/^\d+$/', $g('filial')) ? $g('filial') : '',
            'filial_texto'   => $g('filial_texto'),
            'lote'           => $numero($g('lote')),
            'situacao'       => isset(self::SITUACOES[$g('situacao')]) ? $g('situacao') : '',
            'origem'         => isset(self::ORIGENS[$g('origem')]) ? $g('origem') : '',
            'data_inicial'   => $data($g('data_inicial')),
            'data_final'     => $data($g('data_final')),
            'conta'          => $numero($g('conta')),
            'conta_texto'    => $g('conta_texto'),
            'valor_inicial'  => $valor($g('valor_inicial')),
            'valor_final'    => $valor($g('valor_final')),
            'titulo_pagar'   => $numero($g('titulo_pagar')),
            'titulo_receber' => $numero($g('titulo_receber')),
            'ids'            => preg_match('/^[\w,-]+$/', $g('ids')) ? $g('ids') : '',
            'avancado'       => $g('avancado'),
            'avancado_texto' => $g('avancado_texto'),
        ];
    }

    private function parametrosApi(array $f): array
    {
        $chaves = ['filial', 'lote', 'situacao', 'origem', 'data_inicial', 'data_final', 'conta', 'valor_inicial', 'valor_final', 'titulo_pagar', 'titulo_receber', 'ids', 'avancado'];
        return array_filter(array_intersect_key($f, array_flip($chaves)), fn($v) => $v !== '') + ['texto' => $f['texto']];
    }

    /**
     * Exporta os lançamentos com os mesmos filtros e ordem da listagem.
     * GET accounting/entries/exportar/{csv|xlsx|pdf}?texto=&filial=&lote=&situacao=&origem=&data_inicial=&data_final=&conta=
     *     &valor_inicial=&valor_final=&titulo_pagar=&titulo_receber=&avancado=&colunas=&ordem=&direcao=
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
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : '';
        $direcao = $this->request->getGet('direcao') === 'asc' ? 'asc' : 'desc';

        $resposta = $this->curl->request('GET', 'contabil_lancamento/', [
            'http_errors' => false,
            'timeout' => 180,
            'query' => $this->parametrosApi($filtros) + array_filter(['colunas' => $colunas]) + [
                'offset' => 0,
                'limit'  => -1,
            ] + ($ordem !== '' ? ['ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]])] : []),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação dos lançamentos agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'lancamentos-contabeis-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros) . ' · Soma dos valores: R$ ' . number_format((float) ($dados->soma ?? 0), 2, ',', '.');
        $data = fn($iso) => $iso ? implode('/', array_reverse(explode('-', substr((string) $iso, 0, 10)))) : '';
        $empresa = fn($r) => $r->filial ? $r->filial . ($r->empresa_nome ? ' - ' . $r->empresa_nome : '') : 'Sem empresa';
        $conta = fn($c) => $c && !empty($c->codigo) ? trim(($c->cod_contabil ?: $c->codigo) . ' ' . ($c->nome ?? '')) : '';
        $complemento = fn($r) => trim((string) $r->complemento) === '.' ? '' : trim(preg_replace('/\s+/', ' ', (string) $r->complemento));
        $historico = fn($r) => trim(($r->historico_codigo ? $r->historico_codigo . ' - ' . $r->historico_nome : ''));
        $situacao = fn($r) => $r->bloqueio && $r->situacao !== 'E' ? 'Aberto (competência encerrada)' : $r->situacao_nome;
        $titulo = fn($r) => $r->titulo ? ($r->tipo === 'P' ? 'Pagar ' : ($r->tipo === 'R' ? 'Receber ' : '')) . $r->titulo : '';

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Data', 'largura' => '7%'],
                ['titulo' => 'Lanç. / lote', 'largura' => '7%', 'classe' => 'num'],
                ['titulo' => 'Empresa', 'largura' => '11%'],
                ['titulo' => 'Débito', 'largura' => '17%'],
                ['titulo' => 'Crédito', 'largura' => '17%'],
                ['titulo' => 'Histórico', 'largura' => '25%'],
                ['titulo' => 'Valor', 'largura' => '8%', 'classe' => 'num'],
                ['titulo' => 'Origem / situação', 'largura' => '8%'],
            ];
            $linhas = array_map(fn($r) => [
                ['texto' => $data($r->data_lancamento), 'sub' => $r->competencia],
                ['texto' => (string) (int) $r->numero, 'sub' => 'lote ' . (int) $r->lote],
                $empresa($r),
                $conta($r->conta_debito),
                $conta($r->conta_credito),
                ['texto' => mb_strimwidth($complemento($r), 0, 160, '…'), 'sub' => trim($historico($r) . ($titulo($r) ? ' · título ' . $titulo($r) : ''), ' ·')],
                number_format((float) $r->valor, 2, ',', '.'),
                ['texto' => $r->origem_nome, 'sub' => $situacao($r)],
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de lançamentos contábeis', $colunasPdf, $linhas, $descricaoFiltros, 'landscape');
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('lancamentos_contabeis', explode(',', $colunas), $dados->data, $colunasTexto, [
                'lancamento' => fn($c) => [['Lançamento', fn($r) => (int) $r->numero, false], ['Histórico do lançamento', $complemento, false]],
                'periodo'    => fn($c) => [['Competência', fn($r) => (string) $r->competencia, true]],
                'empresa'    => fn($c) => [[$c->rotulo, $empresa, false]],
                'conta'      => fn($c) => [['Conta a ' . ($c->coluna === 'debito' ? 'débito' : 'crédito'), fn($r) => $conta($r->{$c->dado}), false]],
                'lote'       => fn($c) => [['Lote', fn($r) => (int) $r->lote, false], ['Origem do lote', fn($r) => (string) $r->origem_nome, false]],
                'situacao'   => fn($c) => [[$c->rotulo, $situacao, false]],
                'titulo'     => fn($c) => [[$c->rotulo, $titulo, false]],
                'codigo'     => fn($c) => [[$c->rotulo, fn($r) => (int) ($r->{$c->dado} ?? 0), false]],
                'contagem'   => fn($c) => [[$c->rotulo, fn($r) => (int) ($r->{$c->dado} ?? 0), false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Lançamentos contábeis', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        $linhas = [['Lançamento', 'Data', 'Competência', 'Lote', 'Empresa', 'Conta a débito', 'Conta a crédito', 'Valor', 'Histórico padrão', 'Histórico do lançamento', 'Título', 'Origem do lote', 'Situação']];
        foreach ($dados->data as $r) {
            $linhas[] = [
                (int) $r->numero, $data($r->data_lancamento), $r->competencia, (int) $r->lote, $empresa($r), $conta($r->conta_debito),
                $conta($r->conta_credito), (float) $r->valor, $historico($r), $complemento($r), $titulo($r), $r->origem_nome, $situacao($r),
            ];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Lançamentos contábeis', $linhas, $descricaoFiltros, [3], 'C2');
    }

    private function descreverFiltros(array $filtros): string
    {
        $partes = [];
        if ($filtros['texto'] !== '') {
            $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        }
        if ($filtros['filial'] !== '') {
            $partes[] = 'Empresa: ' . ($filtros['filial'] === '0' ? 'sem empresa' : ($filtros['filial_texto'] !== '' ? $filtros['filial_texto'] : $filtros['filial']));
        }
        if ($filtros['lote'] !== '') {
            $partes[] = 'Lote ' . $filtros['lote'];
        }
        if ($filtros['situacao'] !== '') {
            $partes[] = self::SITUACOES[$filtros['situacao']];
        }
        if ($filtros['origem'] !== '') {
            $partes[] = 'Origem: ' . self::ORIGENS[$filtros['origem']];
        }
        $data = fn($iso) => implode('/', array_reverse(explode('-', $iso)));
        if ($filtros['data_inicial'] !== '' || $filtros['data_final'] !== '') {
            $partes[] = 'Lançamento ' . ($filtros['data_inicial'] !== '' ? 'de ' . $data($filtros['data_inicial']) . ' ' : '')
                . ($filtros['data_final'] !== '' ? 'até ' . $data($filtros['data_final']) : '');
        }
        if ($filtros['conta'] !== '') {
            $partes[] = 'Conta: ' . ($filtros['conta_texto'] !== '' ? $filtros['conta_texto'] : $filtros['conta']);
        }
        if ($filtros['valor_inicial'] !== '' || $filtros['valor_final'] !== '') {
            $partes[] = 'Valor ' . ($filtros['valor_inicial'] !== '' ? 'de ' . $filtros['valor_inicial'] . ' ' : '') . ($filtros['valor_final'] !== '' ? 'até ' . $filtros['valor_final'] : '');
        }
        if ($filtros['titulo_pagar'] !== '') {
            $partes[] = 'Título a pagar ' . $filtros['titulo_pagar'];
        }
        if ($filtros['titulo_receber'] !== '') {
            $partes[] = 'Título a receber ' . $filtros['titulo_receber'];
        }
        if ($filtros['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($filtros['avancado_texto'] !== '' ? $filtros['avancado_texto'] : 'sim', 0, 400, '…');
        }
        return $partes ? implode(' · ', $partes) : 'Todos os lançamentos';
    }

    private function formulario(string $modo, $id) {
        $this->scripts_m[] = '/dist/js/accounting/entries/' . $modo . '.js';
        $this->context['id'] = $id;
        return $this->tela('accounting/entries/form');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
