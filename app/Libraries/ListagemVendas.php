<?php

namespace App\Libraries;

use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Listagens de Vendas > Pedidos, Orçamentos e Ordens de serviço: a mesma tabela do SAX desktop (cad_orca), com o
 * tipo do cadastro e a fase separando as telas (API /pedidos_venda?tela=). Usada pelos controllers
 * General\Sales, General\Quotes e General\Work_orders: tela() monta a listagem e exportar() gera XLSX, CSV e PDF.
 */
class ListagemVendas
{
    private const SITUACOES_ABERTAS = [
        'EA'    => 'Em aberto',
        'RE'    => 'Reprovados',
        'CA'    => 'Cancelados',
        'todas' => 'Todas',
    ];

    public const TELAS = [
        'orcamentos' => [
            'titulo'     => 'Orçamentos de venda',
            'rota'       => 'general/quotes',
            'singular'   => 'orçamento',
            'plural'     => 'orçamentos',
            'arquivo'    => 'orcamentos-de-venda',
            'ajuda'      => ['saxweb-orcamentos-de-venda', 'os orçamentos de venda'],
            'novo'       => ['sales/budget', 'Novo orçamento', '017.05'],
            'consultar'  => ['017.03'],
            'relatorios' => '017.08',
            'situacoes'  => self::SITUACOES_ABERTAS,
            'padrao'     => 'EA',
            'data'       => 'Validade',
        ],
        'os' => [
            'titulo'     => 'Ordens de serviço',
            'rota'       => 'general/work_orders',
            'singular'   => 'ordem de serviço',
            'plural'     => 'ordens de serviço',
            'arquivo'    => 'ordens-de-servico',
            'ajuda'      => ['saxweb-ordens-de-servico', 'as ordens de serviço'],
            'novo'       => ['general/sales/work_order', 'Nova OS', '017.05'],
            'consultar'  => ['017.04'],
            'relatorios' => '017.08',
            'situacoes'  => self::SITUACOES_ABERTAS,
            'padrao'     => 'EA',
            'data'       => 'Previsão',
        ],
        'pedidos' => [
            'titulo'     => 'Pedidos de venda',
            'rota'       => 'general/sales',
            'singular'   => 'pedido',
            'plural'     => 'pedidos',
            'arquivo'    => 'pedidos-de-venda',
            'ajuda'      => ['saxweb-pedidos-de-venda', 'os pedidos de venda'],
            'novo'       => ['general/sales/type', 'Novo pedido', '017.05'],
            // Origem orçamento ou OS: basta uma das duas
            'consultar'  => ['019.03', '019.04'],
            'relatorios' => '019.07',
            'situacoes'  => [
                'AI,AP,FP' => 'A faturar',
                'AI,AP'    => 'Aprovados',
                'FP'       => 'Faturados parcialmente',
                'FI'       => 'Faturados',
                'BM'       => 'Baixados',
                'CA'       => 'Cancelados',
                'todas'    => 'Todas',
            ],
            'padrao'     => 'AI,AP,FP',
            'data'       => 'Entrega',
        ],
    ];

    public const NOMES_SITUACAO = [
        'EA' => ['Em aberto', '#f59e0b'],
        'RE' => ['Reprovado', '#dc2626'],
        'AI' => ['Aprovado', '#16a34a'],
        'AP' => ['Aprovado parcial', '#65a30d'],
        'FP' => ['Faturado parcial', '#0891b2'],
        'FI' => ['Faturado', '#2563eb'],
        'BM' => ['Baixado', '#6b7280'],
        'CA' => ['Cancelado', '#9ca3af'],
    ];

    private const ORDENACOES = ['codigo', 'data_cadastro', 'data_pedido', 'previsao_entrega', 'cliente', 'vendedor', 'total_geral', 'situacao', 'status', 'empresa'];

    /** Tem alguma das permissões de consulta da tela (pedidos: origem orçamento ou OS). */
    private static function podeConsultar(array $t): bool
    {
        foreach ($t['consultar'] as $codigo) {
            if (has_permission($codigo)) return true;
        }
        return false;
    }

    private static function negar(string $codigo, string $rota)
    {
        session()->setFlashdata('error_permissao', aviso_permissao($codigo));
        $anterior = previous_url();
        return redirect()->to($anterior && strpos($anterior, $rota) === false ? $anterior : base_url('modulos'));
    }

    /** Página da listagem. */
    public static function tela(string $tela)
    {
        $t = self::TELAS[$tela];
        if (!self::podeConsultar($t)) {
            return self::negar($t['consultar'][0], $t['rota']);
        }

        $styles = [
            '/plugins/toastr/toastr.min.css',
            '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css',
        ];
        $scripts = [
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
            '/plugins/datatables-checkboxes/js/dataTables.checkboxes.min.js',
            '/plugins/toastr/toastr.min.js',
        ];
        if ($tela === 'pedidos') {
            // Separação de produtos (modal extraído da listagem antiga)
            $scripts[] = '/plugins/moment/moment.min.js';
            $scripts[] = '/plugins/inputmask/jquery.inputmask.min.js';
        }
        $entrada = ['pedidos' => 'sales', 'orcamentos' => 'quotes', 'os' => 'work_orders'][$tela];

        return view('general/sales/listagem_vendas', [
            'pagetitle'  => $t['titulo'],
            'controller' => service('router')->controllerName(),
            'method'     => service('router')->methodName(),
            'styles'     => $styles,
            'scripts'    => $scripts,
            'scripts_m'  => ['/dist/js/general/' . $entrada . '/index.js'],
            'tela'       => $tela,
            't'          => $t,
            // Pedidos: sem 019.03 ou 019.04 a origem fica fixa na que o usuário pode ver
            'origens'    => $tela === 'pedidos' ? array_filter([
                'orcamento' => has_permission('019.03'),
                'os'        => has_permission('019.04'),
            ]) : [],
        ]);
    }

    /**
     * Exporta todos os registros dos filtros e da ordem da listagem.
     * GET <rota>/exportar/{csv|xlsx|pdf}?texto=&situacao=&status=&filial=&origem=&data_tipo=&data_inicio=&data_fim=&ordem=&direcao=
     */
    public static function exportar(string $tela, string $formato, $request)
    {
        $t = self::TELAS[$tela];
        $formato = strtolower($formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if (!self::podeConsultar($t)) {
            return self::negar($t['consultar'][0], $t['rota']);
        }
        if (!has_permission($t['relatorios'])) {
            session()->setFlashdata('error_permissao', aviso_permissao($t['relatorios']));
            return redirect()->to(base_url($t['rota']));
        }

        helper(['Curl']);
        $curl = \Config\Services::curlrequest(curl_opts());
        $g = fn($nome) => trim((string) $request->getGet($nome));
        $data = fn($nome) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g($nome)) ? $g($nome) : '';
        $situacao = array_key_exists($g('situacao'), $t['situacoes']) ? $g('situacao') : $t['padrao'];
        $filtros = [
            'tela'        => $tela,
            'texto'       => $g('texto'),
            'situacao'    => $situacao,
            'status'      => preg_match('/^[\d,]+$/', $g('status')) ? $g('status') : '',
            'filial'      => ctype_digit($g('filial')) ? $g('filial') : '',
            'vendedor'    => ctype_digit($g('vendedor')) ? $g('vendedor') : '',
            'origem'      => in_array($g('origem'), ['orcamento', 'os'], true) ? $g('origem') : '',
            'data_tipo'   => in_array($g('data_tipo'), ['cadastro', 'pedido', 'entrega'], true) ? $g('data_tipo') : 'cadastro',
            'data_inicio' => $data('data_inicio'),
            'data_fim'    => $data('data_fim'),
        ];
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) ? $g('ordem') : 'codigo';
        $direcao = $g('direcao') === 'asc' ? 'asc' : 'desc';

        $resposta = $curl->request('GET', 'pedidos_venda/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_merge(array_filter($filtros, fn($v) => $v !== ''), [
                'offset' => 0,
                'limit'  => -1,
                'ordem'  => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return service('response')->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação de ' . $t['plural'] . ' agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($curl);
        $arquivo = $t['arquivo'] . '-' . date('Ymd-Hi');
        $descricaoFiltros = self::descreverFiltros($t, $filtros, $dados);

        if ($formato === 'pdf') {
            $colunas = [
                ['titulo' => 'Nº', 'largura' => '7%', 'classe' => 'num'],
                ['titulo' => 'Data', 'largura' => '8%'],
                ['titulo' => 'Cliente', 'largura' => '30%'],
                ['titulo' => 'Vendedor', 'largura' => '14%'],
                ['titulo' => $t['data'], 'largura' => '8%'],
                ['titulo' => 'Total', 'largura' => '11%', 'classe' => 'num'],
                ['titulo' => 'Situação', 'largura' => '10%'],
                ['titulo' => 'Status', 'largura' => '12%'],
            ];
            $linhas = array_map(fn($r) => [
                $r->codigo,
                self::data($r->data_cadastro ?? null),
                ['texto' => self::nomeCliente($r), 'sub' => self::subtituloCliente($r)],
                $r->vendedor_nome ?? '',
                self::data(self::dataDaTela($tela, $r)),
                self::moeda($r->total_geral ?? 0),
                ['texto' => self::NOMES_SITUACAO[$r->situacao][0] ?? $r->situacao, 'cor' => self::NOMES_SITUACAO[$r->situacao][1] ?? '#6b7280'],
                $r->status_nome ?? '',
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de ' . $t['plural'], $colunas, $linhas, $descricaoFiltros, 'landscape');
        }

        $linhas = [[
            'Número', 'Tipo', 'Data', 'Data do pedido', 'Previsão de entrega', 'Validade', 'Empresa', 'Cliente', 'Apelido / fantasia',
            'CPF/CNPJ', 'Cidade/UF', 'Telefone', 'Vendedor', 'Tipo de pedido', 'Produtos (itens)', 'Serviços (itens)',
            'Total dos produtos', 'Total dos serviços', 'Total geral', 'Situação', 'Status', 'Identificação interna',
        ]];
        foreach ($dados->data as $r) {
            $linhas[] = [
                $r->codigo,
                $r->tipo_nome ?? '',
                self::data($r->data_cadastro ?? null),
                self::data($r->data_pedido ?? null),
                self::data($r->previsao_entrega ?? null),
                self::data($r->data_validade ?? null),
                trim(($r->filial ?? '') . ' - ' . ($r->empresa ?? ''), ' -'),
                $r->cliente_nome ?? '',
                $r->cliente_apelido ?? '',
                $r->cliente_documento ?? '',
                implode('/', array_filter([$r->cliente_cidade ?? '', $r->cliente_uf ?? ''])),
                self::telefone($r),
                $r->vendedor_nome ?? '',
                $r->tipo_pedido_nome ?? '',
                (int) ($r->itens ?? 0),
                (int) ($r->servicos ?? 0),
                (float) ($r->total_produtos ?? 0),
                (float) ($r->total_servicos ?? 0),
                (float) ($r->total_geral ?? 0),
                self::NOMES_SITUACAO[$r->situacao][0] ?? $r->situacao,
                $r->status_nome ?? '',
                $r->id_interna ?? '',
            ];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, $t['titulo'], $linhas, $descricaoFiltros, [10, 12, 22], 'B2');
    }

    private static function dataDaTela(string $tela, $r)
    {
        if ($tela === 'orcamentos') return $r->data_validade ?? null;
        return $r->previsao_entrega ?? null;
    }

    private static function descreverFiltros(array $t, array $f, $dados): string
    {
        $partes = [$t['situacoes'][$f['situacao']] ?? $f['situacao']];
        if ($f['origem'] !== '') $partes[] = $f['origem'] === 'os' ? 'Origem: ordens de serviço' : 'Origem: orçamentos';
        if ($f['filial'] !== '') $partes[] = 'Empresa ' . $f['filial'];
        if ($f['status'] !== '') $partes[] = 'Status ' . $f['status'];
        if ($f['data_inicio'] !== '' || $f['data_fim'] !== '') {
            $rotulo = ['cadastro' => 'Cadastro', 'pedido' => 'Pedido', 'entrega' => 'Entrega'][$f['data_tipo']];
            $partes[] = $rotulo . ' ' . ($f['data_inicio'] !== '' ? 'de ' . self::data($f['data_inicio']) : '')
                . ($f['data_inicio'] !== '' && $f['data_fim'] !== '' ? ' ' : '')
                . ($f['data_fim'] !== '' ? 'até ' . self::data($f['data_fim']) : '');
        }
        if ($f['texto'] !== '') $partes[] = 'Busca: "' . $f['texto'] . '"';
        $partes[] = 'Valor total: ' . self::moeda($dados->valor_total ?? 0);
        return implode(' · ', $partes);
    }

    private static function nomeCliente($r): string
    {
        return trim((string) ($r->cliente_nome ?? '')) ?: 'Cliente ' . ($r->cliente_codigo ?? '');
    }

    private static function subtituloCliente($r): string
    {
        $apelido = trim((string) ($r->cliente_apelido ?? ''));
        $nome = mb_strtolower(self::nomeCliente($r));
        $local = implode('/', array_filter([$r->cliente_cidade ?? '', $r->cliente_uf ?? '']));
        return implode(' · ', array_filter([
            $apelido !== '' && strpos($nome, mb_strtolower($apelido)) === false ? $apelido : '',
            $local,
        ]));
    }

    // Telefones de preenchimento do desktop ficam em branco
    private static function telefone($r): string
    {
        foreach ([$r->cliente_celular ?? '', $r->cliente_telefone ?? ''] as $fone) {
            $digitos = preg_replace('/\D/', '', (string) $fone);
            if (strlen($digitos) >= 8 && trim($digitos, '0') !== '') return trim((string) $fone);
        }
        return '';
    }

    private static function moeda($valor): string
    {
        return 'R$ ' . number_format((float) $valor, 2, ',', '.');
    }

    private static function data($data): string
    {
        return $data && strtotime($data) > 0 && substr($data, 0, 4) !== '0000' ? date('d/m/Y', strtotime($data)) : '';
    }
}
