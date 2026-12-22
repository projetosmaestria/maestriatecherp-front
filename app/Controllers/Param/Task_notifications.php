<?php

namespace App\Controllers\Param;

/**
 * Parâmetros > Notificação de tarefas (SAX desktop: u_consultaConfiguracaoNotificacaoTarefa.pas): modelos do e-mail
 * enviado aos envolvidos de um lote de tarefas do CRM. API /notificacao_tarefa.
 */
class Task_notifications extends Supervisor_base
{
    protected const PERMISSAO = '412.01';
    protected const TITULO = 'Notificação de tarefas';
    protected const PAGINA = 'task_notifications';
}
