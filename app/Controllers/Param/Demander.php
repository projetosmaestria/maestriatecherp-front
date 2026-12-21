<?php

namespace App\Controllers\Param;

use App\Controllers\BaseController;

/**
 * Integrações > Demander (portal B2B de força de vendas).
 *
 * - param/integracoes/demander[/empresa]: configuração da empresa (acesso, quem processa — Maestria ERP × SAX desktop, regras dos
 *   pedidos e orçamentos importados, tipos de pedido × status, observações, faturamento por empresa) e o log das chamadas.
 * - param/integracoes/demander/pedidos: pedidos lidos da Demander (listagem no padrão: filtros, colunas, filtro avançado,
 *   exportação, prévia e Mais ações — abrir o pedido no Maestria ERP, reprocessar, descartar).
 * Permissões: 1014 - Parâmetros das integrações (.01 consultar, .03 alterar, .06 testar) ou 315 na transição;
 * 433.94 Sincronizar Pedidos Demander (sincronizar, reprocessar e descartar). A API confere de novo.
 */
class Demander extends BaseController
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
            'pagetitle' => 'Demander',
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

    /** GET param/integracoes/demander[/empresa] */
    public function index($empresa = null)
    {
        if (!self::algumaPermissao(['1014.01', '315.01'])) {
            return sem_permissao('1014.01', 'modulos');
        }
        $this->context['pagetitle'] = 'Demander';
        $this->context['empresa'] = $empresa !== null && ctype_digit((string) $empresa) ? (int) $empresa : null;
        $this->context['bloqueio_alterar'] = self::bloqueioAlguma(['1014.03', '315.03']);
        $this->context['bloqueio_testar'] = self::bloqueioAlguma(['1014.06', '315.03']);
        $this->context['bloqueio_sincronizar'] = bloqueio_permissao('433.94');
        $this->scripts_m[] = '/dist/js/param/integracoes/demander.js';
        return $this->tela('param/integracoes/demander');
    }

    /** GET param/integracoes/demander/pedidos */
    public function pedidos()
    {
        if (!self::algumaPermissao(['1014.01', '315.01'])) {
            return sem_permissao('1014.01', 'modulos');
        }
        $this->context['pagetitle'] = 'Pedidos da Demander';
        $this->context['bloqueio_sincronizar'] = bloqueio_permissao('433.94');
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
        $this->scripts_m[] = '/dist/js/param/integracoes/demander_pedidos.js';
        return $this->tela('param/integracoes/demander_pedidos');
    }

    /**
     * GET param/integracoes/demander/pedidos/exportar/{xlsx|csv|pdf}?busca=&situacao=&com_pendencia=&empresa=&data_inicial=&data_final=&avancado=&avancado_texto=&colunas=&ordem=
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
            'situacao' => preg_match('/^[A-Z_,]{1,80}$/', $g('situacao')) ? $g('situacao') : '',
            'com_pendencia' => $g('com_pendencia') === '1' ? '1' : '',
            'faturamento' => preg_match('/^[A-Z_,]{1,80}$/', $g('faturamento')) ? $g('faturamento') : '',
            'origem' => in_array($g('origem'), ['LEITURA', 'PRONTA_ENTREGA'], true) ? $g('origem') : '',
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
        $resposta = $curl->request('GET', 'integracao/demander/pedidos', ['http_errors' => false, 'query' => array_merge($filtros, ['offset' => 0, 'limit' => 500, 'ordem' => $ordem])]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody('O filtro avançado não é válido: ' . ($dados->message ?? '') . ' Volte e revise o filtro.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação dos pedidos agora. Volte e tente novamente.');
        }
        $registros = $dados->data;
        for ($offset = 500; $offset < (int) ($dados->total ?? 0); $offset += 500) {
            $r = $curl->request('GET', 'integracao/demander/pedidos', ['http_errors' => false, 'query' => array_merge($filtros, ['offset' => $offset, 'limit' => 500, 'ordem' => $ordem])]);
            $p = json_decode((string) $r->getBody());
            if ($r->getStatusCode() !== 200 || empty($p->data)) {
                break;
            }
            $registros = array_merge($registros, $p->data);
        }
        $nomes = ['AGUARDANDO' => 'Aguardando', 'IMPORTADO' => 'Importado', 'COM_ERRO' => 'Com erro', 'DESCARTADO' => 'Descartado', 'CANCELADO' => 'Cancelado'];
        $partes = [];
        if (isset($filtros['situacao'])) {
            $partes[] = 'Situação: ' . implode(', ', array_map(fn($s) => $nomes[$s] ?? $s, explode(',', $filtros['situacao'])));
        }
        if (isset($filtros['com_pendencia'])) { $partes[] = 'Só com pendência'; }
        if (isset($filtros['faturamento'])) {
            $fat = ['NAO_FATURADO' => 'Não faturado pela integração', 'FATURADO' => 'Faturado', 'TRANSMITIDO' => 'Transmitido', 'TRANSMISSAO_PENDENTE' => 'Transmissão pendente',
                'ERRO_FATURAMENTO' => 'Erro no faturamento', 'ERRO_TRANSMISSAO' => 'Erro na transmissão'];
            $partes[] = 'Faturamento: ' . implode(', ', array_map(fn($s) => $fat[$s] ?? $s, explode(',', $filtros['faturamento'])));
        }
        if (isset($filtros['origem'])) { $partes[] = 'Origem: ' . ($filtros['origem'] === 'PRONTA_ENTREGA' ? 'enviados pela Demander (pronta entrega)' : 'leitura da Demander'); }
        if (isset($filtros['empresa'])) { $partes[] = 'Empresa: ' . $filtros['empresa']; }
        if (isset($filtros['data_inicial']) || isset($filtros['data_final'])) {
            $partes[] = 'Período: ' . (isset($filtros['data_inicial']) ? date('d/m/Y', strtotime($filtros['data_inicial'])) : '…') . ' a ' . (isset($filtros['data_final']) ? date('d/m/Y', strtotime($filtros['data_final'])) : '…');
        }
        if (isset($filtros['busca'])) { $partes[] = 'Busca: "' . $filtros['busca'] . '"'; }
        if (isset($filtros['avancado'])) { $partes[] = 'Filtro avançado: ' . mb_strimwidth($avancadoTexto !== '' ? $avancadoTexto : 'sim', 0, 400, '…'); }
        $descricao = $partes ? implode(' · ', $partes) : 'Todos os pedidos lidos ou recebidos da Demander';
        // A Demander manda as datas no horário de Brasília (sem conversão de fuso)
        $data = fn($v) => $v ? date('d/m/Y H:i', strtotime($v)) : '';
        $sax = fn($p) => $p->pedido_id ? ($p->pedido_id . ' · ' . $p->pedido_situacao_nome) : '';
        $nota = fn($p) => !empty($p->nota_id) ? (($p->nota_serie ?? '') !== '' ? $p->nota_serie . '-' : '') . ($p->nota_numero ?: $p->nota_id) : '';
        $fatura = fn($p) => !empty($p->faturamento) ? $p->faturamento_nome . ($nota($p) !== '' ? ' · nota ' . $nota($p) : '') : '';
        $exportacao = new \App\Libraries\Exportacao($curl);
        $arquivo = 'pedidos-demander-' . date('Ymd-Hi');
        if ($formato === 'pdf') {
            $cols = [
                ['titulo' => 'Data', 'largura' => '10%'], ['titulo' => 'Pedido', 'largura' => '7%'], ['titulo' => 'Cliente', 'largura' => '18%'],
                ['titulo' => 'Vendedor', 'largura' => '10%'], ['titulo' => 'Total', 'largura' => '8%', 'classe' => 'num'], ['titulo' => 'Situação', 'largura' => '8%'],
                ['titulo' => 'No Maestria ERP', 'largura' => '10%'], ['titulo' => 'Faturamento', 'largura' => '12%'], ['titulo' => 'Pendência', 'largura' => '17%'],
            ];
            $linhas = array_map(fn($p) => [
                $data($p->data_pedido), $p->numero . (($p->origem ?? '') === 'PRONTA_ENTREGA' ? ' (pronta entrega)' : ''), $p->cliente_nome . ($p->cliente_documento ? ' · ' . $p->cliente_documento : ''), $p->vendedor_nome,
                number_format((float) $p->valor_total, 2, ',', '.'), $p->situacao_nome, $sax($p) ?: '—', $fatura($p) ?: '—', $p->pendencia ?: '—',
            ], $registros);
            return $exportacao->pdf($arquivo, 'Pedidos da Demander', $cols, $linhas, $descricao, 'landscape');
        }
        if ($colunas !== '') {
            $linhasGrid = $exportacao->linhasDasColunas('demander_pedidos', explode(',', $colunas), $registros, $colunasTexto, [
                'pedido_demander' => fn($c) => [['Pedido da Demander', fn($p) => (string) $p->numero, true], ['Status na Demander', fn($p) => $p->status_demander === null ? '' : (string) $p->status_demander, false]],
                'cliente_demander' => fn($c) => [['Cliente', fn($p) => (string) $p->cliente_nome, false], ['CPF/CNPJ', fn($p) => (string) $p->cliente_documento, true]],
                'situacao_demander' => fn($c) => [['Situação', fn($p) => (string) $p->situacao_nome, false], ['Pendência', fn($p) => (string) $p->pendencia, false]],
                'pedido_sax' => fn($c) => [['Pedido no Maestria ERP', fn($p) => $p->pedido_id ? (int) $p->pedido_id : '', false], ['Situação no Maestria ERP', fn($p) => (string) $p->pedido_situacao_nome, false]],
                'datahora' => fn($c) => [[$c->rotulo, fn($p) => $data($p->{$c->dado} ?? ''), false]],
                'faturamento_demander' => fn($c) => [['Faturamento', fn($p) => (string) ($p->faturamento_nome ?? ''), false], ['Nota fiscal', fn($p) => $nota($p), true],
                    ['Mensagem do faturamento', fn($p) => (string) ($p->faturamento_mensagem ?? ''), false]],
            ]);
            if ($linhasGrid) {
                return $formato === 'csv' ? $exportacao->csv($arquivo, $linhasGrid) : $exportacao->xlsx($arquivo, 'Pedidos da Demander', $linhasGrid, $descricao, $colunasTexto);
            }
        }
        $linhas = [['Data', 'Pedido da Demander', 'Status na Demander', 'Cliente', 'CPF/CNPJ', 'Vendedor', 'Total', 'Situação', 'Pendência', 'Tentativas', 'Pedido no Maestria ERP', 'Situação no Maestria ERP', 'Faturamento', 'Nota fiscal', 'Faturado em', 'Mensagem do faturamento', 'Origem', 'Empresa']];
        foreach ($registros as $p) {
            $linhas[] = [$data($p->data_pedido), $p->numero, $p->status_demander, $p->cliente_nome, $p->cliente_documento, $p->vendedor_nome, (float) $p->valor_total,
                $p->situacao_nome, $p->pendencia, $p->tentativas, $p->pedido_id, $p->pedido_situacao_nome,
                $p->faturamento_nome ?? '', $nota($p), $data($p->data_faturamento ?? ''), $p->faturamento_mensagem ?? '', $p->origem_nome ?? '', $p->empresa];
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, 'Pedidos da Demander', $linhas, $descricao);
    }

    private function tela(string $view)
    {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
