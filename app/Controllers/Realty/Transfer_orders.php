<?php

namespace App\Controllers\Realty;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Imobiliária > Ordens de faturamento > Repasse (SAX desktop: IMOBILIARIA/forms_consulta/u_consultaOrdensContratoAdm.pas,
 * forms_cadastro/u_cadastroOrdensContratoAdm.pas e o data module u_dm_ordensRepasse.pas). Monta as páginas e a
 * exportação; a listagem, o "Filtrar" e a gravação são feitos pelo JS na API (/ordem_repasse), que confere as
 * permissões e as empresas liberadas de novo.
 * Fase 1: a prévia, o faturamento definitivo, os estornos e a NFS-e (456.06, 456.07 e 456.08) continuam no SAX desktop.
 */
class Transfer_orders extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Imobiliária > Faturamento > 456 - Repasse
    private const PERMISSAO_CONSULTAR = '456.01';
    private const PERMISSAO_NOVO = '456.02';
    private const PERMISSAO_ALTERAR = '456.03';
    private const PERMISSAO_EXCLUIR = '456.04';
    private const PERMISSAO_RELATORIOS = '456.05';

    private const ORDENACOES = ['codigo', 'descricao', 'filial', 'situacao', 'data_cadastro', 'data_alteracao', 'data_faturamento',
        'data_refer_fatur', 'data_pgto_inicial', 'data_pgto_final', 'data_lancamento', 'data_vencimento', 'total_valor', 'plano_financeiro',
        'tipo_recebimento', 'centro_custo', 'qtd_proprietarios', 'ordem_locacao'];
    public const SITUACOES = ['A' => 'Em aberto', 'P' => 'Prévia', 'F' => 'Faturada', 'C' => 'Cancelada'];
    public const CORES = ['A' => '#d39e00', 'P' => '#17a2b8', 'F' => '#28a745', 'C' => '#6c757d'];
    // O que a ordem repassa (mesma ordem das abas do cadastro)
    public const OPCOES = [
        'considerar_titulos' => 'Recebidos', 'considerar_aluguel_garantido' => 'Garantidos', 'decimo_terceiro' => '13º',
        'decimo_todos' => '13º de todos', 'considerar_extras' => 'Extras do proprietário', 'repassar_extras' => 'Extras da locação',
        'repassar_faturloja' => 'Fatur. loja', 'repassar_luvas' => 'Res Sperata', 'repassar_cancelados' => 'Cancelados',
    ];
    private const TELA = 'realty/transfer_orders';

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];

        $this->context = [
            'pagetitle' => "Ordens de faturamento de repasse",
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];

        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    private function semPermissao(string $codigo)
    {
        if (has_permission($codigo)) {
            return null;
        }

        session()->setFlashdata('error_permissao', aviso_permissao($codigo));

        if ($codigo !== self::PERMISSAO_CONSULTAR && has_permission(self::PERMISSAO_CONSULTAR)) {
            return redirect()->to(base_url(self::TELA));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, self::TELA) === false ? $anterior : base_url('modulos'));
    }

    public function index() {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }

        $this->styles[] = '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css';
        // Filtro avançado: escolha de campos e valores com busca (select2)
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
        $this->scripts_m[] = '/dist/js/realty/transfer_orders/index.js';
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR);
        return $this->tela('realty/transfer_orders/index');
    }

    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        return $this->formulario('create');
    }

    public function edit($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        return $this->formulario('edit', $id);
    }

    public function view($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        return $this->formulario('view', $id);
    }

    /**
     * Exporta as ordens com os mesmos filtros e ordem da listagem. O PDF lista as ordens como a consulta do desktop
     * (ordem, descrição, empresa, situação, período dos pagamentos, o que repassa, prévia/faturamento e total), com a soma do total.
     * GET realty/transfer_orders/exportar/{csv|xlsx|pdf}?texto=&situacao=&inicio=&fim=&referencia_inicio=&referencia_fim=&filial=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao(self::PERMISSAO_RELATORIOS)) {
            return $negado;
        }
        $filtros = $this->lerFiltros();

        // Ordem: os campos fixos ou uma das colunas escolhidas na grid (a API confere pelo catálogo)
        $colunas = preg_match('/^[a-z0-9_,]+$/', (string) $this->request->getGet('colunas')) ? (string) $this->request->getGet('colunas') : '';
        $ordem = (string) $this->request->getGet('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'codigo';
        $direcao = $this->request->getGet('direcao') === 'asc' ? 'asc' : 'desc';

        $dados = $this->consultar($filtros, ['colunas' => $colunas, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]])]);
        if (!is_object($dados)) {
            return $dados;
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'ordens-de-repasse-' . date('Ymd-Hi');
        $total = $dados->totais->total_valor ?? array_sum(array_map(fn($r) => (float) ($r->total_valor ?? 0), $dados->data));
        $descricaoFiltros = $this->descreverFiltros($filtros) . ' · Total das ordens: R$ ' . self::moeda($total);
        $situacao = fn($r) => self::SITUACOES[$r->situacao] ?? ($r->situacao_nome ?? '');
        $simNao = fn($v) => $v === 'S' ? 'Sim' : 'Não';

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Ordem', 'largura' => '6%', 'classe' => 'num'],
                ['titulo' => 'Descrição', 'largura' => '21%'],
                ['titulo' => 'Empresa', 'largura' => '14%'],
                ['titulo' => 'Situação', 'largura' => '8%'],
                ['titulo' => 'Pagamentos', 'largura' => '14%', 'classe' => 'num'],
                ['titulo' => 'Repassa', 'largura' => '18%'],
                ['titulo' => 'Prévia/fatur.', 'largura' => '8%', 'classe' => 'num'],
                ['titulo' => 'Total', 'largura' => '11%', 'classe' => 'num direita'],
            ];
            $linhas = array_map(fn($r) => [
                (string) $r->codigo,
                ['texto' => (string) $r->descricao, 'sub' => self::mesReferencia($r)],
                (string) ($r->empresa_nome ?: ('Empresa ' . $r->filial)),
                ['texto' => $situacao($r), 'cor' => self::CORES[$r->situacao] ?? '#6c757d'],
                trim(self::data($r->data_pgto_inicial) . ' a ' . self::data($r->data_pgto_final), ' a'),
                self::repassa($r),
                self::data($r->data_faturamento),
                self::moeda($r->total_valor),
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Ordens de faturamento de repasse', $colunasPdf, $linhas, $descricaoFiltros, 'landscape');
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('ordens_repasse', explode(',', $colunas), $dados->data, $colunasTexto, [
                'ordem_descricao' => fn($c) => [['Descrição', fn($r) => (string) $r->descricao, false], ['Mês de referência', fn($r) => self::mesReferencia($r), false]],
                'situacao_ordem'  => fn($c) => [[$c->rotulo, $situacao, false]],
                'empresa'         => fn($c) => [['Cód. empresa', fn($r) => (int) $r->filial, false], [$c->rotulo, fn($r) => (string) $r->empresa_nome, false]],
                'periodo'         => fn($c) => [['Pagamentos de', fn($r) => self::data($r->data_pgto_inicial), false], ['Pagamentos até', fn($r) => self::data($r->data_pgto_final), false]],
                'considera'       => fn($c) => array_map(fn($campo, $rotulo) => [$rotulo, fn($r) => $simNao($r->{$campo} ?? 'N'), false], array_keys(self::OPCOES), self::OPCOES),
                'codigo'          => fn($c) => [[$c->rotulo, fn($r) => (int) ($r->{$c->dado} ?? 0) ?: '', false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Ordens de repasse', $linhas, $descricaoFiltros, $colunasTexto, 'B2');
            }
        }

        $linhas = [array_merge(['Ordem', 'Descrição', 'Mês de referência', 'Cód. empresa', 'Empresa', 'Situação', 'Pagamentos de', 'Pagamentos até'],
            array_values(self::OPCOES),
            ['Contratos inativos', 'Prévia/faturamento', 'Total', 'Lançamento dos títulos', 'Vencimento dos títulos', 'Plano financeiro',
                'Tipo de pagamento', 'Centro de custo', 'Proprietários no filtro', 'Filtro ordem de aluguel', 'Cadastro', 'Última alteração'])];
        foreach ($dados->data as $r) {
            $linhas[] = array_merge(
                [(int) $r->codigo, (string) $r->descricao, self::mesReferencia($r), (int) $r->filial, (string) $r->empresa_nome, $situacao($r),
                    self::data($r->data_pgto_inicial), self::data($r->data_pgto_final)],
                array_map(fn($campo) => $simNao($r->{$campo} ?? 'N'), array_keys(self::OPCOES)),
                [$simNao($r->considerar_contratos_inativos ?? 'N'), self::data($r->data_faturamento), (float) $r->total_valor,
                    self::data($r->data_lancamento), self::data($r->data_vencimento),
                    self::codigoNome($r->plano_financeiro ?? 0, $r->plano_nome ?? ''), self::codigoNome($r->tipo_recebimento ?? 0, $r->tipo_recebimento_nome ?? ''),
                    self::codigoNome($r->centro_custo ?? 0, $r->centro_custo_nome ?? ''), (int) ($r->qtd_proprietarios ?? 0),
                    (int) ($r->ordem_locacao ?? 0) ?: '', self::data($r->data_cadastro), self::data($r->data_alteracao)]
            );
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Ordens de repasse', $linhas, $descricaoFiltros, [], 'B2');
    }

    /**
     * Relatório do movimento da ordem (desktop: botão Imprimir, relatorioMvtoOrdemContratoAdm.fr3), com o cabeçalho da
     * empresa da ordem. Permissão 456.05.
     * GET realty/transfer_orders/relatorio_movimento/{id}?proprietario=&locatario=&imovel=&nova_pagina=S|N&total_geral=S|N
     */
    public function relatorioMovimento($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_RELATORIOS)) {
            return $negado;
        }
        $g = fn($k) => (int) $this->request->getGet($k) > 0 ? (int) $this->request->getGet($k) : 0;
        [$status, $dados] = $this->api('GET', 'ordem_repasse/' . (int) $id . '/relatorio_movimento',
            ['query' => array_filter(['proprietario' => $g('proprietario'), 'locatario' => $g('locatario'), 'imovel' => $g('imovel')])]);
        if ($status !== 200 || !isset($dados->proprietarios)) {
            return $this->erroRelatorio($status, $dados, 'o relatório do movimento da ordem');
        }
        $o = $dados->ordem;
        $f = $dados->filtros;
        $filtros = implode(' · ', array_filter([
            'Ordem ' . $o->numero . ' - ' . $o->descricao,
            'Empresa ' . $o->filial . ($o->empresa_nome ? ' - ' . $o->empresa_nome : ''),
            $o->situacao_relatorio,
            $f->proprietario ? 'Proprietário: ' . $f->proprietario . ' - ' . $f->proprietario_nome : '',
            $f->locatario ? 'Locatário: ' . $f->locatario_nome : '',
            $f->imovel ? 'Box/imóvel: ' . $f->imovel_nome : '',
        ]));
        $corpo = view('realty/transfer_orders/relatorio_movimento', [
            'd' => $dados,
            'novaPagina' => $this->request->getGet('nova_pagina') === 'S',
            'totalGeral' => $this->request->getGet('total_geral') !== 'N',
        ]);
        return (new Exportacao($this->curl))->pdf('movimento-ordem-repasse-' . $o->numero, 'Movimento da ordem de repasse ' . $o->numero,
            [], [], $filtros, 'landscape', ['corpo' => $corpo, 'total' => (int) $dados->qtd_lancamentos, 'empresa' => $dados->empresa]);
    }

    /**
     * Recibo do proprietário (desktop: Emissão do Recibo desta Ordem, relatorioReciboProprietario.fr3): um recibo por
     * proprietário. Com a ordem faturada grava a emissão (data e usuário), como o desktop ao exibir o recibo. Permissão 456.05.
     * GET realty/transfer_orders/recibo/{id}?data_pagamento=AAAA-MM-DD&proprietario=&tipo_pessoa=0|1|2&data_faturamento=&referencia=
     */
    public function recibo($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_RELATORIOS)) {
            return $negado;
        }
        $parametros = $this->parametrosRecibo($this->request->getGet());
        [$status, $dados] = $this->api('GET', 'ordem_repasse/' . (int) $id . '/recibo', ['query' => $parametros]);
        if ($status !== 200 || !isset($dados->recibos)) {
            return $this->erroRelatorio($status, $dados, 'o recibo do proprietário');
        }
        $exportacao = new Exportacao($this->curl);
        $resposta = $this->pdfRecibo($exportacao, $dados);
        // Ordem faturada: grava a emissão do recibo (a API confere a situação)
        if (($dados->ordem->situacao ?? '') === 'F' && $dados->recibos) {
            $this->api('POST', 'ordem_repasse/' . (int) $id . '/recibo/emissao', ['json' => [
                'proprietario' => $parametros['proprietario'] ?? 0, 'tipo_pessoa' => $parametros['tipo_pessoa'] ?? 0,
                'referencia' => $dados->parametros->referencia, 'data_faturamento' => $dados->parametros->data_faturamento,
            ]]);
        }
        return $resposta;
    }

    /**
     * Envia o recibo por e-mail a cada proprietário escolhido (ou a todos os da tela do recibo), um e-mail por proprietário
     * com o PDF anexo, pelo servidor do financeiro da empresa da ordem (a API envia e grava a data do envio). Permissão 456.05.
     * POST realty/transfer_orders/recibo_enviar/{id} (JSON ou formulário): { proprietarios: [712] | "712,4" | vazio = todos,
     *   data_pagamento, tipo_pessoa, data_faturamento, referencia, modelo (id do modelo de e-mail), mensagem, somente_montar }
     * Resposta: { enviados, falhas: [{ proprietario, nome, motivo }], resultados: [...], message }
     */
    public function reciboEnviar($id)
    {
        if (!has_permission(self::PERMISSAO_RELATORIOS)) {
            return $this->response->setStatusCode(403)->setJSON(['message' => aviso_permissao(self::PERMISSAO_RELATORIOS)]);
        }
        $corpo = $this->request->getJSON(true) ?: $this->request->getPost();
        $parametros = $this->parametrosRecibo($corpo);
        if (empty($parametros['data_pagamento'])) {
            return $this->response->setStatusCode(422)->setJSON(['message' => 'Você deve digitar uma data para pagamento.']);
        }
        unset($parametros['proprietario']);
        $escolhidos = array_values(array_filter(array_map('intval', is_array($corpo['proprietarios'] ?? null)
            ? $corpo['proprietarios'] : explode(',', (string) ($corpo['proprietarios'] ?? '')))));
        $somenteMontar = in_array($corpo['somente_montar'] ?? false, [true, 'S', '1', 1], true);
        session()->close(); // vários envios: não prende a sessão do usuário

        [$status, $opcoes] = $this->api('GET', 'ordem_repasse/' . (int) $id . '/recibo/opcoes', ['query' => ['tipo_pessoa' => $parametros['tipo_pessoa']]]);
        if ($status !== 200 || !isset($opcoes->proprietarios)) {
            return $this->response->setStatusCode($status ?: 502)->setJSON(['message' => strip_tags($opcoes->message ?? 'Não foi possível carregar os proprietários do recibo.')]);
        }
        $lista = array_values(array_filter($opcoes->proprietarios, fn($p) => !$escolhidos || in_array((int) $p->proprietario, $escolhidos, true)));
        if (!$lista) {
            return $this->response->setStatusCode(422)->setJSON(['message' => 'Nenhum proprietário desta ordem tem recibo para enviar (só entram os proprietários com taxa de administração na pré-nota).']);
        }

        $resultados = [];
        $falhas = [];
        foreach ($lista as $p) {
            $nome = $p->proprietario . ' - ' . $p->nome;
            if (empty($p->email_valido)) {
                $falhas[] = ['proprietario' => (int) $p->proprietario, 'nome' => $p->nome, 'motivo' => 'O proprietário ' . $p->proprietario . '-' . $p->nome . ' não possui um e-mail válido, favor verificar!'];
                continue;
            }
            [$st, $dados] = $this->api('GET', 'ordem_repasse/' . (int) $id . '/recibo', ['query' => ['proprietario' => (int) $p->proprietario] + $parametros]);
            if ($st !== 200 || empty($dados->recibos)) {
                $falhas[] = ['proprietario' => (int) $p->proprietario, 'nome' => $p->nome, 'motivo' => $st === 200 ? 'Sem movimento nesta ordem.' : strip_tags($dados->message ?? 'Erro ao montar o recibo.')];
                continue;
            }
            $arquivo = tempnam(sys_get_temp_dir(), 'recibo');
            $this->pdfRecibo((new Exportacao($this->curl))->gravarEm($arquivo), $dados);
            $pdf = base64_encode((string) file_get_contents($arquivo));
            @unlink($arquivo);
            [$st, $envio] = $this->api('POST', 'ordem_repasse/' . (int) $id . '/recibo/enviar', ['timeout' => 90, 'json' => [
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
        return $this->response->setJSON([
            'enviados' => $enviados, 'falhas' => $falhas, 'resultados' => $resultados,
            'message' => $somenteMontar ? count($resultados) . ' mensagem(ns) montada(s), sem envio.'
                : ($enviados ? 'Email enviado com sucesso! (' . $enviados . ')' : 'Nenhum e-mail foi enviado.') . ($falhas ? ' ' . count($falhas) . ' proprietário(s) com problema.' : ''),
        ]);
    }

    /** Parâmetros do recibo vindos da tela (GET ou corpo do envio), no formato da API. */
    private function parametrosRecibo($p): array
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

    /** PDF dos recibos (um por proprietário) com o layout próprio, a logo e os dados da empresa da ordem. */
    private function pdfRecibo(Exportacao $exportacao, $dados)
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

    /** Resposta de erro dos relatórios em PDF (a aba mostra a mensagem da API). */
    private function erroRelatorio(int $status, $dados, string $oque)
    {
        $mensagem = strip_tags(str_replace(['<br>', '<br/>'], ' ', (string) ($dados->message ?? '')));
        return $this->response->setStatusCode(in_array($status, [403, 404, 422], true) ? $status : 502)
            ->setContentType('text/plain; charset=utf-8')
            ->setBody($mensagem !== '' ? $mensagem : 'Não foi possível gerar ' . $oque . ' agora. Volte e tente novamente.');
    }

    /** Ordens da API com os filtros (todas, sem paginar); a resposta de erro pronta quando a API falha. */
    private function consultar(array $filtros, array $extra)
    {
        $resposta = $this->curl->request('GET', 'ordem_repasse/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_filter([
                'avancado' => $filtros['avancado'], 'colunas' => $extra['colunas'] ?? '', 'filial' => $filtros['filial'], 'situacao' => $filtros['situacao'],
                'inicio' => $filtros['inicio'], 'fim' => $filtros['fim'], 'referencia_inicio' => $filtros['referencia_inicio'], 'referencia_fim' => $filtros['referencia_fim'],
            ], fn($v) => $v !== '') + [
                'texto'  => $filtros['texto'],
                'offset' => 0,
                'limit'  => -1,
                'ordem'  => $extra['ordem'],
            ],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação das ordens de repasse agora. Volte e tente novamente.');
        }
        return $dados;
    }

    /** Filtros da listagem vindos na URL (exportação). */
    private function lerFiltros(): array
    {
        $situacoes = array_values(array_filter(explode(',', strtoupper((string) $this->request->getGet('situacao'))), fn($s) => isset(self::SITUACOES[$s])));
        $data = fn($v) => preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) $v) ? (string) $v : '';
        return [
            'texto'    => trim((string) $this->request->getGet('texto')),
            'filial'   => (int) $this->request->getGet('filial') > 0 ? (string) (int) $this->request->getGet('filial') : '',
            'filial_nome' => trim((string) $this->request->getGet('filial_nome')),
            'situacao' => implode(',', $situacoes),
            'inicio'   => $data($this->request->getGet('inicio')),
            'fim'      => $data($this->request->getGet('fim')),
            'referencia_inicio' => $data($this->request->getGet('referencia_inicio')),
            'referencia_fim'    => $data($this->request->getGet('referencia_fim')),
            'avancado' => trim((string) $this->request->getGet('avancado')),
            'avancado_texto' => trim((string) $this->request->getGet('avancado_texto')),
        ];
    }

    private function descreverFiltros(array $filtros): string
    {
        $partes = [];
        $periodo = fn($inicio, $fim) => ($inicio !== '' ? 'de ' . self::data($inicio) : '') . ($fim !== '' ? ' até ' . self::data($fim) : '');
        if ($filtros['texto'] !== '') {
            $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        }
        if ($filtros['situacao'] !== '') {
            $partes[] = 'Situação: ' . implode(', ', array_map(fn($s) => self::SITUACOES[$s], explode(',', $filtros['situacao'])));
        }
        if ($filtros['inicio'] !== '' || $filtros['fim'] !== '') {
            $partes[] = 'Cadastro: ' . trim($periodo($filtros['inicio'], $filtros['fim']));
        }
        if ($filtros['referencia_inicio'] !== '' || $filtros['referencia_fim'] !== '') {
            $partes[] = 'Mês de referência: ' . trim($periodo($filtros['referencia_inicio'], $filtros['referencia_fim']));
        }
        if ($filtros['filial'] !== '') {
            $partes[] = 'Empresa: ' . ($filtros['filial_nome'] !== '' ? mb_strimwidth($filtros['filial_nome'], 0, 80, '…') : $filtros['filial']);
        }
        if ($filtros['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($filtros['avancado_texto'] !== '' ? $filtros['avancado_texto'] : 'sim', 0, 400, '…');
        }
        return $partes ? implode(' · ', $partes) : 'Todas as ordens';
    }

    public static function moeda($v): string
    {
        return number_format((float) $v, 2, ',', '.');
    }

    public static function data($d): string
    {
        return $d && substr((string) $d, 0, 4) > '1900' ? date('d/m/Y', strtotime(substr((string) $d, 0, 10))) : '';
    }

    /** "MM/AAAA" do mês de referência (a API já devolve mes_referencia; sem ele, tira da data de referência). */
    private static function mesReferencia($r): string
    {
        if (!empty($r->mes_referencia)) {
            return (string) $r->mes_referencia;
        }
        $d = (string) ($r->data_refer_fatur ?? '');
        return substr($d, 0, 4) > '1900' ? substr($d, 5, 2) . '/' . substr($d, 0, 4) : '';
    }

    /** O que a ordem repassa: "Recebidos, Garantidos, 13º...". */
    private static function repassa($r): string
    {
        $itens = array_values(array_filter(array_map(fn($campo, $rotulo) => ($r->{$campo} ?? '') === 'S' ? $rotulo : '', array_keys(self::OPCOES), self::OPCOES)));
        return $itens ? implode(', ', $itens) : '—';
    }

    private static function codigoNome($codigo, $nome): string
    {
        return (int) $codigo > 0 ? trim($codigo . ' - ' . $nome, ' -') : '';
    }

    private function formulario(string $modo, $id = null) {
        $this->scripts_m[] = '/dist/js/realty/transfer_orders/' . $modo . '.js';
        if ($id !== null) {
            $this->context['id'] = $id;
        }
        return $this->tela('realty/transfer_orders/form');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
