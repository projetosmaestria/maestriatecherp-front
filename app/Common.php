<?php

/**
 * The goal of this file is to allow developers a location
 * where they can overwrite core procedural functions and
 * replace them with their own. This file is loaded during
 * the bootstrap process and is called during the frameworks
 * execution.
 *
 * This can be looked at as a `master helper` file that is
 * loaded early on, and may also contain additional functions
 * that you'd like to use throughout your entire application
 *
 * @see: https://codeigniter4.github.io/CodeIgniter4/
 */

/**
 * Verifica se o usuário logado possui uma determinada permissão.
 * @param string $code Código da permissão (ex: '001.01')
 * @return bool
 */
if (!function_exists('has_permission')) {
    function has_permission($code) {
        $user_data = session()->get('user_data');
        
        // Se não houver dados de usuário na sessão, nega acesso
        if (!$user_data) return false;

        // Se for supervisor ('S'), tem acesso total
        if (isset($user_data['supervisor']) && $user_data['supervisor'] == 'S') {
            return true;
        }

        // Verifica se o código está no array de permissões
        $permissoes = $user_data['permissoes'] ?? [];
        return in_array($code, $permissoes);
    }
}
