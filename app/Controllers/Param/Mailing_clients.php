<?php

namespace App\Controllers\Param;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Parâmetros > Mala direta de clientes (SAX desktop: Utilitários > Etiquetas > Clientes, TForm_EtiqClientes).
 * Monta a página e a exportação da lista; a listagem e as etiquetas são feitas pelo JS na API (GET /mala_direta/clientes
 * e POST /etiquetas/gerar com a origem CLIENTE), que confere a permissão de novo. Como o desktop: tudo com a 086.01.
 */
class Mailing_clients extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Aba Venda e Faturamento > Utilitários > Etiquetas > 086 - Clientes
    private const PERMISSAO = '086.01';

    // Filtros aceitos pela API (os mesmos da tela); valores conferidos lá
    private const FILTROS = ['texto', 'cliente', 'codigo_de', 'codigo_ate', 'vendedor', 'rede_grupo', 'forma_pagamento', 'atividades', 'sem_atividade',
        'regioes', 'subregioes', 'sem_subregiao', 'aniversario_de', 'aniversario_ate', 'ativo', 'pessoa', 'cidade', 'estado', 'tipo', 'so_contatos',
        'nunca_faturou', 'compra', 'compra_data', 'endereco', 'ordem'];
    private const ENDERECOS = ['PRINCIPAL' => 'endereço principal', 'COBRANCA' => 'endereço de cobrança', 'ENTREGA' => 'endereço de entrega'];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Mala direta de clientes',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    public function index()
    {
        if ($negado = sem_permissao(self::PERMISSAO)) {
            return $negado;
        }
        $this->styles[] = '/plugins/select2/css/select2.min.css';
        $this->styles[] = '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css';
        array_unshift(
            $this->scripts,
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/select2/js/select2.full.min.js',
            '/plugins/select2/js/i18n/pt-BR.js'
        );
        $this->scripts_m[] = '/dist/js/param/mailing_clients/index.js';
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('param/mailing_clients/index', $this->context);
    }

    /**
     * Lista da mala direta (os mesmos filtros da tela) em planilha ou CSV, com o endereço escolhido.
     * GET param/mailing_clients/exportar/{csv|xlsx}?<filtros da API>&filtros_texto=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if (!has_permission(self::PERMISSAO)) {
            return $this->response->setStatusCode(403)->setBody(strip_tags(str_replace(['<br>', '&gt;'], ["\n", '>'], aviso_permissao(self::PERMISSAO))));
        }
        ini_set('memory_limit', '512M');
        set_time_limit(300);

        $query = [];
        foreach (self::FILTROS as $chave) {
            $valor = trim((string) $this->request->getGet($chave));
            if ($valor !== '') {
                $query[$chave] = mb_substr($valor, 0, 500);
            }
        }
        $resposta = $this->curl->request('GET', 'mala_direta/clientes/', ['http_errors' => false, 'timeout' => 180, 'query' => $query]);
        $dados = json_decode((string) $resposta->getBody());
        $status = $resposta->getStatusCode();
        if (in_array($status, [403, 422], true)) {
            $mensagem = strip_tags(str_replace(['<br>', '&gt;'], ["\n", '>'], $dados->message ?? 'Não foi possível exportar.'));
            return $this->response->setStatusCode($status)->setBody($status === 422 ? $mensagem . ' Volte, ajuste o filtro e exporte de novo.' : $mensagem);
        }
        if ($status !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação da mala direta agora. Volte e tente novamente.');
        }

        $socios = ($query['tipo'] ?? '') === 'SOCIOS';
        $cabecalho = ['Código', 'Nome', 'Apelido', 'Contato', 'CPF/CNPJ', 'RG/IE', 'Endereço', 'Complemento', 'Bairro', 'CEP', 'Cidade - UF', 'País',
            'Telefone', 'E-mail', 'Vendedor', 'Nascimento'];
        if ($socios) {
            array_push($cabecalho, 'Sócio', 'CPF do sócio', 'Nascimento do sócio');
        }
        $linhas = [$cabecalho];
        foreach ($dados->data as $c) {
            $linha = [(int) $c->cliente, $c->nome, $c->apelido, $c->contato, $c->documento, $c->ie_rg, $c->endereco, $c->complemento, $c->bairro, $c->cep,
                $c->cidade_uf, $c->pais, $c->telefone, $c->email, $c->vendedor_codigo ? $c->vendedor_codigo . ' - ' . $c->vendedor : '', $c->nascimento];
            if ($socios) {
                array_push($linha, $c->socio, $c->socio_cpf, $c->socio_nascimento);
            }
            $linhas[] = $linha;
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'mala-direta-clientes-' . date('Ymd-Hi');
        $descricao = $this->descreverFiltros($query, (string) $this->request->getGet('filtros_texto'), !empty($dados->truncado));
        // CPF/CNPJ, RG/IE, CEP e telefone como texto (sem perder zeros à esquerda)
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Mala direta de clientes', $linhas, $descricao, [5, 6, 10, 13], 'C2');
    }

    private function descreverFiltros(array $query, string $texto, bool $truncado): string
    {
        $partes = [($query['tipo'] ?? '') === 'SOCIOS' ? 'Sócios dos clientes' : 'Clientes', self::ENDERECOS[$query['endereco'] ?? 'PRINCIPAL'] ?? self::ENDERECOS['PRINCIPAL']];
        $texto = trim(strip_tags($texto));
        if ($texto !== '') {
            $partes[] = mb_strimwidth($texto, 0, 600, '…');
        }
        if ($truncado) {
            $partes[] = 'só os primeiros registros (refine os filtros)';
        }
        return implode(' · ', $partes);
    }
}
