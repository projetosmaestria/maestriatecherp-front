<?php

namespace App\Controllers\Accounting;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Contábil e Escrita > SPED e arquivos > Contador > Pendências: os pedidos entre a empresa e o contador, com prazo, conversa e
 * anexos. Monta as páginas e a exportação; a gravação é feita pelo JS na API (/contador_pendencia), que confere a permissão de
 * novo e sabe de que lado o usuário está (empresa ou contador).
 *
 * Permissão 1077 (01 consultar, 02 abrir e responder, 03 excluir ou cancelar).
 */
class Accountant_requests extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    private const ORDENACOES = ['titulo', 'empresa', 'prazo', 'vez', 'situacao', 'movimento', 'lado', 'aberta_por', 'abertura', 'mensagens', 'codigo'];
    private const LADOS = ['EMPRESA' => 'Empresa', 'CONTADOR' => 'Contador'];
    private const SITUACOES = ['PENDENTES' => 'Em andamento', 'MINHA_VEZ' => 'Esperando você', 'ABERTA' => 'Aberta', 'RESPONDIDA' => 'Respondida', 'CONCLUIDA' => 'Concluída', 'CANCELADA' => 'Cancelada'];
    private const TELA = 'accounting/accountant_requests';

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Pendências com o contador',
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
        $this->scripts_m[] = '/dist/js/accounting/accountant_requests/index.js';
        return $this->tela('index');
    }

    public function create() {
        return $this->formulario('', 'create', '1077.02');
    }

    public function view($id) {
        return $this->formulario($id, 'view', '1077.01');
    }

    private function formulario($id, string $modo, string $permissao) {
        if ($negado = $this->semPermissao($permissao)) {
            return $negado;
        }
        $this->context['id'] = $id;
        $this->scripts_m[] = '/dist/js/accounting/accountant_requests/' . $modo . '.js';
        return $this->tela('form');
    }

    /**
     * Exporta as pendências da listagem.
     * GET accounting/accountant_requests/exportar/{csv|xlsx|pdf}?texto=&filial=&lado=&situacao=&avancado=&colunas=&ordem=&direcao=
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
            'lado' => isset(self::LADOS[$this->parametro('lado')]) ? $this->parametro('lado') : '',
            'situacao' => isset(self::SITUACOES[$this->parametro('situacao')]) ? $this->parametro('situacao') : '',
            'avancado' => $this->parametro('avancado'),
        ];
        $colunas = preg_match('/^[a-z_,]+$/', $this->parametro('colunas')) ? $this->parametro('colunas') : '';
        $ordem = in_array($this->parametro('ordem'), self::ORDENACOES, true) ? $this->parametro('ordem') : 'movimento';
        $direcao = $this->parametro('direcao') === 'asc' ? 'asc' : 'desc';
        [$dados, $erro] = $this->buscar('contador_pendencia', array_filter($filtros + ['colunas' => $colunas], fn($v) => $v !== '')
            + ['ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]])]);
        if ($erro) {
            return $erro;
        }

        $exportacao = new Exportacao($this->curl);
        $titulo = 'Pendências com o contador';
        $arquivo = 'pendencias-com-o-contador-' . date('Ymd-Hi');
        $data = fn($v) => $v ? implode('/', array_reverse(explode('-', substr($v, 0, 10)))) : '';
        $vez = fn($r) => self::LADOS[$r->vez ?? ''] ?? '';
        $descricao = $this->descreverFiltros($filtros);

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Pendência', 'largura' => '32%'],
                ['titulo' => 'Empresa', 'largura' => '24%'],
                ['titulo' => 'Prazo', 'largura' => '10%'],
                ['titulo' => 'Aguardando', 'largura' => '11%'],
                ['titulo' => 'Situação', 'largura' => '11%'],
                ['titulo' => 'Movimentação', 'largura' => '12%'],
            ];
            $linhas = array_map(fn($r) => [
                ['texto' => (string) $r->titulo, 'sub' => 'Pedido: ' . mb_strtolower((string) $r->lado_nome)], (string) $r->empresa, $data($r->prazo), $vez($r), (string) $r->situacao_nome, $data($r->movimento_em),
            ], $dados->data);
            return $exportacao->pdf($arquivo, $titulo, $colunasPdf, $linhas, $descricao, 'landscape');
        }

        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('contador_pendencia', explode(',', $colunas), $dados->data, $colunasTexto, [
                'pendencia' => fn($c) => [['Pendência', fn($r) => (string) $r->titulo, true]],
                'prazo' => fn($c) => [[$c->rotulo, fn($r) => $data($r->prazo), true]],
                'vez' => fn($c) => [[$c->rotulo, $vez, true]],
                'situacao_pendencia' => fn($c) => [[$c->rotulo, fn($r) => (string) $r->situacao_nome, true]],
                'codigo' => fn($c) => [['Código', fn($r) => (int) $r->codigo, false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, $colunasTexto, 'B2');
            }
        }

        $linhas = [['Código', 'Pendência', 'Empresa', 'Prazo', 'Quem pediu', 'Aguardando', 'Situação', 'Mensagens', 'Aberta por', 'Abertura', 'Última movimentação']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->codigo, (string) $r->titulo, (string) $r->empresa, $data($r->prazo), (string) $r->lado_nome, $vez($r), (string) $r->situacao_nome, (int) $r->mensagens,
                (string) $r->aberta_por, $data($r->aberta_em), $data($r->movimento_em)];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, [2, 3, 4, 5, 6, 7, 9, 10, 11], 'C2');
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
        if ($resposta->getStatusCode() === 422) {
            return [null, $this->response->setStatusCode(422)->setBody(esc(strip_tags($dados->message ?? 'Filtro inválido.')) . ' Volte, ajuste o filtro e exporte de novo.')];
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return [null, $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação das pendências agora. Volte e tente novamente.')];
        }
        return [$dados, null];
    }

    private function descreverFiltros(array $f): string
    {
        $partes = [];
        if ($f['texto'] !== '') $partes[] = 'Busca: "' . $f['texto'] . '"';
        if ($f['filial'] !== '') $partes[] = 'Empresa: ' . ($this->parametro('filial_texto') ?: $f['filial']);
        if ($f['lado'] !== '') $partes[] = 'Quem pediu: ' . self::LADOS[$f['lado']];
        if ($f['situacao'] !== '') $partes[] = 'Situação: ' . self::SITUACOES[$f['situacao']];
        if ($f['avancado'] !== '') $partes[] = 'Filtro avançado: ' . mb_strimwidth($this->parametro('avancado_texto') ?: 'sim', 0, 400, '…');
        return $partes ? implode(' · ', $partes) : 'Todas as pendências';
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view(self::TELA . '/' . $view, $this->context);
    }
}
