<?php

namespace App\Commands;

use App\Libraries\ArquivosGerados;
use CodeIgniter\CLI\BaseCommand;
use CodeIgniter\CLI\CLI;

/**
 * Apaga os relatórios gerados em segundo plano há mais de 2 dias (todas as empresas).
 * O sino de notificações já faz essa limpeza no máximo uma vez por hora; o comando serve para o cron:
 *   0 * * * * cd /caminho/do/saxweb && php spark relatorios:limpar
 */
class LimparRelatorios extends BaseCommand
{
    protected $group = 'Maestria ERP';
    protected $name = 'relatorios:limpar';
    protected $description = 'Apaga os relatórios gerados em segundo plano há mais de 2 dias.';

    public function run(array $params)
    {
        helper('Empresa');
        $apagados = ArquivosGerados::limparVencidos();
        CLI::write($apagados === 1 ? '1 arquivo apagado.' : "{$apagados} arquivos apagados.");
    }
}
