<?php

namespace App\Controllers\General;

/**
 * Editora > Cadastro > Mídias (TfrmMidias do desktop, permissão 404). API: editora/midia.
 */
class Periodical_media extends Editora_cadastro
{
    protected string $rota = 'periodical_media';
    protected string $permissao = '404';
    protected string $endpoint = 'editora/midia';
    protected string $telaGrid = 'editora_midias';
    protected string $titulo = 'Mídias';
    protected string $arquivo = 'midias';
    protected array $ordenacoes = ['codigo', 'nome', 'qtd_periodicos', 'qtd_planos'];
    protected string $semFiltros = 'Todas as mídias';

    protected function relatorioPdf(): array
    {
        return [
            [
                ['titulo' => 'Cód.', 'largura' => '10%', 'classe' => 'num'],
                ['titulo' => 'Mídia', 'largura' => '54%'],
                ['titulo' => 'Periódicos', 'largura' => '12%', 'classe' => 'num'],
                ['titulo' => 'Planos de assinatura', 'largura' => '14%', 'classe' => 'num'],
                ['titulo' => 'Edições', 'largura' => '10%', 'classe' => 'num'],
            ],
            fn($r) => [$r->codigo, $r->nome, $r->qtd_periodicos, $r->qtd_planos, $r->qtd_edicoes],
        ];
    }

    protected function linhasPadrao(array $dados): array
    {
        $linhas = [['Código', 'Mídia', 'Periódicos', 'Planos de assinatura', 'Edições']];
        foreach ($dados as $r) {
            $linhas[] = [$r->codigo, $r->nome, $r->qtd_periodicos, $r->qtd_planos, $r->qtd_edicoes];
        }
        return $linhas;
    }

    protected function desenhosPlanilha(): array
    {
        return ['midia' => fn($c) => [['Mídia', fn($r) => $r->nome, false]]];
    }
}
