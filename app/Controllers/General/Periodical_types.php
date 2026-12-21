<?php

namespace App\Controllers\General;

/**
 * Editora > Cadastro > Tipos de periódico (TfrmTipoPeriodico do desktop, permissão 401). API: editora/tipo_periodico.
 */
class Periodical_types extends Editora_cadastro
{
    protected string $rota = 'periodical_types';
    protected string $permissao = '401';
    protected string $endpoint = 'editora/tipo_periodico';
    protected string $telaGrid = 'editora_tipos_periodico';
    protected string $titulo = 'Tipos de periódico';
    protected string $arquivo = 'tipos-de-periodico';
    protected array $ordenacoes = ['codigo', 'nome', 'data_inicio', 'qtd_periodicos'];
    protected string $semFiltros = 'Todos os tipos de periódico';

    protected function relatorioPdf(): array
    {
        return [
            [
                ['titulo' => 'Cód.', 'largura' => '8%', 'classe' => 'num'],
                ['titulo' => 'Tipo de periódico', 'largura' => '32%'],
                ['titulo' => 'Início', 'largura' => '12%'],
                ['titulo' => 'Periódicos', 'largura' => '10%', 'classe' => 'num'],
                ['titulo' => 'Observações', 'largura' => '38%'],
            ],
            fn($r) => [$r->codigo, $r->nome, self::data($r->data_inicio), $r->qtd_periodicos, mb_strimwidth((string) $r->observacoes, 0, 200, '…')],
        ];
    }

    protected function linhasPadrao(array $dados): array
    {
        $linhas = [['Código', 'Tipo de periódico', 'Data de início', 'Periódicos', 'Observações']];
        foreach ($dados as $r) {
            $linhas[] = [$r->codigo, $r->nome, self::data($r->data_inicio), $r->qtd_periodicos, $r->observacoes];
        }
        return $linhas;
    }

    protected function desenhosPlanilha(): array
    {
        return ['tipo_periodico' => fn($c) => [['Tipo de periódico', fn($r) => $r->nome, false]]];
    }
}
