<?php

namespace App\Controllers\General;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Clientes > Alterações dinâmicas: troca vendedor, tabela de preço padrão, rede/grupo e situação de vários
 * clientes de uma vez (TForm_AlteraVendCli do desktop). A prévia e a gravação são da API
 * (controllers/geral/cliente_alteracao.js), que confere de novo todas as permissões.
 */
class Clients_bulk extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Cadastros > Colaboradores > Configurar Permissões > Cadastros > Clientes > 1012 - Alterações dinâmicas de clientes
    private const PERMISSAO_ACESSAR = '1012.01';

    public function __construct() {
        $this->styles = [
            '/plugins/toastr/toastr.min.css'
        ];

        $this->scripts = [
            '/plugins/toastr/toastr.min.js'
        ];

        $this->context = [
            'pagetitle' => "Alterações dinâmicas de clientes",
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];

        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    public function index() {
        if ($negado = sem_permissao(self::PERMISSAO_ACESSAR)) {
            return $negado;
        }

        $this->styles[] = '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css';
        // Filtro avançado de clientes: escolha de campos e valores com busca (select2)
        $this->styles[] = '/plugins/select2/css/select2.min.css';
        $this->styles[] = '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css';
        array_unshift($this->scripts,
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
            '/plugins/datatables-checkboxes/js/dataTables.checkboxes.min.js',
            '/plugins/select2/js/select2.full.min.js',
            '/plugins/select2/js/i18n/pt-BR.js'
        );
        $this->scripts_m[] = '/dist/js/general/clients_bulk/index.js';
        $this->context['estados'] = get_uf();
        // Sem "Ver clientes de outros vendedores" a lista já vem só com a carteira do usuário
        $this->context['ve_outros'] = has_permission('001.18');
        // Filtro "Compras" (pelas notas): 477.01; o vendedor que vê outros vendedores precisa também da 477.02 (a API confere)
        $usuario = session()->get('user_data') ?? [];
        $vendedor = strtoupper(trim((string) ($usuario['tipo'] ?? ''))) === 'V' && !eh_supervisor($usuario['supervisor'] ?? 'N');
        $this->context['aviso_compras'] = bloqueio_permissao('477.01', 'data-aviso-compras')
            ?: ($vendedor && $this->context['ve_outros'] ? bloqueio_permissao('477.02', 'data-aviso-compras') : '');
        return $this->tela('general/clients_bulk/index');
    }

    /**
     * Exporta a prévia (cliente a cliente, de → para) com a seleção e os valores novos da tela.
     * GET general/clients_bulk/exportar/{csv|xlsx|pdf}?selecao=<json>&incluir=1,2&alteracoes=<json>&descricao=
     * A prévia tem no máximo 500 clientes (limite da alteração), então o arquivo sai sempre na hora.
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = sem_permissao(self::PERMISSAO_ACESSAR, 'general/clients_bulk')) {
            return $negado;
        }

        $selecao = json_decode((string) $this->request->getGet('selecao'), true);
        $alteracoes = json_decode((string) $this->request->getGet('alteracoes'), true);
        $incluir = array_values(array_filter(array_map('intval', explode(',', (string) $this->request->getGet('incluir')))));
        if (!is_array($selecao) || !is_array($alteracoes)) {
            return $this->response->setStatusCode(422)->setBody('Monte a prévia antes de exportar. Volte, escolha os clientes e o que alterar e clique em "Ver prévia".');
        }

        $resposta = $this->curl->request('POST', 'cliente/alteracao_dinamica/previa', [
            'http_errors' => false,
            'timeout' => 120,
            'json' => ['selecao' => $selecao, 'incluir' => $incluir, 'alteracoes' => $alteracoes, 'offset' => 0, 'limit' => -1],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        $status = $resposta->getStatusCode();
        if (in_array($status, [403, 422], true)) {
            return $this->response->setStatusCode($status)->setBody(strip_tags(str_replace('<br>', ' ', $dados->message ?? 'Não foi possível montar a prévia.')) . ' Volte, ajuste e exporte de novo.');
        }
        if ($status !== 200 || !isset($dados->itens)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação da prévia agora. Volte e tente novamente.');
        }

        $campos = ['vendedor' => 'Vendedor', 'tabela' => 'Tabela de preço padrão', 'rede' => 'Rede/grupo', 'ativo' => 'Situação'];
        $escolhidos = array_values(array_filter(array_keys($campos), fn($c) => isset($dados->novos->{$c})));
        $bloqueados = array_map(fn($b) => (int) $b->codigo, $dados->bloqueados ?? []);
        $resultado = function ($i) use ($bloqueados) {
            if (in_array((int) $i->codigo, $bloqueados, true)) {
                return 'Bloqueado (carteira)';
            }
            return $i->ignorado ? 'Já está com o valor novo' : 'Será alterado';
        };
        $mudanca = function ($i, $campo) {
            foreach ($i->mudancas as $m) {
                if ($m->campo === $campo) {
                    return [$m->de, $m->para];
                }
            }
            return ['', ''];
        };

        $descricao = 'Novos valores: ' . implode(' · ', array_map(fn($c) => $campos[$c] . ': ' . $dados->novos->{$c}, $escolhidos))
            . ' · ' . $dados->total . ' cliente(s): ' . $dados->alterar . ' a alterar, ' . $dados->ignorados . ' já com o valor novo';
        $filtrosTela = mb_substr(trim((string) $this->request->getGet('descricao')), 0, 1000);
        if ($filtrosTela !== '') {
            $descricao .= ' · Seleção: ' . $filtrosTela;
        }
        $arquivo = 'alteracao-dinamica-clientes-' . date('Ymd-Hi');
        $exportacao = new Exportacao($this->curl);

        if ($formato === 'pdf') {
            $largura = (int) floor(56 / max(1, count($escolhidos)));
            $colunas = array_merge(
                [['titulo' => 'Cód.', 'largura' => '6%', 'classe' => 'num'], ['titulo' => 'Cliente', 'largura' => '24%']],
                array_map(fn($c) => ['titulo' => $campos[$c] . ' (de → para)', 'largura' => $largura . '%'], $escolhidos),
                [['titulo' => 'Resultado', 'largura' => '14%']]
            );
            $linhas = array_map(function ($i) use ($escolhidos, $mudanca, $resultado) {
                $linha = [$i->codigo, ['texto' => $i->titulo, 'sub' => $i->cidade]];
                foreach ($escolhidos as $c) {
                    [$de, $para] = $mudanca($i, $c);
                    $linha[] = $de === '' && $para === '' ? '—' : $de . ' → ' . $para;
                }
                $linha[] = $resultado($i);
                return $linha;
            }, $dados->itens);
            return $exportacao->pdf($arquivo, 'Prévia da alteração dinâmica de clientes', $colunas, $linhas, $descricao, 'landscape');
        }

        $cabecalho = ['Código', 'Cliente', 'Razão social / nome', 'Cidade/UF'];
        foreach ($escolhidos as $c) {
            $cabecalho[] = $campos[$c] . ' atual';
            $cabecalho[] = $campos[$c] . ' novo';
        }
        $cabecalho[] = 'Incluído da mesma rede/grupo';
        $cabecalho[] = 'Resultado';
        $linhas = [$cabecalho];
        foreach ($dados->itens as $i) {
            $linha = [$i->codigo, $i->titulo, $i->nome, $i->cidade];
            foreach ($escolhidos as $c) {
                [$de, $para] = $mudanca($i, $c);
                $linha[] = $de;
                $linha[] = $para;
            }
            $linha[] = !empty($i->incluido_rede) ? 'Sim' : 'Não';
            $linha[] = $resultado($i);
            $linhas[] = $linha;
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Alteração dinâmica', $linhas, $descricao, [], 'C2');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
