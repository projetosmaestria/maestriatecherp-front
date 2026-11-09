<?php

namespace App\Controllers\Financial;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Financeiro > Cadastros > Alçadas de aprovação (1021): níveis, regras, aprovadores, substitutos e motivos de
 * reprovação da aprovação de contas a pagar, e a simulação da cadeia. Monta a página e a exportação; a listagem,
 * a gravação, a simulação e a sincronização são feitas pelo JS na API (/alcadas), que confere as permissões de novo.
 */
class Approval_levels extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Cadastros > Colaboradores > Configurar Permissões > Financeiro > Cadastros > 1021 - Alçadas de aprovação
    private const PERMISSAO_CONSULTAR = '1021.01';
    private const PERMISSAO_NOVO = '1021.02';
    private const PERMISSAO_ALTERAR = '1021.03';
    private const PERMISSAO_EXCLUIR = '1021.04';
    private const PERMISSAO_RELATORIOS = '1021.05';

    private const ABAS = [
        'niveis' => 'Níveis de alçada',
        'regras' => 'Regras de alçada',
        'aprovadores' => 'Aprovadores',
        'substitutos' => 'Substitutos',
        'motivos' => 'Motivos de reprovação',
    ];
    private const SITUACOES_SUBSTITUTO = ['abertos' => 'Em vigor ou futuros', 'cancelados' => 'Cancelados'];

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];

        $this->context = [
            'pagetitle' => "Alçadas de aprovação",
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];

        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    public function index() {
        if ($negado = sem_permissao(self::PERMISSAO_CONSULTAR, 'financial/home')) {
            return $negado;
        }
        $this->styles[] = '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css';
        array_unshift($this->scripts,
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
            '/plugins/datatables-checkboxes/js/dataTables.checkboxes.min.js'
        );
        $this->scripts_m[] = '/dist/js/financial/approval_levels/index.js';
        $this->context['abas'] = self::ABAS;
        $this->context['pode_sincronizar'] = has_permission(self::PERMISSAO_ALTERAR);
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('financial/approval_levels/index', $this->context);
    }

    /**
     * Exporta o cadastro da aba com os filtros da tela (ou só os registros selecionados).
     * GET financial/approval_levels/exportar/{csv|xlsx|pdf}?aba=&texto=&ativo=&situacao=&ids=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        $aba = (string) $this->request->getGet('aba');
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true) || !isset(self::ABAS[$aba])) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = sem_permissao(self::PERMISSAO_RELATORIOS, 'financial/approval_levels')) {
            return $negado;
        }

        $ativo = (string) $this->request->getGet('ativo');
        $situacao = (string) $this->request->getGet('situacao');
        $filtros = [
            'texto' => trim((string) $this->request->getGet('texto')),
            'ativo' => $aba !== 'substitutos' && in_array($ativo, ['S', 'N'], true) ? $ativo : '',
            'situacao' => $aba === 'substitutos' && isset(self::SITUACOES_SUBSTITUTO[$situacao]) ? $situacao : '',
        ];
        $ids = array_values(array_filter(array_map('intval', explode(',', (string) $this->request->getGet('ids')))));

        $resposta = $this->curl->request('GET', 'alcadas/' . $aba, [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_filter(['texto' => $filtros['texto'], 'ativo' => $filtros['ativo']], fn($v) => $v !== ''),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 403) {
            session()->setFlashdata('error_permissao', aviso_permissao(self::PERMISSAO_CONSULTAR));
            return redirect()->to(base_url('financial/approval_levels'));
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação das alçadas de aprovação agora. Volte e tente novamente.');
        }

        $hoje = date('Y-m-d');
        $registros = array_values(array_filter($dados->data, function ($r) use ($ids, $filtros, $hoje) {
            if ($ids && !in_array((int) $r->id, $ids, true)) {
                return false;
            }
            if ($filtros['situacao'] === 'abertos') {
                return ($r->cancelado ?? 'N') !== 'S' && (string) ($r->fim ?? '') >= $hoje;
            }
            if ($filtros['situacao'] === 'cancelados') {
                return ($r->cancelado ?? 'N') === 'S';
            }
            return true;
        }));

        [$cabecalho, $mapa, $larguras] = $this->layout($aba);
        $linhas = array_map($mapa, $registros);
        $titulo = 'Alçadas de aprovação - ' . self::ABAS[$aba];
        $arquivo = 'alcadas-' . $aba . '-' . date('Ymd-Hi');
        $descricao = $this->descreverFiltros($aba, $filtros, count($ids));
        $exportacao = new Exportacao($this->curl);

        if ($formato === 'pdf') {
            $colunas = array_map(fn($t, $l) => ['titulo' => $t, 'largura' => $l], $cabecalho, $larguras);
            return $exportacao->pdf($arquivo, $titulo, $colunas, $linhas, $descricao, count($cabecalho) > 6 ? 'landscape' : 'portrait');
        }
        array_unshift($linhas, $cabecalho);
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao);
    }

    /** Cabeçalho, conversão de cada registro e larguras do PDF de cada aba. */
    private function layout(string $aba): array
    {
        $todos = fn($id, $nome, $vazio) => (int) $id ? trim($id . ' - ' . ($nome ?? '')) : $vazio;
        $sn = fn($v, $sim = 'Sim', $nao = 'Não') => $v === 'S' ? $sim : $nao;
        $ativo = fn($v) => $v === 'N' ? 'Inativo' : 'Ativo';

        switch ($aba) {
            case 'niveis':
                return [
                    ['Sigla', 'Nome', 'Ordem', 'Valor a partir de', 'Valor até', 'Prazo (horas)', 'Aprovadores', 'Situação'],
                    fn($r) => [$r->codigo, $r->nome, (int) $r->ordem, self::moeda($r->valor_min),
                        (float) $r->valor_max > 0 ? self::moeda($r->valor_max) : 'Sem teto', (int) $r->horas_sla, (int) ($r->qtd_aprovadores ?? 0), $ativo($r->ativo)],
                    ['8%', '24%', '8%', '14%', '14%', '10%', '11%', '11%'],
                ];
            case 'regras':
                return [
                    ['Descrição', 'Empresa', 'Plano financeiro', 'Centro de custo', 'Projeto (obra)', 'Nível mínimo', 'Escalonamento', 'Situação'],
                    fn($r) => [$r->descricao, $todos($r->filial, $r->filial_nome, 'Todas'), $todos($r->plano_id, $r->plano_nome, 'Todos'),
                        $todos($r->centro_custo_id, $r->centro_custo_nome, 'Todos'), $todos($r->projeto_id, $r->projeto_nome, 'Todos'),
                        (int) $r->nivel_minimo_id ? ($r->nivel_minimo ?? $r->nivel_minimo_id) : 'Pelo valor',
                        (int) $r->escalona ? '+' . (int) $r->escalona . ' nível(is)' : 'Não', $ativo($r->ativo)],
                    ['20%', '12%', '14%', '12%', '12%', '10%', '10%', '10%'],
                ];
            case 'aprovadores':
                return [
                    ['Usuário', 'Nível', 'Alçada', 'Empresa', 'Centro de custo', 'Projeto (obra)', 'Vigência', 'Situação'],
                    fn($r) => [$todos($r->usuario_id, $r->usuario_nome, ''), $r->nivel ?? $r->nivel_id, $sn($r->plena, 'Plena', 'Compartilhada'),
                        $todos($r->filial, $r->filial_nome, 'Todas'), $todos($r->centro_custo_id, $r->centro_custo_nome, 'Todos'),
                        $todos($r->projeto_id, $r->projeto_nome, 'Todos'),
                        self::data($r->vigencia_ini) . ($r->vigencia_fim ? ' a ' . self::data($r->vigencia_fim) : ' em diante'),
                        $r->ativo === 'N' ? 'Inativo' : ($r->vigente === 'S' ? 'Vigente' : 'Fora da vigência')],
                    ['18%', '7%', '11%', '13%', '13%', '13%', '15%', '10%'],
                ];
            case 'substitutos':
                return [
                    ['Aprovador afastado', 'Substituto', 'Início', 'Fim', 'Motivo', 'Situação'],
                    fn($r) => [$todos($r->titular_id, $r->titular_nome, ''), $todos($r->substituto_id, $r->substituto_nome, ''),
                        self::data($r->inicio), self::data($r->fim), (string) ($r->motivo ?? ''),
                        $r->cancelado === 'S' ? 'Cancelado' : ($r->vigente === 'S' ? 'Vigente' : ((string) $r->inicio > date('Y-m-d') ? 'Programado' : 'Encerrado'))],
                    ['20%', '20%', '11%', '11%', '26%', '12%'],
                ];
            default:
                return [
                    ['Descrição', 'Ordem', 'Situação'],
                    fn($r) => [$r->descricao, (int) $r->ordem, $ativo($r->ativo)],
                    ['64%', '16%', '20%'],
                ];
        }
    }

    private function descreverFiltros(string $aba, array $filtros, int $selecionados): string
    {
        $partes = [self::ABAS[$aba]];
        if ($selecionados) {
            $partes[] = $selecionados . ' selecionado(s)';
        }
        if ($aba === 'substitutos') {
            $partes[] = self::SITUACOES_SUBSTITUTO[$filtros['situacao']] ?? 'Todos';
        } else {
            $partes[] = ['S' => 'Ativos', 'N' => 'Inativos'][$filtros['ativo']] ?? 'Ativos e inativos';
        }
        if ($filtros['texto'] !== '') {
            $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        }
        return implode(' · ', $partes);
    }

    private static function moeda($v): string
    {
        return 'R$ ' . number_format((float) $v, 2, ',', '.');
    }

    private static function data($data): string
    {
        return $data && strtotime($data) > 0 && substr($data, 0, 4) !== '0000' ? date('d/m/Y', strtotime(substr($data, 0, 10))) : '';
    }
}
