<?php

namespace App\Controllers\Param;

use App\Libraries\Exportacao;

/**
 * Parâmetros > Eventos de impressão de usuário (SAX desktop: Configurações > Supervisor, uImpressaoUsuarioLOG.pas):
 * quem imprimiu cada relatório, quando e em qual computador. API /eventos_impressao.
 */
class Print_events extends Events_base
{
    // 065 - Monitoramento de usuários (LOG): 01 Acessar e 03 Relatórios, como no desktop
    protected const PERMISSAO = '065.01';
    protected const PERMISSAO_RELATORIO = '065.03';
    protected const TITULO = 'Eventos de impressão de usuário';
    protected const PAGINA = 'print_events';
    protected const ROTA = 'eventos_impressao';
    protected const COLUNAS = 'data,usuario,relatorio,registro,computador,modulo';
    protected const FILTROS = ['texto', 'data_inicio', 'data_fim', 'modulo', 'usuario', 'avancado'];
    protected const ARQUIVO = 'eventos-de-impressao';
    protected const RELATORIO = 'Eventos de impressão de usuário';

    protected function desenhos(): array
    {
        return ['data_hora' => fn($c) => [[$c->rotulo, fn($r) => self::dataHora($r->data), false]]];
    }

    protected function pdf(Exportacao $exportacao, string $arquivo, array $registros, string $filtros)
    {
        $colunas = [
            ['titulo' => 'Data/hora', 'largura' => '16%'],
            ['titulo' => 'Usuário', 'largura' => '22%'],
            ['titulo' => 'Módulo', 'largura' => '8%'],
            ['titulo' => 'Relatório', 'largura' => '30%'],
            ['titulo' => 'Registro', 'largura' => '10%'],
            ['titulo' => 'Computador', 'largura' => '14%'],
        ];
        $linhas = array_map(fn($r) => [self::dataHora($r->data), $r->usuario_nome, $r->modulo, $r->relatorio, $r->registro, $r->computador], $registros);
        return $exportacao->pdf($arquivo, self::RELATORIO, $colunas, $linhas, $filtros);
    }
}
