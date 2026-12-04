<?php

/*
 * Front controller para quando o site aponta para a raiz do projeto (ex.: erp.xkeysti.com.br), em vez da pasta public/.
 * É o mesmo public/index.php do CodeIgniter 4.7, com a pasta app ao lado deste arquivo. O .htaccess da raiz
 * manda as rotas para cá. Ao atualizar o CodeIgniter, compare com o public/index.php novo.
 */

use CodeIgniter\Boot;
use Config\Paths;

$minPhpVersion = '8.2'; // Mesmo valor do public/index.php e do spark
if (version_compare(PHP_VERSION, $minPhpVersion, '<')) {
    $message = sprintf(
        'Your PHP version must be %s or higher to run CodeIgniter. Current version: %s',
        $minPhpVersion,
        PHP_VERSION,
    );

    header('HTTP/1.1 503 Service Unavailable.', true, 503);
    echo $message;

    exit(1);
}

// Caminho deste arquivo (front controller)
define('FCPATH', __DIR__ . DIRECTORY_SEPARATOR);

// Garante que o diretório atual é o deste arquivo
if (getcwd() . DIRECTORY_SEPARATOR !== FCPATH) {
    chdir(FCPATH);
}

// Na raiz, a pasta app fica ao lado deste arquivo (no public/index.php é '../app/Config/Paths.php')
require FCPATH . 'app/Config/Paths.php';

$paths = new Paths();

require $paths->systemDirectory . '/Boot.php';

exit(Boot::bootWeb($paths));
