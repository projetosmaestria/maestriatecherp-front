<?php

namespace App\Controllers\Purchase;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use App\Libraries\LinkPublico;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Compras > Cotações: listagem, cadastro (criar/editar/visualizar), respostas digitadas pelo comprador, mapa
 * comparativo, geração dos orçamentos de compra e exportação. Dados na API (/cotacoes_compra, tabelas cad_cota,
 * pro_cota, for_cota e valor_cota do SAX desktop e as tabelas da web da cotação).
 */
class Quotations extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Cadastros > Colaboradores > Configurar Permissões > Venda e Faturamento > Compra > 029 - Cotação
    private const PERMISSAO_CONSULTAR = '029.01';
    private const PERMISSAO_NOVO = '029.02';
    private const PERMISSAO_ALTERAR = '029.03';
    private const PERMISSAO_RELATORIOS = '029.05';

    private const ORDENACOES = ['codigo', 'data_cadastro', 'comprador', 'empresa', 'situacao', 'prazo_resposta'];

    public const SITUACOES = [
        'EA' => ['Em aberto', '#f59e0b'],
        'AP' => ['Aprovada', '#16a34a'],
        'RE' => ['Cancelada', '#6b7280'],
    ];

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Cotações de compra',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'situacoes' => self::SITUACOES,
        ];
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    /** Sem a permissão, volta com a mensagem padrão (para a listagem, se puder consultar). */
    private function semPermissao(string $codigo)
    {
        if (has_permission($codigo)) {
            return null;
        }
        session()->setFlashdata('error_permissao', aviso_permissao($codigo));
        if ($codigo !== self::PERMISSAO_CONSULTAR && has_permission(self::PERMISSAO_CONSULTAR)) {
            return redirect()->to(base_url('purchase/quotations'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'purchase/quotations') === false ? $anterior : base_url('modulos'));
    }

    public function index() {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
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
        $this->scripts_m[] = '/dist/js/purchase/quotations/index.js';
        return $this->tela('purchase/quotations/index');
    }

    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/purchase/quotations/create.js';
        return $this->tela('purchase/quotations/form');
    }

    public function edit($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/purchase/quotations/edit.js';
        $this->context['id'] = $id;
        return $this->tela('purchase/quotations/form');
    }

    public function view($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/purchase/quotations/view.js';
        $this->context['id'] = $id;
        return $this->tela('purchase/quotations/form');
    }

    /**
     * Exporta as cotações com os mesmos filtros e ordem da listagem.
     * GET purchase/quotations/exportar/{csv|xlsx|pdf}?texto=&situacao=&etapa=&filial=&data_inicio=&data_fim=&avancado=&colunas=&ordem=&direcao=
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

        $filtros = $this->filtrosDaListagem();
        $dados = $this->listar($filtros, -1);
        if (!isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação de cotações de compra agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'cotacoes-de-compra-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros);

        if ($formato === 'pdf') {
            $colunas = [
                ['titulo' => 'Nº', 'largura' => '6%', 'classe' => 'num'],
                ['titulo' => 'Data', 'largura' => '9%'],
                ['titulo' => 'Empresa / comprador', 'largura' => '21%'],
                ['titulo' => 'Fornecedores', 'largura' => '25%'],
                ['titulo' => 'Prazo p/ resposta', 'largura' => '11%'],
                ['titulo' => 'Itens', 'largura' => '5%', 'classe' => 'num'],
                ['titulo' => 'Melhor total', 'largura' => '10%', 'classe' => 'num'],
                ['titulo' => 'Situação', 'largura' => '13%'],
            ];
            $linhas = array_map(fn($c) => [
                $c->codigo,
                self::data($c->data_cadastro ?? null),
                ['texto' => $c->empresa ?: ('Empresa ' . $c->filial), 'sub' => $c->comprador_nome ?? ''],
                ['texto' => $c->fornecedores_nomes ?? '', 'sub' => self::respostas($c)],
                self::dataHora($c->prazo_resposta ?? null),
                (int) ($c->itens ?? 0),
                self::moeda($c->melhor_total ?? 0),
                ['texto' => self::situacao($c), 'cor' => self::SITUACOES[$c->situacao][1] ?? '#6b7280'],
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de cotações de compra', $colunas, $linhas, $descricaoFiltros, 'landscape');
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($filtros['colunas'] !== '') {
            $linhas = $exportacao->linhasDasColunas('cotacoes_compra', explode(',', $filtros['colunas']), $dados->data, $colunasTexto, [
                'numero_cotacao' => fn($c) => [['Número', fn($o) => (int) $o->codigo, false], ['Data', fn($o) => self::data($o->data_cadastro ?? null), false]],
                'prazo'          => fn($c) => [['Prazo para resposta', fn($o) => self::dataHora($o->prazo_resposta ?? null), false]],
                'respostas'      => fn($c) => [['Fornecedores', fn($o) => (int) ($o->fornecedores ?? 0), false], ['Responderam', fn($o) => (int) ($o->respondidos ?? 0), false]],
                'orcamentos'     => fn($c) => [['Orçamentos gerados', fn($o) => implode(', ', (array) ($o->orcamentos_lista ?? [])), true]],
                'situacao'       => fn($c) => [['Situação', fn($o) => self::situacao($o), false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Cotações de compra', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        $linhas = [[
            'Número', 'Data', 'Empresa', 'Comprador', 'Prazo para resposta', 'Itens', 'Fornecedores', 'Responderam',
            'Fornecedores convidados', 'Melhor total', 'Orçamentos gerados', 'Situação', 'Observação interna',
        ]];
        foreach ($dados->data as $c) {
            $linhas[] = [
                $c->codigo,
                self::data($c->data_cadastro ?? null),
                trim(($c->filial ?: '') . ' - ' . ($c->empresa ?? ''), ' -'),
                $c->comprador_nome ?? '',
                self::dataHora($c->prazo_resposta ?? null),
                (int) ($c->itens ?? 0),
                (int) ($c->fornecedores ?? 0),
                (int) ($c->respondidos ?? 0),
                $c->fornecedores_nomes ?? '',
                (float) ($c->melhor_total ?? 0),
                implode(', ', (array) ($c->orcamentos_lista ?? [])),
                self::situacao($c),
                $c->observacoes ?? '',
            ];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Cotações de compra', $linhas, $descricaoFiltros, [11], 'B2');
    }

    /**
     * Link do fornecedor (página sem login). POST purchase/quotations/link/{cotação}/{fornecedor}, JSON:
     *   { acao: 'gerar' }          gera um link novo na API (o anterior deixa de valer), cifra o token com o CNPJ
     *                              (LinkPublico, chave LINK_PUBLICO_CHAVE) e devolve a URL, a mensagem padrão preenchida
     *                              e o endereço do WhatsApp (wa.me). O link só existe neste momento: o banco guarda o hash.
     *   { acao: 'whatsapp', link, para }  envia o link pelo MaestriaTech Chat da empresa (fila de envios da API); mesma conferência
     *                              do link do e-mail. Sem o MaestriaTech Chat ativo, 409 com sem_xkeychat (o JS abre o WhatsApp Web).
     *   { acao: 'email', link, para }  envia o link pelo SMTP da empresa (API); só aceita um link desta instalação e
     *                              desta empresa. Sem SMTP, a resposta traz sem_smtp + assunto/corpo para o mailto:.
     * Exige 029.03 (a API confere de novo).
     */
    public function link($id, $fornecedor)
    {
        if (!has_permission(self::PERMISSAO_ALTERAR)) {
            return $this->response->setStatusCode(403)->setJSON(['message' => aviso_permissao(self::PERMISSAO_ALTERAR)]);
        }
        if (!LinkPublico::configurado() || strlen((string) getenv('LINK_PUBLICO_CHAVE_FRONT')) < 32) {
            return $this->response->setStatusCode(503)->setJSON([
                'message' => 'O link para o fornecedor ainda não está configurado nesta instalação (LINK_PUBLICO_CHAVE e LINK_PUBLICO_CHAVE_FRONT no .env do Maestria ERP e da API). Fale com o suporte.',
            ]);
        }
        $corpo = json_decode((string) $this->request->getBody(), true) ?: [];
        $acao = (string) ($corpo['acao'] ?? '');
        $cotacao = (int) $id;
        $fornecedor = (int) $fornecedor;

        if ($acao === 'gerar') {
            $resposta = $this->curl->request('POST', "cotacoes_compra/{$cotacao}/link/{$fornecedor}", ['http_errors' => false, 'json' => (object) []]);
            $dados = json_decode((string) $resposta->getBody(), true) ?: [];
            $status = $resposta->getStatusCode();
            if ($status !== 201 || empty($dados['link']['codigo'])) {
                return $this->response->setStatusCode($status >= 400 ? $status : 502)->setJSON(['message' => $dados['message'] ?? 'Não foi possível gerar o link.']);
            }
            $codigo = LinkPublico::cifrar(empresa_cnpj(), (string) $dados['link']['codigo']);
            if ($codigo === null) {
                return $this->response->setStatusCode(500)->setJSON(['message' => 'Não foi possível montar o link (chave LINK_PUBLICO_CHAVE inválida).']);
            }
            $url = base_url('cotacao/' . $codigo);
            $mensagem = str_replace('{link}', $url, (string) ($dados['mensagem'] ?? ''));
            if (strpos((string) ($dados['mensagem'] ?? ''), '{link}') === false) {
                $mensagem = trim($mensagem) . "\n" . $url;
            }
            $whatsapp = (string) ($dados['fornecedor']['whatsapp'] ?? '');
            unset($dados['link']);
            return $this->response->setJSON(array_merge($dados, [
                'url' => $url,
                'mensagem' => $mensagem,
                'whatsapp_url' => 'https://wa.me/' . ($whatsapp !== '' ? $whatsapp : '') . '?text=' . rawurlencode($mensagem),
            ]));
        }

        if ($acao === 'whatsapp') {
            // Pelo MaestriaTech Chat da empresa da cotação (a API responde 409 com sem_xkeychat quando ele não está ativo)
            $url = trim((string) ($corpo['link'] ?? ''));
            $prefixo = base_url('cotacao/');
            $link = strpos($url, $prefixo) === 0 ? LinkPublico::decifrar(substr($url, strlen($prefixo))) : null;
            if (!$link || $link['cnpj'] !== empresa_cnpj()) {
                return $this->response->setStatusCode(422)->setJSON(['message' => 'Link inválido. Gere o link de novo.']);
            }
            $resposta = $this->curl->request('POST', "cotacoes_compra/{$cotacao}/link/{$fornecedor}/whatsapp", [
                'http_errors' => false,
                'json' => ['link' => $url, 'para' => mb_substr((string) ($corpo['para'] ?? ''), 0, 20)],
            ]);
            return $this->response->setStatusCode($resposta->getStatusCode())
                ->setJSON(json_decode((string) $resposta->getBody(), true) ?: ['message' => 'Não foi possível enviar pelo MaestriaTech Chat.']);
        }

        if ($acao === 'email') {
            $url = trim((string) ($corpo['link'] ?? ''));
            $prefixo = base_url('cotacao/');
            $link = strpos($url, $prefixo) === 0 ? LinkPublico::decifrar(substr($url, strlen($prefixo))) : null;
            if (!$link || $link['cnpj'] !== empresa_cnpj()) {
                return $this->response->setStatusCode(422)->setJSON(['message' => 'Link inválido. Gere o link de novo.']);
            }
            $resposta = $this->curl->request('POST', "cotacoes_compra/{$cotacao}/link/{$fornecedor}/email", [
                'http_errors' => false,
                'json' => ['link' => $url, 'para' => mb_substr((string) ($corpo['para'] ?? ''), 0, 600)],
            ]);
            return $this->response->setStatusCode($resposta->getStatusCode())
                ->setJSON(json_decode((string) $resposta->getBody(), true) ?: ['message' => 'Não foi possível enviar o e-mail.']);
        }

        return $this->response->setStatusCode(422)->setJSON(['message' => 'Ação inválida.']);
    }

    /** Filtros e ordem da listagem vindos da URL. */
    private function filtrosDaListagem(): array
    {
        $g = fn($nome) => trim((string) $this->request->getGet($nome));
        $data = fn($nome) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g($nome)) ? $g($nome) : '';
        $situacoes = array_values(array_intersect(explode(',', strtoupper($g('situacao'))), array_keys(self::SITUACOES)));
        return [
            'texto'       => $g('texto'),
            'situacao'    => $situacoes ? implode(',', $situacoes) : 'todas',
            'etapa'       => in_array($g('etapa'), ['aguardando', 'respondidas'], true) ? $g('etapa') : '',
            'filial'      => ctype_digit($g('filial')) ? $g('filial') : '',
            'data_inicio' => $data('data_inicio'),
            'data_fim'    => $data('data_fim'),
            'avancado'    => $g('avancado'),
            'colunas'     => preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '',
            'ordem'       => in_array($g('ordem'), self::ORDENACOES, true)
                || (preg_match('/^[a-z_,]+$/', $g('colunas')) && in_array($g('ordem'), explode(',', $g('colunas')), true)) ? $g('ordem') : 'codigo',
            'direcao'     => $g('direcao') === 'asc' ? 'asc' : 'desc',
        ];
    }

    /** Cotações da listagem da API (limit -1 = todas). */
    private function listar(array $filtros, int $limite)
    {
        $consulta = array_diff_key($filtros, ['ordem' => 1, 'direcao' => 1]);
        $resposta = $this->curl->request('GET', 'cotacoes_compra/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_merge(array_filter($consulta, fn($v) => $v !== ''), [
                'offset' => 0,
                'limit'  => $limite,
                'ordem'  => json_encode([['campo' => $filtros['ordem'], 'ordem' => $filtros['direcao']]]),
            ]),
        ]);
        return $resposta->getStatusCode() === 200 ? json_decode((string) $resposta->getBody()) : null;
    }

    private function descreverFiltros(array $f): string
    {
        $nomes = ['EA' => 'Em aberto', 'AP' => 'Aprovadas', 'RE' => 'Canceladas'];
        $partes = [$f['situacao'] !== 'todas' ? implode(', ', array_map(fn($s) => $nomes[$s] ?? $s, explode(',', $f['situacao']))) : 'Todas as situações'];
        if ($f['etapa'] === 'aguardando') $partes[] = 'aguardando respostas';
        if ($f['etapa'] === 'respondidas') $partes[] = 'todas respondidas';
        if ($f['filial'] !== '') $partes[] = 'Empresa ' . $f['filial'];
        if ($f['data_inicio'] !== '' || $f['data_fim'] !== '') {
            $partes[] = 'Cadastro ' . ($f['data_inicio'] !== '' ? 'de ' . self::data($f['data_inicio']) : '')
                . ($f['data_inicio'] !== '' && $f['data_fim'] !== '' ? ' ' : '')
                . ($f['data_fim'] !== '' ? 'até ' . self::data($f['data_fim']) : '');
        }
        if ($f['texto'] !== '') $partes[] = 'Busca: "' . $f['texto'] . '"';
        if ($f['avancado'] !== '') {
            $texto = trim((string) $this->request->getGet('avancado_texto'));
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($texto !== '' ? $texto : 'sim', 0, 400, '…');
        }
        return implode(' · ', $partes);
    }

    private static function situacao($c): string
    {
        $nome = self::SITUACOES[$c->situacao][0] ?? $c->situacao;
        if (($c->situacao ?? '') === 'EA' && (int) ($c->orcamentos ?? 0) > 0) {
            $nome .= ' (com orçamento gerado)';
        }
        return $nome;
    }

    private static function respostas($c): string
    {
        $total = (int) ($c->fornecedores ?? 0);
        if (!$total) return 'sem fornecedores';
        return (int) ($c->respondidos ?? 0) . ' de ' . $total . ' responderam';
    }

    private static function moeda($valor): string
    {
        return 'R$ ' . number_format((float) $valor, 2, ',', '.');
    }

    private static function data($data): string
    {
        return $data && strtotime($data) > 0 && substr($data, 0, 4) !== '0000' ? date('d/m/Y', strtotime(substr($data, 0, 10))) : '';
    }

    private static function dataHora($data): string
    {
        return $data && strtotime($data) > 0 ? date('d/m/Y H:i', strtotime($data)) : '';
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
