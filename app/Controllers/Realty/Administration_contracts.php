<?php

namespace App\Controllers\Realty;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;
use Dompdf\Dompdf;
use Dompdf\Options;

/**
 * Imobiliária > Contratos de administração (SAX desktop: IMOBILIARIA/forms_cadastro/u_cadastroContratoAdm.pas e
 * forms_consulta/u_consultaContratoAdm.pas). Monta as páginas, a exportação e os documentos em PDF; a listagem e a
 * gravação são feitas pelo JS na API (/contrato_adm), que confere as permissões e as empresas liberadas de novo.
 */
class Administration_contracts extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Imobiliária > Contratos > 448 - Contrato de Adm
    private const PERMISSAO_CONSULTAR = '448.01';
    private const PERMISSAO_NOVO = '448.02';
    private const PERMISSAO_ALTERAR = '448.03';
    private const PERMISSAO_EXCLUIR = '448.04';
    private const PERMISSAO_RELATORIOS = '448.05';
    private const PERMISSAO_DUPLICAR = '448.07';

    private const ORDENACOES = ['codigo', 'imovel', 'proprietario', 'vigencia_final', 'vigencia_inicial', 'valor_aluguel', 'taxa', 'situacao',
        'filial', 'aluguel_garantido', 'qtd_proprietarios', 'duracao'];
    private const SITUACOES = ['A' => 'Ativo', 'I' => 'Inativo', 'C' => 'Cancelado'];
    private const VIGENCIAS = ['vigente' => 'Vigentes', 'a_vencer' => 'Vencem em até 90 dias', 'vencida' => 'Vigência vencida'];
    private const TELA = 'realty/administration_contracts';
    // Contrato e procuração com o texto do modelo do desktop (relatorioContratoAdministracao.fr3 e
    // relatorioProcuracaoProprietario.fr3), que é próprio de uma empresa: liberados por empresa_recurso()
    private const RECURSO_MODELOS = 'contrato_adm_modelos';

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];

        $this->context = [
            'pagetitle' => "Contratos de administração",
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
        $this->scripts_m[] = '/dist/js/realty/administration_contracts/index.js';
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR);
        $this->context['modelos'] = empresa_recurso(self::RECURSO_MODELOS);
        return $this->tela('realty/administration_contracts/index');
    }

    /** Novo contrato; com ?duplicar=<número>, a duplicação desse contrato (448.02 e 448.07). */
    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $duplicar = (int) $this->request->getGet('duplicar');
        if ($duplicar > 0) {
            if ($negado = $this->semPermissao(self::PERMISSAO_DUPLICAR)) {
                return $negado;
            }
            $this->context['duplicar'] = $duplicar;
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
     * Exporta os contratos com os mesmos filtros e ordem da listagem.
     * GET realty/administration_contracts/exportar/{csv|xlsx|pdf}?texto=&filial=&situacao=&vigencia=&garantido=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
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

        $filtros = $this->lerFiltros();
        // Ordem: os campos fixos ou uma das colunas escolhidas na grid (a API confere pelo catálogo)
        $colunas = preg_match('/^[a-z0-9_,]+$/', (string) $this->request->getGet('colunas')) ? (string) $this->request->getGet('colunas') : '';
        $ordem = (string) $this->request->getGet('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'codigo';
        $direcao = $this->request->getGet('direcao') === 'asc' ? 'asc' : 'desc';

        $resposta = $this->curl->request('GET', 'contrato_adm/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_filter([
                'avancado' => $filtros['avancado'], 'colunas' => $colunas, 'filial' => $filtros['filial'], 'situacao' => $filtros['situacao'],
                'vigencia' => $filtros['vigencia'], 'garantido' => $filtros['garantido'],
            ], fn($v) => $v !== '') + [
                'texto'  => $filtros['texto'],
                'offset' => 0,
                'limit'  => -1,
                'ordem'  => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação de contratos de administração agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'contratos-de-administracao-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros);
        $data = fn($d) => $d ? date('d/m/Y', strtotime(substr((string) $d, 0, 10))) : '';
        $vigencia = fn($r) => trim($data($r->vigencia_inicial) . ' a ' . $data($r->vigencia_final), ' a');
        $situacao = fn($r) => self::SITUACOES[$r->situacao] ?? '';
        $empresa = fn($r) => trim($r->filial . ($r->empresa_nome !== '' ? ' - ' . $r->empresa_nome : ''));
        $proprietario = fn($r) => trim((string) ($r->proprietario_nome ?? '')) . ((int) ($r->qtd_proprietarios ?? 0) > 1 ? ' (+' . ((int) $r->qtd_proprietarios - 1) . ')' : '');
        $taxa = fn($r) => $r->taxa_principal === null ? '' : ((float) $r->taxa_minima !== (float) $r->taxa_maxima
            ? number_format((float) $r->taxa_minima, 2, ',', '.') . ' a ' . number_format((float) $r->taxa_maxima, 2, ',', '.') . '%'
            : number_format((float) $r->taxa_principal, 2, ',', '.') . '%');
        $moeda = fn($v) => number_format((float) $v, 2, ',', '.');

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Contrato', 'largura' => '8%', 'classe' => 'num direita'],
                ['titulo' => 'Imóvel', 'largura' => '13%'],
                ['titulo' => 'Proprietário', 'largura' => '25%'],
                ['titulo' => 'Vigência', 'largura' => '17%'],
                ['titulo' => 'Aluguel', 'largura' => '11%', 'classe' => 'num direita'],
                ['titulo' => 'Taxa adm.', 'largura' => '10%', 'classe' => 'num direita'],
                ['titulo' => 'Garantido', 'largura' => '7%'],
                ['titulo' => 'Situação', 'largura' => '9%'],
            ];
            $cores = ['A' => '#28a745', 'I' => '#6c757d', 'C' => '#dc3545'];
            $linhas = array_map(fn($r) => [
                $r->codigo, $r->imovel_nome ?: ('Imóvel ' . $r->imovel), $proprietario($r), $vigencia($r), $moeda($r->valor_aluguel), $taxa($r),
                $r->aluguel_garantido === 'S' ? 'Sim' : 'Não', ['texto' => $situacao($r), 'cor' => $cores[$r->situacao] ?? '#6c757d'],
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Contratos de administração', $colunasPdf, $linhas, $descricaoFiltros, 'landscape');
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('contratos_adm', explode(',', $colunas), $dados->data, $colunasTexto, [
                'contrato'     => fn($c) => [['Contrato', fn($r) => (int) $r->codigo, false]],
                'imovel'       => fn($c) => [['Cód. imóvel', fn($r) => (int) $r->imovel, false], [$c->rotulo, fn($r) => (string) $r->imovel_nome, true]],
                'empresa'      => fn($c) => [['Cód. empresa', fn($r) => (int) $r->filial, false], [$c->rotulo, fn($r) => (string) $r->empresa_nome, false]],
                'proprietario' => fn($c) => [['Cód. proprietário', fn($r) => $r->proprietario_codigo ? (int) $r->proprietario_codigo : '', false],
                    [$c->rotulo, fn($r) => (string) ($r->proprietario_nome ?? ''), false], ['Proprietários', fn($r) => (int) ($r->qtd_proprietarios ?? 0), false]],
                'vigencia'     => fn($c) => [['Início da vigência', fn($r) => $data($r->vigencia_inicial), false], ['Fim da vigência', fn($r) => $data($r->vigencia_final), false]],
                'taxa'         => fn($c) => [['Taxa adm. do principal (%)', fn($r) => $r->taxa_principal === null ? '' : (float) $r->taxa_principal, false],
                    ['Taxas dos proprietários', $taxa, false]],
                'situacao_contrato' => fn($c) => [[$c->rotulo, $situacao, false]],
                'contagem'     => fn($c) => [[$c->rotulo, fn($r) => (int) ($r->{$c->dado} ?? 0), false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Contratos de administração', $linhas, $descricaoFiltros, $colunasTexto, 'B2');
            }
        }

        $linhas = [['Contrato', 'Cód. empresa', 'Empresa', 'Cód. imóvel', 'Imóvel', 'Cód. proprietário', 'Proprietário', 'Proprietários',
            'Início da vigência', 'Fim da vigência', 'Duração (anos)', 'Aluguel', 'Taxa adm. do principal (%)', 'Aluguel garantido', 'Situação']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->codigo, $r->filial, $r->empresa_nome, $r->imovel, $r->imovel_nome, $r->proprietario_codigo ?: '', $r->proprietario_nome ?? '',
                $r->qtd_proprietarios ?? 0, $data($r->vigencia_inicial), $data($r->vigencia_final), $r->duracao, (float) $r->valor_aluguel,
                $r->taxa_principal === null ? '' : (float) $r->taxa_principal, $r->aluguel_garantido === 'S' ? 'Sim' : 'Não', $situacao($r)];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Contratos de administração', $linhas, $descricaoFiltros, [5], 'B2');
    }

    /**
     * Documentos de um contrato em PDF (Mais ações > Imprimir), com a permissão Relatórios (448.05):
     *   ficha      — ficha do contrato (dados, proprietários, nota de serviço), para todas as empresas;
     *   contrato   — instrumento particular de contrato de administração (texto de relatorioContratoAdministracao.fr3);
     *   procuracao — procuração do proprietário (relatorioProcuracaoProprietario.fr3), ?proprietario=<código>.
     * Contrato e procuração usam o texto do modelo do desktop, que é de uma empresa: só com o recurso liberado.
     * GET realty/administration_contracts/documento/{ficha|contrato|procuracao}/{id}
     */
    public function documento($modelo = '', $id = 0)
    {
        if (!in_array($modelo, ['ficha', 'contrato', 'procuracao'], true) || (int) $id <= 0) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($modelo !== 'ficha' && !empresa_recurso(self::RECURSO_MODELOS)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao(self::PERMISSAO_RELATORIOS)) {
            return $negado;
        }

        $resposta = $this->curl->request('GET', 'contrato_adm/' . (int) $id . '/documento', ['http_errors' => false, 'timeout' => 60]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 404], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())->setBody(strip_tags(str_replace('<br>', ' ', $dados->message ?? 'Contrato não encontrado.')));
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->contrato)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar o documento do contrato agora. Volte e tente novamente.');
        }

        if ($modelo === 'ficha') {
            $c = $dados->contrato;
            $corpo = view('realty/administration_contracts/relatorio_ficha', ['c' => $c, 'proprietarios' => $dados->proprietarios]);
            $estilos = '.ficha td { padding: 3px 6px; vertical-align: top; } .ficha .rotulo { color: #555; width: 22%; }
                .secao { margin: 12px 0 4px; padding: 4px 6px; background: #e8edf3; border-left: 3px solid #3d5170; font-weight: bold; font-size: 9pt; }';
            return (new Exportacao($this->curl))->pdf(
                'contrato-administracao-' . (int) $c->codigo . '-ficha',
                'Contrato de administração nº ' . (int) $c->codigo, [], [],
                'Imóvel ' . ($c->imovel_nome ?: $c->imovel) . ' · Empresa ' . $c->filial . ($c->empresa_nome ? ' - ' . $c->empresa_nome : ''),
                'portrait', ['corpo' => $corpo, 'estilos' => $estilos, 'total' => 1]
            );
        }

        if ($modelo === 'procuracao') {
            $fornecedor = (int) $this->request->getGet('proprietario');
            $proprietario = null;
            foreach ($dados->proprietarios as $p) {
                if ((int) $p->fornecedor === $fornecedor) {
                    $proprietario = $p;
                }
            }
            if (!$proprietario) {
                return $this->response->setStatusCode(422)->setBody('Escolha um proprietário do contrato para a procuração.');
            }
            $html = view('realty/administration_contracts/documento_procuracao', ['c' => $dados->contrato, 'e' => $dados->empresa, 'p' => $proprietario]);
            return $this->pdfDocumento('procuracao-contrato-' . (int) $id . '-proprietario-' . $fornecedor, $html);
        }

        // Contrato: só os proprietários que recebem repasse (como o desktop)
        $proprietarios = array_values(array_filter($dados->proprietarios, fn($p) => ($p->repassar ?? 'S') !== 'N'));
        $html = view('realty/administration_contracts/documento_contrato', ['c' => $dados->contrato, 'e' => $dados->empresa, 'proprietarios' => $proprietarios]);
        return $this->pdfDocumento('contrato-administracao-' . (int) $id, $html);
    }

    /** PDF de documento (sem o cabeçalho de relatório), com a numeração das páginas. */
    private function pdfDocumento(string $arquivo, string $html)
    {
        $opcoes = new Options();
        $opcoes->set('defaultFont', 'DejaVu Serif');
        $opcoes->set('isRemoteEnabled', false);
        $pdf = new Dompdf($opcoes);
        $pdf->loadHtml($html, 'UTF-8');
        $pdf->setPaper('A4', 'portrait');
        $pdf->render();
        $canvas = $pdf->getCanvas();
        $fonte = $pdf->getFontMetrics()->getFont('DejaVu Sans');
        $canvas->page_text($canvas->get_width() - 90, $canvas->get_height() - 28, 'Pág. {PAGE_NUM} de {PAGE_COUNT}', $fonte, 7, [0.42, 0.45, 0.5]);
        return $this->response->setContentType('application/pdf')
            ->setHeader('Content-Disposition', 'inline; filename="' . $arquivo . '.pdf"')
            ->setBody($pdf->output());
    }

    /** Filtros da listagem vindos na URL (exportação). */
    private function lerFiltros(): array
    {
        $situacao = (string) $this->request->getGet('situacao');
        $vigencia = (string) $this->request->getGet('vigencia');
        $garantido = (string) $this->request->getGet('garantido');
        return [
            'texto'    => trim((string) $this->request->getGet('texto')),
            'filial'   => (int) $this->request->getGet('filial') > 0 ? (string) (int) $this->request->getGet('filial') : '',
            'filial_nome' => trim((string) $this->request->getGet('filial_nome')),
            'situacao' => isset(self::SITUACOES[$situacao]) ? $situacao : '',
            'vigencia' => isset(self::VIGENCIAS[$vigencia]) ? $vigencia : '',
            'garantido' => in_array($garantido, ['S', 'N'], true) ? $garantido : '',
            'avancado' => trim((string) $this->request->getGet('avancado')),
            'avancado_texto' => trim((string) $this->request->getGet('avancado_texto')),
        ];
    }

    private function descreverFiltros(array $filtros): string
    {
        $partes = [];
        if ($filtros['texto'] !== '') {
            $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        }
        if ($filtros['filial'] !== '') {
            $partes[] = 'Empresa: ' . ($filtros['filial_nome'] !== '' ? mb_strimwidth($filtros['filial_nome'], 0, 80, '…') : $filtros['filial']);
        }
        if ($filtros['situacao'] !== '') {
            $partes[] = ['A' => 'Ativos', 'I' => 'Inativos', 'C' => 'Cancelados'][$filtros['situacao']];
        }
        if ($filtros['vigencia'] !== '') {
            $partes[] = self::VIGENCIAS[$filtros['vigencia']];
        }
        if ($filtros['garantido'] !== '') {
            $partes[] = $filtros['garantido'] === 'S' ? 'Com aluguel garantido' : 'Sem aluguel garantido';
        }
        if ($filtros['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($filtros['avancado_texto'] !== '' ? $filtros['avancado_texto'] : 'sim', 0, 400, '…');
        }
        return $partes ? implode(' · ', $partes) : 'Todos os contratos';
    }

    private function formulario(string $modo, $id = null) {
        $this->scripts_m[] = '/dist/js/realty/administration_contracts/' . $modo . '.js';
        if ($id !== null) {
            $this->context['id'] = $id;
        }
        return $this->tela('realty/administration_contracts/form');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
