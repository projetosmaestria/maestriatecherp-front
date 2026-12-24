<?php

namespace App\Controllers\Accounting;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Contábil e Escrita > Escrita fiscal > Apurações > Faturamento detalhado (SAX desktop: CONTABIL/RelFaturDetalhados.pas):
 * notas de entrada e de saída do período com os valores e os impostos de cada uma. Só leitura: a tela consulta a API
 * (/contabil_faturamento_detalhado) pelo JS e a exportação sai daqui. A planilha e o CSV seguem as colunas da grid; o
 * PDF segue o relatório do desktop, com os impostos abaixo de cada nota e os totais de entradas, saídas e geral.
 *
 * Permissão: 021.01 (Relatório Detalhado de Faturamentos > Acessar).
 */
class Detailed_billing extends BaseController
{
    protected $curl;

    private const PERMISSAO = '021.01';
    private const TELA = 'accounting/detailed_billing';
    private const API = 'contabil_faturamento_detalhado';
    private const OPERACOES = ['E' => 'Entradas', 'S' => 'Saídas'];
    private const CANCELADAS = ['N' => 'Sem as canceladas', 'S' => 'Só canceladas'];
    // Acima disso o PDF não é gerado (o Dompdf não comporta tantas linhas); a planilha não tem limite
    private const MAX_NOTAS_PDF = 3000;
    // Valores dos totais, na ordem do relatório
    private const VALORES = [
        'produtos' => 'Produtos', 'servicos' => 'Serviços', 'desconto' => 'Desconto', 'total' => 'Total das notas', 'frete' => 'Frete', 'seguro' => 'Seguro', 'outras' => 'Outras despesas',
        'base_icms' => 'Base do ICMS', 'icms' => 'ICMS', 'base_st' => 'Base do ICMS ST', 'st' => 'ICMS ST', 'base_fcp' => 'Base do FCP', 'fcp' => 'FCP', 'base_fcp_st' => 'Base do FCP ST', 'fcp_st' => 'FCP ST',
        'ipi' => 'IPI', 'pis' => 'PIS/PASEP', 'cofins' => 'COFINS', 'csll' => 'CSLL', 'iss' => 'ISSQN', 'ibs' => 'IBS', 'cbs' => 'CBS',
    ];
    private const ESTILOS_RELATORIO = '
        h2.secao { font-size: 10pt; margin: 14px 0 5px; color: #3d5170; }
        table.lista .valor { text-align: right; white-space: nowrap; }
        table.lista tr:nth-child(even) td { background: #fff; }
        table.lista tr.nota { page-break-after: avoid; }
        table.lista tr.nota td { border-bottom: 0; padding-bottom: 2px; }
        table.lista tr.impostos td { padding-top: 0; color: #4b5563; font-size: 7pt; }
        table.lista tr.impostos span { white-space: nowrap; }
        table.lista tr.cancelada td { color: #9ca3af; }
        .aviso { color: #b45309; }
    ';

    public function __construct()
    {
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

    public function index()
    {
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        return view(self::TELA . '/index', [
            'pagetitle' => 'Faturamento detalhado',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'styles' => [
                '/plugins/toastr/toastr.min.css',
                '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css',
                '/plugins/select2/css/select2.min.css',
                '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css',
            ],
            'scripts' => [
                '/plugins/datatables/jquery.dataTables.min.js',
                '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
                '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
                '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
                '/plugins/datatables-checkboxes/js/dataTables.checkboxes.min.js',
                '/plugins/select2/js/select2.full.min.js',
                '/plugins/select2/js/i18n/pt-BR.js',
                '/plugins/toastr/toastr.min.js',
            ],
            'scripts_m' => ['/dist/js/accounting/detailed_billing/index.js'],
        ]);
    }

    /**
     * GET accounting/detailed_billing/exportar/{csv|xlsx|pdf}?data_inicial=&data_final=&filial=&operacao=&tipo=&cancelada=&texto=&codigos=&avancado=&colunas=&ordem=&direcao=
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
        $filtros = $this->filtros();
        $consulta = array_filter($filtros, fn($v) => $v !== '');
        if ($formato === 'pdf') {
            // O Dompdf monta o relatório inteiro na memória; milhares de notas não cabem no limite padrão
            ini_set('memory_limit', '1024M');
            set_time_limit(300);
            [$contagem, $erro] = $this->buscar($consulta + ['somente_total' => 1]);
            if ($erro) {
                return $erro;
            }
            if ($contagem->total > self::MAX_NOTAS_PDF) {
                return $this->response->setStatusCode(422)->setBody('O relatório em PDF sai com até ' . number_format(self::MAX_NOTAS_PDF, 0, ',', '.') . ' notas, e o filtro tem ' . number_format($contagem->total, 0, ',', '.') . '. Volte e reduza o período, ou use a planilha.');
            }
        }
        $ordem = preg_match('/^[a-z_]+$/', $this->parametro('ordem')) ? $this->parametro('ordem') : 'data';
        $direcao = $this->parametro('direcao') === 'desc' ? 'desc' : 'asc';
        [$dados, $erro] = $this->buscar($consulta + ['offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]])]);
        if ($erro) {
            return $erro;
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'faturamento-detalhado-' . date('Ymd-Hi');
        $titulo = 'Faturamento detalhado';
        $descricao = $this->descreverFiltros($filtros);
        if ($formato === 'pdf') {
            return $this->pdf($exportacao, $arquivo, $titulo, $descricao, $dados, $filtros['filial']);
        }

        $colunas = preg_match('/^[a-z_,]+$/', $this->parametro('colunas')) ? $this->parametro('colunas') : 'nota,data,operacao,cfop,pessoa,produtos,servicos,desconto,total,situacao';
        $linhas = $exportacao->linhasDasColunas(self::API, explode(',', $colunas), $dados->data, $colunasTexto, [
            'nota' => fn($c) => [['Número', fn($r) => (int) $r->numero, false], ['Série', fn($r) => (string) $r->serie, true]],
            'operacao' => fn($c) => [['Entrada/saída', fn($r) => $r->operacao === 'E' ? 'Entrada' : 'Saída', false], ['Tipo', fn($r) => (string) $r->tipo_nome, false], ['Transação', fn($r) => (string) $r->transacao_nome, true]],
            'pessoa' => fn($c) => [['CPF/CNPJ', fn($r) => (string) $r->documento, true], ['Cliente / fornecedor', fn($r) => (string) $r->nome, true], ['Nome fantasia', fn($r) => (string) $r->fantasia, true]],
            'situacao' => fn($c) => [['Cancelada', fn($r) => $r->cancelada === 'S' ? 'Sim' : 'Não', false]],
            'divergencia' => fn($c) => [['Diferença de impostos', fn($r) => implode('; ', array_map(fn($d) => $this->textoDivergencia($d), $r->divergencias)), true]],
        ]);
        if (!$linhas) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação agora. Volte e tente novamente.');
        }
        if ($formato === 'csv') {
            return $exportacao->csv($arquivo, $linhas);
        }
        $totais = [['Totais, sem as canceladas', 'Entradas', 'Saídas', 'Geral']];
        $totais[] = ['Quantidade de notas', ...array_map(fn($g) => (int) ($dados->totais->$g->notas - $dados->totais->$g->canceladas), ['entradas', 'saidas', 'geral'])];
        foreach (self::VALORES as $chave => $rotulo) {
            $totais[] = [$rotulo, (float) $dados->totais->entradas->$chave, (float) $dados->totais->saidas->$chave, (float) $dados->totais->geral->$chave];
        }
        return $exportacao->xlsxAbas($arquivo, $titulo, [
            'Notas' => ['linhas' => $linhas, 'texto' => $colunasTexto, 'congelar' => 'B2'],
            'Totais' => ['linhas' => $totais, 'congelar' => 'B2'],
        ], $descricao);
    }

    private function pdf(Exportacao $exportacao, string $arquivo, string $titulo, string $descricao, object $dados, string $filial)
    {
        $corpo = view(self::TELA . '/relatorio_pdf', ['notas' => $dados->data, 'totais' => $dados->totais, 'valores' => self::VALORES]);
        $extra = ['corpo' => $corpo, 'estilos' => self::ESTILOS_RELATORIO, 'total' => count($dados->data)];
        if ($filial !== '') {
            $resposta = $this->curl->request('GET', 'empresa/' . (int) $filial, ['http_errors' => false]);
            $empresa = json_decode((string) $resposta->getBody());
            if ($resposta->getStatusCode() === 200 && isset($empresa->codigo)) {
                $extra['empresa'] = $empresa;
            }
        }
        return $exportacao->pdf($arquivo, $titulo, [], [], $descricao, 'landscape', $extra);
    }

    private function parametro(string $nome): string
    {
        return trim((string) $this->request->getGet($nome));
    }

    private function filtros(): array
    {
        $aceito = fn($nome, $regra) => preg_match($regra, $this->parametro($nome)) ? $this->parametro($nome) : '';
        return [
            'data_inicial' => $aceito('data_inicial', '/^\d{4}-\d{2}-\d{2}$/'),
            'data_final' => $aceito('data_final', '/^\d{4}-\d{2}-\d{2}$/'),
            'filial' => $aceito('filial', '/^\d+$/'),
            'operacao' => $aceito('operacao', '/^[ES]$/'),
            'tipo' => $aceito('tipo', '/^[A-Z]$/'),
            'cancelada' => $aceito('cancelada', '/^[SN]$/'),
            'codigos' => $aceito('codigos', '/^\d+(,\d+)*$/'),
            'texto' => $this->parametro('texto'),
            'avancado' => $this->parametro('avancado'),
        ];
    }

    /** Dados da API ou a resposta de erro para o navegador: [dados, erro]. */
    private function buscar(array $query): array
    {
        $resposta = $this->curl->request('GET', self::API, ['http_errors' => false, 'timeout' => 180, 'query' => $query]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 422) {
            return [null, $this->response->setStatusCode(422)->setBody(esc(strip_tags($dados->message ?? 'Filtro inválido.')) . ' Volte, ajuste o filtro e exporte de novo.')];
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->total)) {
            return [null, $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação agora. Volte e tente novamente.')];
        }
        return [$dados, null];
    }

    private function textoDivergencia(object $d): string
    {
        $moeda = fn($v) => number_format((float) $v, 2, ',', '.');
        return "{$d->rotulo}: itens {$moeda($d->itens)}, nota {$moeda($d->nota)}";
    }

    private function descreverFiltros(array $f): string
    {
        $data = fn($v) => date('d/m/Y', strtotime($v));
        $partes = [];
        if ($f['data_inicial'] !== '' && $f['data_final'] !== '') {
            $partes[] = $data($f['data_inicial']) . ' a ' . $data($f['data_final']);
        }
        $partes[] = $f['filial'] !== '' ? 'Empresa: ' . ($this->parametro('filial_texto') ?: $f['filial']) : 'Todas as empresas liberadas';
        if ($f['operacao'] !== '') $partes[] = self::OPERACOES[$f['operacao']];
        if ($f['tipo'] !== '') $partes[] = 'Tipo: ' . ($this->parametro('tipo_texto') ?: $f['tipo']);
        if ($f['cancelada'] !== '') $partes[] = self::CANCELADAS[$f['cancelada']];
        if ($f['texto'] !== '') $partes[] = 'Busca: "' . $f['texto'] . '"';
        if ($f['codigos'] !== '') $partes[] = 'Só as notas selecionadas';
        if ($f['avancado'] !== '') $partes[] = 'Filtro avançado: ' . mb_strimwidth($this->parametro('avancado_texto') ?: 'sim', 0, 400, '…');
        return implode(' · ', $partes);
    }
}
