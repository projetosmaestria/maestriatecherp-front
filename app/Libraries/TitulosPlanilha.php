<?php

namespace App\Libraries;

/**
 * Planilhas "com rateios" (Recebimentos e Pagamentos) e "de cheques" (Pagamentos): as do menu Exportar das consultas do
 * SAX desktop, com os filtros da tela. As linhas vêm prontas da API (GET /contas_receber|contas_pagar/planilha/...).
 */
class TitulosPlanilha
{
    private const NOMES = [
        'R' => ['rota' => 'contas_receber', 'arquivo' => 'contas-a-receber', 'titulo' => 'Contas a receber'],
        'P' => ['rota' => 'contas_pagar', 'arquivo' => 'pagamentos', 'titulo' => 'Pagamentos'],
    ];

    /** Colunas: [título, chave da linha, formato texto|data|numero|sn, texto na planilha?]. */
    private static function colunas(string $tipo, string $planilha): array
    {
        $inicio = [['Empresa', 'filial'], ['Código', 'codigo'], ['Documento', 'documento', 'texto', true], ['Situação', 'situacao'],
            ['Lançamento', 'lancamento', 'data'], ['Vencimento', 'vencimento', 'data'], ['Pagamento', 'pagamento', 'data']];
        $rateio = [['Valor', 'valor', 'numero'], ['% do rateio', 'percentual', 'numero'], ['Plano financeiro', 'plano'], ['Descrição do plano', 'plano_nome'],
            ['Centro de custo', 'centro'], ['Descrição do centro', 'centro_nome'], ['Projeto', 'projeto_nome'], ['Atividade', 'atividade_nome'],
            ['Conta', 'conta', 'texto', true], ['Nome da conta', 'conta_nome']];
        $fim = [['Série', 'serie'], ['Tipo', 'tipo'], ['Descrição do tipo', 'tipo_nome'], ['Competência', 'competencia', 'texto', true]];
        if ($planilha === 'cheques') {
            return array_merge($inicio, [['Fornecedor', 'pessoa'], ['Razão social', 'nome'], ['CNPJ/CPF', 'cpf_cnpj', 'texto', true],
                ['Valor', 'valor', 'numero'], ['Valor pago', 'valor_pago', 'numero'], ['Juros', 'juros', 'numero'], ['Multa', 'multa', 'numero'], ['Desconto', 'desconto', 'numero'],
                ['Tipo de pagamento', 'tipo_nome'], ['Origem do cheque', 'cheque_origem'], ['Nº do cheque', 'cheque_numero', 'texto', true], ['Vencimento do cheque', 'cheque_vencimento', 'data'],
                ['Valor do cheque', 'cheque_valor', 'numero'], ['Histórico do cheque', 'cheque_historico']]);
        }
        if ($tipo === 'R') {
            return array_merge($inicio, [['Bloqueto', 'bloqueto', 'texto', true], ['Cliente', 'pessoa'], ['Nome', 'nome'], ['Nome fantasia', 'fantasia'], ['CNPJ/CPF', 'cpf_cnpj', 'texto', true], ['Telefone', 'telefone', 'texto', true]],
                $rateio, [['Vendedor', 'vendedor'], ['Nome do vendedor', 'vendedor_nome']], $fim, [['Remessa', 'remessa', 'texto', true]]);
        }
        return array_merge($inicio, [['Fornecedor', 'pessoa'], ['Razão social', 'nome'], ['Nome fantasia', 'fantasia'], ['CNPJ/CPF', 'cpf_cnpj', 'texto', true], ['Telefone', 'telefone', 'texto', true]],
            $rateio, $fim, [['Aceite', 'aceite', 'sn']]);
    }

    /**
     * $query: filtros e ordem no formato da listagem da API. Devolve o arquivo ou a resposta com a mensagem do erro.
     */
    public static function gerar($curl, $response, string $tipo, string $planilha, string $formato, array $query, string $descricao)
    {
        $n = self::NOMES[$tipo];
        $resposta = $curl->request('GET', $n['rota'] . '/planilha/' . $planilha, ['http_errors' => false, 'timeout' => 300, 'query' => $query]);
        $dados = json_decode((string) $resposta->getBody());
        $status = $resposta->getStatusCode();
        if ($status !== 200 || !isset($dados->data)) {
            $mensagem = html_entity_decode(strip_tags(str_replace('<br>', ' ', (string) ($dados->message ?? 'Não foi possível gerar a planilha agora. Volte e tente novamente.'))), ENT_QUOTES, 'UTF-8');
            return $response->setStatusCode($status === 200 ? 502 : $status)->setContentType('text/plain; charset=UTF-8')->setBody($mensagem);
        }
        $colunas = self::colunas($tipo, $planilha);
        $valor = function ($linha, array $c) {
            $v = $linha->{$c[1]} ?? '';
            switch ($c[2] ?? 'texto') {
                case 'data': return $v ? date('d/m/Y', strtotime((string) $v)) : '';
                case 'numero': return (float) $v;
                case 'sn': return $v ? 'Sim' : 'Não';
            }
            if ($c[1] === 'cheque_origem') return $v === 'terceiro' ? 'De terceiros' : 'Próprio';
            // Código zerado é "sem vínculo"
            return $v === 0 ? '' : $v;
        };
        $linhas = [array_column($colunas, 0)];
        foreach ($dados->data as $l) {
            $linhas[] = array_map(fn($c) => $valor($l, $c), $colunas);
        }
        // Colunas gravadas como texto, contadas a partir de 1
        $texto = array_map(fn($i) => $i + 1, array_keys(array_filter($colunas, fn($c) => !empty($c[3]))));
        $sufixo = $planilha === 'cheques' ? ['-cheques-', ' com cheques'] : ['-rateios-', ' com rateios'];
        $arquivo = $n['arquivo'] . $sufixo[0] . date('Ymd-Hi');
        $exportacao = new Exportacao($curl);
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, $n['titulo'] . $sufixo[1], $linhas, $descricao, $texto, 'D2');
    }
}
