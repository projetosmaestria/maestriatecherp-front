<?php

namespace App\Controllers\Financial;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Financeiro > Modelos de carta de cobrança (SAX desktop: _Shared/forms_consulta/u_consultaConfiguracaoCartaCobranca.pas e
 * _Shared/forms_cadastro/u_cadastroConfiguracaoCartaCobranca.pas). Monta as páginas e a exportação; a listagem, a prévia
 * e a gravação são feitas pelo JS na API (/modelo_carta), que confere as permissões de novo.
 *
 * Permissão 110 por função (script_carta_cobranca_ajustes.sql): .01 Acessar (consultar), .02 Novo, .03 Alterar, .04 Excluir
 * e .05 Relatórios (exportar). O desktop só confere a 110.01.
 */
class Collection_letters extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Aba Financeiro > Configurações > 110 - Configurar Carta de Cobrança
    private const PERMISSAO = ['consultar' => '110.01', 'novo' => '110.02', 'alterar' => '110.03', 'excluir' => '110.04', 'relatorios' => '110.05'];

    private const ORDENACOES = ['codigo', 'descricao', 'formato', 'empresa', 'regras', 'modelo', 'situacao'];
    private const SITUACOES = ['A' => 'Ativos', 'I' => 'Inativos'];
    private const FORMATOS = [
        'EMAIL_HTML' => 'E-mail (HTML)',
        'WHATSAPP_TEXT' => 'WhatsApp (texto)',
        'WHATSAPP_OFICIAL' => 'WhatsApp oficial (modelo aprovado)',
        'WHATSAPP_MODELO_MENSAGEM' => 'WhatsApp - modelo de mensagem',
    ];
    private const TELA = 'financial/collection_letters';

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];

        $this->context = [
            'pagetitle' => "Modelos de carta de cobrança",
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
        // Sem a consulta, volta para fora da tela; sem as demais, para a listagem
        $volta = $funcao === 'consultar' || !has_permission(self::PERMISSAO['consultar']) ? base_url('modulos') : base_url(self::TELA);
        return redirect()->to($anterior && strpos($anterior, self::TELA) === false ? $anterior : $volta);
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
        $this->scripts_m[] = '/dist/js/financial/collection_letters/index.js';
        return $this->tela('financial/collection_letters/index');
    }

    public function create() {
        if ($negado = $this->semPermissao('novo')) {
            return $negado;
        }
        // "Duplicar" (Mais ações) abre o cadastro com os dados de outro modelo
        $copiar = (string) $this->request->getGet('copiar');
        if (ctype_digit($copiar)) {
            $this->context['copiar'] = $copiar;
        }
        return $this->formulario('create');
    }

    public function edit($id) {
        if ($negado = $this->semPermissao('alterar')) {
            return $negado;
        }
        return $this->formulario('edit', $id);
    }

    public function view($id) {
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        return $this->formulario('view', $id);
    }

    /**
     * Exporta os modelos com os mesmos filtros e ordem da listagem.
     * GET financial/collection_letters/exportar/{csv|xlsx|pdf}?texto=&filial=&filial_texto=&formato=&situacao=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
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

        $formatoFiltro = (string) $this->request->getGet('formato');
        $situacaoFiltro = (string) $this->request->getGet('situacao');
        $filtros = [
            'texto'    => trim((string) $this->request->getGet('texto')),
            'filial'   => ctype_digit((string) $this->request->getGet('filial')) ? (string) $this->request->getGet('filial') : '',
            'filial_texto' => trim((string) $this->request->getGet('filial_texto')),
            'formato'  => isset(self::FORMATOS[$formatoFiltro]) ? $formatoFiltro : '',
            'situacao' => isset(self::SITUACOES[$situacaoFiltro]) ? $situacaoFiltro : '',
            'avancado' => trim((string) $this->request->getGet('avancado')),
            'avancado_texto' => trim((string) $this->request->getGet('avancado_texto')),
        ];
        $colunas = preg_match('/^[a-z_,]+$/', (string) $this->request->getGet('colunas')) ? (string) $this->request->getGet('colunas') : '';
        $ordem = (string) $this->request->getGet('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'descricao';
        $direcao = $this->request->getGet('direcao') === 'desc' ? 'desc' : 'asc';

        $resposta = $this->curl->request('GET', 'modelo_carta/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_filter([
                'avancado' => $filtros['avancado'], 'colunas' => $colunas, 'filial' => $filtros['filial'], 'formato' => $filtros['formato'], 'situacao' => $filtros['situacao'],
            ], fn($v) => $v !== '') + [
                'texto'  => $filtros['texto'],
                'offset' => 0,
                'limit'  => -1,
                'ordem'  => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação dos modelos de carta de cobrança agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'modelos-carta-cobranca-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros);
        $empresa = fn($m) => trim($m->filial . ' - ' . ($m->empresa_nome ?? ''), ' -');
        $modelo = fn($m) => !empty($m->modelo_aprovado) ? (string) ($m->template_nome ?: $m->template_id) : '';
        $conteudo = fn($m) => !empty($m->modelo_aprovado) ? $modelo($m) : (string) ($m->resumo ?? '');
        $situacao = fn($m) => isset($m->ativo) && $m->ativo === false ? 'Inativo' : 'Ativo';

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Cód.', 'largura' => '7%', 'classe' => 'num'],
                ['titulo' => 'Modelo', 'largura' => '21%'],
                ['titulo' => 'Situação', 'largura' => '6%'],
                ['titulo' => 'Formato', 'largura' => '17%'],
                ['titulo' => 'Empresa', 'largura' => '17%'],
                ['titulo' => 'Texto / modelo do MaestriaTech Chat', 'largura' => '24%'],
                ['titulo' => 'Regras', 'largura' => '8%', 'classe' => 'num'],
            ];
            $linhas = array_map(fn($m) => [$m->codigo, $m->descricao, $situacao($m), $m->formato_nome, $empresa($m), $conteudo($m), (int) $m->regras], $dados->data);
            return $exportacao->pdf($arquivo, 'Modelos de carta de cobrança', $colunasPdf, $linhas, $descricaoFiltros, 'landscape');
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('modelos_carta_cobranca', explode(',', $colunas), $dados->data, $colunasTexto, [
                'codigo'        => fn($c) => [['Código', fn($m) => (int) $m->codigo, false]],
                'modelo_carta'  => fn($c) => [['Modelo', fn($m) => (string) $m->descricao, false]],
                'formato_carta' => fn($c) => [['Formato', fn($m) => (string) $m->formato_nome, false]],
                'empresa'       => fn($c) => [['Empresa', $empresa, false]],
                'situacao_modelo' => fn($c) => [['Situação', $situacao, false]],
                'contagem'      => fn($c) => [[$c->rotulo, fn($m) => (int) ($m->{$c->dado} ?? 0), false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Modelos de carta de cobrança', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        $linhas = [['Código', 'Modelo', 'Situação', 'Formato', 'Empresa', 'Modelo do MaestriaTech Chat', 'Anexo', 'Regras automáticas', 'Texto']];
        foreach ($dados->data as $m) {
            $linhas[] = [$m->codigo, $m->descricao, $situacao($m), $m->formato_nome, $empresa($m), $modelo($m), !empty($m->modelo_aprovado) ? $m->anexo_nome : '', (int) $m->regras, !empty($m->modelo_aprovado) ? '' : (string) $m->resumo];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Modelos de carta de cobrança', $linhas, $descricaoFiltros, [], 'C2');
    }

    private function descreverFiltros(array $filtros): string
    {
        $partes = [];
        if ($filtros['texto'] !== '') {
            $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        }
        if ($filtros['filial'] !== '') {
            $partes[] = 'Empresa: ' . ($filtros['filial_texto'] !== '' ? $filtros['filial_texto'] : $filtros['filial']);
        }
        if ($filtros['formato'] !== '') {
            $partes[] = 'Formato: ' . self::FORMATOS[$filtros['formato']];
        }
        if ($filtros['situacao'] !== '') {
            $partes[] = 'Situação: ' . self::SITUACOES[$filtros['situacao']];
        }
        if ($filtros['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($filtros['avancado_texto'] !== '' ? $filtros['avancado_texto'] : 'sim', 0, 400, '…');
        }
        return $partes ? implode(' · ', $partes) : 'Todos os modelos';
    }

    private function formulario(string $modo, $id = null) {
        $this->styles[] = '/dist/css/modelos_carta.css';
        $this->scripts_m[] = '/dist/js/financial/collection_letters/' . $modo . '.js';
        if ($id !== null) {
            $this->context['id'] = $id;
        }
        return $this->tela('financial/collection_letters/form');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
