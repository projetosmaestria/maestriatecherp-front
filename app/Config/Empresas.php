<?php

namespace Config;

use CodeIgniter\Config\BaseConfig;

/**
 * Recursos feitos para empresas específicas, pelo prefixo do banco (ver empresa_recurso() em
 * app/Helpers/Empresa_helper.php). Substitui as comparações com SCHEMA do .env.
 */
class Empresas extends BaseConfig
{
    /** @var array<string, string[]> recurso => prefixos dos bancos que têm o recurso */
    public $recursos = [
        'planilhas_tagliari' => ['tagliari'],
    ];
}
