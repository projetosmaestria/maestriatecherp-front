<?php

namespace App\Controllers\General;

/**
 * Editora > Cadastro > Periodicidades (TfrmPeriodicidade do desktop, permissão 402). API: editora/periodicidade.
 */
class Periodicities extends Editora_cadastro
{
    protected string $rota = 'periodicities';
    protected string $permissao = '402';
    protected string $endpoint = 'editora/periodicidade';
    protected string $telaGrid = 'editora_periodicidades';
    protected string $titulo = 'Periodicidades';
    protected string $arquivo = 'periodicidades';
    protected array $ordenacoes = ['codigo', 'nome', 'periodo_dias', 'qtd_periodicos'];
    protected string $ordemPadrao = 'periodo_dias';
    protected string $semFiltros = 'Todas as periodicidades';

    protected function relatorioPdf(): array
    {
        return [
            [
                ['titulo' => 'Cód.', 'largura' => '12%', 'classe' => 'num'],
                ['titulo' => 'Periodicidade', 'largura' => '48%'],
                ['titulo' => 'Período (dias)', 'largura' => '20%', 'classe' => 'num'],
                ['titulo' => 'Periódicos', 'largura' => '20%', 'classe' => 'num'],
            ],
            fn($r) => [$r->codigo, $r->nome, $r->periodo_dias, $r->qtd_periodicos],
        ];
    }

    protected function linhasPadrao(array $dados): array
    {
        $linhas = [['Código', 'Periodicidade', 'Período em dias', 'Periódicos']];
        foreach ($dados as $r) {
            $linhas[] = [$r->codigo, $r->nome, $r->periodo_dias, $r->qtd_periodicos];
        }
        return $linhas;
    }

    protected function desenhosPlanilha(): array
    {
        return ['periodicidade' => fn($c) => [['Periodicidade', fn($r) => $r->nome, false]]];
    }
}
