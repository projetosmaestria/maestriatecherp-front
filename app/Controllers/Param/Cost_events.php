<?php

namespace App\Controllers\Param;

use App\Libraries\Exportacao;

/**
 * Parâmetros > Eventos de custos e preços (SAX desktop: Configurações > Supervisor, LogProd.pas): cada alteração de
 * custo, margem e preço por produto e tabela de preços. API /eventos_custos.
 */
class Cost_events extends Events_base
{
    // 338 - Alterações de custos, preços e lucros dos produtos (LOG): só tem a função Acessar
    protected const PERMISSAO = '338.01';
    protected const PERMISSAO_RELATORIO = '338.01';
    protected const TITULO = 'Eventos de custos e preços';
    protected const PAGINA = 'cost_events';
    protected const ROTA = 'eventos_custos';
    protected const COLUNAS = 'produto,data,origem,tabela,custo_medio,ult_custo,margem,preco,usuario';
    protected const FILTROS = ['texto', 'data_inicio', 'data_fim', 'origem', 'tabela', 'usuario', 'produto', 'avancado'];
    protected const ARQUIVO = 'eventos-de-custos-e-precos';
    protected const RELATORIO = 'Histórico de custos e preços';

    protected function desenhos(): array
    {
        $numero = fn($c) => [[$c->rotulo, fn($r) => isset($r->{$c->dado}) ? (float) $r->{$c->dado} : '', false]];
        return [
            'produto'    => fn($c) => [['Código', fn($r) => $r->produto, false], [$c->rotulo, fn($r) => $r->produto_nome, true]],
            'data_hora'  => fn($c) => [[$c->rotulo, fn($r) => self::dataHora($r->data), false]],
            'origem'     => fn($c) => [[$c->rotulo, fn($r) => $r->origem_nome, true]],
            'tabela'     => fn($c) => [[$c->rotulo, fn($r) => "$r->tabela - $r->tabela_nome", true]],
            'valor'      => $numero,
            'percentual' => $numero,
        ];
    }

    /** Como o relatório do desktop: as alterações agrupadas por produto. */
    protected function pdf(Exportacao $exportacao, string $arquivo, array $registros, string $filtros)
    {
        $produtos = [];
        foreach ($registros as $r) {
            $produtos[$r->produto][] = $r;
        }
        uasort($produtos, fn($a, $b) => strcasecmp($a[0]->produto_nome, $b[0]->produto_nome) ?: $a[0]->produto <=> $b[0]->produto);
        return $exportacao->pdf($arquivo, self::RELATORIO, [], [], $filtros, 'landscape', [
            'corpo'   => view('param/cost_events/pdf', ['produtos' => $produtos, 'dataHora' => fn($v) => self::dataHora($v), 'data' => fn($v) => self::data($v)]),
            'estilos' => '.produto { margin: 8px 0 3px; font-size: 9pt; font-weight: bold; color: #3d5170; }',
            'total'   => count($registros),
        ]);
    }
}
