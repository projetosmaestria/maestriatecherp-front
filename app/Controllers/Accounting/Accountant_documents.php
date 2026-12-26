<?php

namespace App\Controllers\Accounting;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Contábil e Escrita > SPED e arquivos > Contador > Documentos: arquivos por empresa, categoria e mês, com validade. Monta as
 * páginas e a exportação; a gravação é feita pelo JS na API (/contador_documento), que confere a permissão de novo e tira da
 * listagem e da exportação os documentos de folha para quem não tem a 1077.06.
 *
 * Permissão 1077 (01 consultar, 04 enviar e alterar, 05 excluir, 06 documentos de folha).
 */
class Accountant_documents extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    private const ORDENACOES = ['titulo', 'categoria', 'empresa', 'mes', 'validade', 'envio', 'lado', 'enviado_por', 'arquivos', 'codigo'];
    private const LADOS = ['EMPRESA' => 'Empresa', 'CONTADOR' => 'Contador'];
    private const SITUACOES = ['A_VENCER' => 'A vencer', 'VENCIDO' => 'Vencido', 'VIGENTE' => 'Vigente', 'SEM_VALIDADE' => 'Sem validade'];
    private const TELA = 'accounting/accountant_documents';

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Documentos com o contador',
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
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, self::TELA) === false ? $anterior : base_url('modulos'));
    }

    public function index() {
        if ($negado = $this->semPermissao('1077.01')) {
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
        $this->scripts_m[] = '/dist/js/accounting/accountant_documents/index.js';
        return $this->tela('index');
    }

    public function create() {
        return $this->formulario('', 'create', '1077.04');
    }

    public function edit($id) {
        return $this->formulario($id, 'edit', '1077.04');
    }

    public function view($id) {
        return $this->formulario($id, 'view', '1077.01');
    }

    private function formulario($id, string $modo, string $permissao) {
        if ($negado = $this->semPermissao($permissao)) {
            return $negado;
        }
        $this->context['id'] = $id;
        $this->scripts_m[] = '/dist/js/accounting/accountant_documents/' . $modo . '.js';
        return $this->tela('form');
    }

    /**
     * Exporta os documentos da listagem (os dados, não os arquivos).
     * GET accounting/accountant_documents/exportar/{csv|xlsx|pdf}?texto=&filial=&categoria=&mes=&situacao=&lado=&avancado=&colunas=&ordem=&direcao=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao('1077.01')) {
            return $negado;
        }
        $filtros = [
            'texto' => $this->parametro('texto'),
            'filial' => preg_match('/^\d+$/', $this->parametro('filial')) ? $this->parametro('filial') : '',
            'categoria' => preg_match('/^[A-Z_]+$/', $this->parametro('categoria')) ? $this->parametro('categoria') : '',
            'mes' => preg_match('/^\d{4}-\d{2}$/', $this->parametro('mes')) ? $this->parametro('mes') : '',
            'situacao' => isset(self::SITUACOES[$this->parametro('situacao')]) ? $this->parametro('situacao') : '',
            'lado' => isset(self::LADOS[$this->parametro('lado')]) ? $this->parametro('lado') : '',
            'avancado' => $this->parametro('avancado'),
        ];
        $colunas = preg_match('/^[a-z_,]+$/', $this->parametro('colunas')) ? $this->parametro('colunas') : '';
        $ordem = in_array($this->parametro('ordem'), self::ORDENACOES, true) ? $this->parametro('ordem') : 'envio';
        $direcao = $this->parametro('direcao') === 'asc' ? 'asc' : 'desc';
        [$dados, $erro] = $this->buscar('contador_documento', array_filter($filtros + ['colunas' => $colunas], fn($v) => $v !== '')
            + ['ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]])]);
        if ($erro) {
            return $erro;
        }

        $exportacao = new Exportacao($this->curl);
        $titulo = 'Documentos com o contador';
        $arquivo = 'documentos-com-o-contador-' . date('Ymd-Hi');
        $data = fn($v) => $v ? implode('/', array_reverse(explode('-', substr($v, 0, 10)))) : '';
        $validade = fn($r) => $r->validade ? (string) $r->situacao_nome : '';
        $descricao = $this->descreverFiltros($filtros);

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Documento', 'largura' => '30%'],
                ['titulo' => 'Categoria', 'largura' => '19%'],
                ['titulo' => 'Empresa', 'largura' => '21%'],
                ['titulo' => 'Mês', 'largura' => '8%'],
                ['titulo' => 'Validade', 'largura' => '11%'],
                ['titulo' => 'Envio', 'largura' => '11%'],
            ];
            $linhas = array_map(fn($r) => [
                ['texto' => (string) $r->titulo, 'sub' => 'Enviado: ' . mb_strtolower((string) $r->lado_nome)], (string) $r->categoria_nome, (string) $r->empresa, $data($r->mes),
                ['texto' => $data($r->validade), 'sub' => $validade($r)], $data($r->enviado_em),
            ], $dados->data);
            return $exportacao->pdf($arquivo, $titulo, $colunasPdf, $linhas, $descricao, 'landscape');
        }

        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('contador_documento', explode(',', $colunas), $dados->data, $colunasTexto, [
                'documento' => fn($c) => [['Documento', fn($r) => (string) $r->titulo, true]],
                'mes' => fn($c) => [[$c->rotulo, fn($r) => $data($r->mes), true]],
                'validade' => fn($c) => [[$c->rotulo, fn($r) => $data($r->validade), true]],
                'situacao_validade' => fn($c) => [[$c->rotulo, fn($r) => (string) $r->situacao_nome, true]],
                'codigo' => fn($c) => [['Código', fn($r) => (int) $r->codigo, false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, $colunasTexto, 'B2');
            }
        }

        $linhas = [['Código', 'Documento', 'Categoria', 'Empresa', 'Mês', 'Validade', 'Situação da validade', 'Quem enviou', 'Enviado por', 'Envio', 'Arquivos', 'Observação']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->codigo, (string) $r->titulo, (string) $r->categoria_nome, (string) $r->empresa, $data($r->mes), $data($r->validade), (string) $r->situacao_nome, (string) $r->lado_nome,
                (string) $r->enviado_por, $data($r->enviado_em), (int) $r->arquivos, (string) $r->observacao];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, [2, 3, 4, 5, 6, 7, 8, 9, 10, 12], 'C2');
    }

    private function parametro(string $nome): string
    {
        return trim((string) $this->request->getGet($nome));
    }

    /** Dados da API ou a resposta de erro para o navegador: [dados, erro]. */
    private function buscar(string $url, array $query): array
    {
        $resposta = $this->curl->request('GET', $url, ['http_errors' => false, 'timeout' => 120, 'query' => $query + ['offset' => 0, 'limit' => -1]]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 403) {
            return [null, $this->response->setStatusCode(403)->setBody(esc(strip_tags(str_replace('<br>', ' ', $dados->message ?? 'Sem permissão.'))))];
        }
        if ($resposta->getStatusCode() === 422) {
            return [null, $this->response->setStatusCode(422)->setBody(esc(strip_tags($dados->message ?? 'Filtro inválido.')) . ' Volte, ajuste o filtro e exporte de novo.')];
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return [null, $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação dos documentos agora. Volte e tente novamente.')];
        }
        return [$dados, null];
    }

    private function descreverFiltros(array $f): string
    {
        $partes = [];
        if ($f['texto'] !== '') $partes[] = 'Busca: "' . $f['texto'] . '"';
        if ($f['filial'] !== '') $partes[] = 'Empresa: ' . ($this->parametro('filial_texto') ?: $f['filial']);
        if ($f['categoria'] !== '') $partes[] = 'Categoria: ' . ($this->parametro('categoria_texto') ?: $f['categoria']);
        if ($f['mes'] !== '') $partes[] = 'Mês: ' . implode('/', array_reverse(explode('-', $f['mes'])));
        if ($f['situacao'] !== '') $partes[] = 'Validade: ' . self::SITUACOES[$f['situacao']];
        if ($f['lado'] !== '') $partes[] = 'Quem enviou: ' . self::LADOS[$f['lado']];
        if ($f['avancado'] !== '') $partes[] = 'Filtro avançado: ' . mb_strimwidth($this->parametro('avancado_texto') ?: 'sim', 0, 400, '…');
        return $partes ? implode(' · ', $partes) : 'Todos os documentos';
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view(self::TELA . '/' . $view, $this->context);
    }
}
