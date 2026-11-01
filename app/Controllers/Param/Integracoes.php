<?php

namespace App\Controllers\Param;

use App\Controllers\BaseController;

/**
 * Loja de integrações (Parâmetros e Configurações > Parâmetros > Loja de integrações) e telas do menu "Integrações".
 *
 * - Loja: catálogo da API (GET /integracoes/catalogo) por empresa liberada ao usuário; ativar/desativar só registra
 *   (integracao_empresa) e faz a integração aparecer no menu Integrações. Permissão 1013 (.01 consultar, .02 ativar).
 * - Integrações > Conciliadora: configuração da Conciliadora (antes, card da aba Integrações do Parâm. da Empresa).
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

    /** Atributo de bloqueio quando nenhuma das permissões foi liberada (avisa a primeira, a do SAX Web). */
    public static function bloqueioAlguma(array $codigos, string $atributo = 'data-sem-permissao'): string
    {
        return self::algumaPermissao($codigos) ? '' : bloqueio_permissao($codigos[0], $atributo);
    }

    /**
     * Itens do menu "Integrações": integrações refeitas no SAX Web e ativadas em alguma empresa liberada ao usuário.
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
                if (!preg_match('#^[a-z0-9_/]+$#', (string) ($i['tela'] ?? ''))) {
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
        $sessao->set(self::CACHE_MENU, ['em' => time(), 'itens' => $itens]);
        return $itens;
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

    private function tela(string $view)
    {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
