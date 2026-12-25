<?php

namespace App\Controllers\Financial;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Financeiro > Gerenciador de faturamentos: listagem das notas (entrada e saída), visualização com
 * itens, parcelas (aprovação do pagamento), histórico e fotos enviadas pelo aplicativo, o lançamento
 * da nota de entrada (entry_note) e a nota de saída manual (exit_note). Contrato da API: api/docs/faturamento_app_whatsapp.md.
 */
class Billings extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Cadastros > Colaboradores > Configurar Permissões > Venda e Faturamento > Faturamento
    private const PERMISSAO_CONSULTAR = '033.01';   // 033 - Gerenciador de faturamentos > Consultar
    private const PERMISSAO_RELATORIOS = '033.05';  // 033 - Gerenciador de faturamentos > Relatórios
    private const PERMISSAO_NOTA_ENTRADA = '032.01'; // 032 - Entradas > Acessar (lançar a nota e incluir/remover fotos)
    private const PERMISSAO_NOTA_SAIDA = '031.01';   // 031 - Saídas > Acessar (nota de saída manual)
    private const PERMISSAO_APROVAR = '115.16';     // 115 - Pagamentos > Aprovar pagamento
    private const PERMISSAO_TRIBUTOS = '033.19';     // 033 - Gerenciador de faturamentos > Alterar tributos
    private const PERMISSAO_TRIBUTOS_ESPELHO = '033.35'; // 033 - Gerenciador de faturamentos > Alterar Tributos do Faturamento ESPELHO
    private const PERMISSAO_EXCLUIR_SAIDA = '033.04';   // 033 - Gerenciador de faturamentos > Excluir (Saída)
    private const PERMISSAO_EXCLUIR_ENTRADA = '033.09'; // 033 - Gerenciador de faturamentos > Excluir (Entrada)

    private const SITUACOES_NFE = [
        'N' => 'Não transmitida', 'T' => 'Transmitida (aguardando Receita)', 'R' => 'Rejeitada', 'P' => 'Pendente',
        'A' => 'Autorizada', 'D' => 'Denegada', 'C' => 'Cancelada',
    ];
    private const ORDENACOES = ['codigo', 'numero_nf', 'dt_saida_entrada', 'cli_for_nome', 'total_nf', 'situacao_nfe', 'filial', 'serie'];

    public function __construct() {
        $this->styles = [
            '/plugins/toastr/toastr.min.css',
        ];

        $this->scripts = [
            '/plugins/inputmask/jquery.inputmask.min.js',
            '/plugins/toastr/toastr.min.js',
        ];

        $this->context = [
            'pagetitle' => "Ger. de Faturamentos",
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
            return redirect()->to(base_url('financial/billings'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'financial/billings') === false ? $anterior : base_url('modulos'));
    }

    public function index() {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        array_unshift($this->scripts,
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js'
        );
        $this->styles[] = '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css';
        $this->scripts[] = '/plugins/datatables-checkboxes/js/dataTables.checkboxes.min.js';
        // Filtro avançado: escolha de campos e valores com busca (select2)
        $this->styles[] = '/plugins/select2/css/select2.min.css';
        $this->styles[] = '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css';
        $this->scripts[] = '/plugins/select2/js/select2.full.min.js';
        $this->scripts[] = '/plugins/select2/js/i18n/pt-BR.js';
        $this->scripts_m[] = '/dist/js/financial/billings/index.js';
        $this->context['situacoes'] = self::SITUACOES_NFE;
        // Entrada e saída têm permissões próprias: a API confere a de cada nota selecionada
        $this->context['pode_excluir'] = has_permission(self::PERMISSAO_EXCLUIR_ENTRADA) || has_permission(self::PERMISSAO_EXCLUIR_SAIDA);
        return $this->tela('financial/billings/index');
    }

    public function view($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/financial/billings/view.js';
        $this->context['id'] = (int) $id;
        $this->context['situacoes'] = self::SITUACOES_NFE;
        return $this->tela('financial/billings/view');
    }

    /** Alterar tributos da nota (033.19): itens, recálculo pelas regras e parcelas. API: /faturamentos/:id/tributos/edicao. */
    public function taxes($id)
    {
        return $this->telaTributos((int) $id, false, 'financial/billings/view/' . (int) $id);
    }

    /** Alterar tributos do espelho fiscal (033.35): a mesma tela sobre a cópia da nota que o SPED lê. Aberta também pelo Contábil. */
    public function mirror_taxes($id)
    {
        return $this->telaTributos((int) $id, true, $this->request->getGet('origem') === 'contabil' ? 'accounting/tax_mirror' : 'financial/billings');
    }

    private function telaTributos(int $id, bool $espelho, string $voltar)
    {
        if ($negado = sem_permissao($espelho ? self::PERMISSAO_TRIBUTOS_ESPELHO : self::PERMISSAO_TRIBUTOS, $espelho ? $voltar : 'financial/billings')) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/financial/billings/taxes.js';
        $this->context['pagetitle'] = $espelho ? 'Alterar tributos do espelho' : 'Alterar tributos';
        $this->context['id'] = $id;
        $this->context['espelho'] = $espelho;
        $this->context['voltar'] = base_url($voltar);
        return $this->tela('financial/billings/taxes');
    }

    public function type_note()
    {
        $this->context['bloqueio_nota_entrada'] = bloqueio_permissao(self::PERMISSAO_NOTA_ENTRADA);
        $this->context['bloqueio_nota_saida'] = bloqueio_permissao(self::PERMISSAO_NOTA_SAIDA);
        $this->context['bloqueio_pedidos'] = has_permission('019.03') || has_permission('019.04') ? '' : bloqueio_permissao('019.03');
        return view('financial/billings/type_note', $this->context);
    }

    public function entry_note(){
        if ($negado = sem_permissao(self::PERMISSAO_NOTA_ENTRADA, 'financial/billings')) {
            return $negado;
        }

        $this->notaAntiga();
        $this->styles[] = '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css';

        if(session()->get('mobile'))
            $this->scripts_m[] = '/dist/js/financial/billings/m_entry_note.js';
        else
            $this->scripts_m[] = '/dist/js/financial/billings/entry_note.js';

        $this->context['scripts_m'] = $this->scripts_m;
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['estados'] = get_uf();
        $this->context['baseURI'] = api_url_empresa(true);
        $this->context['bloqueio_emissao'] = bloqueio_permissao('032.02');
        $this->context['bloqueio_entrada'] = bloqueio_permissao('032.03');
        // Aberta por Documentos fiscais recebidos (?documento=&empresa=): começa na empresa do documento
        $this->context['empresa_inicial'] = (int) $this->request->getGet('empresa') ?: '';

        if (session()->get('mobile')) {
            return view('financial/billings/m_entry_note', $this->context);
        }
        return view('/financial/billings/entry_note', $this->context);
    }

    /**
     * Nota de saída manual (etapa 2b do faturamento de saída; API POST /faturamentos/saida e /saida/previa, decisões em
     * api/docs/faturamento_saida/02_nota_saida_manual.md): formulário único, computador e celular. A nota gravada é
     * consultada, transmitida e excluída no Gerenciador de faturamentos.
     */
    public function exit_note()
    {
        if ($negado = sem_permissao(self::PERMISSAO_NOTA_SAIDA, 'financial/billings/type_note')) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/financial/billings/exit_note.js';
        $this->context['pagetitle'] = 'Nota de saída';
        $this->context['estados'] = get_uf();
        // Ações que pedem permissão própria: sem ela, o campo/botão continua visível e o clique mostra o aviso
        $avisos = [
            'forma' => '031.02', 'vendedor' => '031.03', 'data' => '031.07', 'liberar' => '031.08', 'personalizada' => '031.11',
            'tabela' => '031.13', 'responsavel' => '031.14', 'custo' => '031.15', 'adicional' => '031.21', 'tributos' => '033.19',
            'ratear' => '115.21', 'transmitir' => '033.20', 'comissoes' => '072.01',
        ];
        $atributos = [];
        foreach ($avisos as $acao => $codigo) {
            $atributos[] = bloqueio_permissao($codigo, 'data-aviso-' . $acao);
        }
        // Vencimentos e valores das parcelas da forma: 031.19 (ou a 031.12, o nome antigo da mesma função)
        if (!has_permission('031.19') && !has_permission('031.12')) {
            $atributos[] = bloqueio_permissao('031.19', 'data-aviso-vencimentos');
        }
        $this->context['avisos_permissao'] = implode(' ', array_filter($atributos));
        return $this->tela('financial/billings/exit_note');
    }

    // Plugins usados pela digitação da nota (tela antiga, em etapas)
    private function notaAntiga(): void
    {
        $this->styles = array_merge($this->styles, [
            '/plugins/datatables-bs4/css/dataTables.bootstrap4.min.css',
            '/plugins/datatables-responsive/css/responsive.bootstrap4.min.css',
            '/plugins/datatables-buttons/css/buttons.bootstrap4.min.css',
            '/plugins/bs-stepper/css/bs-stepper.min.css',
        ]);
        $this->scripts = array_merge([
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
            '/plugins/datatables-buttons/js/dataTables.buttons.min.js',
            '/plugins/datatables-buttons/js/buttons.bootstrap4.min.js',
            '/plugins/bs-stepper/js/bs-stepper.min.js',
            '/plugins/moment/moment.min.js',
            '/plugins/select2/js/select2.full.min.js',
        ], $this->scripts);
    }

    /**
     * Exporta os faturamentos com os mesmos filtros e ordem da listagem.
     * GET financial/billings/exportar/{csv|xlsx|pdf}?texto=&ent_sai=&filial=&serie=&situacao_nfe=&data_inicial=&data_final=&ordem=&direcao=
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

        $filtros = $this->filtros();
        // Ordem: os campos fixos ou uma das colunas escolhidas na grid (a API confere pelo catálogo)
        $colunas = preg_match('/^[a-z_,]+$/', (string) $this->request->getGet('colunas')) ? (string) $this->request->getGet('colunas') : '';
        $ordem = (string) $this->request->getGet('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'codigo';
        $direcao = $this->request->getGet('direcao') === 'asc' ? 'asc' : 'desc';

        $resposta = $this->curl->request('GET', 'faturamentos/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_merge(array_filter(array_diff_key($filtros, ['avancado_texto' => 1]), fn($v) => $v !== ''), $colunas !== '' ? ['colunas' => $colunas] : [], [
                'offset' => 0,
                'limit'  => -1,
                'ordem'  => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        // Filtro avançado inválido: a API explica o problema
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação de faturamentos agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'faturamentos-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros);

        if ($formato === 'pdf') {
            $colunas = [
                ['titulo' => 'Nº', 'largura' => '7%', 'classe' => 'num'],
                ['titulo' => 'Data', 'largura' => '8%'],
                ['titulo' => 'Tipo / transação', 'largura' => '17%'],
                ['titulo' => 'Cliente / fornecedor', 'largura' => '30%'],
                ['titulo' => 'Empresa / série', 'largura' => '12%'],
                ['titulo' => 'Total', 'largura' => '11%', 'classe' => 'num'],
                ['titulo' => 'Situação NF-e', 'largura' => '15%'],
            ];
            $linhas = array_map(function ($f) {
                [$nome, $documento] = $this->pessoa($f);
                return [
                    $f->numero_nf ?? '',
                    self::data($f->dt_saida_entrada ?? null),
                    ['texto' => $this->tipo($f), 'sub' => $f->transacao_info->nome ?? ''],
                    ['texto' => $nome, 'sub' => $documento],
                    ['texto' => 'Empresa ' . ($f->filial ?? ''), 'sub' => 'Série ' . ($f->serie->nome ?? '')],
                    self::moeda($f->total_nf ?? 0),
                    self::SITUACOES_NFE[$f->situacao_nfe ?? ''] ?? ($f->situacao_nfe ?? ''),
                ];
            }, $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de faturamentos', $colunas, $linhas, $descricaoFiltros, 'landscape');
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('faturamentos', explode(',', $colunas), $dados->data, $colunasTexto, [
                'nota'         => fn($c) => [
                    ['Número', fn($f) => $f->numero_nf ?? '', false],
                    ['Série', fn($f) => $f->serie->nome ?? '', false],
                    ['Empresa', fn($f) => $f->filial ?? '', false],
                ],
                'tipo_nota'    => fn($c) => [['Tipo', fn($f) => $this->tipo($f), false], ['Transação', fn($f) => $f->transacao_info->nome ?? '', false]],
                'pessoa'       => fn($c) => [
                    ['Cliente/Fornecedor', fn($f) => $this->pessoa($f)[0], false],
                    ['Razão social', fn($f) => $this->pessoa($f)[2], false],
                    ['CNPJ/CPF', fn($f) => $this->pessoa($f)[1], true],
                ],
                'total'        => fn($c) => [['Total', fn($f) => (float) ($f->total_nf ?? 0), false]],
                'situacao_nfe' => fn($c) => [['Situação NF-e', fn($f) => self::SITUACOES_NFE[$f->situacao_nfe ?? ''] ?? ($f->situacao_nfe ?? ''), false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Faturamentos', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        $linhas = [[
            'Código', 'Empresa', 'Série', 'Número', 'Data de entrada/saída', 'Tipo', 'Transação', 'Cliente/Fornecedor',
            'Razão social', 'CNPJ/CPF', 'Produtos', 'Serviços', 'Desconto produtos', 'Desconto serviços', 'Frete', 'Total',
            'Situação NF-e',
        ]];
        foreach ($dados->data as $f) {
            [$nome, $documento, $razao] = $this->pessoa($f);
            $linhas[] = [
                $f->codigo,
                $f->filial ?? '',
                $f->serie->nome ?? '',
                $f->numero_nf ?? '',
                self::data($f->dt_saida_entrada ?? null),
                $this->tipo($f),
                $f->transacao_info->nome ?? '',
                $nome,
                $razao,
                $documento,
                (float) ($f->total_produtos ?? 0),
                (float) ($f->total_servicos ?? 0),
                (float) ($f->desc_prod ?? 0),
                (float) ($f->desc_serv ?? 0),
                (float) ($f->valor_frete ?? 0),
                (float) ($f->total_nf ?? 0),
                self::SITUACOES_NFE[$f->situacao_nfe ?? ''] ?? ($f->situacao_nfe ?? ''),
            ];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Faturamentos', $linhas, $descricaoFiltros, [10], 'E2');
    }

    /**
     * Relação de divergências da transmissão da GNRE em lote (relatório do uFrmTransmissaoGNReLote do desktop): as guias
     * que não podem ser enviadas ou foram rejeitadas, com os motivos. GET financial/billings/gnre_divergencias?notas=1,2
     */
    public function gnreDivergencias()
    {
        if ($negado = $this->semPermissao('710.02')) {
            return $negado;
        }
        $notas = array_slice(array_filter(explode(',', (string) $this->request->getGet('notas')), 'ctype_digit'), 0, 200);
        if (!$notas) {
            return $this->response->setStatusCode(422)->setBody('Marque as notas no Gerenciador de faturamentos e gere a relação pela transmissão da GNRE em lote.');
        }
        $resposta = $this->curl->request('GET', 'gnre/lote/divergencias', ['http_errors' => false, 'timeout' => 120, 'query' => ['notas' => implode(',', $notas)]]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->itens)) {
            return $this->response->setStatusCode($resposta->getStatusCode() === 403 ? 403 : 502)
                ->setBody(strip_tags(str_replace('<br>', ' ', $dados->message ?? 'Não foi possível gerar a relação agora. Volte e tente novamente.')));
        }
        $colunas = [
            ['titulo' => 'Nota', 'largura' => '12%'],
            ['titulo' => 'Cliente', 'largura' => '26%'],
            ['titulo' => 'UF', 'largura' => '5%'],
            ['titulo' => 'Imposto', 'largura' => '12%'],
            ['titulo' => 'Valor', 'largura' => '10%', 'classe' => 'num'],
            ['titulo' => 'Motivo', 'largura' => '35%'],
        ];
        $linhas = array_map(fn($i) => [
            $i->descricao,
            $i->cliente,
            $i->uf,
            $i->imposto_nome ?? '',
            isset($i->valor) ? self::moeda($i->valor) : '',
            implode(' ', $i->motivos),
        ], $dados->itens);
        return (new Exportacao($this->curl))->pdf('divergencias-gnre-' . date('Ymd-Hi'), 'Divergências da transmissão da GNRE em lote', $colunas, $linhas, count($notas) . ' nota(s) conferida(s)', 'landscape');
    }

    private function filtros(): array
    {
        $g = fn($nome) => trim((string) $this->request->getGet($nome));
        $data = fn($nome) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g($nome)) ? $g($nome) : '';
        return [
            'texto'        => $g('texto'),
            'ent_sai'      => in_array($g('ent_sai'), ['E', 'S'], true) ? $g('ent_sai') : '',
            'filial'       => ctype_digit($g('filial')) ? $g('filial') : '',
            'serie'        => ctype_digit($g('serie')) ? $g('serie') : '',
            'situacao_nfe' => array_key_exists($g('situacao_nfe'), self::SITUACOES_NFE) ? $g('situacao_nfe') : '',
            'data_inicial' => $data('data_inicial'),
            'data_final'   => $data('data_final'),
            'avancado'     => $g('avancado'),
            'avancado_texto' => $g('avancado_texto'),
        ];
    }

    private function descreverFiltros(array $f): string
    {
        $partes = [['E' => 'Entradas', 'S' => 'Saídas'][$f['ent_sai']] ?? 'Entradas e saídas'];
        if ($f['filial'] !== '') $partes[] = 'Empresa ' . $f['filial'];
        if ($f['serie'] !== '') $partes[] = 'Série ' . $f['serie'];
        if ($f['situacao_nfe'] !== '') $partes[] = 'NF-e ' . mb_strtolower(self::SITUACOES_NFE[$f['situacao_nfe']]);
        if ($f['data_inicial'] !== '' || $f['data_final'] !== '') {
            $partes[] = 'Período ' . trim(self::data($f['data_inicial']) . ' a ' . self::data($f['data_final']), ' a');
        }
        if ($f['texto'] !== '') $partes[] = 'Busca: "' . $f['texto'] . '"';
        if ($f['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($f['avancado_texto'] !== '' ? $f['avancado_texto'] : 'sim', 0, 400, '…');
        }
        return implode(' · ', $partes);
    }

    private function tipo($f): string
    {
        $entSai = $f->transacao_info->ent_sai ?? '';
        return $entSai === 'E' ? 'Entrada' : ($entSai === 'S' ? 'Saída' : '');
    }

    /** [nome em destaque, documento, razão social] do cliente ou fornecedor da nota. */
    private function pessoa($f): array
    {
        $pronto = self::textoValido($f->cli_for_nome ?? '');
        [$nome, $documento, $razao] = $this->pessoaCadastro($f);
        return [$pronto ?: $nome, $documento, $razao];
    }

    private function pessoaCadastro($f): array
    {
        if (($f->cli_for ?? '') === 'F' && !empty($f->fornecedor)) {
            $p = $f->fornecedor;
            $fantasia = self::textoValido($p->nome_fantasia ?? '');
            $razao = self::textoValido($p->razao_social ?? '');
            return [$fantasia ?: $razao, trim((string) ($p->cnpj ?? '')), $razao];
        }
        if (($f->cli_for ?? '') === 'C' && !empty($f->cliente)) {
            $p = $f->cliente;
            $apelido = self::textoValido($p->apelido ?? '');
            $nome = self::textoValido($p->nome ?? '');
            return [$apelido ?: $nome, trim((string) ($p->doc ?? '')), $nome];
        }
        $codigo = $f->codigo_cli_for ?? '';
        return [$codigo ? (($f->cli_for ?? '') === 'F' ? 'Fornecedor ' : 'Cliente ') . $codigo : '', '', ''];
    }

    private static function textoValido($texto): string
    {
        $texto = trim((string) $texto);
        return preg_match('/[\p{L}\p{N}]/u', $texto) ? $texto : '';
    }

    private static function data($data): string
    {
        return $data && strtotime($data) > 0 && substr($data, 0, 4) !== '0000' ? date('d/m/Y', strtotime(substr($data, 0, 10))) : '';
    }

    private static function moeda($valor): string
    {
        return 'R$ ' . number_format((float) $valor, 2, ',', '.');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
