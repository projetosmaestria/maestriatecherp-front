<?php

namespace App\Controllers\Param;

use App\Controllers\BaseController;

/**
 * Integrações > Mercos (força de vendas, app.mercos.com).
 *
 * param/integracoes/mercos[/empresa]: os parâmetros da integração da empresa, os mesmos da tela "Integração MERCOS" do
 * SAX desktop (acesso com ApplicationToken e CompanyToken, quem processa, produtos, estoque, tabelas de preço, clientes e
 * financeiro, pedidos e status por tipo de pedido). Os vínculos de cada cadastro (códigos na Mercos) ficam no
 * "Mais ações > Mercos" de Clientes, Fornecedores, Produtos, Formas de pagamento, Tipos de recebimento, Status e Tipos
 * de pedido (helpers/mercos_vinculo.js).
 * param/integracoes/mercos/pedidos: pedidos lidos da Mercos (listagem no padrão: filtros, colunas, filtro avançado,
 * exportação, prévia e Mais ações — abrir o pedido no Maestria ERP, reprocessar, descartar pendência) e "Sincronizar pedidos".
 * Permissões: 1014 - Parâmetros das integrações (.01 consultar, .03 alterar, .06 testar) ou 315 na transição;
 * 433.13 Sincronizar Pedidos Mercos (sincronizar e reprocessar) e 433.14 Excluir Pendências Mercos. A API confere de novo.
 */
class Mercos extends BaseController
{
    protected $context = [];

    private static function algumaPermissao(array $codigos): bool
    {
        foreach ($codigos as $codigo) {
            if (has_permission($codigo)) {
                return true;
            }
        }
        return false;
    }

    private static function bloqueioAlguma(array $codigos): string
    {
        return self::algumaPermissao($codigos) ? '' : bloqueio_permissao($codigos[0]);
    }

    /** GET param/integracoes/mercos[/empresa] */
    public function index($empresa = null)
    {
        helper(['url', 'Curl']);
        if (!self::algumaPermissao(['1014.01', '315.01'])) {
            return sem_permissao('1014.01', 'modulos');
        }
        $this->context = [
            'pagetitle' => 'Mercos',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'empresa' => $empresa !== null && ctype_digit((string) $empresa) ? (int) $empresa : null,
            'bloqueio_alterar' => self::bloqueioAlguma(['1014.03', '315.03']),
            'bloqueio_testar' => self::bloqueioAlguma(['1014.06', '315.03']),
            'bloqueio_enviar' => bloqueio_permissao('433.11'),
            'bloqueio_excluir' => bloqueio_permissao('433.14'),
            'bloqueio_titulos' => bloqueio_permissao('433.15'),
            'styles' => ['/plugins/toastr/toastr.min.css'],
            'scripts' => ['/plugins/toastr/toastr.min.js'],
            'scripts_m' => ['/dist/js/param/integracoes/mercos.js'],
        ];
        return view('param/integracoes/mercos', $this->context);
    }

    /** GET param/integracoes/mercos/pedidos */
    public function pedidos()
    {
        helper(['url', 'Curl']);
        if (!self::algumaPermissao(['1014.01', '315.01', '433.13'])) {
            return sem_permissao('1014.01', 'modulos');
        }
        $this->context = [
            'pagetitle' => 'Pedidos da Mercos',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'bloqueio_sincronizar' => bloqueio_permissao('433.13'),
            'bloqueio_descartar' => bloqueio_permissao('433.14'),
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
            'scripts_m' => ['/dist/js/param/integracoes/mercos_pedidos.js'],
        ];
        return view('param/integracoes/mercos_pedidos', $this->context);
    }

    /**
     * GET param/integracoes/mercos/pedidos/exportar/{xlsx|csv|pdf}?busca=&situacao=&destino=&com_pendencia=&empresa=&data_inicial=&data_final=&avancado=&avancado_texto=&colunas=&ordem=
     * Todos os pedidos dos filtros atuais; XLSX e CSV com as colunas e a ordem da grid do usuário (o PDF mantém o layout).
     */
    public function exportar($formato = 'xlsx')
    {
        helper(['url', 'Curl']);
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw \CodeIgniter\Exceptions\PageNotFoundException::forPageNotFound();
        }
        if (!self::algumaPermissao(['1014.01', '315.01', '433.13'])) {
            return sem_permissao('1014.01', 'modulos');
        }
        $g = fn($k) => trim((string) $this->request->getGet($k));
        $filtros = [
            'busca' => $g('busca'),
            'situacao' => preg_match('/^[A-Z_,]{1,80}$/', $g('situacao')) ? $g('situacao') : '',
            'destino' => preg_match('/^[A-Z,]{1,20}$/', $g('destino')) ? $g('destino') : '',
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
        $consulta = fn($offset) => $curl->request('GET', 'mercos/pedidos', ['http_errors' => false, 'query' => array_merge($filtros, ['offset' => $offset, 'limit' => 500, 'ordem' => $ordem])]);
        $resposta = $consulta(0);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody('O filtro avançado não é válido: ' . ($dados->message ?? '') . ' Volte e revise o filtro.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação dos pedidos agora. Volte e tente novamente.');
        }
        $registros = $dados->data;
        for ($offset = 500; $offset < (int) ($dados->total ?? 0); $offset += 500) {
            $r = $consulta($offset);
            $p = json_decode((string) $r->getBody());
            if ($r->getStatusCode() !== 200 || empty($p->data)) {
                break;
            }
            $registros = array_merge($registros, $p->data);
        }
        $nomes = ['AGUARDANDO' => 'Aguardando', 'IMPORTADO' => 'Importado', 'COM_ERRO' => 'Não importado', 'DESCARTADO' => 'Descartado', 'CANCELADO' => 'Cancelado'];
        $destinos = ['VENDA' => 'Pedido de venda', 'COMPRA' => 'Pedido de compra'];
        $partes = [];
        if (isset($filtros['situacao'])) {
            $partes[] = 'Situação: ' . implode(', ', array_map(fn($s) => $nomes[$s] ?? $s, explode(',', $filtros['situacao'])));
        }
        if (isset($filtros['destino'])) {
            $partes[] = 'Entrou como: ' . implode(', ', array_map(fn($s) => $destinos[$s] ?? $s, explode(',', $filtros['destino'])));
        }
        if (isset($filtros['com_pendencia'])) { $partes[] = 'Só com pendência'; }
        if (isset($filtros['empresa'])) { $partes[] = 'Empresa: ' . $filtros['empresa']; }
        if (isset($filtros['data_inicial']) || isset($filtros['data_final'])) {
            $partes[] = 'Emissão: ' . (isset($filtros['data_inicial']) ? date('d/m/Y', strtotime($filtros['data_inicial'])) : '…') . ' a ' . (isset($filtros['data_final']) ? date('d/m/Y', strtotime($filtros['data_final'])) : '…');
        }
        if (isset($filtros['busca'])) { $partes[] = 'Busca: "' . $filtros['busca'] . '"'; }
        if (isset($filtros['avancado'])) { $partes[] = 'Filtro avançado: ' . mb_strimwidth($avancadoTexto !== '' ? $avancadoTexto : 'sim', 0, 400, '…'); }
        $descricao = $partes ? implode(' · ', $partes) : 'Todos os pedidos lidos da Mercos';
        $data = fn($v) => $v ? date('d/m/Y', strtotime($v)) : '';
        $dataHora = fn($v) => $v ? date('d/m/Y H:i', strtotime($v)) : '';
        $sax = function ($p) {
            if ($p->pedido_id) { return 'Venda ' . $p->pedido_id . ' · ' . $p->pedido_situacao_nome; }
            if ($p->pedido_compra_id) { return 'Compra ' . $p->pedido_compra_id; }
            return '';
        };
        $exportacao = new \App\Libraries\Exportacao($curl);
        $arquivo = 'pedidos-mercos-' . date('Ymd-Hi');
        if ($formato === 'pdf') {
            $cols = [
                ['titulo' => 'Emissão', 'largura' => '9%'], ['titulo' => 'Pedido da Mercos', 'largura' => '10%'], ['titulo' => 'Cliente', 'largura' => '22%'],
                ['titulo' => 'Total', 'largura' => '9%', 'classe' => 'num'], ['titulo' => 'Situação', 'largura' => '11%'], ['titulo' => 'No Maestria ERP', 'largura' => '12%'],
                ['titulo' => 'Pendência', 'largura' => '27%'],
            ];
            $linhas = array_map(fn($p) => [
                $data($p->data_emissao), $p->numero . ' · ' . $p->status_mercos_nome, $p->cliente_nome . ($p->cliente_documento ? ' · ' . $p->cliente_documento : ''),
                number_format((float) $p->valor_total, 2, ',', '.'), $p->situacao_nome, $sax($p) ?: '—', $p->pendencia ?: '—',
            ], $registros);
            return $exportacao->pdf($arquivo, 'Pedidos da Mercos', $cols, $linhas, $descricao, 'landscape');
        }
        if ($colunas !== '') {
            $linhasGrid = $exportacao->linhasDasColunas('mercos_pedidos', explode(',', $colunas), $registros, $colunasTexto, [
                'pedido_mercos' => fn($c) => [['Pedido da Mercos', fn($p) => (string) $p->numero, true], ['Situação na Mercos', fn($p) => (string) $p->status_mercos_nome, false]],
                'cliente_mercos' => fn($c) => [['Cliente', fn($p) => (string) $p->cliente_nome, false], ['CPF/CNPJ', fn($p) => (string) $p->cliente_documento, true]],
                'situacao_mercos' => fn($c) => [['Situação', fn($p) => (string) $p->situacao_nome, false], ['Pendência', fn($p) => (string) $p->pendencia, false]],
                'pedido_sax_mercos' => fn($c) => [['Pedido no Maestria ERP', fn($p) => $p->pedido_id ? (int) $p->pedido_id : ($p->pedido_compra_id ? (int) $p->pedido_compra_id : ''), false],
                    ['Entrou como', fn($p) => $destinos[$p->destino] ?? '', false], ['Situação no Maestria ERP', fn($p) => (string) $p->pedido_situacao_nome, false]],
                'datahora' => fn($c) => [[$c->rotulo, fn($p) => $dataHora($p->{$c->dado} ?? ''), false]],
            ]);
            if ($linhasGrid) {
                return $formato === 'csv' ? $exportacao->csv($arquivo, $linhasGrid) : $exportacao->xlsx($arquivo, 'Pedidos da Mercos', $linhasGrid, $descricao, $colunasTexto);
            }
        }
        $linhas = [['Emissão', 'Pedido da Mercos', 'Situação na Mercos', 'Cliente', 'CPF/CNPJ', 'Total', 'Situação', 'Pendência', 'Tentativas', 'Entrou como', 'Pedido no Maestria ERP', 'Situação no Maestria ERP', 'Empresa']];
        foreach ($registros as $p) {
            $linhas[] = [$data($p->data_emissao), $p->numero, $p->status_mercos_nome, $p->cliente_nome, $p->cliente_documento, (float) $p->valor_total,
                $p->situacao_nome, $p->pendencia, $p->tentativas, $destinos[$p->destino] ?? '', $p->pedido_id ?: $p->pedido_compra_id, $p->pedido_situacao_nome, $p->empresa];
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, 'Pedidos da Mercos', $linhas, $descricao);
    }
}
