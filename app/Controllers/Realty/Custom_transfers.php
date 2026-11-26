<?php

namespace App\Controllers\Realty;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Imobiliária > Relatórios gerenciais > Repasse personalizado (SAX desktop: IMOBILIARIA/forms_consulta/
 * u_consultaRepassePersonalizado.pas, a apuração de forms_relatorio/u_relRepassePersonalizado.pas e o relatório
 * relatorioRepassePersonalizado.fr3). Monta as páginas (listagem e apuração/visualização), as exportações e o relatório
 * em PDF; a listagem, a apuração e a exclusão são feitas pelo JS na API (/repasse_personalizado), que confere a
 * permissão e as empresas liberadas de novo.
 * Permissão única, como o desktop: 457.01 (Relatórios > 457 - Gerenciais) para consultar, apurar, reapurar, imprimir,
 * exportar e excluir.
 */
class Custom_transfers extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Imobiliária > Relatórios > 457 - Gerenciais
    private const PERMISSAO = '457.01';
    private const TELA = 'realty/custom_transfers';
    private const ORDENACOES = ['id', 'filial', 'proprietario', 'locatario', 'ordem_repasse', 'data_pag_inicial', 'data_pag_final', 'data_cadastro',
        'qtd_itens', 'total_repasse'];

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];

        $this->context = [
            'pagetitle' => 'Repasse personalizado',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];

        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    private function semPermissao()
    {
        if (has_permission(self::PERMISSAO)) {
            return null;
        }
        session()->setFlashdata('error_permissao', aviso_permissao(self::PERMISSAO));
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, self::TELA) === false ? $anterior : base_url('modulos'));
    }

    public function index() {
        if ($negado = $this->semPermissao()) {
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
        $this->scripts_m[] = '/dist/js/realty/custom_transfers/index.js';
        return $this->tela('realty/custom_transfers/index');
    }

    /** Nova apuração (o "Novo" do desktop). */
    public function create() {
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        return $this->formulario('create');
    }

    /** Reapurar (o "Alterar" do desktop): os filtros do relatório já preenchidos. */
    public function edit($id) {
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        return $this->formulario('edit', (int) $id);
    }

    /** Visualização: filtros, totais, itens apurados e histórico. */
    public function view($id) {
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        return $this->formulario('view', (int) $id);
    }

    /**
     * Exporta a listagem com os mesmos filtros e ordem. XLSX/CSV com as colunas da grid do usuário; o PDF lista os
     * relatórios como a consulta do desktop (relatório, empresa, proprietário, locatário, período/ordem, itens, valor e quem apurou).
     * GET realty/custom_transfers/exportar/{csv|xlsx|pdf}?texto=&filial=&filial_nome=&proprietario=&proprietario_nome=&locatario=
     *     &locatario_nome=&cadastro_inicio=&cadastro_fim=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        $filtros = $this->lerFiltros();
        $colunas = preg_match('/^[a-z0-9_,]+$/', (string) $this->request->getGet('colunas')) ? (string) $this->request->getGet('colunas') : '';
        $ordem = (string) $this->request->getGet('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'id';
        $direcao = $this->request->getGet('direcao') === 'asc' ? 'asc' : 'desc';

        [$status, $dados] = $this->api('GET', 'repasse_personalizado/', ['query' => array_filter([
            'texto' => $filtros['texto'], 'filial' => $filtros['filial'], 'proprietario' => $filtros['proprietario'], 'locatario' => $filtros['locatario'],
            'cadastro_inicio' => $filtros['cadastro_inicio'], 'cadastro_fim' => $filtros['cadastro_fim'], 'avancado' => $filtros['avancado'], 'colunas' => $colunas,
        ], fn($v) => $v !== '') + ['offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]])]]);
        if ($status === 422) {
            return $this->texto(422, strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($status !== 200 || !isset($dados->data)) {
            return $this->texto(502, 'Não foi possível gerar a exportação do repasse personalizado agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'repasse-personalizado-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros) . ' · Valor repasse: R$ ' . self::moeda($dados->totais->repasse ?? 0);

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Relatório', 'largura' => '8%', 'classe' => 'num'],
                ['titulo' => 'Empresa', 'largura' => '12%'],
                ['titulo' => 'Proprietário', 'largura' => '19%'],
                ['titulo' => 'Locatário', 'largura' => '15%'],
                ['titulo' => 'Período / ordem', 'largura' => '17%'],
                ['titulo' => 'Itens', 'largura' => '6%', 'classe' => 'num direita'],
                ['titulo' => 'Valor repasse', 'largura' => '10%', 'classe' => 'num direita'],
                ['titulo' => 'Apurado por', 'largura' => '13%'],
            ];
            $linhas = array_map(fn($r) => [
                ['texto' => (string) $r->id, 'sub' => self::data($r->data_cadastro)],
                (string) $r->empresa_nome,
                ['texto' => (string) $r->proprietario_nome, 'sub' => $r->proprietario ? 'Cód. ' . $r->proprietario : ''],
                ['texto' => (string) $r->locatario_nome, 'sub' => $r->locatario ? 'Cód. ' . $r->locatario : ''],
                (string) $r->periodo_texto,
                (string) $r->qtd_itens,
                self::moeda($r->total_repasse),
                ['texto' => (string) $r->usuario_nome, 'sub' => self::data($r->data_cadastro)],
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Repasse personalizado', $colunasPdf, $linhas, $descricaoFiltros, 'landscape');
        }

        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('repasse_personalizado', explode(',', $colunas), $dados->data, $colunasTexto, [
                'relatorio'     => fn($c) => [[$c->rotulo, fn($r) => (int) $r->id, false], ['Data da apuração', fn($r) => self::data($r->data_cadastro), false]],
                'empresa'       => fn($c) => [['Cód. empresa', fn($r) => (int) $r->filial, false], [$c->rotulo, fn($r) => (string) $r->empresa_nome, false]],
                'pessoa_filtro' => fn($c) => $c->coluna === 'locatario'
                    ? [['Cód. locatário', fn($r) => (int) $r->locatario, false], [$c->rotulo, fn($r) => (string) $r->locatario_nome, false]]
                    : [['Cód. proprietário', fn($r) => (int) $r->proprietario, false], [$c->rotulo, fn($r) => (string) $r->proprietario_nome, false]],
                'periodo'       => fn($c) => [['Ordem de repasse', fn($r) => $r->ordem_repasse ? (int) $r->ordem_repasse : '', false],
                    ['Pagamento de', fn($r) => self::data($r->data_pag_inicial), false], ['Pagamento até', fn($r) => self::data($r->data_pag_final), false]],
                'apuracao'      => fn($c) => [[$c->rotulo, fn($r) => (string) $r->usuario_nome, false], ['Data da apuração', fn($r) => self::data($r->data_cadastro), false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Repasse personalizado', $linhas, $descricaoFiltros, $colunasTexto, 'B2');
            }
        }

        $linhas = [['Relatório', 'Empresa', 'Cód. proprietário', 'Proprietário', 'Cód. locatário', 'Locatário', 'Ordem de repasse', 'Pagamento de', 'Pagamento até',
            'Itens', 'Valor repasse', 'Apurado por', 'Data da apuração', 'Detalhes dos extras']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->id, (string) $r->empresa_nome, (int) $r->proprietario, (string) $r->proprietario_nome, (int) $r->locatario,
                (string) $r->locatario_nome, $r->ordem_repasse ? (int) $r->ordem_repasse : '', self::data($r->data_pag_inicial), self::data($r->data_pag_final),
                (int) $r->qtd_itens, (float) $r->total_repasse, (string) $r->usuario_nome, self::data($r->data_cadastro), $r->exibir_extras === 'S' ? 'Sim' : 'Não'];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Repasse personalizado', $linhas, $descricaoFiltros, [], 'B2');
    }

    /**
     * Itens apurados de um relatório em planilha (o botão "Excel" do desktop): um item por linha, com os valores.
     * GET realty/custom_transfers/itens/{id}/{xlsx|csv}?ordem=vencimento|referencia
     */
    public function itens($id, $formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        $ordem = $this->request->getGet('ordem') === 'referencia' ? 'referencia' : 'vencimento';
        [$status, $dados] = $this->api('GET', 'repasse_personalizado/' . (int) $id . '/itens', ['query' => ['ordem' => $ordem]]);
        if ($status !== 200 || !isset($dados->itens)) {
            return $this->erroRelatorio($status, $dados, 'os itens do repasse personalizado');
        }
        $r = $dados->relatorio;
        $linhas = [['Cód. proprietário', 'Proprietário', 'Empresa', 'Ordem de repasse', 'Imóvel(is)', 'Cód. locatário', 'Locatário', 'Refer.', 'Tipo',
            'Vencimento', 'Aluguel bruto', 'Desconto', 'Aluguel', 'I.R.', 'Tx Adm.', 'Valor repasse', 'Outros']];
        foreach ($dados->itens as $i) {
            $linhas[] = [(int) $i->proprietario, (string) $i->proprietario_nome, (int) $i->filial, (int) $i->ordem_repasse, (string) $i->lista_imoveis,
                $i->locatario ? (int) $i->locatario : '', (string) ($i->locatario_apelido ?: $i->locatario_nome), (string) $i->data_refer, (string) $i->tipo_nome,
                self::data($i->vencimento), (float) $i->aluguel_bruto, (float) $i->desconto, (float) $i->aluguel, (float) $i->ir, (float) $i->taxa,
                (float) $i->repasse, (float) $i->outros];
        }
        $exportacao = new Exportacao($this->curl);
        $arquivo = 'repasse-personalizado-' . (int) $r->id . '-itens';
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Repasse personalizado ' . (int) $r->id, $linhas, 'Relatório ' . $r->id . ' · ' . $r->empresa_nome . ' · '
                . $r->proprietario_nome . ' · ' . $r->locatario_nome . ' · ' . $r->periodo_texto, [8], 'C2');
    }

    /**
     * Relatório em PDF (relatorioRepassePersonalizado.fr3): por proprietário (com subgrupo de empresa), itens na ordem de
     * vencimento ou de referência, detalhes dos extras, subtotais com os tributos das NFS-e e total geral.
     * GET realty/custom_transfers/relatorio/{id}?ordem=vencimento|referencia&nova_pagina=S|N&extras=S|N
     */
    public function relatorio($id)
    {
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        $extras = $this->request->getGet('extras');
        [$status, $dados] = $this->api('GET', 'repasse_personalizado/' . (int) $id . '/relatorio', ['query' => array_filter([
            'ordem' => $this->request->getGet('ordem') === 'referencia' ? 'referencia' : 'vencimento',
            'extras' => in_array($extras, ['S', 'N'], true) ? $extras : '',
        ], fn($v) => $v !== '')]);
        if ($status !== 200 || !isset($dados->proprietarios)) {
            return $this->erroRelatorio($status, $dados, 'o relatório do repasse personalizado');
        }
        $corpo = view('realty/custom_transfers/relatorio_pdf', [
            'd' => $dados,
            'novaPagina' => $this->request->getGet('nova_pagina') !== 'N',
        ]);
        $extra = ['corpo' => $corpo, 'total' => (int) $dados->qtd_itens];
        if (!empty($dados->empresa)) {
            $extra['empresa'] = $dados->empresa;
        }
        return (new Exportacao($this->curl))->pdf('repasse-personalizado-' . (int) $dados->relatorio->id, 'Relatório de repasse personalizado por período',
            [], [], $dados->filtros, 'landscape', $extra);
    }

    private function formulario(string $modo, $id = null) {
        $this->scripts_m[] = '/dist/js/realty/custom_transfers/' . $modo . '.js';
        if ($id !== null) {
            $this->context['id'] = $id;
        }
        return $this->tela('realty/custom_transfers/form');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }

    /** Chamada à API: [status, corpo decodificado]. */
    private function api(string $metodo, string $caminho, array $opcoes = []): array
    {
        $resposta = $this->curl->request($metodo, $caminho, ['http_errors' => false, 'timeout' => $opcoes['timeout'] ?? 180] + $opcoes);
        return [$resposta->getStatusCode(), json_decode((string) $resposta->getBody())];
    }

    private function texto(int $status, string $mensagem)
    {
        return $this->response->setStatusCode($status)->setContentType('text/plain; charset=utf-8')->setBody($mensagem);
    }

    /** Resposta de erro dos arquivos (a aba mostra a mensagem da API). */
    private function erroRelatorio(int $status, $dados, string $oque)
    {
        $mensagem = strip_tags(str_replace(['<br>', '<br/>'], ' ', (string) ($dados->message ?? '')));
        return $this->texto(in_array($status, [403, 404, 422], true) ? $status : 502,
            $mensagem !== '' ? $mensagem : 'Não foi possível gerar ' . $oque . ' agora. Volte e tente novamente.');
    }

    /** Filtros da listagem vindos na URL (exportação). */
    private function lerFiltros(): array
    {
        $data = fn($v) => preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) $v) ? (string) $v : '';
        $codigo = fn($k) => (int) $this->request->getGet($k) > 0 ? (string) (int) $this->request->getGet($k) : '';
        $filial = (string) $this->request->getGet('filial');
        return [
            'texto'    => trim((string) $this->request->getGet('texto')),
            'filial'   => preg_match('/^\d+$/', $filial) ? $filial : '',
            'filial_nome' => trim((string) $this->request->getGet('filial_nome')),
            'proprietario' => $codigo('proprietario'),
            'proprietario_nome' => trim((string) $this->request->getGet('proprietario_nome')),
            'locatario' => $codigo('locatario'),
            'locatario_nome' => trim((string) $this->request->getGet('locatario_nome')),
            'cadastro_inicio' => $data($this->request->getGet('cadastro_inicio')),
            'cadastro_fim'    => $data($this->request->getGet('cadastro_fim')),
            'avancado' => trim((string) $this->request->getGet('avancado')),
            'avancado_texto' => trim((string) $this->request->getGet('avancado_texto')),
        ];
    }

    private function descreverFiltros(array $f): string
    {
        $partes = [];
        $limitar = fn($t) => mb_strimwidth($t, 0, 80, '…');
        if ($f['texto'] !== '') $partes[] = 'Busca: "' . $f['texto'] . '"';
        if ($f['filial'] !== '') $partes[] = 'Empresa: ' . ($f['filial'] === '0' ? 'só os de todas as empresas' : ($f['filial_nome'] !== '' ? $limitar($f['filial_nome']) : $f['filial']));
        if ($f['proprietario'] !== '') $partes[] = 'Proprietário: ' . ($f['proprietario_nome'] !== '' ? $limitar($f['proprietario_nome']) : $f['proprietario']);
        if ($f['locatario'] !== '') $partes[] = 'Locatário: ' . ($f['locatario_nome'] !== '' ? $limitar($f['locatario_nome']) : $f['locatario']);
        if ($f['cadastro_inicio'] !== '' || $f['cadastro_fim'] !== '') {
            $partes[] = 'Apurado ' . trim(($f['cadastro_inicio'] !== '' ? 'de ' . self::data($f['cadastro_inicio']) : '') . ($f['cadastro_fim'] !== '' ? ' até ' . self::data($f['cadastro_fim']) : ''));
        }
        if ($f['avancado'] !== '') $partes[] = 'Filtro avançado: ' . mb_strimwidth($f['avancado_texto'] !== '' ? $f['avancado_texto'] : 'sim', 0, 400, '…');
        return $partes ? implode(' · ', $partes) : 'Todos os relatórios';
    }

    public static function moeda($v): string
    {
        return number_format((float) $v, 2, ',', '.');
    }

    public static function data($d): string
    {
        return $d && substr((string) $d, 0, 4) > '1900' ? date('d/m/Y', strtotime(substr((string) $d, 0, 10))) : '';
    }
}
