<?php

namespace App\Controllers\Param;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;
use App\Libraries\DocumentoPdf;

/**
 * Parâmetros > Modelos de documentos (Maestria ERP): editor visual (Jodit) dos modelos de orçamento, pedido, contrato,
 * ordem de serviço e devolução de venda, com as variáveis do catálogo da API (/documento_modelo) e o PDF pelo Dompdf. A listagem, o editor e a gravação
 * são feitos pelo JS na API, que confere as permissões de novo; aqui ficam as páginas, a exportação e o PDF.
 *
 * Permissão 1034 por função (.01 Consultar, .02 Novo, .03 Alterar, .04 Excluir, .05 Relatórios, .06 Importar do
 * desktop, .07 Definir como padrão). "imprimir" (PDF de um registro com o modelo) não usa a 1034: a API confere a
 * permissão de imprimir do registro (017.09 / 019.08), a visibilidade e a liberação do modelo ao usuário.
 */
class Document_models extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    private const PERMISSAO = [
        'consultar' => '1034.01', 'novo' => '1034.02', 'alterar' => '1034.03', 'excluir' => '1034.04',
        'relatorios' => '1034.05', 'importar' => '1034.06', 'padrao' => '1034.07',
    ];
    private const TELA = 'param/document_models';
    private const ORDENACOES = ['codigo', 'descricao', 'tipo', 'empresa', 'padrao', 'situacao', 'atualizado_em', 'versao'];
    private const TIPOS = [
        'orcamento_venda' => 'Orçamento de venda', 'pedido_venda' => 'Pedido de venda', 'contrato_venda' => 'Contrato de venda',
        'ordem_servico' => 'Ordem de serviço', 'devolucao_venda' => 'Devolução de venda',
        'ordem_producao' => 'Ordem de produção',
        'termo_livro_fiscal' => 'Termo de abertura/encerramento do livro fiscal',
        'recibo_recebimento' => 'Recibo de recebimento',
    ];
    private const SITUACOES = ['A' => 'Ativos', 'I' => 'Inativos'];
    // Editor visual (licença MIT), versão exata publicada em 28/10/2026
    public const JODIT = 'https://cdn.jsdelivr.net/npm/jodit@4.18.12/es2021/jodit.fat.min';

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Modelos de documentos',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    private function semPermissao(string $funcao = 'consultar')
    {
        $codigo = self::PERMISSAO[$funcao];
        if (has_permission($codigo)) {
            return null;
        }
        session()->setFlashdata('error_permissao', aviso_permissao($codigo));
        $anterior = url_anterior();
        $volta = $funcao === 'consultar' || !has_permission(self::PERMISSAO['consultar']) ? base_url('modulos') : base_url(self::TELA);
        return redirect()->to($anterior && strpos($anterior, self::TELA) === false ? $anterior : $volta);
    }

    public function index()
    {
        if ($negado = $this->semPermissao()) {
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
        $this->scripts_m[] = '/dist/js/param/document_models/index.js';
        return $this->tela('param/document_models/index');
    }

    public function create()
    {
        if ($negado = $this->semPermissao('novo')) {
            return $negado;
        }
        // "Duplicar" abre o cadastro com os dados de outro modelo; "Importar", com o modelo do desktop convertido ou o do arquivo .json
        foreach (['copiar', 'desktop', 'arquivo'] as $origem) {
            $valor = (string) $this->request->getGet($origem);
            if (ctype_digit($valor)) {
                if ($origem === 'desktop' && ($negado = $this->semPermissao('importar'))) {
                    return $negado;
                }
                $this->context[$origem] = $valor;
            }
        }
        $tipo = (string) $this->request->getGet('tipo');
        if (isset(self::TIPOS[$tipo])) {
            $this->context['tipo'] = $tipo;
        }
        return $this->formulario('create');
    }

    public function edit($id)
    {
        if ($negado = $this->semPermissao('alterar')) {
            return $negado;
        }
        return $this->formulario('edit', $id);
    }

    public function view($id)
    {
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        return $this->formulario('view', $id);
    }

    /**
     * Exporta os modelos com os mesmos filtros e ordem da listagem.
     * GET param/document_models/exportar/{csv|xlsx|pdf}?texto=&tipo=&filial=&filial_texto=&situacao=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao('relatorios')) {
            return $negado;
        }
        $tipo = (string) $this->request->getGet('tipo');
        $situacao = (string) $this->request->getGet('situacao');
        $filtros = [
            'texto' => trim((string) $this->request->getGet('texto')),
            'tipo' => isset(self::TIPOS[$tipo]) ? $tipo : '',
            'filial' => ctype_digit((string) $this->request->getGet('filial')) ? (string) $this->request->getGet('filial') : '',
            'filial_texto' => trim((string) $this->request->getGet('filial_texto')),
            'situacao' => isset(self::SITUACOES[$situacao]) ? $situacao : '',
            'avancado' => trim((string) $this->request->getGet('avancado')),
            'avancado_texto' => trim((string) $this->request->getGet('avancado_texto')),
        ];
        $colunas = preg_match('/^[a-z_,]+$/', (string) $this->request->getGet('colunas')) ? (string) $this->request->getGet('colunas') : '';
        $ordem = (string) $this->request->getGet('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'descricao';
        $direcao = $this->request->getGet('direcao') === 'desc' ? 'desc' : 'asc';

        $resposta = $this->curl->request('GET', 'documento_modelo/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_filter(['avancado' => $filtros['avancado'], 'colunas' => $colunas, 'tipo' => $filtros['tipo'], 'filial' => $filtros['filial'], 'situacao' => $filtros['situacao']], fn($v) => $v !== '') + [
                'texto' => $filtros['texto'], 'offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação dos modelos de documentos agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'modelos-documentos-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros);
        $situacaoTexto = fn($m) => !empty($m->ativo) ? 'Ativo' : 'Inativo';
        $padrao = fn($m) => !empty($m->padrao) ? 'Sim' : 'Não';
        $atualizacao = fn($m) => trim(($m->atualizado_em ? date('d/m/Y H:i', strtotime($m->atualizado_em)) : '') . ' ' . ($m->atualizado_por ?? ''));

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Cód.', 'largura' => '6%', 'classe' => 'num'],
                ['titulo' => 'Modelo', 'largura' => '26%'],
                ['titulo' => 'Tipo', 'largura' => '14%'],
                ['titulo' => 'Empresa', 'largura' => '16%'],
                ['titulo' => 'Padrão', 'largura' => '6%'],
                ['titulo' => 'Situação', 'largura' => '7%'],
                ['titulo' => 'Liberação', 'largura' => '11%'],
                ['titulo' => 'Atualizado em / por', 'largura' => '14%'],
            ];
            $linhas = array_map(fn($m) => [$m->codigo, $m->descricao, $m->tipo_nome, $m->empresa_nome, $padrao($m), $situacaoTexto($m), $m->liberacao_texto, $atualizacao($m)], $dados->data);
            return $exportacao->pdf($arquivo, 'Modelos de documentos', $colunasPdf, $linhas, $descricaoFiltros, 'landscape');
        }

        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('modelos_documentos', explode(',', $colunas), $dados->data, $colunasTexto, [
                'codigo' => fn($c) => [['Código', fn($m) => (int) $m->codigo, false]],
                'modelo_documento' => fn($c) => [['Modelo', fn($m) => (string) $m->descricao, false]],
                'tipo_documento' => fn($c) => [['Tipo de documento', fn($m) => (string) $m->tipo_nome, false]],
                'empresa' => fn($c) => [['Empresa', fn($m) => (string) $m->empresa_nome, false]],
                'padrao' => fn($c) => [['Padrão', $padrao, false]],
                'situacao_modelo' => fn($c) => [['Situação', $situacaoTexto, false]],
                'atualizacao' => fn($c) => [['Atualizado em / por', $atualizacao, false]],
            ]);
            if ($linhas) {
                return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, 'Modelos de documentos', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }
        $linhas = [['Código', 'Modelo', 'Tipo de documento', 'Empresa', 'Padrão', 'Situação', 'Liberação', 'Origem', 'Versão', 'Atualizado em / por']];
        foreach ($dados->data as $m) {
            $linhas[] = [$m->codigo, $m->descricao, $m->tipo_nome, $m->empresa_nome, $padrao($m), $situacaoTexto($m), $m->liberacao_texto, $m->origem_nome, (int) $m->versao, $atualizacao($m)];
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, 'Modelos de documentos', $linhas, $descricaoFiltros, [], 'C2');
    }

    private function descreverFiltros(array $f): string
    {
        $partes = [];
        if ($f['texto'] !== '') {
            $partes[] = 'Busca: "' . $f['texto'] . '"';
        }
        if ($f['tipo'] !== '') {
            $partes[] = 'Tipo: ' . self::TIPOS[$f['tipo']];
        }
        if ($f['filial'] !== '') {
            $partes[] = 'Empresa: ' . ($f['filial_texto'] !== '' ? $f['filial_texto'] : $f['filial']);
        }
        if ($f['situacao'] !== '') {
            $partes[] = 'Situação: ' . self::SITUACOES[$f['situacao']];
        }
        if ($f['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($f['avancado_texto'] !== '' ? $f['avancado_texto'] : 'sim', 0, 400, '…');
        }
        return $partes ? implode(' · ', $partes) : 'Todos os modelos';
    }

    /**
     * POST param/document_models/pdf — prévia em PDF do modelo em edição (campo "modelo" com o JSON do editor: tipo,
     * conteudo, cabecalho, rodape, pagina, filial e, opcionalmente, registro). Mesmo caminho da impressão (API + Dompdf).
     */
    public function pdf()
    {
        if (!has_permission(self::PERMISSAO['consultar'])) {
            return $this->erroPdf(403, aviso_permissao(self::PERMISSAO['consultar']));
        }
        $modelo = json_decode((string) $this->request->getPost('modelo'), true);
        if (!is_array($modelo)) {
            return $this->erroPdf(422, 'Modelo inválido. Volte e tente novamente.');
        }
        $resposta = $this->curl->request('POST', 'documento_modelo/previa', ['http_errors' => false, 'timeout' => 120, 'json' => $modelo]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || empty($dados->html)) {
            return $this->erroPdf($resposta->getStatusCode() ?: 502, $dados->message ?? 'Não foi possível montar a prévia.');
        }
        return $this->gerarPdf($dados->html, $dados->orientacao ?? 'retrato', 'previa-modelo');
    }

    /**
     * GET param/document_models/imprimir?registro=&modelo=&frete= (CIF|FOB) — PDF do orçamento, pedido ou contrato com o modelo escolhido
     * (ou o padrão). Usado pelo "Imprimir com modelo" das telas de vendas.
     */
    public function imprimir()
    {
        $registro = (string) $this->request->getGet('registro');
        $modelo = (string) $this->request->getGet('modelo');
        if (!ctype_digit($registro)) {
            return $this->erroPdf(422, 'Informe o registro a imprimir.');
        }
        $corpo = ['registro' => (int) $registro];
        // Ordem de produção: o código é da tabela de ordens, não do registro de venda
        if ($this->request->getGet('tipo') === 'ordem_producao') {
            $corpo['tipo'] = 'ordem_producao';
        }
        if (ctype_digit($modelo)) {
            $corpo['modelo'] = (int) $modelo;
        }
        // Previsão de viagem: frete junto com o produto (CIF) ou separado (FOB)
        $frete = strtoupper((string) $this->request->getGet('frete'));
        if (in_array($frete, ['CIF', 'FOB'], true)) {
            $corpo['frete'] = $frete;
        }
        $resposta = $this->curl->request('POST', 'documento_modelo/render', ['http_errors' => false, 'timeout' => 120, 'json' => $corpo]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || empty($dados->html)) {
            return $this->erroPdf($resposta->getStatusCode() ?: 502, $dados->message ?? 'Não foi possível montar o documento.');
        }
        return $this->gerarPdf($dados->html, $dados->orientacao ?? 'retrato', $dados->nome_arquivo ?? 'documento');
    }

    /** HTML pronto da API → PDF (App\Libraries\DocumentoPdf, também usado no envio do contrato para assinatura). */
    private function gerarPdf(string $html, string $orientacao, string $nome)
    {
        $nome = preg_replace('/[^a-z0-9_-]/i', '-', $nome) . '.pdf';
        return $this->response->setContentType('application/pdf')
            ->setHeader('Content-Disposition', 'inline; filename="' . $nome . '"')
            ->setBody(DocumentoPdf::gerar($html, $orientacao));
    }

    private function erroPdf(int $status, string $mensagem)
    {
        $texto = trim(html_entity_decode(strip_tags(str_replace(['<br>', '<br/>', '<br />'], "\n", $mensagem)), ENT_QUOTES, 'UTF-8'));
        $html = '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'
            . '<title>Documento</title><style>body{font-family:Arial,sans-serif;background:#f4f6f8;color:#1f2a37;margin:0;padding:24px}'
            . '.c{max-width:640px;margin:40px auto;background:#fff;border-radius:12px;padding:24px;box-shadow:0 1px 3px rgba(0,0,0,.1)}h1{font-size:20px;color:#1e1d3f}p{white-space:pre-line;line-height:1.5}</style></head>'
            . '<body><div class="c"><h1>Não foi possível gerar o documento</h1><p>' . esc($texto) . '</p></div></body></html>';
        return $this->response->setStatusCode(in_array($status, [403, 404, 409, 422], true) ? $status : 502)->setBody($html);
    }

    private function formulario(string $modo, $id = null)
    {
        $this->styles[] = '/dist/css/modelos_documentos.css';
        $this->scripts[] = self::JODIT . '.js';
        $this->context['jodit_css'] = self::JODIT . '.css';
        $this->scripts_m[] = '/dist/js/param/document_models/' . $modo . '.js';
        if ($id !== null) {
            $this->context['id'] = $id;
        }
        return $this->tela('param/document_models/form');
    }

    private function tela(string $view)
    {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
