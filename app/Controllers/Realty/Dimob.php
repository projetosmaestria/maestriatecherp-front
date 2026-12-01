<?php

namespace App\Controllers\Realty;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Imobiliária > Imposto de renda > Consulta Dimob (SAX desktop: IMOBILIARIA/forms_consulta/u_consultaDimob.pas e a
 * alteração de valores de forms_cadastro/u_alteracaoMvtoIrpf.pas). Monta as páginas (listagem e visualização do par
 * proprietário × locatário) e as exportações; a listagem, os detalhes dos meses, as notas e a alteração dos valores são
 * feitos pelo JS na API (/dimob), que confere a permissão e as empresas liberadas de novo.
 * Permissões (Aba Imobiliária > Imposto de Renda): 461.01 consultar; 462.02 alterar os valores do mês; 462.01 informe.
 */
class Dimob extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    private const PERMISSAO = '461.01';
    private const TELA = 'realty/dimob';
    private const ORDENACOES = ['id', 'filial', 'ano', 'proprietario', 'locatario', 'imovel', 'locacao', 'meses', 'total_aluguel_dimob', 'total_taxa_dimob',
        'total_ir_dimob', 'total_base_informe', 'total_taxa_informe', 'total_ir_informe'];

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];

        $this->context = [
            'pagetitle' => 'Consulta Dimob',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];

        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    private function semPermissao()
    {
        if (has_permission(self::PERMISSAO)) {
            return null;
        }
        session()->setFlashdata('error_permissao', aviso_permissao(self::PERMISSAO));
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, self::TELA) === false ? $anterior : base_url('modulos'));
    }

    public function index() {
        if ($negado = $this->semPermissao()) {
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
        $this->scripts_m[] = '/dist/js/realty/dimob/index.js';
        return $this->tela('realty/dimob/index');
    }

    /** Visualização do par: totais, meses com os detalhes (recebimentos, taxa, imposto), notas fiscais e histórico. */
    public function view($id) {
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        $this->context['id'] = (int) $id;
        $this->scripts_m[] = '/dist/js/realty/dimob/view.js';
        return $this->tela('realty/dimob/view');
    }

    /**
     * Exporta a listagem com os mesmos filtros e ordem. XLSX/CSV com as colunas da grid do usuário; o PDF lista os pares com
     * os totais do ano.
     * GET realty/dimob/exportar/{csv|xlsx|pdf}?texto=&ano=&filial=&filial_nome=&proprietario=&proprietario_nome=&locatario=
     *     &locatario_nome=&imovel=&imovel_nome=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        $filtros = $this->lerFiltros();
        $colunas = preg_match('/^[a-z0-9_,]+$/', (string) $this->request->getGet('colunas')) ? (string) $this->request->getGet('colunas') : '';
        $ordem = (string) $this->request->getGet('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'proprietario';
        $direcao = $this->request->getGet('direcao') === 'desc' ? 'desc' : 'asc';

        [$status, $dados] = $this->api('GET', 'dimob/', ['query' => array_filter([
            'texto' => $filtros['texto'], 'ano' => $filtros['ano'], 'filial' => $filtros['filial'], 'proprietario' => $filtros['proprietario'],
            'locatario' => $filtros['locatario'], 'imovel' => $filtros['imovel'], 'avancado' => $filtros['avancado'], 'colunas' => $colunas,
        ], fn($v) => $v !== '') + ['offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]])]]);
        if ($status === 422) {
            return $this->texto(422, strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($status !== 200 || !isset($dados->data)) {
            return $this->texto(502, 'Não foi possível gerar a exportação da Consulta Dimob agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'consulta-dimob-' . date('Ymd-Hi');
        $t = $dados->totais ?? new \stdClass();
        $descricaoFiltros = $this->descreverFiltros($filtros) . ' · Aluguel (Dimob): R$ ' . self::moeda($t->aluguel_dimob ?? 0)
            . ' · Rendimento (informe): R$ ' . self::moeda($t->base_informe ?? 0) . ' · I.R. retido: R$ ' . self::moeda($t->ir_informe ?? 0);

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Proprietário', 'largura' => '22%'],
                ['titulo' => 'Locatário', 'largura' => '22%'],
                ['titulo' => 'Imóvel / locação', 'largura' => '12%'],
                ['titulo' => 'Ano', 'largura' => '6%', 'classe' => 'num'],
                ['titulo' => 'Meses', 'largura' => '6%', 'classe' => 'num direita'],
                ['titulo' => 'Aluguel (Dimob)', 'largura' => '11%', 'classe' => 'num direita'],
                ['titulo' => 'Rendimento (informe)', 'largura' => '11%', 'classe' => 'num direita'],
                ['titulo' => 'I.R. retido', 'largura' => '10%', 'classe' => 'num direita'],
            ];
            $linhas = array_map(fn($r) => [
                ['texto' => (string) $r->proprietario_nome, 'sub' => trim('Cód. ' . $r->proprietario . ' ' . ($r->proprietario_documento ?? ''))],
                ['texto' => (string) $r->locatario_nome, 'sub' => trim('Cód. ' . $r->locatario . ' ' . ($r->locatario_documento ?? ''))],
                ['texto' => (string) ($r->imovel_nome ?: 'Imóvel ' . $r->imovel), 'sub' => 'Locação ' . $r->locacao],
                ['texto' => (string) $r->ano, 'sub' => 'Empresa ' . $r->filial],
                (string) $r->meses,
                self::moeda($r->total_aluguel_dimob),
                self::moeda($r->total_base_informe),
                self::moeda($r->total_ir_informe),
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Consulta Dimob', $colunasPdf, $linhas, $descricaoFiltros, 'landscape');
        }

        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('consulta_dimob', explode(',', $colunas), $dados->data, $colunasTexto, [
                'pessoa'  => fn($c) => $c->coluna === 'locatario'
                    ? [['Cód. locatário', fn($r) => (int) $r->locatario, false], [$c->rotulo, fn($r) => (string) $r->locatario_nome, false],
                        ['CPF/CNPJ do locatário', fn($r) => (string) $r->locatario_documento, true]]
                    : [['Cód. proprietário', fn($r) => (int) $r->proprietario, false], [$c->rotulo, fn($r) => (string) $r->proprietario_nome, false],
                        ['CPF/CNPJ do proprietário', fn($r) => (string) $r->proprietario_documento, true]],
                'imovel'  => fn($c) => [['Imóvel', fn($r) => (string) $r->imovel_nome, false], ['Locação', fn($r) => (int) $r->locacao, false]],
                'ano'     => fn($c) => [[$c->rotulo, fn($r) => (int) $r->ano, false], ['Exercício', fn($r) => (int) $r->exercicio_ir, false]],
                'empresa' => fn($c) => [['Cód. empresa', fn($r) => (int) $r->filial, false], [$c->rotulo, fn($r) => (string) $r->empresa_nome, false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Consulta Dimob', $linhas, $descricaoFiltros, $colunasTexto, 'B2');
            }
        }

        $linhas = [['Ano-calendário', 'Cód. empresa', 'Empresa', 'Cód. proprietário', 'Proprietário', 'CPF/CNPJ do proprietário', 'Cód. locatário', 'Locatário',
            'CPF/CNPJ do locatário', 'Locação', 'Imóvel', 'Meses', 'Aluguel (Dimob)', 'Taxa (Dimob)', 'I.R. (Dimob)', 'Rendimento (informe)', 'Taxa (informe)',
            'I.R. retido']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->ano, (int) $r->filial, (string) $r->empresa_nome, (int) $r->proprietario, (string) $r->proprietario_nome,
                (string) $r->proprietario_documento, (int) $r->locatario, (string) $r->locatario_nome, (string) $r->locatario_documento, (int) $r->locacao,
                (string) $r->imovel_nome, (int) $r->meses, (float) $r->total_aluguel_dimob, (float) $r->total_taxa_dimob, (float) $r->total_ir_dimob,
                (float) $r->total_base_informe, (float) $r->total_taxa_informe, (float) $r->total_ir_informe];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Consulta Dimob', $linhas, $descricaoFiltros, [6, 9], 'B2');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }

    /** Chamada à API: [status, corpo decodificado]. */
    private function api(string $metodo, string $caminho, array $opcoes = []): array
    {
        $resposta = $this->curl->request($metodo, $caminho, ['http_errors' => false, 'timeout' => $opcoes['timeout'] ?? 180] + $opcoes);
        return [$resposta->getStatusCode(), json_decode((string) $resposta->getBody())];
    }

    private function texto(int $status, string $mensagem)
    {
        return $this->response->setStatusCode($status)->setContentType('text/plain; charset=utf-8')->setBody($mensagem);
    }

    /** Filtros da listagem vindos na URL (exportação). */
    private function lerFiltros(): array
    {
        $numero = fn($k) => (int) $this->request->getGet($k) > 0 ? (string) (int) $this->request->getGet($k) : '';
        $texto = fn($k) => trim((string) $this->request->getGet($k));
        return [
            'texto' => $texto('texto'), 'ano' => $numero('ano'), 'filial' => $numero('filial'), 'filial_nome' => $texto('filial_nome'),
            'proprietario' => $numero('proprietario'), 'proprietario_nome' => $texto('proprietario_nome'),
            'locatario' => $numero('locatario'), 'locatario_nome' => $texto('locatario_nome'),
            'imovel' => $numero('imovel'), 'imovel_nome' => $texto('imovel_nome'),
            'avancado' => $texto('avancado'), 'avancado_texto' => $texto('avancado_texto'),
        ];
    }

    private function descreverFiltros(array $f): string
    {
        $partes = [];
        $limitar = fn($t) => mb_strimwidth($t, 0, 80, '…');
        if ($f['ano'] !== '') $partes[] = 'Ano-calendário: ' . $f['ano'];
        if ($f['texto'] !== '') $partes[] = 'Busca: "' . $f['texto'] . '"';
        foreach (['filial' => 'Empresa', 'proprietario' => 'Proprietário', 'locatario' => 'Locatário', 'imovel' => 'Imóvel'] as $campo => $rotulo) {
            if ($f[$campo] !== '') $partes[] = $rotulo . ': ' . ($f[$campo . '_nome'] !== '' ? $limitar($f[$campo . '_nome']) : $f[$campo]);
        }
        if ($f['avancado'] !== '') $partes[] = 'Filtro avançado: ' . mb_strimwidth($f['avancado_texto'] !== '' ? $f['avancado_texto'] : 'sim', 0, 400, '…');
        return $partes ? implode(' · ', $partes) : 'Todos os anos';
    }

    public static function moeda($v): string
    {
        return number_format((float) $v, 2, ',', '.');
    }
}
