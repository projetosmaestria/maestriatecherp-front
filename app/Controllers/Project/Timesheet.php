<?php

namespace App\Controllers\Project;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Projetos > Horas: Apontamentos (todas as horas lançadas que o usuário pode ver, com aprovação, períodos e
 * exportação) e Minhas horas (semana da pessoa com o cronômetro). API /projeto_apontamento, tabelas do Maestria ERP
 * publico.projeto_apontamento, projeto_cronometro e projeto_periodo_fechado.
 * Decisões 4, 11, 12, 13 e 20: ../api/docs/projetos/gestao_projetos_decisoes.md.
 */
class Timesheet extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Cadastros > Colaboradores > Configurar Permissões > Gerenciamento de Projeto > Cadastro > 1046 - Apontamento de horas
    private const PERMISSAO_PROPRIAS = '1046.01';
    private const PERMISSAO_OUTROS = '1046.02';
    private const PERMISSAO_APROVAR = '1046.03';
    private const PERMISSAO_CUSTO = '1046.04';
    private const PERMISSAO_REABRIR = '1046.05';
    private const PERMISSAO_RELATORIOS = '1046.06';

    private const ORDENACOES = [
        'id', 'data', 'minutos', 'faturavel', 'situacao', 'origem', 'custo_hora', 'custo', 'nome_colaborador', 'nome_projeto',
        'nome_atividade', 'nome_tarefa', 'nome_aprovador', 'nome_lancado_por', 'data_cadastro',
    ];
    private const SITUACOES = ['L' => 'Lançado', 'A' => 'Aprovado', 'R' => 'Rejeitado'];
    private const ORIGENS = ['M' => 'Manual', 'C' => 'Cronômetro', 'S' => 'Semana', 'A' => 'Aplicativo'];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Horas',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    /** Consulta: lançar as próprias (1046.01) ou ver as de outros (1046.02, .03 ou .04). */
    private function podeConsultar(): bool
    {
        foreach ([self::PERMISSAO_PROPRIAS, self::PERMISSAO_OUTROS, self::PERMISSAO_APROVAR, self::PERMISSAO_CUSTO] as $codigo) {
            if (has_permission($codigo)) {
                return true;
            }
        }
        return false;
    }

    private function semPermissao(string $codigo, bool $consulta = false)
    {
        if ($consulta ? $this->podeConsultar() : has_permission($codigo)) {
            return null;
        }
        session()->setFlashdata('error_permissao', aviso_permissao($codigo));
        if (!$consulta && $this->podeConsultar()) {
            return redirect()->to(base_url('project/timesheet'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, '/timesheet') === false ? $anterior : base_url('modulos'));
    }

    private function permissoesTela(): void
    {
        $this->context['pode'] = [
            'proprias' => has_permission(self::PERMISSAO_PROPRIAS),
            'outros' => has_permission(self::PERMISSAO_OUTROS),
            'aprovar' => has_permission(self::PERMISSAO_APROVAR),
            'custo' => has_permission(self::PERMISSAO_CUSTO),
            'reabrir' => has_permission(self::PERMISSAO_REABRIR),
            'relatorios' => has_permission(self::PERMISSAO_RELATORIOS),
        ];
    }

    /** Projetos > Horas > Apontamentos */
    public function index()
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_PROPRIAS, true)) {
            return $negado;
        }
        $this->styles[] = '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css';
        $this->styles[] = '/plugins/select2/css/select2.min.css';
        $this->styles[] = '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css';
        $this->styles[] = '/dist/css/projeto_horas.css?' . @filemtime(FCPATH . 'dist/css/projeto_horas.css');
        array_unshift($this->scripts,
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
            '/plugins/datatables-checkboxes/js/dataTables.checkboxes.min.js',
            '/plugins/select2/js/select2.full.min.js',
            '/plugins/select2/js/i18n/pt-BR.js'
        );
        $this->scripts_m[] = '/dist/js/project/timesheet/index.js';
        $this->context['pagetitle'] = 'Apontamento de horas';
        $this->context['situacoes'] = self::SITUACOES;
        $this->permissoesTela();
        return $this->tela('project/timesheet/index');
    }

    /** Projetos > Horas > Minhas horas (semana e cronômetro) */
    public function semana()
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_PROPRIAS, true)) {
            return $negado;
        }
        $this->styles[] = '/dist/css/projeto_horas.css?' . @filemtime(FCPATH . 'dist/css/projeto_horas.css');
        $this->scripts_m[] = '/dist/js/project/timesheet/semana.js';
        $this->context['pagetitle'] = 'Minhas horas';
        $this->permissoesTela();
        return $this->tela('project/timesheet/semana');
    }

    /**
     * Exporta os apontamentos com os mesmos filtros, filtro avançado e ordem da listagem.
     * GET project/timesheet/exportar/{csv|xlsx|pdf}?texto=&inicio=&fim=&colaborador_id=&colaborador_nome=&projeto_id=&projeto_nome=
     *     &situacao=&faturavel=&minhas=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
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

        $g = fn($c) => trim((string) $this->request->getGet($c));
        $data = fn($v) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $v) ? $v : '';
        $inicio = $data($g('inicio'));
        $fim = $data($g('fim'));
        $situacao = preg_match('/^[LAR](,[LAR])*$/', $g('situacao')) ? $g('situacao') : '';
        $faturavel = in_array($g('faturavel'), ['S', 'N'], true) ? $g('faturavel') : '';
        $minhas = $g('minhas') === '1';
        $colaborador = (int) $g('colaborador_id');
        $projeto = (int) $g('projeto_id');
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) || in_array($g('ordem'), explode(',', $colunas), true) ? $g('ordem') : 'data';
        $direcao = $g('direcao') === 'asc' ? 'asc' : 'desc';

        $resposta = $this->curl->request('GET', 'projeto_apontamento/', [
            'http_errors' => false,
            'query' => array_merge(array_filter([
                'texto' => $g('texto'), 'inicio' => $inicio, 'fim' => $fim, 'situacao' => $situacao, 'faturavel' => $faturavel,
                'minhas' => $minhas ? '1' : '', 'colaborador_id' => $colaborador > 0 ? $colaborador : '', 'projeto_id' => $projeto > 0 ? $projeto : '',
                'avancado' => $g('avancado'), 'colunas' => $colunas,
            ], fn($v) => $v !== ''), [
                'offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação das horas agora. Volte e tente novamente.');
        }
        $verCusto = isset($dados->totais->custo);

        $partes = [];
        if ($inicio !== '' || $fim !== '') {
            $partes[] = 'Período: ' . ($inicio !== '' ? self::data($inicio) : '...') . ' a ' . ($fim !== '' ? self::data($fim) : '...');
        }
        if ($minhas) {
            $partes[] = 'Só as minhas horas';
        }
        if ($colaborador > 0) {
            $partes[] = 'Colaborador: ' . ($g('colaborador_nome') !== '' ? $g('colaborador_nome') : $colaborador);
        }
        if ($projeto > 0) {
            $partes[] = 'Projeto: ' . ($g('projeto_nome') !== '' ? $g('projeto_nome') : $projeto);
        }
        $partes[] = $situacao !== '' ? implode(', ', array_map(fn($s) => self::SITUACOES[$s], explode(',', $situacao))) : 'Todas as situações';
        if ($faturavel !== '') {
            $partes[] = $faturavel === 'S' ? 'Faturáveis' : 'Não faturáveis';
        }
        if ($g('texto') !== '') {
            $partes[] = 'Busca: "' . $g('texto') . '"';
        }
        if ($g('avancado') !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($g('avancado_texto') !== '' ? $g('avancado_texto') : 'sim', 0, 400, '…');
        }
        $totais = $dados->totais ?? null;
        if ($totais) {
            $partes[] = 'Total: ' . self::horas($totais->minutos ?? 0) . ' (aprovadas ' . self::horas($totais->aprovados ?? 0) . ', faturáveis ' . self::horas($totais->faturaveis ?? 0) . ')'
                . ($verCusto ? ' · Custo: R$ ' . number_format((float) $totais->custo, 2, ',', '.') : '');
        }
        $descricaoFiltros = implode(' · ', $partes);
        $exportacao = new Exportacao($this->curl);
        $arquivo = 'horas-projetos-' . date('Ymd-Hi');
        $onde = fn($r) => trim(implode(' › ', array_filter([trim((string) ($r->nome_projeto ?? '')), trim((string) ($r->nome_atividade ?? '')), trim((string) ($r->nome_tarefa ?? ''))])));
        $horario = fn($r) => !empty($r->inicio) ? $r->inicio . ' às ' . $r->fim : '';
        $decimal = fn($r) => round(((int) $r->minutos) / 60, 2);
        $moeda = fn($v) => $v === null || $v === '' ? '' : (float) $v;

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Data', 'largura' => '8%'],
                ['titulo' => 'Colaborador', 'largura' => '15%'],
                ['titulo' => 'Projeto › atividade › tarefa', 'largura' => '27%'],
                ['titulo' => 'O que foi feito', 'largura' => $verCusto ? '22%' : '32%'],
                ['titulo' => 'Horas', 'largura' => '8%', 'classe' => 'num'],
                ['titulo' => 'Situação', 'largura' => '10%'],
            ];
            if ($verCusto) {
                $colunasPdf[] = ['titulo' => 'Custo', 'largura' => '10%', 'classe' => 'num'];
            }
            $linhas = array_map(fn($r) => array_merge([
                self::data($r->data), trim((string) ($r->nome_colaborador ?? '')), $onde($r),
                trim((string) ($r->descricao ?? '')) . ($horario($r) ? ' (' . $horario($r) . ')' : ''),
                self::horas($r->minutos), (self::SITUACOES[$r->situacao] ?? '') . (($r->faturavel ?? 'S') === 'N' ? ' · não fat.' : ''),
            ], $verCusto ? [isset($r->custo) && $r->custo !== null ? number_format((float) $r->custo, 2, ',', '.') : '—'] : []), $dados->data);
            return $exportacao->pdf($arquivo, 'Apontamento de horas', $colunasPdf, $linhas, $descricaoFiltros, 'landscape');
        }

        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('projeto_apontamentos', explode(',', $colunas), $dados->data, $colunasTexto, [
                'colaborador' => fn($c) => [['Colaborador', fn($r) => trim((string) ($r->nome_colaborador ?? '')), false]],
                'onde' => fn($c) => [['Projeto', fn($r) => trim((string) ($r->nome_projeto ?? '')), false], ['Atividade', fn($r) => trim((string) ($r->nome_atividade ?? '')), false], ['Tarefa', fn($r) => trim((string) ($r->nome_tarefa ?? '')), false]],
                'horas' => fn($c) => [['Horas', $decimal, false], ['Horário', $horario, true]],
                'situacao' => fn($c) => [['Situação', fn($r) => self::SITUACOES[$r->situacao] ?? '', false]],
                'origem' => fn($c) => [['Origem', fn($r) => self::ORIGENS[$r->origem] ?? '', false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Horas', $linhas, $descricaoFiltros, $colunasTexto, 'B2');
            }
        }

        $linhas = [array_merge(['Código', 'Data', 'Colaborador', 'Projeto', 'Atividade', 'Tarefa', 'O que foi feito', 'Início', 'Fim', 'Horas',
            'Faturável', 'Situação', 'Motivo da rejeição', 'Origem', 'Lançado por'], $verCusto ? ['Custo/hora', 'Custo'] : [])];
        foreach ($dados->data as $r) {
            $linhas[] = array_merge([
                $r->id, self::data($r->data), trim((string) ($r->nome_colaborador ?? '')), trim((string) ($r->nome_projeto ?? '')),
                trim((string) ($r->nome_atividade ?? '')), trim((string) ($r->nome_tarefa ?? '')), trim((string) ($r->descricao ?? '')),
                (string) ($r->inicio ?? ''), (string) ($r->fim ?? ''), $decimal($r), ($r->faturavel ?? 'S') === 'N' ? 'Não' : 'Sim',
                self::SITUACOES[$r->situacao] ?? '', (string) ($r->motivo_rejeicao ?? ''), self::ORIGENS[$r->origem] ?? '', trim((string) ($r->nome_lancado_por ?? '')),
            ], $verCusto ? [$moeda($r->custo_hora ?? null), $moeda($r->custo ?? null)] : []);
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Horas', $linhas, $descricaoFiltros, [], 'C2');
    }

    private static function data($data): string
    {
        return $data && substr((string) $data, 0, 4) > '1900' ? date('d/m/Y', strtotime(substr((string) $data, 0, 10))) : '';
    }

    /** 90 → "1h30" */
    private static function horas($minutos): string
    {
        $m = (int) $minutos;
        return intdiv($m, 60) . 'h' . ($m % 60 ? str_pad((string) ($m % 60), 2, '0', STR_PAD_LEFT) : '');
    }

    private function tela(string $view)
    {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
