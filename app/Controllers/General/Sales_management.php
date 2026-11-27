<?php

namespace App\Controllers\General;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Venda e Faturamento > Gestão de Vendas (o grupo Gestão Vendas do desktop). Os dados e as regras ficam na API
 * (/parametros_gestao_vendas e /gestao_vendas/...); aqui só as páginas e a exportação das listas.
 *
 *   parametros  Parâmetros (TFRM_CadastroParametrosGestaoVendas)                       709.01
 *   catalogos   Catálogos (TFRM_ConsultaCatalogos / TFRM_CadastroCatalogos)             479.01 (relatórios 479.05)
 *   frotas      Frotas (TFRM_ConsultaFrotas / TFRM_CadastroFrotas)                      481.01 (relatórios 481.05)
 *   lotes       Catálogos - Lotes (TFRM_ConsultaCatalogosLote, cadastro e etiquetas)   480.01 (relatórios 480.05)
 *   modelos     Configuração de Email (TFRM_ConsultaConfiguracaoModelosEmail)           484.01
 *   email       Enviar Email Personalizado (TFRM_EnviarEmailPersonalizado)              477.03
 */
class Sales_management extends BaseController
{
    protected $curl;

    /** Catálogos e Frotas: o mesmo cadastro simples (código, descrição, ativo). */
    private const SIMPLES = [
        'catalogos' => [
            'titulo' => 'Catálogos', 'singular' => 'catálogo', 'artigo' => 'o', 'api' => '/gestao_vendas/catalogos', 'ajuda' => 'saxweb-catalogos',
            'permissoes' => ['acessar' => '479.01', 'novo' => '479.02', 'alterar' => '479.03', 'excluir' => '479.04', 'relatorio' => '479.05'],
            'texto' => 'Os catálogos são enviados aos clientes em lotes (Catálogos - Lotes). Um catálogo em uso não pode ser excluído: deixe-o inativo.',
        ],
        'frotas' => [
            'titulo' => 'Frotas', 'singular' => 'frota', 'artigo' => 'a', 'api' => '/gestao_vendas/frotas', 'ajuda' => 'saxweb-frotas',
            'permissoes' => ['acessar' => '481.01', 'novo' => '481.02', 'alterar' => '481.03', 'excluir' => '481.04', 'relatorio' => '481.05'],
            'texto' => 'Os tipos de frota (veículos) informados no cadastro do cliente. Uma frota ligada a clientes não pode ser excluída: deixe-a inativa.',
        ],
    ];
    private const ESTILOS = ['/plugins/toastr/toastr.min.css'];
    private const SCRIPTS_GRID = [
        '/plugins/datatables/jquery.dataTables.min.js',
        '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
        '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
        '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
        '/plugins/toastr/toastr.min.js',
    ];

    public function __construct()
    {
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    private function pagina(string $view, string $titulo, string $js, array $dados = [], bool $grid = true)
    {
        return view('general/sales_management/' . $view, $dados + [
            'pagetitle' => $titulo,
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'styles' => self::ESTILOS,
            'scripts' => $grid ? self::SCRIPTS_GRID : ['/plugins/toastr/toastr.min.js'],
            'scripts_m' => ['/dist/js/general/sales_management/' . $js . '.js'],
        ]);
    }

    public function parametros()
    {
        if ($negado = sem_permissao('709.01')) {
            return $negado;
        }
        return $this->pagina('parametros', 'Parâmetros da Gestão de Vendas', 'parametros', [], false);
    }

    public function catalogos()
    {
        return $this->simples('catalogos');
    }

    public function frotas()
    {
        return $this->simples('frotas');
    }

    private function simples(string $chave)
    {
        $cfg = self::SIMPLES[$chave];
        if ($negado = sem_permissao($cfg['permissoes']['acessar'])) {
            return $negado;
        }
        return $this->pagina('cadastro_simples', $cfg['titulo'], 'cadastro_simples', ['tela' => $chave, 'cfg' => $cfg]);
    }

    public function lotes()
    {
        if ($negado = sem_permissao('480.01')) {
            return $negado;
        }
        return $this->pagina('lotes', 'Catálogos - Lotes', 'lotes');
    }

    public function modelos()
    {
        if ($negado = sem_permissao('484.01')) {
            return $negado;
        }
        return $this->pagina('modelos', 'Configuração de Email', 'modelos');
    }

    public function email()
    {
        // 477.03 = "Enviar Email Personalizado" (o menu do desktop conferia a 477.02 por engano)
        if ($negado = sem_permissao('477.03')) {
            return $negado;
        }
        return $this->pagina('email', 'Enviar Email Personalizado', 'email', [], false);
    }

    /**
     * Exporta a lista com os filtros da tela. GET general/sales_management/exportar/{catalogos|frotas|lotes}/{csv|xlsx|pdf}
     * ?<filtros>&ordem=&direcao=&descricao_filtros=
     */
    public function exportar($tela = '', $formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true) || !in_array($tela, ['catalogos', 'frotas', 'lotes'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        $permissao = $tela === 'lotes' ? '480.05' : self::SIMPLES[$tela]['permissoes']['relatorio'];
        if ($negado = sem_permissao($permissao)) {
            return $negado;
        }
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $query = ['offset' => 0, 'limit' => -1];
        foreach (['texto', 'ativo', 'catalogo', 'situacao', 'de', 'ate', 'usuario'] as $campo) {
            if ($g($campo) !== '') {
                $query[$campo] = $g($campo);
            }
        }
        if (in_array($g('ordem'), ['codigo', 'descricao', 'cadastro'], true)) {
            $query['ordem'] = json_encode([['campo' => $g('ordem'), 'ordem' => $g('direcao') === 'desc' ? 'desc' : 'asc']]);
        }
        $resposta = $this->curl->request('GET', 'gestao_vendas/' . $tela, ['http_errors' => false, 'query' => $query, 'timeout' => 300]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            $mensagem = strip_tags(str_replace('<br>', ' ', $dados->message ?? 'Não foi possível gerar a exportação agora.'));
            return $this->response->setStatusCode(in_array($resposta->getStatusCode(), [403, 422], true) ? $resposta->getStatusCode() : 502)->setBody($mensagem . ' Volte, ajuste e exporte de novo.');
        }
        $exportacao = new Exportacao($this->curl);
        $descricao = $g('descricao_filtros') !== '' ? mb_strimwidth($g('descricao_filtros'), 0, 600, '…') : 'Com os filtros da tela';
        $data = fn($v) => $v ? date('d/m/Y', strtotime($v)) : '';
        $total = number_format((int) $dados->total, 0, ',', '.');

        if ($tela === 'lotes') {
            $arquivo = 'lotes-catalogos-' . date('Ymd-Hi');
            $cabecalho = ['Lote', 'Catálogo', 'Cadastro', 'Vendedor', 'Clientes/contatos', 'Enviados', 'Envio', 'Enviado por'];
            $linhas = array_map(fn($r) => [(int) $r->id, $r->catalogo . ' - ' . $r->catalogo_nome, $data($r->cadastro), trim($r->usuario . ' - ' . $r->usuario_nome),
                (int) $r->clientes, (int) $r->enviados, $data($r->envio), $r->usuario_envio ? trim($r->usuario_envio . ' - ' . $r->usuario_envio_nome) : ''], $dados->data);
            $colunasPdf = [['titulo' => 'Lote', 'largura' => '7%', 'classe' => 'num'], ['titulo' => 'Catálogo', 'largura' => '25%'], ['titulo' => 'Cadastro', 'largura' => '9%'],
                ['titulo' => 'Vendedor', 'largura' => '20%'], ['titulo' => 'Clientes', 'largura' => '8%', 'classe' => 'num'], ['titulo' => 'Enviados', 'largura' => '8%', 'classe' => 'num'],
                ['titulo' => 'Envio', 'largura' => '9%'], ['titulo' => 'Enviado por', 'largura' => '14%']];
            $titulo = 'Catálogos - Lotes';
            $rotuloTotal = $total . ' lote(s)';
        } else {
            $cfg = self::SIMPLES[$tela];
            $arquivo = $tela . '-' . date('Ymd-Hi');
            $cabecalho = ['Código', 'Descrição', 'Ativo', 'Cadastro'];
            $linhas = array_map(fn($r) => [(int) $r->id, (string) $r->descricao, $r->ativo ? 'Sim' : 'Não', $data($r->data_cadastro)], $dados->data);
            $colunasPdf = [['titulo' => 'Código', 'largura' => '12%', 'classe' => 'num'], ['titulo' => 'Descrição', 'largura' => '60%'], ['titulo' => 'Ativo', 'largura' => '12%'],
                ['titulo' => 'Cadastro', 'largura' => '16%']];
            $titulo = $cfg['titulo'];
            $rotuloTotal = $total . ' registro(s)';
        }
        if ($formato === 'pdf') {
            return $exportacao->pdf($arquivo, $titulo, $colunasPdf, array_slice($linhas, 0, 5000), $descricao . ' · ' . $rotuloTotal, $tela === 'lotes' ? 'landscape' : 'portrait');
        }
        array_unshift($linhas, $cabecalho);
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao);
    }
}
