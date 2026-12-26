<?php

namespace App\Controllers\Param;

use App\Controllers\BaseController;

/**
 * Integrações > Magento 2 (Adobe Commerce / Magento Open Source).
 *
 * - param/integracoes/magento2[/empresa]: configuração da empresa (conexão, trava Maestria ERP × desktop, pedidos, de-para dos
 *   métodos de pagamento, estoque, preço e situação de volta para a loja), a fila de envio à loja e o log das chamadas.
 * - param/integracoes/magento2/pedidos: pedidos lidos da loja (listagem no padrão: filtros, colunas, filtro avançado,
 *   exportação, prévia e Mais ações — abrir o pedido no Maestria ERP, reprocessar, descartar pendência).
 * Permissões: 1014 - Parâmetros das integrações (.01 consultar, .03 alterar, .06 testar) ou 315 na transição;
 * 433.68 Sincronizar Dados Magento2 (enviar/reenviar a fila), 433.69 Sincronizar Pedidos Magento2 (sincronizar e reprocessar)
 * e 433.70 Excluir Pendências Magento2. A API confere de novo.
 */
class Magento2 extends BaseController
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
            'pagetitle' => 'Magento 2',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url', 'Curl']);
    }

    private static function algumaPermissao(array $codigos): bool
    {
        foreach ($codigos as $codigo) {
            if (has_permission($codigo)) {
                return true;
            }
        }
        return false;
    }

    private static function bloqueioAlguma(array $codigos, string $atributo = 'data-sem-permissao'): string
    {
        return self::algumaPermissao($codigos) ? '' : bloqueio_permissao($codigos[0], $atributo);
    }

    /** GET param/integracoes/magento2[/empresa] */
    public function index($empresa = null)
    {
        if (!self::algumaPermissao(['1014.01', '315.01'])) {
            return sem_permissao('1014.01', 'modulos');
        }
        $this->context['pagetitle'] = 'Magento 2';
        $this->context['empresa'] = $empresa !== null && ctype_digit((string) $empresa) ? (int) $empresa : null;
        $this->context['bloqueio_alterar'] = self::bloqueioAlguma(['1014.03', '315.03']);
        // Lojas (sites): a 490 do desktop também vale, mas não está na árvore de permissões; o aviso indica a 1014
        $this->context['bloqueio_loja_nova'] = self::bloqueioAlguma(['1014.03', '315.03', '490.02']);
        $this->context['bloqueio_loja_alterar'] = self::bloqueioAlguma(['1014.03', '315.03', '490.03'], 'data-aviso-loja-alterar');
        $this->context['bloqueio_loja_excluir'] = self::bloqueioAlguma(['1014.03', '315.03', '490.04'], 'data-aviso-loja-excluir');
        $this->context['bloqueio_testar'] = self::bloqueioAlguma(['1014.06', '315.03']);
        $this->context['bloqueio_sincronizar'] = bloqueio_permissao('433.69');
        $this->context['bloqueio_dados'] = bloqueio_permissao('433.68');
        $this->context['bloqueio_excluir'] = bloqueio_permissao('433.70');
        $this->scripts_m[] = '/dist/js/param/integracoes/magento2.js';
        return $this->tela('param/integracoes/magento2');
    }

    /** GET param/integracoes/magento2/pedidos */
    public function pedidos()
    {
        if (!self::algumaPermissao(['1014.01', '315.01'])) {
            return sem_permissao('1014.01', 'modulos');
        }
        $this->context['pagetitle'] = 'Pedidos do Magento 2';
        $this->context['bloqueio_sincronizar'] = bloqueio_permissao('433.69');
        $this->context['bloqueio_descartar'] = bloqueio_permissao('433.70');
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
        $this->scripts_m[] = '/dist/js/param/integracoes/magento2_pedidos.js';
        return $this->tela('param/integracoes/magento2_pedidos');
    }

    /**
     * GET param/integracoes/magento2/pedidos/exportar/{xlsx|csv|pdf}?busca=&situacao=&com_pendencia=&empresa=&data_inicial=&data_final=&avancado=&avancado_texto=&colunas=&ordem=
     * Todos os pedidos dos filtros atuais; XLSX e CSV com as colunas e a ordem da grid do usuário (o PDF mantém o layout).
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw \CodeIgniter\Exceptions\PageNotFoundException::forPageNotFound();
        }
        if (!self::algumaPermissao(['1014.01', '315.01'])) {
            return sem_permissao('1014.01', 'modulos');
        }
        $g = fn($k) => trim((string) $this->request->getGet($k));
        $filtros = [
            'busca' => $g('busca'),
            'situacao' => preg_match('/^[PIEGC,]{1,20}$/', $g('situacao')) ? $g('situacao') : '',
            'com_pendencia' => $g('com_pendencia') === '1' ? '1' : '',
            'empresa' => ctype_digit($g('empresa')) ? $g('empresa') : '',
            'data_inicial' => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g('data_inicial')) ? $g('data_inicial') : '',
            'data_final' => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g('data_final')) ? $g('data_final') : '',
            'avancado' => $g('avancado'),
        ];
        $filtros = array_filter($filtros, fn($v) => $v !== '');
        $avancadoTexto = $g('avancado_texto');
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = (string) $this->request->getGet('ordem');
        $curl = \Config\Services::curlrequest(curl_opts());
        $resposta = $curl->request('GET', 'integracao/magento2/pedidos', ['http_errors' => false, 'query' => array_merge($filtros, ['offset' => 0, 'limit' => 500, 'ordem' => $ordem])]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody('O filtro avançado não é válido: ' . ($dados->message ?? '') . ' Volte e revise o filtro.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação dos pedidos agora. Volte e tente novamente.');
        }
        $registros = $dados->data;
        for ($offset = 500; $offset < (int) ($dados->total ?? 0); $offset += 500) {
            $r = $curl->request('GET', 'integracao/magento2/pedidos', ['http_errors' => false, 'query' => array_merge($filtros, ['offset' => $offset, 'limit' => 500, 'ordem' => $ordem])]);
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
        if (isset($filtros['data_inicial']) || isset($filtros['data_final'])) {
            $partes[] = 'Período: ' . (isset($filtros['data_inicial']) ? date('d/m/Y', strtotime($filtros['data_inicial'])) : '…') . ' a ' . (isset($filtros['data_final']) ? date('d/m/Y', strtotime($filtros['data_final'])) : '…');
        }
        if (isset($filtros['busca'])) { $partes[] = 'Busca: "' . $filtros['busca'] . '"'; }
        if (isset($filtros['avancado'])) { $partes[] = 'Filtro avançado: ' . mb_strimwidth($avancadoTexto !== '' ? $avancadoTexto : 'sim', 0, 400, '…'); }
        $descricao = $partes ? implode(' · ', $partes) : 'Todos os pedidos lidos da loja';
        $data = fn($v) => $v ? date('d/m/Y H:i', strtotime($v . ' UTC')) : '';
        $sax = fn($p) => $p->pedido_id ? ($p->pedido_id . ' · ' . $p->pedido_situacao_nome) : '';
        $exportacao = new \App\Libraries\Exportacao($curl);
        $arquivo = 'pedidos-magento2-' . date('Ymd-Hi');
        if ($formato === 'pdf') {
            $cols = [
                ['titulo' => 'Data', 'largura' => '11%'], ['titulo' => 'Pedido da loja', 'largura' => '11%'], ['titulo' => 'Cliente', 'largura' => '20%'],
                ['titulo' => 'Total', 'largura' => '9%', 'classe' => 'num'], ['titulo' => 'Situação', 'largura' => '9%'], ['titulo' => 'No Maestria ERP', 'largura' => '12%'],
                ['titulo' => 'Pendência', 'largura' => '28%'],
            ];
            $linhas = array_map(fn($p) => [
                $data($p->data_pedido), $p->increment_id, $p->cliente_nome . ($p->cliente_documento ? ' · ' . $p->cliente_documento : ''),
                number_format((float) $p->valor_total, 2, ',', '.'), $p->situacao_nome, $sax($p) ?: '—', $p->pendencia ?: '—',
            ], $registros);
            return $exportacao->pdf($arquivo, 'Pedidos do Magento 2', $cols, $linhas, $descricao, 'landscape');
        }
        if ($colunas !== '') {
            $linhasGrid = $exportacao->linhasDasColunas('magento2_pedidos', explode(',', $colunas), $registros, $colunasTexto, [
                'pedido_loja' => fn($c) => [['Pedido da loja', fn($p) => (string) $p->increment_id, true], ['Status na loja', fn($p) => (string) $p->status_magento, false]],
                'cliente_m2' => fn($c) => [['Cliente', fn($p) => (string) $p->cliente_nome, false], ['CPF/CNPJ', fn($p) => (string) $p->cliente_documento, true]],
                'situacao_m2' => fn($c) => [['Situação', fn($p) => (string) $p->situacao_nome, false], ['Pendência', fn($p) => (string) $p->pendencia, false]],
                'pedido_sax' => fn($c) => [['Pedido no Maestria ERP', fn($p) => $p->pedido_id ? (int) $p->pedido_id : '', false], ['Situação no Maestria ERP', fn($p) => (string) $p->pedido_situacao_nome, false]],
                'datahora' => fn($c) => [[$c->rotulo, fn($p) => $data($p->{$c->dado} ?? ''), false]],
            ]);
            if ($linhasGrid) {
                return $formato === 'csv' ? $exportacao->csv($arquivo, $linhasGrid) : $exportacao->xlsx($arquivo, 'Pedidos do Magento 2', $linhasGrid, $descricao, $colunasTexto);
            }
        }
        $linhas = [['Data', 'Pedido da loja', 'Status na loja', 'Cliente', 'CPF/CNPJ', 'Total', 'Pagamento', 'Situação', 'Pendência', 'Tentativas', 'Pedido no Maestria ERP', 'Situação no Maestria ERP', 'Empresa']];
        foreach ($registros as $p) {
            $linhas[] = [$data($p->data_pedido), $p->increment_id, $p->status_magento, $p->cliente_nome, $p->cliente_documento, (float) $p->valor_total, $p->metodo_pagamento,
                $p->situacao_nome, $p->pendencia, $p->tentativas, $p->pedido_id, $p->pedido_situacao_nome, $p->empresa];
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, 'Pedidos do Magento 2', $linhas, $descricao);
    }

    private function tela(string $view)
    {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
