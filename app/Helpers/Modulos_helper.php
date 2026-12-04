<?php

/*
 * Módulos contratados à parte, instalados ao lado do front (App\Libraries\ModulosInstalados; app/Common.php inclui
 * este arquivo). Um módulo só aparece com a licença da empresa do login, que a API devolve em GET auth/acesso
 * ("modulos", ver acesso_usuario() em Permission_helper.php). Sem módulos instalados, nada daqui muda o Maestria ERP.
 */

use App\Libraries\ModulosInstalados;

/** Módulos instalados (por nome), com ou sem licença. */
if (!function_exists('modulos_instalados')) {
    function modulos_instalados(): array
    {
        return ModulosInstalados::lista();
    }
}

/** A empresa do login tem a licença do módulo (e ele está instalado)? */
if (!function_exists('modulo_licenciado')) {
    function modulo_licenciado(string $nome): bool
    {
        $nome = strtolower(trim($nome));
        if (ModulosInstalados::porNome($nome) === null || !session()->get('user_data')) {
            return false;
        }
        return in_array($nome, acesso_usuario()['modulos'] ?? [], true);
    }
}

/** Módulos instalados com a licença da empresa do login. */
if (!function_exists('modulos_licenciados')) {
    function modulos_licenciados(): array
    {
        return array_filter(ModulosInstalados::lista(), static fn (array $m) => modulo_licenciado($m['nome']));
    }
}

/** Módulo instalado pelo número (o da sessão, ver Modulos.php); com $licenciado, só se a empresa tiver a licença. */
if (!function_exists('modulo_instalado_por_id')) {
    function modulo_instalado_por_id($id, bool $licenciado = true): ?array
    {
        $modulo = ModulosInstalados::porId((int) $id);
        if ($modulo === null || ($licenciado && !modulo_licenciado($modulo['nome']))) {
            return null;
        }
        return $modulo;
    }
}

/**
 * O que os módulos licenciados oferecem a uma tela do Maestria ERP (ex.: 'produto', 'parametros_empresa'):
 * [nome => configuração]. Só entram os que declararam a chave.
 */
if (!function_exists('modulos_recurso')) {
    function modulos_recurso(string $chave): array
    {
        $lista = [];
        foreach (modulos_licenciados() as $nome => $modulo) {
            if (!empty($modulo[$chave]) && is_array($modulo[$chave])) {
                $lista[$nome] = $modulo[$chave] + ['modulo' => $modulo];
            }
        }
        return $lista;
    }
}

/**
 * Caminho (relativo à base do site) de um arquivo estático do módulo (pasta web/public dele), com a versão pela data do
 * arquivo. Serve para a lista $styles do template (que aplica base_url()), ex.: o CSS das telas do módulo no <head>.
 */
if (!function_exists('modulo_arquivo_caminho')) {
    function modulo_arquivo_caminho(string $nome, string $caminho): string
    {
        $modulo = ModulosInstalados::porNome($nome);
        $caminho = ltrim($caminho, '/');
        $arquivo = $modulo ? $modulo['pasta'] . '/public/' . $caminho : '';
        $versao = $arquivo !== '' && is_file($arquivo) ? filemtime($arquivo) : time();
        return 'modulos/arquivo/' . rawurlencode($nome) . '/' . $caminho . '?v=' . $versao;
    }
}

/** URL de um arquivo estático do módulo (pasta web/public dele), com a versão pela data do arquivo. */
if (!function_exists('modulo_arquivo_url')) {
    function modulo_arquivo_url(string $nome, string $caminho): string
    {
        [$rota, $versao] = explode('?', modulo_arquivo_caminho($nome, $caminho), 2);
        return base_url($rota) . '?' . $versao;
    }
}

/** Grupos de permissão dos módulos instalados (entram em permissoes_grupos(); os do Maestria ERP prevalecem). */
if (!function_exists('modulos_permissoes_grupos')) {
    function modulos_permissoes_grupos(): array
    {
        $grupos = [];
        foreach (ModulosInstalados::lista() as $modulo) {
            foreach ((array) ($modulo['permissoes'] ?? []) as $codigo => $grupo) {
                $grupos[(string) $codigo] = $grupo;
            }
        }
        return $grupos;
    }
}
