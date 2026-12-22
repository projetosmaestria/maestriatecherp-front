<?php

/**
 * The goal of this file is to allow developers a location
 * where they can overwrite core procedural functions and
 * replace them with their own. This file is loaded during
 * the bootstrap process and is called during the framework's
 * execution.
 *
 * This can be looked at as a `master helper` file that is
 * loaded early on, and may also contain additional functions
 * that you'd like to use throughout your entire application
 *
 * @see: https://codeigniter.com/user_guide/extending/common.html
 */

// Permissões (has_permission, bloqueio_permissao, sem_permissao...): fonte única no helper,
// carregada aqui para valer em qualquer view, filtro ou controller.
require_once __DIR__ . '/Helpers/Permission_helper.php';

// Botão "Ajuda" das telas, com o link do post da wiki.
require_once __DIR__ . '/Helpers/Ajuda_helper.php';

// Empresa (cliente) quando a instalação atende várias empresas: CNPJ do login, URL da API, recursos por empresa.
require_once __DIR__ . '/Helpers/Empresa_helper.php';

// Troca de empresa pelo cabeçalho (Acesso restrito e conta MaestriaTech com mais de uma empresa).
require_once __DIR__ . '/Helpers/Empresa_troca_helper.php';

// Sessão encerrada por inatividade e a volta para a mesma tela depois do login.
require_once __DIR__ . '/Helpers/Inatividade_helper.php';

// Tamanho das letras do usuário (aplicado no <html> pelos templates).
require_once __DIR__ . '/Helpers/Fonte_helper.php';

// Módulos contratados à parte instalados ao lado do front (licença, menu, telas): ver App\Libraries\ModulosInstalados.
require_once __DIR__ . '/Helpers/Modulos_helper.php';
