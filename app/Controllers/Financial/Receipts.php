<?php

namespace App\Controllers\Financial;
use App\Controllers\BaseController;
use App\Libraries\DocumentoPdf;
use App\Libraries\Exportacao;
use App\Libraries\TitulosPlanilha;
use CodeIgniter\Exceptions\PageNotFoundException;
use Dompdf\Dompdf;
use Dompdf\Options;

/**
 * Financeiro > Contas a receber (recebimentos): listagem no padrão novo (filtros na tela, situação segmentada,
 * filtro avançado, colunas, exportação, prévia e "Mais ações") e formulário único de criar/editar/visualizar.
 * As regras (visibilidade por vendedor/departamento e origem, campos travados de título baixado ou de faturamento,
 * exclusão 409) ficam na API: controllers/financeiro/contas_receber.js e contas_receber_acoes.js.
 */
class Receipts extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Cadastros > Colaboradores > Configurar Permissões > Financeiro > Recebimentos > Lançamentos/baixas > 102 - Geral
    private const PERMISSAO_CONSULTAR = '102.01';
    private const PERMISSAO_NOVO = '102.02';
    private const PERMISSAO_ALTERAR = '102.03';
    private const PERMISSAO_EXCLUIR = '102.04';
    private const PERMISSAO_RELATORIOS = '102.05';
    private const LIMITE_MARCADOS = 500;
    // Aba Financeiro > Recebimentos > 153 - Efetuar Alteração Dinâmica (.02: vendedor de títulos de nota fiscal, conferida na API)
    private const PERMISSAO_ALTERACAO_DINAMICA = '153.01';

    private const SITUACOES = ['pendentes' => 'A receber', 'recebidos' => 'Recebidos', 'todos' => 'A receber e recebidos'];
    private const AGRUPAMENTOS = ['gerado' => 'Sem os agrupados', 'originadores' => 'Só os agrupados', 'todos' => 'Agrupados e não agrupados'];
    private const TIPOS_DATA = ['vencimento' => 'Vencimento', 'lancamento' => 'Lançamento', 'recebimento' => 'Recebimento'];
    private const ORDENACOES = ['codigo', 'documento', 'cliente', 'vencimento', 'valor', 'filial', 'parcela', 'num_bloqueto', 'data_lancamento', 'data_pagamento', 'situacao', 'data_desconto'];
    private const SITUACAO_TITULO = [
        'recebido' => 'Recebido', 'agrupado' => 'Agrupado', 'perdido' => 'Perdido', 'cartorio' => 'Em cartório', 'caucao' => 'Em caução',
        'descontado' => 'Descontado', 'vencido' => 'Vencido', 'vence_hoje' => 'Vence hoje', 'aberto' => 'A vencer',
    ];

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/inputmask/jquery.inputmask.min.js', '/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Contas a receber',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    /** Barra o acesso direto sem a permissão: volta para a listagem (ou para a tela anterior) com o aviso. */
    private function semPermissao(string $codigo)
    {
        if (has_permission($codigo)) {
            return null;
        }
        session()->setFlashdata('error_permissao', aviso_permissao($codigo));
        if ($codigo !== self::PERMISSAO_CONSULTAR && has_permission(self::PERMISSAO_CONSULTAR)) {
            return redirect()->to(base_url('financial/receipts'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'financial/receipts') === false ? $anterior : base_url('modulos'));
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
        $this->scripts_m[] = '/dist/js/financial/receipts/index.js';
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR);
        $this->context['pode_alterar_lote'] = has_permission(self::PERMISSAO_ALTERACAO_DINAMICA);
        return $this->tela('financial/receipts/index');
    }

    /**
     * Financeiro > Alteração dinâmica (desktop: Recebimentos > Efetuar alteração dinâmica, 153.01): a própria listagem de
     * Contas a receber com o painel da alteração aberto (marcados ou todos os filtrados). A API confere de novo.
     */
    public function alteracaoDinamica() {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERACAO_DINAMICA)) {
            return $negado;
        }
        $this->context['abrir_alteracao'] = true;
        $this->context['pagetitle'] = 'Alteração dinâmica dos recebimentos';
        return $this->index();
    }

    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/financial/receipts/create.js';
        return $this->tela('financial/receipts/form');
    }

    public function edit($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/financial/receipts/edit.js';
        $this->context['id'] = (int) $id;
        return $this->tela('financial/receipts/form');
    }

    public function view($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/financial/receipts/view.js';
        $this->context['id'] = (int) $id;
        return $this->tela('financial/receipts/form');
    }

    /**
     * Recibo do recebimento em PDF (Mais ações > Recibo). A API confere a permissão: 142.02 (título baixado) ou
     * 102.15 (não baixado) e a visibilidade do título.
     */
    public function recibo($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $resposta = $this->curl->request('GET', 'contas_receber/' . (int) $id . '/recibo', ['http_errors' => false]);
        $r = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($r->valor)) {
            $mensagem = strip_tags(str_replace(['<br>', '<br/>'], ' ', $r->message ?? 'Não foi possível emitir o recibo agora.'));
            return $this->response->setStatusCode($resposta->getStatusCode() === 200 ? 502 : $resposta->getStatusCode())->setBody($mensagem);
        }

        $e = $r->empresa ?? (object) [];
        $c = $r->cliente ?? (object) [];
        $esc = fn($t) => esc((string) $t);
        $nomeEmpresa = trim((string) ($e->razao_social ?? '')) ?: trim((string) ($e->nome_fantasia ?? ''));
        $local = implode('/', array_filter([trim((string) ($e->cidade ?? '')), trim((string) ($e->estado ?? ''))]));
        $enderecoCliente = implode(' · ', array_filter([
            implode(', ', array_filter([trim((string) ($c->endereco ?? '')), trim((string) ($c->numero ?? ''))])),
            trim((string) ($c->bairro ?? '')),
            implode('/', array_filter([trim((string) ($c->cidade ?? '')), trim((string) ($c->estado ?? ''))])),
            trim((string) ($c->cep ?? '')),
        ]));
        $corpo = '<div class="recibo">'
            . '<div class="recibo-valor">' . self::moeda($r->valor) . '</div>'
            . '<p class="recibo-texto">Recebemos de <strong>' . $esc($c->nome ?? '') . '</strong>'
            . (!empty($c->cpf) ? ', CNPJ/CPF ' . $esc($c->cpf) : '')
            . ', a importância de <strong>' . self::moeda($r->valor) . '</strong> (' . $esc($r->valor_extenso ?? '') . '), referente a: '
            . $esc($r->referencia ?? '') . '.</p>'
            . ($enderecoCliente !== '' ? '<p class="recibo-sub">Endereço do pagador: ' . $esc($enderecoCliente) . '</p>' : '')
            . (empty($r->baixado) ? '<p class="recibo-sub">Recibo emitido antes da baixa do título.</p>' : '')
            . '<p class="recibo-data">' . $esc($local) . ($local !== '' ? ', ' : '') . self::data($r->data ?? null) . '.</p>'
            . '<div class="recibo-assinatura"><div>' . $esc($nomeEmpresa) . '<br><small>'
            . (!empty($e->cnpj) ? 'CNPJ ' . $esc($e->cnpj) : '') . '</small></div></div>'
            . '<p class="recibo-sub">Título ' . $esc($r->codigo) . (!empty($r->documento) ? ' · documento ' . $esc($r->documento) : '') . '</p>'
            . '</div>';
        $estilos = '.recibo{padding:10px 4px}.recibo-valor{float:right;border:2px solid #375265;color:#1f2a37;padding:6px 14px;font-size:16px;font-weight:bold;margin:0 0 14px 14px}'
            . '.recibo-texto{font-size:12px;line-height:1.8;margin-top:28px}.recibo-data{font-size:12px;margin-top:22px}.recibo-sub{font-size:9px;color:#5b6b7c}'
            . '.recibo-assinatura{margin-top:70px;text-align:center}.recibo-assinatura div{border-top:1px solid #333;width:60%;margin:0 auto;padding-top:4px;font-size:11px}';

        return (new Exportacao($this->curl))->pdf('recibo-' . (int) $r->codigo, 'Recibo', [], [], 'Título ' . $r->codigo, 'portrait', ['corpo' => $corpo, 'estilos' => $estilos, 'total' => 1]);
    }

    /** GET na API para os PDFs do título: [dados, null] ou [null, resposta com a mensagem do erro]. */
    private function dadosDocumento(string $rota, string $campo, string $padrao): array
    {
        $resposta = $this->curl->request('GET', $rota, ['http_errors' => false, 'timeout' => 60]);
        $r = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 200 && isset($r->$campo)) {
            return [$r, null];
        }
        $mensagem = html_entity_decode(strip_tags(str_replace(['<br>', '<br/>'], ' ', $r->message ?? $padrao)), ENT_QUOTES, 'UTF-8');
        return [null, $this->response->setStatusCode($resposta->getStatusCode() === 200 ? 502 : $resposta->getStatusCode())->setContentType('text/plain; charset=UTF-8')->setBody($mensagem)];
    }

    /**
     * Comprovante de pagamento (Mais ações > Cobrança): títulos do cliente recebidos na mesma baixa, formas de pagamento,
     * troco e parcelas em aberto. papel=80 (bobina de 80 mm) ou a4. A API confere a 142.02 e a visibilidade.
     */
    public function comprovante($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        [$d, $erro] = $this->dadosDocumento('contas_receber/' . (int) $id . '/comprovante', 'titulos', 'Não foi possível emitir o comprovante agora.');
        if ($erro) {
            return $erro;
        }
        $formatos = ['moeda' => fn($v) => self::moeda($v), 'data' => fn($v) => self::data($v)];
        if ($this->request->getGet('papel') === 'a4') {
            return $this->comprovanteA4($d);
        }
        $html = view('financial/receipts/comprovante_80', $formatos + ['d' => $d, 'usuario' => session()->get('user_data')['nome'] ?? '']);
        $opcoes = new Options();
        $opcoes->set('defaultFont', 'DejaVu Sans Mono');
        $opcoes->set('isRemoteEnabled', false);
        // Largura de 80 mm (226,77 pt); a altura acompanha o conteúdo (bobina contínua)
        $linhas = 32 + 6 * count($d->titulos) + 2 * count($d->formas) + count($d->em_aberto->titulos) * 2;
        $pdf = new Dompdf($opcoes);
        $pdf->loadHtml($html, 'UTF-8');
        $pdf->setPaper([0, 0, 226.77, max(330, $linhas * 11)]);
        $pdf->render();
        return $this->response->setContentType('application/pdf')
            ->setHeader('Content-Disposition', 'inline; filename="comprovante-' . (int) $d->codigo . '.pdf"')
            ->setBody($pdf->output());
    }

    private function comprovanteA4($d)
    {
        $esc = fn($t) => esc((string) $t);
        $c = $d->cliente ?? (object) [];
        $nome = fn($t) => $esc($t->documento !== '' ? $t->documento : $t->codigo);
        $titulos = '';
        foreach ($d->titulos as $t) {
            $titulos .= '<tr><td>' . $nome($t) . '</td><td class="c">' . ((int) $t->parcela ?: '') . '</td><td class="c">' . self::data($t->vencimento) . '</td><td class="v">' . self::moeda($t->valor)
                . '</td><td class="v">' . self::moeda((float) $t->juros + (float) $t->multa + (float) $t->acrescimo) . '</td><td class="v">' . self::moeda($t->desconto) . '</td><td class="v"><strong>' . self::moeda($t->valor_pago) . '</strong></td></tr>';
        }
        $formas = '';
        foreach ($d->formas as $f) {
            $formas .= '<tr><td>' . $esc($f->forma) . ($f->detalhe !== '' ? ' <small>(' . $esc($f->detalhe) . ')</small>' : '') . '</td><td class="v">' . ($f->valor === null ? '' : self::moeda($f->valor)) . '</td></tr>';
        }
        if ((float) $d->troco > 0) {
            $formas .= '<tr><td>Troco</td><td class="v">' . self::moeda($d->troco) . '</td></tr>';
        }
        if ((float) $d->credito_gerado > 0) {
            $formas .= '<tr><td>Crédito para o cliente</td><td class="v">' . self::moeda($d->credito_gerado) . '</td></tr>';
        }
        $abertas = '';
        foreach ($d->em_aberto->titulos as $t) {
            $abertas .= '<tr><td>' . $nome($t) . '</td><td class="c">' . ((int) $t->parcela ?: '') . '</td><td class="c">' . self::data($t->vencimento) . '</td><td class="v">' . self::moeda($t->valor) . '</td></tr>';
        }
        $resto = (int) $d->em_aberto->quantidade - count($d->em_aberto->titulos);
        $cliente = implode(' · ', array_filter([
            !empty($c->documento) ? 'CPF/CNPJ ' . $esc($c->documento) : '', $esc($c->endereco ?? ''), $esc($c->bairro ?? ''), $esc($c->cidade_uf ?? ''),
        ]));
        $corpo = '<div class="cp"><p class="cp-cli"><strong>' . $esc(($c->codigo ?? '') . ' - ' . ($c->nome ?? '')) . '</strong><br><small>' . $cliente . '</small></p>'
            . '<p>Recebido em <strong>' . self::data($d->data) . '</strong>' . (!empty($d->caixa) ? ' no caixa ' . $esc($d->caixa) : '') . ': <strong>' . self::moeda($d->totais->pago) . '</strong> (' . $esc($d->extenso ?? '') . ').</p>'
            . '<table><thead><tr><th>Documento</th><th class="c">Parcela</th><th class="c">Vencimento</th><th class="v">Valor</th><th class="v">Juros e multa</th><th class="v">Desconto</th><th class="v">Valor pago</th></tr></thead><tbody>' . $titulos
            . '<tr class="cp-total"><td colspan="3">Total</td><td class="v">' . self::moeda($d->totais->valor) . '</td><td class="v">' . self::moeda($d->totais->juros) . '</td><td class="v">' . self::moeda($d->totais->desconto) . '</td><td class="v">' . self::moeda($d->totais->pago) . '</td></tr></tbody></table>'
            . ($formas !== '' ? '<h3>Formas de pagamento</h3><table class="cp-meia"><tbody>' . $formas . '</tbody></table>' : '')
            . ($abertas !== '' ? '<h3>Em aberto: ' . (int) $d->em_aberto->quantidade . ' (' . self::moeda($d->em_aberto->valor) . ')</h3><table><thead><tr><th>Documento</th><th class="c">Parcela</th><th class="c">Vencimento</th><th class="v">Valor</th></tr></thead><tbody>' . $abertas . '</tbody></table>' . ($resto > 0 ? '<p><small>e mais ' . $resto . '</small></p>' : '') : '')
            . (!empty($d->parcial) ? '<p><small>Comprovante parcial: há outros títulos nesta baixa que não aparecem aqui.</small></p>' : '')
            . '<p class="cp-data">' . $esc($d->local_data ?? '') . '.</p><div class="cp-ass"><div>' . $esc($d->empresa->razao_social ?? '') . '</div></div></div>';
        $estilos = '.cp{font-size:11px}.cp table{width:100%;border-collapse:collapse;margin:6px 0 10px}.cp th,.cp td{border-bottom:1px solid #d5dce4;padding:4px 5px;text-align:left}.cp th{background:#f0f3f6}.cp .v{text-align:right}.cp .c{text-align:center}'
            . '.cp h3{font-size:12px;margin:12px 0 2px}.cp .cp-meia{width:55%}.cp-total td{font-weight:bold}.cp-data{margin-top:22px}.cp-ass{margin-top:55px;text-align:center}.cp-ass div{border-top:1px solid #333;width:60%;margin:0 auto;padding-top:4px}';
        return (new Exportacao($this->curl))->pdf('comprovante-' . (int) $d->codigo, 'Comprovante de pagamento', [], [], '', 'portrait', ['corpo' => $corpo, 'estilos' => $estilos, 'total' => false]);
    }

    /** Recibo personalizado (Parâmetros > Modelos de documentos, tipo Recibo de recebimento). A API confere a 142.02. */
    public function reciboDocumento($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $modelo = (string) $this->request->getGet('modelo');
        [$d, $erro] = $this->dadosDocumento('contas_receber/' . (int) $id . '/recibo/documento' . (ctype_digit($modelo) ? '?modelo=' . $modelo : ''), 'html', 'Não foi possível emitir o recibo agora.');
        if ($erro) {
            return $erro;
        }
        return $this->response->setContentType('application/pdf')
            ->setHeader('Content-Disposition', 'inline; filename="' . preg_replace('/[^a-z0-9\-]/i', '', (string) ($d->nome_arquivo ?? 'recibo')) . '.pdf"')
            ->setBody(DocumentoPdf::gerar($d->html, $d->orientacao ?? 'retrato'));
    }

    /**
     * Exporta os títulos com os mesmos filtros e ordem da listagem.
     * GET financial/receipts/exportar/{csv|xlsx|pdf}?texto=&situacao=&agrupamento=&filial=&tipo_data=&data_inicial=&data_final=&avancado=&colunas=&ordem=&direcao=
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

        $filtros = $this->filtros();
        $colunas = preg_match('/^[a-z_,]+$/', (string) $this->request->getGet('colunas')) ? (string) $this->request->getGet('colunas') : '';
        $ordem = (string) $this->request->getGet('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'vencimento';
        $direcao = $this->request->getGet('direcao') === 'desc' ? 'desc' : 'asc';

        $query = array_filter(array_diff_key($filtros, ['avancado_texto' => 1, 'agrupamento' => 1]), fn($v) => $v !== '');
        $query['situacao'] = $filtros['situacao'];
        if ($filtros['agrupamento'] !== 'todos') $query['agrupamento'] = $filtros['agrupamento'];
        if ($colunas !== '') $query['colunas'] = $colunas;
        // planilha=rateios: uma linha por parte do rateio (XLSX e CSV)
        if ($formato !== 'pdf' && $this->request->getGet('planilha') === 'rateios') {
            unset($query['colunas']);
            $query['ordem'] = json_encode([['campo' => $ordem, 'ordem' => $direcao]]);
            return TitulosPlanilha::gerar($this->curl, $this->response, 'R', 'rateios', $formato, $query, $this->descreverFiltros($filtros));
        }
        $resposta = $this->curl->request('GET', 'contas_receber/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_merge($query, [
                'offset' => 0,
                'limit'  => -1,
                'ordem'  => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação do contas a receber agora. Volte e tente novamente.');
        }

        $nomeExibido = ($dados->nome_exibido ?? 'R') === 'F' ? 'F' : 'R';
        $exportacao = new Exportacao($this->curl);
        $arquivo = 'contas-a-receber-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros);

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Cód.', 'largura' => '6%', 'classe' => 'num'],
                ['titulo' => 'Cliente', 'largura' => '27%'],
                ['titulo' => 'Documento', 'largura' => '13%'],
                ['titulo' => 'Vencimento', 'largura' => '9%'],
                ['titulo' => 'Valor', 'largura' => '10%', 'classe' => 'num'],
                ['titulo' => 'Recebido', 'largura' => '13%', 'classe' => 'num'],
                ['titulo' => 'Vendedor', 'largura' => '12%'],
                ['titulo' => 'Situação', 'largura' => '10%'],
            ];
            $total = 0;
            $recebido = 0;
            $linhas = array_map(function ($t) use (&$total, &$recebido, $nomeExibido) {
                $total += (float) ($t->valor ?? 0);
                $recebido += (float) ($t->valor_pago ?? 0);
                [$nome, $outro] = $this->cliente($t, $nomeExibido);
                return [
                    $t->codigo,
                    ['texto' => $nome, 'sub' => $outro],
                    ['texto' => (string) ($t->documento ?? ''), 'sub' => !empty($t->numero_nf) ? 'NF ' . $t->numero_nf : ''],
                    self::data($t->vencimento ?? null),
                    self::moeda($t->valor ?? 0),
                    ['texto' => (float) ($t->valor_pago ?? 0) > 0 ? self::moeda($t->valor_pago) : '', 'sub' => self::data($t->data_pagamento ?? null)],
                    (string) ($t->vendedor->nome ?? ''),
                    self::SITUACAO_TITULO[$t->situacao ?? ''] ?? '',
                ];
            }, $dados->data);
            $descricaoFiltros .= ' · Total: ' . self::moeda($total) . ($recebido > 0 ? ' · Recebido: ' . self::moeda($recebido) : '');
            return $exportacao->pdf($arquivo, 'Relação de contas a receber', $colunasPdf, $linhas, $descricaoFiltros, 'landscape');
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grade
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('contas_receber', explode(',', $colunas), $dados->data, $colunasTexto, [
                'cliente'     => fn($c) => [
                    ['Cliente', fn($t) => $this->cliente($t, $nomeExibido)[0], false],
                    [$nomeExibido === 'F' ? 'Razão social' : 'Nome fantasia', fn($t) => $this->cliente($t, $nomeExibido)[1], false],
                    ['Documento', fn($t) => (string) ($t->documento ?? ''), true],
                ],
                'vencimento'  => fn($c) => [['Vencimento', fn($t) => self::data($t->vencimento ?? null), false]],
                'valor'       => fn($c) => [['Valor', fn($t) => (float) ($t->valor ?? 0), false]],
                'situacao'    => fn($c) => [
                    ['Situação', fn($t) => self::SITUACAO_TITULO[$t->situacao ?? ''] ?? '', false],
                    ['Valor recebido', fn($t) => (float) ($t->valor_pago ?? 0), false],
                    ['Data do recebimento', fn($t) => self::data($t->data_pagamento ?? null), false],
                ],
                'faturamento' => fn($c) => [['Faturamento (nº NF)', fn($t) => (string) ($t->numero_nf ?? ''), true]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Contas a receber', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        $linhas = [[
            'Código', 'Empresa', 'Cliente', $nomeExibido === 'F' ? 'Razão social' : 'Nome fantasia', 'CNPJ/CPF', 'Documento', 'Parcela', 'Bloqueto', 'Faturamento (nº NF)',
            'Vendedor', 'Lançamento', 'Vencimento', 'Valor', 'Valor recebido', 'Data do recebimento', 'Situação', 'Competência',
        ]];
        foreach ($dados->data as $t) {
            [$nome, $outro] = $this->cliente($t, $nomeExibido);
            $linhas[] = [
                $t->codigo,
                (string) ($t->empresa ?? ''),
                $nome,
                $outro,
                (string) ($t->cliente->cpf ?? ''),
                (string) ($t->documento ?? ''),
                $t->parcela ?? '',
                (string) ($t->num_bloqueto ?? ''),
                $t->numero_nf ?? '',
                (string) ($t->vendedor->nome ?? ''),
                self::data($t->data_lancamento ?? null),
                self::data($t->vencimento ?? null),
                (float) ($t->valor ?? 0),
                (float) ($t->valor_pago ?? 0),
                self::data($t->data_pagamento ?? null),
                self::SITUACAO_TITULO[$t->situacao ?? ''] ?? '',
                (string) ($t->competencia ?? ''),
            ];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Contas a receber', $linhas, $descricaoFiltros, [4, 5, 7, 8], 'D2');
    }

    /**
     * Títulos marcados na tela em PDF (Ver marcados > Gerar PDF), com a quantidade e o total.
     * GET financial/receipts/selecionados?codigos=1,2,3 (até 500)
     */
    public function selecionados()
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_RELATORIOS)) {
            return $negado;
        }
        $codigos = array_values(array_unique(array_filter(explode(',', (string) $this->request->getGet('codigos')), 'ctype_digit')));
        if (!$codigos || count($codigos) > self::LIMITE_MARCADOS) {
            return $this->response->setStatusCode(422)->setContentType('text/plain; charset=UTF-8')
                ->setBody($codigos ? 'O PDF aceita até ' . self::LIMITE_MARCADOS . ' títulos marcados.' : 'Marque os títulos que vão no PDF.');
        }
        [$dados, $erro] = $this->dadosDocumento('contas_receber/?' . http_build_query([
            'situacao' => 'todos', 'limit' => -1, 'codigos' => implode(',', $codigos), 'ordem' => json_encode([['campo' => 'vencimento', 'ordem' => 'asc']]),
        ]), 'data', 'Não foi possível montar a lista dos títulos agora.');
        if ($erro) {
            return $erro;
        }
        $nomeExibido = ($dados->nome_exibido ?? 'R') === 'F' ? 'F' : 'R';
        $total = 0;
        $linhas = array_map(function ($t) use (&$total, $nomeExibido) {
            $total += (float) ($t->valor ?? 0);
            [$nome, $outro] = $this->cliente($t, $nomeExibido);
            return [$t->codigo, (string) ($t->num_bloqueto ?? ''), (string) ($t->documento ?? ''), ['texto' => $nome, 'sub' => $outro], self::data($t->data_lancamento ?? null),
                self::data($t->vencimento ?? null), self::data($t->data_pagamento ?? null), self::moeda($t->valor ?? 0)];
        }, $dados->data);
        $colunas = [
            ['titulo' => 'Cód.', 'largura' => '7%', 'classe' => 'num'], ['titulo' => 'Nosso número', 'largura' => '12%'], ['titulo' => 'Documento', 'largura' => '14%'], ['titulo' => 'Cliente', 'largura' => '28%'],
            ['titulo' => 'Lançamento', 'largura' => '9%'], ['titulo' => 'Vencimento', 'largura' => '9%'], ['titulo' => 'Recebimento', 'largura' => '10%'], ['titulo' => 'Valor', 'largura' => '11%', 'classe' => 'num'],
        ];
        return (new Exportacao($this->curl))->pdf('titulos-marcados-' . date('Ymd-Hi'), 'Títulos marcados', $colunas, $linhas, count($linhas) . ' título(s) marcado(s) · Total: ' . self::moeda($total), 'landscape');
    }

    /** Demonstrativo da atualização em PDF (Mais ações > Juros e atualização). A API confere 102.29/102.30 e o índice. */
    public function demonstrativo($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        [$d, $erro] = $this->dadosDocumento('contas_receber/' . (int) $id . '/demonstrativo', 'valores', 'Não foi possível montar o demonstrativo agora.');
        if ($erro) {
            return $erro;
        }
        $corpo = view('financial/receipts/demonstrativo', ['d' => $d, 'moeda' => fn($v) => self::moeda($v), 'data' => fn($v) => self::data($v)]);
        $descricao = 'Título ' . $d->titulo->codigo . ($d->recebido ? ' · recebido em ' : ' · calculado até ') . self::data($d->data);
        return (new Exportacao($this->curl))->pdf('demonstrativo-' . (int) $id, 'Demonstrativo da atualização', [], [], $descricao, 'portrait', [
            'corpo' => $corpo, 'estilos' => Cash_summary::ESTILOS_RELATORIO, 'total' => false,
        ]);
    }

    /**
     * Títulos marcados no layout RGBsys (102.27): repassa os códigos à API e devolve o DP<ddmmaa>.txt (Windows-1252).
     * POST JSON { codigos: [...] }. Erro: texto com a mensagem da API.
     */
    public function exportarRgbsys()
    {
        $texto = fn(int $status, string $mensagem) => $this->response->setStatusCode($status)->setContentType('text/plain; charset=UTF-8')
            ->setBody(html_entity_decode(strip_tags(str_replace('<br>', ' ', $mensagem)), ENT_QUOTES, 'UTF-8'));
        if (!has_permission('102.27')) {
            return $texto(403, aviso_permissao('102.27'));
        }
        $pedido = $this->request->getJSON(true) ?: [];
        $codigos = array_values(array_filter((array) ($pedido['codigos'] ?? []), fn($c) => is_scalar($c) && ctype_digit((string) $c)));
        $resposta = $this->curl->request('POST', 'contas_receber/exportar_rgbsys', ['http_errors' => false, 'timeout' => 120, 'json' => ['codigos' => $codigos]]);
        if ($resposta->getStatusCode() !== 200 || stripos($resposta->getHeaderLine('Content-Type'), 'text/plain') === false) {
            $r = json_decode((string) $resposta->getBody());
            $status = $resposta->getStatusCode();
            return $texto($status >= 400 ? $status : 502, $r->message ?? 'Não foi possível gerar o arquivo do RGBsys agora. Tente novamente.');
        }
        $nome = preg_match('/filename="(DP\d{6}\.txt)"/', $resposta->getHeaderLine('Content-Disposition'), $m) ? $m[1] : 'DP' . date('dmy') . '.txt';
        return $this->response->setContentType('text/plain; charset=windows-1252')
            ->setHeader('Content-Disposition', 'attachment; filename="' . $nome . '"')
            ->setHeader('X-Quantidade-Titulos', $resposta->getHeaderLine('X-Quantidade-Titulos'))
            ->setBody((string) $resposta->getBody());
    }

    private function filtros(): array
    {
        $g = fn($nome) => trim((string) $this->request->getGet($nome));
        $data = fn($nome) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g($nome)) ? $g($nome) : '';
        return [
            'texto'          => $g('texto'),
            'situacao'       => array_key_exists($g('situacao'), self::SITUACOES) ? $g('situacao') : 'pendentes',
            'agrupamento'    => array_key_exists($g('agrupamento'), self::AGRUPAMENTOS) ? $g('agrupamento') : 'gerado',
            'filial'         => ctype_digit($g('filial')) ? $g('filial') : '',
            'tipo_data'      => array_key_exists($g('tipo_data'), self::TIPOS_DATA) ? $g('tipo_data') : 'vencimento',
            'data_inicial'   => $data('data_inicial'),
            'data_final'     => $data('data_final'),
            'avancado'       => $g('avancado'),
            'avancado_texto' => $g('avancado_texto'),
        ];
    }

    private function descreverFiltros(array $f): string
    {
        $partes = [self::SITUACOES[$f['situacao']], self::AGRUPAMENTOS[$f['agrupamento']]];
        if ($f['filial'] !== '') $partes[] = 'Empresa ' . $f['filial'];
        if ($f['data_inicial'] !== '' || $f['data_final'] !== '') {
            $partes[] = self::TIPOS_DATA[$f['tipo_data']] . ' ' . trim(self::data($f['data_inicial']) . ' a ' . self::data($f['data_final']), ' a');
        }
        if ($f['texto'] !== '') $partes[] = 'Busca: "' . $f['texto'] . '"';
        if ($f['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($f['avancado_texto'] !== '' ? $f['avancado_texto'] : 'sim', 0, 400, '…');
        }
        return implode(' · ', $partes);
    }

    /** [nome em destaque, outro nome] do cliente conforme o parâmetro EXIBIR_NOME_CLI_FOR (R = razão social, F = fantasia). */
    private function cliente($t, string $nomeExibido): array
    {
        $razao = self::textoValido($t->cliente->nome ?? ($t->cliente_nome ?? ''));
        $fantasia = self::textoValido($t->cliente->apelido ?? '');
        [$principal, $outro] = $nomeExibido === 'F' ? [$fantasia, $razao] : [$razao, $fantasia];
        $principal = $principal ?: $outro;
        return [$principal, $outro !== $principal ? $outro : ''];
    }

    private static function textoValido($texto): string
    {
        $texto = trim((string) $texto);
        return preg_match('/[\p{L}\p{N}]/u', $texto) ? $texto : '';
    }

    private static function data($data): string
    {
        $data = substr((string) $data, 0, 10);
        return $data && $data > '1900-01-01' && strtotime($data) ? date('d/m/Y', strtotime($data)) : '';
    }

    private static function moeda($valor): string
    {
        return 'R$ ' . number_format((float) $valor, 2, ',', '.');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
