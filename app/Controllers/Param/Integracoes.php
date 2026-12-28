<?php

namespace App\Controllers\Param;

use App\Controllers\BaseController;

/**
 * Loja de integrações (Parâmetros e Configurações > Parâmetros > Loja de integrações) e telas do menu "Integrações".
 *
 * - Loja: catálogo da API (GET /integracoes/catalogo) por empresa liberada ao usuário; ativar/desativar só registra
 *   (integracao_empresa) e faz a integração aparecer no menu Integrações. Permissão 1013 (.01 consultar, .02 ativar).
 * - Integrações > Conciliadora: configuração da Conciliadora (antes, card da aba Integrações do Parâm. da Empresa).
 * - Integrações > Datafrete: cotação de frete (antes, menu Datafrete da tela Empresas do desktop). Mesmas permissões.
 * - Integrações > Qive: captura de notas (antes, menu Qive da tela Empresas do desktop). Mesmas permissões.
 *   Permissão 1014 (.01 consultar, .03 alterar, .06 testar) ou, na transição, 315 (.01 / .03).
 * - Menu "Integrações": itensMenu(), com cache na sessão (renovado ao ativar/desativar na loja e a cada 10 minutos).
 */
class Integracoes extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];

    private const CACHE_MENU = 'integracoes_menu';
    private const VALIDADE_MENU = 600;
    private const FALHA_MENU = 'integracoes_menu_falha';

    /** Chaves das integrações ativas, lidas uma vez por página (false = ainda não lidas; null = a API não informou). */
    private static $chavesAtivas = false;

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Integrações',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url', 'Curl']);
    }

    /** Alguma das permissões (a tela da Conciliadora aceita a 1014 ou, na transição, a 315). */
    private static function algumaPermissao(array $codigos): bool
    {
        foreach ($codigos as $codigo) {
            if (has_permission($codigo)) {
                return true;
            }
        }
        return false;
    }

    /** Atributo de bloqueio quando nenhuma das permissões foi liberada (avisa a primeira, a do Maestria ERP). */
    public static function bloqueioAlguma(array $codigos, string $atributo = 'data-sem-permissao'): string
    {
        return self::algumaPermissao($codigos) ? '' : bloqueio_permissao($codigos[0], $atributo);
    }

    /**
     * Itens do menu "Integrações": integrações refeitas no Maestria ERP e ativadas em alguma empresa liberada ao usuário.
     * Consulta leve da API (GET /integracoes/ativas), guardada na sessão por 10 minutos.
     * @return array<int, array{chave: string, nome: string, tela: string, icone: string, permissoes: string[], empresas: array}>
     */
    public static function itensMenu(): array
    {
        $sessao = session();
        if (!$sessao->get('token')) {
            return [];
        }
        $cache = $sessao->get(self::CACHE_MENU);
        if (is_array($cache) && isset($cache['em'], $cache['itens']) && time() - (int) $cache['em'] < self::VALIDADE_MENU) {
            return $cache['itens'];
        }
        $itens = [];
        try {
            helper('Curl');
            $opcoes = curl_opts();
            $opcoes['timeout'] = 8;
            $opcoes['http_errors'] = false;
            $resposta = \Config\Services::curlrequest($opcoes, null, null, false)->get('integracoes/ativas');
            $dados = json_decode((string) $resposta->getBody(), true);
            if ($resposta->getStatusCode() !== 200 || !is_array($dados) || !isset($dados['data'])) {
                // Falha (ou API sem a rota): não guarda, tenta de novo na próxima página
                return is_array($cache['itens'] ?? null) ? $cache['itens'] : [];
            }
            foreach ($dados['data'] as $i) {
                if (!preg_match('#^[a-z0-9_/-]+$#', (string) ($i['tela'] ?? ''))) {
                    continue;
                }
                $itens[] = [
                    'chave' => (string) $i['chave'],
                    'nome' => (string) $i['nome'],
                    'tela' => (string) $i['tela'],
                    'icone' => preg_match('/^fa-[a-z0-9-]+$/', (string) ($i['icone'] ?? '')) ? $i['icone'] : 'fa-plug',
                    'permissoes' => array_values(array_filter((array) ($i['permissoes'] ?? []), 'is_string')),
                    'empresas' => (array) ($i['empresas'] ?? []),
                ];
            }
        } catch (\Throwable $e) {
            log_message('error', 'Menu Integrações: ' . $e->getMessage());
            return [];
        }
        $chaves = isset($dados['chaves']) && is_array($dados['chaves']) ? array_values(array_filter($dados['chaves'], 'is_string')) : null;
        $empresas = isset($dados['empresas_chaves']) && is_array($dados['empresas_chaves']) ? $dados['empresas_chaves'] : null;
        $sessao->set(self::CACHE_MENU, ['em' => time(), 'itens' => $itens, 'chaves' => $chaves, 'empresas' => $empresas]);
        return $itens;
    }

    /**
     * A tela da integração aparece no menu (ex.: Vendas > Integrações > Notas Fiscais Qive)? Só com a integração ativa em
     * alguma empresa liberada ao usuário, inclusive as que ainda são ligadas no SAX desktop (Qive, Precode, Correios).
     * Sem a resposta da API (fora do ar ou versão sem "chaves"), a tela aparece: melhor sobrar que faltar.
     */
    public static function ativaNoMenu(string $chave): bool
    {
        if ($chave === '') {
            return true;
        }
        if (self::$chavesAtivas === false) {
            $sessao = session();
            // Falha recente: não consulta de novo por 1 minuto, para o menu não esperar a API em toda página
            if (time() - (int) $sessao->get(self::FALHA_MENU) >= 60) {
                self::itensMenu();
                if (!is_array($sessao->get(self::CACHE_MENU))) {
                    $sessao->set(self::FALHA_MENU, time());
                }
            }
            self::$chavesAtivas = $sessao->get(self::CACHE_MENU)['chaves'] ?? null;
        }
        return self::$chavesAtivas === null || in_array($chave, self::$chavesAtivas, true);
    }

    /**
     * Empresas liberadas ao usuário com a integração ligada, para ações que dependem da empresa do registro
     * (ex.: etiqueta dos Correios da nota). Sem a resposta da API, nenhuma.
     * @return int[]
     */
    public static function empresasCom(string $chave): array
    {
        self::ativaNoMenu($chave);
        return array_map('intval', (array) (session()->get(self::CACHE_MENU)['empresas'][$chave] ?? []));
    }

    /** Atributo de bloqueio do item do menu (sem nenhuma das permissões da tela). */
    public static function bloqueioItem(array $item): string
    {
        return $item['permissoes'] ? self::bloqueioAlguma($item['permissoes']) : '';
    }

    /** POST param/integracoes/menu/renovar — esquece o cache do menu (chamado pela loja depois de ativar/desativar). */
    public function renovarMenu()
    {
        session()->remove(self::CACHE_MENU);
        return $this->response->setJSON(['itens' => self::itensMenu()]);
    }

    /** Recursos feitos para empresas específicas (app/Config/Empresas.php): só leitura na loja. */
    private function recursosExclusivos(): array
    {
        $config = config('Empresas');
        $lista = [];
        foreach ($config->recursos as $chave => $prefixos) {
            $info = $config->descricoes[$chave] ?? ['nome' => ucfirst(str_replace('_', ' ', $chave)), 'descricao' => ''];
            $lista[] = ['chave' => $chave, 'nome' => $info['nome'], 'descricao' => $info['descricao'], 'liberado' => empresa_recurso($chave)];
        }
        return $lista;
    }

    /** Logos disponíveis em public/dist/img/integracoes (nome sem extensão => arquivo). */
    private function logos(): array
    {
        $logos = [];
        foreach (glob(FCPATH . 'dist/img/integracoes/*.{svg,png}', GLOB_BRACE) ?: [] as $arquivo) {
            $logos[pathinfo($arquivo, PATHINFO_FILENAME)] = basename($arquivo);
        }
        return $logos;
    }

    /** GET param/integracoes/loja[/empresa] */
    public function loja($empresa = null)
    {
        if ($negado = sem_permissao('1013.01', 'modulos')) {
            return $negado;
        }
        $this->context['pagetitle'] = 'Loja de integrações';
        $this->context['empresa'] = $empresa !== null && ctype_digit((string) $empresa) ? (int) $empresa : null;
        $this->context['recursos'] = $this->recursosExclusivos();
        $this->context['logos'] = $this->logos();
        $this->scripts_m[] = '/dist/js/param/integracoes/loja.js';
        return $this->tela('param/integracoes/loja');
    }

    /** GET param/integracoes/conciliadora[/empresa] */
    public function conciliadora($empresa = null)
    {
        if (!self::algumaPermissao(['1014.01', '315.01'])) {
            return sem_permissao('1014.01', 'modulos');
        }
        $this->context['pagetitle'] = 'Conciliadora (cartões)';
        $this->context['empresa'] = $empresa !== null && ctype_digit((string) $empresa) ? (int) $empresa : null;
        $this->context['bloqueio_alterar'] = self::bloqueioAlguma(['1014.03', '315.03']);
        $this->context['bloqueio_testar'] = self::bloqueioAlguma(['1014.06', '315.03']);
        $this->scripts_m[] = '/dist/js/param/integracoes/conciliadora.js';
        return $this->tela('param/integracoes/conciliadora');
    }

    /** GET param/integracoes/correios[/empresa] — Correios: acesso, remetente, transportadoras, embalagens e opções da etiqueta. */
    public function correios($empresa = null)
    {
        if (!self::algumaPermissao(['1014.01', '315.01'])) {
            return sem_permissao('1014.01', 'modulos');
        }
        $this->context['pagetitle'] = 'Correios';
        $this->context['empresa'] = $empresa !== null && ctype_digit((string) $empresa) ? (int) $empresa : null;
        $this->context['bloqueio_alterar'] = self::bloqueioAlguma(['1014.03', '315.03']);
        $this->context['bloqueio_testar'] = self::bloqueioAlguma(['1014.06', '315.03']);
        $this->scripts_m[] = '/dist/js/param/integracoes/correios.js';
        return $this->tela('param/integracoes/correios');
    }

    /** GET param/integracoes/datafrete[/empresa] — Datafrete (cotação de frete): conexão, código do produto, ordem e medidas. */
    public function datafrete($empresa = null)
    {
        if (!self::algumaPermissao(['1014.01', '315.01'])) {
            return sem_permissao('1014.01', 'modulos');
        }
        $this->context['pagetitle'] = 'Datafrete';
        $this->context['empresa'] = $empresa !== null && ctype_digit((string) $empresa) ? (int) $empresa : null;
        $this->context['bloqueio_alterar'] = self::bloqueioAlguma(['1014.03', '315.03']);
        $this->context['bloqueio_testar'] = self::bloqueioAlguma(['1014.06', '315.03']);
        $this->scripts_m[] = '/dist/js/param/integracoes/datafrete.js';
        return $this->tela('param/integracoes/datafrete');
    }

    /** GET param/integracoes/xkey-pagamentos[/empresa] — MaestriaTech Pagamentos (link de pagamento): conexão, carta do WhatsApp e crédito do orçamento. */
    public function xkeyPagamentos($empresa = null)
    {
        if (!self::algumaPermissao(['1014.01', '315.01'])) {
            return sem_permissao('1014.01', 'modulos');
        }
        $this->context['pagetitle'] = 'MaestriaTech Pagamentos';
        $this->context['empresa'] = $empresa !== null && ctype_digit((string) $empresa) ? (int) $empresa : null;
        $this->context['bloqueio_alterar'] = self::bloqueioAlguma(['1014.03', '315.03']);
        $this->context['bloqueio_testar'] = self::bloqueioAlguma(['1014.06', '315.03']);
        $this->scripts_m[] = '/dist/js/param/integracoes/xkey_pagamentos.js';
        return $this->tela('param/integracoes/xkey_pagamentos');
    }

    /** GET param/integracoes/bb-pay[/empresa] — BB Pay (link de pagamento do Banco do Brasil): credenciais, certificado e carta do WhatsApp. */
    public function bbPay($empresa = null)
    {
        if (!self::algumaPermissao(['1014.01', '315.01'])) {
            return sem_permissao('1014.01', 'modulos');
        }
        $this->context['pagetitle'] = 'BB Pay';
        $this->context['empresa'] = $empresa !== null && ctype_digit((string) $empresa) ? (int) $empresa : null;
        $this->context['bloqueio_alterar'] = self::bloqueioAlguma(['1014.03', '315.03']);
        $this->context['bloqueio_testar'] = self::bloqueioAlguma(['1014.06', '315.03']);
        $this->scripts_m[] = '/dist/js/param/integracoes/bb_pay.js';
        return $this->tela('param/integracoes/bb_pay');
    }

    /** GET param/integracoes/qive[/empresa] — Qive (captura de notas fiscais): situação, ambiente e acesso da API. */
    public function qive($empresa = null)
    {
        if (!self::algumaPermissao(['1014.01', '315.01'])) {
            return sem_permissao('1014.01', 'modulos');
        }
        $this->context['pagetitle'] = 'Qive';
        $this->context['empresa'] = $empresa !== null && ctype_digit((string) $empresa) ? (int) $empresa : null;
        $this->context['bloqueio_alterar'] = self::bloqueioAlguma(['1014.03', '315.03']);
        $this->context['bloqueio_testar'] = self::bloqueioAlguma(['1014.06', '315.03']);
        $this->scripts_m[] = '/dist/js/param/integracoes/qive.js';
        return $this->tela('param/integracoes/qive');
    }

    /** GET param/integracoes/nextop[/empresa] — Nextop (monitoramento do caixa): servidor, porta e caixa dos pedidos. */
    public function nextop($empresa = null)
    {
        if (!self::algumaPermissao(['1014.01', '315.01'])) {
            return sem_permissao('1014.01', 'modulos');
        }
        $this->context['pagetitle'] = 'Nextop';
        $this->context['empresa'] = $empresa !== null && ctype_digit((string) $empresa) ? (int) $empresa : null;
        $this->context['bloqueio_alterar'] = self::bloqueioAlguma(['1014.03', '315.03']);
        $this->scripts_m[] = '/dist/js/param/integracoes/nextop.js';
        return $this->tela('param/integracoes/nextop');
    }

    /** GET param/integracoes/projuris[/empresa] — ProJuris (sistema jurídico): acesso, sincronizações, títulos com erro e diferenças. */
    public function projuris($empresa = null)
    {
        if (!self::algumaPermissao(['1014.01', '315.01'])) {
            return sem_permissao('1014.01', 'modulos');
        }
        $this->context['pagetitle'] = 'ProJuris';
        $this->context['empresa'] = $empresa !== null && ctype_digit((string) $empresa) ? (int) $empresa : null;
        $this->context['bloqueio_alterar'] = self::bloqueioAlguma(['1014.03', '315.03']);
        $this->context['bloqueio_testar'] = self::bloqueioAlguma(['1014.06', '315.03']);
        $this->context['bloqueio_clientes'] = bloqueio_permissao('433.106');
        $this->context['bloqueio_titulos'] = bloqueio_permissao('433.107');
        $this->context['bloqueio_fila'] = self::bloqueioAlguma(['433.108', '433.112', '1014.01']);
        $this->scripts_m[] = '/dist/js/param/integracoes/projuris.js';
        return $this->tela('param/integracoes/projuris');
    }

    /**
     * GET param/integracoes/balanca[/empresa] — Integrações > Balanças: balanças etiquetadoras da empresa (modelo, pasta),
     * carga de produtos gerada pela API e gravada na pasta pelo Maestria ERP Balança, e o arquivo para baixar.
     * Permissões: 1014 (.01 consultar, .03 alterar) ou 315; 433.91 (Integrar Produtos Balança) para baixar a carga.
     */
    public function balanca($empresa = null)
    {
        if (!self::algumaPermissao(['1014.01', '315.01'])) {
            return sem_permissao('1014.01', 'modulos');
        }
        $this->context['pagetitle'] = 'Balanças';
        $this->context['empresa'] = $empresa !== null && ctype_digit((string) $empresa) ? (int) $empresa : null;
        $this->context['bloqueio_alterar'] = self::bloqueioAlguma(['1014.03', '315.03']);
        $this->context['aviso_baixar'] = bloqueio_permissao('433.91', 'data-aviso-baixar');
        $this->scripts_m[] = '/dist/js/param/integracoes/balanca.js';
        return $this->tela('param/integracoes/balanca');
    }

    /** GET param/integracoes/d4sign — Integrações > D4Sign (assinatura eletrônica de contratos, orçamentos e pedidos). */
    public function d4sign($empresa = null)
    {
        if (!self::algumaPermissao(['1014.01', '315.01'])) {
            return sem_permissao('1014.01', 'modulos');
        }
        $this->context['pagetitle'] = 'D4Sign';
        $this->context['empresa'] = $empresa !== null && ctype_digit((string) $empresa) ? (int) $empresa : null;
        $this->context['bloqueio_alterar'] = self::bloqueioAlguma(['1014.03', '315.03']);
        $this->context['bloqueio_testar'] = self::bloqueioAlguma(['1014.06', '315.03']);
        $this->scripts_m[] = '/dist/js/param/integracoes/d4sign.js';
        return $this->tela('param/integracoes/d4sign');
    }

    /** GET param/integracoes/pendencias — Pendências de integração (fila do desktop; reprocessar/excluir as do ProJuris). */
    public function pendencias()
    {
        // Módulos contratados à parte com pendências de integração ('pendencias' no web/modulo.php: api, nome e as permissões
        // de consultar, reprocessar e excluir as dele, conferidas de novo pela API)
        $modulos = self::pendenciasDosModulos();
        if (!self::algumaPermissao(array_merge(['433.108', '433.112', '1014.01'], $modulos['consultar']))) {
            // Abrir a tela vale com qualquer uma das três; o aviso mostra a de enviar e cita as outras
            session()->setFlashdata('error_permissao', aviso_permissao('433.108')
                . '<br><small>Também abrem esta tela: Excluir Pendências ProJuris (433.112) ou Parâmetros das integrações (1014.01).</small>');
            $anterior = url_anterior();
            return redirect()->to($anterior !== '' ? $anterior : base_url('modulos'));
        }
        $this->context['pagetitle'] = 'Pendências de integração';
        $this->context['api_inicial'] = preg_match('/^[A-Z0-9_]{1,30}$/', (string) $this->request->getGet('api')) ? (string) $this->request->getGet('api') : '';
        $this->context['bloqueio_reprocessar'] = self::bloqueioAlguma(array_merge(['433.108'], $modulos['reprocessar']));
        $this->context['bloqueio_excluir'] = self::bloqueioAlguma(array_merge(['433.112'], $modulos['excluir']));
        $this->context['integracoes_web'] = array_merge(['ProJuris'], $modulos['nomes']);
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
        $this->scripts_m[] = '/dist/js/param/integracoes/pendencias.js';
        return $this->tela('param/integracoes/pendencias');
    }

    /**
     * Pendências da Datafrete e dos módulos licenciados ('pendencias' no web/modulo.php de cada um).
     * @return array{nomes: string[], consultar: string[], reprocessar: string[], excluir: string[]}
     */
    private static function pendenciasDosModulos(): array
    {
        // Datafrete: envio das notas pela API (as pendências também vêm do SAX desktop), com as permissões do desktop
        $r = ['nomes' => ['Datafrete'], 'consultar' => ['433.47', '433.48'], 'reprocessar' => ['433.47'], 'excluir' => ['433.48']];
        foreach (modulos_recurso('pendencias') as $p) {
            $r['nomes'][] = (string) ($p['nome'] ?? $p['modulo']['rotulo'] ?? '');
            foreach (['consultar', 'reprocessar', 'excluir'] as $acao) {
                $r[$acao] = array_merge($r[$acao], array_map('strval', (array) ($p[$acao] ?? [])));
            }
        }
        $r['nomes'] = array_values(array_filter($r['nomes']));
        return $r;
    }

    /**
     * GET param/integracoes/pendencias/exportar/{xlsx|csv|pdf}?busca=&api=&situacao=&empresa=&avancado=&avancado_texto=&colunas=&ordem=
     * Todas as pendências dos filtros atuais; XLSX e CSV com as colunas e a ordem da grid do usuário (o PDF mantém o layout).
     */
    public function pendenciasExportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw \CodeIgniter\Exceptions\PageNotFoundException::forPageNotFound();
        }
        if (!self::algumaPermissao(array_merge(['433.108', '433.112', '1014.01'], self::pendenciasDosModulos()['consultar']))) {
            return sem_permissao('433.108', 'modulos');
        }
        $filtros = [
            'busca' => trim((string) $this->request->getGet('busca')),
            'api' => preg_match('/^[A-Z0-9_]{1,30}$/', (string) $this->request->getGet('api')) ? (string) $this->request->getGet('api') : '',
            'situacao' => in_array($this->request->getGet('situacao'), ['erro', 'aguardando'], true) ? (string) $this->request->getGet('situacao') : '',
            'empresa' => ctype_digit((string) $this->request->getGet('empresa')) ? (string) $this->request->getGet('empresa') : '',
            // Filtro avançado (a API compila pelo catálogo e recusa o que não conhece)
            'avancado' => trim((string) $this->request->getGet('avancado')),
        ];
        $filtros = array_filter($filtros, fn($v) => $v !== '');
        $avancadoTexto = trim((string) $this->request->getGet('avancado_texto'));
        $colunas = preg_match('/^[a-z_,]+$/', (string) $this->request->getGet('colunas')) ? (string) $this->request->getGet('colunas') : '';
        $ordem = (string) $this->request->getGet('ordem');
        $curl = \Config\Services::curlrequest(curl_opts());
        $resposta = $curl->request('GET', 'pendencias_integracao', [
            'http_errors' => false,
            'query' => array_merge($filtros, ['offset' => 0, 'limit' => 500, 'ordem' => $ordem]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody('O filtro avançado não é válido: ' . ($dados->message ?? '') . ' Volte e revise o filtro.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação das pendências agora. Volte e tente novamente.');
        }
        $registros = $dados->data;
        // A API devolve até 500 por página: busca o restante
        for ($offset = 500; $offset < (int) ($dados->total ?? 0); $offset += 500) {
            $r = $curl->request('GET', 'pendencias_integracao', ['http_errors' => false, 'query' => array_merge($filtros, ['offset' => $offset, 'limit' => 500, 'ordem' => $ordem])]);
            $p = json_decode((string) $r->getBody());
            if ($r->getStatusCode() !== 200 || empty($p->data)) {
                break;
            }
            $registros = array_merge($registros, $p->data);
        }
        $partes = [];
        if (isset($filtros['api'])) { $partes[] = 'Integração: ' . $filtros['api']; }
        if (isset($filtros['situacao'])) { $partes[] = $filtros['situacao'] === 'erro' ? 'Com erro' : 'Aguardando envio'; }
        if (isset($filtros['empresa'])) { $partes[] = 'Empresa: ' . $filtros['empresa']; }
        if (isset($filtros['busca'])) { $partes[] = 'Busca: "' . $filtros['busca'] . '"'; }
        if (isset($filtros['avancado'])) { $partes[] = 'Filtro avançado: ' . mb_strimwidth($avancadoTexto !== '' ? $avancadoTexto : 'sim', 0, 400, '…'); }
        $descricao = $partes ? implode(' · ', $partes) : 'Todas as pendências';
        $data = fn($v) => $v ? date('d/m/Y H:i', strtotime($v)) : '';
        $exportacao = new \App\Libraries\Exportacao($curl);
        $arquivo = 'pendencias-integracao-' . date('Ymd-Hi');
        if ($formato === 'pdf') {
            $colunas = [
                ['titulo' => 'Integração', 'largura' => '12%'], ['titulo' => 'Registro', 'largura' => '22%'], ['titulo' => 'Empresa', 'largura' => '8%', 'classe' => 'num'],
                ['titulo' => 'Desde', 'largura' => '12%'], ['titulo' => 'Situação', 'largura' => '10%'], ['titulo' => 'Mensagem', 'largura' => '36%'],
            ];
            $linhas = array_map(fn($p) => [
                $p->api_nome,
                $p->objeto_nome . ' ' . $p->id_objeto . ($p->documento ? ' · doc. ' . $p->documento : '') . ($p->cliente_nome ? ' · ' . $p->cliente_nome : ''),
                $p->empresa, $data($p->data_cadastro), $p->situacao === 'erro' ? 'Com erro' : 'Aguardando', $p->resultado ?: '—',
            ], $registros);
            return $exportacao->pdf($arquivo, 'Pendências de integração', $colunas, $linhas, $descricao, 'landscape');
        }
        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid (catálogo em GET /grid_preferencia/pendencias_integracao)
        if ($colunas !== '') {
            $situacao = fn($p) => $p->situacao === 'erro' ? 'Com erro' : 'Aguardando';
            $linhasGrid = $exportacao->linhasDasColunas('pendencias_integracao', explode(',', $colunas), $registros, $colunasTexto, [
                'integracao' => fn($c) => [['Integração', fn($p) => (string) $p->api_nome, false], ['Origem', fn($p) => (string) $p->origem, false]],
                'registro' => fn($c) => [
                    ['Objeto', fn($p) => (string) $p->objeto_nome, false], ['Código do registro', fn($p) => (int) $p->id_objeto, false],
                    ['Documento', fn($p) => (string) $p->documento, true], ['Cliente', fn($p) => (string) $p->cliente_nome, false],
                    ['Valor', fn($p) => $p->valor === null ? '' : (float) $p->valor, false],
                ],
                'empresa' => fn($c) => [['Empresa', fn($p) => (int) $p->empresa, false]],
                'datahora' => fn($c) => [[$c->rotulo, fn($p) => $data($p->{$c->dado} ?? ''), false]],
                'situacao_pendencia' => fn($c) => [['Situação', $situacao, false], ['Tentativas', fn($p) => (int) $p->tentativas, false]],
                'mensagem' => fn($c) => [['Mensagem', fn($p) => (string) $p->resultado, false]],
            ]);
            if ($linhasGrid) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhasGrid)
                    : $exportacao->xlsx($arquivo, 'Pendências de integração', $linhasGrid, $descricao, $colunasTexto);
            }
        }
        $linhas = [['Código', 'Integração', 'Objeto', 'Código do registro', 'Documento', 'Cliente', 'Valor', 'Empresa', 'Desde', 'Última tentativa', 'Situação', 'Tentativas', 'Origem', 'Mensagem']];
        foreach ($registros as $p) {
            $linhas[] = [$p->id, $p->api_nome, $p->objeto_nome, $p->id_objeto, $p->documento, $p->cliente_nome, $p->valor, $p->empresa, $data($p->data_cadastro),
                $data($p->data_integracao), $p->situacao === 'erro' ? 'Com erro' : 'Aguardando', $p->tentativas, $p->origem, $p->resultado];
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, 'Pendências de integração', $linhas, $descricao);
    }

    private function tela(string $view)
    {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
