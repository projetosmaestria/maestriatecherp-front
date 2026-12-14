<?php

namespace App\Controllers\Crm;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use App\Libraries\LeitorPlanilha;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * CRM e BI > Leads — Aba CRM > Cadastro > 191 - CRM Lista de Leads do desktop (untLeads.pas, Detalhes em
 * u_dashboardcrmlead.pas). Dados pela API /crm_lead (listagem, cadastro com contatos e eventos, notas, fase,
 * atribuições, retorno, conversão em cliente e prévia). Decisões: ../api/docs/crm/01_leads_levantamento.md (etapa 4a).
 *
 * Permissões: .01 Visualizar, .02 Inserir, .03 Alterar (também notas, fase e tarefas), .04 Excluir, .07 Converter para
 * cliente, .11 Ver leads de outros colaboradores e .12 Ver vencidos (aplicadas pela API), .13 Atribuir vendedores
 * (vendedor e operador/captador), .10 Importar Leads e .14 Importar Leads por Arquivo (as duas para a importação),
 * .16 Data de retorno, .17 Relatórios (exportação; função criada pelo Maestria ERP). Importação e indicações: etapa 4b.
 */
class Leads extends BaseController
{
    public const AJUDA = 'saxweb-leads-do-crm';
    private const ROTA = 'crm/leads';

    protected $context = [];
    protected $styles = ['/plugins/toastr/toastr.min.css'];
    protected $scripts = ['/plugins/toastr/toastr.min.js'];
    protected $scripts_m = [];
    protected $curl;

    public function __construct()
    {
        $this->context = [
            'pagetitle' => 'Leads',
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
        $codigo = '191.' . $funcao;
        if (has_permission($codigo)) {
            return null;
        }
        session()->setFlashdata('error_permissao', aviso_permissao($codigo));
        if ($funcao !== '01' && has_permission('191.01')) {
            return redirect()->to(base_url(self::ROTA));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, self::ROTA) === false ? $anterior : base_url('modulos'));
    }

    /** O que a tela pode fazer (botões continuam visíveis; sem a permissão, o clique mostra o aviso). */
    private function permissoes(): array
    {
        return [
            'pode_excluir' => has_permission('191.04'),
            'pode_atribuir' => has_permission('191.13'),
        ];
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
        $this->scripts_m[] = '/dist/js/crm/leads/index.js';
        $this->context['permissoes'] = $this->permissoes();
        return $this->tela('crm/leads/index');
    }

    /** Funil de leads (Funil de Leads do desktop): colunas por fase da estratégia, cartões arrastáveis. */
    public function funil()
    {
        if ($negado = $this->semPermissao('01')) {
            return $negado;
        }
        $this->context['pagetitle'] = 'Funil de leads';
        $this->scripts_m[] = '/dist/js/crm/leads/funil.js';
        return $this->tela('crm/leads/funil');
    }

    public function create()
    {
        if ($negado = $this->semPermissao('02')) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/crm/leads/create.js';
        return $this->tela('crm/leads/form');
    }

    public function edit($id)
    {
        if ($negado = $this->semPermissao('03')) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/crm/leads/edit.js';
        $this->context['id'] = (int) $id;
        return $this->tela('crm/leads/form');
    }

    public function view($id)
    {
        if ($negado = $this->semPermissao('01')) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/crm/leads/view.js';
        $this->context['id'] = (int) $id;
        return $this->tela('crm/leads/form');
    }

    /** Primeira das permissões da importação que falta (191.10 Importar Leads, 191.14 Importar Leads por Arquivo) ou null. */
    public static function faltaImportar(): ?string
    {
        foreach (['191.10', '191.14'] as $codigo) {
            if (!has_permission($codigo)) {
                return $codigo;
            }
        }
        return null;
    }

    /** Importação de leads por planilha (191.10 + 191.14). */
    public function importar()
    {
        if ($falta = self::faltaImportar()) {
            return $this->semPermissao(substr($falta, 4));
        }
        $this->scripts_m[] = '/dist/js/crm/leads/importar.js';
        $this->context['pagetitle'] = 'Importar leads';
        return $this->tela('crm/leads/importar');
    }

    /**
     * POST crm/leads/importar/ler — lê a planilha (XLSX, XLS ou CSV, até 10 MB) e devolve o cabeçalho e as linhas; a
     * API confere e grava (POST /crm_lead/importacao/previa e /crm_lead/importacao).
     */
    public function lerPlanilha()
    {
        if ($falta = self::faltaImportar()) {
            return $this->response->setStatusCode(403)->setJSON(['message' => aviso_permissao($falta)]);
        }
        $lida = (new LeitorPlanilha())->ler($this->request->getFile('arquivo'), 40, 20000);
        if (isset($lida['erro'])) {
            return $this->response->setStatusCode(422)->setJSON(['message' => $lida['erro']]);
        }
        // Tira as colunas vazias do fim (o leitor lê um número fixo de colunas)
        $usadas = 0;
        foreach ($lida['cabecalho'] as $i => $titulo) {
            if ($titulo !== '') {
                $usadas = $i + 1;
            }
        }
        foreach ($lida['linhas'] as $linha) {
            for ($i = count($linha) - 1; $i >= $usadas; $i--) {
                if ($linha[$i] !== null && $linha[$i] !== '') {
                    $usadas = $i + 1;
                    break;
                }
            }
        }
        $lida['cabecalho'] = array_slice($lida['cabecalho'], 0, $usadas);
        $lida['linhas'] = array_map(fn ($l) => array_map(fn ($v) => $v === null ? '' : (is_float($v) && floor($v) == $v ? number_format($v, 0, '', '') : (string) $v), array_slice($l, 0, $usadas)), $lida['linhas']);
        return $this->response->setJSON($lida);
    }

    /**
     * Exporta com os filtros e a ordem da listagem (191.17).
     * GET crm/leads/exportar/{csv|xlsx|pdf}?texto=&evento=&midia=&estrategia=&fase=&situacao=&probabilidade=&vendedor=
     *     &operador=&captador=&responsaveis_modo=&data_campo=&data_de=&data_ate=&convertido=&vencidos=&sem_tarefas=
     *     &duplicado=&ids=&avancado=&avancado_texto=&colunas=&ordem=&direcao= (e os nomes escolhidos: evento_texto...).
     * XLSX e CSV seguem as colunas e a ordem da grid do usuário; o PDF mantém o layout do relatório.
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao('17')) {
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
        @set_time_limit(300);
        $resposta = $this->curl->request('GET', 'crm_lead/', ['http_errors' => false, 'timeout' => 180, 'query' => $query]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 403) {
            session()->setFlashdata('error_permissao', aviso_permissao('191.17'));
            return redirect()->to(base_url(self::ROTA));
        }
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'crm-leads-' . date('Ymd-Hi');
        $descricao = $this->descreverFiltros($filtros, $get('avancado_texto'));
        $titulo = 'Leads do CRM';

        if ($formato === 'pdf') {
            [$cols, $linhas] = $this->linhasDoPdf($dados->data);
            return $exportacao->pdf($arquivo, $titulo, $cols, $linhas, $descricao, 'landscape');
        }

        if ($colunas !== '') {
            $texto = fn($rotulo, $campo) => [[$rotulo, fn($r) => trim((string) ($r->$campo ?? '')), false]];
            $linhas = $exportacao->linhasDasColunas('crm_leads', explode(',', $colunas), $dados->data, $colunasTexto, [
                'codigo' => fn($c) => [['Código', fn($r) => (int) $r->codigo, false]],
                'lead' => fn($c) => [['Lead', fn($r) => trim((string) ($r->nome ?? '')), false], ['E-mail', fn($r) => trim((string) ($r->email ?? '')), false]],
                'fase' => fn($c) => $texto($c->rotulo, 'fase'),
                'situacao' => fn($c) => $texto($c->rotulo, 'situacao'),
                'probabilidade' => fn($c) => [[$c->rotulo, fn($r) => self::probabilidade($r->probabilidade ?? ''), false]],
                'convertido' => fn($c) => [[$c->rotulo, fn($r) => !empty($r->convertido) && $r->convertido !== 'N' ? 'Sim' : 'Não', false]],
                'vencimento' => fn($c) => [[$c->rotulo, fn($r) => self::data($r->vencimento ?? null), false]],
                'retorno' => fn($c) => [[$c->rotulo, fn($r) => self::dataHora($r->proximo_retorno ?? null), false]],
            ]);
            if ($linhas) {
                return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, $colunasTexto, 'C2');
            }
        }

        [$cols, $linhasPdf] = $this->linhasDoPdf($dados->data, true);
        $linhas = array_merge([array_column($cols, 'titulo')], $linhasPdf);
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, [], 'C2');
    }

    /**
     * Relatório de leads (Relatório de Leads v.03 do desktop, u_relLeadsCRM.pas; 191.17): os leads dos filtros e da
     * ordem da listagem (até 3.000), tipo detalhado (com notas, histórico, tarefas, compromissos e indicações escolhidos) ou simples
     * (só a lista), agrupados por situação, evento, estratégia ou responsável, com a quantidade de cada grupo.
     */
    public function relatorio()
    {
        if ($negado = $this->semPermissao('17')) {
            return $negado;
        }
        $get = fn($n) => trim((string) $this->request->getGet($n));
        $filtros = $this->filtrosDaTela();
        $detalhado = $get('tipo') !== 'simples';
        $exibir = [];
        foreach (array_keys(self::BLOCOS) as $bloco) {
            $exibir[$bloco] = $detalhado && $get($bloco) === '1';
        }
        $agrupar = array_key_exists($get('agrupar'), self::GRUPOS) ? $get('agrupar') : '';
        $ordem = preg_match('/^[a-z_]+$/', $get('ordem')) ? $get('ordem') : '';
        $direcao = $get('direcao') === 'asc' ? 'asc' : 'desc';

        $query = array_filter($filtros, fn($v) => $v !== '') + array_map(fn($v) => $v ? '1' : '0', $exibir);
        if ($ordem !== '') {
            $query['ordem'] = json_encode([['campo' => $ordem, 'ordem' => $direcao]]);
        }
        @set_time_limit(300);
        $resposta = $this->curl->request('GET', 'crm_lead/relatorio', ['http_errors' => false, 'timeout' => 180, 'query' => $query]);
        $dados = json_decode((string) $resposta->getBody());
        $codigo = $resposta->getStatusCode();
        if ($codigo === 403) {
            session()->setFlashdata('error_permissao', aviso_permissao('191.17'));
            return redirect()->to(base_url(self::ROTA));
        }
        if ($codigo === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtros inválidos.'));
        }
        if ($codigo !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar o relatório agora. Tente novamente.');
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

        $descricao = $this->descreverFiltros($filtros, $get('avancado_texto'));
        $descricao .= ' · ' . ($detalhado ? 'Detalhado' : 'Simples');
        $opcoes = array_keys(array_filter($exibir));
        if ($opcoes) {
            $descricao .= ', exibindo ' . implode(', ', array_map(fn($o) => self::BLOCOS[$o], $opcoes));
        }
        if ($agrupar !== '') {
            $descricao .= ' · Agrupado por ' . mb_strtolower(self::GRUPOS[$agrupar]);
        }

        $corpo = view('crm/leads/relatorio_pdf', [
            'grupos' => $grupos,
            'agrupar' => $agrupar,
            'rotuloGrupo' => self::GRUPOS[$agrupar] ?? '',
            'exibir' => $exibir,
            'quantidade' => count($registros),
            'f' => [
                'data' => \Closure::fromCallable([self::class, 'data']),
                'dataHora' => \Closure::fromCallable([self::class, 'dataHora']),
                'probabilidade' => \Closure::fromCallable([self::class, 'probabilidade']),
                'cor' => \Closure::fromCallable([self::class, 'hex']),
            ],
        ]);
        $exportacao = new Exportacao($this->curl);
        return $exportacao->pdf('crm-relatorio-leads-' . date('Ymd-Hi'), 'Relatório de leads', [], [], $descricao, 'landscape', [
            'corpo' => $corpo,
            'total' => count($registros),
            'estilos' => self::ESTILOS_RELATORIO,
        ]);
    }

    /** Agrupamentos do relatório (os do desktop; "Status" do desktop é a situação do lead). */
    private const GRUPOS = [
        'situacao' => 'Situação', 'evento' => 'Evento', 'estrategia' => 'Estratégia',
        'captador' => 'Captador', 'operador' => 'Operador', 'vendedor' => 'Vendedor',
    ];

    /** Blocos do relatório detalhado (Exibir do desktop; compromissos da Agenda desde a etapa 5). */
    private const BLOCOS = ['notas' => 'notas', 'historico' => 'histórico de situação', 'tarefas' => 'tarefas', 'compromissos' => 'compromissos', 'indicacoes' => 'indicações'];

    private const ESTILOS_RELATORIO = '
        .grupo { margin: 10px 0 4px; padding: 4px 6px; background: #e6ebf1; border-left: 3px solid #3d5170; font-weight: bold; font-size: 9pt; }
        .subtotal td { font-weight: bold; background: #eef2f6 !important; border-top: 1px solid #9aa5b1; }
        .itens td { background: #fff !important; padding: 2px 6px 6px 18px; border-bottom: 1px solid #dde2e8; }
        table.sub { width: 100%; border-collapse: collapse; margin-top: 2px; }
        table.sub th { background: #f3f6fa; color: #374151; font-size: 6.5pt; text-transform: uppercase; text-align: left; padding: 2px 4px; }
        table.sub td { padding: 2px 4px; border-bottom: 1px dotted #dde2e8; font-size: 7pt; background: #fff !important; vertical-align: top; }
        .rotulo-itens { font-size: 7pt; font-weight: bold; color: #3d5170; margin-top: 3px; }
        .selo { white-space: nowrap; font-size: 6.5pt; }
        .geral { margin-top: 10px; text-align: right; font-size: 9pt; font-weight: bold; }
    ';

    /** Nome do grupo do lead no relatório agrupado. */
    private static function nomeDoGrupo(string $agrupar, $r): string
    {
        $nome = trim((string) ($r->$agrupar ?? ''));
        return $nome !== '' ? $nome : 'Sem ' . mb_strtolower(self::GRUPOS[$agrupar]);
    }

    /** Filtros da listagem vindos da URL (exportação), já validados. */
    private function filtrosDaTela(): array
    {
        $get = fn($n) => trim((string) $this->request->getGet($n));
        $numero = fn($n) => ctype_digit($get($n)) ? $get($n) : '';
        $data = fn($n) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $get($n)) ? $get($n) : '';
        $sn = fn($n) => in_array($get($n), ['S', 'N'], true) ? $get($n) : '';
        $filtros = [
            'texto' => $get('texto'),
            'evento' => $numero('evento'),
            'midia' => $numero('midia'),
            'estrategia' => $numero('estrategia'),
            'fase' => $numero('fase'),
            'situacao' => $numero('situacao'),
            'probabilidade' => in_array($get('probabilidade'), ['QUENTE', 'MEDIA', 'FRIA'], true) ? $get('probabilidade') : '',
            'vendedor' => $numero('vendedor'),
            'operador' => $numero('operador'),
            'captador' => $numero('captador'),
            'responsaveis_modo' => in_array($get('responsaveis_modo'), ['todos', 'qualquer'], true) ? $get('responsaveis_modo') : '',
            'data_campo' => in_array($get('data_campo'), ['cadastro', 'vencimento', 'atribuicao', 'retorno'], true) ? $get('data_campo') : '',
            'data_de' => $data('data_de'),
            'data_ate' => $data('data_ate'),
            'convertido' => $sn('convertido'),
            'vencidos' => $sn('vencidos'),
            'sem_tarefas' => $get('sem_tarefas') === '1' ? '1' : '',
            'duplicado' => $sn('duplicado'),
            'ids' => preg_match('/^\d+(,\d+)*$/', $get('ids')) ? $get('ids') : '',
            'avancado' => $get('avancado'),
        ];
        if ($filtros['data_de'] === '' && $filtros['data_ate'] === '') {
            $filtros['data_campo'] = '';
        }
        if ($filtros['vendedor'] === '' && $filtros['operador'] === '' && $filtros['captador'] === '') {
            $filtros['responsaveis_modo'] = '';
        }
        return $filtros;
    }

    /** Colunas e linhas do relatório em PDF (e da planilha sem colunas escolhidas). */
    private function linhasDoPdf(array $registros, bool $planilha = false): array
    {
        $cols = [
            ['titulo' => 'Cód.', 'largura' => '5%', 'classe' => 'num'],
            ['titulo' => 'Lead', 'largura' => '22%'],
            ['titulo' => 'Telefone', 'largura' => '10%'],
            ['titulo' => 'Evento / mídia', 'largura' => '13%'],
            ['titulo' => 'Estratégia / fase', 'largura' => '15%'],
            ['titulo' => 'Situação', 'largura' => '9%'],
            ['titulo' => 'Prob.', 'largura' => '5%'],
            ['titulo' => 'Vendedor', 'largura' => '10%'],
            ['titulo' => 'Vencimento', 'largura' => '6%'],
            ['titulo' => 'Convertido', 'largura' => '5%'],
        ];
        $linhas = array_map(function ($r) use ($planilha) {
            $nome = trim((string) ($r->nome ?? ''));
            $email = trim((string) ($r->email ?? ''));
            $evento = trim((string) ($r->evento ?? ''));
            $midia = trim((string) ($r->midia ?? ''));
            $estrategia = trim((string) ($r->estrategia ?? ''));
            $fase = trim((string) ($r->fase ?? ''));
            $situacao = trim((string) ($r->situacao ?? ''));
            return [
                (int) $r->codigo,
                $planilha ? trim($nome . ' — ' . $email, ' —') : ['texto' => $nome, 'sub' => $email],
                trim((string) ($r->telefone ?? '')),
                $planilha ? trim($evento . ' / ' . $midia, ' /') : ['texto' => $evento ?: '—', 'sub' => $midia],
                $planilha ? trim($estrategia . ' / ' . $fase, ' /') : ['texto' => $fase ?: '—', 'sub' => $estrategia],
                $planilha || $situacao === '' ? $situacao : ['texto' => $situacao, 'cor' => self::hex($r->situacao_cor ?? null)],
                self::probabilidade($r->probabilidade ?? ''),
                trim((string) ($r->vendedor ?? '')),
                self::data($r->vencimento ?? null),
                !empty($r->convertido) && $r->convertido !== 'N' ? 'Sim' : 'Não',
            ];
        }, $registros);
        return [$cols, $linhas];
    }

    private function descreverFiltros(array $f, string $avancadoTexto): string
    {
        $nome = fn($campo) => trim((string) $this->request->getGet($campo . '_texto')) ?: $f[$campo];
        $partes = [];
        foreach (['evento' => 'Evento', 'midia' => 'Mídia', 'estrategia' => 'Estratégia', 'fase' => 'Fase', 'situacao' => 'Situação'] as $campo => $rotulo) {
            if ($f[$campo] !== '') $partes[] = $rotulo . ': ' . $nome($campo);
        }
        if ($f['probabilidade'] !== '') $partes[] = 'Probabilidade: ' . self::probabilidade($f['probabilidade']);
        $pessoas = [];
        foreach (['vendedor' => 'vendedor', 'operador' => 'operador', 'captador' => 'captador'] as $campo => $rotulo) {
            if ($f[$campo] !== '') $pessoas[] = $rotulo . ' ' . $nome($campo);
        }
        if ($pessoas) {
            $partes[] = ucfirst(implode($f['responsaveis_modo'] === 'qualquer' ? ' ou ' : ' e ', $pessoas));
        }
        if ($f['data_campo'] !== '') {
            $rotulo = ['cadastro' => 'Cadastro', 'vencimento' => 'Vencimento', 'atribuicao' => 'Atribuição', 'retorno' => 'Retorno'][$f['data_campo']];
            $partes[] = $rotulo . ': ' . trim(($f['data_de'] ? 'de ' . self::data($f['data_de']) : '') . ' ' . ($f['data_ate'] ? 'até ' . self::data($f['data_ate']) : ''));
        }
        $sn = ['S' => 'sim', 'N' => 'não'];
        if ($f['convertido'] !== '') $partes[] = 'Convertidos: ' . $sn[$f['convertido']];
        if ($f['vencidos'] !== '') $partes[] = 'Vencidos: ' . $sn[$f['vencidos']];
        if ($f['duplicado'] !== '') $partes[] = 'Possíveis duplicados: ' . $sn[$f['duplicado']];
        if ($f['sem_tarefas'] !== '') $partes[] = 'Sem tarefas abertas';
        if ($f['ids'] !== '') $partes[] = 'Selecionados: ' . count(explode(',', $f['ids']));
        if ($f['texto'] !== '') $partes[] = 'Busca: "' . $f['texto'] . '"';
        if ($f['avancado'] !== '') $partes[] = 'Filtro avançado: ' . ($avancadoTexto !== '' ? $avancadoTexto : 'aplicado');
        return $partes ? implode(' · ', $partes) : 'Todos os leads';
    }

    private static function probabilidade(string $p): string
    {
        return ['QUENTE' => 'Quente', 'MEDIA' => 'Média', 'FRIA' => 'Fria'][strtoupper($p)] ?? '';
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

    private static function dataHora($data): string
    {
        if (!$data || substr((string) $data, 0, 4) <= '1900') return '';
        $hora = substr(str_replace('T', ' ', (string) $data), 11, 5);
        return self::data($data) . ($hora !== '' && $hora !== '00:00' ? ' ' . $hora : '');
    }

    private function tela(string $view)
    {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
