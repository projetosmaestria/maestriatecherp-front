<?php

namespace App\Controllers\General;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use App\Libraries\ArquivosGerados;
use App\Libraries\RelatorioClientes;
use CodeIgniter\Exceptions\PageNotFoundException;

class Clients extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Cadastros > Colaboradores > Configurar Permissões > Cadastros > Clientes > 001 - Cadastro
    private const PERMISSAO_CONSULTAR = '001.01';
    private const PERMISSAO_NOVO = '001.02';
    private const PERMISSAO_ALTERAR = '001.03';
    private const PERMISSAO_EXCLUIR = '001.04';
    private const PERMISSAO_RELATORIOS = '001.05';

    private const ORDENACOES = ['codigo', 'nome', 'apelido', 'doc', 'cidade', 'estado', 'data_cadastro', 'ativo'];

    public function __construct() {
        $this->styles = [
            '/plugins/toastr/toastr.min.css'
        ];

        $this->scripts = [
            '/plugins/toastr/toastr.min.js'
        ];

        $this->context = [
            'pagetitle' => "Clientes",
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
            return redirect()->to(base_url('general/clients'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'general/clients') === false ? $anterior : base_url('modulos'));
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
        $this->scripts_m[] = '/dist/js/general/clients/index.js';
        $this->context['estados'] = get_uf();
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR);
        // Sem "Ver clientes de outros vendedores" a listagem já vem só com a carteira do usuário
        $this->context['ve_outros'] = has_permission('001.18');
        return $this->tela('general/clients/index');
    }

    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/clients/create.js';
        return $this->formulario();
    }

    public function edit($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/clients/edit.js';
        $this->context['id'] = $id;
        return $this->formulario();
    }

    public function view($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/clients/view.js';
        $this->context['id'] = $id;
        return $this->formulario();
    }

    /** Posição do cliente (Mais ações): compras, financeiro, pedidos em aberto e produtos (permissão 001.27). */
    public function posicao($id) {
        if ($negado = $this->semPermissao('001.27')) {
            return $negado;
        }
        $this->scripts[] = '/plugins/chart.js/Chart.min.js';
        $this->scripts_m[] = '/dist/js/general/clients/posicao.js';
        $this->context['pagetitle'] = 'Posição do cliente';
        $this->context['id'] = (int) $id;
        return $this->tela('general/clients/posicao');
    }

    /**
     * Conta corrente do cliente (Mais ações; "Imprimir > Conta corrente do cliente" do desktop): notas do período com o
     * recebido e o que falta receber dos títulos e, opcionalmente, os itens. PDF, XLSX ou CSV com os mesmos filtros da
     * janela. Permissão 001.05 (a do Imprimir); a API confere também clientes de outros vendedores (001.22) e as
     * empresas liberadas ao usuário.
     */
    public function contaCorrente($id, $formato = 'pdf')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if (!has_permission(self::PERMISSAO_RELATORIOS)) {
            return $this->response->setStatusCode(403)->setBody(strip_tags(str_replace('<br>', "\n", aviso_permissao(self::PERMISSAO_RELATORIOS))));
        }
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $data = fn($c) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g($c)) ? $g($c) : '';
        $query = array_filter([
            'data_inicial'  => $data('data_inicial'),
            'data_final'    => $data('data_final'),
            'filial'        => (int) $g('filial') ?: '',
            'itens'         => $g('itens') === '1' ? '1' : '',
            'so_financeiro' => $g('so_financeiro') === '1' ? '1' : '',
        ], fn($v) => $v !== '');
        $resposta = $this->curl->request('GET', 'cliente/' . (int) $id . '/conta_corrente', ['http_errors' => false, 'timeout' => 180, 'query' => $query]);
        $d = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($d->notas)) {
            $mensagem = isset($d->message) ? strip_tags(str_replace('<br>', "\n", $d->message)) : 'Não foi possível gerar a conta corrente do cliente agora. Volte e tente novamente.';
            return $this->response->setStatusCode(in_array($resposta->getStatusCode(), [403, 404, 422], true) ? $resposta->getStatusCode() : 502)->setBody($mensagem);
        }

        $cliente = $d->cliente->codigo . ' - ' . (self::textoValido($d->cliente->apelido ?? '') ?: $d->cliente->nome);
        $empresas = [];
        foreach ($d->empresas as $e) {
            $empresas[$e->filial] = $e->nome;
        }
        $f = $d->filtros;
        $periodo = $f->data_inicial && $f->data_final ? 'Período: ' . self::data($f->data_inicial) . ' a ' . self::data($f->data_final)
            : ($f->data_inicial ? 'Período: a partir de ' . self::data($f->data_inicial) : ($f->data_final ? 'Período: até ' . self::data($f->data_final) : 'Período: todos'));
        $descricao = implode(' · ', array_filter([
            'Cliente: ' . $cliente, $periodo,
            'Empresa: ' . ($f->filial ? sprintf('%02d', $f->filial) . ' - ' . ($empresas[$f->filial] ?? '') : 'todas as liberadas'),
            $f->so_financeiro ? 'Só notas com financeiro' : '',
            $f->itens ? 'Com os itens das notas' : '',
            $d->limite_atingido ? 'Limitado às primeiras ' . $d->limite . ' notas: reduza o período' : '',
        ]));
        $arquivo = 'conta-corrente-cliente-' . $d->cliente->codigo . '-' . date('Ymd-Hi');
        $exportacao = new Exportacao($this->curl);
        $nota = fn($n) => trim(($n->serie !== '' ? $n->serie . ' - ' : '') . $n->numero);

        if ($formato === 'pdf') {
            $corpo = view('general/clients/conta_corrente_pdf', ['d' => $d, 'nota' => $nota, 'data' => fn($v) => self::data($v)]);
            return $exportacao->pdf($arquivo, 'Conta corrente do cliente', [], [], $descricao, 'landscape', ['corpo' => $corpo, 'total' => count($d->notas)]);
        }

        $cabecalho = ['Empresa', 'Nota', 'Emissão', 'Transação', 'R$ Produtos', 'R$ Total da nota', 'Títulos', 'R$ Recebido', 'R$ A receber', 'R$ Vencido', 'R$ Agrupado em outro título'];
        if ($f->itens) {
            $cabecalho = array_merge($cabecalho, ['Item', 'Código', 'Descrição', 'Quantidade', 'Unidade', 'R$ Unitário', 'R$ Total do item']);
        }
        $linhas = [$cabecalho];
        foreach ($d->notas as $n) {
            $base = [sprintf('%02d', $n->filial), $nota($n), self::data($n->emissao), $n->transacao, (float) $n->total_produtos, (float) $n->total_nf, (int) $n->titulos,
                (float) $n->recebido, (float) $n->a_receber, (float) $n->vencido, (float) $n->agrupado];
            if (!$f->itens || empty($n->itens)) {
                $linhas[] = $f->itens ? array_merge($base, ['', '', '', '', '', '', '']) : $base;
                continue;
            }
            foreach ($n->itens as $i) {
                $linhas[] = array_merge($base, [(int) $i->item, (int) $i->codigo, $i->descricao, (float) $i->quantidade, $i->unidade, (float) $i->unitario, (float) $i->total]);
            }
        }
        if ($formato === 'csv') {
            return $exportacao->csv($arquivo, $linhas);
        }
        return $exportacao->xlsx($arquivo, 'Conta corrente', $linhas, $descricao, [1], 'C2');
    }

    private function formulario() {
        $this->context['estados'] = get_uf();
        return $this->tela('general/clients/form');
    }

    /**
     * Exporta os clientes com os mesmos filtros e ordem da listagem (respeitando a carteira do vendedor na API).
     * GET general/clients/exportar/{csv|xlsx|pdf}?texto=&ativo=&tipo=&estado=&vendedor_id=&vendedor=&rede_grupo_id=&rede=&ordem=&direcao=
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

        $g = fn($c) => trim((string) $this->request->getGet($c));
        $filtros = [
            'texto'         => $g('texto'),
            'ativo'         => in_array($g('ativo'), ['S', 'N', ''], true) ? $g('ativo') : 'S',
            'tipo'          => in_array($g('tipo'), ['F', 'J'], true) ? $g('tipo') : '',
            'estado'        => preg_match('/^[A-Z]{2}$/', $g('estado')) ? $g('estado') : '',
            'vendedor_id'   => (string) (int) $g('vendedor_id'),
            'vendedor'      => $g('vendedor'),
            'rede_grupo_id' => (string) (int) $g('rede_grupo_id'),
            'rede'          => $g('rede'),
            'avancado'      => $g('avancado'),
            'avancado_texto' => $g('avancado_texto'),
        ];
        // Ordem: os campos fixos ou uma das colunas escolhidas na grid (a API confere pelo catálogo)
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) || in_array($g('ordem'), explode(',', $colunas), true) ? $g('ordem') : 'nome';
        $direcao = $g('direcao') === 'desc' ? 'desc' : 'asc';

        $resposta = $this->curl->request('GET', 'cliente/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_filter(['avancado' => $filtros['avancado'], 'colunas' => $colunas], fn($v) => $v !== '') + [
                'texto'         => $filtros['texto'],
                'ativo'         => $filtros['ativo'],
                'tipo'          => $filtros['tipo'],
                'estado'        => $filtros['estado'],
                'vendedor_id'   => $filtros['vendedor_id'] !== '0' ? $filtros['vendedor_id'] : '',
                'rede_grupo_id' => $filtros['rede_grupo_id'] !== '0' ? $filtros['rede_grupo_id'] : '',
                'offset'        => 0,
                'limit'         => -1,
                'ordem'         => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        // Filtro avançado inválido: a API explica o problema
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação de clientes agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'clientes-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros);
        $telefone = fn($c) => self::telefoneValido($c->telefone ?? '') ?: (self::telefoneValido($c->celular ?? '') ?: self::telefoneValido($c->telefone_res ?? ''));

        if ($formato === 'pdf') {
            $colunas = [
                ['titulo' => 'Cód.', 'largura' => '7%', 'classe' => 'num'],
                ['titulo' => 'Cliente', 'largura' => '35%'],
                ['titulo' => 'CPF/CNPJ', 'largura' => '15%', 'classe' => 'num'],
                ['titulo' => 'Cidade/UF', 'largura' => '17%'],
                ['titulo' => 'Telefone', 'largura' => '13%', 'classe' => 'num'],
                ['titulo' => 'Vendedor', 'largura' => '13%'],
            ];
            $linhas = array_map(fn($c) => [
                $c->codigo,
                ['texto' => self::textoValido($c->apelido) ?: $c->nome, 'sub' => self::textoValido($c->apelido) && $c->apelido !== $c->nome ? $c->nome : ''],
                $c->doc,
                trim(($c->cidade ?? '') . ($c->estado ? ' - ' . $c->estado : '')),
                $telefone($c),
                $c->vendedor_nome ?? '',
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de clientes', $colunas, $linhas, $descricaoFiltros, 'landscape');
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('clientes', explode(',', $colunas), $dados->data, $colunasTexto, [
                'cliente'   => fn($col) => [
                    ['Nome fantasia / apelido', fn($c) => self::textoValido($c->apelido ?? ''), false],
                    ['Razão social / nome', fn($c) => trim((string) ($c->nome ?? '')), false],
                ],
                'documento' => fn($col) => [['Tipo', fn($c) => ($c->tipo ?? '') === 'F' ? 'Física' : 'Jurídica', false], [$col->rotulo, fn($c) => (string) ($c->doc ?? ''), true]],
                'cidade'    => fn($col) => [['Cidade', fn($c) => trim((string) ($c->cidade ?? '')), false], ['UF', fn($c) => trim((string) ($c->estado ?? '')), false]],
                'telefone'  => fn($col) => [[$col->rotulo, $col->coluna === 'telefone' ? $telefone : fn($c) => self::telefoneValido($c->{$col->dado} ?? ''), true]],
                // Última compra e dias sem comprar: '-' = sem a 477.01/477.02 para o cliente
                'compra_data' => fn($col) => [[$col->rotulo, fn($c) => ($c->{$col->dado} ?? '') === '-' ? 'sem permissão' : self::data($c->{$col->dado} ?? null), false]],
                'compra_dias' => fn($col) => [[$col->rotulo, fn($c) => ($c->{$col->dado} ?? '') === '-' ? 'sem permissão' : (isset($c->{$col->dado}) && $c->{$col->dado} !== '' ? (int) $c->{$col->dado} : ''), false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Clientes', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        $linhas = [['Código', 'Tipo', 'Razão social / nome', 'Nome fantasia / apelido', 'CPF/CNPJ', 'IE/RG', 'Telefone', 'Celular', 'E-mail', 'CEP', 'Endereço', 'Número', 'Complemento', 'Bairro', 'Cidade', 'UF', 'Vendedor', 'Rede/grupo', 'Situação', 'Data de cadastro']];
        foreach ($dados->data as $c) {
            $linhas[] = [
                $c->codigo, ($c->tipo ?? '') === 'F' ? 'Física' : 'Jurídica', $c->nome, $c->apelido, $c->doc, $c->rg,
                self::telefoneValido($c->telefone ?? ''), self::telefoneValido($c->celular ?? ''), $c->email, $c->cep,
                $c->endereco, $c->numero, $c->complemento, $c->bairro, $c->cidade, $c->estado,
                $c->vendedor_nome ?? '', $c->rede_grupo_nome ?? '', ($c->ativo ?? 'S') === 'N' ? 'Inativo' : 'Ativo',
                self::data($c->data_cadastro ?? null),
            ];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Clientes', $linhas, $descricaoFiltros, [5, 6, 7, 8, 10], 'D2');
    }

    /** Relatório de clientes (botão Imprimir do desktop): página com os filtros e o tipo de relatório (001.05). */
    public function relatorio()
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_RELATORIOS)) {
            return $negado;
        }
        $this->styles[] = '/plugins/select2/css/select2.min.css';
        $this->styles[] = '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css';
        array_unshift($this->scripts, '/plugins/select2/js/select2.full.min.js', '/plugins/select2/js/i18n/pt-BR.js');
        $this->scripts_m[] = '/dist/js/general/clients/relatorio.js';
        $this->context['pagetitle'] = 'Relatório de clientes';
        $this->context['limite_imediato'] = RelatorioClientes::LIMITE_IMEDIATO;
        // Produtos comprados exigem a mesma permissão de "Mais ações" (001.11)
        $this->context['pode_produtos'] = has_permission('001.11');
        return $this->tela('general/clients/relatorio');
    }

    /**
     * Gera o relatório na hora (até RelatorioClientes::LIMITE_IMEDIATO clientes; acima disso, use agendar).
     * GET general/clients/relatorio/gerar/{pdf|xlsx|csv}?<filtros>&descricao=
     */
    public function relatorioGerar($formato = 'pdf')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao(self::PERMISSAO_RELATORIOS)) {
            return $negado;
        }
        $relatorio = new RelatorioClientes($this->curl);
        $parametros = RelatorioClientes::parametros($this->request->getGet());
        [$status, $total] = $relatorio->contar($parametros);
        if ($status !== 200) {
            return $this->response->setStatusCode($status)->setBody(esc($total) . ' Volte, ajuste os filtros e gere de novo.');
        }
        if ($total > RelatorioClientes::LIMITE_IMEDIATO) {
            return $this->response->setStatusCode(422)->setBody('O relatório tem mais de ' . RelatorioClientes::LIMITE_IMEDIATO . ' clientes e é gerado em segundo plano. Volte e use o botão Gerar da tela do relatório.');
        }
        // O Dompdf passa dos 128 MB padrão com algumas centenas de clientes na listagem detalhada
        ini_set('memory_limit', '1024M');
        set_time_limit(300);
        try {
            return $relatorio->gerar($formato, $parametros, mb_substr(trim((string) $this->request->getGet('descricao')), 0, 2000));
        } catch (\RuntimeException $e) {
            return $this->response->setStatusCode($e->getCode() ?: 502)->setBody(esc($e->getMessage()) . ' Volte e tente novamente.');
        }
    }

    /**
     * Cria a notificação "em processamento" de um relatório grande; o navegador chama em seguida
     * relatorioProcessar() sem esperar a resposta e o sino avisa quando o arquivo estiver pronto.
     * POST general/clients/relatorio/agendar  { formato, parametros: {...}, descricao, total }
     */
    public function relatorioAgendar()
    {
        if (!has_permission(self::PERMISSAO_RELATORIOS)) {
            return $this->response->setStatusCode(403)->setJSON(['message' => aviso_permissao(self::PERMISSAO_RELATORIOS)]);
        }
        $corpo = $this->request->getJSON(true) ?? [];
        $formato = in_array($corpo['formato'] ?? '', ['csv', 'xlsx', 'pdf'], true) ? $corpo['formato'] : 'pdf';
        $parametros = RelatorioClientes::parametros((array) ($corpo['parametros'] ?? []));
        $tipo = $parametros['tipo_relatorio'] ?? 'simples';
        $total = (int) ($corpo['total'] ?? 0);

        $resposta = $this->curl->request('POST', 'notificacao', ['http_errors' => false, 'json' => [
            'tipo'       => 'RELATORIO',
            'titulo'     => 'Gerando: ' . (RelatorioClientes::TITULOS[$tipo] ?? 'Relatório de clientes'),
            'mensagem'   => 'Gerando o arquivo ' . strtoupper($formato) . ($total ? ' com ' . number_format($total, 0, ',', '.') . ' clientes' : '') . '. Você será avisado aqui quando terminar.',
            'situacao'   => 'P',
            'link'       => 'general/clients/relatorio',
            'parametros' => ['tela' => 'clientes', 'formato' => $formato, 'filtros' => $parametros, 'descricao' => mb_substr(trim((string) ($corpo['descricao'] ?? '')), 0, 2000)],
        ]]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 201 || empty($dados->id)) {
            return $this->response->setStatusCode(502)->setJSON(['message' => 'Não foi possível iniciar a geração em segundo plano agora. Tente novamente.']);
        }
        return $this->response->setJSON(['id' => (int) $dados->id]);
    }

    /**
     * Gera o relatório agendado e grava o arquivo (writable/uploads/<empresa>/relatorios/, apagado em 2 dias).
     * Continua mesmo que o usuário saia da página; o resultado vai para a notificação.
     * POST general/clients/relatorio/processar/{id}
     */
    public function relatorioProcessar($id)
    {
        $id = (int) $id;
        // Libera a sessão para o usuário continuar navegando enquanto o relatório é gerado
        session_write_close();
        ignore_user_abort(true);
        set_time_limit(0);
        ini_set('memory_limit', '2048M');

        $consulta = $this->curl->request('GET', 'notificacao/' . $id, ['http_errors' => false]);
        $n = json_decode((string) $consulta->getBody());
        if ($consulta->getStatusCode() !== 200 || ($n->situacao ?? '') !== 'P' || ($n->parametros->tela ?? '') !== 'clientes') {
            return $this->response->setStatusCode(404)->setJSON(['message' => 'Relatório não encontrado ou já processado.']);
        }
        // Uma geração por notificação, mesmo se a requisição for repetida
        $trava = fopen(ArquivosGerados::pasta() . $id . '.trava', 'c');
        if (!$trava || !flock($trava, LOCK_EX | LOCK_NB)) {
            return $this->response->setStatusCode(409)->setJSON(['message' => 'O relatório já está sendo gerado.']);
        }

        $formato = in_array($n->parametros->formato ?? '', ['csv', 'xlsx', 'pdf'], true) ? $n->parametros->formato : 'pdf';
        $parametros = RelatorioClientes::parametros((array) ($n->parametros->filtros ?? []));
        $tipo = $parametros['tipo_relatorio'] ?? 'simples';
        $titulo = RelatorioClientes::TITULOS[$tipo] ?? 'Relatório de clientes';
        $nome = ArquivosGerados::novoNome($formato);
        $caminho = ArquivosGerados::pasta() . $nome;
        $inicio = microtime(true);
        try {
            if (!has_permission(self::PERMISSAO_RELATORIOS)) {
                throw new \RuntimeException('Você não tem mais a permissão de relatórios de clientes (001.05).', 403);
            }
            (new RelatorioClientes($this->curl))->gerar($formato, $parametros, (string) ($n->parametros->descricao ?? ''), $caminho);
            $this->curl->request('PUT', 'notificacao/' . $id, ['http_errors' => false, 'json' => [
                'situacao'     => 'C',
                'titulo'       => 'Relatório pronto: ' . $titulo,
                'mensagem'     => 'Arquivo ' . strtoupper($formato) . ' gerado em ' . max(1, (int) round(microtime(true) - $inicio)) . ' s. Disponível para baixar por 2 dias.',
                'arquivo'      => $nome,
                'nome_arquivo' => mb_strtolower(str_replace(' ', '-', $titulo)) . '-' . date('Ymd-Hi') . '.' . $formato,
            ]]);
            $resultado = ['ok' => true];
        } catch (\Throwable $e) {
            @unlink($caminho);
            log_message('error', 'Relatório de clientes em segundo plano ({id}): {erro}', ['id' => $id, 'erro' => $e->getMessage()]);
            $this->curl->request('PUT', 'notificacao/' . $id, ['http_errors' => false, 'json' => [
                'situacao' => 'E',
                'titulo'   => 'Relatório não gerado: ' . $titulo,
                'mensagem' => $e instanceof \RuntimeException ? $e->getMessage() : 'Erro inesperado ao gerar o arquivo. Tente novamente com menos clientes ou em planilha (XLSX).',
            ]]);
            $resultado = ['ok' => false];
        }
        flock($trava, LOCK_UN);
        fclose($trava);
        @unlink(ArquivosGerados::pasta() . $id . '.trava');
        return $this->response->setJSON($resultado);
    }

    private function descreverFiltros(array $f): string
    {
        $partes = [['S' => 'Ativos', 'N' => 'Inativos'][$f['ativo']] ?? 'Ativos e inativos'];
        if ($f['tipo'] !== '') {
            $partes[] = $f['tipo'] === 'F' ? 'Pessoas físicas' : 'Pessoas jurídicas';
        }
        if ($f['estado'] !== '') {
            $partes[] = 'UF: ' . $f['estado'];
        }
        if ($f['vendedor_id'] !== '0') {
            $partes[] = 'Vendedor: ' . ($f['vendedor'] !== '' ? $f['vendedor'] : $f['vendedor_id']);
        }
        if ($f['rede_grupo_id'] !== '0') {
            $partes[] = 'Rede/grupo: ' . ($f['rede'] !== '' ? $f['rede'] : $f['rede_grupo_id']);
        }
        if ($f['texto'] !== '') {
            $partes[] = 'Busca: "' . $f['texto'] . '"';
        }
        if (($f['avancado'] ?? '') !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($f['avancado_texto'] !== '' ? $f['avancado_texto'] : 'sim', 0, 400, '…');
        }
        return implode(' · ', $partes);
    }

    // Valores de preenchimento do desktop ("(  )    -", "(00)0000-0000") ficam vazios
    private static function telefoneValido($t): string
    {
        $d = preg_replace('/\D/', '', (string) $t);
        return strlen($d) >= 10 && preg_match('/[1-9]/', substr($d, 2)) ? (string) $t : '';
    }

    private static function textoValido($t): string
    {
        return preg_match('/[\p{L}\p{N}]/u', (string) $t) ? trim((string) $t) : '';
    }

    private static function data($data): string
    {
        $dia = substr((string) $data, 0, 10);
        return preg_match('/^\d{4}-\d{2}-\d{2}$/', $dia) && $dia !== '0000-00-00' ? implode('/', array_reverse(explode('-', $dia))) : '';
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }

}
