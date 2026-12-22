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
            // Como o desktop (ORCAMENTOS.pas): relatório em PDF com 017.08 e planilha (XLSX/CSV) com 017.64 Exportação Excel
            'relatorios' => '017.08',
            'planilha'   => '017.64',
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
            'novo'       => ['sales/budget?tipo=3', 'Nova OS', '017.05'],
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
        // Contratos de venda (TIPO 4) nas duas fases: em aberto (017.01) e finalizados (019.01)
        'contratos' => [
            'titulo'     => 'Contratos de venda',
            'rota'       => 'general/sales_contracts',
            'singular'   => 'contrato',
            'plural'     => 'contratos',
            'arquivo'    => 'contratos-de-venda',
            'ajuda'      => ['saxweb-contratos-de-venda', 'os contratos de venda'],
            'novo'       => ['sales/budget?tipo=4', 'Novo contrato', '017.05'],
            'consultar'  => ['017.01', '019.01'],
            'relatorios' => '017.08',
            'situacoes'  => [
                // Encerrados (FI/BM) e reprovados: "Todas" + filtro avançado pela situação
                'EA,AI,AP,FP' => 'Ativos',
                'EA'          => 'Em aberto',
                'AI,AP,FP'    => 'Convertidos em pedido',
                'CA'          => 'Cancelados',
                'todas'       => 'Todas',
            ],
            'padrao'     => 'EA,AI,AP,FP',
            'data'       => 'Fim da vigência',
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

    private const ORDENACOES = ['codigo', 'data_cadastro', 'data_pedido', 'previsao_entrega', 'cliente', 'vendedor', 'total_geral', 'situacao', 'status', 'empresa', 'inicio_vigencia', 'fim_vigencia'];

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
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, $rota) === false ? $anterior : base_url('modulos'));
    }

    /** Página da listagem. */
    public static function tela(string $tela)
    {
        $t = self::TELAS[$tela];
        if (!self::podeConsultar($t)) {
            return self::negar($t['consultar'][0], $t['rota']);
        }

        // Filtro avançado: escolha de campos e valores com busca (select2)
        $styles = [
            '/plugins/toastr/toastr.min.css',
            '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css',
            '/plugins/select2/css/select2.min.css',
            '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css',
        ];
        $scripts = [
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
            '/plugins/datatables-checkboxes/js/dataTables.checkboxes.min.js',
            '/plugins/toastr/toastr.min.js',
            '/plugins/select2/js/select2.full.min.js',
            '/plugins/select2/js/i18n/pt-BR.js',
        ];
        if (in_array($tela, ['pedidos', 'contratos'], true)) {
            // Separação de produtos (modal extraído da listagem antiga)
            $scripts[] = '/plugins/moment/moment.min.js';
            $scripts[] = '/plugins/inputmask/jquery.inputmask.min.js';
        }
        $entrada = ['pedidos' => 'sales', 'orcamentos' => 'quotes', 'os' => 'work_orders', 'contratos' => 'sales_contracts'][$tela];

        return view($tela === 'contratos' ? 'general/sales_contracts/index' : 'general/sales/listagem_vendas', [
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
     *     &avancado=<JSON>&avancado_texto=&colunas=a,b,c (XLSX e CSV seguem as colunas da grid do usuário)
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
        // PDF com a permissão de relatórios; XLSX/CSV com a de exportação para planilha, quando a tela tem uma própria
        $permissao = self::permissaoExportacao($t, $formato);
        if (!has_permission($permissao)) {
            session()->setFlashdata('error_permissao', aviso_permissao($permissao));
            return redirect()->to(base_url($t['rota']));
        }

        helper(['Curl']);
        $curl = \Config\Services::curlrequest(curl_opts());
        $g = fn($nome) => trim((string) $request->getGet($nome));
        $filtros = self::filtrosDaRequisicao($tela, $t, $g);
        // Ordem: os campos fixos ou uma das colunas escolhidas na grid (a API confere pelo catálogo)
        $colunasGrid = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) || in_array($g('ordem'), explode(',', $colunasGrid), true) ? $g('ordem') : 'codigo';
        $direcao = $g('direcao') === 'asc' ? 'asc' : 'desc';

        $resposta = $curl->request('GET', 'pedidos_venda/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_merge(array_filter($filtros, fn($v) => $v !== ''), [
                'offset' => 0,
                'limit'  => -1,
                'ordem'  => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ], array_filter(['avancado' => $g('avancado'), 'colunas' => $colunasGrid], fn($v) => $v !== '')),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        // Filtro avançado inválido: a API explica o problema
        if ($resposta->getStatusCode() === 422) {
            return service('response')->setStatusCode(422)
                ->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return service('response')->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação de ' . $t['plural'] . ' agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($curl);
        $arquivo = $t['arquivo'] . '-' . date('Ymd-Hi');
        $descricaoFiltros = self::descreverFiltros($t, $filtros, $dados, $g('avancado') !== '' ? $g('avancado_texto') : '');

        if ($formato === 'pdf' && $tela === 'contratos') {
            $colunas = [
                ['titulo' => 'Nº', 'largura' => '6%', 'classe' => 'num'],
                ['titulo' => 'Cliente', 'largura' => '28%'],
                ['titulo' => 'Vigência', 'largura' => '15%'],
                ['titulo' => 'Vendedor', 'largura' => '13%'],
                ['titulo' => 'Valor', 'largura' => '10%', 'classe' => 'num'],
                ['titulo' => 'Situação', 'largura' => '10%'],
                ['titulo' => 'Status', 'largura' => '11%'],
                ['titulo' => 'Adendos', 'largura' => '7%', 'classe' => 'num'],
            ];
            $linhas = array_map(fn($r) => [
                $r->codigo,
                ['texto' => self::nomeCliente($r), 'sub' => !empty($r->responsavel_nome) ? 'Resp. financeiro: ' . $r->responsavel_nome : self::subtituloCliente($r)],
                ['texto' => trim(self::data($r->inicio_vigencia ?? null) . ' a ' . self::data($r->fim_vigencia ?? null), ' a'), 'sub' => self::textoVigencia($r)],
                $r->vendedor_nome ?? '',
                self::moeda($r->total_geral ?? 0),
                ['texto' => self::NOMES_SITUACAO[$r->situacao][0] ?? $r->situacao, 'cor' => self::NOMES_SITUACAO[$r->situacao][1] ?? '#6b7280'],
                $r->status_nome ?? '',
                (int) ($r->adendos ?? 0),
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de contratos de venda', $colunas, $linhas, $descricaoFiltros, 'landscape');
        }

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

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunasGrid !== '') {
            $linhas = self::linhasDasColunas($curl, $tela, explode(',', $colunasGrid), $dados->data, $colunasTexto);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, $t['titulo'], $linhas, $descricaoFiltros, $colunasTexto, 'B2');
            }
        }

        if ($tela === 'contratos') {
            $linhas = [[
                'Número', 'Data', 'Empresa', 'Cliente', 'CPF/CNPJ', 'Cliente financeiro', 'Responsável financeiro', 'Início da vigência', 'Fim da vigência',
                'Vigência', 'Vendedor', 'Valor', 'Situação', 'Status', 'Adendos', 'Adendo do contrato', 'Títulos', 'Assinatura',
            ]];
            foreach ($dados->data as $r) {
                $linhas[] = [
                    $r->codigo, self::data($r->data_cadastro ?? null), trim(($r->filial ?? '') . ' - ' . ($r->empresa ?? ''), ' -'),
                    $r->cliente_nome ?? '', $r->cliente_documento ?? '', $r->cliente_financeiro_nome ?? '', $r->responsavel_nome ?? '',
                    self::data($r->inicio_vigencia ?? null), self::data($r->fim_vigencia ?? null), self::textoVigencia($r), $r->vendedor_nome ?? '',
                    (float) ($r->total_geral ?? 0), self::NOMES_SITUACAO[$r->situacao][0] ?? $r->situacao, $r->status_nome ?? '',
                    (int) ($r->adendos ?? 0), $r->contrato_pai ?? '', (int) ($r->titulos ?? 0), self::ASSINATURAS[$r->assinatura_situacao ?? ''] ?? '',
                ];
            }
            return $formato === 'csv'
                ? $exportacao->csv($arquivo, $linhas)
                : $exportacao->xlsx($arquivo, $t['titulo'], $linhas, $descricaoFiltros, [5], 'B2');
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

    /** Filtros da listagem vindos da URL (os mesmos da grid), validados. */
    private static function filtrosDaRequisicao(string $tela, array $t, callable $g): array
    {
        $data = fn($nome) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g($nome)) ? $g($nome) : '';
        $situacao = array_key_exists($g('situacao'), $t['situacoes']) ? $g('situacao') : $t['padrao'];
        return [
            'tela'        => $tela,
            'texto'       => $g('texto'),
            'situacao'    => $situacao,
            'status'      => preg_match('/^[\d,]+$/', $g('status')) ? $g('status') : '',
            'filial'      => ctype_digit($g('filial')) ? $g('filial') : '',
            'vendedor'    => ctype_digit($g('vendedor')) ? $g('vendedor') : '',
            'origem'      => in_array($g('origem'), ['orcamento', 'os'], true) ? $g('origem') : '',
            'cliente'     => ctype_digit($g('cliente')) ? $g('cliente') : '',
            'vencimento'  => $tela === 'contratos' && in_array($g('vencimento'), ['vencendo', 'vencidos', 'vigentes'], true) ? $g('vencimento') : '',
            'data_tipo'   => in_array($g('data_tipo'), ['cadastro', 'pedido', 'entrega', 'inicio_vigencia', 'fim_vigencia'], true) ? $g('data_tipo') : 'cadastro',
            'data_inicio' => $data('data_inicio'),
            'data_fim'    => $data('data_fim'),
        ];
    }

    /**
     * Planilha dos produtos e serviços ("Produtos do orçamento" e "Produtos dos orçamentos da tela", botão Excel da
     * consulta do desktop, 017.64): uma linha por item, com os dados do registro. `codigos` = registros escolhidos (o da
     * prévia ou os selecionados); sem ele, todos os registros dos filtros. Acima de 1.000 itens vai para segundo plano
     * (Notificacoes::exportar chama este mesmo método).
     * GET <rota>/exportar/itens/{xlsx|csv}?<filtros da listagem>&codigos=1,2&avancado=&avancado_texto=
     */
    public static function exportarItens(string $tela, string $formato, $request)
    {
        $t = self::TELAS[$tela];
        $formato = strtolower($formato);
        if (!in_array($formato, ['csv', 'xlsx'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if (!self::podeConsultar($t)) {
            return self::negar($t['consultar'][0], $t['rota']);
        }
        $permissao = self::permissaoExportacao($t, $formato);
        if (!has_permission($permissao)) {
            session()->setFlashdata('error_permissao', aviso_permissao($permissao));
            return redirect()->to(base_url($t['rota']));
        }
        helper(['Curl']);
        $curl = \Config\Services::curlrequest(curl_opts());
        $g = fn($nome) => trim((string) $request->getGet($nome));
        $filtros = self::filtrosDaRequisicao($tela, $t, $g);
        $codigos = preg_match('/^[\d,]+$/', $g('codigos')) ? $g('codigos') : '';
        $resposta = $curl->request('GET', 'pedidos_venda/itens', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_merge(array_filter($filtros, fn($v) => $v !== ''), array_filter(['avancado' => $g('avancado'), 'codigos' => $codigos], fn($v) => $v !== '')),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return service('response')->setStatusCode($resposta->getStatusCode())
                ->setBody(strip_tags(str_replace('<br>', ' ', $dados->message ?? 'Não foi possível exportar.')) . ' Volte e ajuste os filtros.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return service('response')->setStatusCode(502)
                ->setBody('Não foi possível gerar a planilha dos produtos agora. Volte e tente novamente.');
        }
        $umRegistro = $codigos !== '' && strpos($codigos, ',') === false;
        $arquivo = ($umRegistro ? 'produtos-' . $t['singular'] . '-' . $codigos : 'produtos-' . $t['arquivo']) . '-' . date('Ymd-Hi');
        $arquivo = str_replace(['ç', 'ã', 'õ', 'é', ' '], ['c', 'a', 'o', 'e', '-'], $arquivo);
        $descricaoFiltros = $codigos !== ''
            ? (($umRegistro ? ucfirst($t['singular']) . ' ' : 'Registros ') . str_replace(',', ', ', mb_strimwidth($codigos, 0, 300, '…')))
            : self::descreverFiltros($t, $filtros, (object) ['valor_total' => array_sum(array_map(fn($r) => (float) $r->total, $dados->data))], $g('avancado') !== '' ? $g('avancado_texto') : '');

        $linhas = [[
            'Número', 'Data', 'Validade', 'Empresa', 'Cliente', 'CPF/CNPJ', 'Cidade/UF', 'Vendedor', 'Situação', 'Status',
            'Tipo do item', 'Sequência', 'Código', 'Descrição', 'Referência', 'Marca', 'Unidade', 'Quantidade', 'Qtde. separada',
            'Qtde. faturada', 'Fator qtde.', 'Valor unitário', 'Desconto', 'Desconto (%)', 'Total líquido', 'Tabela de preço', 'Complemento',
        ]];
        foreach ($dados->data as $r) {
            $linhas[] = [
                $r->codigo, self::data($r->data_cadastro ?? null), self::data($r->data_validade ?? null), $r->filial ?? '',
                self::nomeCliente($r), $r->cliente_documento ?? '', implode('/', array_filter([$r->cliente_cidade ?? '', $r->cliente_uf ?? ''])),
                $r->vendedor_nome ?? '', self::NOMES_SITUACAO[$r->situacao][0] ?? $r->situacao, $r->status_nome ?? '',
                $r->item_tipo_nome ?? '', (int) $r->sequencia, (int) $r->item_codigo, $r->descricao ?? '', $r->referencia ?? '', $r->marca ?? '',
                $r->unidade ?? '', (float) $r->quantidade, (float) $r->separada, (float) $r->faturada, (float) $r->fator_qtde,
                (float) $r->unitario, (float) $r->desconto, (float) $r->desconto_perc, (float) $r->total,
                !empty($r->tabela) ? trim($r->tabela . ' - ' . ($r->tabela_nome ?? ''), ' -') : '', $r->complemento ?? '',
            ];
        }
        $exportacao = new Exportacao($curl);
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Produtos', $linhas, $descricaoFiltros, [6, 15], 'C2');
    }

    /** Permissão da exportação no formato: PDF = relatórios; XLSX/CSV = planilha (orçamentos: 017.64) ou relatórios. */
    public static function permissaoExportacao(array $t, string $formato): string
    {
        return $formato === 'pdf' ? $t['relatorios'] : ($t['planilha'] ?? $t['relatorios']);
    }

    public const ASSINATURAS = ['ENVIADO' => 'Enviado para assinatura', 'ASSINADO' => 'Assinado', 'RECUSADO' => 'Recusado', 'CANCELADO' => 'Cancelado', 'ERRO' => 'Erro no envio'];

    /** "vence em N dias" / "vencido há N dias" / "vigente" do contrato (listagem da API: vigencia_situacao, dias_para_vencer). */
    private static function textoVigencia($r): string
    {
        $dias = isset($r->dias_para_vencer) ? (int) $r->dias_para_vencer : null;
        switch ($r->vigencia_situacao ?? '') {
            case 'vencido': return 'Vencido há ' . abs($dias) . ' dia(s)';
            case 'vencendo': return $dias === 0 ? 'Vence hoje' : 'Vence em ' . $dias . ' dia(s)';
            case 'vigente': return 'Vigente';
            case 'futuro': return 'Ainda não começou';
            case 'encerrado': return 'Encerrado';
            default: return '';
        }
    }

    private static function dataDaTela(string $tela, $r)
    {
        if ($tela === 'contratos') return $r->fim_vigencia ?? null;
        if ($tela === 'orcamentos') return $r->data_validade ?? null;
        return $r->previsao_entrega ?? null;
    }

    /**
     * Linhas da exportação pelas colunas escolhidas na grid (catálogo em GET /grid_preferencia/vendas_<tela>).
     * "Nº / data" sai como Número + Data e "Cliente" como Cliente + CPF/CNPJ. Vazio se o catálogo não carregar.
     * Também usada por Vendas > Controle de pedidos (tela controle_pedidos: etapa, notas e prazo da entrega).
     */
    public static function linhasDasColunas($curl, string $tela, array $chaves, array $registros, ?array &$colunasTexto): array
    {
        $colunasTexto = [];
        $resposta = $curl->request('GET', 'grid_preferencia/vendas_' . $tela, ['http_errors' => false]);
        $catalogo = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || empty($catalogo->colunas)) {
            return [];
        }
        $porChave = [];
        foreach ($catalogo->colunas as $c) {
            $porChave[$c->coluna] = $c;
        }

        // Cada coluna: [cabeçalho, função que extrai o valor, texto?]
        $saida = [];
        foreach ($chaves as $chave) {
            $c = $porChave[$chave] ?? null;
            if (!$c) continue;
            $campo = $c->dado;
            switch ($c->tipo) {
                case 'numero_venda':
                    $saida[] = ['Número', fn($r) => $r->codigo, false];
                    $saida[] = ['Data', fn($r) => self::data(in_array($tela, ['pedidos', 'controle_pedidos'], true) && !empty($r->data_pedido) ? $r->data_pedido : ($r->data_cadastro ?? null)), false];
                    break;
                case 'vigencia':
                    $saida[] = ['Início da vigência', fn($r) => self::data($r->inicio_vigencia ?? null), false];
                    $saida[] = ['Fim da vigência', fn($r) => self::data($r->fim_vigencia ?? null), false];
                    $saida[] = ['Vigência', fn($r) => self::textoVigencia($r), false];
                    break;
                case 'adendos':
                    $saida[] = [$c->rotulo, fn($r) => (int) ($r->adendos ?? 0), false];
                    break;
                case 'assinatura':
                    $saida[] = [$c->rotulo, fn($r) => self::ASSINATURAS[$r->assinatura_situacao ?? ''] ?? '', false];
                    break;
                case 'cliente_contrato':
                    $saida[] = ['Cliente', fn($r) => self::nomeCliente($r), false];
                    $saida[] = ['CPF/CNPJ', fn($r) => $r->cliente_documento ?? '', true];
                    $saida[] = ['Responsável financeiro', fn($r) => $r->responsavel_nome ?? '', false];
                    break;
                case 'cliente':
                    $saida[] = ['Cliente', fn($r) => self::nomeCliente($r), false];
                    $saida[] = ['CPF/CNPJ', fn($r) => $r->cliente_documento ?? '', true];
                    break;
                case 'situacao':
                    $saida[] = [$c->rotulo, fn($r) => self::NOMES_SITUACAO[$r->situacao][0] ?? $r->situacao, false];
                    break;
                case 'etapa':
                    $saida[] = [$c->rotulo, fn($r) => $r->etapa_nome ?? '', false];
                    break;
                case 'notas':
                    $saida[] = [$c->rotulo, fn($r) => $r->notas ?? '', true];
                    break;
                case 'prazo':
                    $saida[] = ['Previsão de entrega', fn($r) => self::data($r->previsao ?? null), false];
                    break;
                case 'telefone':
                    $saida[] = [$c->rotulo, fn($r) => self::telefone($r), true];
                    break;
                case 'data':
                    $saida[] = [$c->rotulo, fn($r) => self::data($r->$campo ?? null), false];
                    break;
                case 'sn':
                    $saida[] = [$c->rotulo, fn($r) => ($r->$campo ?? '') === 'S' ? 'Sim' : 'Não', false];
                    break;
                case 'total':
                case 'moeda':
                case 'quantidade':
                case 'numero':
                    $saida[] = [$c->rotulo, fn($r) => isset($r->$campo) && $r->$campo !== null ? (float) $r->$campo : '', false];
                    break;
                default:
                    // Documentos e identificações como texto, para não perder zeros
                    $saida[] = [$c->rotulo, fn($r) => (string) ($r->$campo ?? ''), $c->tipo === 'texto' && in_array($chave, ['cliente_documento', 'id_interna'], true)];
            }
        }
        if (!$saida) return [];

        foreach ($saida as $i => $s) {
            if ($s[2]) $colunasTexto[] = $i + 1;
        }
        $linhas = [array_column($saida, 0)];
        foreach ($registros as $r) {
            $linhas[] = array_map(fn($s) => ($s[1])($r), $saida);
        }
        return $linhas;
    }

    private static function descreverFiltros(array $t, array $f, $dados, string $avancado = ''): string
    {
        $partes = [$t['situacoes'][$f['situacao']] ?? $f['situacao']];
        if (($f['vencimento'] ?? '') !== '') $partes[] = ['vencendo' => 'Vencendo no prazo de aviso', 'vencidos' => 'Vencidos', 'vigentes' => 'Vigentes hoje'][$f['vencimento']];
        if (($f['cliente'] ?? '') !== '') $partes[] = 'Cliente ' . $f['cliente'];
        if (($f['vendedor'] ?? '') !== '') $partes[] = 'Vendedor ' . $f['vendedor'];
        if ($f['origem'] !== '') $partes[] = $f['origem'] === 'os' ? 'Origem: ordens de serviço' : 'Origem: orçamentos';
        if ($f['filial'] !== '') $partes[] = 'Empresa ' . $f['filial'];
        if ($f['status'] !== '') $partes[] = 'Status ' . $f['status'];
        if ($f['data_inicio'] !== '' || $f['data_fim'] !== '') {
            $rotulo = ['cadastro' => 'Cadastro', 'pedido' => 'Pedido', 'entrega' => 'Entrega', 'inicio_vigencia' => 'Início da vigência', 'fim_vigencia' => 'Fim da vigência'][$f['data_tipo']];
            $partes[] = $rotulo . ' ' . ($f['data_inicio'] !== '' ? 'de ' . self::data($f['data_inicio']) : '')
                . ($f['data_inicio'] !== '' && $f['data_fim'] !== '' ? ' ' : '')
                . ($f['data_fim'] !== '' ? 'até ' . self::data($f['data_fim']) : '');
        }
        if ($f['texto'] !== '') $partes[] = 'Busca: "' . $f['texto'] . '"';
        if ($avancado !== '') $partes[] = 'Filtro avançado: ' . mb_strimwidth($avancado, 0, 400, '…');
        $partes[] = 'Valor total: ' . self::moeda($dados->valor_total ?? 0);
        return implode(' · ', $partes);
    }

    public static function nomeCliente($r): string
    {
        return trim((string) ($r->cliente_nome ?? '')) ?: 'Cliente ' . ($r->cliente_codigo ?? '');
    }

    public static function subtituloCliente($r): string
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
    public static function telefone($r): string
    {
        foreach ([$r->cliente_celular ?? '', $r->cliente_telefone ?? ''] as $fone) {
            $digitos = preg_replace('/\D/', '', (string) $fone);
            if (strlen($digitos) >= 8 && trim($digitos, '0') !== '') return trim((string) $fone);
        }
        return '';
    }

    public static function moeda($valor): string
    {
        return 'R$ ' . number_format((float) $valor, 2, ',', '.');
    }

    public static function data($data): string
    {
        return $data && strtotime($data) > 0 && substr($data, 0, 4) !== '0000' ? date('d/m/Y', strtotime($data)) : '';
    }
}
