<?php

namespace App\Controllers\Project;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Projetos > Consultas > Resumo dos projetos: o TFRM_ConsultaResumoProjeto do desktop, calculado na hora (sem a tabela
 * projeto_resumo): uma linha por projeto com orçamentos/pedidos faturados e não faturados, vendas, a pagar/pago,
 * a receber/recebido e saldo, mais status, prazos, OPs e atividades. Dados de GET /projeto/resumo_projetos (1023.01;
 * cada bloco com a permissão da tela de origem, conferida na API, que também aplica as empresas liberadas).
 * Decisões em ../api/docs/projetos/tela_inicial_revisao.md.
 */
class ProjectsSummary extends BaseController
{
    // Cadastros > Colaboradores > Configurar Permissões > Financeiro > Cadastros > 1023 - Projetos (obras)
    private const PERMISSAO_CONSULTAR = '1023.01';
    private const PERMISSAO_RELATORIOS = '1023.05';

    // Ações da prévia e do "Mais ações" do projeto (as mesmas da listagem de Projetos), com a permissão da tela de destino
    private const AVISOS_ACOES = [
        'alterar' => '1023.03', 'pagar' => '115.01', 'receber' => '102.01', 'orcamentos' => '017.03', 'pedidos' => '019.03',
        'ops' => '424.01', 'atividades' => '1033.01', 'nova-atividade' => '1033.02', 'cronograma' => '1045.01',
    ];

    // Saúde do projeto (gestão de projetos, etapa 6), com o mesmo rótulo da tela
    private const SAUDE = [
        'atrasado' => 'Atrasado', 'atencao' => 'Atenção', 'no_prazo' => 'No prazo', 'sem_cronograma' => 'Sem cronograma', 'concluido' => 'Concluído',
    ];

    protected $curl;

    public function __construct()
    {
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
            return redirect()->to(base_url('project/projects_summary'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, '/projects_summary') === false ? $anterior : base_url('modulos'));
    }

    public function index()
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        return view('project/projects_summary/index', [
            'pagetitle' => 'Resumo dos projetos (portfólio)',
            'controller' => '\App\Controllers\Project\ProjectsSummary',
            'method' => 'index',
            'avisos_acoes' => self::AVISOS_ACOES,
            'styles' => [
                '/dist/css/projeto_saude.css?' . @filemtime(FCPATH . 'dist/css/projeto_saude.css'),
                '/plugins/toastr/toastr.min.css',
                '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css',
                // Filtro avançado: escolha de campos e valores com busca (select2)
                '/plugins/select2/css/select2.min.css',
                '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css',
            ],
            'scripts' => [
                '/plugins/datatables/jquery.dataTables.min.js',
                '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
                '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
                '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
                '/plugins/datatables-checkboxes/js/dataTables.checkboxes.min.js',
                '/plugins/select2/js/select2.full.min.js',
                '/plugins/select2/js/i18n/pt-BR.js',
                '/plugins/toastr/toastr.min.js',
            ],
            'scripts_m' => ['/dist/js/project/projects_summary/index.js?' . @filemtime(FCPATH . 'dist/js/project/projects_summary/index.js')],
        ]);
    }

    /**
     * Exporta o resumo com os mesmos filtros, filtro avançado e ordem da grid (todos os projetos: limit=-1).
     * GET project/projects_summary/exportar/{csv|xlsx|pdf}?texto=&ativo=&empresa=&status=&responsavel=&meus=&saude=
     *     &cadastro_inicial=&cadastro_final=&avancado=&avancado_texto=&colunas=&ordem=&direcao=&descricao_filtros=
     * Planilha e CSV seguem as colunas escolhidas na grid; o PDF mantém o layout do relatório (paisagem, com os totais).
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
        $data = fn($c) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g($c)) ? $g($c) : '';
        $ativo = in_array($g('ativo'), ['S', 'N', 'todos'], true) ? $g('ativo') : 'S';
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = preg_match('/^[a-z_]+$/', $g('ordem')) ? $g('ordem') : 'codigo';
        $direcao = $g('direcao') === 'asc' ? 'asc' : 'desc';
        $consulta = array_filter([
            'texto' => $g('texto'),
            'ativo' => $ativo,
            'empresa' => ctype_digit($g('empresa')) ? $g('empresa') : '',
            'status' => preg_match('/^[0-9a-z,]+$/', $g('status')) ? $g('status') : '',
            'responsavel' => $g('responsavel') === 'eu' ? 'eu' : '',
            'meus' => $g('meus') === '1' ? '1' : '',
            'saude' => in_array($g('saude'), array_keys(self::SAUDE), true) ? $g('saude') : '',
            'cadastro_inicial' => $data('cadastro_inicial'),
            'cadastro_final' => $data('cadastro_final'),
            'avancado' => $g('avancado'),
            'colunas' => $colunas,
        ], fn($v) => $v !== '');

        $resposta = $this->curl->request('GET', 'projeto/resumo_projetos', [
            'http_errors' => false,
            'query' => array_merge($consulta, ['offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]])]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 404, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())
                ->setBody(strip_tags(str_replace('<br>', ' ', $dados->message ?? 'Filtro inválido.')) . ' Volte, ajuste os filtros e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação do resumo dos projetos agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'resumo-dos-projetos-' . date('Ymd-Hi');
        $partes = [];
        if ($g('descricao_filtros') !== '') {
            $partes[] = mb_strimwidth($g('descricao_filtros'), 0, 400, '…');
        }
        if ($g('avancado') !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($g('avancado_texto') !== '' ? $g('avancado_texto') : 'sim', 0, 400, '…');
        }
        $bloqueios = (array) ($dados->bloqueios ?? []);
        if ($bloqueios) {
            $nomes = ['pagar' => 'contas a pagar', 'receber' => 'contas a receber', 'vendas' => 'orçamentos e pedidos', 'ops' => 'ordens de produção', 'atividades' => 'atividades'];
            $partes[] = 'Sem permissão para ver: ' . implode(', ', array_map(fn($b) => $nomes[$b] ?? $b, array_keys($bloqueios)));
        }
        $descricaoFiltros = $partes ? implode(' · ', $partes) : 'Projetos ativos';

        if ($formato === 'pdf') {
            return $this->pdf($exportacao, $arquivo, $dados, $bloqueios, $descricaoFiltros);
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        $papel = fn($r) => ['responsavel' => 'Responsável', 'interessado' => 'Interessado', 'ambos' => 'Responsável e interessado'][$r->papel ?? ''] ?? '';
        $linhas = $exportacao->linhasDasColunas('resumo_projetos', $colunas !== '' ? explode(',', $colunas) : [], $dados->data, $colunasTexto, [
            'projeto' => fn($c) => [['Projeto', fn($r) => trim((string) ($r->descricao ?? '')), false]],
            'status' => fn($c) => [['Status', fn($r) => trim((string) ($r->status_nome ?? '')), false]],
            'papel' => fn($c) => [['Meu papel', $papel, false]],
            // Saúde: o rótulo, não o código
            // Percentuais (avanço físico e financeiro) como número
            'percentual' => fn($c) => [[$c->rotulo, fn($r) => ($r->{$c->dado} ?? null) === null || $r->{$c->dado} === '' ? '' : (float) $r->{$c->dado}, false]],
            'saude' => fn($c) => [[$c->rotulo, fn($r) => self::SAUDE[$r->saude ?? ''] ?? trim((string) ($r->{$c->dado} ?? '')), false]],
            'prazo' => fn($c) => [['Fim estimado', fn($r) => self::data($r->fim_estimado ?? null), false], ['Dias de atraso', fn($r) => ($r->atrasado ?? 'N') === 'S' ? (int) ($r->dias_atraso ?? 0) : '', false]],
        ]);
        if (!$linhas) {
            // Sem a escolha de colunas (ou sem o catálogo): as colunas do relatório
            $linhas = [['Código', 'Projeto', 'Status', 'Cliente', 'Responsável', 'Meu papel', 'Fim estimado', 'Dias de atraso', 'Pedidos faturados', 'Pedidos a faturar', 'Total vendido', 'A pagar', 'Pago', 'A receber', 'Recebido', 'Saldo']];
            $valor = fn($v) => $v === null ? '' : (float) $v;
            foreach ($dados->data as $r) {
                $linhas[] = [
                    $r->codigo, $r->descricao, $r->status_nome ?? '', $r->cliente_nome ?? '', $r->responsavel_nome ?? '', $papel($r), self::data($r->fim_estimado ?? null),
                    ($r->atrasado ?? 'N') === 'S' ? (int) $r->dias_atraso : '', $valor($r->pedidos_faturados), $valor($r->pedidos_nao_faturados), $valor($r->vendas_total),
                    $valor($r->a_pagar), $valor($r->pago), $valor($r->a_receber), $valor($r->recebido), $valor($r->saldo),
                ];
            }
            $colunasTexto = [];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Resumo dos projetos', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
    }

    /** Relatório em PDF (paisagem): as colunas do resumo do desktop, sem as dos blocos sem permissão, e a linha de totais. */
    private function pdf(Exportacao $exportacao, string $arquivo, $dados, array $bloqueios, string $descricaoFiltros)
    {
        $moeda = fn($v) => $v === null ? '' : number_format((float) $v, 2, ',', '.');
        $inteiro = fn($v) => $v === null ? '' : number_format((float) $v, 0, ',', '.');
        $livre = fn($bloco) => !array_key_exists($bloco, $bloqueios);
        // [título, largura, classe, valor da linha, valor do total, bloco(s)]
        $definicao = [
            ['Cód.', '5%', 'num', fn($r) => $r->codigo, fn($t) => '', []],
            ['Projeto', '19%', '', fn($r) => ['texto' => $r->descricao, 'sub' => trim((string) ($r->cliente_nome ?? ''))], fn($t) => 'Total (' . $inteiro($t->projetos ?? 0) . ' projetos)', []],
            ['Status', '9%', '', fn($r) => ($r->status_nome ?? '') !== '' ? ['texto' => $r->status_nome, 'cor' => self::cor($r->status_cor ?? null)] : 'Sem status', fn($t) => '', []],
            ['Responsável', '9%', '', fn($r) => (string) ($r->responsavel_nome ?? ''), fn($t) => '', []],
            ['Fim est.', '6%', '', fn($r) => self::data($r->fim_estimado ?? null) . (($r->atrasado ?? 'N') === 'S' ? ' (' . (int) $r->dias_atraso . 'd)' : ''), fn($t) => '', []],
            ['Ped. fat.', '5%', 'num', fn($r) => $inteiro($r->pedidos_faturados), fn($t) => $inteiro($t->pedidos_faturados ?? null), ['vendas']],
            ['Ped. a fat.', '5%', 'num', fn($r) => $inteiro($r->pedidos_nao_faturados), fn($t) => $inteiro($t->pedidos_nao_faturados ?? null), ['vendas']],
            ['Total vendido', '7%', 'num', fn($r) => $moeda($r->vendas_total), fn($t) => $moeda($t->vendas_total ?? null), ['vendas']],
            ['A pagar', '7%', 'num', fn($r) => $moeda($r->a_pagar), fn($t) => $moeda($t->a_pagar ?? null), ['pagar']],
            ['Pago', '7%', 'num', fn($r) => $moeda($r->pago), fn($t) => $moeda($t->pago ?? null), ['pagar']],
            ['A receber', '7%', 'num', fn($r) => $moeda($r->a_receber), fn($t) => $moeda($t->a_receber ?? null), ['receber']],
            ['Recebido', '7%', 'num', fn($r) => $moeda($r->recebido), fn($t) => $moeda($t->recebido ?? null), ['receber']],
            ['Saldo', '7%', 'num', fn($r) => $moeda($r->saldo), fn($t) => $moeda($t->saldo ?? null), ['pagar', 'receber']],
        ];
        // Saúde (etapa 6): entra quando a coluna foi escolhida na grid (a API só calcula as colunas pedidas)
        if (array_filter($dados->data, fn($r) => ($r->saude ?? null) !== null)) {
            $definicao[1][1] = '13%';
            array_splice($definicao, 3, 0, [['Saúde', '6%', '', fn($r) => self::SAUDE[$r->saude ?? ''] ?? '', fn($t) => '', []]]);
        }
        $definicao = array_values(array_filter($definicao, fn($d) => array_reduce($d[5], fn($ok, $b) => $ok && $livre($b), true)));
        $colunas = array_map(fn($d) => ['titulo' => $d[0], 'largura' => $d[1], 'classe' => $d[2]], $definicao);
        $linhas = array_map(fn($r) => array_map(fn($d) => ($d[3])($r), $definicao), $dados->data);
        if ($dados->data) {
            $linhas[] = array_map(fn($d) => ($d[4])($dados->totais ?? (object) []), $definicao);
        }
        return $exportacao->pdf($arquivo, 'Resumo dos projetos', $colunas, $linhas, $descricaoFiltros, 'landscape', ['total' => count($dados->data)]);
    }

    // Datas "0000-00-00" do desktop ficam em branco
    private static function data($data): string
    {
        return $data && substr((string) $data, 0, 4) > '1900' ? date('d/m/Y', strtotime(substr((string) $data, 0, 10))) : '';
    }

    // Cor do status gravada pelo desktop (TColor do Delphi, inteiro BGR) em #rrggbb
    private static function cor($cor): ?string
    {
        if ($cor === null || $cor === '') {
            return null;
        }
        $v = (int) $cor;
        return sprintf('#%02x%02x%02x', $v & 0xff, ($v >> 8) & 0xff, ($v >> 16) & 0xff);
    }
}
