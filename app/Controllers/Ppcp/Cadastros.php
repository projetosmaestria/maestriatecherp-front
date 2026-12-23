<?php

namespace App\Controllers\Ppcp;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * PPCP > Cadastros auxiliares: células de trabalho, máquinas, recursos, ferramentas, conjuntos, motivos de perda,
 * operadores e horários de trabalho. Uma tela de listagem e um formulário (create/edit/view) comuns, configurados por CADASTROS; os campos
 * de cada formulário ficam em app/Views/ppcp/cadastros/campos/<cadastro>.php e o comportamento da tela em
 * public/dist/js/ppcp/cadastros/ (definicoes.js). API: controllers/ppcp/cadastros (um recurso por cadastro).
 *
 * Rotas: ppcp/cadastros/<cadastro>, .../create, .../edit/:id, .../view/:id e .../exportar/{csv|xlsx|pdf}.
 */
class Cadastros extends BaseController
{
    protected $curl;

    // Permissões: Cadastros > Colaboradores > Permissões de Acesso > Aba PPCP > Cadastro > <item>
    // (427 a 431 no desktop: .01 Visualizar, .02 Inserir, .03 Alterar, .04 Excluir, .06 Relatórios;
    //  1008, 1009 e 1037 do Maestria ERP: .01 Consultar, .02 Novo, .03 Alterar, .04 Excluir, .05 Relatórios)
    // Opcionais: 'ajuda' (slug do post próprio; sem ele, o post comum AJUDA com a âncora) e 'avisos' (data-aviso-<ação>
    // na .tela para os itens do menu Mais ações: ação => código da permissão)
    public const CADASTROS = [
        'celulas' => [
            'titulo' => 'Células de trabalho', 'singular' => 'célula de trabalho', 'novo' => 'Nova célula', 'artigo' => 'a',
            'api' => 'celula_trabalho', 'tela' => 'ppcp_celulas', 'tabela' => 'celulas_trab', 'item' => '431', 'relatorios' => '06',
            'icone' => 'fa-th-large', 'busca' => 'Nome ou código', 'ordem' => 'nome', 'ancora' => 'celulas-de-trabalho',
            'filtros' => ['tipo' => ['Tipo', ['' => 'Todos', 'I' => 'Interna', 'E' => 'Externa (terceirizada)']], 'ativo' => ['Situação', ['S' => 'Ativas', 'N' => 'Inativas', '' => 'Todas']]],
            'pdf' => [['Cód.', 'codigo', '7%', 'num'], ['Célula', 'nome', '33%'], ['Tipo', 'tipo_texto', '16%'], ['Horário de trabalho', 'nome_calendario', '18%'],
                ['Tempo', 'tempo_celula', '8%'], ['Máquinas', 'qtd_maquinas', '9%', 'num'], ['Etapas', 'qtd_etapas', '9%', 'num'], ['Situação', 'ativo', '9%', 'situacao']],
            'remover' => 'Células usadas em etapas de roteiro, em ordens de produção, em máquinas ou por colaboradores não podem ser removidas; nesse caso, inative o cadastro.',
        ],
        'maquinas' => [
            'titulo' => 'Máquinas', 'singular' => 'máquina', 'novo' => 'Nova máquina', 'artigo' => 'a',
            'api' => 'maquina', 'tela' => 'ppcp_maquinas', 'tabela' => 'maquinas', 'item' => '427', 'relatorios' => '06',
            'icone' => 'fa-cogs', 'busca' => 'Descrição, célula ou código', 'ordem' => 'descricao', 'ancora' => 'maquinas',
            'filtros' => [
                'celula' => ['Célula de trabalho', ['' => 'Todas'], 'celulas'],
                'exige_ferramenta' => ['Exige ferramenta', ['' => 'Todas', 'S' => 'Sim', 'N' => 'Não']],
                'ativo' => ['Situação', ['S' => 'Ativas', 'N' => 'Inativas', '' => 'Todas']],
            ],
            'pdf' => [['Cód.', 'codigo', '7%', 'num'], ['Máquina', 'descricao', '33%'], ['Célula de trabalho', 'nome_celula', '22%'], ['Operadores', 'n_operadores', '10%', 'num'],
                ['Exige ferram.', 'exige_ferramenta', '10%', 'sn'], ['Ferramentas', 'qtd_ferramentas', '9%', 'num'], ['Recursos', 'qtd_recursos', '9%', 'num'], ['Situação', 'ativo', '9%', 'situacao']],
            'remover' => 'Máquinas usadas em recursos ou em paradas de máquina não podem ser removidas; nesse caso, inative o cadastro. As ferramentas e os conjuntos da máquina são removidos junto.',
        ],
        'recursos' => [
            'titulo' => 'Recursos', 'singular' => 'recurso', 'novo' => 'Novo recurso', 'artigo' => 'o',
            'api' => 'recurso', 'tela' => 'ppcp_recursos', 'tabela' => 'recursos', 'item' => '430', 'relatorios' => '06',
            'icone' => 'fa-user-cog', 'busca' => 'Nome, máquina, operador ou código', 'ordem' => 'nome', 'ancora' => 'recursos',
            'filtros' => ['tipo' => ['Tipo', ['' => 'Todos', 'M' => 'Máquina', 'O' => 'Operador']], 'ativo' => ['Situação', ['S' => 'Ativos', 'N' => 'Inativos', '' => 'Todos']]],
            'pdf' => [['Cód.', 'codigo', '7%', 'num'], ['Recurso', 'nome', '30%'], ['Tipo', 'tipo_texto', '11%'], ['Máquina ou operador', 'nome_tipo', '25%'],
                ['Horário de trabalho', 'nome_calendario', '17%'], ['Etapas', 'qtd_etapas', '10%', 'num'], ['Situação', 'ativo', '9%', 'situacao']],
            'remover' => 'Recursos usados em etapas de roteiro, em ordens de produção ou em paradas de máquina não podem ser removidos; nesse caso, inative o cadastro.',
        ],
        'ferramentas' => [
            'titulo' => 'Ferramentas', 'singular' => 'ferramenta', 'novo' => 'Nova ferramenta', 'artigo' => 'a',
            'api' => 'ferramenta', 'tela' => 'ppcp_ferramentas', 'tabela' => 'ferramentas', 'item' => '428', 'relatorios' => '06',
            'icone' => 'fa-tools', 'busca' => 'Produto, códigos ou referências', 'ordem' => 'descricao_produto', 'ancora' => 'ferramentas',
            'filtros' => ['tipo_vida' => ['Vida útil em', ['' => 'Todas', 'Minutos' => 'Minutos', 'Horas' => 'Horas', 'Dias' => 'Dias', 'Meses' => 'Meses', 'Anos' => 'Anos']], 'ativo' => ['Situação', ['S' => 'Ativas', 'N' => 'Inativas', '' => 'Todas']]],
            'pdf' => [['Cód.', 'codigo', '7%', 'num'], ['Ferramenta (produto)', 'descricao_produto', '33%'], ['Referência', 'referencia', '13%'], ['Qtde.', 'quantidade', '8%', 'num'],
                ['Vida útil', 'vida', '12%'], ['Aquisição', 'dt_aquisicao', '11%', 'data'], ['Custo/hora', 'custo_hora', '12%', 'moeda'], ['Situação', 'ativo', '9%', 'situacao']],
            'remover' => 'Ferramentas usadas em etapas de roteiro, em ordens de produção, em máquinas ou em conjuntos não podem ser removidas; nesse caso, inative o cadastro.',
        ],
        'conjuntos' => [
            'titulo' => 'Conjuntos', 'singular' => 'conjunto', 'novo' => 'Novo conjunto', 'artigo' => 'o',
            'api' => 'conjunto', 'tela' => 'ppcp_conjuntos', 'tabela' => 'conjunto', 'item' => '429', 'relatorios' => '06',
            'icone' => 'fa-toolbox', 'busca' => 'Descrição, referência, gabarito ou código', 'ordem' => 'descricao', 'ancora' => 'conjuntos',
            'filtros' => ['ativo' => ['Situação', ['S' => 'Ativos', 'N' => 'Inativos', '' => 'Todos']]],
            'pdf' => [['Cód.', 'codigo', '7%', 'num'], ['Conjunto', 'descricao', '33%'], ['Referência', 'ref_conjunto', '15%'], ['Gabarito de montagem', 'gabarito', '25%'],
                ['Ferramentas', 'qtd_itens', '10%', 'num'], ['Máquinas', 'qtd_maquinas', '10%', 'num'], ['Situação', 'ativo', '9%', 'situacao']],
            'remover' => 'Conjuntos usados em máquinas não podem ser removidos; nesse caso, inative o cadastro. As ferramentas do conjunto são removidas junto.',
        ],
        'motivos_perda' => [
            'titulo' => 'Motivos de perda', 'singular' => 'motivo de perda', 'novo' => 'Novo motivo', 'artigo' => 'o',
            'api' => 'motivo_perda', 'tela' => 'ppcp_motivos_perda', 'tabela' => 'motivo_perda', 'item' => '1008', 'relatorios' => '05',
            'icone' => 'fa-exclamation-triangle', 'busca' => 'Descrição ou código', 'ordem' => 'descricao', 'ancora' => 'motivos-de-perda',
            'filtros' => ['ativo' => ['Situação', ['S' => 'Ativos', 'N' => 'Inativos', '' => 'Todos']]],
            'pdf' => [['Cód.', 'codigo', '10%', 'num'], ['Motivo de perda', 'descricao', '70%'], ['Perdas apontadas', 'qtd_perdas', '15%', 'num'], ['Situação', 'ativo', '10%', 'situacao']],
            'remover' => 'Motivos usados em perdas já apontadas na produção não podem ser removidos; nesse caso, inative o cadastro.',
        ],
        'operadores' => [
            'titulo' => 'Operadores', 'singular' => 'operador', 'novo' => 'Novo operador', 'artigo' => 'o',
            'api' => 'operador', 'tela' => 'ppcp_operadores', 'tabela' => 'operadores', 'item' => '1009', 'relatorios' => '05',
            'icone' => 'fa-hard-hat', 'busca' => 'Descrição, colaborador ou código', 'ordem' => 'descricao', 'ancora' => 'operadores',
            'filtros' => ['ativo' => ['Situação', ['S' => 'Ativos', 'N' => 'Inativos', '' => 'Todos']]],
            'pdf' => [['Cód.', 'codigo', '8%', 'num'], ['Operador', 'descricao', '38%'], ['Colaborador', 'nome_colaborador', '30%'], ['Recursos', 'qtd_recursos', '12%', 'num'],
                ['Situação', 'ativo', '12%', 'situacao']],
            'remover' => 'Operadores usados em recursos não podem ser removidos; nesse caso, inative o cadastro.',
        ],
        'horarios' => [
            'titulo' => 'Horários de trabalho', 'singular' => 'horário de trabalho', 'novo' => 'Novo horário', 'artigo' => 'o',
            'api' => 'horario_trabalho', 'tela' => 'ppcp_horarios', 'tabela' => 'horario', 'item' => '1037', 'relatorios' => '05',
            'icone' => 'fa-business-time', 'busca' => 'Descrição ou código', 'ordem' => 'descricao', 'ancora' => 'horarios-de-trabalho',
            'ajuda' => 'saxweb-horarios-de-trabalho',
            'avisos' => ['novo' => '1037.02', 'celulas' => '431.01', 'recursos' => '430.01'],
            'filtros' => ['ativo' => ['Situação', ['S' => 'Ativos', 'N' => 'Inativos', '' => 'Todos']]],
            'pdf' => [['Cód.', 'codigo', '7%', 'num'], ['Horário de trabalho', 'descricao', '35%'], ['Horas/semana', 'minutos_semana', '12%', 'horas'],
                ['Dias trabalhados', 'dias_texto', '22%'], ['Células', 'qtd_celulas', '8%', 'num'], ['Recursos', 'qtd_recursos', '8%', 'num'], ['Situação', 'ativo', '8%', 'situacao']],
            'remover' => 'Horários usados por células de trabalho ou recursos não podem ser removidos; nesse caso, inative o cadastro. Os turnos dos dias da semana são removidos junto.',
        ],
    ];

    public const AJUDA = 'saxweb-cadastros-da-producao';

    public function __construct()
    {
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    private function cadastro(string $chave): array
    {
        if (!isset(self::CADASTROS[$chave])) {
            throw PageNotFoundException::forPageNotFound();
        }
        return ['chave' => $chave] + self::CADASTROS[$chave];
    }

    private static function permissao(array $c, string $funcao): string
    {
        return $c['item'] . '.' . $funcao;
    }

    // Sem a permissão: aviso e volta para a listagem (se puder consultar) ou para a tela anterior
    private function semPermissao(array $c, string $codigo)
    {
        if (has_permission($codigo)) {
            return null;
        }
        session()->setFlashdata('error_permissao', aviso_permissao($codigo));
        $lista = 'ppcp/cadastros/' . $c['chave'];
        if ($codigo !== self::permissao($c, '01') && has_permission(self::permissao($c, '01'))) {
            return redirect()->to(base_url($lista));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, $lista) === false ? $anterior : base_url('ppcp/home'));
    }

    public function index($chave)
    {
        $c = $this->cadastro((string) $chave);
        if ($negado = $this->semPermissao($c, self::permissao($c, '01'))) {
            return $negado;
        }
        $styles = [
            '/plugins/toastr/toastr.min.css',
            '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css',
            '/plugins/select2/css/select2.min.css',
            '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css',
        ];
        $scripts = [
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
            '/plugins/datatables-checkboxes/js/dataTables.checkboxes.min.js',
            '/plugins/select2/js/select2.full.min.js',
            '/plugins/select2/js/i18n/pt-BR.js',
            '/plugins/inputmask/jquery.inputmask.min.js',
            '/plugins/toastr/toastr.min.js',
        ];
        $c['filtros'] = $this->opcoesFiltros($c);
        return view('ppcp/cadastros/index', $this->contexto($c, $styles, $scripts, '/dist/js/ppcp/cadastros/index.js') + [
            'pode_excluir' => has_permission(self::permissao($c, '04')),
        ]);
    }

    public function create($chave)
    {
        return $this->formulario((string) $chave, 'create', '02');
    }

    public function edit($chave, $id)
    {
        return $this->formulario((string) $chave, 'edit', '03', (int) $id);
    }

    public function view($chave, $id)
    {
        return $this->formulario((string) $chave, 'view', '01', (int) $id);
    }

    private function formulario(string $chave, string $modo, string $funcao, ?int $id = null)
    {
        $c = $this->cadastro($chave);
        if ($negado = $this->semPermissao($c, self::permissao($c, $funcao))) {
            return $negado;
        }
        $contexto = $this->contexto($c, ['/plugins/toastr/toastr.min.css'], ['/plugins/inputmask/jquery.inputmask.min.js', '/plugins/toastr/toastr.min.js'], '/dist/js/ppcp/cadastros/form.js');
        $contexto['method'] = $modo;
        $contexto['modo'] = $modo;
        if ($id !== null) {
            $contexto['id'] = $id;
        }
        // "Duplicar" (menu Mais ações): o novo cadastro começa com os dados de outro registro
        $duplicar = (int) $this->request->getGet('duplicar');
        if ($modo === 'create' && $duplicar > 0) {
            $contexto['duplicar'] = $duplicar;
        }
        return view('ppcp/cadastros/form', $contexto);
    }

    private function contexto(array $c, array $styles, array $scripts, string $modulo): array
    {
        return [
            'pagetitle' => $c['titulo'],
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'cadastro' => $c,
            'styles' => $styles,
            'scripts' => $scripts,
            'scripts_m' => [$modulo],
        ];
    }

    // Filtros com opções vindas da API (ex.: células de trabalho do filtro de máquinas)
    private function opcoesFiltros(array $c): array
    {
        $filtros = $c['filtros'];
        foreach ($filtros as $campo => $f) {
            if (empty($f[2])) {
                continue;
            }
            $resposta = $this->curl->request('GET', $c['api'] . '/opcoes', ['http_errors' => false]);
            $dados = json_decode((string) $resposta->getBody(), true);
            foreach (($dados[$f[2]] ?? []) as $o) {
                $filtros[$campo][1][(string) $o['valor']] = $o['texto'];
            }
        }
        return $filtros;
    }

    /**
     * Exporta com os mesmos filtros e ordem da listagem: planilha e CSV com as colunas da grid do usuário, PDF com o
     * layout do relatório. GET ppcp/cadastros/<cadastro>/exportar/{csv|xlsx|pdf}?texto=&<filtros>=&avancado=&colunas=&ordem=&direcao=
     */
    public function exportar($chave, $formato = 'xlsx')
    {
        $c = $this->cadastro((string) $chave);
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao($c, self::permissao($c, $c['relatorios']))) {
            return $negado;
        }

        $g = fn($campo) => trim((string) $this->request->getGet($campo));
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = preg_match('/^[a-z_]+$/', $g('ordem')) ? $g('ordem') : $c['ordem'];
        $query = [
            'texto' => $g('texto'), 'offset' => 0, 'limit' => -1,
            'ordem' => json_encode([['campo' => $ordem, 'ordem' => $g('direcao') === 'desc' ? 'desc' : 'asc']]),
        ];
        $partes = [];
        foreach ($c['filtros'] as $campo => $f) {
            $valor = $g($campo);
            if ($campo === 'ativo' && $this->request->getGet('ativo') === null) {
                $valor = 'S';
            }
            $query[$campo] = $valor;
            $opcoes = $campo === 'celula' ? $this->opcoesFiltros($c)[$campo][1] : $f[1];
            if ($valor !== '' && isset($opcoes[$valor])) {
                $partes[] = $f[0] . ': ' . $opcoes[$valor];
            } elseif ($campo === 'ativo' && $valor === '') {
                $partes[] = 'Ativos e inativos';
            }
        }
        if ($g('avancado') !== '') {
            $query['avancado'] = $g('avancado');
        }
        if ($colunas !== '') {
            $query['colunas'] = $colunas;
        }
        if ($g('texto') !== '') {
            $partes[] = 'Busca: "' . $g('texto') . '"';
        }
        if ($g('avancado') !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($g('avancado_texto') !== '' ? $g('avancado_texto') : 'sim', 0, 400, '…');
        }
        $descricaoFiltros = $partes ? implode(' · ', $partes) : 'Todos os registros';

        $resposta = $this->curl->request('GET', $c['api'] . '/', ['http_errors' => false, 'query' => $query]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação de ' . mb_strtolower($c['titulo']) . ' agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'ppcp-' . str_replace('_', '-', $c['chave']) . '-' . date('Ymd-Hi');
        $vida = fn($r) => (float) ($r->vida_util ?? 0) > 0 ? number_format((float) $r->vida_util, 2, ',', '.') . ' ' . mb_strtolower((string) ($r->tipo_vida ?? '')) : '';

        if ($formato === 'pdf') {
            $cabecalho = [];
            foreach ($c['pdf'] as $col) {
                $cabecalho[] = ['titulo' => $col[0], 'largura' => $col[2]] + (in_array($col[3] ?? '', ['num', 'moeda', 'horas'], true) ? ['classe' => 'num'] : []);
            }
            $linhas = array_map(function ($r) use ($c, $vida) {
                return array_map(function ($col) use ($r, $vida) {
                    $valor = $col[1] === 'vida' ? $vida($r) : ($r->{$col[1]} ?? '');
                    switch ($col[3] ?? '') {
                        case 'sn':
                            return $valor === 'S' ? 'Sim' : 'Não';
                        case 'situacao':
                            return $valor === 'N' ? 'Inativo' : 'Ativo';
                        case 'data':
                            return $valor ? date('d/m/Y', strtotime((string) $valor)) : '';
                        case 'moeda':
                            return number_format((float) $valor, 2, ',', '.');
                        case 'horas':
                            return self::horas($valor);
                        case 'num':
                            return is_numeric($valor) ? number_format((float) $valor, 0, ',', '.') : $valor;
                        default:
                            return trim((string) $valor);
                    }
                }, $c['pdf']);
            }, $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de ' . mb_strtolower($c['titulo']), $cabecalho, $linhas, $descricaoFiltros);
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid (sem escolha: as padrão)
        $chaves = $colunas !== '' ? explode(',', $colunas) : $this->colunasPadrao($c['tela']);
        $linhas = $exportacao->linhasDasColunas($c['tela'], $chaves, $dados->data, $colunasTexto, [
            'titulo' => fn($col) => [[$col->rotulo, fn($r) => trim((string) ($r->{$col->dado} ?? '')), false]],
            'vida'   => fn($col) => [['Vida útil', fn($r) => (float) ($r->vida_util ?? 0), false], ['Unidade da vida útil', fn($r) => (string) ($r->tipo_vida ?? ''), false]],
            'horas'  => fn($col) => [[$col->rotulo . ' (HH:MM)', fn($r) => self::horas($r->{$col->dado} ?? 0), true]],
        ]);
        if (!$linhas) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível carregar as colunas da listagem agora. Volte e tente novamente.');
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, mb_substr($c['titulo'], 0, 31), $linhas, $descricaoFiltros, $colunasTexto, 'C2');
    }

    // Minutos -> 'HH:MM' (horas por semana/dia dos horários de trabalho)
    private static function horas($minutos): string
    {
        $m = (int) $minutos;
        return sprintf('%02d:%02d', intdiv($m, 60), $m % 60);
    }

    private function colunasPadrao(string $tela): array
    {
        $resposta = $this->curl->request('GET', 'grid_preferencia/' . $tela, ['http_errors' => false]);
        $dados = json_decode((string) $resposta->getBody());
        return $dados->escolhidas ?? $dados->padrao ?? [];
    }
}
