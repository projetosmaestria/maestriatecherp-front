<?php

namespace App\Controllers\Editora;

use App\Libraries\Exportacao;
use App\Libraries\TabelaPdf;

/**
 * Editora > Relatórios > Relatórios de contrato (SAX desktop: u_relatorioContratos.pas): analítico, primeiro envio e os
 * sintéticos por data e por cliente. API /editora/relatorio_contratos.
 */
class Contract_reports extends Relatorio_base
{
    protected const PERMISSAO = '017.08';
    protected const TITULO = 'Relatórios de contrato';
    protected const PAGINA = 'contract_reports';
    protected const ROTA = 'editora/relatorio_contratos';
    protected const FILTROS = [
        'modelo', 'agrupar', 'ordenar', 'exibir', 'cadastro_inicio', 'cadastro_fim', 'aprovacao_inicio', 'aprovacao_fim', 'cancelamento_inicio', 'cancelamento_fim', 'vigencia_inicio', 'vigencia_fim',
        'assinatura_inicio', 'assinatura_fim', 'empresa', 'cliente', 'responsavel', 'vendedor', 'captador', 'operador', 'situacoes', 'status', 'periodico', 'inadimplentes',
    ];
    protected const ARQUIVO = 'relatorio-de-contratos';

    private const TITULOS = ['ANALITICO' => 'Contratos (analítico)', 'PRIMEIRO_ENVIO' => 'Contratos para o primeiro envio', 'SINTETICO_DATA' => 'Contratos por data', 'SINTETICO_CLIENTE' => 'Contratos por cliente'];

    /** Colunas de cada modelo: [título, campo, tipo (texto|data|valor|inteiro), largura no PDF]. */
    private const COLUNAS = [
        'ANALITICO' => [
            ['Contrato', 'codigo', 'inteiro', 6], ['Cliente', 'cliente_nome', 'texto', 22], ['Periódicos', 'periodicos', 'texto', 14], ['Situação', 'situacao_nome', 'texto', 10], ['Status', 'status_nome', 'texto', 11],
            ['Vendedor', 'vendedor_nome', 'texto', 12], ['Cadastro', 'data_cadastro', 'data', 7], ['Fim no cadastro', 'fim_vigencia', 'data', 7], ['Valor', 'valor', 'valor', 6], ['Vencido', 'vencido', 'valor', 5],
        ],
        'PRIMEIRO_ENVIO' => [
            ['Contrato', 'codigo', 'inteiro', 7], ['Cliente', 'cliente_nome', 'texto', 23], ['Periódico', 'periodico_nome', 'texto', 14], ['Edição inicial', 'edicao_nome', 'texto', 18],
            ['Situação', 'situacao_nome', 'texto', 10], ['Forma de pagamento', 'forma_pagamento', 'texto', 10], ['Transportadora', 'transportadora', 'texto', 11], ['Valor', 'valor', 'valor', 7],
        ],
        'SINTETICO_DATA' => [['Periódico', 'periodico_nome', 'texto', 45], ['Cadastro', 'data_cadastro', 'data', 20], ['Contratos', 'contratos', 'inteiro', 15], ['Valor', 'valor', 'valor', 20]],
        'SINTETICO_CLIENTE' => [
            ['Contrato', 'codigo', 'inteiro', 8], ['Cliente', 'cliente_nome', 'texto', 27], ['Periódico', 'periodico_nome', 'texto', 21], ['Situação', 'situacao_nome', 'texto', 13],
            ['Status', 'status_nome', 'texto', 13], ['Cadastro', 'data_cadastro', 'data', 9], ['Valor', 'valor', 'valor', 9],
        ],
    ];

    /** Listas do analítico: título e colunas (mesmo formato). */
    private const LISTAS = [
        'assinaturas' => ['Assinaturas', [['Periódico', 'periodico', 'texto', 45], ['Edições', 'edicoes', 'inteiro', 15], ['Edição inicial', 'edicao_inicial', 'texto', 40]]],
        'edicoes'     => ['Edições', [['Cód.', 'produto', 'inteiro', 10], ['Edição', 'nome', 'texto', 50], ['Envio', 'envio', 'envio', 15], ['Quantidade', 'quantidade', 'quantidade', 10], ['Total', 'total', 'valor', 15]]],
        'produtos'    => ['Produtos', [['Cód.', 'produto', 'inteiro', 10], ['Produto', 'nome', 'texto', 50], ['Quantidade', 'quantidade', 'quantidade', 13], ['Unitário', 'unitario', 'valor', 13], ['Total', 'total', 'valor', 14]]],
        'servicos'    => ['Serviços', [['Cód.', 'servico', 'inteiro', 10], ['Serviço', 'nome', 'texto', 50], ['Quantidade', 'quantidade', 'quantidade', 13], ['Unitário', 'unitario', 'valor', 13], ['Total', 'total', 'valor', 14]]],
        'parcelas'    => ['Parcelas', [['Parcela', 'parcela', 'inteiro', 20], ['Vencimento', 'vencimento', 'data', 30], ['Faturada', 'faturado', 'sim_nao', 25], ['Valor', 'total', 'valor', 25]]],
        'vencidos'    => ['Parcelas vencidas', [['Documento', 'documento', 'texto', 30], ['Parcela', 'parcela', 'inteiro', 15], ['Vencimento', 'vencimento', 'data', 20], ['Dias', 'dias', 'inteiro', 15], ['Em aberto', 'total', 'valor', 20]]],
    ];

    /** Colunas do modelo com o grupo na frente, para a planilha. */
    private function colunasDaPlanilha(string $modelo): array
    {
        return array_merge([['Grupo', 'grupo', 'texto', 0]], self::COLUNAS[$modelo]);
    }

    protected function linhas(object $dados): array
    {
        return $this->aba($this->colunasDaPlanilha($dados->modelo), $dados->data)['linhas'];
    }

    /** Planilha: o relatório e, no analítico, uma aba por lista marcada, com o contrato na primeira coluna. */
    protected function xlsx(Exportacao $exportacao, string $arquivo, object $dados, string $filtros)
    {
        $titulo = self::TITULOS[$dados->modelo];
        $abas = [$titulo => $this->aba($this->colunasDaPlanilha($dados->modelo), $dados->data)];
        foreach (self::LISTAS as $chave => [$nome, $colunas]) {
            $itens = [];
            foreach ($dados->data as $contrato) {
                foreach ($contrato->$chave ?? [] as $item) {
                    $item->contrato = $contrato->codigo;
                    $item->cliente_nome = $contrato->cliente_nome;
                    $itens[] = $item;
                }
            }
            if ($itens) {
                $abas[$nome] = $this->aba(array_merge([['Contrato', 'contrato', 'inteiro', 0], ['Cliente', 'cliente_nome', 'texto', 0]], $colunas), $itens);
            }
        }
        return $exportacao->xlsxAbas($arquivo, $titulo, $abas, $filtros);
    }

    protected function pdf(Exportacao $exportacao, string $arquivo, object $dados, string $filtros)
    {
        $corpo = $dados->cortado ? '<p class="nota">O relatório sai com os primeiros ' . self::inteiro($dados->limite) . ' registros. Reduza o período para ver os demais.</p>' : '';
        foreach ($this->porGrupo($dados->data) as $grupo => $registros) {
            $corpo .= $grupo !== '' ? '<h2>' . esc((string) $grupo) . '</h2>' : '';
            $corpo .= $this->temListas($registros) ? $this->contratosComListas($dados->modelo, $registros) : $this->tabela(self::COLUNAS[$dados->modelo], $registros, true);
        }
        $t = $dados->totais;
        $corpo .= '<p class="nota"><strong>Total geral:</strong> ' . self::contar($t->contratos, 'contrato', 'contratos') . ', ' . self::valor($t->valor)
            . ($t->vencido > 0 ? ', com ' . self::valor($t->vencido) . ' vencidos em aberto' : '') . '.</p>';
        $orientacao = $dados->modelo === 'SINTETICO_DATA' ? 'portrait' : 'landscape';
        return $exportacao->pdf($arquivo, self::TITULOS[$dados->modelo], [], [], $filtros, $orientacao, ['corpo' => $corpo, 'estilos' => TabelaPdf::ESTILOS, 'total' => (int) $dados->total]);
    }

    private function porGrupo(array $registros): array
    {
        $grupos = [];
        foreach ($registros as $r) {
            $grupos[$r->grupo][] = $r;
        }
        return $grupos;
    }

    private function temListas(array $registros): bool
    {
        foreach ($registros as $r) {
            if (!empty($r->observacoes) || array_filter(array_keys(self::LISTAS), fn($chave) => !empty($r->$chave))) {
                return true;
            }
        }
        return false;
    }

    private function contratosComListas(string $modelo, array $registros): string
    {
        $html = '';
        foreach ($registros as $r) {
            $html .= $this->tabela(self::COLUNAS[$modelo], [$r]);
            if (!empty($r->observacoes)) {
                $html .= '<p class="nota"><strong>Observações:</strong> ' . nl2br(esc($r->observacoes)) . '</p>';
            }
            foreach (self::LISTAS as $chave => [$nome, $colunas]) {
                $html .= empty($r->$chave) ? '' : '<h3>' . $nome . '</h3>' . $this->tabela($colunas, $r->$chave);
            }
            $html .= '<br>';
        }
        return $html;
    }
}
