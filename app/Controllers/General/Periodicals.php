<?php

namespace App\Controllers\General;

/**
 * Editora > Cadastro > Periódicos (TfrmPeriodico do desktop, permissão 403), com os planos de assinatura.
 * API: editora/periodico. As edições ("Gerar Edições" e a tela de Edições, 009) ficam para outra etapa.
 */
class Periodicals extends Editora_cadastro
{
    protected string $rota = 'periodicals';
    protected string $permissao = '403';
    protected string $endpoint = 'editora/periodico';
    protected string $telaGrid = 'editora_periodicos';
    protected string $titulo = 'Periódicos';
    protected string $arquivo = 'periodicos';
    protected array $ordenacoes = ['codigo', 'nome', 'tipo', 'periodicidade', 'editor', 'dia_publicacao', 'data_inicio', 'data_fim', 'valor_exemplar', 'situacao'];
    protected string $semFiltros = 'Todos os periódicos';
    protected array $filtrosRapidos = ['situacao' => ['S' => 'Situação: ativos', 'N' => 'Situação: inativos', '' => 'Situação: todos']];

    protected function relatorioPdf(): array
    {
        return [
            [
                ['titulo' => 'Cód.', 'largura' => '6%', 'classe' => 'num'],
                ['titulo' => 'Periódico', 'largura' => '24%'],
                ['titulo' => 'Tipo', 'largura' => '11%'],
                ['titulo' => 'Periodicidade', 'largura' => '11%'],
                ['titulo' => 'Editor', 'largura' => '16%'],
                ['titulo' => 'Dia', 'largura' => '5%', 'classe' => 'num'],
                ['titulo' => 'Início', 'largura' => '9%'],
                ['titulo' => 'Fim', 'largura' => '9%'],
                ['titulo' => 'Valor', 'largura' => '9%', 'classe' => 'num'],
            ],
            fn($r) => [
                $r->codigo, $r->nome . ($r->ativo === 'N' ? ' (inativo)' : ''), $r->tipo_nome, $r->periodicidade_nome, $r->editor_nome,
                $r->dia_publicacao ?: '', self::data($r->data_inicio), self::data($r->data_fim), self::moeda($r->valor_exemplar),
            ],
        ];
    }

    protected function linhasPadrao(array $dados): array
    {
        $linhas = [['Código', 'Periódico', 'Tipo', 'Periodicidade', 'Editor', 'Dia de publicação', 'Início', 'Fim', 'Valor do exemplar', 'Situação']];
        foreach ($dados as $r) {
            $linhas[] = [
                $r->codigo, $r->nome, $r->tipo_nome, $r->periodicidade_nome, $r->editor_nome, $r->dia_publicacao ?: '',
                self::data($r->data_inicio), self::data($r->data_fim), (float) $r->valor_exemplar, $r->ativo === 'N' ? 'Inativo' : 'Ativo',
            ];
        }
        return $linhas;
    }

    protected function desenhosPlanilha(): array
    {
        return ['periodico' => fn($c) => [['Periódico', fn($r) => $r->nome, false]]];
    }
}
