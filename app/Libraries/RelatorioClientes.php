<?php

namespace App\Libraries;

/**
 * Relatório de clientes (botão Imprimir da consulta de clientes do SAX desktop): busca os dados em
 * GET /cliente/relatorio e monta o PDF (Listagem simples, Listagem detalhada, Ficha de cadastro ou Contatos,
 * agrupados por cidade ou vendedor) ou a planilha/CSV. Usado por Clients::relatorioGerar() (na hora, até
 * LIMITE_IMEDIATO clientes) e por Clients::relatorioProcessar() (segundo plano, gravando em disco).
 */
class RelatorioClientes
{
    public const LIMITE_IMEDIATO = 1000;

    // Parâmetros aceitos (repassados à API depois de limpos)
    private const PARAMETROS = [
        'tipo_relatorio', 'agrupar', 'ordem', 'nome_por', 'incluir_produtos', 'produtos_de', 'produtos_ate', 'tabela_preco',
        'incluir_credito', 'incluir_contatos', 'uf', 'cidade', 'codigo_de', 'codigo_ate', 'nome_de', 'nome_ate', 'vendedor',
        'forma_pagamento', 'atividade', 'pessoa', 'bloqueado', 'ativo', 'rede_grupo', 'subregiao', 'cadastro_de', 'cadastro_ate',
        'compra', 'compra_data', 'nunca_comprou', 'cliente_contato', 'midia', 'campanha', 'evento', 'falecimento_de',
        'falecimento_ate', 'contato_de', 'contato_ate', 'catalogo_de', 'catalogo_ate', 'frota',
        // Filtros trazidos da listagem
        'texto', 'tipo', 'estado', 'vendedor_id', 'rede_grupo_id', 'avancado',
    ];
    public const TITULOS = [
        'simples'   => 'Relação de clientes',
        'detalhada' => 'Relação de clientes detalhada',
        'ficha'     => 'Fichas de cadastro de clientes',
        'contatos'  => 'Contatos dos clientes',
    ];

    private $curl;

    public function __construct($curl)
    {
        $this->curl = $curl;
    }

    /** Só os parâmetros conhecidos, como texto curto (o filtro avançado pode ser maior). */
    public static function parametros(array $entrada): array
    {
        $saida = [];
        foreach (self::PARAMETROS as $nome) {
            $valor = trim((string) ($entrada[$nome] ?? ''));
            if ($valor !== '') {
                $saida[$nome] = mb_substr($valor, 0, $nome === 'avancado' ? 20000 : 200);
            }
        }
        return $saida;
    }

    /** Quantidade de clientes com os filtros: [status, total ou mensagem]. */
    public function contar(array $parametros): array
    {
        $resposta = $this->curl->request('GET', 'cliente/relatorio', ['http_errors' => false, 'query' => $parametros + ['somente_total' => 1]]);
        $dados = json_decode((string) $resposta->getBody());
        return [$resposta->getStatusCode(), $resposta->getStatusCode() === 200 ? (int) ($dados->total ?? 0) : strip_tags($dados->message ?? 'Não foi possível contar os clientes.')];
    }

    /**
     * Gera o arquivo. Com $destino grava em disco e devolve o caminho; sem ele devolve a resposta para o navegador.
     * Erro da API vira \RuntimeException com a mensagem (código = status HTTP).
     */
    public function gerar(string $formato, array $parametros, string $filtros, ?string $destino = null)
    {
        $resposta = $this->curl->request('GET', 'cliente/relatorio', ['http_errors' => false, 'timeout' => 900, 'query' => $parametros]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            throw new \RuntimeException(strip_tags(str_replace('<br>', ' ', $dados->message ?? 'Não foi possível montar o relatório de clientes agora.')), $resposta->getStatusCode() ?: 502);
        }

        $tipo = $dados->tipo ?? 'simples';
        $exportacao = new Exportacao($this->curl);
        if ($destino !== null) {
            $exportacao->gravarEm($destino);
        }
        $arquivo = 'relatorio-clientes-' . date('Ymd-Hi');
        $opcoes = [
            'agrupar'  => in_array($parametros['agrupar'] ?? '', ['cidade', 'vendedor'], true) ? $parametros['agrupar'] : '',
            'fantasia' => ($parametros['nome_por'] ?? '') === 'fantasia',
            'tabela'   => !empty($parametros['tabela_preco']),
        ];

        if ($formato === 'pdf') {
            $corpo = view('general/clients/relatorio_pdf', ['tipo' => $tipo, 'clientes' => $dados->data, 'opcoes' => $opcoes]);
            return $exportacao->pdf($arquivo, self::TITULOS[$tipo] ?? self::TITULOS['simples'], [], [], $filtros, $tipo === 'ficha' ? 'portrait' : 'landscape', [
                'corpo' => $corpo, 'total' => count($dados->data),
            ]);
        }

        [$linhas, $colunasTexto] = $this->planilha($tipo, $dados->data, $opcoes);
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Clientes', $linhas, $filtros, $colunasTexto, $opcoes['agrupar'] ? 'C2' : 'B2');
    }

    /** Linhas da planilha: uma por cliente; por cliente e produto ou por cliente e contato quando o tipo pede. */
    private function planilha(string $tipo, array $clientes, array $opcoes): array
    {
        $grupo = $opcoes['agrupar'] === 'cidade' ? ['Cidade/UF', fn($c) => self::cidadeUf($c)] : ($opcoes['agrupar'] === 'vendedor' ? ['Vendedor', fn($c) => (string) ($c->vendedor ?? '')] : null);
        $base = [
            ['Código', fn($c) => (int) $c->codigo, false],
            ['Razão social / nome', fn($c) => (string) $c->nome, false],
            ['Nome fantasia / apelido', fn($c) => self::texto($c->apelido ?? ''), false],
        ];
        if ($tipo === 'contatos') {
            $colunas = array_merge($base, [
                ['Cidade/UF', fn($c) => self::cidadeUf($c), false],
                ['Contato', fn($c, $x) => (string) ($x->nome ?? ''), false],
                ['Setor', fn($c, $x) => (string) ($x->setor ?? ''), false],
                ['Telefone', fn($c, $x) => self::telefone($x->telefone ?? '') . (self::texto($x->ramal ?? '') ? ' r. ' . $x->ramal : ''), true],
                ['Celular', fn($c, $x) => self::telefone($x->celular ?? ''), true],
                ['E-mail', fn($c, $x) => (string) ($x->email ?? ''), false],
                ['Nascimento', fn($c, $x) => self::data($x->data_nasc ?? ''), false],
            ]);
            $filhos = fn($c) => $c->contatos ?? [];
        } elseif (!empty($clientes) && isset($clientes[0]->produtos)) {
            $colunas = array_merge($base, [
                ['Cidade/UF', fn($c) => self::cidadeUf($c), false],
                ['Produto', fn($c, $p) => $p ? (int) $p->produto : '', false],
                ['Descrição', fn($c, $p) => $p ? (string) $p->descricao : '', false],
                ['Referência', fn($c, $p) => $p ? (string) ($p->referencia ?? '') : '', true],
                ['Quantidade', fn($c, $p) => $p ? (float) $p->quantidade : '', false],
                ['Preço médio', fn($c, $p) => $p ? round((float) $p->unitario, 2) : '', false],
                ['Total', fn($c, $p) => $p ? round((float) $p->total, 2) : '', false],
                ['Última compra', fn($c, $p) => $p ? self::data($p->ultima ?? '') : '', false],
            ]);
            if ($opcoes['tabela']) {
                $colunas[] = ['Preço da tabela', fn($c, $p) => $p ? round((float) ($p->preco_tabela ?? 0), 2) : '', false];
            }
            $filhos = fn($c) => $c->produtos ?: [null];
        } else {
            $colunas = array_merge($base, [
                ['Pessoa', fn($c) => ($c->tipo ?? '') === 'F' ? 'Física' : 'Jurídica', false],
                ['CPF/CNPJ', fn($c) => (string) ($c->doc ?? ''), true],
                ['IE/RG', fn($c) => self::texto($c->rg ?? ''), true],
                ['Endereço', fn($c) => self::texto($c->endereco ?? ''), false],
                ['Número', fn($c) => self::texto($c->numero ?? ''), true],
                ['Complemento', fn($c) => self::texto($c->complemento ?? ''), false],
                ['Bairro', fn($c) => self::texto($c->bairro ?? ''), false],
                ['Cidade', fn($c) => (string) ($c->cidade ?? ''), false],
                ['UF', fn($c) => (string) ($c->estado ?? ''), false],
                ['CEP', fn($c) => preg_match('/[1-9]/', (string) ($c->cep ?? '')) ? $c->cep : '', true],
                ['Telefone', fn($c) => self::telefone($c->telefone ?? ''), true],
                ['Celular', fn($c) => self::telefone($c->celular ?? ''), true],
                ['E-mail', fn($c) => (string) ($c->email ?? ''), false],
                ['Vendedor', fn($c) => (string) ($c->vendedor ?? ''), false],
                ['Rede/grupo', fn($c) => (string) ($c->rede_grupo ?? ''), false],
                ['Atividade', fn($c) => (string) ($c->atividade ?? ''), false],
                ['Situação', fn($c) => ($c->ativo ?? 'S') === 'N' ? 'Inativo' : 'Ativo', false],
                ['Bloqueado', fn($c) => ($c->bloqueado ?? '') === 'S' ? 'Sim' : 'Não', false],
                ['Cadastro', fn($c) => self::data($c->data_cadastro ?? ''), false],
                ['Primeira compra', fn($c) => self::data($c->primeira_compra ?? ''), false],
                ['Última compra', fn($c) => self::ultimaCompra($c), false],
            ]);
            if ($tipo === 'ficha') {
                $colunas[] = ['Limite de crédito', fn($c) => (float) ($c->credito ?? 0), false];
                $colunas[] = ['Forma de pagamento', fn($c) => (string) ($c->forma_pagamento ?? ''), false];
                if (!empty($clientes) && isset($clientes[0]->consulta_credito)) {
                    $colunas[] = ['Serasa atualizado em', fn($c) => self::data($c->consulta_credito->serasa_atualizado ?? ''), false];
                    $colunas[] = ['Monitorado até', fn($c) => self::data($c->consulta_credito->monitorado_ate ?? ''), false];
                    $colunas[] = ['Pontualidade (%)', fn($c) => (float) ($c->consulta_credito->perc_pontual ?? 0), false];
                    $colunas[] = ['Maior acúmulo', fn($c) => (float) ($c->consulta_credito->maior_acumulo ?? 0), false];
                }
            }
            $filhos = fn($c) => [null];
        }
        if ($grupo) {
            array_unshift($colunas, [$grupo[0], $grupo[1], false]);
        }

        $linhas = [array_column($colunas, 0)];
        foreach ($clientes as $c) {
            foreach ($filhos($c) as $filho) {
                $linhas[] = array_map(fn($col) => ($col[1])($c, $filho), $colunas);
            }
        }
        $colunasTexto = [];
        foreach ($colunas as $i => $col) {
            if (!empty($col[2])) $colunasTexto[] = $i + 1;
        }
        return [$linhas, $colunasTexto];
    }

    public static function texto($t): string
    {
        return preg_match('/[\p{L}\p{N}]/u', (string) $t) ? trim((string) $t) : '';
    }

    public static function telefone($t): string
    {
        $d = preg_replace('/\D/', '', (string) $t);
        return strlen($d) >= 10 && preg_match('/[1-9]/', substr($d, 2)) ? trim((string) $t) : '';
    }

    /** Última compra (cadastro): sem a 477.01/477.02 para o cliente a API manda ultima_compra_bloqueada = 'S'. */
    public static function ultimaCompra($c): string
    {
        return ($c->ultima_compra_bloqueada ?? 'N') === 'S' ? 'sem permissão' : self::data($c->ultima_compra ?? '');
    }

    public static function data($data): string
    {
        $dia = substr((string) $data, 0, 10);
        return preg_match('/^\d{4}-\d{2}-\d{2}$/', $dia) && $dia > '1900-01-01' ? implode('/', array_reverse(explode('-', $dia))) : '';
    }

    public static function cidadeUf($c): string
    {
        return trim(($c->cidade ?? '') . (!empty($c->estado) ? ' - ' . $c->estado : ''), ' -');
    }
}
