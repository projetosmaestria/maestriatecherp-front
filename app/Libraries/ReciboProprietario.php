<?php

namespace App\Libraries;

/**
 * Recibo do proprietário de uma ordem de repasse (desktop: u_relRepasseAlugueis.pas + relatorioReciboProprietario.fr3):
 * o PDF (um recibo por proprietário, com a logo e os dados da empresa da ordem, view realty/transfer_orders/recibo_pdf)
 * e o envio por e-mail (um e-mail por proprietário, com o PDF dele anexo). Usado pelas Ordens de repasse
 * (Transfer_orders, rotas /ordem_repasse/:id/recibo* da API, permissão 456.05) e pelo Relatório recibo do proprietário
 * (Owner_receipt_report, rotas /recibo_proprietario/ordem/:ordem/* da API, permissão 457.01): só os caminhos mudam.
 */
class ReciboProprietario
{
    private $curl;
    private array $rotas;

    /**
     * @param array $rotas caminhos da API da ordem: ['opcoes' => ..., 'recibo' => ..., 'emissao' => ..., 'enviar' => ...]
     */
    public function __construct($curl, array $rotas)
    {
        $this->curl = $curl;
        $this->rotas = $rotas;
    }

    /** Caminhos da API das Ordens de repasse (456.05). */
    public static function rotasDaOrdem(int $ordem): array
    {
        $base = 'ordem_repasse/' . $ordem . '/recibo';
        return ['opcoes' => $base . '/opcoes', 'recibo' => $base, 'emissao' => $base . '/emissao', 'enviar' => $base . '/enviar'];
    }

    /** Caminhos da API do Relatório recibo do proprietário (457.01). */
    public static function rotasDoRelatorio(int $ordem): array
    {
        $base = 'recibo_proprietario/ordem/' . $ordem;
        return ['opcoes' => $base . '/opcoes', 'recibo' => $base . '/recibo', 'emissao' => $base . '/emissao', 'enviar' => $base . '/enviar'];
    }

    /** Parâmetros do recibo vindos da tela (GET ou corpo do envio), no formato da API. */
    public static function parametros($p): array
    {
        $p = (array) $p;
        $data = fn($v) => preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) $v) ? (string) $v : '';
        return array_filter([
            'data_pagamento'   => $data($p['data_pagamento'] ?? ''),
            'proprietario'     => (int) ($p['proprietario'] ?? 0),
            'tipo_pessoa'      => in_array((int) ($p['tipo_pessoa'] ?? 0), [1, 2], true) ? (int) $p['tipo_pessoa'] : 0,
            'data_faturamento' => $data($p['data_faturamento'] ?? ''),
            'referencia'       => trim((string) ($p['referencia'] ?? '')),
        ], fn($v) => $v !== '' && $v !== 0) + ['tipo_pessoa' => 0];
    }

    /**
     * PDF dos recibos com os parâmetros da tela; com a ordem faturada grava a emissão (data e usuário), como o desktop
     * ao exibir o recibo (a API confere a situação). Erro da API: texto simples com o status (403, 404, 422 ou 502).
     */
    public function pdf(array $parametros)
    {
        [$status, $dados] = $this->api('GET', $this->rotas['recibo'], ['query' => $parametros]);
        if ($status !== 200 || !isset($dados->recibos)) {
            $mensagem = strip_tags(str_replace(['<br>', '<br/>'], ' ', (string) ($dados->message ?? '')));
            return service('response')->setStatusCode(in_array($status, [403, 404, 422], true) ? $status : 502)
                ->setContentType('text/plain; charset=utf-8')
                ->setBody($mensagem !== '' ? $mensagem : 'Não foi possível gerar o recibo do proprietário agora. Volte e tente novamente.');
        }
        $resposta = $this->desenhar(new Exportacao($this->curl), $dados);
        if (($dados->ordem->situacao ?? '') === 'F' && $dados->recibos) {
            $this->api('POST', $this->rotas['emissao'], ['json' => [
                'proprietario' => $parametros['proprietario'] ?? 0, 'tipo_pessoa' => $parametros['tipo_pessoa'] ?? 0,
                'referencia' => $dados->parametros->referencia, 'data_faturamento' => $dados->parametros->data_faturamento,
            ]]);
        }
        return $resposta;
    }

    /**
     * Envia o recibo por e-mail a cada proprietário escolhido (ou a todos os do filtro), um e-mail por proprietário com o
     * PDF anexo, pelo servidor do financeiro da empresa da ordem (a API envia e grava a data do envio).
     * $corpo: { proprietarios: [712] | "712,4" | vazio = todos, data_pagamento, tipo_pessoa, data_faturamento, referencia,
     *   modelo (id do modelo de e-mail), mensagem, somente_montar }
     * Devolve [status, { enviados, falhas: [{ proprietario, nome, motivo }], resultados: [...], message }].
     */
    public function enviar(array $corpo): array
    {
        $parametros = self::parametros($corpo);
        if (empty($parametros['data_pagamento'])) {
            return [422, ['message' => 'Você deve digitar uma data para pagamento.']];
        }
        unset($parametros['proprietario']);
        $escolhidos = array_values(array_filter(array_map('intval', is_array($corpo['proprietarios'] ?? null)
            ? $corpo['proprietarios'] : explode(',', (string) ($corpo['proprietarios'] ?? '')))));
        $somenteMontar = in_array($corpo['somente_montar'] ?? false, [true, 'S', '1', 1], true);
        session()->close(); // vários envios: não prende a sessão do usuário

        [$status, $opcoes] = $this->api('GET', $this->rotas['opcoes'], ['query' => ['tipo_pessoa' => $parametros['tipo_pessoa']]]);
        if ($status !== 200 || !isset($opcoes->proprietarios)) {
            return [$status ?: 502, ['message' => strip_tags($opcoes->message ?? 'Não foi possível carregar os proprietários do recibo.'), 'permissao' => $opcoes->permissao ?? null]];
        }
        $lista = array_values(array_filter($opcoes->proprietarios, fn($p) => !$escolhidos || in_array((int) $p->proprietario, $escolhidos, true)));
        if (!$lista) {
            return [422, ['message' => 'Nenhum proprietário desta ordem tem recibo para enviar (só entram os proprietários com taxa de administração na pré-nota).']];
        }

        $resultados = [];
        $falhas = [];
        foreach ($lista as $p) {
            $nome = $p->proprietario . ' - ' . $p->nome;
            if (empty($p->email_valido)) {
                $falhas[] = ['proprietario' => (int) $p->proprietario, 'nome' => $p->nome, 'motivo' => 'O proprietário ' . $p->proprietario . '-' . $p->nome . ' não possui um e-mail válido, favor verificar!'];
                continue;
            }
            [$st, $dados] = $this->api('GET', $this->rotas['recibo'], ['query' => ['proprietario' => (int) $p->proprietario] + $parametros]);
            if ($st !== 200 || empty($dados->recibos)) {
                $falhas[] = ['proprietario' => (int) $p->proprietario, 'nome' => $p->nome, 'motivo' => $st === 200 ? 'Sem movimento nesta ordem.' : strip_tags($dados->message ?? 'Erro ao montar o recibo.')];
                continue;
            }
            $arquivo = tempnam(sys_get_temp_dir(), 'recibo');
            $this->desenhar((new Exportacao($this->curl))->gravarEm($arquivo), $dados);
            $pdf = base64_encode((string) file_get_contents($arquivo));
            @unlink($arquivo);
            [$st, $envio] = $this->api('POST', $this->rotas['enviar'], ['timeout' => 90, 'json' => [
                'proprietario' => (int) $p->proprietario, 'modelo' => (int) ($corpo['modelo'] ?? 0), 'mensagem' => (string) ($corpo['mensagem'] ?? ''),
                'pdf' => $pdf, 'somente_montar' => $somenteMontar,
            ]]);
            if ($st !== 200) {
                $falhas[] = ['proprietario' => (int) $p->proprietario, 'nome' => $p->nome, 'motivo' => strip_tags($envio->message ?? 'Erro ao enviar o e-mail.')];
                continue;
            }
            $resultados[] = ['proprietario' => (int) $p->proprietario, 'nome' => $nome, 'enviado' => !empty($envio->enviado), 'mensagem' => $envio->mensagem ?? null];
        }
        $enviados = count(array_filter($resultados, fn($r) => $r['enviado']));
        return [200, [
            'enviados' => $enviados, 'falhas' => $falhas, 'resultados' => $resultados,
            'message' => $somenteMontar ? count($resultados) . ' mensagem(ns) montada(s), sem envio.'
                : ($enviados ? 'Email enviado com sucesso! (' . $enviados . ' de ' . count($lista) . ')' : 'Nenhum e-mail foi enviado.') . ($falhas ? ' ' . count($falhas) . ' proprietário(s) com problema.' : ''),
        ]];
    }

    /** PDF dos recibos (um por proprietário) com o layout próprio, a logo e os dados da empresa da ordem. */
    private function desenhar(Exportacao $exportacao, $dados)
    {
        $html = view('realty/transfer_orders/recibo_pdf', [
            'd' => $dados,
            'logo' => $exportacao->logoDaEmpresa($dados->empresa->codigo ?? 0),
            'usuario' => session()->get('user_data')['nome'] ?? '',
        ]);
        return $exportacao->pdfHtml('recibo-proprietario-ordem-' . $dados->ordem->numero, $html, 'portrait', 'Ordem: ' . $dados->ordem->numero);
    }

    /** Chamada à API: [status, corpo decodificado]. */
    private function api(string $metodo, string $caminho, array $opcoes = []): array
    {
        $resposta = $this->curl->request($metodo, $caminho, ['http_errors' => false, 'timeout' => $opcoes['timeout'] ?? 120] + $opcoes);
        return [$resposta->getStatusCode(), json_decode((string) $resposta->getBody())];
    }
}
