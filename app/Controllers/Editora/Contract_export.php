<?php

namespace App\Controllers\Editora;

/**
 * Editora > Relatórios > Exportar contratos (SAX desktop: uFrmExportarContratosAssinaturas.pas): contratos do período
 * com os contatos do cliente, em planilha. API /editora/exportar_contratos.
 */
class Contract_export extends Relatorio_base
{
    protected const PERMISSAO = '017.64';
    protected const TITULO = 'Exportar contratos';
    protected const PAGINA = 'contract_export';
    protected const ROTA = 'editora/exportar_contratos';
    protected const FILTROS = ['cadastro_inicio', 'cadastro_fim', 'vendedor_contrato', 'vendedor_cliente', 'periodico', 'status', 'curso', 'produtos', 'servicos'];
    protected const ARQUIVO = 'contratos';
    protected const FORMATOS = ['csv', 'xlsx'];

    private $colunas;

    protected function parametros(string $formato): array
    {
        return ['limit' => 0, 'offset' => 0];
    }

    /** Catálogo de colunas da API: o mesmo da tela. */
    private function colunas(): array
    {
        if ($this->colunas === null) {
            [$opcoes] = $this->consultarApi(static::ROTA . '/opcoes', []);
            $this->colunas = (array) ($opcoes->colunas ?? []);
        }
        return $this->colunas;
    }

    protected function colunasTexto(object $dados): array
    {
        return array_keys(array_filter(array_merge([null], array_values($this->colunas())), fn($c) => $c && $c->tipo === 'texto'));
    }

    protected function linhas(object $dados): array
    {
        $colunas = $this->colunas();
        $linhas = [array_column($colunas, 'rotulo')];
        foreach ($dados->data as $registro) {
            $linhas[] = array_map(fn($campo) => $colunas[$campo]->tipo === 'data' ? self::data($registro->$campo) : (string) ($registro->$campo ?? ''), array_keys($colunas));
        }
        return $linhas;
    }
}
