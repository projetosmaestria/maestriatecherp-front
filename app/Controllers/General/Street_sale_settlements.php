<?php

namespace App\Controllers\General;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Vendas > Acerto de Venda Ambulante (TForm_AcertoVendaAmbulante e TForm_CompAcertoVendaAmbulante do desktop): lista
 * dos acertos, o acerto (produtos do setor com a contagem, despesas e saldo final), finalizar, estornar, excluir e os
 * relatórios (acerto e formulário de contagem). Os dados e as regras ficam na API /acerto_ambulante.
 *
 * Sem permissão própria, como no desktop: vale o login.
 */
class Street_sale_settlements extends BaseController
{
    protected $styles = [];
    protected $scripts = [];
    protected $curl;

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    private function pagina(string $view, string $titulo, string $script, array $extra = [])
    {
        $scripts = $this->scripts;
        $styles = array_merge($this->styles, ['/plugins/datatables-checkboxes/css/dataTables.checkboxes.css', '/plugins/select2/css/select2.min.css', '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css']);
        array_unshift($scripts,
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
            '/plugins/datatables-checkboxes/js/dataTables.checkboxes.min.js',
            '/plugins/select2/js/select2.full.min.js',
            '/plugins/select2/js/i18n/pt-BR.js'
        );
        return view($view, $extra + [
            'pagetitle' => $titulo,
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'styles' => $styles,
            'scripts' => $scripts,
            'scripts_m' => ['/dist/js/general/street_sale_settlements/' . $script],
        ]);
    }

    public function index()
    {
        return $this->pagina('general/street_sale_settlements/index', 'Acerto de Venda Ambulante', 'index.js');
    }

    public function create()
    {
        return $this->pagina('general/street_sale_settlements/form', 'Novo acerto de venda ambulante', 'form.js', ['codigo' => 0]);
    }

    public function edit($id = 0)
    {
        $id = (int) $id;
        if ($id <= 0) {
            throw PageNotFoundException::forPageNotFound();
        }
        return $this->pagina('general/street_sale_settlements/form', 'Acerto de venda ambulante ' . $id, 'form.js', ['codigo' => $id]);
    }

    /** Lista dos acertos com os filtros da tela. GET general/street_sale_settlements/exportar/{csv|xlsx|pdf}?texto=&situacoes= */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $query = ['offset' => 0, 'limit' => -1, 'texto' => $g('texto'), 'situacoes' => $g('situacoes')];
        $avancado = $g('avancado');
        if ($avancado !== '') $query['avancado'] = $avancado;
        if ($g('ordem') !== '') $query['ordem'] = json_encode([['campo' => $g('ordem'), 'ordem' => $g('direcao') === 'asc' ? 'asc' : 'desc']]);
        $resposta = $this->curl->request('GET', 'acerto_ambulante', ['http_errors' => false, 'query' => $query, 'timeout' => 300]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody(strip_tags($dados->message ?? 'Não foi possível gerar a exportação agora.') . ' Volte e tente de novo.');
        }
        $data = fn($v) => $v ? date('d/m/Y', strtotime(substr((string) $v, 0, 10))) : '';
        $dataHora = fn($v) => $v ? date('d/m/Y H:i', strtotime((string) $v)) : '';
        $moeda = fn($v) => number_format((float) $v, 2, ',', '.');
        $descricao = $g('descricao_filtros') !== '' ? mb_strimwidth($g('descricao_filtros'), 0, 600, '…') : 'Com os filtros da tela';
        if ($avancado !== '') {
            $descricao .= ' · Filtro avançado: ' . ($g('avancado_texto') !== '' ? mb_strimwidth($g('avancado_texto'), 0, 400, '…') : 'aplicado');
        }
        $exportacao = new Exportacao($this->curl);
        $arquivo = 'acertos-venda-ambulante-' . date('Ymd-Hi');
        if ($formato === 'pdf') {
            $colunas = [['titulo' => 'Código', 'largura' => '8%', 'classe' => 'num'], ['titulo' => 'Vendedor', 'largura' => '24%'], ['titulo' => 'Setor', 'largura' => '18%'],
                ['titulo' => 'Cadastro', 'largura' => '10%'], ['titulo' => 'Situação', 'largura' => '11%'], ['titulo' => 'Finalizado em', 'largura' => '14%'],
                ['titulo' => 'Saldo final', 'largura' => '15%', 'classe' => 'num direita']];
            $linhas = array_map(fn($r) => [$r->codigo, trim($r->vendedor . ' / ' . $r->vendedor_nome), (string) $r->setor_nome, $data($r->data), $r->situacao_nome,
                $dataHora($r->finalizado_em), $moeda($r->saldo_final)], $dados->data);
            $linhas[] = ['', '', '', '', '', 'Total', $moeda($dados->totais->saldo_final ?? 0)];
            return $exportacao->pdf($arquivo, 'Acertos de Venda Ambulante', $colunas, $linhas, $descricao, 'landscape');
        }
        $linhas = [['Código', 'Vendedor', 'Setor', 'Data de cadastro', 'Situação', 'Finalizado em', 'Faturado em', 'Total de produtos', 'Descontos', 'Total líquido', 'Saldo final', 'Observação']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->codigo, trim($r->vendedor . ' / ' . $r->vendedor_nome), (string) $r->setor_nome, $data($r->data), $r->situacao_nome, $dataHora($r->finalizado_em),
                $dataHora($r->faturado_em), (float) $r->total_produtos, (float) $r->total_descontos, (float) $r->total_liquido, (float) $r->saldo_final, (string) $r->observacao];
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, 'Acertos', $linhas, $descricao, [], 'B2');
    }

    /**
     * Relatório de um acerto (o "Imprimir" do desktop): acerto (produtos vendidos, despesas e saldo) ou contagem
     * (formulário de contagem dos produtos do setor). GET general/street_sale_settlements/relatorio/{id}/{acerto|contagem}/{pdf|xlsx}
     */
    public function relatorio($id = 0, $tipo = 'acerto', $formato = 'pdf')
    {
        $id = (int) $id;
        if ($id <= 0 || !in_array($tipo, ['acerto', 'contagem'], true) || !in_array($formato, ['pdf', 'xlsx'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        $resposta = $this->curl->request('GET', 'acerto_ambulante/' . $id, ['http_errors' => false]);
        $a = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($a->codigo)) {
            return $this->response->setStatusCode($resposta->getStatusCode() === 404 ? 404 : 502)->setBody(strip_tags($a->message ?? 'Não foi possível gerar o relatório agora.'));
        }
        $num = fn($v, $c = 2) => number_format((float) $v, $c, ',', '.');
        $qtd = fn($v) => rtrim(rtrim(number_format((float) $v, 3, ',', '.'), '0'), ',');
        $cabecalho = 'Vendedor: ' . trim($a->vendedor . ' / ' . $a->vendedor_nome) . ' · Setor: ' . $a->setor_nome . ' · Cadastro: ' . date('d/m/Y', strtotime($a->data))
            . ' · Situação: ' . $a->situacao_nome;
        $exportacao = new Exportacao($this->curl);
        $arquivo = ($tipo === 'acerto' ? 'acerto-venda-ambulante-' : 'contagem-venda-ambulante-') . $id;
        if ($tipo === 'contagem') {
            $linhas = array_map(fn($p) => [$p->produto, (string) $p->descricao, $qtd($p->estoque), $qtd($p->contagem), $qtd($p->quantidade), '', ''], $a->produtos);
            $colunas = [['titulo' => 'Código', 'largura' => '9%', 'classe' => 'num'], ['titulo' => 'Descrição', 'largura' => '37%'], ['titulo' => 'Estoque', 'largura' => '10%', 'classe' => 'num direita'],
                ['titulo' => 'Contagem', 'largura' => '10%', 'classe' => 'num direita'], ['titulo' => 'Quantidade', 'largura' => '10%', 'classe' => 'num direita'],
                ['titulo' => 'Conferido', 'largura' => '12%'], ['titulo' => 'Observação', 'largura' => '12%']];
            if ($formato === 'xlsx') {
                array_unshift($linhas, array_map(fn($c) => $c['titulo'], $colunas));
                return $exportacao->xlsx($arquivo, 'Contagem', $linhas, 'Contagem do acerto ' . $id . ' · ' . $cabecalho, [], 'B2');
            }
            return $exportacao->pdf($arquivo, 'Contagem de venda ambulante ' . $id, $colunas, $linhas, $cabecalho, 'landscape');
        }
        $vendidos = array_values(array_filter($a->produtos, fn($p) => (float) $p->total > 0));
        $linhas = array_map(fn($p) => [$p->produto, (string) $p->descricao, $qtd($p->estoque), $qtd($p->contagem), $qtd($p->quantidade), $num($p->preco), $num($p->desconto), $num($p->total)], $vendidos);
        $linhas[] = ['', 'Total de produtos (+)', '', '', '', '', '', $num($a->total_produtos)];
        $linhas[] = ['', 'Total de descontos (-)', '', '', '', '', '', $num($a->total_descontos)];
        $linhas[] = ['', 'Total líquido (=)', '', '', '', '', '', $num($a->total_liquido)];
        foreach ($a->despesas as $d) {
            if ((float) $d->valor > 0) $linhas[] = ['', $d->descricao . ($d->sinal === 'N' ? ' (-)' : ' (+)'), '', '', '', '', '', $num($d->valor)];
        }
        $linhas[] = ['', 'Saldo final (=)', '', '', '', '', '', $num($a->saldo_final)];
        $colunas = [['titulo' => 'Código', 'largura' => '8%', 'classe' => 'num'], ['titulo' => 'Descrição', 'largura' => '34%'], ['titulo' => 'Estoque', 'largura' => '9%', 'classe' => 'num direita'],
            ['titulo' => 'Contagem', 'largura' => '9%', 'classe' => 'num direita'], ['titulo' => 'Quantidade', 'largura' => '9%', 'classe' => 'num direita'],
            ['titulo' => 'Preço', 'largura' => '10%', 'classe' => 'num direita'], ['titulo' => 'Desconto', 'largura' => '10%', 'classe' => 'num direita'], ['titulo' => 'Total', 'largura' => '11%', 'classe' => 'num direita']];
        $descricao = $cabecalho . ($a->observacao ? ' · Observação: ' . mb_strimwidth($a->observacao, 0, 300, '…') : '');
        if ($formato === 'xlsx') {
            array_unshift($linhas, array_map(fn($c) => $c['titulo'], $colunas));
            return $exportacao->xlsx($arquivo, 'Acerto', $linhas, 'Acerto ' . $id . ' · ' . $descricao, [], 'B2');
        }
        return $exportacao->pdf($arquivo, 'Acerto de venda ambulante ' . $id, $colunas, $linhas, $descricao, 'landscape');
    }
}
