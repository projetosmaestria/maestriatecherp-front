<?php

/**
 * Verifica se o usuário logado possui uma determinada permissão.
 * @param string $code Código da permissão (ex: '001.01')
 * @return bool
 */
if (!function_exists('has_permission')) {
    function has_permission(string $code): bool
    {
        $user_data = session()->get('user_data');

        // Sem dados de sessão, nega acesso
        if (!$user_data) {
            return false;
        }

        // Supervisor tem acesso total
        if (isset($user_data['supervisor']) && $user_data['supervisor'] === 'S') {
            return true;
        }

        // Verifica se o código está no array de permissões
        $permissoes = $user_data['permissoes'] ?? [];
        return in_array($code, $permissoes, true);
    }
}
