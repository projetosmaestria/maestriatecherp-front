<?php

namespace App\Controllers\Sales;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Consulta de MDF-e (SAX desktop: _Shared/uConsMDFe.pas, "Gerenciador de Documentos Fiscais - (MDF-e)") e o cadastro
 * (VENDAS/form_cadastro/u_cadastroMDFE.pas, novo e alterar).
 * Monta as páginas, a exportação e o DAMDFE; a listagem, o detalhe, o cadastro, a transmissão, a consulta na SEFAZ, o
 * encerramento (também pelo XML) e o cancelamento (pelo SysNF), o XML e a exclusão são feitos pelo JS na API (/mdfe), que
 * confere as permissões e as empresas liberadas ao usuário de novo. Recuperar o XML continua no desktop.
 * Permissões: 033.20 para transmitir, consultar na SEFAZ, encerrar e baixar o XML; 033.03 para cancelar; 033.02 para o DAMDFE.
 */
class Mdfe extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Faturamento > 033 - Gerenciador de faturamentos (como o desktop)
    private const PERMISSAO_CONSULTAR = '033.01';
    private const PERMISSAO_IMPRIMIR = '033.02';
    private const PERMISSAO_RELATORIOS = '033.05';
    private const PERMISSOES_EXCLUIR = ['033.04', '033.09'];

    private const ORDENACOES = ['codigo', 'numero', 'empresa', 'data_emissao', 'situacao', 'placa', 'peso_bruto'];
    private const SITUACOES = 'NPTRAEDC';
    private const TELA = 'sales/mdfe';

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];

        $this->context = [
            'pagetitle' => "MDF-e",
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

    // Excluir exige as duas funções, como o desktop (Excluir saída e Excluir entrada)
    private function podeExcluir(): bool
    {
        foreach (self::PERMISSOES_EXCLUIR as $codigo) {
            if (!has_permission($codigo)) {
                return false;
            }
        }
        return true;
    }

    public function index() {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }

        $this->styles[] = '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css';
        // Filtro avançado e situações: escolha de valores com busca (select2)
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
        $this->scripts_m[] = '/dist/js/sales/mdfe/index.js';
        $this->context['pode_excluir'] = $this->podeExcluir();
        return $this->tela('sales/mdfe/index');
    }

    public function view($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        // Cidade do encerramento com busca (select2)
        $this->styles[] = '/plugins/select2/css/select2.min.css';
        $this->styles[] = '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css';
        $this->scripts[] = '/plugins/select2/js/select2.full.min.js';
        $this->scripts[] = '/plugins/select2/js/i18n/pt-BR.js';
        $this->scripts_m[] = '/dist/js/sales/mdfe/view.js';
        $this->context['id'] = $id;
        $this->context['pode_excluir'] = $this->podeExcluir();
        return $this->tela('sales/mdfe/view');
    }

    /** DAMDFE em PDF (gerado pelo SysNF), aberto no navegador; o erro sai em texto. GET sales/mdfe/damdfe/{id} */
    public function damdfe($id) {
        foreach ([self::PERMISSAO_CONSULTAR, self::PERMISSAO_IMPRIMIR] as $permissao) {
            if ($negado = $this->semPermissao($permissao)) {
                return $negado;
            }
        }
        $resposta = $this->curl->request('GET', 'mdfe/' . (int) $id . '/damdfe', ['http_errors' => false, 'timeout' => 120]);
        $status = $resposta->getStatusCode();
        if ($status !== 200) {
            $dados = json_decode((string) $resposta->getBody());
            return $this->response->setStatusCode(in_array($status, [403, 404, 409, 422], true) ? $status : 502)
                ->setContentType('text/plain; charset=utf-8')
                ->setBody(strip_tags(str_replace('<br>', "\n", $dados->message ?? 'Não foi possível gerar o DAMDFE agora.')));
        }
        preg_match('/filename="([\w.-]+)"/', $resposta->getHeaderLine('Content-Disposition'), $nome);
        return $this->response->setHeader('Content-Type', 'application/pdf')
            ->setHeader('Content-Disposition', 'inline; filename="' . ($nome[1] ?? 'damdfe.pdf') . '"')->setBody($resposta->getBody());
    }

    /**
     * Novo MDF-e (SAX desktop: u_cadastroMDFE.pas). O desktop não confere permissão no cadastro; aqui vale a do
     * Gerenciador (033.01), conferida de novo pela API ao gravar. Não transmite: a transmissão é na tela do MDF-e.
     */
    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        return $this->formulario('create');
    }

    /** Alterar MDF-e não transmitido ou rejeitado, sem protocolo (a API confere e a tela volta ao detalhe nos demais). */
    public function edit($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->context['id'] = $id;
        return $this->formulario('edit');
    }

    private function formulario(string $metodo) {
        // Cidades com busca (select2)
        $this->styles[] = '/plugins/select2/css/select2.min.css';
        $this->styles[] = '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css';
        $this->scripts[] = '/plugins/select2/js/select2.full.min.js';
        $this->scripts[] = '/plugins/select2/js/i18n/pt-BR.js';
        $this->scripts_m[] = '/dist/js/sales/mdfe/' . $metodo . '.js';
        $this->context['method'] = $metodo;
        $this->context['pagetitle'] = $metodo === 'edit' ? 'Alterar MDF-e' : 'Novo MDF-e';
        return $this->tela('sales/mdfe/form');
    }

    /**
     * Exporta os MDF-e com os mesmos filtros e ordem da listagem.
     * GET sales/mdfe/exportar/{csv|xlsx|pdf}?filial=&data_inicial=&data_final=&serie=&transacao=&cancelada=&situacoes=&texto=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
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

        $get = fn($nome) => trim((string) $this->request->getGet($nome));
        $data = fn($nome) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $get($nome)) ? $get($nome) : '';
        $filtros = [
            'filial'       => preg_match('/^\d+$/', $get('filial')) ? $get('filial') : '',
            'data_inicial' => $data('data_inicial'),
            'data_final'   => $data('data_final'),
            'serie'        => preg_match('/^\d+$/', $get('serie')) ? $get('serie') : '',
            'transacao'    => preg_match('/^\d+-\d+$/', $get('transacao')) ? $get('transacao') : '',
            'cancelada'    => in_array($get('cancelada'), ['S', 'N'], true) ? $get('cancelada') : '',
            'situacoes'    => implode(',', array_filter(explode(',', $get('situacoes')), fn($s) => strlen($s) === 1 && strpos(self::SITUACOES, $s) !== false)),
            'texto'        => $get('texto'),
            'avancado'     => $get('avancado'),
        ];
        $avancadoTexto = $get('avancado_texto');
        // Ordem: os campos fixos ou uma das colunas escolhidas na grid (a API confere pelo catálogo)
        $colunas = preg_match('/^[a-z_,]+$/', $get('colunas')) ? $get('colunas') : '';
        $ordem = $get('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'data_emissao';
        $direcao = $get('direcao') === 'asc' ? 'asc' : 'desc';
        // O PDF sempre traz o percurso, mesmo que a grid não mostre
        $colunasConsulta = $formato === 'pdf' ? trim($colunas . ',carregamento,descarregamento', ',') : $colunas;

        $resposta = $this->curl->request('GET', 'mdfe/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_filter($filtros + ['colunas' => $colunasConsulta], fn($v) => $v !== '') + [
                'offset' => 0,
                'limit'  => -1,
                'ordem'  => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        // Filtro avançado inválido ou banco sem o MDF-e: a API explica o problema
        if (in_array($resposta->getStatusCode(), [409, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())
                ->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte e tente de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação de MDF-e agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'mdfe-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros, $avancadoTexto);
        $documento = fn($m) => trim(($m->serie_nome ?? '') . ' ' . ($m->serie ? 'série ' . $m->serie : '') . ' nº ' . $m->numero);
        $situacao = fn($m) => $m->situacao_nome . (($m->cancelada ?? 'N') === 'S' && $m->situacao !== 'C' ? ' (cancelado)' : '');
        $dataBr = fn($d) => $d ? date('d/m/Y', strtotime($d)) : '';

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'MDF-e', 'largura' => '14%'],
                ['titulo' => 'Empresa', 'largura' => '14%'],
                ['titulo' => 'Emissão', 'largura' => '9%'],
                ['titulo' => 'Situação', 'largura' => '13%'],
                ['titulo' => 'Carregamento', 'largura' => '17%'],
                ['titulo' => 'Descarregamento', 'largura' => '17%'],
                ['titulo' => 'Placa', 'largura' => '8%'],
                ['titulo' => 'Peso bruto', 'largura' => '8%', 'classe' => 'num'],
            ];
            $linhas = array_map(fn($m) => [
                $documento($m), $m->empresa, $dataBr($m->data_emissao), $situacao($m), $m->col_carregamento ?? '', $m->col_descarregamento ?? '',
                $m->placa, number_format((float) $m->peso_bruto, 2, ',', '.'),
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de MDF-e', $colunasPdf, $linhas, $descricaoFiltros, 'landscape');
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('mdfe', explode(',', $colunas), $dados->data, $colunasTexto, [
                'codigo'   => fn($c) => [['Código', fn($m) => (int) $m->codigo, false]],
                'mdfe'     => fn($c) => [['Série', fn($m) => (string) ($m->serie_nome ?? ''), true], ['Número', fn($m) => (int) $m->numero, false]],
                'situacao' => fn($c) => [[$c->rotulo, $situacao, false]],
                'chave'    => fn($c) => [[$c->rotulo, fn($m) => (string) ($m->{$c->dado} ?? ''), true]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'MDF-e', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        $linhas = [['Código', 'Empresa', 'Série', 'Número', 'Emissão', 'Situação', 'Placa', 'Peso bruto']];
        foreach ($dados->data as $m) {
            $linhas[] = [(int) $m->codigo, $m->empresa, $m->serie_nome, (int) $m->numero, $dataBr($m->data_emissao), $situacao($m), $m->placa, (float) $m->peso_bruto];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'MDF-e', $linhas, $descricaoFiltros, [3], 'C2');
    }

    private function descreverFiltros(array $filtros, string $avancadoTexto): string
    {
        $nomesSituacao = ['N' => 'não transmitidos', 'P' => 'pendentes', 'T' => 'transmitidos', 'R' => 'rejeitados', 'A' => 'autorizados', 'E' => 'encerrados', 'D' => 'denegados', 'C' => 'cancelados'];
        $partes = [];
        if ($filtros['filial'] !== '') {
            $partes[] = 'Empresa ' . $filtros['filial'];
        }
        if ($filtros['data_inicial'] !== '' || $filtros['data_final'] !== '') {
            $partes[] = 'Emissão' . ($filtros['data_inicial'] !== '' ? ' de ' . date('d/m/Y', strtotime($filtros['data_inicial'])) : '')
                . ($filtros['data_final'] !== '' ? ' até ' . date('d/m/Y', strtotime($filtros['data_final'])) : '');
        }
        if ($filtros['serie'] !== '') {
            $partes[] = 'Série ' . $filtros['serie'];
        }
        if ($filtros['transacao'] !== '') {
            $partes[] = 'Transação ' . $filtros['transacao'];
        }
        if ($filtros['cancelada'] !== '') {
            $partes[] = $filtros['cancelada'] === 'S' ? 'Só cancelados' : 'Não cancelados';
        }
        if ($filtros['situacoes'] !== '') {
            $partes[] = 'Situações: ' . implode(', ', array_map(fn($s) => $nomesSituacao[$s], explode(',', $filtros['situacoes'])));
        }
        if ($filtros['texto'] !== '') {
            $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        }
        if ($filtros['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($avancadoTexto !== '' ? $avancadoTexto : 'sim', 0, 400, '…');
        }
        return $partes ? implode(' · ', $partes) : 'Todos os MDF-e';
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
