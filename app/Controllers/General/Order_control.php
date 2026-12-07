<?php

namespace App\Controllers\General;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use App\Libraries\ListagemVendas;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Vendas > Controle de pedidos: quadro (Pedido, Faturado, Em trânsito, Entregue) e lista dos pedidos de venda com a
 * etapa da entrega, calculada pela API (GET /controle_pedidos) a partir das notas de saída e do rastreamento.
 * Mesmas permissões de Vendas > Pedidos: consultar com 019.03 ou 019.04, exportar com 019.07 (Relatórios).
 */
class Order_control extends BaseController
{
    private const ROTA = 'general/order_control';
    private const RELATORIOS = '019.07';

    // Situações oferecidas no filtro (os cancelados nunca entram na tela)
    public const SITUACOES = [
        'AI,AP,FP,FI'    => 'Em andamento',
        'AI,AP'          => 'A faturar',
        'FP'             => 'Faturados parcialmente',
        'FI'             => 'Faturados',
        'BM'             => 'Baixados',
        'AI,AP,FP,FI,BM' => 'Todas',
    ];
    public const PADRAO = 'AI,AP,FP,FI';
    private const ETAPAS = ['pedido' => 'Pedido', 'faturado' => 'Faturado', 'transito' => 'Em trânsito', 'entregue' => 'Entregue'];
    private const ORDENACOES = ['codigo', 'data_cadastro', 'data_pedido', 'previsao_entrega', 'cliente', 'vendedor', 'total_geral', 'situacao', 'status', 'empresa'];

    private static function podeConsultar(): bool
    {
        return has_permission('019.03') || has_permission('019.04');
    }

    private function negar(string $codigo)
    {
        session()->setFlashdata('error_permissao', aviso_permissao($codigo));
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, self::ROTA) === false ? $anterior : base_url('modulos'));
    }

    public function index()
    {
        if (!self::podeConsultar()) {
            return $this->negar('019.03');
        }
        $versao = fn($arquivo) => $arquivo . '?v=' . (@filemtime(FCPATH . ltrim($arquivo, '/')) ?: time());
        return view('general/order_control/index', [
            'pagetitle'  => 'Controle de pedidos',
            'controller' => service('router')->controllerName(),
            'method'     => service('router')->methodName(),
            'styles'     => [
                '/plugins/toastr/toastr.min.css',
                '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css',
                '/plugins/select2/css/select2.min.css',
                '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css',
                $versao('/dist/css/controle_pedidos.css'),
            ],
            'scripts'    => [
                '/plugins/datatables/jquery.dataTables.min.js',
                '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
                '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
                '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
                '/plugins/datatables-checkboxes/js/dataTables.checkboxes.min.js',
                '/plugins/toastr/toastr.min.js',
                '/plugins/select2/js/select2.full.min.js',
                '/plugins/select2/js/i18n/pt-BR.js',
                // Separação de produtos (Mais ações do pedido)
                '/plugins/moment/moment.min.js',
                '/plugins/inputmask/jquery.inputmask.min.js',
            ],
            'scripts_m'  => ['/dist/js/general/order_control/index.js'],
            'situacoes'  => self::SITUACOES,
            'padrao'     => self::PADRAO,
            'origens'    => array_filter(['orcamento' => has_permission('019.03'), 'os' => has_permission('019.04')]),
        ]);
    }

    /**
     * Exporta todos os pedidos dos filtros atuais (quadro ou lista) com a ordem da lista.
     * GET general/order_control/exportar/{csv|xlsx|pdf}?texto=&situacao=&status=&filial=&projeto=&etapa=&ecommerce=&origem=
     *     &data_tipo=&data_inicio=&data_fim=&ordem=&direcao=&avancado=&avancado_texto=&colunas=a,b,c
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if (!self::podeConsultar()) {
            return $this->negar('019.03');
        }
        if (!has_permission(self::RELATORIOS)) {
            session()->setFlashdata('error_permissao', aviso_permissao(self::RELATORIOS));
            return redirect()->to(base_url(self::ROTA));
        }

        helper(['Curl']);
        $curl = \Config\Services::curlrequest(curl_opts());
        $g = fn($nome) => trim((string) $this->request->getGet($nome));
        $filtros = $this->filtrosDaRequisicao($g);
        $colunasGrid = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) || in_array($g('ordem'), explode(',', $colunasGrid), true) ? $g('ordem') : 'codigo';
        $direcao = $g('direcao') === 'asc' ? 'asc' : 'desc';

        $resposta = $curl->request('GET', 'controle_pedidos/', [
            'http_errors' => false,
            'timeout'     => 180,
            'query'       => array_merge(array_filter($filtros, fn($v) => $v !== ''), [
                'offset' => 0,
                'limit'  => -1,
                'ordem'  => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ], array_filter(['avancado' => $g('avancado'), 'colunas' => $colunasGrid], fn($v) => $v !== '')),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return service('response')->setStatusCode($resposta->getStatusCode())
                ->setBody(strip_tags(str_replace('<br>', ' ', $dados->message ?? 'Não foi possível exportar.')) . ' Volte, ajuste os filtros e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return service('response')->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação do controle de pedidos agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($curl);
        $arquivo = 'controle-de-pedidos-' . date('Ymd-Hi');
        $descricao = $this->descreverFiltros($filtros, $dados, $g('avancado') !== '' ? $g('avancado_texto') : '');

        if ($formato === 'pdf') {
            $colunas = [
                ['titulo' => 'Nº', 'largura' => '7%', 'classe' => 'num'],
                ['titulo' => 'Cliente', 'largura' => '27%'],
                ['titulo' => 'Vendedor', 'largura' => '13%'],
                ['titulo' => 'Etapa', 'largura' => '10%'],
                ['titulo' => 'Notas', 'largura' => '13%'],
                ['titulo' => 'Previsão', 'largura' => '9%'],
                ['titulo' => 'Total', 'largura' => '11%', 'classe' => 'num'],
                ['titulo' => 'Situação', 'largura' => '10%'],
            ];
            $linhas = array_map(fn($r) => [
                $r->codigo,
                ['texto' => ListagemVendas::nomeCliente($r), 'sub' => ListagemVendas::subtituloCliente($r)],
                $r->vendedor_nome ?? '',
                ['texto' => $r->etapa_nome ?? '', 'sub' => $this->textoRastreio($r)],
                $r->notas ?? '',
                ['texto' => ListagemVendas::data($r->previsao ?? null), 'sub' => $this->textoPrazo($r)],
                ListagemVendas::moeda($r->total_geral ?? 0),
                ['texto' => ListagemVendas::NOMES_SITUACAO[$r->situacao][0] ?? $r->situacao, 'cor' => ListagemVendas::NOMES_SITUACAO[$r->situacao][1] ?? '#6b7280'],
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Controle de pedidos', $colunas, $linhas, $descricao, 'landscape');
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na lista
        if ($colunasGrid !== '') {
            $linhas = ListagemVendas::linhasDasColunas($curl, 'controle_pedidos', explode(',', $colunasGrid), $dados->data, $colunasTexto);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Controle de pedidos', $linhas, $descricao, $colunasTexto, 'B2');
            }
        }

        $linhas = [[
            'Número', 'Data do pedido', 'Empresa', 'Cliente', 'CPF/CNPJ', 'Cidade/UF', 'Vendedor', 'Projeto', 'Etapa', 'Notas',
            'Emissão da nota', 'Transportadora', 'Código de rastreio', 'Coleta', 'Previsão de entrega', 'Entregue em', 'Canal de e-commerce',
            'Total geral', 'Situação', 'Status',
        ]];
        foreach ($dados->data as $r) {
            $linhas[] = [
                $r->codigo, ListagemVendas::data($r->data_pedido ?? $r->data_cadastro ?? null), trim(($r->filial ?? '') . ' - ' . ($r->empresa ?? ''), ' -'),
                ListagemVendas::nomeCliente($r), $r->cliente_documento ?? '', implode('/', array_filter([$r->cliente_cidade ?? '', $r->cliente_uf ?? ''])),
                $r->vendedor_nome ?? '', $r->projeto_nome ?? '', $r->etapa_nome ?? '', $r->notas ?? '', ListagemVendas::data($r->ultima_emissao ?? null),
                $r->transportadora_nome ?? '', $r->cod_rastreio ?? '', ListagemVendas::data($r->data_coleta ?? null), ListagemVendas::data($r->previsao ?? null),
                ListagemVendas::data($r->data_entrega_rastreio ?? null), $r->canal ?? '', (float) ($r->total_geral ?? 0),
                ListagemVendas::NOMES_SITUACAO[$r->situacao][0] ?? $r->situacao, $r->status_nome ?? '',
            ];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Controle de pedidos', $linhas, $descricao, [5, 10, 13], 'B2');
    }

    /** Filtros vindos da URL (os mesmos da tela), validados. */
    private function filtrosDaRequisicao(callable $g): array
    {
        $data = fn($nome) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g($nome)) ? $g($nome) : '';
        $etapas = array_values(array_intersect(explode(',', $g('etapa')), array_keys(self::ETAPAS)));
        return [
            'texto'       => $g('texto'),
            'situacao'    => array_key_exists($g('situacao'), self::SITUACOES) ? $g('situacao') : self::PADRAO,
            'status'      => preg_match('/^[\d,]+$/', $g('status')) ? $g('status') : '',
            'filial'      => ctype_digit($g('filial')) ? $g('filial') : '',
            'projeto'     => ctype_digit($g('projeto')) ? $g('projeto') : '',
            'etapa'       => implode(',', $etapas),
            'ecommerce'   => $g('ecommerce') === 'S' ? 'S' : '',
            'origem'      => in_array($g('origem'), ['orcamento', 'os'], true) ? $g('origem') : '',
            'data_tipo'   => in_array($g('data_tipo'), ['cadastro', 'pedido', 'entrega'], true) ? $g('data_tipo') : 'pedido',
            'data_inicio' => $data('data_inicio'),
            'data_fim'    => $data('data_fim'),
        ];
    }

    private function descreverFiltros(array $f, $dados, string $avancado): string
    {
        $partes = [self::SITUACOES[$f['situacao']] ?? $f['situacao']];
        if ($f['etapa'] !== '') $partes[] = 'Etapa: ' . implode(', ', array_map(fn($e) => self::ETAPAS[$e], explode(',', $f['etapa'])));
        if ($f['ecommerce'] === 'S') $partes[] = 'Só e-commerce';
        if ($f['origem'] !== '') $partes[] = $f['origem'] === 'os' ? 'Origem: ordens de serviço' : 'Origem: orçamentos';
        if ($f['filial'] !== '') $partes[] = 'Empresa ' . $f['filial'];
        if ($f['projeto'] !== '') $partes[] = 'Projeto ' . $f['projeto'];
        if ($f['status'] !== '') $partes[] = 'Status ' . $f['status'];
        if ($f['data_inicio'] !== '' || $f['data_fim'] !== '') {
            $rotulo = ['cadastro' => 'Cadastro', 'pedido' => 'Pedido', 'entrega' => 'Previsão de entrega'][$f['data_tipo']];
            $partes[] = $rotulo . ' ' . trim(($f['data_inicio'] !== '' ? 'de ' . ListagemVendas::data($f['data_inicio']) : '')
                . ' ' . ($f['data_fim'] !== '' ? 'até ' . ListagemVendas::data($f['data_fim']) : ''));
        }
        if ($f['texto'] !== '') $partes[] = 'Busca: "' . $f['texto'] . '"';
        if ($avancado !== '') $partes[] = 'Filtro avançado: ' . mb_strimwidth($avancado, 0, 400, '…');
        $partes[] = 'Valor total: ' . ListagemVendas::moeda($dados->valor_total ?? 0);
        return implode(' · ', $partes);
    }

    private function textoRastreio($r): string
    {
        if (!empty($r->data_entrega_rastreio)) return 'Entregue em ' . ListagemVendas::data($r->data_entrega_rastreio);
        if (!empty($r->data_coleta)) return 'Coletado em ' . ListagemVendas::data($r->data_coleta);
        return !empty($r->transportadora_nome) ? 'Transportadora: ' . $r->transportadora_nome : '';
    }

    private function textoPrazo($r): string
    {
        if (!isset($r->dias_para_entrega) || $r->dias_para_entrega === null) return '';
        $d = (int) $r->dias_para_entrega;
        $dias = fn(int $n) => $n . ($n === 1 ? ' dia' : ' dias');
        if ($d < 0) return 'Atrasado ' . $dias(abs($d));
        return $d === 0 ? 'Vence hoje' : 'Em ' . $dias($d);
    }
}
