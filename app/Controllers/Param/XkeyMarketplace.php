<?php

namespace App\Controllers\Param;

use App\Controllers\BaseController;

/**
 * Integrações > MaestriaTech Marketplace (hub Plug4Market; no código "plug4market").
 *
 * - param/integracoes/xkey-marketplace[/empresa]: configuração da empresa (conexão, quem processa — Maestria ERP ou Maestria ERP
 *   desktop, nunca os dois —, catálogo, estoque, pedidos, vendedores por canal, canais de venda, faturamento por canal,
 *   fotos, integração automática), o log das chamadas e o histórico.
 * - param/integracoes/xkey-marketplace/pedidos: pedidos lidos do marketplace (listagem no padrão: filtros, colunas,
 *   filtro avançado, exportação, prévia e Mais ações — abrir o pedido e o cliente no Maestria ERP, reprocessar, descartar).
 * Permissões: 1014 - Parâmetros das integrações (.01 consultar, .03 alterar, .06 testar conexão), 489 - Canais de
 * vendas Plug4Market (.02 novo, .03 alterar, .04 excluir) no cadastro dos canais e, do desktop (433 - Integrações Maestria ERP),
 * 433.74 Sincronizar Dados Plug4Market (fila e "Sincronizar agora"), 433.75 Sincronizar Pedidos Plug4Market (importar e
 * reprocessar) e 433.76 Excluir Pendências Plug4Market (excluir da fila e descartar pedido). A API confere de novo.
 */
class XkeyMarketplace extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'MaestriaTech Marketplace',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url', 'Curl']);
    }

    /** GET param/integracoes/xkey-marketplace[/empresa] */
    public function index($empresa = null)
    {
        if ($negado = sem_permissao('1014.01', 'modulos')) {
            return $negado;
        }
        $this->context['empresa'] = $empresa !== null && ctype_digit((string) $empresa) ? (int) $empresa : null;
        $this->context['bloqueio_alterar'] = bloqueio_permissao('1014.03');
        $this->context['bloqueio_testar'] = bloqueio_permissao('1014.06');
        $this->context['aviso_canal_novo'] = bloqueio_permissao('489.02', 'data-aviso-canal-novo');
        $this->context['aviso_canal_alterar'] = bloqueio_permissao('489.03', 'data-aviso-canal-alterar');
        $this->context['aviso_canal_excluir'] = bloqueio_permissao('489.04', 'data-aviso-canal-excluir');
        $this->context['aviso_alterar'] = bloqueio_permissao('1014.03', 'data-aviso-alterar');
        $this->context['bloqueio_dados'] = bloqueio_permissao('433.74');
        $this->context['bloqueio_excluir'] = bloqueio_permissao('433.76');
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = ['/dist/js/param/integracoes/xkey_marketplace.js'];
        return view('param/integracoes/xkey_marketplace', $this->context);
    }

    /** GET param/integracoes/xkey-marketplace/pedidos */
    public function pedidos()
    {
        if ($negado = sem_permissao('1014.01', 'modulos')) {
            return $negado;
        }
        $this->context['pagetitle'] = 'Pedidos do MaestriaTech Marketplace';
        $this->context['bloqueio_sincronizar'] = bloqueio_permissao('433.75');
        $this->context['bloqueio_descartar'] = bloqueio_permissao('433.76');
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
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = ['/dist/js/param/integracoes/xkey_marketplace_pedidos.js'];
        return view('param/integracoes/xkey_marketplace_pedidos', $this->context);
    }

    /**
     * GET param/integracoes/xkey-marketplace/pedidos/exportar/{xlsx|csv|pdf}?busca=&situacao=&com_pendencia=&empresa=&canal=&data_inicial=&data_final=&avancado=&avancado_texto=&colunas=&ordem=
     * Todos os pedidos dos filtros atuais; XLSX e CSV com as colunas e a ordem da grid do usuário (o PDF mantém o layout).
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw \CodeIgniter\Exceptions\PageNotFoundException::forPageNotFound();
        }
        if ($negado = sem_permissao('1014.01', 'modulos')) {
            return $negado;
        }
        $g = fn($k) => trim((string) $this->request->getGet($k));
        $filtros = [
            'busca' => $g('busca'),
            'situacao' => preg_match('/^[PIEGC,]{1,20}$/', $g('situacao')) ? $g('situacao') : '',
            'com_pendencia' => $g('com_pendencia') === '1' ? '1' : '',
            'empresa' => ctype_digit($g('empresa')) ? $g('empresa') : '',
            'canal' => ctype_digit($g('canal')) ? $g('canal') : '',
            'data_inicial' => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g('data_inicial')) ? $g('data_inicial') : '',
            'data_final' => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g('data_final')) ? $g('data_final') : '',
            'avancado' => $g('avancado'),
        ];
        $filtros = array_filter($filtros, fn($v) => $v !== '');
        $avancadoTexto = $g('avancado_texto');
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = (string) $this->request->getGet('ordem');
        $curl = \Config\Services::curlrequest(curl_opts());
        $resposta = $curl->request('GET', 'integracao/plug4market/pedidos', ['http_errors' => false, 'query' => array_merge($filtros, ['offset' => 0, 'limit' => 500, 'ordem' => $ordem])]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody('O filtro avançado não é válido: ' . ($dados->message ?? '') . ' Volte e revise o filtro.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação dos pedidos agora. Volte e tente novamente.');
        }
        $registros = $dados->data;
        for ($offset = 500; $offset < (int) ($dados->total ?? 0); $offset += 500) {
            $r = $curl->request('GET', 'integracao/plug4market/pedidos', ['http_errors' => false, 'query' => array_merge($filtros, ['offset' => $offset, 'limit' => 500, 'ordem' => $ordem])]);
            $p = json_decode((string) $r->getBody());
            if ($r->getStatusCode() !== 200 || empty($p->data)) {
                break;
            }
            $registros = array_merge($registros, $p->data);
        }
        $nomes = ['P' => 'Aguardando', 'I' => 'Importado', 'E' => 'Com erro', 'G' => 'Descartado', 'C' => 'Cancelado'];
        $partes = [];
        if (isset($filtros['situacao'])) {
            $partes[] = 'Situação: ' . implode(', ', array_map(fn($s) => $nomes[$s] ?? $s, explode(',', $filtros['situacao'])));
        }
        if (isset($filtros['com_pendencia'])) { $partes[] = 'Só com pendência'; }
        if (isset($filtros['empresa'])) { $partes[] = 'Empresa: ' . $filtros['empresa']; }
        if (isset($filtros['canal'])) { $partes[] = 'Canal: ' . $filtros['canal']; }
        if (isset($filtros['data_inicial']) || isset($filtros['data_final'])) {
            $partes[] = 'Período: ' . (isset($filtros['data_inicial']) ? date('d/m/Y', strtotime($filtros['data_inicial'])) : '…') . ' a ' . (isset($filtros['data_final']) ? date('d/m/Y', strtotime($filtros['data_final'])) : '…');
        }
        if (isset($filtros['busca'])) { $partes[] = 'Busca: "' . $filtros['busca'] . '"'; }
        if (isset($filtros['avancado'])) { $partes[] = 'Filtro avançado: ' . mb_strimwidth($avancadoTexto !== '' ? $avancadoTexto : 'sim', 0, 400, '…'); }
        $descricao = $partes ? implode(' · ', $partes) : 'Todos os pedidos lidos do marketplace';
        $data = fn($v) => $v ? date('d/m/Y H:i', strtotime($v . ' UTC')) : '';
        $sax = fn($p) => $p->pedido_id ? ($p->pedido_id . ' · ' . $p->pedido_situacao_nome) : '';
        $exportacao = new \App\Libraries\Exportacao($curl);
        $arquivo = 'pedidos-xkey-marketplace-' . date('Ymd-Hi');
        if ($formato === 'pdf') {
            $cols = [
                ['titulo' => 'Data', 'largura' => '10%'], ['titulo' => 'Pedido', 'largura' => '10%'], ['titulo' => 'Canal', 'largura' => '11%'],
                ['titulo' => 'Cliente', 'largura' => '19%'], ['titulo' => 'Total', 'largura' => '8%', 'classe' => 'num'], ['titulo' => 'Situação', 'largura' => '9%'],
                ['titulo' => 'No Maestria ERP', 'largura' => '11%'], ['titulo' => 'Pendência', 'largura' => '22%'],
            ];
            $linhas = array_map(fn($p) => [
                $data($p->data_pedido), $p->numero, $p->canal_nome, $p->cliente_nome . ($p->cliente_documento ? ' · ' . $p->cliente_documento : ''),
                number_format((float) $p->valor_total, 2, ',', '.'), $p->situacao_nome, $sax($p) ?: '—', $p->pendencia ?: '—',
            ], $registros);
            return $exportacao->pdf($arquivo, 'Pedidos do MaestriaTech Marketplace', $cols, $linhas, $descricao, 'landscape');
        }
        if ($colunas !== '') {
            $linhasGrid = $exportacao->linhasDasColunas('plug4market_pedidos', explode(',', $colunas), $registros, $colunasTexto, [
                'pedido_mkt' => fn($c) => [['Pedido', fn($p) => (string) $p->numero, true], ['Situação no marketplace', fn($p) => (string) $p->status_marketplace_nome, false]],
                'cliente_mkt' => fn($c) => [['Cliente', fn($p) => (string) $p->cliente_nome, false], ['CPF/CNPJ', fn($p) => (string) $p->cliente_documento, true]],
                'situacao_mkt' => fn($c) => [['Situação', fn($p) => (string) $p->situacao_nome, false], ['Pendência', fn($p) => (string) $p->pendencia, false]],
                'pedido_sax' => fn($c) => [['Pedido no Maestria ERP', fn($p) => $p->pedido_id ? (int) $p->pedido_id : '', false], ['Situação no Maestria ERP', fn($p) => (string) $p->pedido_situacao_nome, false]],
                'datahora' => fn($c) => [[$c->rotulo, fn($p) => $data($p->{$c->dado} ?? ''), false]],
            ]);
            if ($linhasGrid) {
                return $formato === 'csv' ? $exportacao->csv($arquivo, $linhasGrid) : $exportacao->xlsx($arquivo, 'Pedidos do MaestriaTech Marketplace', $linhasGrid, $descricao, $colunasTexto);
            }
        }
        $linhas = [['Data', 'Pedido', 'Situação no marketplace', 'Canal', 'Pedido no canal', 'Cliente', 'CPF/CNPJ', 'Total', 'Situação', 'Pendência', 'Tentativas', 'Pedido no Maestria ERP', 'Situação no Maestria ERP', 'Empresa']];
        foreach ($registros as $p) {
            $linhas[] = [$data($p->data_pedido), $p->numero, $p->status_marketplace_nome, $p->canal_nome, $p->pedido_canal, $p->cliente_nome, $p->cliente_documento, (float) $p->valor_total,
                $p->situacao_nome, $p->pendencia, $p->tentativas, $p->pedido_id, $p->pedido_situacao_nome, $p->empresa];
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, 'Pedidos do MaestriaTech Marketplace', $linhas, $descricao);
    }
}
