<?php

namespace App\Controllers\Crm;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * CRM e BI > Oportunidades — Aba CRM > Cadastro > 190 - CRM Lista de Oportunidades do desktop (TFRM_ListaOportunidades
 * e TFRM_DetalhesOportunidade). Dados pela API /crm_oportunidade (listagem, cadastro com produtos, serviços e
 * concorrentes, notas, fase e prévia).
 *
 * Permissões: .01 Acessar a tela, .02 Inserir, .03 Alterar, .04 Excluir, .05 Inserir nota, .06 Exibir detalhes,
 * .07 Funil de vendas, .08 Alterar colaborador, .09 Alterar responsável, .10 Responsável só o próprio usuário,
 * .11 Relatórios (exportação e relatório de oportunidades; função criada pelo Maestria ERP, também no PERMISSOES.xml).
 */
class Oportunidades extends BaseController
{
    public const AJUDA = 'saxweb-oportunidades-do-crm';
    private const ROTA = 'crm/oportunidades';

    protected $context = [];
    protected $styles = ['/plugins/toastr/toastr.min.css'];
    protected $scripts = ['/plugins/toastr/toastr.min.js'];
    protected $scripts_m = [];
    protected $curl;

    public function __construct()
    {
        $this->context = [
            'pagetitle' => 'Oportunidades',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'ajuda' => self::AJUDA,
        ];
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    /** Sem a permissão: aviso padrão e volta para a listagem (ou para a página anterior, sem acesso a ela). */
    private function semPermissao(string $funcao)
    {
        $codigo = '190.' . $funcao;
        if (has_permission($codigo)) {
            return null;
        }
        session()->setFlashdata('error_permissao', aviso_permissao($codigo));
        if ($funcao !== '01' && has_permission('190.01')) {
            return redirect()->to(base_url(self::ROTA));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, self::ROTA) === false ? $anterior : base_url('modulos'));
    }

    /** O que a tela pode fazer (botões continuam visíveis; sem a permissão, o clique mostra o aviso). */
    private function permissoes(): array
    {
        return ['pode_excluir' => has_permission('190.04')];
    }

    public function index()
    {
        if ($negado = $this->semPermissao('01')) {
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
        $this->scripts_m[] = '/dist/js/crm/oportunidades/index.js';
        $this->context['permissoes'] = $this->permissoes();
        return $this->tela('crm/oportunidades/index');
    }

    /** Funil de vendas (190.07): colunas por fase da estratégia, com quantidade e valor; arrastar o cartão muda a fase. */
    public function funil()
    {
        if ($negado = $this->semPermissao('07')) {
            return $negado;
        }
        $this->context['pagetitle'] = 'Funil de vendas';
        $this->scripts_m[] = '/dist/js/crm/oportunidades/funil.js';
        return $this->tela('crm/oportunidades/funil');
    }

    public function create()
    {
        if ($negado = $this->semPermissao('02')) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/crm/oportunidades/create.js';
        return $this->tela('crm/oportunidades/form');
    }

    public function edit($id)
    {
        if ($negado = $this->semPermissao('03')) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/crm/oportunidades/edit.js';
        $this->context['id'] = (int) $id;
        return $this->tela('crm/oportunidades/form');
    }

    public function view($id)
    {
        if ($negado = $this->semPermissao('01')) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/crm/oportunidades/view.js';
        $this->context['id'] = (int) $id;
        return $this->tela('crm/oportunidades/form');
    }

    /**
     * Exporta com os filtros e a ordem da listagem.
     * GET crm/oportunidades/exportar/{csv|xlsx|pdf}?texto=&situacao=&estrategia=&fase=&colaborador=&responsavel=&status=
     *     &probabilidade=&data_campo=&data_de=&data_ate=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
     * (e os nomes escolhidos: estrategia_texto, fase_texto...). XLSX e CSV seguem as colunas e a ordem da grid do
     * usuário; o PDF mantém o layout do relatório.
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao('11')) {
            return $negado;
        }

        $get = fn($n) => trim((string) $this->request->getGet($n));
        $filtros = $this->filtrosDaTela();
        $colunas = preg_match('/^[a-z_,]+$/', $get('colunas')) ? $get('colunas') : '';
        $ordem = preg_match('/^[a-z_]+$/', $get('ordem')) ? $get('ordem') : '';
        $direcao = $get('direcao') === 'asc' ? 'asc' : 'desc';

        $query = array_filter($filtros + ['colunas' => $colunas], fn($v) => $v !== '') + ['offset' => 0, 'limit' => -1];
        if ($ordem !== '') {
            $query['ordem'] = json_encode([['campo' => $ordem, 'ordem' => $direcao]]);
        }
        $resposta = $this->curl->request('GET', 'crm_oportunidade/', ['http_errors' => false, 'timeout' => 120, 'query' => $query]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'crm-oportunidades-' . date('Ymd-Hi');
        $descricao = $this->descreverFiltros($filtros, $get('avancado_texto'), $dados->totais ?? null);
        $titulo = 'Oportunidades do CRM';

        if ($formato === 'pdf') {
            [$cols, $linhas] = $this->linhasDoPdf($dados->data);
            return $exportacao->pdf($arquivo, $titulo, $cols, $linhas, $descricao, 'landscape');
        }

        if ($colunas !== '') {
            $texto = fn($rotulo, $campo) => [[$rotulo, fn($r) => trim((string) ($r->$campo ?? '')), false]];
            $linhas = $exportacao->linhasDasColunas('crm_oportunidades', explode(',', $colunas), $dados->data, $colunasTexto, [
                'codigo' => fn($c) => [['Código', fn($r) => (int) $r->codigo, false]],
                'oportunidade' => fn($c) => [['Oportunidade', fn($r) => self::linhaUnica($r->descricao ?? ''), false], ['Cliente', fn($r) => self::cliente($r), false]],
                'fase' => fn($c) => $texto($c->rotulo, 'fase_nome'),
                'status' => fn($c) => $texto($c->rotulo, 'status_nome'),
                'probabilidade' => fn($c) => [[$c->rotulo, fn($r) => self::probabilidade($r->probabilidade ?? ''), false]],
                'situacao' => fn($c) => [[$c->rotulo, fn($r) => ($r->encerrada ?? 'N') === 'S' ? 'Encerrada' : 'Aberta', false]],
            ]);
            if ($linhas) {
                return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, $colunasTexto, 'C2');
            }
        }

        [$cols, $linhasPdf] = $this->linhasDoPdf($dados->data, true);
        $linhas = array_merge([array_column($cols, 'titulo')], $linhasPdf);
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, [], 'C2');
    }

    /** Filtros da listagem vindos da URL (exportação e relatório), já validados. */
    private function filtrosDaTela(): array
    {
        $get = fn($n) => trim((string) $this->request->getGet($n));
        $numero = fn($n) => ctype_digit($get($n)) ? $get($n) : '';
        $data = fn($n) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $get($n)) ? $get($n) : '';
        $filtros = [
            'texto' => $get('texto'),
            'situacao' => in_array($get('situacao'), ['A', 'E'], true) ? $get('situacao') : '',
            'estrategia' => $numero('estrategia'),
            'fase' => $numero('fase'),
            'colaborador' => $numero('colaborador'),
            'responsavel' => $numero('responsavel'),
            'status' => $numero('status'),
            'probabilidade' => in_array($get('probabilidade'), ['QUENTE', 'MEDIA', 'FRIA'], true) ? $get('probabilidade') : '',
            'data_campo' => in_array($get('data_campo'), ['inicio', 'termino', 'cadastro', 'termino_efetivo'], true) ? $get('data_campo') : '',
            'data_de' => $data('data_de'),
            'data_ate' => $data('data_ate'),
            'avancado' => $get('avancado'),
        ];
        if ($filtros['data_de'] === '' && $filtros['data_ate'] === '') {
            $filtros['data_campo'] = '';
        }
        return $filtros;
    }

    /**
     * Relatório de oportunidades em PDF (Relatório de Oportunidades do desktop, 190.11), com os filtros e a ordem da
     * listagem. GET crm/oportunidades/relatorio?<filtros da exportação>&produtos=1&servicos=1&pedidos=1
     *     &agrupar=colaborador|responsavel|cliente|status|evento|estrategia (subtotais por grupo).
     * A API aceita até 3.000 oportunidades por vez (422 pedindo para restringir os filtros).
     */
    public function relatorio()
    {
        if ($negado = $this->semPermissao('11')) {
            return $negado;
        }
        $get = fn($n) => trim((string) $this->request->getGet($n));
        $filtros = $this->filtrosDaTela();
        $exibir = [
            'produtos' => $get('produtos') === '1',
            'servicos' => $get('servicos') === '1',
            'pedidos' => $get('pedidos') === '1',
        ];
        $agrupar = array_key_exists($get('agrupar'), self::GRUPOS) ? $get('agrupar') : '';
        $ordem = preg_match('/^[a-z_]+$/', $get('ordem')) ? $get('ordem') : '';
        $direcao = $get('direcao') === 'asc' ? 'asc' : 'desc';

        $query = array_filter($filtros, fn($v) => $v !== '') + array_map(fn($v) => $v ? '1' : '0', $exibir);
        if ($ordem !== '') {
            $query['ordem'] = json_encode([['campo' => $ordem, 'ordem' => $direcao]]);
        }
        @set_time_limit(300);
        $resposta = $this->curl->request('GET', 'crm_oportunidade/relatorio', ['http_errors' => false, 'timeout' => 180, 'query' => $query]);
        $dados = json_decode((string) $resposta->getBody());
        $codigo = $resposta->getStatusCode();
        if ($codigo === 403) {
            session()->setFlashdata('error_permissao', aviso_permissao('190.11'));
            return redirect()->to(base_url(self::ROTA));
        }
        if ($codigo === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtros inválidos.') . ' Volte, ajuste os filtros e gere de novo.');
        }
        if ($codigo !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar o relatório agora. Volte e tente novamente.');
        }

        $registros = $dados->data;
        $grupos = [];
        foreach ($registros as $r) {
            $chave = $agrupar !== '' ? self::nomeDoGrupo($agrupar, $r) : '';
            $grupos[$chave][] = $r;
        }
        if ($agrupar !== '') {
            uksort($grupos, fn($a, $b) => strcasecmp($a, $b));
        }

        $descricao = $this->descreverFiltros($filtros, $get('avancado_texto'), $dados->totais ?? null);
        $opcoes = array_keys(array_filter($exibir));
        $nomesOpcoes = ['produtos' => 'produtos', 'servicos' => 'serviços', 'pedidos' => 'pedidos gerados'];
        if ($opcoes) {
            $descricao .= ' · Exibindo: ' . implode(', ', array_map(fn($o) => $nomesOpcoes[$o], $opcoes));
        }
        if ($agrupar !== '') {
            $descricao .= ' · Agrupado por ' . mb_strtolower(self::GRUPOS[$agrupar]);
        }

        $corpo = view('crm/oportunidades/relatorio_pdf', [
            'grupos' => $grupos,
            'agrupar' => $agrupar,
            'rotuloGrupo' => self::GRUPOS[$agrupar] ?? '',
            'exibir' => $exibir,
            'totais' => $dados->totais ?? null,
            'quantidade' => count($registros),
            'f' => [
                'cliente' => \Closure::fromCallable([self::class, 'cliente']),
                'data' => \Closure::fromCallable([self::class, 'data']),
                'probabilidade' => \Closure::fromCallable([self::class, 'probabilidade']),
                'cor' => \Closure::fromCallable([self::class, 'hex']),
                'texto' => \Closure::fromCallable([self::class, 'linhaUnica']),
            ],
        ]);
        $exportacao = new Exportacao($this->curl);
        return $exportacao->pdf('crm-relatorio-oportunidades-' . date('Ymd-Hi'), 'Relatório de oportunidades', [], [], $descricao, 'landscape', [
            'corpo' => $corpo,
            'total' => count($registros),
            'estilos' => self::ESTILOS_RELATORIO,
        ]);
    }

    private const GRUPOS = [
        'colaborador' => 'Colaborador', 'responsavel' => 'Responsável', 'cliente' => 'Cliente',
        'status' => 'Status', 'evento' => 'Evento', 'estrategia' => 'Estratégia',
    ];

    private const ESTILOS_RELATORIO = '
        .grupo { margin: 10px 0 4px; padding: 4px 6px; background: #e6ebf1; border-left: 3px solid #3d5170; font-weight: bold; font-size: 9pt; }
        .subtotal td { font-weight: bold; background: #eef2f6 !important; border-top: 1px solid #9aa5b1; }
        .itens td { background: #fff !important; padding: 2px 6px 6px 18px; border-bottom: 1px solid #dde2e8; }
        table.sub { width: 100%; border-collapse: collapse; margin-top: 2px; }
        table.sub th { background: #f3f6fa; color: #374151; font-size: 6.5pt; text-transform: uppercase; text-align: left; padding: 2px 4px; }
        table.sub td { padding: 2px 4px; border-bottom: 1px dotted #dde2e8; font-size: 7pt; background: #fff !important; }
        .rotulo-itens { font-size: 7pt; font-weight: bold; color: #3d5170; margin-top: 3px; }
        .selo { white-space: nowrap; font-size: 6.5pt; }
        .geral { margin-top: 10px; text-align: right; font-size: 9pt; font-weight: bold; }
    ';

    /** Nome do grupo do registro no relatório agrupado. */
    private static function nomeDoGrupo(string $agrupar, $r): string
    {
        $nome = match ($agrupar) {
            'colaborador' => trim((string) ($r->colaborador_nome ?? '')),
            'responsavel' => trim((string) ($r->responsavel_nome ?? '')),
            'cliente' => self::cliente($r),
            'status' => trim((string) ($r->status_nome ?? '')),
            'evento' => trim((string) ($r->evento_nome ?? '')),
            'estrategia' => trim((string) ($r->estrategia_nome ?? '')),
            default => '',
        };
        return $nome !== '' ? $nome : 'Sem ' . mb_strtolower(self::GRUPOS[$agrupar]);
    }

    /** Colunas e linhas do relatório em PDF (e da planilha sem colunas escolhidas). */
    private function linhasDoPdf(array $registros, bool $planilha = false): array
    {
        $cols = [
            ['titulo' => 'Cód.', 'largura' => '5%', 'classe' => 'num'],
            ['titulo' => 'Oportunidade', 'largura' => '27%'],
            ['titulo' => 'Estratégia / fase', 'largura' => '17%'],
            ['titulo' => 'Status', 'largura' => '11%'],
            ['titulo' => 'Prob.', 'largura' => '6%'],
            ['titulo' => 'Colaborador', 'largura' => '11%'],
            ['titulo' => 'Término', 'largura' => '8%'],
            ['titulo' => 'Total (R$)', 'largura' => '9%', 'classe' => 'num'],
            ['titulo' => 'Situação', 'largura' => '6%'],
        ];
        $linhas = array_map(function ($r) use ($planilha) {
            $descricao = self::linhaUnica($r->descricao ?? '');
            $cliente = self::cliente($r);
            $total = (float) ($r->total ?? 0);
            $fase = trim((string) ($r->fase_nome ?? ''));
            return [
                (int) $r->codigo,
                $planilha ? trim($descricao . ' — ' . $cliente, ' —') : ['texto' => $descricao, 'sub' => $cliente],
                $planilha ? trim(($r->estrategia_nome ?? '') . ' / ' . $fase, ' /') : ['texto' => $fase ?: '—', 'sub' => (string) ($r->estrategia_nome ?? '')],
                $planilha || empty($r->status_nome) ? (string) ($r->status_nome ?? '') : ['texto' => $r->status_nome, 'cor' => self::hex($r->status_cor ?? null)],
                self::probabilidade($r->probabilidade ?? ''),
                trim((string) ($r->colaborador_nome ?? '')),
                self::data($r->data_termino ?? null),
                $planilha ? $total : number_format($total, 2, ',', '.'),
                ($r->encerrada ?? 'N') === 'S' ? 'Encerrada' : 'Aberta',
            ];
        }, $registros);
        return [$cols, $linhas];
    }

    private function descreverFiltros(array $f, string $avancadoTexto, $totais): string
    {
        $nome = fn($campo) => trim((string) $this->request->getGet($campo . '_texto')) ?: $f[$campo];
        $partes = [['A' => 'Abertas', 'E' => 'Encerradas'][$f['situacao']] ?? 'Abertas e encerradas'];
        foreach (['estrategia' => 'Estratégia', 'fase' => 'Fase', 'status' => 'Status', 'colaborador' => 'Colaborador', 'responsavel' => 'Responsável'] as $campo => $rotulo) {
            if ($f[$campo] !== '') $partes[] = $rotulo . ': ' . $nome($campo);
        }
        if ($f['probabilidade'] !== '') $partes[] = 'Probabilidade: ' . self::probabilidade($f['probabilidade']);
        if ($f['data_campo'] !== '') {
            $rotulo = ['inicio' => 'Início', 'termino' => 'Previsão de término', 'cadastro' => 'Cadastro', 'termino_efetivo' => 'Término efetivo'][$f['data_campo']];
            $partes[] = $rotulo . ': ' . trim(($f['data_de'] ? 'de ' . self::data($f['data_de']) : '') . ' ' . ($f['data_ate'] ? 'até ' . self::data($f['data_ate']) : ''));
        }
        if ($f['texto'] !== '') $partes[] = 'Busca: "' . $f['texto'] . '"';
        if ($f['avancado'] !== '') $partes[] = 'Filtro avançado: ' . ($avancadoTexto !== '' ? $avancadoTexto : 'aplicado');
        if ($totais) $partes[] = 'Total: R$ ' . number_format((float) ($totais->total ?? 0), 2, ',', '.');
        return implode(' · ', $partes);
    }

    private static function cliente($r): string
    {
        $nome = trim((string) ($r->cliente_apelido ?? '')) ?: trim((string) ($r->cliente_nome ?? ''));
        return $nome !== '' ? $r->cliente . ' - ' . $nome : '';
    }

    private static function probabilidade(string $p): string
    {
        return ['QUENTE' => 'Quente', 'MEDIA' => 'Média', 'FRIA' => 'Fria'][strtoupper($p)] ?? '';
    }

    /** Descrição em uma linha só (o PDF e a planilha não quebram textos longos de várias linhas). */
    private static function linhaUnica(string $texto): string
    {
        $texto = trim(preg_replace('/\s+/u', ' ', $texto));
        return mb_strlen($texto) > 200 ? mb_substr($texto, 0, 197) . '...' : $texto;
    }

    /** Cor gravada pelo desktop (número BGR) para #rrggbb. */
    private static function hex($cor): string
    {
        $n = (int) $cor;
        return $n ? sprintf('#%02x%02x%02x', $n & 0xFF, ($n >> 8) & 0xFF, ($n >> 16) & 0xFF) : '#6b7280';
    }

    private static function data($data): string
    {
        return $data && substr((string) $data, 0, 4) > '1900' ? date('d/m/Y', strtotime(substr((string) $data, 0, 10))) : '';
    }

    private function tela(string $view)
    {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
