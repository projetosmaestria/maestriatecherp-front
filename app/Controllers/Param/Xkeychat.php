<?php

namespace App\Controllers\Param;

use App\Controllers\BaseController;

/**
 * Integrações > MaestriaTech Chat (WhatsApp oficial da MaestriaTech).
 *
 * - param/integracoes/xkeychat[/empresa]: configuração da empresa (acesso, canal, nome do contato, webhook) e a
 *   cobrança automática pelo Maestria ERP (regras de parametros_cobranca_automatica).
 * - param/integracoes/xkeychat/envios: fila e histórico dos envios (listagem no padrão: colunas, filtro avançado,
 *   exportação, reenviar e cancelar).
 * Permissão 1032 - MaestriaTech Chat (.01 consultar envios, .02 configurar, .03 enviar, .04 reenviar/cancelar, .05 relatórios,
 * .06 cobrança automática); a configuração também abre com 1014 - Parâmetros das integrações ou 315. A API confere de novo.
 */
class Xkeychat extends BaseController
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
            'pagetitle' => 'MaestriaTech Chat',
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

    /** GET param/integracoes/xkeychat[/empresa] */
    public function index($empresa = null)
    {
        if (!self::algumaPermissao(['1032.01', '1032.02', '1014.01', '315.01'])) {
            return sem_permissao('1032.01', 'modulos');
        }
        $this->context['pagetitle'] = 'MaestriaTech Chat';
        $this->context['empresa'] = $empresa !== null && ctype_digit((string) $empresa) ? (int) $empresa : null;
        $this->context['bloqueio_alterar'] = self::bloqueioAlguma(['1032.02', '1014.03', '315.03']);
        $this->context['bloqueio_cobranca'] = bloqueio_permissao('1032.06');
        $this->context['bloqueio_envios'] = bloqueio_permissao('1032.01');
        $this->scripts_m[] = '/dist/js/param/integracoes/xkeychat.js';
        return $this->tela('param/integracoes/xkeychat');
    }

    /** GET param/integracoes/xkeychat/envios */
    public function envios()
    {
        if ($negado = sem_permissao('1032.01', 'modulos')) {
            return $negado;
        }
        $this->context['pagetitle'] = 'Envios do MaestriaTech Chat';
        $this->context['bloqueio_reenviar'] = bloqueio_permissao('1032.04');
        $this->context['bloqueio_relatorios'] = bloqueio_permissao('1032.05');
        $this->context['bloqueio_enviar'] = bloqueio_permissao('1032.03');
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
        $this->scripts_m[] = '/dist/js/param/integracoes/xkeychat_envios.js';
        return $this->tela('param/integracoes/xkeychat_envios');
    }

    /**
     * GET param/integracoes/xkeychat/envios/exportar/{xlsx|csv|pdf}?busca=&situacao=&origem=&empresa=&data_inicial=&data_final=&avancado=&avancado_texto=&colunas=&ordem=
     * Todos os envios dos filtros atuais; XLSX e CSV com as colunas e a ordem da grid do usuário (o PDF mantém o layout).
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw \CodeIgniter\Exceptions\PageNotFoundException::forPageNotFound();
        }
        if ($negado = sem_permissao('1032.05', 'modulos')) {
            return $negado;
        }
        $g = fn($k) => trim((string) $this->request->getGet($k));
        $filtros = [
            'busca' => $g('busca'),
            'situacao' => preg_match('/^[A-Z,]{1,120}$/', $g('situacao')) ? $g('situacao') : '',
            'origem' => preg_match('/^[a-z_,]{1,200}$/', $g('origem')) ? $g('origem') : '',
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
        $resposta = $curl->request('GET', 'xkeychat/envios', ['http_errors' => false, 'query' => array_merge($filtros, ['offset' => 0, 'limit' => 500, 'ordem' => $ordem])]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody('O filtro avançado não é válido: ' . ($dados->message ?? '') . ' Volte e revise o filtro.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação dos envios agora. Volte e tente novamente.');
        }
        $registros = $dados->data;
        for ($offset = 500; $offset < (int) ($dados->total ?? 0); $offset += 500) {
            $r = $curl->request('GET', 'xkeychat/envios', ['http_errors' => false, 'query' => array_merge($filtros, ['offset' => $offset, 'limit' => 500, 'ordem' => $ordem])]);
            $p = json_decode((string) $r->getBody());
            if ($r->getStatusCode() !== 200 || empty($p->data)) {
                break;
            }
            $registros = array_merge($registros, $p->data);
        }
        $partes = [];
        if (isset($filtros['situacao'])) { $partes[] = 'Situação: ' . $filtros['situacao']; }
        if (isset($filtros['origem'])) { $partes[] = 'Origem: ' . $filtros['origem']; }
        if (isset($filtros['empresa'])) { $partes[] = 'Empresa: ' . $filtros['empresa']; }
        if (isset($filtros['data_inicial']) || isset($filtros['data_final'])) {
            $partes[] = 'Período: ' . (isset($filtros['data_inicial']) ? date('d/m/Y', strtotime($filtros['data_inicial'])) : '…') . ' a ' . (isset($filtros['data_final']) ? date('d/m/Y', strtotime($filtros['data_final'])) : '…');
        }
        if (isset($filtros['busca'])) { $partes[] = 'Busca: "' . $filtros['busca'] . '"'; }
        if (isset($filtros['avancado'])) { $partes[] = 'Filtro avançado: ' . mb_strimwidth($avancadoTexto !== '' ? $avancadoTexto : 'sim', 0, 400, '…'); }
        $descricao = $partes ? implode(' · ', $partes) : 'Todos os envios';
        $data = fn($v) => $v ? date('d/m/Y H:i', strtotime($v)) : '';
        $fone = fn($t) => preg_match('/^55(\d{2})(\d{4,5})(\d{4})$/', (string) $t, $m) ? "($m[1]) $m[2]-$m[3]" : (string) $t;
        $exportacao = new \App\Libraries\Exportacao($curl);
        $arquivo = 'envios-xkeychat-' . date('Ymd-Hi');
        if ($formato === 'pdf') {
            $cols = [
                ['titulo' => 'Data', 'largura' => '11%'], ['titulo' => 'Destinatário', 'largura' => '20%'], ['titulo' => 'Origem', 'largura' => '13%'],
                ['titulo' => 'Mensagem', 'largura' => '34%'], ['titulo' => 'Situação', 'largura' => '10%'], ['titulo' => 'Motivo', 'largura' => '12%'],
            ];
            $linhas = array_map(fn($e) => [
                $data($e->data_cadastro), $e->destinatario . ' · ' . $fone($e->telefone), $e->origem_nome, mb_strimwidth((string) $e->resumo, 0, 160, '…'), $e->situacao_nome, $e->erro ?: '—',
            ], $registros);
            return $exportacao->pdf($arquivo, 'Envios do MaestriaTech Chat', $cols, $linhas, $descricao, 'landscape');
        }
        if ($colunas !== '') {
            $linhasGrid = $exportacao->linhasDasColunas('xkeychat_envios', explode(',', $colunas), $registros, $colunasTexto, [
                'destinatario' => fn($c) => [['Destinatário', fn($e) => (string) $e->destinatario, false], ['Telefone', fn($e) => $fone($e->telefone), true]],
                'mensagem' => fn($c) => [['Mensagem', fn($e) => (string) $e->resumo, false]],
                'situacao_envio' => fn($c) => [['Situação', fn($e) => (string) $e->situacao_nome, false]],
                'datahora' => fn($c) => [[$c->rotulo, fn($e) => $data($e->{$c->dado} ?? ''), false]],
            ]);
            if ($linhasGrid) {
                return $formato === 'csv' ? $exportacao->csv($arquivo, $linhasGrid) : $exportacao->xlsx($arquivo, 'Envios do MaestriaTech Chat', $linhasGrid, $descricao, $colunasTexto);
            }
        }
        $linhas = [['Código', 'Data', 'Destinatário', 'Telefone', 'Origem', 'Documento', 'Mensagem', 'Anexo', 'Situação', 'Tentativas', 'Enviada em', 'Motivo da falha', 'Atendimento', 'Empresa']];
        foreach ($registros as $e) {
            $linhas[] = [$e->id, $data($e->data_cadastro), $e->destinatario, $fone($e->telefone), $e->origem_nome, $e->documento, $e->resumo, $e->arquivo_nome, $e->situacao_nome,
                $e->tentativas, $data($e->data_envio), $e->erro, $e->finalizacao ?? '', $e->empresa];
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, 'Envios do MaestriaTech Chat', $linhas, $descricao);
    }

    private function tela(string $view)
    {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
