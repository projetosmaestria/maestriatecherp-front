<?php

namespace App\Controllers\Accounting;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Contábil e Escrita > Relatórios gerenciais > Pagamentos de CBS: os pagamentos (DARF da empresa e recolhimentos dos
 * clientes sobre as nossas notas) e os recolhimentos que a empresa fez como compradora, segundo a Receita, ligados ao
 * DARF do Maestria ERP e ao título do Contas a pagar. Dados e regras na API /pagamento_cbs (docs/fiscal/pagamentos_cbs.md).
 *
 * Permissão 1063: .01 Consultar, .02 Buscar na Receita, .03 Ligar e desligar título, .04 Relatórios. A credencial da
 * Receita é a dos créditos (1052.06, tela Créditos de CBS/IBS > Credencial).
 */
class Cbs_payments extends BaseController
{
    protected $curl;

    private const TELA = 'accounting/cbs_payments';
    private const CONSULTAR = '1063.01';
    private const RELATORIOS = '1063.04';
    private const FILTROS = ['empresa', 'situacao', 'origem', 'de', 'ate', 'texto', 'avancado'];
    private const ORDENACOES = ['arrecadacao', 'numero_darf', 'origem', 'nome', 'periodos', 'vencimento', 'principal', 'multa', 'juros', 'total', 'titulo', 'situacao', 'empresa'];
    private const PADRAO = ['arrecadacao', 'numero_darf', 'origem', 'nome', 'periodos', 'total', 'titulo', 'situacao'];
    public const ORIGENS = ['' => 'Todos', 'PAGO_PELA_EMPRESA' => 'Pagos pela empresa', 'RECOLHIDO_POR_CLIENTE' => 'Recolhidos por clientes', 'RECOLHIDO_PELA_EMPRESA' => 'Recolhidos pela empresa'];
    private const SITUACOES = [
        'PENDENTES' => 'Pendentes', '' => 'Todas', 'CONCILIADO' => 'Conciliado', 'TITULO_EM_ABERTO' => 'Pago na Receita, título em aberto', 'SEM_TITULO' => 'Pago na Receita, sem título',
        'SEM_DARF_NO_SAX' => 'Sem DARF no Maestria ERP', 'A_CONFERIR' => 'A conferir', 'VALOR_DIFERENTE' => 'Valor diferente', 'NAO_ABATIDO' => 'Recolhido e não abatido do fornecedor',
        'CLIENTE_RECEBER_ABERTO' => 'Recolhido por cliente, título a receber em aberto', 'CLIENTE_CONFERIDO' => 'Recolhido por cliente',
    ];
    private const CORES = [
        'CONCILIADO' => '#2e7d32', 'CLIENTE_CONFERIDO' => '#2e7d32', 'TITULO_EM_ABERTO' => '#b26a00', 'SEM_TITULO' => '#b26a00', 'NAO_ABATIDO' => '#b26a00',
        'CLIENTE_RECEBER_ABERTO' => '#b26a00', 'SEM_DARF_NO_SAX' => '#c62828', 'A_CONFERIR' => '#c62828', 'VALOR_DIFERENTE' => '#c62828',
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
            'pagetitle' => 'Pagamentos de CBS',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'situacoes' => self::SITUACOES,
            'origens' => self::ORIGENS,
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

    /** GET accounting/cbs_payments/exportar/{csv|xlsx|pdf}?<filtros>&avancado_texto=&colunas=&ordem=&direcao=&descricao_filtros= */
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
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) || in_array($g('ordem'), explode(',', $colunas), true) ? $g('ordem') : 'arrecadacao';
        $filtros = [];
        foreach (self::FILTROS as $campo) {
            if ($g($campo) !== '') $filtros[$campo] = $g($campo);
        }
        $resposta = $this->curl->request('GET', 'pagamento_cbs', [
            'http_errors' => false, 'timeout' => 300,
            'query' => array_merge($filtros, ['colunas' => $colunas, 'offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $g('direcao') === 'asc' ? 'asc' : 'desc']])]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 409, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())->setBody(strip_tags($dados->message ?? 'Filtro inválido.') . ' Volte, ajuste e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação dos pagamentos agora. Volte e tente novamente.');
        }

        // Os períodos vêm em lista ("MM/AAAA"); como texto valem para qualquer tipo de coluna do catálogo
        foreach ($dados->data as $r) {
            if (isset($r->periodos) && is_array($r->periodos)) $r->periodos = implode(', ', $r->periodos);
        }
        $exportacao = new Exportacao($this->curl);
        $arquivo = 'pagamentos-cbs-' . date('Ymd-Hi');
        $titulo = 'Pagamentos de CBS';
        $partes = [];
        if ($g('descricao_filtros') !== '') $partes[] = mb_strimwidth($g('descricao_filtros'), 0, 400, '…');
        if (isset($filtros['avancado'])) $partes[] = 'Filtro avançado: ' . mb_strimwidth($g('avancado_texto') ?: 'sim', 0, 400, '…');
        $descricao = (implode(' · ', $partes) ?: 'CBS') . ' · Valores segundo a Receita: confira com o contador.';
        $data = fn($v) => $v ? date('d/m/Y', strtotime(substr($v, 0, 10))) : '';
        $valor = fn($v) => $v === null ? '' : number_format((float) $v, 2, ',', '.');
        $periodos = fn($r) => (string) ($r->periodos ?? '');
        $tituloPagar = fn($r) => !empty($r->pagar_id) ? 'Título ' . $r->pagar_id . (!empty($r->titulo_pago) ? ' (baixado)' : ' (em aberto)') : 'Sem título';
        $darf = fn($r) => !empty($r->darf_id) ? 'DARF do Maestria ERP nº ' . $r->darf_id : 'Sem DARF no Maestria ERP';

        if ($formato === 'pdf') {
            $linhas = array_map(fn($r) => [
                $data($r->data_arrecadacao ?? null), ['texto' => (string) ($r->numero_darf ?? ''), 'sub' => (string) ($r->origem_rotulo ?? '')],
                ['texto' => (string) ($r->nome ?? '') ?: '—', 'sub' => trim((string) ($r->ni ?? '') . ' · ' . $periodos($r), ' ·')],
                $valor($r->principal ?? 0), $valor((float) ($r->multa ?? 0) + (float) ($r->juros ?? 0)), $valor($r->total ?? 0),
                ['texto' => $tituloPagar($r), 'sub' => $darf($r)],
                ['texto' => (string) ($r->situacao_rotulo ?? ''), 'cor' => self::CORES[$r->situacao ?? ''] ?? '#555555'],
            ], $dados->data);
            $t = $dados->totais ?? null;
            $resumo = $t ? ' · Arrecadado: R$ ' . $valor($t->arrecadado ?? 0) . ' · Pendentes: ' . (int) ($t->pendentes ?? 0) : '';
            return $exportacao->pdf($arquivo, $titulo, [
                ['titulo' => 'Arrecadação', 'largura' => '9%'], ['titulo' => 'Número do DARF', 'largura' => '15%'], ['titulo' => 'Nome', 'largura' => '22%'],
                ['titulo' => 'Principal', 'largura' => '9%', 'classe' => 'num direita'], ['titulo' => 'Multa e juros', 'largura' => '8%', 'classe' => 'num direita'], ['titulo' => 'Total', 'largura' => '9%', 'classe' => 'num direita'],
                ['titulo' => 'Título e DARF', 'largura' => '13%'], ['titulo' => 'Situação', 'largura' => '15%'],
            ], $linhas, $descricao . $resumo, 'landscape');
        }

        // Desenhos pelos tipos próprios do catálogo da API (GET /grid_preferencia/pagamento_cbs); os demais vão pelo tipo genérico
        $linhas = $exportacao->linhasDasColunas('pagamento_cbs', $colunas !== '' ? explode(',', $colunas) : self::PADRAO, $dados->data, $colunasTexto, [
            'numero_darf' => fn($c) => [[$c->rotulo, fn($r) => (string) ($r->numero_darf ?? ''), true]],
            'origem' => fn($c) => [[$c->rotulo, fn($r) => (string) ($r->origem_rotulo ?? ''), false]],
            'nome' => fn($c) => [[$c->rotulo, fn($r) => (string) ($r->nome ?? ''), false], ['CNPJ/CPF', fn($r) => (string) ($r->ni ?? ''), true]],
            'periodos' => fn($c) => [[$c->rotulo, $periodos, true]],
            'titulo' => fn($c) => [[$c->rotulo, $tituloPagar, false], ['DARF do Maestria ERP', $darf, false]],
            'situacao' => fn($c) => [[$c->rotulo, fn($r) => (string) ($r->situacao_rotulo ?? ''), false]],
            'ligacao' => fn($c) => [[$c->rotulo, fn($r) => (string) ($r->ligacao_rotulo ?? ''), false]],
        ]);
        if (!$linhas) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível ler as colunas da tela agora. Volte e tente novamente.');
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, $colunasTexto, 'C2');
    }
}
