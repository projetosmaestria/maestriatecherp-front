<?php

namespace App\Controllers\Param;

use App\Libraries\Exportacao;

/**
 * Parâmetros > Assistentes conectados: os assistentes de IA (Claude, ChatGPT) que consultam o Maestria ERP, o que cada um
 * consultou e o cancelamento. Com a 1073.01, o usuário vê os dele; com a 1073.03, os de todos. API /assistentes. Usa a
 * página e a exportação de Events_base; a autorização é App\Controllers\Assistente.
 */
class Assistentes extends Events_base
{
    // 1073 - Assistentes de IA: 01 Conectar assistente, 03 Ver e cancelar conexões de todos (criada pelo Maestria ERP)
    protected const PERMISSAO = '1073.01';
    protected const PERMISSAO_RELATORIO = '1073.01';
    private const PERMISSAO_TODOS = '1073.03';
    protected const TITULO = 'Assistentes conectados';
    protected const PAGINA = 'assistentes';
    protected const ROTA = 'assistentes';
    protected const COLUNAS = 'colaborador,assistente,situacao,data_autorizacao,ultimo_uso,validade';
    protected const FILTROS = ['texto', 'situacao', 'avancado'];
    protected const ARQUIVO = 'assistentes-conectados';
    protected const RELATORIO = 'Assistentes de IA conectados';

    /** Qualquer uma das duas permissões abre a tela; a API limita o que cada uma mostra. */
    protected function negado(string $permissao)
    {
        return has_permission(self::PERMISSAO_TODOS) ? null : parent::negado($permissao);
    }

    protected function contexto(): array
    {
        $this->styles[] = '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css';
        $this->scripts[] = '/plugins/datatables-checkboxes/js/dataTables.checkboxes.min.js';
        return ['aviso_exportar' => ''];
    }

    protected function desenhos(): array
    {
        $texto = fn(string $campo) => fn($c) => [[$c->rotulo, fn($r) => (string) ($r->$campo ?? ''), true]];
        return [
            'colaborador' => $texto('colaborador'),
            'assistente'  => $texto('assistente_nome'),
            'situacao'    => $texto('situacao_nome'),
            'motivo'      => $texto('motivo_nome'),
            'data_hora'   => fn($c) => [[$c->rotulo, fn($r) => self::dataHora($r->{$c->dado} ?? null), true]],
        ];
    }

    protected function pdf(Exportacao $exportacao, string $arquivo, array $registros, string $filtros)
    {
        $colunas = [
            ['titulo' => 'Colaborador', 'largura' => '28%'],
            ['titulo' => 'Assistente', 'largura' => '14%'],
            ['titulo' => 'Situação', 'largura' => '20%'],
            ['titulo' => 'Autorizada em', 'largura' => '14%'],
            ['titulo' => 'Último uso', 'largura' => '14%'],
            ['titulo' => 'Vale até', 'largura' => '10%'],
        ];
        $linhas = array_map(fn($r) => [
            $r->colaborador, $r->assistente_nome, ['texto' => $r->situacao_nome, 'sub' => $r->motivo_nome],
            self::dataHora($r->data_autorizacao), self::dataHora($r->ultimo_uso), self::data($r->validade),
        ], $registros);
        return $exportacao->pdf($arquivo, self::RELATORIO, $colunas, $linhas, $filtros);
    }
}
