<?php

namespace App\Controllers\Sales;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Venda e Faturamento > Documentos fiscais recebidos (Manifesto do Destinatário e Distribuição DF-e de NF-e e CT-e;
 * TFRM_ConsultaManifestoDestinatario e TFRM_ConsultaManifestoCTE do desktop). Os dados e as regras ficam na API /dfe
 * (services/fiscal/dfe): busca na SEFAZ, manifestação, XML, DANFE e o certificado digital A1 de cada empresa.
 *
 * Permissão 1043 - Documentos fiscais recebidos (MD-e): .01 Consultar, .02 Buscar na SEFAZ, .03 Manifestar,
 * .04 Lançar entrada (com a 032.01), .05 Relatórios, .06 Certificado e configuração. Para consultar também valem as do desktop:
 * 033.20 (NF-e) e 485.01 (CT-e); a API filtra o tipo de documento de cada uma.
 */
class Received_documents extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    private const CONSULTAR = ['1043.01', '033.20', '485.01'];
    private const RELATORIOS = '1043.05';
    private const CONFIGURAR = '1043.06';
    private const LANCAR = ['1043.04', '032.01']; // lançar também exige a permissão da nota de entrada
    private const FILTROS = ['empresa', 'tipo', 'manifesto', 'de', 'ate', 'texto', 'avancado'];
    private const ORDENACOES = ['emissao', 'tipo', 'emitente', 'valor', 'situacao_doc', 'manifesto', 'autorizacao', 'empresa', 'chave', 'nsu'];
    private const MANIFESTACAO = [
        'todas' => 'Todas', 'pendentes' => 'Pendentes', '0' => 'Sem manifestação', '1' => 'Confirmada', '2' => 'Ciência',
        '3' => 'Desconhecida / em desacordo', '4' => 'Não realizada',
    ];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Documentos fiscais recebidos',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    private function podeConsultar(): bool
    {
        foreach (self::CONSULTAR as $codigo) {
            if (has_permission($codigo)) {
                return true;
            }
        }
        return false;
    }

    /** Sem a permissão: volta com o aviso (e sem consulta, para fora da tela). */
    private function semPermissao(?string $codigo = null)
    {
        $permitido = $codigo === null ? $this->podeConsultar() : has_permission($codigo);
        if ($permitido) {
            return null;
        }
        session()->setFlashdata('error_permissao', aviso_permissao($codigo ?? self::CONSULTAR[0]));
        if ($codigo !== null && $this->podeConsultar()) {
            return redirect()->to(base_url('sales/received_documents'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'sales/received_documents') === false ? $anterior : base_url('modulos'));
    }

    public function index()
    {
        if ($negado = $this->semPermissao()) {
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
        $this->scripts_m[] = '/dist/js/sales/received_documents/index.js';
        $this->context['manifestacoes'] = self::MANIFESTACAO;
        $this->context['permissao_lancar'] = self::LANCAR;
        return $this->tela('sales/received_documents/index');
    }

    /** Certificado digital e configuração por empresa (quem processa, ambiente, busca automática, prazos). */
    public function configuracao()
    {
        if ($negado = $this->semPermissao(self::CONFIGURAR)) {
            return $negado;
        }
        $this->context['pagetitle'] = 'Certificado digital e configuração';
        $this->context['empresa'] = (int) $this->request->getGet('empresa');
        $this->scripts_m[] = '/dist/js/sales/received_documents/configuracao.js';
        return $this->tela('sales/received_documents/configuracao');
    }

    /** Resposta de erro da API em texto simples (aberta numa aba nova). */
    private function erroApi($resposta)
    {
        $dados = json_decode((string) $resposta->getBody());
        $status = in_array($resposta->getStatusCode(), [403, 404, 409, 422, 429, 502, 503], true) ? $resposta->getStatusCode() : 502;
        return $this->response->setStatusCode($status)->setContentType('text/plain; charset=utf-8')
            ->setBody(strip_tags(str_replace('<br>', "\n", $dados->message ?? 'Não foi possível carregar o documento agora. Tente novamente.')));
    }

    /** DANFE em PDF (NF-e com o XML completo). GET sales/received_documents/danfe/{id} */
    public function danfe($id)
    {
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        $resposta = $this->curl->request('GET', 'dfe/documentos/' . (int) $id . '/danfe', ['http_errors' => false, 'timeout' => 120]);
        if ($resposta->getStatusCode() !== 200) {
            return $this->erroApi($resposta);
        }
        $nome = $resposta->getHeaderLine('Content-Disposition') ?: 'inline; filename="danfe.pdf"';
        return $this->response->setHeader('Content-Type', 'application/pdf')->setHeader('Content-Disposition', $nome)->setBody($resposta->getBody());
    }

    /** XML gravado (completo ou o resumo). GET sales/received_documents/xml/{id} */
    public function xml($id)
    {
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        $resposta = $this->curl->request('GET', 'dfe/documentos/' . (int) $id . '/xml', ['http_errors' => false, 'timeout' => 120]);
        if ($resposta->getStatusCode() !== 200) {
            return $this->erroApi($resposta);
        }
        $nome = $resposta->getHeaderLine('Content-Disposition') ?: 'attachment; filename="documento.xml"';
        return $this->response->setHeader('Content-Type', 'application/xml; charset=utf-8')->setHeader('Content-Disposition', $nome)->setBody($resposta->getBody());
    }

    /**
     * Exporta com os filtros, as colunas e a ordem da grid.
     * GET sales/received_documents/exportar/{csv|xlsx|pdf}?<filtros>&avancado_texto=&colunas=&ordem=&direcao=&descricao_filtros=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao(self::RELATORIOS)) {
            return $negado;
        }
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) || in_array($g('ordem'), explode(',', $colunas), true) ? $g('ordem') : 'emissao';
        $direcao = $g('direcao') === 'asc' ? 'asc' : 'desc';
        $filtros = [];
        foreach (self::FILTROS as $campo) {
            if ($g($campo) !== '') $filtros[$campo] = $g($campo);
        }
        $resposta = $this->curl->request('GET', 'dfe/documentos', [
            'http_errors' => false, 'timeout' => 300,
            'query' => array_merge($filtros, ['colunas' => $colunas, 'offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]])]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 409, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())->setBody(strip_tags($dados->message ?? 'Filtro inválido.') . ' Volte, ajuste e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação dos documentos recebidos agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'documentos-recebidos-' . date('Ymd-Hi');
        $partes = [];
        if ($g('descricao_filtros') !== '') $partes[] = mb_strimwidth($g('descricao_filtros'), 0, 400, '…');
        if (isset($filtros['avancado'])) $partes[] = 'Filtro avançado: ' . mb_strimwidth($g('avancado_texto') ?: 'sim', 0, 400, '…');
        $descricao = $partes ? implode(' · ', $partes) : 'Todos os documentos recebidos';
        $moeda = fn($v) => 'R$ ' . number_format((float) $v, 2, ',', '.');
        $data = fn($v) => $v ? date('d/m/Y', strtotime(substr($v, 0, 10))) : '';
        $tipo = fn($r) => $r->tipo === 'CTE' ? 'CT-e' : 'NF-e';

        if ($formato === 'pdf') {
            $cores = ['A' => '#2e7d32', 'C' => '#c62828', 'D' => '#6d4c41'];
            $colunasPdf = [
                ['titulo' => 'Emissão', 'largura' => '8%'], ['titulo' => 'Tipo', 'largura' => '6%'], ['titulo' => 'Emitente', 'largura' => '30%'],
                ['titulo' => 'Valor', 'largura' => '11%', 'classe' => 'num'], ['titulo' => 'Documento', 'largura' => '10%'],
                ['titulo' => 'Manifestação', 'largura' => '15%'], ['titulo' => 'Prazo', 'largura' => '20%'],
            ];
            $linhas = array_map(fn($r) => [
                $data($r->emissao), $tipo($r), ['texto' => (string) $r->emitente, 'sub' => trim($r->emitente_doc . ' · nº ' . $r->numero . ' · ' . $r->empresa_nome)],
                $moeda($r->valor), ['texto' => (string) $r->situacao_rotulo, 'cor' => $cores[$r->situacao] ?? '#555555'], (string) $r->manifesto_rotulo, self::prazo($r),
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Documentos fiscais recebidos', $colunasPdf, $linhas, $descricao . ' · Total: ' . $moeda($dados->total_valor ?? 0), 'landscape');
        }
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('documentos_recebidos', explode(',', $colunas), $dados->data, $colunasTexto, [
                'tipo_doc' => fn($c) => [[$c->rotulo, $tipo, false]],
                'emitente' => fn($c) => [['Emitente', fn($r) => (string) $r->emitente, false], ['CNPJ/CPF do emitente', fn($r) => (string) $r->emitente_doc, true], ['Número', fn($r) => (string) $r->numero, true]],
                'situacao_doc' => fn($c) => [[$c->rotulo, fn($r) => (string) $r->situacao_rotulo, false]],
                'manifesto' => fn($c) => [[$c->rotulo, fn($r) => (string) $r->manifesto_rotulo, false]],
                'prazo' => fn($c) => [[$c->rotulo, fn($r) => self::prazo($r), false]],
                'chave' => fn($c) => [[$c->rotulo, fn($r) => (string) $r->chave, true]],
                'nota_lancada' => fn($c) => [[$c->rotulo, fn($r) => $r->nota_lancada ? (string) $r->nota_lancada : '', true]],
            ]);
            if ($linhas) {
                return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, 'Documentos recebidos', $linhas, $descricao, $colunasTexto, 'C2');
            }
        }
        $linhas = [['Empresa', 'Tipo', 'Chave de acesso', 'Número', 'Emissão', 'Emitente', 'CNPJ/CPF do emitente', 'Valor', 'Documento', 'Manifestação', 'Prazo']];
        foreach ($dados->data as $r) {
            $linhas[] = [(string) $r->empresa_nome, $tipo($r), (string) $r->chave, (string) $r->numero, $data($r->emissao), (string) $r->emitente, (string) $r->emitente_doc,
                (float) $r->valor, (string) $r->situacao_rotulo, (string) $r->manifesto_rotulo, self::prazo($r)];
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, 'Documentos recebidos', $linhas, $descricao, ['C', 'D', 'G'], 'C2');
    }

    /** Texto do prazo pendente (o mesmo da grid). */
    private static function prazo($r): string
    {
        $p = $r->prazos ?? null;
        if ($p && empty($p->pendente) && !empty($p->ciencia_vencida)) {
            return 'Ciência vencida em ' . date('d/m/Y', strtotime($p->ciencia_ate));
        }
        if (!$p || empty($p->pendente)) {
            return '';
        }
        $mapa = ['ciencia' => ['Ciência', 'ciencia_ate', 'dias_ciencia'], 'conclusiva' => ['Conclusiva', 'conclusiva_ate', 'dias_conclusiva'], 'desacordo' => ['Desacordo', 'desacordo_ate', 'dias_desacordo']];
        [$rotulo, $ate, $dias] = $mapa[$p->pendente] ?? ['Prazo', 'conclusiva_ate', 'dias_conclusiva'];
        $data = $p->$ate ? date('d/m/Y', strtotime($p->$ate)) : '';
        return ((int) $p->$dias) < 0 ? "{$rotulo}: vencido em {$data}" : "{$rotulo} até {$data} (" . (int) $p->$dias . ' dias)';
    }

    private function tela(string $view)
    {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
