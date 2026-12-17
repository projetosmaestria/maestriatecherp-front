<?php

namespace App\Controllers\Project;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use App\Libraries\LinkPublico;
use CodeIgniter\Exceptions\PageNotFoundException;
use PhpOffice\PhpSpreadsheet\Cell\DataType;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Style\Fill;

/**
 * Projetos > Consultas > Painel do projeto: um projeto por vez, com andamento (prazo, atividades, esforço, OPs),
 * resultado (receita, custo, margens, saldo, contas, vendas e comissões), gráficos das séries mensais e seções
 * detalhadas paginadas. Números de GET /projeto/:id/analise e GET /projeto/:id/analise/:secao (1023.01; cada bloco
 * com a permissão da tela de origem, conferida na API, que também aplica as empresas liberadas). Abre por busca ou
 * por ?projeto=ID (&inicio=&fim=&empresa=). Proposta e contrato em ../api/docs/projetos/painel_projeto_proposta.md.
 * Substitui a análise de projeto da tela inicial antiga. Exportação (menu Exportar, 1023.05): relatório do projeto em
 * PDF e planilha XLSX com o resumo e uma aba por seção (substitui o "Relatório de projetos" do desktop).
 */
class ProjectPanel extends BaseController
{
    // Cadastros > Colaboradores > Configurar Permissões > Financeiro > Cadastros > 1023 - Projetos (obras)
    private const PERMISSAO_CONSULTAR = '1023.01';
    private const PERMISSAO_RELATORIOS = '1023.05';

    // Seções que a exportação pode levar (GET /projeto/:id/analise/:secao com limit=-1), na ordem do relatório
    public const SECOES = [
        'recebimentos' => 'Recebimentos',
        'pagamentos' => 'Pagamentos',
        'orcamentos_pedidos' => 'Orçamentos e pedidos',
        'ops' => 'Ordens de produção',
        'atividades' => 'Atividades',
        'vendas_vendedor' => 'Vendas por vendedor',
        'equipe' => 'Equipe e interessados',
        'retrabalhos' => 'Retrabalhos e custos',
    ];

    // Ações do "Mais ações" do projeto (as mesmas da listagem de Projetos), com a permissão da tela de destino
    private const AVISOS_ACOES = [
        'alterar' => '1023.03', 'pagar' => '115.01', 'receber' => '102.01', 'orcamentos' => '017.03', 'pedidos' => '019.03',
        'ops' => '424.01', 'atividades' => '1033.01', 'nova-atividade' => '1033.02', 'cronograma' => '1045.01',
        // Card "Portal do cliente" (etapa 7a): gerar, enviar, renovar, revogar e responder
        'portal' => '1023.08',
    ];
    public const TIPOS_CUSTO = ['material' => 'Material', 'mao_obra' => 'Mão de obra', 'despesa' => 'Despesa'];
    private const PERMISSAO_PORTAL = '1023.08';

    // Saúde do projeto (decisão 3 da etapa 6), com o mesmo rótulo da tela
    private const SAUDE = [
        'atrasado' => 'Atrasado', 'atencao' => 'Atenção', 'no_prazo' => 'No prazo', 'sem_cronograma' => 'Sem cronograma', 'concluido' => 'Concluído',
    ];

    protected $curl;

    public function __construct()
    {
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    public function index()
    {
        if ($negado = sem_permissao(self::PERMISSAO_CONSULTAR, 'project/home')) {
            return $negado;
        }
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $data = fn($c) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g($c)) ? $g($c) : '';
        return view('project/project_panel/index', [
            'pagetitle' => 'Painel do projeto',
            'controller' => '\App\Controllers\Project\ProjectPanel',
            'method' => 'index',
            'avisos_acoes' => self::AVISOS_ACOES,
            'secoes_exportacao' => self::SECOES,
            // Abrir direto: ?projeto=ID com o período e a empresa opcionais (o JS confere de novo)
            'inicial' => [
                'projeto' => ctype_digit($g('projeto')) ? (int) $g('projeto') : null,
                'inicio' => $data('inicio'),
                'fim' => $data('fim'),
                'empresa' => ctype_digit($g('empresa')) ? $g('empresa') : '',
            ],
            'styles' => [
                '/dist/css/telas_iniciais.css?' . @filemtime(FCPATH . 'dist/css/telas_iniciais.css'),
                '/dist/css/projeto_saude.css?' . @filemtime(FCPATH . 'dist/css/projeto_saude.css'),
            ],
            'scripts' => [],
            'scripts_m' => ['/dist/js/project/project_panel/index.js?' . @filemtime(FCPATH . 'dist/js/project/project_panel/index.js')],
        ]);
    }

    /**
     * Exporta o painel do projeto: relatório em PDF (layout próprio no modelo includes/relatorio_pdf.php) ou planilha
     * XLSX (aba "Resumo" com os indicadores e uma aba por seção, com todos os registros).
     * GET project/project_panel/exportar/{pdf|xlsx}?projeto=ID&inicio=&fim=&empresa=&empresa_nome=&secoes=a,b,c
     * O período e a empresa filtram, como na tela, só "No período" e as seções; a faixa, o andamento e o resultado são
     * do projeto inteiro. Bloco ou seção sem a permissão da tela de origem sai como "sem permissão" com o caminho.
     * Acima de 1.000 linhas a tela agenda em segundo plano (Notificacoes::exportar), que chama este mesmo método.
     */
    public function exportar($formato = 'pdf')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['pdf', 'xlsx'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissaoExportar()) {
            return $negado;
        }

        $g = fn($c) => trim((string) $this->request->getGet($c));
        $data = fn($c) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g($c)) ? $g($c) : '';
        $projeto = ctype_digit($g('projeto')) ? (int) $g('projeto') : 0;
        if ($projeto <= 0) {
            return $this->response->setStatusCode(422)->setBody('Escolha o projeto no painel antes de exportar.');
        }
        $consulta = array_filter([
            'inicio' => $data('inicio') !== '' && $data('fim') !== '' ? $data('inicio') : '',
            'fim' => $data('inicio') !== '' && $data('fim') !== '' ? $data('fim') : '',
            'empresa' => ctype_digit($g('empresa')) ? $g('empresa') : '',
        ], fn($v) => $v !== '');
        $pedidas = $g('secoes') === '' ? array_keys(self::SECOES) : explode(',', $g('secoes'));
        $escolhidas = array_values(array_filter(array_keys(self::SECOES), fn($s) => in_array($s, $pedidas, true)));

        [$status, $analise] = $this->api('projeto/' . $projeto . '/analise', $consulta);
        if (in_array($status, [403, 404, 422], true)) {
            $texto = $status === 404 ? 'Projeto não encontrado, ou a empresa escolhida não está liberada para você.' : self::textoHtml($analise->mensagem ?? $analise->message ?? 'Filtro inválido.');
            return $this->response->setStatusCode($status)->setBody($texto . ' Volte ao painel, ajuste o projeto ou o período e exporte de novo.');
        }
        if ($status !== 200 || !isset($analise->projeto)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação do painel do projeto agora. Volte e tente novamente.');
        }

        // Seções com todos os registros (limit=-1); sem a permissão da tela de origem a API responde 403 com o caminho
        $secoes = [];
        foreach ($escolhidas as $chave) {
            [$st, $r] = $this->api('projeto/' . $projeto . '/analise/' . $chave, $chave === 'equipe' ? $consulta : array_merge($consulta, ['limit' => -1, 'offset' => 0]));
            if ($st === 403) {
                $secoes[$chave] = (object) ['bloqueado' => true, 'mensagem' => $r->mensagem ?? $r->message ?? 'Sem permissão.'];
            } elseif ($st !== 200 || !is_object($r)) {
                $secoes[$chave] = (object) ['erro' => true];
            } else {
                $secoes[$chave] = $r;
            }
        }

        // Horas por pessoa e por tarefa principal para a seção Andamento do relatório (sem as horas: a seção não sai)
        [$stHoras, $horas] = $this->api('projeto/' . $projeto . '/analise/horas', $consulta);
        $horas = $stHoras === 200 && is_object($horas) ? $horas
            : ($stHoras === 403 ? (object) ['bloqueado' => true, 'mensagem' => $horas->mensagem ?? $horas->message ?? 'Sem permissão.'] : null);
        $listas = self::listasAndamento($analise, $horas);

        $p = $analise->projeto;
        $partes = ['Projeto ' . $p->codigo . ' - ' . trim((string) ($p->descricao ?? ''))];
        $partes[] = isset($consulta['inicio'])
            ? 'Período ' . self::data($consulta['inicio']) . ' a ' . self::data($consulta['fim']) . ' (só "No período" e as seções)'
            : 'Projeto inteiro';
        $partes[] = isset($consulta['empresa'])
            ? 'Empresa ' . (mb_strimwidth($g('empresa_nome'), 0, 120, '…') ?: $consulta['empresa'])
            : 'Todas as empresas liberadas para você';
        $filtros = implode(' · ', $partes);

        $blocos = self::indicadores($analise);
        $exportacao = new Exportacao($this->curl);
        $arquivo = 'projeto-' . $p->codigo . '-' . date('Ymd-Hi');
        $linhas = array_sum(array_map(fn($s) => is_array($s->itens ?? null) ? count($s->itens) : 0, $secoes));

        if ($formato === 'pdf') {
            $corpo = view('project/project_panel/relatorio_pdf', [
                'a' => $analise, 'blocos' => $blocos, 'secoes' => $secoes, 'titulos' => self::SECOES,
                'previsto' => self::previstoRealizado($analise), 'avisos' => self::avisos($analise), 'listas' => $listas,
            ]);
            [$html, $estilos] = explode('<!--estilos-->', $corpo, 2) + [1 => ''];
            return $exportacao->pdf($arquivo, 'Relatório do projeto', [], [], $filtros, 'portrait', ['corpo' => $html, 'estilos' => $estilos, 'total' => $linhas]);
        }
        return $exportacao->planilha($arquivo, $this->planilha($analise, $blocos, $secoes, $filtros, $listas));
    }

    /** Sem 1023.05: o aviso com o caminho e volta ao painel (ou, sem 1023.01, à página anterior). */
    private function semPermissaoExportar()
    {
        if (has_permission(self::PERMISSAO_RELATORIOS)) {
            return null;
        }
        session()->setFlashdata('error_permissao', aviso_permissao(self::PERMISSAO_RELATORIOS));
        if (has_permission(self::PERMISSAO_CONSULTAR)) {
            return redirect()->to(base_url('project/project_panel'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, '/project_panel') === false ? $anterior : base_url('modulos'));
    }

    /**
     * Portal do cliente (etapa 7a): o que precisa do front — cifrar o código do link com o CNPJ (LinkPublico, contexto
     * "portal") e conferir o link antes de mandar à API. As demais ações do card (listar, renovar, revogar, registrar
     * envio, acessos, responder) o JS chama direto na API.
     * POST project/project_panel/portal/:projeto { acao: gerar | novo_codigo | whatsapp | email, ... }
     *   gerar        { nome, email, telefone, validade_dias, empresa } → POST /projeto/:id/portal/links
     *   novo_codigo  { link }                                          → POST /projeto/:id/portal/links/:link/novo_codigo
     *   whatsapp     { link_id, link, para }                           → POST .../whatsapp (MaestriaTech Chat; 409 sem_xkeychat sem ele)
     *   email        { link_id, link, para }                           → POST .../email (SMTP; 422 sem_smtp sem ele)
     * O código aparece só nesta resposta (url, mensagem pronta e whatsapp_url); o banco guarda o hash.
     */
    public function portal($projeto)
    {
        if (!has_permission(self::PERMISSAO_PORTAL)) {
            return $this->response->setStatusCode(403)->setJSON(['message' => aviso_permissao(self::PERMISSAO_PORTAL)]);
        }
        if (!LinkPublico::configurado() || strlen((string) getenv('LINK_PUBLICO_CHAVE_FRONT')) < 32) {
            return $this->response->setStatusCode(503)->setJSON([
                'message' => 'O link do portal do cliente ainda não está configurado nesta instalação (LINK_PUBLICO_CHAVE e LINK_PUBLICO_CHAVE_FRONT no .env do Maestria ERP e da API). Fale com o suporte.',
            ]);
        }
        $corpo = json_decode((string) $this->request->getBody(), true) ?: [];
        $acao = (string) ($corpo['acao'] ?? '');
        $projeto = (int) $projeto;
        $link = (int) ($corpo['link_id'] ?? $corpo['link'] ?? 0);
        $repassar = function (string $rota, array $json) {
            $resposta = $this->curl->request('POST', $rota, ['http_errors' => false, 'json' => (object) $json]);
            return [$resposta->getStatusCode(), json_decode((string) $resposta->getBody(), true) ?: []];
        };

        if ($acao === 'gerar' || $acao === 'novo_codigo') {
            [$status, $dados] = $acao === 'gerar'
                ? $repassar("projeto/{$projeto}/portal/links", [
                    'nome' => mb_substr((string) ($corpo['nome'] ?? ''), 0, 200),
                    'email' => mb_substr((string) ($corpo['email'] ?? ''), 0, 200),
                    'telefone' => mb_substr((string) ($corpo['telefone'] ?? ''), 0, 40),
                    'validade_dias' => $corpo['validade_dias'] ?? '',
                    'empresa' => (int) ($corpo['empresa'] ?? 0),
                ])
                : $repassar("projeto/{$projeto}/portal/links/{$link}/novo_codigo", []);
            if (!in_array($status, [200, 201], true) || empty($dados['link']['codigo'])) {
                return $this->response->setStatusCode($status >= 400 ? $status : 502)->setJSON(array_merge(['message' => 'Não foi possível gerar o link do portal.'], $dados));
            }
            $codigo = LinkPublico::cifrar(empresa_cnpj(), (string) $dados['link']['codigo'], null, LinkPublico::CONTEXTO_PORTAL);
            if ($codigo === null) {
                return $this->response->setStatusCode(500)->setJSON(['message' => 'Não foi possível montar o link (chave LINK_PUBLICO_CHAVE inválida).']);
            }
            $url = base_url('portal/' . $codigo);
            $mensagem = str_replace('{link}', $url, (string) ($dados['mensagem'] ?? ''));
            if (strpos((string) ($dados['mensagem'] ?? ''), '{link}') === false) {
                $mensagem = trim($mensagem) . "\n" . $url;
            }
            $whatsapp = (string) ($dados['whatsapp'] ?? '');
            unset($dados['link']);
            return $this->response->setStatusCode($status)->setJSON(array_merge($dados, [
                'url' => $url,
                'mensagem' => $mensagem,
                'whatsapp_url' => 'https://wa.me/' . $whatsapp . '?text=' . rawurlencode($mensagem),
            ]));
        }

        if ($acao === 'whatsapp' || $acao === 'email') {
            // Só um link deste portal, desta empresa
            $url = trim((string) ($corpo['link'] ?? ''));
            $prefixo = base_url('portal/');
            $decifrado = strpos($url, $prefixo) === 0 ? LinkPublico::decifrar(substr($url, strlen($prefixo)), null, LinkPublico::CONTEXTO_PORTAL) : null;
            if (!$decifrado || $decifrado['cnpj'] !== empresa_cnpj() || $link <= 0) {
                return $this->response->setStatusCode(422)->setJSON(['message' => 'Link inválido. Gere o código de novo.']);
            }
            [$status, $dados] = $repassar("projeto/{$projeto}/portal/links/{$link}/{$acao}", [
                'link' => $url,
                'para' => mb_substr((string) ($corpo['para'] ?? ''), 0, $acao === 'email' ? 600 : 20),
            ]);
            return $this->response->setStatusCode($status)->setJSON($dados ?: ['message' => $acao === 'email' ? 'Não foi possível enviar o e-mail.' : 'Não foi possível enviar pelo MaestriaTech Chat.']);
        }

        return $this->response->setStatusCode(422)->setJSON(['message' => 'Ação inválida.']);
    }

    private function api(string $rota, array $consulta): array
    {
        $resposta = $this->curl->request('GET', $rota, ['http_errors' => false, 'query' => $consulta]);
        return [$resposta->getStatusCode(), json_decode((string) $resposta->getBody())];
    }

    // ---------- Indicadores (os mesmos cartões da tela, para o PDF e para a aba "Resumo") ----------

    /**
     * Blocos de indicadores: [['titulo', 'sub', 'itens' => [['rotulo', 'valor' (texto), 'numero' (planilha), 'formato',
     * 'detalhes' => [...], 'bloqueio' => caminho|null, 'alerta' => bool], ...]], ...]
     */
    private static function indicadores($a): array
    {
        $bloq = fn($x) => is_object($x) && !empty($x->bloqueado);
        $item = fn(string $rotulo, $valor, ?float $numero, string $formato, array $detalhes = [], bool $alerta = false) => [
            'rotulo' => $rotulo, 'valor' => $valor, 'numero' => $numero, 'formato' => $formato,
            'detalhes' => array_values(array_filter($detalhes, fn($d) => $d !== null && $d !== '')), 'bloqueio' => null, 'alerta' => $alerta,
        ];
        $semPermissao = fn(string $rotulo, $x) => ['rotulo' => $rotulo, 'valor' => 'Sem permissão', 'numero' => null, 'formato' => 'texto',
            'detalhes' => [], 'bloqueio' => self::caminho($x->mensagem ?? ''), 'alerta' => false];
        // Parte do cartão que depende de um bloco sem permissão: só o código (o caminho completo vem no cartão do bloco)
        $parcial = fn($x, string $texto) => $bloq($x) ? $texto . ': sem permissão' . (!empty($x->permissao) ? ' (' . $x->permissao . ')' : '') : null;
        $num = fn($v) => $v === null ? null : (float) $v;

        // Andamento (projeto inteiro, posição de hoje)
        $an = $a->andamento ?? (object) [];
        $pz = $an->prazo ?? (object) [];
        $andamento = [];
        if (($pz->percentual ?? null) === null) {
            $andamento[] = $item('Prazo', 'Sem prazo', null, 'texto', ['sem início ou fim estimado no cadastro']);
        } else {
            $situacao = ['atrasado' => self::plural($pz->dias_atraso ?? 0, 'dia', 'dias') . ' de atraso', 'concluido' => 'concluído',
                'nao_iniciado' => 'não iniciado'][$pz->situacao ?? ''] ?? self::plural($pz->dias_restantes ?? 0, 'dia restante', 'dias restantes');
            $andamento[] = $item('Prazo decorrido', self::pct($pz->percentual), $num($pz->percentual), 'pct', [
                self::inteiro($pz->dias_decorridos ?? 0) . ' de ' . self::plural($pz->dias_previstos ?? 0, 'dia', 'dias'),
                $situacao, 'de ' . self::data($pz->inicio ?? null) . ' a ' . self::data($pz->fim ?? null),
            ], ($pz->situacao ?? '') === 'atrasado');
        }
        $at = $an->atividades ?? null;
        if ($bloq($at)) {
            $andamento[] = $semPermissao('Atividades', $at);
        } elseif (!$at || !(int) ($at->total ?? 0)) {
            $andamento[] = $item('Atividades', '0', 0.0, 'inteiro', ['nenhuma atividade cadastrada']);
        } else {
            $andamento[] = $item('Atividades concluídas', self::inteiro($at->concluidas) . ' de ' . self::inteiro($at->total), null, 'texto', [
                self::pct($at->percentual_concluido) . ' concluído',
                self::inteiro($at->em_andamento) . ' em andamento · ' . self::inteiro($at->nao_iniciadas) . ' não iniciada(s)',
                (int) ($at->vencidas ?? 0) ? self::plural($at->vencidas, 'vencida', 'vencidas') : null,
            ], (int) ($at->vencidas ?? 0) > 0);
        }
        // Avanço físico (pelas tarefas, ou pelas atividades sem tarefas) × prazo decorrido, e o financeiro (etapa 6)
        $av = $an->avanco ?? (object) [];
        $fin = $an->financeiro ?? null;
        $pelo = ['tarefas' => 'pelas tarefas', 'atividades' => 'pelas atividades'][$av->base ?? ''] ?? '';
        $linhaFin = ($av->financeiro ?? null) !== null
            ? 'financeiro ' . self::pct($av->financeiro) . ($fin && ($fin->custo_realizado ?? null) !== null ? ' (' . self::moeda($fin->custo_realizado) . ' de ' . self::moeda($fin->custo_estimado ?? null) . ')' : '')
            : ($fin && ($fin->custo_realizado ?? null) !== null ? 'custo realizado ' . self::moeda($fin->custo_realizado) . ' (sem custo estimado)' : null);
        $linhaMo = $fin && ($fin->mao_obra_realizada ?? null) !== null ? 'mão de obra ' . self::moeda($fin->mao_obra_realizada) . ' de ' . self::moeda($fin->mao_obra_prevista ?? null) : null;
        if (($av->fisico ?? null) === null && $bloq($at) && ($av->base ?? '') !== 'tarefas') {
            $andamento[] = $semPermissao('Avanço × tempo', $at);
        } elseif (($av->fisico ?? null) === null) {
            $andamento[] = $item('Avanço × tempo', '—', null, 'texto', ['sem tarefas nem atividades para medir o avanço', $linhaFin, $linhaMo]);
        } elseif (($av->tempo ?? null) === null) {
            $andamento[] = $item('Avanço físico', self::pct($av->fisico), (float) $av->fisico, 'pct', [trim($pelo . ' · sem prazo para comparar', ' ·'), $linhaFin, $linhaMo]);
        } else {
            $andamento[] = $item('Avanço × tempo', self::pct($av->fisico) . ' × ' . self::pct($av->tempo), null, 'texto', [
                !empty($av->abaixo_do_previsto) ? 'abaixo do previsto (' . self::numero(abs((float) ($av->diferenca ?? 0)), 1) . ' p.p.)' : 'no ritmo do prazo',
                trim('físico ' . $pelo) . ' × prazo decorrido', $linhaFin, $linhaMo,
            ], !empty($av->abaixo_do_previsto));
        }
        foreach (self::itensSaude($an) as $extra) {
            $andamento[] = $item(...$extra);
        }
        $e = $an->esforco ?? (object) [];
        if (!(float) ($e->estimado ?? 0) && !(float) ($e->real ?? 0)) {
            $andamento[] = $item('Esforço', '—', null, 'texto', ['sem esforço informado no cadastro']);
        } else {
            $andamento[] = $item('Esforço real', self::horas($e->real), $num($e->real), 'horas', [
                'estimado ' . self::horas($e->estimado) . (($e->percentual ?? null) === null ? '' : ' · ' . self::pct($e->percentual)),
                (float) ($e->diferenca ?? 0) > 0 ? self::horas($e->diferenca) . ' acima do estimado' : null,
            ], (float) ($e->diferenca ?? 0) > 0);
        }
        $ops = $an->ops ?? null;
        if ($bloq($ops)) {
            $andamento[] = $semPermissao('Ordens de produção', $ops);
        } else {
            $andamento[] = $item('OPs abertas', self::inteiro($ops->abertas ?? 0), (float) ($ops->abertas ?? 0), 'inteiro', [
                (int) ($ops->atrasadas ?? 0) ? self::plural($ops->atrasadas, 'atrasada', 'atrasadas') : null,
                self::inteiro($ops->encerradas ?? 0) . ' encerrada(s) · ' . self::inteiro($ops->total ?? 0) . ' no total',
            ], (int) ($ops->atrasadas ?? 0) > 0);
        }
        $af = $an->a_faturar ?? null;
        if ($bloq($af)) {
            $andamento[] = $semPermissao('A faturar', $af);
        } else {
            $andamento[] = $item('Pedidos a faturar', self::moeda($af->valor ?? 0), (float) ($af->valor ?? 0), 'moeda', [
                self::plural($af->quantidade ?? 0, 'pedido aprovado', 'pedidos aprovados'),
                self::plural($af->orcamentos_em_aberto ?? 0, 'orçamento', 'orçamentos') . ' em aberto · ' . self::moeda($af->valor_orcamentos_em_aberto ?? 0),
            ]);
        }

        // Resultado (projeto inteiro)
        $r = $a->resultado ?? (object) [];
        $origem = ['planejamento' => 'do planejamento do cadastro', 'faturamento_estimado' => 'do faturamento estimado do cadastro', 'atividades' => 'da soma das atividades'];
        $rec = $r->receita ?? (object) [];
        $est = $rec->estimada ?? (object) [];
        $resultado = [];
        $resultado[] = $item('Receita recebida', self::moeda($rec->recebida ?? null), $num($rec->recebida ?? null), 'moeda', [
            'estimada ' . self::moeda($est->valor ?? null) . (!empty($est->origem) ? ' (' . ($origem[$est->origem] ?? $est->origem) . ')' : '')
                . (($rec->percentual_recebido ?? null) === null ? '' : ' · ' . self::pct($rec->percentual_recebido) . ' recebido'),
            $bloq($r->vendas ?? null) ? null : 'vendida ' . self::moeda($rec->vendida ?? null) . ' · faturada ' . self::moeda($rec->faturada ?? null),
            $bloq($r->receber ?? null) ? null : 'a receber ' . self::moeda($rec->a_receber ?? null),
            $parcial($r->receber ?? null, 'recebido e a receber'), $parcial($r->vendas ?? null, 'vendido e faturado'),
        ]);
        $cu = $r->custo ?? (object) [];
        $cest = $cu->estimado ?? (object) [];
        $resultado[] = $item('Custo pago', self::moeda($cu->pago ?? null), $num($cu->pago ?? null), 'moeda', [
            'estimado ' . self::moeda($cest->valor ?? null) . (!empty($cest->origem) ? ' (' . ($origem[$cest->origem] ?? $cest->origem) . ')' : '')
                . (($cu->percentual_consumido ?? null) === null ? '' : ' · ' . self::pct($cu->percentual_consumido) . ' consumido'),
            ($bloq($r->pagar ?? null) ? '' : 'a pagar ' . self::moeda($cu->a_pagar ?? null)) . ((float) ($cu->informado ?? 0) ? ' · informado no cadastro ' . self::moeda($cu->informado) : ''),
            (float) ($cu->estouro ?? 0) > 0 ? self::moeda($cu->estouro) . ' acima do estimado' : null,
            $parcial($r->pagar ?? null, 'pago e a pagar'),
        ], (float) ($cu->estouro ?? 0) > 0);
        $margens = ['prevista' => ['Margem prevista', 'receita estimada − custo estimado'], 'realizada' => ['Margem realizada', 'recebido − pago'],
            'projetada' => ['Margem projetada', '(recebido + a receber) − (pago + a pagar)']];
        foreach ($margens as $chave => [$rotulo, $conta]) {
            $m = $r->margem->$chave ?? (object) [];
            $resultado[] = ($m->valor ?? null) === null
                ? $item($rotulo, '—', null, 'texto', [trim((string) ($m->motivo ?? '')), $conta])
                : $item($rotulo, self::moeda($m->valor), (float) $m->valor, 'moeda', [
                    ($m->percentual ?? null) === null ? null : self::pct($m->percentual) . ($chave === 'prevista' ? ' sobre a receita estimada' : ($chave === 'realizada' ? ' sobre o recebido' : ' sobre a receita projetada')),
                    $conta,
                ], (float) $m->valor < 0);
        }
        if (($r->saldo ?? null) === null) {
            $resultado[] = $semPermissao('Saldo (recebido − pago)', $bloq($r->pagar ?? null) ? $r->pagar : ($r->receber ?? null));
        } else {
            $resultado[] = $item('Saldo (recebido − pago)', self::moeda($r->saldo), (float) $r->saldo, 'moeda', ['tudo o que já foi recebido menos o que já foi pago'], (float) $r->saldo < 0);
        }
        foreach ([['receber', 'A receber em aberto', 'recebido'], ['pagar', 'A pagar em aberto', 'pago']] as [$chave, $rotulo, $verbo]) {
            $x = $r->$chave ?? null;
            if ($bloq($x) || !$x) {
                $resultado[] = $semPermissao($rotulo, $x);
                continue;
            }
            $resultado[] = $item($rotulo, self::moeda($x->aberto), (float) $x->aberto, 'moeda', [
                self::moeda($x->vencido) . ' vencido' . ((int) ($x->titulos_vencidos ?? 0) ? ' (' . self::plural($x->titulos_vencidos, 'título', 'títulos') . ')' : ''),
                self::plural($x->titulos_abertos ?? 0, 'título', 'títulos') . ' em aberto · ' . $verbo . ' ' . self::moeda($x->pago) . (!empty($x->so_os_seus) ? ' · só os seus' : ''),
                (float) ($x->descontos ?? 0) || (float) ($x->acrescimos ?? 0) ? 'descontos ' . self::moeda($x->descontos ?? 0) . (isset($x->acrescimos) ? ' · juros ' . self::moeda($x->acrescimos) : '') : null,
            ], (float) $x->vencido > 0);
        }
        $v = $r->vendas ?? null;
        if ($bloq($v) || !$v) {
            $resultado[] = $semPermissao('Vendas', $v);
        } else {
            $resultado[] = $item('Total vendido', self::moeda($v->valor_vendido), (float) $v->valor_vendido, 'moeda', [
                self::plural($v->pedidos, 'pedido', 'pedidos') . ' · ' . self::inteiro($v->faturados) . ' faturado(s) · ' . self::inteiro($v->nao_faturados) . ' a faturar',
                self::inteiro($v->em_aberto) . ' orçamento(s) em aberto · ' . self::inteiro($v->reprovados) . ' reprovado(s)' . ((int) ($v->cancelados ?? 0) ? ' · ' . self::inteiro($v->cancelados) . ' cancelado(s)' : ''),
                (int) ($v->notas ?? 0) ? 'faturado pelas notas ' . self::moeda($v->valor_faturado_nf) : null,
                (float) ($v->custo_faturado ?? 0) ? 'custo do faturado ' . self::moeda($v->custo_faturado) . ' · margem bruta ' . self::moeda($v->margem_bruta_faturada) : null,
            ]);
        }
        $co = $r->comissoes ?? null;
        if ($bloq($co) || !$co) {
            $resultado[] = $semPermissao('Comissões', $co);
        } else {
            $faturamento = ($co->modo ?? '') === 'faturamento';
            $pg = $co->pagamento ?? (object) [];
            $resultado[] = $item($faturamento ? 'Comissão sobre o faturamento' : 'Comissão sobre o pedido', self::moeda($co->valor ?? 0), (float) ($co->valor ?? 0), 'moeda', [
                self::plural($co->vendedores ?? 0, 'vendedor', 'vendedores') . ' · '
                    . ($faturamento ? self::plural($co->notas ?? $co->documentos ?? 0, 'nota', 'notas') : self::plural($co->pedidos ?? $co->documentos ?? 0, 'pedido', 'pedidos'))
                    . ' · base ' . self::moeda($co->base ?? 0),
                'gerada ' . self::moeda($pg->gerada ?? 0) . ' · paga ' . self::moeda($pg->paga ?? 0),
                (float) ($pg->liberada_a_pagar ?? 0) ? self::moeda($pg->liberada_a_pagar) . ' liberada a pagar' : 'liberada ' . self::moeda($pg->liberada ?? 0),
                $faturamento ? 'calculada sobre as notas de venda do projeto' : 'calculada sobre os pedidos do projeto',
            ]);
        }

        // Retrabalhos dos pedidos do projeto: o custo fica fora do pago e das margens; a margem com ele vai à parte
        $rt = $r->retrabalhos ?? null;
        if ($bloq($rt)) {
            $resultado[] = $semPermissao('Retrabalhos', $rt);
        } elseif ($rt) {
            $ct = $rt->custo ?? (object) [];
            $mr = $rt->margem_com_retrabalho ?? (object) [];
            $resultado[] = $item('Retrabalhos', self::inteiro($rt->quantidade ?? 0), (float) ($rt->quantidade ?? 0), 'inteiro', (int) ($rt->quantidade ?? 0) ? [
                self::inteiro($rt->quantidade - $rt->resolvidos) . ' não resolvido(s) · ' . self::inteiro($rt->resolvidos) . ' resolvido(s)',
                self::inteiro($rt->abertos) . ' aberto(s) · ' . self::inteiro($rt->em_producao) . ' em produção · ' . self::inteiro($rt->enviados) . ' enviado(s)',
            ] : ['nenhum retrabalho nos pedidos do projeto']);
            $resultado[] = $item('Custo dos retrabalhos', self::moeda($ct->total ?? 0), (float) ($ct->total ?? 0), 'moeda', [
                'material ' . self::moeda($ct->material ?? 0) . ' · mão de obra ' . self::moeda($ct->mao_obra ?? 0) . ' · despesas ' . self::moeda($ct->despesas ?? 0),
                ($rt->percentual_vendido ?? null) !== null ? self::pct($rt->percentual_vendido) . ' do total vendido' : null,
                ($mr->valor ?? null) !== null ? 'margem realizada com retrabalho ' . self::moeda($mr->valor) . (($mr->percentual ?? null) !== null ? ' (' . self::pct($mr->percentual) . ')' : '') : null,
                (int) ($rt->despesas_pendentes ?? 0) ? self::plural($rt->despesas_pendentes, 'despesa', 'despesas') . ' aguardando aprovação' : null,
                (float) ($ct->horas_sem_custo ?? 0) ? number_format((float) $ct->horas_sem_custo, 1, ',', '.') . ' h sem custo da hora nos parâmetros da empresa' : null,
            ]);
        }

        $saude = $an->saude ?? null;
        if ($saude && isset(self::SAUDE[$saude->situacao ?? ''])) {
            $motivos = array_values(array_filter(is_array($saude->motivos ?? null) && $saude->motivos ? $saude->motivos : [$saude->motivo ?? '']));
            array_unshift($andamento, $item('Saúde', self::SAUDE[$saude->situacao], null, 'texto', $motivos ?: [(string) ($saude->motivo ?? '')],
                in_array($saude->situacao, ['atrasado', 'atencao'], true)));
        }

        $blocos = [
            ['titulo' => 'Andamento', 'sub' => 'projeto inteiro, posição de hoje', 'itens' => $andamento],
            ['titulo' => 'Resultado', 'sub' => 'projeto inteiro', 'itens' => $resultado],
        ];

        // No período (só com período escolhido)
        $n = $a->no_periodo ?? null;
        if ($n) {
            $msg = fn($x) => $bloq($x) ? $x : null;
            $periodo = [];
            $periodo[] = ($n->recebido ?? null) === null ? $semPermissao('Recebido', $msg($r->receber ?? null))
                : $item('Recebido', self::moeda($n->recebido), (float) $n->recebido, 'moeda', [self::plural($n->titulos_recebidos ?? 0, 'título', 'títulos'), 'a receber vencendo ' . self::moeda($n->a_receber_vencendo ?? 0)]);
            $periodo[] = ($n->pago ?? null) === null ? $semPermissao('Pago', $msg($r->pagar ?? null))
                : $item('Pago', self::moeda($n->pago), (float) $n->pago, 'moeda', [self::plural($n->titulos_pagos ?? 0, 'título', 'títulos'), 'a pagar vencendo ' . self::moeda($n->a_pagar_vencendo ?? 0)]);
            $periodo[] = ($n->saldo ?? null) === null ? $semPermissao('Saldo do período', $msg($r->pagar ?? null) ?: $msg($r->receber ?? null))
                : $item('Saldo do período', self::moeda($n->saldo), (float) $n->saldo, 'moeda', ['recebido − pago no período'], (float) $n->saldo < 0);
            $periodo[] = ($n->lancados ?? null) === null ? $semPermissao('Orçamentos/pedidos lançados', $msg($r->vendas ?? null))
                : $item('Orçamentos/pedidos lançados', self::inteiro($n->lancados), (float) $n->lancados, 'inteiro', [self::moeda($n->valor_lancado ?? 0), 'faturado pelas notas ' . self::moeda($n->faturado_nf ?? null)]);
            $periodo[] = $item('Atividades concluídas', ($n->atividades_concluidas ?? null) === null ? '—' : self::inteiro($n->atividades_concluidas), $num($n->atividades_concluidas ?? null), 'inteiro', [
                'OPs: ' . (($n->ops_iniciadas ?? null) === null ? '—' : self::inteiro($n->ops_iniciadas)) . ' iniciada(s) · ' . (($n->ops_encerradas ?? null) === null ? '—' : self::inteiro($n->ops_encerradas)) . ' encerrada(s)',
            ]);
            $blocos[] = ['titulo' => 'No período', 'sub' => self::data($n->inicio ?? null) . ' a ' . self::data($n->fim ?? null), 'itens' => $periodo];
        }
        return $blocos;
    }

    /**
     * Cartões novos do Andamento (etapa 6): atrasos, próximo marco e desvio da linha de base, como argumentos de $item
     * [rótulo, valor, número, formato, detalhes, alerta]. Campo ausente na análise: o cartão não sai.
     */
    private static function itensSaude($an): array
    {
        $itens = [];
        $at = $an->atrasos ?? null;
        if ($at) {
            $tv = (int) ($at->tarefas_vencidas ?? 0);
            $mv = (int) ($at->marcos_vencidos ?? 0);
            $detalhes = [self::plural($tv, 'tarefa vencida', 'tarefas vencidas') . ' · ' . self::plural($mv, 'marco perdido', 'marcos perdidos')];
            if (($at->lista ?? false) === null) {
                $detalhes[] = 'sem permissão para ver os nomes das tarefas';
            }
            $itens[] = ['Atrasos', self::inteiro($tv + $mv), (float) ($tv + $mv), 'inteiro', $detalhes, $tv + $mv > 0];
        }
        if (property_exists($an, 'proximo_marco')) {
            $m = $an->proximo_marco;
            $itens[] = !$m ? ['Próximo marco', '—', null, 'texto', ['nenhum marco em aberto'], false]
                : ['Próximo marco', self::data($m->data ?? null) ?: '—', null, 'texto', [
                    ($m->titulo ?? null) !== null ? (string) $m->titulo : 'sem permissão para ver o nome',
                    ($m->dias ?? null) === null ? null : ((int) $m->dias < 0 ? self::plural(abs((int) $m->dias), 'dia', 'dias') . ' vencido' : ((int) $m->dias === 0 ? 'hoje' : 'em ' . self::plural($m->dias, 'dia', 'dias'))),
                ], ($m->dias ?? 0) < 0];
        }
        if (property_exists($an, 'linha_base')) {
            $lb = $an->linha_base;
            if (!$lb) {
                $itens[] = ['Desvio da linha de base', '—', null, 'texto', ['nenhuma linha de base gravada'], false];
            } else {
                $d = $lb->desvio_fim_dias ?? null;
                $deslocados = array_filter((array) ($lb->marcos ?? []), fn($x) => (int) ($x->desvio_dias ?? 0) !== 0);
                $itens[] = ['Desvio da linha de base', $d === null ? '—' : self::sinalDias($d), $d === null ? null : (float) $d, $d === null ? 'texto' : 'dias', [
                    'fim do projeto × linha de base ' . ($lb->numero ?? '') . (($lb->descricao ?? '') !== '' ? ' (' . $lb->descricao . ')' : '') . (($lb->data ?? null) ? ' de ' . self::data($lb->data) : ''),
                    $deslocados ? self::plural(count($deslocados), 'marco deslocado', 'marcos deslocados') : null,
                ], (int) $d > 0];
            }
        }
        return $itens;
    }

    /** Desvio em dias com sinal (+ depois, − antes da linha de base). */
    public static function sinalDias($dias): string
    {
        $n = (int) round((float) $dias);
        return $n === 0 ? 'no dia' : ($n > 0 ? '+' : '−') . self::plural(abs($n), 'dia', 'dias');
    }

    /**
     * Listas do Andamento para o relatório (etapa 6, decisão 10): marcos (previsto × real × base), tarefas atrasadas
     * (só quando a API manda os nomes) e horas por pessoa e por tarefa principal (GET /projeto/:id/analise/horas).
     */
    private static function listasAndamento($a, $horas): array
    {
        $an = $a->andamento ?? (object) [];
        $lb = $an->linha_base ?? null;
        $marcos = [];
        foreach ((array) ($lb->marcos ?? []) as $m) {
            $marcos[] = ['titulo' => (string) ($m->titulo ?? ''), 'previsto' => self::data($m->previsto ?? null), 'real' => self::data($m->real ?? null),
                'base' => self::data($m->base ?? null), 'desvio' => ($m->desvio_dias ?? null) === null ? null : (int) $m->desvio_dias];
        }
        $atrasadas = [];
        $lista = $an->atrasos->lista ?? null;
        foreach (is_array($lista) ? $lista : [] as $t) {
            $atrasadas[] = ['titulo' => (string) ($t->titulo ?? ''), 'tipo' => ($t->tipo ?? 'T') === 'M' ? 'Marco' : 'Tarefa',
                'fim' => self::data($t->fim_previsto ?? null), 'dias' => (int) ($t->dias ?? 0)];
        }
        return [
            'marcos' => $marcos,
            'linha_base' => $lb ? trim(($lb->numero ?? '') . (($lb->descricao ?? '') !== '' ? ' - ' . $lb->descricao : '') . (($lb->data ?? null) ? ' (' . self::data($lb->data) . ')' : '')) : '',
            'atrasadas' => $atrasadas,
            'atrasadas_sem_nome' => isset($an->atrasos) && ($an->atrasos->lista ?? false) === null,
            'horas' => $horas,
        ];
    }

    /** Previsto × realizado (o gráfico da tela em tabela): [rótulo, valor|null (sem permissão), grupo]. */
    private static function previstoRealizado($a): array
    {
        $pr = $a->previsto_realizado ?? (object) [];
        $r = $pr->receita ?? (object) [];
        $c = $pr->custo ?? (object) [];
        return [
            ['Receita estimada', $r->estimada ?? null, 'receita'], ['Receita vendida', $r->vendida ?? null, 'receita'],
            ['Receita faturada', $r->faturada ?? null, 'receita'], ['Receita recebida', $r->recebida ?? null, 'receita'],
            ['Custo estimado', $c->estimado ?? null, 'custo'], ['Custo pago', $c->pago ?? null, 'custo'], ['Custo a pagar', $c->a_pagar ?? null, 'custo'],
        ];
    }

    /** Os mesmos avisos da tela (visão restrita do usuário e notas ligadas a mais de um projeto). */
    private static function avisos($a): array
    {
        $r = $a->resultado ?? (object) [];
        $avisos = [];
        if (!empty($r->receber->so_os_seus)) $avisos[] = 'Contas a receber: você vê só os títulos em que é o vendedor (sem a permissão 102.14).';
        if (!empty($r->vendas->so_os_seus)) $avisos[] = 'Orçamentos e pedidos: você vê só os seus (sem as permissões 017.13 e 019.09).';
        if (!empty($r->vendas->so_produtos_do_resumo)) $avisos[] = 'Orçamentos e pedidos: entram só os produtos marcados para o resumo de projetos.';
        if ((int) ($r->vendas->notas_compartilhadas ?? 0)) {
            $avisos[] = 'Faturamento: ' . self::plural($r->vendas->notas_compartilhadas, 'nota está ligada', 'notas estão ligadas') . ' também a pedidos de outro projeto ('
                . self::moeda($r->vendas->valor_notas_compartilhadas ?? 0) . '); cada nota conta inteira em cada projeto.';
        }
        if ((int) ($r->comissoes->notas_compartilhadas ?? 0)) {
            $avisos[] = 'Comissões: ' . self::plural($r->comissoes->notas_compartilhadas, 'nota está ligada', 'notas estão ligadas') . ' também a pedidos de outro projeto e conta(m) inteira(s) em cada um.';
        }
        return $avisos;
    }

    // ---------- Planilha ----------

    private function planilha($a, array $blocos, array $secoes, string $filtros, array $listas = []): Spreadsheet
    {
        $planilha = new Spreadsheet();
        $p = $a->projeto;
        $planilha->getProperties()->setTitle('Projeto ' . $p->codigo . ' - ' . ($p->descricao ?? ''))->setDescription('Filtros: ' . $filtros);
        $planilha->removeSheetByIndex(0);

        // Aba "Resumo": dados do projeto e os indicadores (valor numérico quando o cartão tem um número)
        $z = $p->prazos ?? (object) [];
        $nome = fn($x) => $x ? trim((string) ($x->fantasia ?? '') !== '' ? $x->fantasia . (($x->nome ?? '') !== $x->fantasia ? ' (' . $x->nome . ')' : '') : ($x->nome ?? $x->descricao ?? '')) : '';
        $linhas = [['Bloco', 'Indicador', 'Valor', 'Detalhes']];
        $dados = [
            ['Projeto', $p->codigo . ' - ' . ($p->descricao ?? '')],
            ['Status', $p->status->nome ?? 'Sem status'],
            ['Situação', ($p->ativo ?? 'S') === 'N' ? 'Inativo' : 'Ativo'],
            ['Cliente', $nome($p->cliente ?? null)],
            ['Responsável', $p->responsavel->nome ?? 'Sem responsável'],
            ['Centro de custo', $nome($p->centro_custo ?? null)],
            ['Fornecedor', $nome($p->fornecedor ?? null)],
            ['Prazo estimado', trim(self::data($z->inicio_estimado ?? null) . ' a ' . self::data($z->fim_estimado ?? null), ' a')],
            ['Prazo real', trim(self::data($z->inicio_real ?? null) . ' a ' . self::data($z->fim_real ?? null), ' a')],
            ['Filtros', $filtros],
            ['Emissão', date('d/m/Y H:i') . ' por ' . (session()->get('user_data')['nome'] ?? '')],
        ];
        foreach ($dados as [$rotulo, $valor]) {
            $linhas[] = ['Projeto', $rotulo, (string) $valor, ''];
        }
        $formatos = [];
        foreach ($blocos as $b) {
            foreach ($b['itens'] as $i) {
                $detalhes = $i['bloqueio'] ? 'Sem permissão: ' . $i['bloqueio'] : implode(' · ', $i['detalhes']);
                $linhas[] = [$b['titulo'] . ($b['titulo'] === 'No período' ? ' (' . $b['sub'] . ')' : ''), $i['rotulo'], $i['numero'] !== null ? $i['numero'] : $i['valor'], $detalhes];
                $formatos[count($linhas)] = $i['numero'] !== null ? $i['formato'] : 'texto';
            }
        }
        foreach (self::previstoRealizado($a) as [$rotulo, $valor]) {
            $linhas[] = ['Previsto × realizado', $rotulo, $valor === null ? (str_contains($rotulo, 'estimad') ? 'Não informado' : 'Sem permissão') : (float) $valor, ''];
            $formatos[count($linhas)] = $valor === null ? 'texto' : 'moeda';
        }
        foreach (self::avisos($a) as $aviso) {
            $linhas[] = ['Aviso', '', '', $aviso];
        }
        $aba = $this->aba($planilha, 'Resumo', $linhas, [], 'A2');
        foreach ($formatos as $linha => $formato) {
            $mascara = ['moeda' => '"R$" #,##0.00;-"R$" #,##0.00', 'pct' => '0.0"%"', 'horas' => '0.0" h"', 'inteiro' => '#,##0', 'dias' => '+#,##0" dias";-#,##0" dias";"no dia"'][$formato] ?? null;
            if ($mascara) {
                $aba->getStyle('C' . $linha)->getNumberFormat()->setFormatCode($mascara);
            }
        }
        $aba->getColumnDimension('D')->setAutoSize(false)->setWidth(90);

        $this->abasAndamento($planilha, $listas);

        // Uma aba por seção, com todos os registros e a linha de totais
        foreach ($secoes as $chave => $s) {
            $titulo = self::SECOES[$chave];
            if (!empty($s->bloqueado)) {
                $this->aba($planilha, $titulo, [['Sem permissão'], [self::textoHtml($s->mensagem ?? '')]]);
                continue;
            }
            if (!empty($s->erro)) {
                $this->aba($planilha, $titulo, [['Aviso'], ['Não foi possível carregar esta seção agora.']]);
                continue;
            }
            [$linhas, $moedas, $texto] = self::linhasSecao($chave, $s);
            $aba = $this->aba($planilha, $titulo, $linhas, $texto);
            foreach ($moedas as $coluna) {
                $aba->getStyle($coluna . '2:' . $coluna . max(2, count($linhas)))->getNumberFormat()->setFormatCode('#,##0.00');
            }
            // Os lançamentos (material, mão de obra e despesas) que formam o custo dos retrabalhos, em aba própria
            if ($chave === 'retrabalhos' && !empty($s->custos)) {
                $linhas = [['Retrabalho', 'Tipo', 'Descrição', 'Data', 'Fornecedor', 'Documento', 'Situação', 'Título a pagar', 'Quantidade', 'Custo unitário', 'Valor']];
                foreach ($s->custos as $x) {
                    $linhas[] = [$x->retrabalho, self::TIPOS_CUSTO[$x->tipo ?? ''] ?? ($x->tipo ?? ''), $x->descricao ?? '', self::data($x->data ?? null), $x->fornecedor ?? '', $x->documento ?? '',
                        $x->situacao_nome ?? '', $x->titulo ?? '', ($x->quantidade ?? null) === null ? '' : (float) $x->quantidade, ($x->custo_unitario ?? null) === null ? '' : (float) $x->custo_unitario, (float) ($x->valor ?? 0)];
                }
                $linhas[] = ['Total', '', '', '', '', '', '', '', '', '', (float) ($s->totais->total ?? 0)];
                $aba = $this->aba($planilha, 'Custos dos retrabalhos', $linhas, [3, 5, 6]);
                $aba->getStyle('I2:I' . count($linhas))->getNumberFormat()->setFormatCode('#,##0.00##');
                $aba->getStyle('J2:K' . count($linhas))->getNumberFormat()->setFormatCode('#,##0.00');
            }
        }
        $planilha->setActiveSheetIndex(0);
        return $planilha;
    }

    /** Abas da seção Andamento (etapa 6): marcos × linha de base, tarefas atrasadas e horas (por pessoa e por tarefa principal). */
    private function abasAndamento(Spreadsheet $planilha, array $listas): void
    {
        if (!empty($listas['marcos'])) {
            $temReal = (bool) array_filter(array_column($listas['marcos'], 'real'));
            $linhas = [array_values(array_filter(['Marco', 'Previsto', $temReal ? 'Real' : null, 'Linha de base' . ($listas['linha_base'] !== '' ? ' ' . $listas['linha_base'] : ''), 'Desvio (dias)']))];
            foreach ($listas['marcos'] as $m) {
                $linhas[] = $temReal ? [$m['titulo'], $m['previsto'], $m['real'], $m['base'], $m['desvio'] ?? ''] : [$m['titulo'], $m['previsto'], $m['base'], $m['desvio'] ?? ''];
            }
            $this->aba($planilha, 'Marcos', $linhas);
        }
        if (!empty($listas['atrasadas'])) {
            $linhas = [['Tarefa ou marco', 'Tipo', 'Fim previsto', 'Dias de atraso']];
            foreach ($listas['atrasadas'] as $t) {
                $linhas[] = [$t['titulo'], $t['tipo'], $t['fim'], $t['dias']];
            }
            $this->aba($planilha, 'Tarefas atrasadas', $linhas);
        }
        $h = $listas['horas'] ?? null;
        if (!$h) {
            return;
        }
        if (!empty($h->bloqueado)) {
            $this->aba($planilha, 'Horas', [['Sem permissão'], [self::textoHtml($h->mensagem ?? '')]]);
            return;
        }
        $custo = !empty($h->ver_custo);
        $linhas = [['Colaborador', 'Horas', 'Aprovadas', 'Faturáveis', 'Custo', 'Último lançamento']];
        foreach ($h->pessoas ?? [] as $x) {
            $linhas[] = [$x->nome ?? ('Cód. ' . ($x->codigo ?? '')), (float) ($x->horas ?? 0), (float) ($x->aprovadas ?? 0), (float) ($x->faturaveis ?? 0),
                $custo ? (float) ($x->custo ?? 0) : 'Sem permissão', self::data($x->ultimo_lancamento ?? null)];
        }
        $aba = $this->aba($planilha, 'Horas por pessoa', $linhas);
        $aba->getStyle('B2:D' . max(2, count($linhas)))->getNumberFormat()->setFormatCode('0.0');
        $aba->getStyle('E2:E' . max(2, count($linhas)))->getNumberFormat()->setFormatCode('#,##0.00');
        if (is_array($h->por_tarefa ?? null)) {
            $linhas = [['Tarefa principal', 'Horas previstas', 'Horas apontadas', '% apontado', 'Custo']];
            foreach ($h->por_tarefa as $t) {
                [$previstas, $apontadas] = self::horasTarefa($t);
                $linhas[] = [self::tituloTarefa($t), $previstas, $apontadas, $previstas > 0 ? round($apontadas / $previstas * 100, 1) : '',
                    $custo ? (float) ($t->custo ?? 0) : 'Sem permissão'];
            }
            $aba = $this->aba($planilha, 'Horas por tarefa', $linhas);
            $aba->getStyle('B2:D' . max(2, count($linhas)))->getNumberFormat()->setFormatCode('0.0');
            $aba->getStyle('E2:E' . max(2, count($linhas)))->getNumberFormat()->setFormatCode('#,##0.00');
        }
    }

    /** [previstas, apontadas] de uma tarefa principal de GET /projeto/:id/analise/horas (por_tarefa). */
    public static function horasTarefa($t): array
    {
        return [(float) ($t->previstas ?? $t->horas_previstas ?? 0), (float) ($t->apontadas ?? $t->horas_apontadas ?? $t->horas ?? 0)];
    }

    public static function tituloTarefa($t): string
    {
        return (string) ($t->titulo ?? $t->nome ?? $t->descricao ?? ('Tarefa ' . ($t->id ?? $t->tarefa_id ?? '')));
    }

    /** Cria a aba com o cabeçalho no padrão da Exportacao::xlsx() (fundo #3D5170, filtro e painel congelado). */
    private function aba(Spreadsheet $planilha, string $titulo, array $linhas, array $colunasTexto = [], string $congelar = 'B2')
    {
        $aba = $planilha->createSheet()->setTitle(mb_substr(preg_replace('#[\\\\/?*\[\]:]#', ' ', $titulo), 0, 31));
        foreach ($linhas as $i => $linha) {
            foreach (array_values($linha) as $j => $valor) {
                if ($i > 0 && in_array($j + 1, $colunasTexto, true)) {
                    $aba->setCellValueExplicit([$j + 1, $i + 1], (string) $valor, DataType::TYPE_STRING);
                } elseif ($valor !== null && $valor !== '') {
                    $aba->setCellValue([$j + 1, $i + 1], $valor);
                }
            }
        }
        $ultima = $aba->getHighestColumn();
        $aba->getStyle("A1:{$ultima}1")->getFont()->setBold(true)->getColor()->setRGB('FFFFFF');
        $aba->getStyle("A1:{$ultima}1")->getFill()->setFillType(Fill::FILL_SOLID)->getStartColor()->setRGB('3D5170');
        if (count($linhas) > 1) {
            $aba->setAutoFilter("A1:{$ultima}" . count($linhas));
            $aba->freezePane($congelar);
        }
        foreach (range(1, count($linhas[0] ?? [1])) as $coluna) {
            $aba->getColumnDimensionByColumn($coluna)->setAutoSize(true);
        }
        return $aba;
    }

    /** Linhas da aba de uma seção: [linhas (cabeçalho primeiro), colunas com valor em R$, colunas gravadas como texto]. */
    private static function linhasSecao(string $chave, $s): array
    {
        $itens = $s->itens ?? [];
        $f = fn($v) => $v === null || $v === '' ? '' : (float) $v;
        $pessoa = fn($x) => $x ? trim((string) (($x->fantasia ?? '') !== '' ? $x->fantasia : ($x->nome ?? ''))) : '';
        $t = $s->totais ?? (object) [];
        switch ($chave) {
            case 'recebimentos':
            case 'pagamentos':
                $receber = $chave === 'recebimentos';
                $linhas = [['Código', 'Empresa', 'Documento', 'Parcela', 'Histórico', $receber ? 'Cliente' : 'Fornecedor', $receber ? 'Razão social / nome' : 'Razão social', 'Atividade',
                    'Vencimento', 'Lançamento', 'Data do pagamento', 'Valor', $receber ? 'Recebido' : 'Pago', 'Desconto', 'Juros e acréscimos', 'Situação']];
                foreach ($itens as $x) {
                    $linhas[] = [$x->codigo, $x->empresa ?? '', $x->documento ?? '', $x->parcela ?? '', trim((string) ($x->historico ?? '')), $pessoa($x->pessoa ?? null), $x->pessoa->nome ?? '',
                        $x->atividade ?? 'Sem atividade', self::data($x->vencimento ?? null), self::data($x->data_lancamento ?? null), self::data($x->data_pagamento ?? null),
                        $f($x->valor ?? 0), $f($x->valor_pago ?? 0), $f($x->desconto ?? 0), $f($x->acrescimos ?? 0), self::situacaoTitulo($x->situacao ?? '', $receber)];
                }
                $linhas[] = ['Total', '', '', '', 'Em aberto ' . self::moeda($t->aberto ?? 0) . ' · vencido ' . self::moeda($t->vencido ?? 0), '', '', '', '', '', '', $f($t->valor ?? 0), $f($t->pago ?? 0), '', '', ''];
                return [$linhas, ['L', 'M', 'N', 'O'], [3]];
            case 'orcamentos_pedidos':
                $linhas = [['Número', 'Tipo', 'Situação', 'Empresa', 'Data', 'Vínculo', 'Cliente', 'Vendedor', 'Valor', 'Custo', 'Notas', 'Faturado', 'Data do faturamento', 'Custo do faturado', 'Diferença']];
                foreach ($itens as $x) {
                    $linhas[] = [$x->numero, $x->tipo_nome ?? '', $x->situacao_nome ?? $x->situacao ?? '', $x->empresa ?? '', self::data($x->data ?? null),
                        ($x->vinculo ?? '') === 'projeto_servico' ? 'Projeto de serviço' : 'Projeto', $pessoa($x->cliente ?? null), $x->vendedor->nome ?? '',
                        $f($x->valor ?? 0), $f($x->custo ?? 0), $x->notas ?? '', $f($x->valor_faturado ?? 0), self::data($x->data_faturamento ?? null), $f($x->custo_faturado ?? 0), $f($x->diferenca ?? null)];
                }
                $linhas[] = ['Total', '', '', '', '', '', '', '', $f($t->valor ?? 0), '', '', '', '', '', ''];
                return [$linhas, ['I', 'J', 'L', 'N', 'O'], []];
            case 'ops':
                $linhas = [['OP', 'Código de produção', 'Produto (código)', 'Produto', 'Quantidade', 'Início', 'Previsão', 'Término', 'Situação', 'Atrasada', 'Empresa', 'Operações', 'Operações finalizadas', '% das operações', 'Pedidos']];
                foreach ($itens as $x) {
                    $linhas[] = [$x->op, $x->cod_producao ?? '', $x->produto_codigo ?? '', $x->produto ?? '', $f($x->quantidade ?? 0), self::data($x->inicio ?? null), self::data($x->previsao ?? null),
                        self::data($x->termino ?? null), $x->situacao_nome ?? $x->situacao ?? '', !empty($x->atrasada) ? 'Sim' : 'Não', $x->empresa ?? '',
                        (int) ($x->operacoes ?? 0), (int) ($x->operacoes_finalizadas ?? 0), $f($x->percentual_operacoes ?? null), (string) ($x->pedidos ?? '')];
                }
                return [$linhas, [], [2]];
            case 'atividades':
                $bloq = (array) ($s->bloqueios ?? []);
                $sem = fn($v, $b) => isset($bloq[$b]) ? 'Sem permissão' : $f($v);
                $andamento = ['concluida' => 'Concluída', 'em_andamento' => 'Em andamento', 'nao_iniciada' => 'Não iniciada'];
                $linhas = [['Código', 'Atividade', 'Tipo', 'Início estimado', 'Fim estimado', 'Início real', 'Fim real', 'Andamento', 'Dias de atraso',
                    'Receita prevista', 'Custo previsto', 'Receita informada', 'Custo informado', 'Entrada (recebido)', 'A receber', 'Saída (pago)', 'A pagar', 'Saldo']];
                $soma = array_fill(0, 9, 0.0);
                foreach ($itens as $x) {
                    $z = $x->prazos ?? (object) [];
                    $valores = [$x->previsto->receita ?? null, $x->previsto->custo ?? null, $x->informado->receita ?? null, $x->informado->custo ?? null,
                        $x->entrada ?? null, $x->a_receber ?? null, $x->saida ?? null, $x->a_pagar ?? null, $x->saldo ?? null];
                    foreach ($valores as $i => $v) $soma[$i] += (float) $v;
                    $linhas[] = [$x->codigo, $x->descricao ?? '', $x->tipo ?? '', self::data($z->inicio_estimado ?? null), self::data($z->fim_estimado ?? null),
                        self::data($z->inicio_real ?? null), self::data($z->fim_real ?? null), $andamento[$x->andamento ?? ''] ?? ($x->andamento ?? ''),
                        !empty($x->vencida) ? (int) ($x->dias_atraso ?? 0) : '',
                        $f($valores[0]), $f($valores[1]), $f($valores[2]), $f($valores[3]),
                        $sem($valores[4], 'receber'), $sem($valores[5], 'receber'), $sem($valores[6], 'pagar'), $sem($valores[7], 'pagar'),
                        isset($bloq['receber']) || isset($bloq['pagar']) ? 'Sem permissão' : $f($valores[8])];
                }
                $linhas[] = ['Total', '', '', '', '', '', '', '', '', $soma[0], $soma[1], $soma[2], $soma[3],
                    isset($bloq['receber']) ? '' : $soma[4], isset($bloq['receber']) ? '' : $soma[5], isset($bloq['pagar']) ? '' : $soma[6], isset($bloq['pagar']) ? '' : $soma[7],
                    isset($bloq['receber']) || isset($bloq['pagar']) ? '' : $soma[8]];
                return [$linhas, ['J', 'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R'], []];
            case 'vendas_vendedor':
                $com = $s->comissoes ?? (object) [];
                $bloqCom = !empty($com->bloqueado);
                $c = fn($v) => $bloqCom ? 'Sem permissão' : $f($v ?? 0);
                $modo = ($com->modo ?? '') === 'faturamento' ? 'sobre o faturamento' : 'sobre o pedido';
                $linhas = [['Vendedor (código)', 'Vendedor', 'Pedidos', 'Faturados', 'Vendido', 'Faturado', 'A faturar', 'Base da comissão (' . $modo . ')', 'Comissão', 'Comissão paga', 'Comissão liberada']];
                if ($bloqCom) {
                    $linhas[0][7] = 'Base da comissão';
                }
                foreach ($itens as $x) {
                    $linhas[] = [$x->vendedor->codigo ?? '', $x->vendedor->nome ?? '', (int) ($x->pedidos ?? 0), (int) ($x->faturados ?? 0), $f($x->valor_vendido ?? 0),
                        $f($x->valor_faturados ?? 0), $f($x->valor_a_faturar ?? 0), $c($x->base_comissao ?? null), $c($x->comissao ?? null), $c($x->comissao_paga ?? null), $c($x->comissao_liberada ?? null)];
                }
                $linhas[] = ['Total', '', (int) ($t->pedidos ?? 0), '', $f($t->valor_vendido ?? 0), '', '',
                    $bloqCom ? '' : $f($t->base_comissao ?? 0), $bloqCom ? '' : $f($t->comissao ?? 0), $bloqCom ? '' : $f($t->comissao_paga ?? 0), $bloqCom ? '' : $f($t->comissao_liberada ?? 0)];
                if ($bloqCom) {
                    $linhas[] = ['Comissões: sem permissão (' . self::caminho($com->mensagem ?? '') . ')'];
                }
                return [$linhas, ['E', 'F', 'G', 'H', 'I', 'J', 'K'], []];
            case 'equipe':
                $linhas = [['Papel', 'Código', 'Nome', 'Telefone', 'Celular', 'E-mail', 'Observação']];
                if (!empty($s->responsavel)) {
                    $r = $s->responsavel;
                    $linhas[] = ['Responsável', $r->codigo ?? '', $r->nome ?? '', $r->telefone ?? '', $r->celular ?? '', $r->email ?? '', ''];
                }
                if (!empty($s->cliente)) {
                    $linhas[] = ['Cliente', $s->cliente->codigo ?? '', $pessoa($s->cliente), '', '', '', trim(($s->cliente->cidade ?? '') . '/' . ($s->cliente->uf ?? ''), '/')];
                }
                foreach ($s->interessados ?? [] as $i) {
                    $linhas[] = ['Interessado', $i->codigo ?? '', $i->nome ?? $i->apelido ?? '', $i->telefone ?? '', $i->celular ?? '', $i->email ?? '',
                        ($i->existe ?? 'S') === 'N' ? 'não encontrado' : (($i->ativo ?? 'S') === 'N' ? 'inativo' : '')];
                }
                foreach ($s->clientes_vinculados ?? [] as $c) {
                    $linhas[] = ['Cliente vinculado', $c->codigo ?? '', $c->apelido ?? $c->nome ?? '', '', '', '', ''];
                }
                foreach ($s->cidades ?? [] as $c) {
                    $linhas[] = ['Cidade', $c->codigo_ibge ?? '', trim(($c->nome ?? '') . '/' . ($c->uf ?? ''), '/'), '', '', '', ''];
                }
                return [$linhas, [], [4, 5]];
            case 'retrabalhos':
                $linhas = [['Retrabalho', 'Data', 'Classificação', 'Pedido', 'OP de retrabalho', 'Produto', 'O que aconteceu', 'Situação', 'Data da resolução', 'Empresa',
                    'Horas', 'Material', 'Mão de obra', 'Despesas', 'Custo total', 'Despesas a aprovar']];
                foreach ($itens as $x) {
                    $c = $x->custos ?? (object) [];
                    $linhas[] = [$x->codigo, self::data($x->data ?? null), $x->classificacao ?? 'Sem classificação', (string) ($x->pedido_numero ?? ''), $x->op_retrabalho ?? '', $x->produto ?? '',
                        $x->descricao ?? '', $x->situacao_nome ?? '', self::data($x->data_resolucao ?? null), $x->empresa ?? '',
                        $f($c->horas ?? 0), $f($c->material ?? 0), $f($c->mao_obra ?? 0), $f($c->despesas ?? 0), $f($c->total ?? 0), (int) ($x->despesas_pendentes ?? 0)];
                }
                $linhas[] = ['Total', '', '', '', '', '', '', '', '', '', $f($t->horas ?? 0), $f($t->material ?? 0), $f($t->mao_obra ?? 0), $f($t->despesas ?? 0), $f($t->total ?? 0), ''];
                return [$linhas, ['K', 'L', 'M', 'N', 'O'], [4, 6, 7]];
        }
        return [[['Aviso'], ['Seção desconhecida.']], [], []];
    }

    public static function situacaoTitulo(string $situacao, bool $receber): string
    {
        return ['aberto' => 'Em aberto', 'vencido' => 'Vencido', 'pago' => $receber ? 'Recebido' : 'Pago'][$situacao] ?? $situacao;
    }

    // ---------- Formatação ----------

    /** Mensagem de permissão da API (HTML) em texto. */
    public static function textoHtml($html): string
    {
        $texto = html_entity_decode(strip_tags(str_replace(['<br>', '<br/>', '<br />'], ' ', (string) $html)), ENT_QUOTES | ENT_HTML5, 'UTF-8');
        return trim(preg_replace('/\s+/u', ' ', $texto));
    }

    /** Só o caminho da liberação ("Cadastros > Colaboradores > ... (115.01)"), ou a mensagem inteira. */
    public static function caminho($html): string
    {
        $texto = self::textoHtml($html);
        $pos = mb_stripos($texto, 'caminho:');
        return $pos === false ? $texto : trim(mb_substr($texto, $pos + 8));
    }

    public static function moeda($v): string
    {
        return $v === null || $v === '' ? '—' : 'R$ ' . number_format((float) $v, 2, ',', '.');
    }

    public static function inteiro($v): string
    {
        return number_format((float) $v, 0, ',', '.');
    }

    public static function numero($v, int $casas = 2): string
    {
        return number_format((float) $v, $casas, ',', '.');
    }

    public static function pct($v): string
    {
        return $v === null ? '—' : self::numero($v, 1) . '%';
    }

    public static function horas($v): string
    {
        return self::numero($v ?? 0, 1) . ' h';
    }

    public static function plural($n, string $um, string $varios): string
    {
        return self::inteiro($n) . ' ' . ((int) $n === 1 ? $um : $varios);
    }

    // Datas "0000-00-00" do desktop ficam em branco
    public static function data($data): string
    {
        return $data && substr((string) $data, 0, 4) > '1900' ? date('d/m/Y', strtotime(substr((string) $data, 0, 10))) : '';
    }
}
