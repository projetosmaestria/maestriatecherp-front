<?php

namespace App\Controllers\Accounting;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Contábil e Escrita > SPED > Espelho fiscal (etapa 1 da migração do Gerar SPED Fiscal; substitui as telas do desktop
 * CONTABIL/SincronizarNotas.pas e CONTABIL/AuditarNotas.pas). Monta a página e a exportação; a listagem, a
 * sincronização, a comparação com o faturamento e as exclusões são feitas pelo JS na API (/contabil_espelho_fiscal),
 * que confere as permissões de novo.
 *
 * Permissões: 382.01 abre a tela e exporta; 381.01 sincroniza (381.02 gera a recuperação de ST); 382.02 exclui o
 * período, 382.03 exclui notas e 382.05 atualiza do faturamento.
 */
class Tax_mirror extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    private const PERMISSAO_CONSULTAR = '382.01';
    private const ORDENACOES = ['codigo', 'numero', 'participante', 'data_saida_entrada', 'data_emissao', 'ent_sai', 'total_nf', 'valor_icms',
        'base_icms', 'base_icms_st', 'valor_icms_st', 'valor_ipi', 'situacao', 'faturamento', 'filial', 'chave', 'natureza'];
    private const ENT_SAI = ['E' => 'Entradas', 'S' => 'Saídas'];
    private const SITUACOES = ['N' => 'Normais', 'C' => 'Canceladas'];
    private const FATURAMENTO = ['I' => 'Iguais ao faturamento', 'DX' => 'Diferentes ou excluídas do faturamento'];
    private const TELA = 'accounting/tax_mirror';

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Espelho fiscal',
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
        return redirect()->to($anterior && strpos($anterior, self::TELA) === false ? $anterior : base_url('modulos'));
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
            '/plugins/select2/js/i18n/pt-BR.js',
        );
        $this->scripts_m[] = '/dist/js/accounting/tax_mirror/index.js';
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('accounting/tax_mirror/index', $this->context);
    }

    /** Filtros da listagem (os mesmos da grid), já conferidos. */
    private function lerFiltros(): array
    {
        $g = fn($nome) => trim((string) $this->request->getGet($nome));
        return [
            'texto'          => $g('texto'),
            'filial'         => preg_match('/^\d+$/', $g('filial')) ? $g('filial') : '',
            'filial_texto'   => $g('filial_texto'),
            'mes'            => preg_match('/^\d{4}-\d{2}$/', $g('mes')) ? $g('mes') : '',
            'ent_sai'        => isset(self::ENT_SAI[$g('ent_sai')]) ? $g('ent_sai') : '',
            'situacao'       => isset(self::SITUACOES[$g('situacao')]) ? $g('situacao') : '',
            'faturamento'    => isset(self::FATURAMENTO[$g('faturamento')]) ? $g('faturamento') : '',
            'ids'            => preg_match('/^[\d,]+$/', $g('ids')) ? $g('ids') : '',
            'avancado'       => $g('avancado'),
            'avancado_texto' => $g('avancado_texto'),
        ];
    }

    private static function data($iso): string
    {
        return $iso ? implode('/', array_reverse(explode('-', substr((string) $iso, 0, 10)))) : '';
    }

    private static function moeda($v): string
    {
        return number_format((float) $v, 2, ',', '.');
    }

    /**
     * Exporta as notas do espelho com os mesmos filtros e ordem da listagem.
     * GET accounting/tax_mirror/exportar/{csv|xlsx|pdf}?texto=&filial=&mes=&ent_sai=&situacao=&faturamento=&avancado=&colunas=&ordem=&direcao=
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

        $f = $this->lerFiltros();
        $colunas = preg_match('/^[a-z_,]+$/', (string) $this->request->getGet('colunas')) ? (string) $this->request->getGet('colunas') : '';
        $ordem = (string) $this->request->getGet('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'data_saida_entrada';
        $direcao = $this->request->getGet('direcao') === 'asc' ? 'asc' : 'desc';

        $resposta = $this->curl->request('GET', 'contabil_espelho_fiscal/', [
            'http_errors' => false,
            'timeout' => 180,
            'query' => array_filter([
                'filial' => $f['filial'], 'mes' => $f['mes'], 'ent_sai' => $f['ent_sai'], 'situacao' => $f['situacao'],
                'faturamento' => $f['faturamento'], 'ids' => $f['ids'], 'avancado' => $f['avancado'], 'colunas' => $colunas,
            ], fn($v) => $v !== '') + [
                'texto' => $f['texto'],
                'offset' => 0,
                'limit' => -1,
                'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação do espelho fiscal agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'espelho-fiscal-' . date('Ymd-Hi');
        $descricao = $this->descreverFiltros($f);
        $nota = fn($r) => trim('Nota ' . (int) ($r->numero ?? 0) . ' · série ' . ($r->serie ?? '') . ' · mod. ' . ($r->modelo ?? ''));

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Nota', 'largura' => '17%'],
                ['titulo' => 'Cliente/fornecedor', 'largura' => '29%'],
                ['titulo' => 'Entrada/saída', 'largura' => '10%'],
                ['titulo' => 'Tipo', 'largura' => '8%'],
                ['titulo' => 'Total', 'largura' => '11%', 'classe' => 'num'],
                ['titulo' => 'ICMS', 'largura' => '9%', 'classe' => 'num'],
                ['titulo' => 'Faturamento', 'largura' => '16%'],
            ];
            $cores = ['I' => '#e5e7eb', 'D' => '#fef3c7', 'X' => '#fee2e2'];
            $linhas = array_map(fn($r) => [
                ['texto' => $nota($r), 'sub' => (string) ($r->empresa_texto ?? '') . (($r->situacao ?? '') === 'C' ? ' · Cancelada' : '')],
                ['texto' => (string) ($r->participante ?? ''), 'sub' => (string) ($r->documento ?? '')],
                self::data($r->data_saida_entrada ?? ''),
                (string) ($r->ent_sai_nome ?? ''),
                self::moeda($r->total_nf ?? 0),
                self::moeda($r->valor_icms ?? 0),
                ['texto' => (string) ($r->faturamento_nome ?? ''), 'cor' => $cores[$r->faturamento ?? 'I'] ?? '#e5e7eb'],
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Espelho fiscal', $colunasPdf, $linhas, $descricao, 'landscape');
        }

        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('contabil_espelho_fiscal', explode(',', $colunas), $dados->data, $colunasTexto, [
                'nota'         => fn($c) => [['Número', fn($r) => (int) ($r->numero ?? 0), false], ['Série', fn($r) => (string) ($r->serie ?? ''), false], ['Modelo', fn($r) => (string) ($r->modelo ?? ''), false]],
                'participante' => fn($c) => [['Cliente/fornecedor', fn($r) => (string) ($r->participante ?? ''), true], ['CNPJ/CPF', fn($r) => (string) ($r->documento ?? ''), false]],
                'ent_sai'      => fn($c) => [[$c->rotulo, fn($r) => (string) ($r->ent_sai_nome ?? ''), false]],
                'situacao'     => fn($c) => [[$c->rotulo, fn($r) => (string) ($r->situacao_nome ?? ''), false]],
                'faturamento'  => fn($c) => [[$c->rotulo, fn($r) => (string) ($r->faturamento_nome ?? ''), false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Espelho fiscal', $linhas, $descricao, $colunasTexto, 'C2');
            }
        }

        $linhas = [['Código', 'Empresa', 'Número', 'Série', 'Modelo', 'Chave de acesso', 'Emissão', 'Entrada/saída', 'Tipo', 'Natureza da operação',
            'Cliente/fornecedor', 'CNPJ/CPF', 'Total', 'Base do ICMS', 'ICMS', 'Base do ICMS ST', 'ICMS ST', 'IPI', 'Situação', 'Faturamento']];
        foreach ($dados->data as $r) {
            $linhas[] = [
                (int) ($r->codigo ?? 0), (string) ($r->empresa_texto ?? ''), (int) ($r->numero ?? 0), (string) ($r->serie ?? ''), (string) ($r->modelo ?? ''),
                (string) ($r->chave ?? ''), self::data($r->data_emissao ?? ''), self::data($r->data_saida_entrada ?? ''), (string) ($r->ent_sai_nome ?? ''),
                (string) ($r->natureza ?? ''), (string) ($r->participante ?? ''), (string) ($r->documento ?? ''), (float) ($r->total_nf ?? 0),
                (float) ($r->base_icms ?? 0), (float) ($r->valor_icms ?? 0), (float) ($r->base_icms_st ?? 0), (float) ($r->valor_icms_st ?? 0),
                (float) ($r->valor_ipi ?? 0), (string) ($r->situacao_nome ?? ''), (string) ($r->faturamento_nome ?? ''),
            ];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Espelho fiscal', $linhas, $descricao, [6, 10, 11, 12], 'C2');
    }

    private function descreverFiltros(array $f): string
    {
        $partes = [];
        if ($f['texto'] !== '') {
            $partes[] = 'Busca: "' . $f['texto'] . '"';
        }
        if ($f['filial'] !== '') {
            $partes[] = 'Empresa: ' . ($f['filial_texto'] !== '' ? $f['filial_texto'] : $f['filial']);
        }
        if ($f['mes'] !== '') {
            $partes[] = 'Mês ' . substr($f['mes'], 5, 2) . '/' . substr($f['mes'], 0, 4);
        }
        if ($f['ent_sai'] !== '') {
            $partes[] = self::ENT_SAI[$f['ent_sai']];
        }
        if ($f['situacao'] !== '') {
            $partes[] = self::SITUACOES[$f['situacao']];
        }
        if ($f['faturamento'] !== '') {
            $partes[] = self::FATURAMENTO[$f['faturamento']];
        }
        if ($f['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($f['avancado_texto'] !== '' ? $f['avancado_texto'] : 'sim', 0, 400, '…');
        }
        return $partes ? implode(' · ', $partes) : 'Todas as notas do espelho';
    }
}
