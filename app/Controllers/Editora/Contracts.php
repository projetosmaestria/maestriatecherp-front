<?php

namespace App\Controllers\Editora;

use App\Libraries\Exportacao;

/**
 * Editora > Vendas > Contrato (SAX desktop: EDITORA/untPlanoContrato.pas): contratos de assinatura, com as edições
 * enviadas e a enviar, o faturamento e a cobrança. API /editora/contratos.
 */
class Contracts extends Listagem_base
{
    protected const PERMISSAO = '017.01|019.01';
    protected const PERMISSAO_RELATORIO = '017.08|019.07';
    protected const TITULO = 'Contratos da Editora';
    protected const PAGINA = 'contracts';
    protected const ROTA = 'editora/contratos';
    protected const GRADE = 'editora_contratos';
    protected const COLUNAS = 'codigo,cliente,situacao,status,data_cadastro,inicio_vigencia,fim_vigencia,edicoes,valor';
    protected const FILTROS = ['texto', 'data_tipo', 'data_inicio', 'data_fim', 'situacao', 'status', 'cliente', 'empresa', 'periodico', 'avancado'];
    protected const ARQUIVO = 'contratos-da-editora';

    /** Permissão de cada ação da tela: sem ela o item aparece e o clique mostra o aviso (a API confere de novo). */
    private const ACOES = [
        'alterar' => '017.06', 'autorizar' => '017.11', 'faturar' => '019.16', 'enviar' => '019.16', 'edicoes' => '017.63', 'separar' => '019.18', 'status' => '017.56',
        'estornar' => '019.06', 'cancelar' => '019.25', 'excluir' => '017.07', 'imprimir' => '017.08|019.07', 'modelo' => '017.49', 'observacoes' => '017.20|019.15',
        'titulos' => '102.01', 'cobranca' => '113.01', 'email-boleto' => '033.20', 'historico-cliente' => '001.10',
    ];

    public function __construct()
    {
        parent::__construct();
        $this->scripts[] = '/plugins/moment/moment.min.js'; // janela Separar produtos
    }

    protected function contexto(): array
    {
        $avisos = array_map(fn($acao, $codigo) => bloqueio_permissao($codigo, 'data-aviso-' . $acao), array_keys(self::ACOES), self::ACOES);
        return parent::contexto() + ['avisos' => implode(' ', array_filter($avisos)), 'aviso_novo' => bloqueio_permissao('017.05')];
    }

    protected function desenhos(): array
    {
        return [
            'contrato' => fn($c) => [['Cód. cliente', fn($r) => $r->cliente, false], [$c->rotulo, fn($r) => $r->cliente_nome, true]],
            'situacao' => fn($c) => [[$c->rotulo, fn($r) => $r->situacao_nome, true]],
            'status'   => fn($c) => [[$c->rotulo, fn($r) => $r->status_nome, true]],
            'edicoes'  => fn($c) => [['Edições enviadas', fn($r) => $r->enviadas, false], ['Edições do contrato', fn($r) => $r->edicoes, false]],
        ];
    }

    protected function pdf(Exportacao $exportacao, string $arquivo, object $dados, string $filtros)
    {
        $colunas = [
            ['titulo' => 'Contrato', 'largura' => '7%', 'classe' => 'num'], ['titulo' => 'Cliente', 'largura' => '25%'], ['titulo' => 'Situação', 'largura' => '11%'], ['titulo' => 'Status', 'largura' => '12%'],
            ['titulo' => 'Data', 'largura' => '8%', 'classe' => 'num'], ['titulo' => 'Vigência', 'largura' => '15%', 'classe' => 'num'],
            ['titulo' => 'Edições', 'largura' => '7%', 'classe' => 'num'], ['titulo' => 'Valor', 'largura' => '8%', 'classe' => 'num direita'], ['titulo' => 'Vencido', 'largura' => '7%', 'classe' => 'num direita'],
        ];
        $linhas = array_map(fn($r) => [
            $r->codigo, ['texto' => $r->cliente_nome, 'sub' => $r->periodicos], $r->situacao_nome, $r->status_nome, self::data($r->data_cadastro),
            trim(self::data($r->inicio_vigencia) . ($r->fim_vigencia ? ' a ' . self::data($r->fim_vigencia) : '')), "$r->enviadas de $r->edicoes", self::valor($r->valor), self::valor($r->vencido),
        ], $dados->data);
        return $exportacao->pdf($arquivo, static::TITULO, $colunas, $linhas, $filtros, 'landscape');
    }
}
