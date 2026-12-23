<?php

namespace App\Controllers\Accounting;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Contábil e Escrita > SPED > Importação e antecipação (RS): ICMS das notas de entrada que as empresas do Rio Grande do Sul
 * lançam em ajustes da apuração, um lançamento por nota. Monta as páginas e a exportação; a inclusão, os valores e a
 * exclusão são feitos pelo JS na API (/contabil_icms_rs), que confere a permissão de novo.
 *
 * Permissão 1068: .01 Consultar, .02 Incluir, .03 Alterar, .04 Excluir, .05 Relatórios.
 */
class Icms_rs extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    private const ORDENACOES = ['nota', 'tipo', 'entrada', 'emissao', 'mes_debito', 'mes_credito', 'debito', 'credito', 'situacao', 'empresa', 'uf', 'forma', 'desembaraco', 'guia_numero', 'guia_pagamento', 'guia_valor', 'observacao'];
    private const TIPOS = ['ANTECIPACAO' => 'Antecipação', 'IMPORTACAO' => 'Importação'];
    private const SITUACOES = ['PENDENTE' => 'Falta informar', 'COMPLETO' => 'Completo'];
    private const TELA = 'accounting/icms_rs';

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Importação e antecipação (RS)',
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
        if ($negado = $this->semPermissao('1068.01')) {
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
            '/plugins/select2/js/i18n/pt-BR.js'
        );
        $this->scripts_m[] = '/dist/js/accounting/icms_rs/index.js';
        return $this->tela('index');
    }

    public function view($id) {
        return $this->formulario($id, 'view', '1068.01');
    }

    public function edit($id) {
        return $this->formulario($id, 'edit', '1068.03');
    }

    private function formulario($id, string $modo, string $permissao) {
        if ($negado = $this->semPermissao($permissao)) {
            return $negado;
        }
        $this->context['id'] = $id;
        $this->scripts_m[] = '/dist/js/accounting/icms_rs/' . $modo . '.js';
        return $this->tela('form');
    }

    /**
     * Exporta os lançamentos da listagem.
     * GET accounting/icms_rs/exportar/{csv|xlsx|pdf}?texto=&filial=&tipo=&situacao=&mes_inicial=&mes_final=&avancado=&colunas=&ordem=&direcao=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao('1068.05')) {
            return $negado;
        }
        $mesValido = fn($nome) => preg_match('/^\d{4}-\d{2}$/', $this->parametro($nome)) ? $this->parametro($nome) : '';
        $filtros = [
            'texto' => $this->parametro('texto'),
            'filial' => preg_match('/^\d+$/', $this->parametro('filial')) ? $this->parametro('filial') : '',
            'tipo' => isset(self::TIPOS[$this->parametro('tipo')]) ? $this->parametro('tipo') : '',
            'situacao' => isset(self::SITUACOES[$this->parametro('situacao')]) ? $this->parametro('situacao') : '',
            'mes_inicial' => $mesValido('mes_inicial'),
            'mes_final' => $mesValido('mes_final'),
            'avancado' => $this->parametro('avancado'),
        ];
        $colunas = preg_match('/^[a-z_,]+$/', $this->parametro('colunas')) ? $this->parametro('colunas') : '';
        $ordem = in_array($this->parametro('ordem'), self::ORDENACOES, true) ? $this->parametro('ordem') : 'mes_debito';
        $direcao = $this->parametro('direcao') === 'asc' ? 'asc' : 'desc';
        [$dados, $erro] = $this->buscar('contabil_icms_rs/', array_filter($filtros + ['colunas' => $colunas], fn($v) => $v !== '')
            + ['ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]])]);
        if ($erro) {
            return $erro;
        }

        $exportacao = new Exportacao($this->curl);
        $titulo = 'Importação e antecipação (RS)';
        $arquivo = 'importacao-antecipacao-rs-' . date('Ymd-Hi');
        $moeda = fn($v) => number_format((float) $v, 2, ',', '.');
        $dataBr = fn($v) => $v ? date('d/m/Y', strtotime($v)) : '';
        $mes = fn($v) => $v ? substr($v, 5, 2) . '/' . substr($v, 0, 4) : '';
        $descricao = $this->descreverFiltros($filtros) . ' · Débito: R$ ' . $moeda($dados->totais->debito) . ', crédito: R$ ' . $moeda($dados->totais->credito);

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Nota', 'largura' => '30%'],
                ['titulo' => 'Tipo', 'largura' => '16%'],
                ['titulo' => 'Entrada', 'largura' => '9%'],
                ['titulo' => 'Débito', 'largura' => '16%', 'classe' => 'num'],
                ['titulo' => 'Crédito', 'largura' => '16%', 'classe' => 'num'],
                ['titulo' => 'Situação', 'largura' => '13%'],
            ];
            $linhas = array_map(fn($r) => [
                ['texto' => 'NF ' . $r->numero, 'sub' => $r->participante . ($r->uf ? ' · ' . $r->uf : '')], ['texto' => (string) $r->tipo_nome, 'sub' => (string) $r->forma_nome], $dataBr($r->entrada),
                ['texto' => $moeda($r->debito), 'sub' => $mes($r->mes_debito)], ['texto' => $moeda($r->credito), 'sub' => $mes($r->mes_credito)], (string) $r->situacao_nome,
            ], $dados->data);
            return $exportacao->pdf($arquivo, $titulo, $colunasPdf, $linhas, $descricao, 'landscape');
        }

        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('contabil_icms_rs', explode(',', $colunas), $dados->data, $colunasTexto, [
                'nota' => fn($c) => [['Nota', fn($r) => (int) $r->numero, false], ['Série', fn($r) => (string) $r->serie, true], ['Fornecedor', fn($r) => (string) $r->participante, true]],
                'mes' => fn($c) => [[$c->rotulo, fn($r) => $mes($r->{$c->dado} ?? ''), true]],
                'situacao' => fn($c) => [['Situação', fn($r) => (string) $r->situacao_nome, false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, $colunasTexto, 'B2');
            }
        }

        $linhas = [['Nota', 'Série', 'Fornecedor', 'UF', 'Empresa', 'Tipo', 'Entrada', 'Mês do débito', 'Débito', 'Mês do crédito', 'Crédito', 'Desembaraço', 'Forma de pagamento', 'Guia', 'Guia paga em', 'Autorização', 'Situação', 'Observação']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->numero, (string) $r->serie, (string) $r->participante, (string) $r->uf, (string) $r->empresa, (string) $r->tipo_nome, $dataBr($r->entrada), $mes($r->mes_debito), (float) $r->debito, $mes($r->mes_credito), (float) $r->credito,
                $dataBr($r->desembaraco), (string) $r->forma_nome, (string) $r->guia_numero, $dataBr($r->guia_pagamento), (string) $r->autorizacao, (string) $r->situacao_nome, (string) $r->observacao];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, [2, 3, 8, 10, 14, 16], 'B2');
    }

    private function parametro(string $nome): string
    {
        return trim((string) $this->request->getGet($nome));
    }

    /** Dados da API ou a resposta de erro para o navegador: [dados, erro]. */
    private function buscar(string $url, array $query): array
    {
        $resposta = $this->curl->request('GET', $url, ['http_errors' => false, 'timeout' => 120, 'query' => $query + ['offset' => 0, 'limit' => -1]]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [404, 422], true)) {
            return [null, $this->response->setStatusCode($resposta->getStatusCode())->setBody(esc(strip_tags($dados->message ?? 'Filtro inválido.')) . ' Volte, ajuste o filtro e exporte de novo.')];
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return [null, $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação da importação e antecipação agora. Volte e tente novamente.')];
        }
        return [$dados, null];
    }

    private function descreverFiltros(array $f): string
    {
        $mes = fn($v) => substr($v, 5) . '/' . substr($v, 0, 4);
        $partes = [];
        if ($f['texto'] !== '') $partes[] = 'Busca: "' . $f['texto'] . '"';
        if ($f['filial'] !== '') $partes[] = 'Empresa: ' . ($this->parametro('filial_texto') ?: $f['filial']);
        if ($f['tipo'] !== '') $partes[] = 'Tipo: ' . self::TIPOS[$f['tipo']];
        if ($f['situacao'] !== '') $partes[] = 'Situação: ' . self::SITUACOES[$f['situacao']];
        if ($f['mes_inicial'] !== '') $partes[] = 'A partir de ' . $mes($f['mes_inicial']);
        if ($f['mes_final'] !== '') $partes[] = 'Até ' . $mes($f['mes_final']);
        if ($f['avancado'] !== '') $partes[] = 'Filtro avançado: ' . mb_strimwidth($this->parametro('avancado_texto') ?: 'sim', 0, 400, '…');
        return $partes ? implode(' · ', $partes) : 'Todos os lançamentos';
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view(self::TELA . '/' . $view, $this->context);
    }
}
