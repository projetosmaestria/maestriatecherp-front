<?php

namespace App\Controllers\Accounting;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Contábil e Escrita > Relatórios gerenciais > Débitos de CBS: a CBS destacada no XML dos documentos emitidos pela
 * empresa, comparada com o débito que a Receita apurou. Dados e regras na API /debito_cbs.
 *
 * Permissão 1060: .01 Consultar, .02 Buscar na Receita, .03 Justificar divergência, .04 Relatórios. A credencial da
 * Receita é a dos créditos (1052.06, tela Créditos de CBS/IBS > Credencial).
 */
class Cbs_debits extends BaseController
{
    protected $curl;

    private const TELA = 'accounting/cbs_debits';
    private const CONSULTAR = '1060.01';
    private const RELATORIOS = '1060.04';
    private const FILTROS = ['empresa', 'situacao', 'de', 'ate', 'texto', 'avancado'];
    private const ORDENACOES = ['emissao', 'documento', 'destinatario', 'destinatario_doc', 'valor', 'destacado', 'apurado', 'saldo', 'extinto', 'suspenso', 'inexigivel', 'pgto_antecipado', 'excedente', 'diferenca', 'situacao', 'periodo', 'empresa', 'chave'];
    private const SITUACOES = [
        'PENDENTES' => 'Pendentes', '' => 'Todas', 'DIVERGENTES' => 'Com divergência', 'JUSTIFICADOS' => 'Justificadas', 'CONFERE' => 'Confere', 'VALOR_DIFERENTE' => 'Valor diferente',
        'INCONSISTENCIA' => 'Inconsistência na Receita', 'CANCELADA_COM_DEBITO' => 'Cancelada no Maestria ERP com débito', 'FALTA_NA_RECEITA' => 'Falta na Receita', 'NAO_EMITIDA_SAX' => 'Não emitida pelo Maestria ERP',
        'AJUSTE_RECEITA' => 'Ajuste da Receita', 'NAO_CONSULTADO' => 'Ainda não consultado', 'SEM_XML' => 'Sem XML', 'SEM_CBS' => 'Sem CBS', 'CANCELADA' => 'Cancelada',
    ];

    public function __construct()
    {
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    private function semPermissao(string $codigo)
    {
        if (has_permission($codigo)) {
            return null;
        }
        session()->setFlashdata('error_permissao', aviso_permissao($codigo));
        if ($codigo !== self::CONSULTAR && has_permission(self::CONSULTAR)) {
            return redirect()->to(base_url(self::TELA));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, self::TELA) === false ? $anterior : base_url('modulos'));
    }

    public function index()
    {
        if ($negado = $this->semPermissao(self::CONSULTAR)) {
            return $negado;
        }
        return view(self::TELA . '/index', [
            'pagetitle' => 'Débitos de CBS',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'situacoes' => self::SITUACOES,
            'styles' => [
                '/plugins/toastr/toastr.min.css', '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css',
                '/plugins/select2/css/select2.min.css', '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css',
            ],
            'scripts' => [
                '/plugins/datatables/jquery.dataTables.min.js', '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
                '/plugins/datatables-responsive/js/dataTables.responsive.min.js', '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
                '/plugins/datatables-checkboxes/js/dataTables.checkboxes.min.js',
                '/plugins/select2/js/select2.full.min.js', '/plugins/select2/js/i18n/pt-BR.js', '/plugins/toastr/toastr.min.js',
            ],
            'scripts_m' => ['/dist/js/' . self::TELA . '/index.js'],
        ]);
    }

    /** GET accounting/cbs_debits/exportar/{csv|xlsx|pdf}?<filtros>&avancado_texto=&colunas=&ordem=&direcao=&descricao_filtros= */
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
        $filtros = [];
        foreach (self::FILTROS as $campo) {
            if ($g($campo) !== '') $filtros[$campo] = $g($campo);
        }
        $resposta = $this->curl->request('GET', 'debito_cbs', [
            'http_errors' => false, 'timeout' => 300,
            'query' => array_merge($filtros, ['colunas' => $colunas, 'offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $g('direcao') === 'asc' ? 'asc' : 'desc']])]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 409, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())->setBody(strip_tags($dados->message ?? 'Filtro inválido.') . ' Volte, ajuste e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação dos débitos agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'debitos-cbs-' . date('Ymd-Hi');
        $titulo = 'Débitos de CBS';
        $partes = [];
        if ($g('descricao_filtros') !== '') $partes[] = mb_strimwidth($g('descricao_filtros'), 0, 400, '…');
        if (isset($filtros['avancado'])) $partes[] = 'Filtro avançado: ' . mb_strimwidth($g('avancado_texto') ?: 'sim', 0, 400, '…');
        $descricao = implode(' · ', $partes) ?: 'CBS';
        $data = fn($v) => $v ? date('d/m/Y', strtotime(substr($v, 0, 10))) : '';
        $valor = fn($v) => $v === null ? '' : number_format((float) $v, 2, ',', '.');
        $documento = fn($r) => trim($r->modelo_rotulo . ' ' . $r->numero . ($r->serie !== '' ? '/' . $r->serie : ''));
        $destinatario = fn($r) => $r->destinatario ?: ($r->origem_linha === 'RECEITA' ? 'Informado só pela Receita' : '');
        $receita = fn($campo) => fn($r) => $r->$campo === null ? '' : (float) $r->$campo;

        if ($formato === 'pdf') {
            $cores = ['CONFERE' => '#2e7d32', 'VALOR_DIFERENTE' => '#c62828', 'INCONSISTENCIA' => '#c62828', 'CANCELADA_COM_DEBITO' => '#c62828', 'FALTA_NA_RECEITA' => '#c62828', 'NAO_EMITIDA_SAX' => '#c62828', 'NAO_CONSULTADO' => '#b26a00'];
            $linhas = array_map(fn($r) => [
                $data($r->emissao), ['texto' => $destinatario($r) ?: '—', 'sub' => trim($documento($r) . ' · ' . $r->destinatario_doc, ' ·')], $r->origem_linha === 'RECEITA' ? '—' : $valor($r->valor),
                $r->origem_xml === 'SEM_XML' ? '—' : $valor($r->destacado), $r->informado ? $valor($r->apurado) : '—', $r->informado ? $valor($r->saldo) : '—',
                ['texto' => (string) $r->situacao_rotulo . ($r->justificado ? ' (justificada)' : ''), 'cor' => $r->justificado ? '#555555' : ($cores[$r->situacao] ?? '#555555')],
            ], $dados->data);
            $t = $dados->totais;
            $resumo = ' · No XML: R$ ' . $valor($t->destacado) . ' · Apurado pela Receita: R$ ' . $valor($t->apurado) . ' · Extinto: R$ ' . $valor($t->extinto) . ' · Saldo devedor segundo a Receita: R$ ' . $valor($t->saldo);
            return $exportacao->pdf($arquivo, $titulo, [
                ['titulo' => 'Emissão', 'largura' => '8%'], ['titulo' => 'Cliente ou tomador', 'largura' => '31%'], ['titulo' => 'Valor', 'largura' => '11%', 'classe' => 'num direita'], ['titulo' => 'CBS no XML', 'largura' => '10%', 'classe' => 'num direita'],
                ['titulo' => 'Apurado', 'largura' => '10%', 'classe' => 'num direita'], ['titulo' => 'Saldo devedor', 'largura' => '10%', 'classe' => 'num direita'], ['titulo' => 'Situação', 'largura' => '20%'],
            ], $linhas, $descricao . $resumo, 'landscape');
        }

        $linhas = $exportacao->linhasDasColunas('debitos_cbs', $colunas !== '' ? explode(',', $colunas) : ['emissao', 'documento', 'destinatario', 'valor', 'destacado', 'apurado', 'saldo', 'situacao'], $dados->data, $colunasTexto, [
            'documento' => fn($c) => [['Tipo', fn($r) => (string) $r->modelo_rotulo, false], ['Número', fn($r) => (string) $r->numero, true], ['Série', fn($r) => (string) $r->serie, true]],
            'destinatario' => fn($c) => [[$c->rotulo, $destinatario, false]],
            'situacao' => fn($c) => [[$c->rotulo, fn($r) => (string) $r->situacao_rotulo, false], ['Justificada', fn($r) => $r->justificado ? 'Sim' : 'Não', false]],
            'moeda_receita' => fn($c) => [[$c->rotulo, $receita($c->dado), false]],
            'periodo' => fn($c) => [[$c->rotulo, fn($r) => $r->periodo ? substr($r->periodo, 5, 2) . '/' . substr($r->periodo, 0, 4) : '', true]],
            'chave' => fn($c) => [[$c->rotulo, fn($r) => (string) $r->chave, true]],
        ]);
        if (!$linhas) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível ler as colunas da tela agora. Volte e tente novamente.');
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, $colunasTexto, 'C2');
    }
}
