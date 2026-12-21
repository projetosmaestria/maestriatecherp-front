<?php

namespace App\Controllers\General;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;
use Dompdf\Dompdf;
use Dompdf\Options;

/**
 * Venda e Faturamento > Vendas > Impressão de pedidos em lote (Tfrm_impressaoPedidoLote do desktop): filtra
 * orçamentos, pedidos, OS, contratos e devoluções e imprime vários de uma vez, com a configuração de impressão (HTML do
 * Maestria ERP) ou com os relatórios do lote (relação de pedidos, com grades e simplificado de 80 colunas), marcando os pedidos
 * como impressos. Os dados e as regras ficam na API /impressao_pedido_lote.
 *
 * Permissões: as de imprimir o registro, como no desktop: 017.09 (Visualizar, em aberto) ou 019.08 (Visualizar,
 * pedidos). A exportação da lista usa as de relatórios (017.08 ou 019.07).
 */
class Order_batch_print extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    private const PERMISSOES_IMPRIMIR = ['017.09', '019.08'];
    private const PERMISSOES_RELATORIOS = ['017.08', '019.07'];
    private const ORDENACOES = ['codigo', 'empresa', 'id_interna', 'cadastro', 'cliente', 'data_pedido', 'situacao', 'vendedor', 'total', 'impresso', 'lote', 'previsao'];
    private const FILTROS = ['texto', 'situacoes', 'tipo', 'impresso', 'empresa', 'data', 'de', 'ate', 'lote', 'tipo_pedido', 'status', 'vendedor', 'canal', 'pronta_entrega', 'destacados', 'com_contrato', 'avancado'];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Impressão de pedidos em lote',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    private function podeAlguma(array $codigos): bool
    {
        foreach ($codigos as $codigo) {
            if (has_permission($codigo)) {
                return true;
            }
        }
        return false;
    }

    private function semPermissao(array $codigos)
    {
        if ($this->podeAlguma($codigos)) {
            return null;
        }
        session()->setFlashdata('error_permissao', aviso_permissao($codigos[0]));
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'general/order_batch_print') === false ? $anterior : base_url('modulos'));
    }

    public function index()
    {
        if ($negado = $this->semPermissao(self::PERMISSOES_IMPRIMIR)) {
            return $negado;
        }
        $this->styles[] = '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css';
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
        $this->scripts_m[] = '/dist/js/general/order_batch_print/index.js';
        $this->context['pode_exportar'] = $this->podeAlguma(self::PERMISSOES_RELATORIOS);
        return $this->tela('general/order_batch_print/index');
    }

    /**
     * Imprime os pedidos escolhidos (abre numa aba nova; POST para não limitar a quantidade de códigos na URL).
     * POST general/order_batch_print/imprimir: pedidos=1,2,3 & modelo=configuracao|completo|grades|simplificado &
     * configuracao= & totais=S|N & valores=S|N & marcar=S|N & avulso=S|N
     * avulso=S: um registro só, pelo "Mais ações" de orçamentos, pedidos e OS (Relatório padrão, sem valores e 80 colunas
     * do menu de contexto do desktop); muda só o título e o nome do arquivo.
     */
    public function imprimir()
    {
        if ($negado = $this->semPermissao(self::PERMISSOES_IMPRIMIR)) {
            return $negado;
        }
        $p = fn($c) => trim((string) $this->request->getPost($c));
        $pedidos = array_values(array_filter(array_map('intval', explode(',', $p('pedidos')))));
        $modelo = in_array($p('modelo'), ['configuracao', 'completo', 'grades', 'simplificado'], true) ? $p('modelo') : 'completo';
        $corpo = ['pedidos' => $pedidos, 'modelo' => $modelo, 'configuracao' => (int) $p('configuracao'), 'totais' => $p('totais') !== 'N', 'valores' => $p('valores') !== 'N', 'marcar' => $p('marcar') !== 'N'];

        if ($modelo === 'configuracao') {
            $resposta = $this->curl->request('POST', 'impressao_pedido_lote/html', ['http_errors' => false, 'json' => $corpo, 'timeout' => 600]);
            $dados = json_decode((string) $resposta->getBody());
            if ($resposta->getStatusCode() !== 200 || !isset($dados->documentos)) {
                return $this->erro($resposta->getStatusCode(), $dados->message ?? 'Não foi possível gerar a impressão agora.');
            }
            return view('general/order_batch_print/html', ['documentos' => $dados->documentos, 'falhas' => $dados->falhas ?? [], 'logo' => base_url('dist/img/logo.jpg')]);
        }

        $resposta = $this->curl->request('POST', 'impressao_pedido_lote/dados', ['http_errors' => false, 'json' => $corpo, 'timeout' => 300]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->pedidos)) {
            return $this->erro($resposta->getStatusCode(), $dados->message ?? 'Não foi possível montar a impressão agora.');
        }
        $avulso = $p('avulso') === 'S' && count($pedidos) === 1;
        $html = view('general/order_batch_print/relatorio', ['dados' => $dados, 'modelo' => $modelo, 'valores' => (bool) $dados->valores, 'emitido' => date('d/m/Y H:i'), 'avulso' => $avulso]);
        $opcoes = new Options();
        $opcoes->set('isRemoteEnabled', false);
        $opcoes->set('defaultFont', 'DejaVu Sans');
        $dompdf = new Dompdf($opcoes);
        $dompdf->loadHtml($html, 'UTF-8');
        // Simplificado: bobina de 80 mm (226,77 pt) com a altura do conteúdo (cabeçalho e dados para NF-e de cada pedido
        // mais uma linha por item); os demais em A4
        if ($modelo === 'simplificado') {
            $altura = 30;
            foreach ($dados->pedidos as $pedido) {
                $altura += 215 + 11 * (count($pedido->produtos) + count($pedido->servicos));
            }
            $dompdf->setPaper([0, 0, 226.77, max(300, $altura)]);
        } else {
            $dompdf->setPaper('A4', 'portrait');
        }
        $dompdf->render();
        return $this->response->setHeader('Content-Type', 'application/pdf')
            ->setHeader('Content-Disposition', 'inline; filename="' . ($avulso ? 'pedido-' . $pedidos[0] : 'pedidos-lote-' . date('Ymd-Hi')) . '.pdf"')
            ->setBody($dompdf->output());
    }

    /**
     * Relatório "por ambiente / contato" de um orçamento, pedido ou OS (o "Visualizar (Ambiente/Contato)" do menu do
     * orçamento no desktop), pelo Mais ações de Vendas: itens agrupados por ambiente, produto ou contato, com subtotal
     * de cada grupo, cabeçalho com o logo e os dados da empresa do registro. A API confere 017.09 / 019.08 e a
     * visibilidade do registro.
     * GET agrupar=ambiente|produto|contato, ordem=nome|codigo|personalizado, ambientes=3,1,2,
     *     valores=S|N, marca=S|N, referencia=S|N
     */
    public function ambiente($codigo = 0)
    {
        if ($negado = $this->semPermissao(self::PERMISSOES_IMPRIMIR)) {
            return $negado;
        }
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $codigo = (int) $codigo;
        $query = [
            'agrupar' => in_array($g('agrupar'), ['ambiente', 'produto', 'contato'], true) ? $g('agrupar') : 'ambiente',
            'ordem' => in_array($g('ordem'), ['nome', 'codigo', 'personalizado'], true) ? $g('ordem') : 'nome',
            'ambientes' => implode(',', array_filter(array_map('intval', explode(',', $g('ambientes'))), fn($v) => $v >= 0)),
        ];
        $resposta = $this->curl->request('GET', 'pedidos_venda/' . $codigo . '/relatorio_ambiente', ['http_errors' => false, 'query' => $query]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->grupos)) {
            return $this->erro($resposta->getStatusCode(), $dados->message ?? 'Não foi possível montar o relatório agora.');
        }
        $exibir = ['valores' => $g('valores') !== 'N', 'marca' => $g('marca') === 'S', 'referencia' => $g('referencia') === 'S'];
        $logo = (new Exportacao($this->curl))->logoDaEmpresa($dados->empresa->filial ?? 0);
        $html = view('general/order_batch_print/ambiente', ['dados' => $dados, 'exibir' => $exibir, 'logo' => $logo, 'emitido' => date('d/m/Y H:i')]);
        $opcoes = new Options();
        $opcoes->set('isRemoteEnabled', false);
        $opcoes->set('defaultFont', 'DejaVu Sans');
        $dompdf = new Dompdf($opcoes);
        $dompdf->loadHtml($html, 'UTF-8');
        $dompdf->setPaper('A4', 'portrait');
        $dompdf->render();
        $canvas = $dompdf->getCanvas();
        $fonte = $dompdf->getFontMetrics()->getFont('DejaVu Sans');
        $canvas->page_text($canvas->get_width() - 110, $canvas->get_height() - 24, 'Página {PAGE_NUM} de {PAGE_COUNT}', $fonte, 7, [0.42, 0.45, 0.5]);
        $nome = ['ambiente' => 'ambiente', 'produto' => 'produto', 'contato' => 'contato'][$query['agrupar']];
        return $this->response->setHeader('Content-Type', 'application/pdf')
            ->setHeader('Content-Disposition', 'inline; filename="' . $codigo . '-por-' . $nome . '.pdf"')
            ->setBody($dompdf->output());
    }

    private function erro(int $status, string $mensagem)
    {
        $status = in_array($status, [403, 404, 422, 502], true) ? $status : 502;
        return $this->response->setStatusCode($status)->setBody(view('general/order_batch_print/erro', ['mensagem' => $mensagem]));
    }

    /**
     * Exporta a lista com os filtros da tela (017.08 ou 019.07).
     * GET general/order_batch_print/exportar/{csv|xlsx|pdf}?<filtros>&avancado_texto=&ordem=&direcao=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao(self::PERMISSOES_RELATORIOS)) {
            return $negado;
        }
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) ? $g('ordem') : '';
        $direcao = $g('direcao') === 'asc' ? 'asc' : 'desc';
        $filtros = [];
        foreach (self::FILTROS as $campo) {
            if ($g($campo) !== '') $filtros[$campo] = $g($campo);
        }
        $query = array_merge($filtros, ['offset' => 0, 'limit' => -1]);
        if ($ordem !== '') $query['ordem'] = json_encode([['campo' => $ordem, 'ordem' => $direcao]]);
        $resposta = $this->curl->request('GET', 'impressao_pedido_lote/', ['http_errors' => false, 'query' => $query]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())->setBody(strip_tags($dados->message ?? 'Filtro inválido.') . ' Volte, ajuste e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação agora. Volte e tente novamente.');
        }
        $exportacao = new Exportacao($this->curl);
        $arquivo = 'impressao-pedidos-lote-' . date('Ymd-Hi');
        $descricao = $g('descricao_filtros') !== '' ? mb_strimwidth($g('descricao_filtros'), 0, 600, '…') : 'Com os filtros da tela';
        $data = fn($v) => $v ? date('d/m/Y', strtotime($v)) : '';
        $moeda = fn($v) => 'R$ ' . number_format((float) $v, 2, ',', '.');
        if ($formato === 'pdf') {
            $colunas = [['titulo' => 'Código', 'largura' => '7%', 'classe' => 'num'], ['titulo' => 'Empr.', 'largura' => '5%', 'classe' => 'num'], ['titulo' => 'Cadastro', 'largura' => '8%'],
                ['titulo' => 'Cliente', 'largura' => '27%'], ['titulo' => 'Data pedido', 'largura' => '8%'], ['titulo' => 'Situação', 'largura' => '14%'],
                ['titulo' => 'Vendedor', 'largura' => '15%'], ['titulo' => 'Impresso', 'largura' => '6%'], ['titulo' => 'Total', 'largura' => '10%', 'classe' => 'num']];
            $linhas = array_map(fn($r) => [$r->codigo, $r->filial, $data($r->data_cadastro), (string) $r->texto_cliente, $data($r->data_pedido), $r->texto_situacao,
                (string) $r->texto_vendedor, $r->texto_impresso, $moeda($r->total)], array_slice($dados->data, 0, 1000));
            return $exportacao->pdf($arquivo, 'Impressão de pedidos em lote', $colunas, $linhas, $descricao . ' · Total: ' . $moeda($dados->total_geral ?? 0), 'landscape');
        }
        $linhas = [['Código', 'Empresa', 'Cód. interno', 'Cadastro', 'Cliente', 'Data do pedido', 'Situação', 'Contato', 'Vendedor', 'Produtos', 'Serviços', 'Descontos', 'Total geral', 'Impresso', 'Lote', 'Status', 'Tipo de pedido']];
        foreach ($dados->data as $r) {
            $linhas[] = [$r->codigo, $r->filial, (string) $r->id_interna, $data($r->data_cadastro), (string) $r->texto_cliente, $data($r->data_pedido), $r->texto_situacao, (string) $r->contato,
                (string) $r->texto_vendedor, (float) $r->total_produtos, (float) $r->total_servicos, (float) $r->descontos, (float) $r->total, $r->texto_impresso,
                $r->lote ?: '', (string) $r->texto_status, (string) $r->texto_tipo_pedido];
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, 'Pedidos', $linhas, $descricao, [], 'B2');
    }

    private function tela(string $view)
    {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
