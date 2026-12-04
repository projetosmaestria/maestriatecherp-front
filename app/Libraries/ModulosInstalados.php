<?php

namespace App\Libraries;

/**
 * Módulos contratados à parte, instalados ao lado do front (repositório saxweb-modulos). Cada módulo é uma pasta com
 * <pasta>/web/modulo.php, que devolve o que ele oferece ao Maestria ERP:
 *
 *   return [
 *       'nome'      => 'exemplo',             // chave do módulo: a mesma da licença na API (GET auth/acesso, "modulos")
 *       'rotulo'    => 'Exemplo',             // nome do card e do menu
 *       'id'        => 12,                    // número do módulo na sessão (fora dos do Maestria ERP, ver MapaTelas::MODULOS)
 *       'icone'     => 'fa-puzzle-piece',     // ícone Font Awesome do card
 *       'descricao' => 'O que o módulo tem',  // texto do card
 *       'namespace' => 'Modulos\Exemplo',     // PSR-4 para a pasta web/ (controllers em web/Controllers, views em web/Views)
 *       'home'      => 'exemplo/home',        // tela inicial do módulo
 *       'rotas'     => fn ($routes) => ...,   // rotas, dentro do grupo com os filtros auth e modulo (app/Config/Routes.php)
 *       'menu'      => 'Modulos\Exemplo\Views\menu',   // view do menu lateral (recebe $controller)
 *       'permissoes'=> ['NNNN' => [...]],     // grupos para permissoes_grupos() (mesmo formato)
 *       'produto'   => ['secao' => view, 'script' => 'js/produto.js', 'estilo' => 'css/x.css'], // seção no formulário de produto
 *       'parametros_empresa' => ['titulo', 'icone', 'view', 'script', 'estilo'],                  // aba em Empresas > Parâmetros da empresa
 *       'pendencias' => ['nome' => 'Exemplo', 'consultar' => [...], 'reprocessar' => [...], 'excluir' => [...]], // Pendências de integração
 *                                                                                                 // (códigos que liberam a tela e os botões)
 *   ];
 *
 * Arquivos estáticos do módulo (JS e CSS) ficam em <pasta>/web/public e saem por modulos/arquivo/<nome>/<caminho>
 * (App\Controllers\ModulosArquivo; URL por modulo_arquivo_url()). O 'estilo' das seções e abas é o CSS do módulo que a tela
 * do Maestria ERP carrega junto (por cima de telas.css + telas_nova.css); nas telas do próprio módulo, o controller põe o CSS em
 * $styles com modulo_arquivo_caminho(), para ele sair no <head>.
 *
 * A pasta vem de MODULOS_DIR (relativa à raiz do front ou absoluta; padrão ../saxweb-modulos). Sem a pasta, sem módulos:
 * o Maestria ERP funciona igual. Módulo com erro fica de fora (com o erro no log).
 * Este arquivo é carregado por app/Config/Autoload.php antes do autoloader (não use outras classes do App aqui).
 */
final class ModulosInstalados
{
    /** Números já usados pelos módulos do Maestria ERP e do desktop (MapaTelas::MODULOS e SO_DESKTOP). */
    private const IDS_RESERVADOS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

    private static ?array $lista = null;

    public static function pasta(): ?string
    {
        $valor = getenv('MODULOS_DIR');
        if ($valor === false) {
            $valor = $_ENV['MODULOS_DIR'] ?? $_SERVER['MODULOS_DIR'] ?? null;
        }
        if ($valor !== null && trim((string) $valor) === '') {
            return null;
        }
        $raiz = rtrim(defined('ROOTPATH') ? ROOTPATH : dirname(__DIR__, 2) . '/', '/') . '/';
        $dir = $valor === null ? $raiz . '../saxweb-modulos' : (string) $valor;
        if ($dir !== '' && $dir[0] !== '/' && !preg_match('#^[A-Za-z]:[\\\\/]#', $dir)) {
            $dir = $raiz . $dir;
        }
        $real = realpath($dir);
        return $real !== false && is_dir($real) ? $real : null;
    }

    /** @return array<string, array> módulos instalados por nome (lidos uma vez por requisição) */
    public static function lista(): array
    {
        if (self::$lista !== null) {
            return self::$lista;
        }
        self::$lista = [];
        $pasta = self::pasta();
        if ($pasta === null) {
            return self::$lista;
        }
        $ids = [];
        foreach (glob($pasta . '/*/web/modulo.php') ?: [] as $arquivo) {
            try {
                $def = (static fn (string $f) => require $f)($arquivo);
                $nome = is_array($def) ? strtolower(trim((string) ($def['nome'] ?? ''))) : '';
                $id = is_array($def) ? (int) ($def['id'] ?? 0) : 0;
                if (!preg_match('/^[a-z][a-z0-9_]{1,39}$/', $nome)) {
                    throw new \RuntimeException('nome inválido');
                }
                if ($id < 1 || in_array($id, self::IDS_RESERVADOS, true) || isset($ids[$id])) {
                    throw new \RuntimeException('número do módulo (id) inválido ou repetido: ' . $id);
                }
                if (isset(self::$lista[$nome])) {
                    throw new \RuntimeException('módulo repetido');
                }
                $ids[$id] = true;
                self::$lista[$nome] = array_merge([
                    'rotulo' => $nome, 'icone' => 'fa-puzzle-piece', 'descricao' => '', 'permissoes' => [],
                ], $def, ['nome' => $nome, 'id' => $id, 'pasta' => dirname($arquivo)]);
            } catch (\Throwable $e) {
                self::registrarErro('Módulo ' . basename(dirname($arquivo, 2)) . ' ignorado: ' . $e->getMessage());
            }
        }
        return self::$lista;
    }

    public static function porNome(string $nome): ?array
    {
        return self::lista()[strtolower($nome)] ?? null;
    }

    public static function porId(int $id): ?array
    {
        foreach (self::lista() as $modulo) {
            if ($modulo['id'] === $id) {
                return $modulo;
            }
        }
        return null;
    }

    /** Namespaces PSR-4 dos módulos (app/Config/Autoload.php): namespace => pasta web/. */
    public static function namespaces(): array
    {
        $mapa = [];
        foreach (self::lista() as $modulo) {
            $ns = trim((string) ($modulo['namespace'] ?? ''), '\\');
            if ($ns !== '' && strpos($ns, 'App\\') !== 0 && $ns !== 'App' && $ns !== 'CodeIgniter' && strpos($ns, 'Config') !== 0) {
                $mapa[$ns] = $modulo['pasta'];
            }
        }
        return $mapa;
    }

    /** Lê a pasta de novo (testes). */
    public static function recarregar(): array
    {
        self::$lista = null;
        return self::lista();
    }

    private static function registrarErro(string $mensagem): void
    {
        // Na carga do autoloader (app/Config/Autoload.php) o log do CodeIgniter ainda não existe
        try {
            if (function_exists('log_message') && class_exists(\Config\Services::class, false)) {
                log_message('error', '[Módulos] ' . $mensagem);
                return;
            }
        } catch (\Throwable $e) {
        }
        error_log('[Módulos] ' . $mensagem);
    }
}
