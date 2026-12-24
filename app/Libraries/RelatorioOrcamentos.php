<?php

namespace App\Libraries;

use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Relatório personalizado de Vendas > Orçamentos (e, pela mesma rotina, OS e pedidos): o botão Imprimir da consulta
 * de orçamentos do SAX desktop (TFRM_RelatorioOrcamentos, sem FastReport). Os dados vêm de GET /pedidos_venda/relatorio
 * (filtros da listagem + filtros e opções do relatório); aqui saem o PDF (Dompdf, modelo includes/relatorio_pdf.php
 * com o corpo general/quotes/relatorio_pdf.php), a planilha XLSX e o CSV.
 * Até LIMITE_IMEDIATO registros o arquivo sai na hora (gerarNaHora); acima disso agendar() cria a notificação "P" e
 * processar() grava o arquivo em ArquivosGerados::pasta() e conclui a notificação, como Clientes > Relatório.
 * Permissões do desktop: Relatórios 017.08 (019.07 em pedidos); outro vendedor com 017.47 (019.26); custo e margem
 * com 017.42 (019.23) — conferidas de novo pela API.
 */
class RelatorioOrcamentos
{
    public const LIMITE_IMEDIATO = 1000;

    public const TELAS = [
        'orcamentos' => [
            'titulo' => 'Relatório de orçamentos', 'rota' => 'general/quotes', 'plural' => 'orçamentos', 'singular' => 'orçamento',
            'relatorio' => '017.08', 'outros' => '017.47', 'margem' => '017.42', 'arquivo' => 'relatorio-orcamentos',
            'situacoes' => ['EA' => 'Em aberto', 'RE' => 'Reprovados', 'CA' => 'Cancelados', 'todas' => 'Todas'], 'padrao' => 'EA',
        ],
        'os' => [
            'titulo' => 'Relatório de ordens de serviço', 'rota' => 'general/work_orders', 'plural' => 'ordens de serviço', 'singular' => 'ordem de serviço',
            'relatorio' => '017.08', 'outros' => '017.47', 'margem' => '017.42', 'arquivo' => 'relatorio-ordens-servico',
            // Como o relatório do desktop, entram também as OS que já viraram pedido (com as permissões de Pedidos)
            'situacoes' => ['todas' => 'Todas', 'EA' => 'Em aberto', 'AI,AP' => 'Aprovadas', 'FP' => 'Faturadas parcialmente', 'FI' => 'Faturadas', 'BM' => 'Baixadas', 'RE' => 'Reprovadas', 'CA' => 'Canceladas'], 'padrao' => 'todas',
            'pedido' => ['consultar' => '019.04', 'outros' => '019.26', 'margem' => '019.23'],
        ],
        'pedidos' => [
            'titulo' => 'Relatório de pedidos de venda', 'rota' => 'general/sales', 'plural' => 'pedidos', 'singular' => 'pedido',
            'relatorio' => '019.07', 'outros' => '019.26', 'margem' => '019.23', 'arquivo' => 'relatorio-pedidos',
            'situacoes' => ['AI,AP,FP' => 'A faturar', 'AI,AP' => 'Aprovados', 'FP' => 'Faturados parcialmente', 'FI' => 'Faturados', 'BM' => 'Baixados', 'CA' => 'Cancelados', 'todas' => 'Todas'],
            'padrao' => 'AI,AP,FP',
        ],
    ];

    public const ROTULOS_AGRUPAR = [
        'cliente' => 'Cliente', 'status' => 'Status', 'empresa' => 'Empresa', 'vendedor' => 'Vendedor', 'tipo_pedido' => 'Tipo de pedido',
        'estado' => 'Estado', 'tipo_os' => 'Tipo de OS',
    ];

    /**
     * Permissão que falta para ver algo ('outros' ou 'margem') no relatório; '' quando tem todas. Na OS, quem consulta as que
     * viraram pedido precisa também da permissão de Pedidos (a mesma regra da API).
     */
    public static function permissaoQueFalta(array $t, string $qual): string
    {
        if (!has_permission($t[$qual])) {
            return $t[$qual];
        }
        $pedido = $t['pedido'] ?? null;
        return $pedido && has_permission($pedido['consultar']) && !has_permission($pedido[$qual]) ? $pedido[$qual] : '';
    }

    // Parâmetros aceitos (repassados à API depois de limpos): os da listagem e os do relatório
    private const PARAMETROS = [
        'situacao', 'texto', 'filial', 'status', 'origem', 'vendedor', 'cliente', 'data_tipo', 'data_inicio', 'data_fim', 'avancado', 'codigos',
        'tipo', 'agrupar', 'exibir_produtos', 'exibir_servicos', 'margem', 'exibir_nome', 'data_exibir', 'ordem', 'itens',
        'produto', 'grupo', 'transportadora', 'centro_custo', 'tipo_pedido', 'destacados', 'pronta_entrega',
    ];
    // Filtros que a listagem manda para a página (os do relatório ficam na própria página)
    public const DA_LISTAGEM = ['situacao', 'texto', 'filial', 'status', 'origem', 'data_tipo', 'data_inicio', 'data_fim', 'avancado', 'avancado_texto', 'codigos'];

    public const NOMES_SITUACAO = ListagemVendas::NOMES_SITUACAO;

    /** Só os parâmetros conhecidos, como texto curto (o filtro avançado e a lista de códigos podem ser maiores). */
    public static function parametros(array $entrada): array
    {
        $saida = [];
        foreach (self::PARAMETROS as $nome) {
            $valor = trim((string) ($entrada[$nome] ?? ''));
            if ($valor !== '') {
                $saida[$nome] = mb_substr($valor, 0, in_array($nome, ['avancado', 'codigos'], true) ? 20000 : 200);
            }
        }
        return $saida;
    }

    private static function config(string $tela): array
    {
        if (!isset(self::TELAS[$tela])) {
            throw PageNotFoundException::forPageNotFound();
        }
        return self::TELAS[$tela];
    }

    private static function curl()
    {
        helper(['Curl']);
        return \Config\Services::curlrequest(curl_opts());
    }

    /** Página do relatório (filtros, opções e geração). */
    public static function pagina(string $tela, $request)
    {
        $t = self::config($tela);
        if (!has_permission($t['relatorio'])) {
            session()->setFlashdata('error_permissao', aviso_permissao($t['relatorio']));
            return redirect()->to(base_url($t['rota']));
        }
        // Filtros trazidos da listagem (Exportar > Relatório personalizado), com a descrição para o resumo
        $listagem = [];
        foreach (self::DA_LISTAGEM as $nome) {
            $valor = trim((string) $request->getGet($nome));
            if ($valor !== '') {
                $listagem[$nome] = mb_substr($valor, 0, in_array($nome, ['avancado', 'codigos'], true) ? 20000 : 300);
            }
        }
        $usuario = session()->get('user_data') ?? [];
        return view('general/quotes/relatorio', [
            'pagetitle'  => $t['titulo'],
            'controller' => service('router')->controllerName(),
            'method'     => service('router')->methodName(),
            'styles'     => ['/plugins/toastr/toastr.min.css'],
            'scripts'    => ['/plugins/toastr/toastr.min.js'],
            'scripts_m'  => ['/dist/js/general/quotes/relatorio.js'],
            'tela'       => $tela,
            't'          => $t,
            'listagem'   => $listagem,
            'limite'     => self::LIMITE_IMEDIATO,
            'usuario'    => ['codigo' => (int) ($usuario['id'] ?? 0), 'nome' => (string) ($usuario['nome'] ?? '')],
        ]);
    }

    /** Quantidade de registros com os filtros: [status, total ou mensagem]. */
    public static function contar($curl, string $tela, array $parametros): array
    {
        $resposta = $curl->request('GET', 'pedidos_venda/relatorio', ['http_errors' => false, 'query' => ['tela' => $tela] + $parametros + ['somente_total' => 1]]);
        $dados = json_decode((string) $resposta->getBody());
        return [$resposta->getStatusCode(), $resposta->getStatusCode() === 200 ? (int) ($dados->total ?? 0) : strip_tags(str_replace('<br>', ' ', $dados->message ?? 'Não foi possível contar os registros.'))];
    }

    /** GET <rota>/relatorio/gerar/{pdf|xlsx|csv}?<parâmetros>&descricao= (até LIMITE_IMEDIATO registros). */
    public static function gerarNaHora(string $tela, string $formato, $request)
    {
        $t = self::config($tela);
        $formato = strtolower($formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if (!has_permission($t['relatorio'])) {
            session()->setFlashdata('error_permissao', aviso_permissao($t['relatorio']));
            return redirect()->to(base_url($t['rota']));
        }
        $curl = self::curl();
        $parametros = self::parametros($request->getGet());
        [$status, $total] = self::contar($curl, $tela, $parametros);
        if ($status !== 200) {
            return service('response')->setStatusCode($status)->setBody(esc($total) . ' Volte, ajuste os filtros e gere de novo.');
        }
        if ($total > self::LIMITE_IMEDIATO) {
            return service('response')->setStatusCode(422)->setBody('O relatório tem mais de ' . self::LIMITE_IMEDIATO . ' registros e é gerado em segundo plano. Volte e use o botão Gerar da tela do relatório.');
        }
        ini_set('memory_limit', '1024M');
        set_time_limit(300);
        try {
            return (new self($curl))->gerar($tela, $formato, $parametros, mb_substr(trim((string) $request->getGet('descricao')), 0, 3000));
        } catch (\RuntimeException $e) {
            return service('response')->setStatusCode($e->getCode() ?: 502)->setBody(esc($e->getMessage()) . ' Volte e tente novamente.');
        }
    }

    /** POST <rota>/relatorio/agendar { formato, parametros, descricao, total } — notificação "em processamento". */
    public static function agendar(string $tela, $request)
    {
        $t = self::config($tela);
        $resposta = service('response');
        if (!has_permission($t['relatorio'])) {
            return $resposta->setStatusCode(403)->setJSON(['message' => aviso_permissao($t['relatorio'])]);
        }
        $corpo = $request->getJSON(true) ?? [];
        $formato = in_array($corpo['formato'] ?? '', ['csv', 'xlsx', 'pdf'], true) ? $corpo['formato'] : 'pdf';
        $parametros = self::parametros((array) ($corpo['parametros'] ?? []));
        $total = (int) ($corpo['total'] ?? 0);
        $r = self::curl()->request('POST', 'notificacao', ['http_errors' => false, 'json' => [
            'tipo'       => 'RELATORIO',
            'titulo'     => 'Gerando: ' . $t['titulo'],
            'mensagem'   => 'Gerando o arquivo ' . strtoupper($formato) . ($total ? ' com ' . number_format($total, 0, ',', '.') . ' ' . $t['plural'] : '') . '. Você será avisado aqui quando terminar.',
            'situacao'   => 'P',
            'link'       => $t['rota'] . '/relatorio',
            'parametros' => ['tela' => 'relatorio_vendas', 'tela_vendas' => $tela, 'formato' => $formato, 'filtros' => $parametros, 'descricao' => mb_substr(trim((string) ($corpo['descricao'] ?? '')), 0, 3000)],
        ]]);
        $dados = json_decode((string) $r->getBody());
        if ($r->getStatusCode() !== 201 || empty($dados->id)) {
            return $resposta->setStatusCode(502)->setJSON(['message' => 'Não foi possível iniciar a geração em segundo plano agora. Tente novamente.']);
        }
        return $resposta->setJSON(['id' => (int) $dados->id]);
    }

    /** POST <rota>/relatorio/processar/{id} — gera o relatório agendado, grava o arquivo (2 dias) e conclui a notificação. */
    public static function processar(string $tela, int $id)
    {
        $t = self::config($tela);
        $resposta = service('response');
        session_write_close();
        ignore_user_abort(true);
        set_time_limit(0);
        ini_set('memory_limit', '2048M');

        $curl = self::curl();
        $consulta = $curl->request('GET', 'notificacao/' . $id, ['http_errors' => false]);
        $n = json_decode((string) $consulta->getBody());
        if ($consulta->getStatusCode() !== 200 || ($n->situacao ?? '') !== 'P' || ($n->parametros->tela ?? '') !== 'relatorio_vendas' || ($n->parametros->tela_vendas ?? '') !== $tela) {
            return $resposta->setStatusCode(404)->setJSON(['message' => 'Relatório não encontrado ou já processado.']);
        }
        $trava = fopen(ArquivosGerados::pasta() . $id . '.trava', 'c');
        if (!$trava || !flock($trava, LOCK_EX | LOCK_NB)) {
            return $resposta->setStatusCode(409)->setJSON(['message' => 'O relatório já está sendo gerado.']);
        }

        $formato = in_array($n->parametros->formato ?? '', ['csv', 'xlsx', 'pdf'], true) ? $n->parametros->formato : 'pdf';
        $parametros = self::parametros((array) ($n->parametros->filtros ?? []));
        $nome = ArquivosGerados::novoNome($formato);
        $caminho = ArquivosGerados::pasta() . $nome;
        $inicio = microtime(true);
        try {
            if (!has_permission($t['relatorio'])) {
                throw new \RuntimeException('Você não tem mais a permissão de relatórios (' . $t['relatorio'] . ').', 403);
            }
            (new self($curl))->gerar($tela, $formato, $parametros, (string) ($n->parametros->descricao ?? ''), $caminho);
            $curl->request('PUT', 'notificacao/' . $id, ['http_errors' => false, 'json' => [
                'situacao'     => 'C',
                'titulo'       => 'Relatório pronto: ' . $t['titulo'],
                'mensagem'     => 'Arquivo ' . strtoupper($formato) . ' gerado em ' . max(1, (int) round(microtime(true) - $inicio)) . ' s. Disponível para baixar por 2 dias.',
                'arquivo'      => $nome,
                'nome_arquivo' => $t['arquivo'] . '-' . date('Ymd-Hi') . '.' . $formato,
            ]]);
            $resultado = ['ok' => true];
        } catch (\Throwable $e) {
            @unlink($caminho);
            log_message('error', 'Relatório de vendas em segundo plano ({id}): {erro}', ['id' => $id, 'erro' => $e->getMessage()]);
            $curl->request('PUT', 'notificacao/' . $id, ['http_errors' => false, 'json' => [
                'situacao' => 'E',
                'titulo'   => 'Relatório não gerado: ' . $t['titulo'],
                'mensagem' => $e instanceof \RuntimeException ? $e->getMessage() : 'Erro inesperado ao gerar o arquivo. Tente novamente com menos registros ou em planilha (XLSX).',
            ]]);
            $resultado = ['ok' => false];
        }
        flock($trava, LOCK_UN);
        fclose($trava);
        @unlink(ArquivosGerados::pasta() . $id . '.trava');
        return $resposta->setJSON($resultado);
    }

    /* ---------- geração ---------- */

    private $curl;

    public function __construct($curl)
    {
        $this->curl = $curl;
    }

    /**
     * Gera o arquivo. Com $destino grava em disco e devolve o caminho; sem ele devolve a resposta para o navegador.
     * Erro da API vira \RuntimeException com a mensagem (código = status HTTP).
     */
    public function gerar(string $tela, string $formato, array $parametros, string $filtros, ?string $destino = null)
    {
        $t = self::config($tela);
        $resposta = $this->curl->request('GET', 'pedidos_venda/relatorio', ['http_errors' => false, 'timeout' => 900, 'query' => ['tela' => $tela] + $parametros]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->totais)) {
            throw new \RuntimeException(strip_tags(str_replace('<br>', ' ', $dados->message ?? 'Não foi possível montar o relatório agora.')), $resposta->getStatusCode() ?: 502);
        }
        $exportacao = new Exportacao($this->curl);
        if ($destino !== null) {
            $exportacao->gravarEm($destino);
        }
        $arquivo = $t['arquivo'] . '-' . date('Ymd-Hi');
        $o = $dados->opcoes;
        $descricao = trim(implode(' · ', array_filter([$filtros, $dados->descricao_opcoes ?? ''])));

        if ($formato === 'pdf') {
            $corpo = view('general/quotes/relatorio_pdf', ['d' => $dados, 't' => $t]);
            $titulo = $t['titulo'] . ($o->tipo === 'sintetico' ? ' (sintético)' : '');
            return $exportacao->pdf($arquivo, $titulo, [], [], $descricao, 'landscape', ['corpo' => $corpo, 'total' => (int) $dados->totais->quantidade]);
        }

        [$linhas, $colunasTexto] = self::planilha($dados);
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, $t['titulo'], $linhas, $descricao, $colunasTexto, 'B2');
    }

    /**
     * Linhas da planilha: sintético = uma por grupo; analítico = uma por registro ou, com produtos/serviços, uma por
     * item (os dados do registro repetidos em cada linha, para filtrar e somar no Excel).
     */
    public static function planilha($dados): array
    {
        $o = $dados->opcoes;
        $margem = !empty($dados->margem);
        $rotuloGrupo = self::ROTULOS_AGRUPAR[$o->agrupar] ?? '';
        // Ordens de serviço: técnico e tipo de OS (a API só os devolve nessa tela)
        $os = isset($dados->data[0]) && property_exists($dados->data[0], 'tecnico_nome');

        if ($o->tipo === 'sintetico') {
            $linhas = [array_merge([$rotuloGrupo, 'Registros', 'Total dos produtos', 'Total dos serviços', 'Descontos', 'Total geral'], $margem ? ['Custo', 'Margem', 'Margem (%)'] : [])];
            foreach ($dados->grupos as $g) {
                $linhas[] = array_merge([$g->rotulo, (int) $g->quantidade, (float) $g->total_produtos, (float) $g->total_servicos, (float) $g->descontos, (float) $g->total_geral],
                    $margem ? [(float) $g->custo, (float) $g->margem, (float) $g->margem_perc] : []);
            }
            return [$linhas, []];
        }

        $comItens = !empty($o->exibir_produtos) || !empty($o->exibir_servicos);
        $cab = ['Número', 'Tipo', 'Data', self::rotuloData($o->data_exibir), 'Empresa', 'Cliente', 'CPF/CNPJ', 'Cidade/UF', 'Vendedor', 'Situação', 'Status', 'Tipo de pedido',
            'Total dos produtos', 'Total dos serviços', 'Descontos', 'Total geral'];
        if ($os) {
            array_splice($cab, 9, 0, ['Técnico', 'Tipo de OS']);
        }
        if ($margem) {
            array_push($cab, 'Custo', 'Margem', 'Margem (%)');
        }
        if ($comItens) {
            array_push($cab, 'Item', 'Código do item', 'Descrição do item', 'Referência', 'Unidade', 'Quantidade', 'Unitário', 'Desconto do item', 'Total do item', 'Separado', 'Faturado');
            if ($margem) {
                $cab[] = 'Custo do item';
            }
        }
        // Coluna do grupo na frente (o cliente já tem a coluna dele)
        $colunaGrupo = $rotuloGrupo && $o->agrupar !== 'cliente';
        if ($colunaGrupo) {
            array_unshift($cab, $rotuloGrupo);
        }
        $linhas = [$cab];
        foreach ($dados->data as $r) {
            $base = [
                (int) $r->codigo, (string) ($r->tipo_nome ?? ''), self::data($r->data_cadastro ?? ''), self::data($r->data_exibir ?? ''),
                trim(($r->filial ?? '') . ' - ' . ($r->empresa ?? ''), ' -'), (string) $r->cliente_exibir, (string) ($r->cliente_documento ?? ''),
                implode('/', array_filter([$r->cliente_cidade ?? '', $r->cliente_uf ?? ''])), (string) ($r->vendedor_nome ?? ''),
                self::NOMES_SITUACAO[$r->situacao][0] ?? $r->situacao, (string) ($r->status_nome ?? ''), (string) ($r->tipo_pedido_nome ?? ''),
                (float) $r->total_produtos, (float) $r->total_servicos, round((float) $r->desc_prod + (float) $r->desc_serv, 2), (float) $r->total_geral,
            ];
            if ($os) {
                array_splice($base, 9, 0, [(string) ($r->tecnico_nome ?? ''), (string) ($r->tipo_os_nome ?? '')]);
            }
            if ($margem) {
                array_push($base, (float) $r->custo, (float) $r->margem, (float) $r->margem_perc);
            }
            if ($colunaGrupo) {
                array_unshift($base, self::grupoDo($r, $o->agrupar));
            }
            $itens = [];
            foreach (($r->produtos ?? []) as $p) {
                $itens[] = array_merge(['Produto ' . $p->sequencia, (int) $p->produto, (string) $p->descricao, (string) ($p->referencia ?? ''), (string) ($p->unidade ?? ''),
                    (float) $p->quantidade, (float) $p->unitario, (float) $p->desconto, round((float) $p->total, 2), (float) $p->separado, (float) $p->faturado], $margem ? [round((float) ($p->custo ?? 0), 2)] : []);
            }
            foreach (($r->servicos ?? []) as $s) {
                $itens[] = array_merge(['Serviço ' . $s->sequencia, (int) $s->servico, (string) $s->descricao, '', '',
                    (float) $s->quantidade, (float) $s->unitario, (float) $s->desconto, round((float) $s->total, 2), '', ''], $margem ? [round((float) ($s->custo ?? 0), 2)] : []);
            }
            if (!$comItens) {
                $linhas[] = $base;
                continue;
            }
            if (!$itens) {
                $itens[] = array_fill(0, 11 + ($margem ? 1 : 0), '');
            }
            foreach ($itens as $i) {
                $linhas[] = array_merge($base, $i);
            }
        }
        // CPF/CNPJ como texto (zeros à esquerda)
        return [$linhas, [array_search('CPF/CNPJ', $cab, true) + 1]];
    }

    public static function grupoDo($r, string $agrupar): string
    {
        switch ($agrupar) {
            case 'cliente': return (string) $r->cliente_exibir;
            case 'status': return (string) ($r->status_nome ?: '(sem status)');
            case 'empresa': return $r->filial ? trim($r->filial . ' - ' . ($r->empresa ?? '')) : '(sem empresa)';
            case 'vendedor': return (string) ($r->vendedor_nome ?: '(sem vendedor)');
            case 'tipo_pedido': return (string) ($r->tipo_pedido_nome ?: '(sem tipo de pedido)');
            case 'estado': return (string) (($r->cliente_uf ?? '') ?: '(sem estado)');
            case 'tipo_os': return (string) (($r->tipo_os_nome ?? '') ?: '(sem tipo de OS)');
            default: return '';
        }
    }

    public static function rotuloData(string $qual): string
    {
        return ['validade' => 'Validade', 'previsao' => 'Previsão de entrega', 'aprovacao' => 'Aprovação'][$qual] ?? 'Validade';
    }

    public static function data($data): string
    {
        $dia = substr((string) $data, 0, 10);
        return preg_match('/^\d{4}-\d{2}-\d{2}$/', $dia) && $dia > '1900-01-01' ? implode('/', array_reverse(explode('-', $dia))) : '';
    }

    public static function moeda($v): string
    {
        return number_format((float) $v, 2, ',', '.');
    }
}
