<?php

namespace App\Controllers\Project;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Projetos > Horas > Capacidade da equipe: jornada semanal de cada colaborador (horas de segunda a domingo e a empresa
 * cujos feriados valem para ele) e as ausências (folga, atestado, treinamento, outro). Quem não tem jornada usa a
 * jornada padrão (Parâmetros do sistema > Projetos). É a capacidade usada na visão Equipe do cronograma dos projetos.
 * API /colaborador_jornada, tabelas do Maestria ERP publico.colaborador_jornada e publico.colaborador_ausencia.
 * Decisões 12 e 13: ../api/docs/projetos/gestao_projetos_decisoes.md.
 */
class Capacity extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Cadastros > Colaboradores > Configurar Permissões > Gerenciamento de Projeto > Cadastro > 1047 - Custo e capacidade da equipe
    private const PERMISSAO_CONSULTAR = '1047.01';
    private const PERMISSAO_ALTERAR = '1047.02';
    private const ORDENACOES = ['id', 'nome_colaborador', 'horas_semana', 'nome_empresa', 'ausencias_futuras', 'data_cadastro'];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Capacidade da equipe',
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
            return redirect()->to(base_url('project/capacity'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, '/capacity') === false ? $anterior : base_url('modulos'));
    }

    public function index()
    {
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
        $this->scripts_m[] = '/dist/js/project/capacity/index.js';
        $this->context['pode_alterar'] = has_permission(self::PERMISSAO_ALTERAR);
        return $this->tela('project/capacity/index');
    }

    public function create()
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/project/capacity/create.js';
        $this->context['pagetitle'] = 'Nova jornada';
        $this->context['colaborador'] = max(0, (int) $this->request->getGet('colaborador'));
        return $this->tela('project/capacity/form');
    }

    public function edit($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/project/capacity/edit.js';
        $this->context['id'] = $id;
        return $this->tela('project/capacity/form');
    }

    public function view($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/project/capacity/view.js';
        $this->context['id'] = $id;
        return $this->tela('project/capacity/form');
    }

    /**
     * Exporta com os filtros, o filtro avançado e a ordem da listagem.
     * GET project/capacity/exportar/{csv|xlsx|pdf}?texto=&ativos=&ausentes=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $ativos = $g('ativos') === '1' ? '1' : '';
        $ausentes = $g('ausentes') === 'S' ? 'S' : '';
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) || in_array($g('ordem'), explode(',', $colunas), true) ? $g('ordem') : 'nome_colaborador';
        $direcao = $g('direcao') === 'desc' ? 'desc' : 'asc';
        $resposta = $this->curl->request('GET', 'colaborador_jornada/', [
            'http_errors' => false,
            'query' => array_merge(array_filter(['texto' => $g('texto'), 'ativos' => $ativos, 'ausentes' => $ausentes, 'avancado' => $g('avancado'), 'colunas' => $colunas], fn($v) => $v !== ''), [
                'offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação agora. Volte e tente novamente.');
        }
        $partes = [$ativos ? 'Colaboradores ativos' : 'Todos os colaboradores'];
        if ($ausentes) {
            $partes[] = 'Só os ausentes hoje';
        }
        if ($g('texto') !== '') {
            $partes[] = 'Busca: "' . $g('texto') . '"';
        }
        if ($g('avancado') !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($g('avancado_texto') !== '' ? $g('avancado_texto') : 'sim', 0, 400, '…');
        }
        if (!empty($dados->jornada_padrao->resumo)) {
            $partes[] = 'Sem jornada cadastrada vale a padrão: ' . $dados->jornada_padrao->resumo;
        }
        $descricaoFiltros = implode(' · ', $partes);
        $exportacao = new Exportacao($this->curl);
        $arquivo = 'capacidade-equipe-' . date('Ymd-Hi');
        $empresa = fn($r) => trim((string) ($r->nome_empresa ?? '')) !== '' ? trim((string) $r->nome_empresa) : 'Todas as empresas';
        $ausencias = fn($r) => (int) ($r->ausencias_futuras ?? 0) . (($r->ausente_hoje ?? 'N') === 'S' ? ' (ausente hoje)' : '');

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Colaborador', 'largura' => '24%'],
                ['titulo' => 'Jornada', 'largura' => '22%'],
                ['titulo' => 'Horas/semana', 'largura' => '10%', 'classe' => 'num'],
                ['titulo' => 'Feriados de', 'largura' => '16%'],
                ['titulo' => 'Ausências marcadas', 'largura' => '10%', 'classe' => 'num'],
                ['titulo' => 'Observação', 'largura' => '18%'],
            ];
            $linhas = array_map(fn($r) => [
                trim((string) $r->nome_colaborador),
                (string) $r->resumo,
                self::horas($r->horas_semana),
                $empresa($r),
                $ausencias($r),
                (string) ($r->observacao ?? ''),
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Capacidade da equipe', $colunasPdf, $linhas, $descricaoFiltros);
        }
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('colaborador_jornada', explode(',', $colunas), $dados->data, $colunasTexto, [
                'colaborador' => fn($c) => [['Colaborador', fn($r) => trim((string) $r->nome_colaborador), false]],
                'jornada' => fn($c) => [['Jornada', fn($r) => (string) $r->resumo, false]],
                'ausencias' => fn($c) => [['Ausências marcadas', fn($r) => (int) ($r->ausencias_futuras ?? 0), false], ['Ausente hoje', fn($r) => ($r->ausente_hoje ?? 'N') === 'S' ? 'Sim' : 'Não', false]],
                'texto' => fn($c) => [[$c->rotulo, $c->coluna === 'empresa' ? $empresa : fn($r) => trim((string) ($r->{$c->dado} ?? '')), true]],
            ]);
            if ($linhas) {
                return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, 'Capacidade', $linhas, $descricaoFiltros, $colunasTexto, 'B2');
            }
        }
        $linhas = [['Código', 'Colaborador', 'Jornada', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom', 'Horas/semana', 'Feriados de', 'Ausências marcadas', 'Ausente hoje', 'Observação']];
        foreach ($dados->data as $r) {
            $dias = [];
            foreach ($r->dias ?? [] as $d) {
                $dias[] = round(((int) $d->minutos) / 60, 2);
            }
            $linhas[] = array_merge(
                [$r->id, trim((string) $r->nome_colaborador), (string) $r->resumo],
                array_pad($dias, 7, 0),
                [(float) $r->horas_semana, $empresa($r), (int) ($r->ausencias_futuras ?? 0), ($r->ausente_hoje ?? 'N') === 'S' ? 'Sim' : 'Não', (string) ($r->observacao ?? '')]
            );
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, 'Capacidade', $linhas, $descricaoFiltros, [], 'C2');
    }

    /** 40 → "40h"; 37.5 → "37h30". */
    private static function horas($valor): string
    {
        $minutos = (int) round(((float) $valor) * 60);
        if (!$minutos) {
            return '—';
        }
        $resto = $minutos % 60;
        return intdiv($minutos, 60) . 'h' . ($resto ? str_pad((string) $resto, 2, '0', STR_PAD_LEFT) : '');
    }

    private function tela(string $view)
    {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
