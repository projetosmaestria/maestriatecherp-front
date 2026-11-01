<?php

namespace App\Controllers\Ppcp;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * PPCP > Tela inicial: posição de hoje das ordens de produção (em aberto, em andamento, atrasadas, urgentes), produção
 * do período comparada com o mês anterior (encerradas, produzido, perdido, % de perda, no prazo), mês a mês, carga por
 * célula de trabalho, perdas por motivo, a lista "Precisa de atenção" e atalhos para as telas do PPCP
 * (GET /analise_ppcp).
 * A página abre para todos do módulo (é a tela inicial); os números exigem 424.01 (Ordem de produção > Consultar),
 * conferida na API, que também aplica as empresas liberadas e, sem 400.12, só as OPs do próprio usuário.
 */
class Dashboard extends BaseController
{
    private const PERMISSAO = '424.01';
    private const PARAMETROS = ['data_inicial', 'data_final', 'filial'];
    private const MESES = ['', 'jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
    private const SITUACOES = ['programada' => 'Programada', 'em_andamento' => 'Em andamento', 'pausada' => 'Pausada'];

    /**
     * Atalhos para as telas do PPCP: [rota, título, descrição, ícone, permissão]. Só aparecem as rotas que existem
     * nesta instalação (as telas novas entram sozinhas quando a rota é criada).
     */
    private const ATALHOS = [
        ['ppcp/production_orders', 'Ordens de produção', 'Consultar, criar e encerrar OPs', 'fa-clipboard-list', '424.01'],
        ['ppcp/operations_panel', 'Painel de operações', 'Quadro das operações por situação e célula', 'fa-th-large', '400.01'],
        ['ppcp/operation_appointment', 'Apontamento de produção', 'Iniciar, pausar e finalizar operações', 'fa-stopwatch', '400.01'],
        ['ppcp/op_generator', 'Gerador de OPs', 'Gerar ordens de produção a partir dos produtos', 'fa-industry', '424.02'],
        ['ppcp/structure_importer', 'Importador de estruturas', 'Importar a estrutura dos produtos', 'fa-file-import', '424.02'],
        ['ppcp/routings', 'Roteiros de produção', 'Etapas e tempos de cada produto', 'fa-route', '1007.01'],
        ['ppcp/work_cells', 'Células de trabalho', 'Cadastro das células', 'fa-border-all', '431.01'],
        ['ppcp/machines', 'Máquinas', 'Cadastro das máquinas', 'fa-cogs', '427.01'],
        ['ppcp/resources', 'Recursos', 'Máquinas e operadores das operações', 'fa-user-cog', '430.01'],
        ['ppcp/tools', 'Ferramentas', 'Cadastro das ferramentas', 'fa-tools', '428.01'],
        ['ppcp/tool_sets', 'Conjuntos', 'Conjuntos de ferramentas', 'fa-toolbox', '429.01'],
        ['ppcp/operators', 'Operadores', 'Cadastro dos operadores', 'fa-hard-hat', '1009.01'],
        ['ppcp/loss_reasons', 'Motivos de perda', 'Motivos usados no apontamento', 'fa-exclamation-circle', '1008.01'],
        ['ppcp/production_lots', 'Lotes de produção', 'Agrupar OPs em lotes', 'fa-layer-group', '1010.01'],
    ];

    protected $context = [];
    protected $curl;

    public function __construct()
    {
        $this->context = [
            'pagetitle' => 'Tela inicial',
            'controller' => '\App\Controllers\Ppcp\Dashboard',
            'method' => 'index',
        ];
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    /**
     * Tela inicial no visual aprovado para Vendas (view ppcp/dashboard/home_nova + dist/js/ppcp/home_nova.js +
     * dist/css/telas_iniciais.css), com os mesmos dados (GET /analise_ppcp), permissões e exportação.
     * Para voltar à tela anterior, troque o corpo deste método por `return $this->anterior();`.
     */
    public function index()
    {
        $this->prepararAtalhos();
        $this->context['styles'] = ['/dist/css/telas_iniciais.css?' . @filemtime(FCPATH . 'dist/css/telas_iniciais.css')];
        $this->context['scripts'] = ['/plugins/chart.js/Chart.min.js'];
        $this->context['scripts_m'] = ['/dist/js/ppcp/home_nova.js?' . @filemtime(FCPATH . 'dist/js/ppcp/home_nova.js')];
        return view('ppcp/dashboard/home_nova', $this->context);
    }

    /** Tela anterior (backup, sem alterações): ppcp/home/anterior. */
    public function anterior()
    {
        $this->prepararAtalhos();
        $this->context['styles'] = ['/plugins/toastr/toastr.min.css'];
        $this->context['scripts'] = ['/plugins/chart.js/Chart.min.js', '/plugins/toastr/toastr.min.js'];
        $this->context['scripts_m'] = ['/dist/js/ppcp/tela_inicial.js'];
        return view('ppcp/dashboard/index', $this->context);
    }

    private function prepararAtalhos(): void
    {
        $rotas = service('routes')->getRoutes('get');
        $this->context['atalhos'] = array_values(array_filter(self::ATALHOS, fn($a) => array_key_exists($a[0], $rotas)));
        // Com a tela de Ordens de produção, a lista "Precisa de atenção" abre a OP; sem ela, o Painel de operações filtrado
        $this->context['tem_ordens'] = (bool) preg_grep('#^ppcp/production_orders/view/#', array_keys($rotas));
        $this->context['tem_gerador'] = array_key_exists('ppcp/op_generator', $rotas);
        $this->context['tem_apontamento'] = array_key_exists('ppcp/operation_appointment', $rotas);
    }

    /** Indicadores, mês a mês, carga por célula, perdas por motivo e a lista "Precisa de atenção" em XLSX, CSV ou PDF. */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = sem_permissao(self::PERMISSAO, 'ppcp/home')) {
            return $negado;
        }
        $query = [];
        foreach (self::PARAMETROS as $p) {
            $valor = trim((string) $this->request->getGet($p));
            if ($valor !== '') {
                $query[$p] = $valor;
            }
        }
        $resposta = $this->curl->request('GET', 'analise_ppcp', ['http_errors' => false, 'query' => $query]);
        $status = $resposta->getStatusCode();
        $d = json_decode((string) $resposta->getBody());
        if ($status !== 200 || !isset($d->posicao)) {
            $motivo = isset($d->message) ? strip_tags(str_replace('<br>', ' ', html_entity_decode($d->message))) : '';
            return $this->response->setStatusCode($status === 403 ? 403 : 502)
                ->setBody('Não foi possível exportar a tela inicial do PPCP agora. ' . ($motivo ?: 'Volte e tente novamente.'));
        }

        $cmp = $d->comparado_com->rotulo ?? 'mês anterior';
        // [bloco, descrição, valor, comparação, detalhe]
        $linhas = [];
        $p = $d->posicao;
        $hoje = 'Posição de hoje';
        $linhas[] = [$hoje, 'OPs em aberto', $p->abertas, null, "{$p->programadas} programada(s), {$p->em_andamento} em andamento"];
        $linhas[] = [$hoje, 'Em andamento', $p->em_andamento, null, $p->pausadas ? "{$p->pausadas} pausada(s)" : ''];
        $linhas[] = [$hoje, 'Atrasadas (previsão vencida)', $p->atrasadas, null,
            ($p->atraso_mais_antigo_dias !== null ? "a mais antiga venceu há {$p->atraso_mais_antigo_dias} dia(s)" : '') . ($p->atrasadas_sem_inicio ? ", {$p->atrasadas_sem_inicio} sem nenhuma operação iniciada" : '')];
        $linhas[] = [$hoje, 'Urgentes', $p->urgentes, null, $p->urgentes_atrasadas ? "{$p->urgentes_atrasadas} atrasada(s)" : ''];
        $periodo = 'Produção do período';
        $pr = $d->producao;
        foreach (['encerradas' => 'OPs encerradas', 'produzido' => 'Quantidade produzida', 'perdido' => 'Quantidade perdida'] as $chave => $nome) {
            $i = $pr->$chave;
            $linhas[] = [$periodo, $nome, $i->valor, $i->anterior, $i->variacao === null ? '' : self::percentual($i->variacao) . ' vs ' . $cmp];
        }
        foreach (['perda_pct' => '% de perda', 'no_prazo_pct' => '% encerradas no prazo'] as $chave => $nome) {
            $i = $pr->$chave;
            $linhas[] = [$periodo, $nome, $i->valor, $i->anterior, $i->diferenca === null ? '' : self::numero($i->diferenca, 1) . ' ponto(s) vs ' . $cmp];
        }
        foreach ($d->mensal as $m) {
            $linhas[] = ['Mês a mês', self::MESES[(int) substr($m->mes, 5, 2)] . '/' . substr($m->mes, 0, 4), $m->encerradas, null,
                'Produzido ' . self::numero($m->produzido) . ', perdido ' . self::numero($m->perdido) . ", {$m->no_prazo} no prazo"];
        }
        foreach ($d->celulas as $c) {
            $linhas[] = ['Carga por célula (operações em aberto)', $c->nome, $c->operacoes, null,
                self::numero($c->horas, 1) . " h previstas, {$c->em_andamento} em andamento, {$c->ops} OP(s), {$c->de_ops_atrasadas} de OPs atrasadas"];
        }
        foreach ($d->motivos as $m) {
            $linhas[] = ['Perdas por motivo', $m->nome, $m->ocorrencias, null, 'Quantidade ' . self::numero($m->quantidade) . ", {$m->ops} OP(s)"];
        }
        foreach ($d->atencao as $o) {
            $motivos = array_filter([$o->urgente ? 'Urgente' : '', $o->atrasada ? "Atrasada há {$o->dias_atraso} dia(s)" : '']);
            $linhas[] = ['Precisa de atenção', "OP {$o->cod_producao} - {$o->produto_nome}", $o->quantidade, null,
                implode(', ', $motivos) . ' · previsão ' . self::data($o->previsao) . ' · ' . (self::SITUACOES[$o->situacao] ?? '')
                . " · {$o->finalizadas}/{$o->operacoes} operações" . ($o->celula_atual ? " · {$o->celula_atual}" : '')];
        }

        $filtros = 'Período (encerramento): ' . self::data($d->data_inicial) . ' a ' . self::data($d->data_final)
            . ' · Comparado com ' . self::data($d->comparado_com->data_inicial) . ' a ' . self::data($d->comparado_com->data_final)
            . ' · Posição em ' . self::data($d->hoje) . ($d->so_proprias ? ' · Só as OPs criadas por você' : '');
        $extra = trim((string) $this->request->getGet('filtros_texto'));
        if ($extra !== '') {
            $filtros .= ' · ' . mb_substr($extra, 0, 400);
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'ppcp-tela-inicial-' . date('Ymd-Hi');
        $titulos = ['Bloco', 'Descrição', 'Valor', ucfirst($cmp), 'Detalhe'];
        if ($formato === 'pdf') {
            $num = fn($v) => $v === null ? '' : self::numero($v, floor((float) $v) == (float) $v ? 0 : 2);
            $colunas = [['titulo' => $titulos[0]], ['titulo' => $titulos[1]], ['titulo' => $titulos[2], 'classe' => 'num direita'],
                ['titulo' => $titulos[3], 'classe' => 'num direita'], ['titulo' => $titulos[4]]];
            $saida = array_map(fn($l) => [$l[0], $l[1], $num($l[2]), $num($l[3]), $l[4]], $linhas);
            return $exportacao->pdf($arquivo, 'PPCP - Tela inicial', $colunas, $saida, $filtros, 'landscape');
        }
        $tabela = [$titulos];
        foreach ($linhas as $l) {
            $tabela[] = [$l[0], $l[1], $l[2] === null ? '' : (float) $l[2], $l[3] === null ? '' : (float) $l[3], $l[4]];
        }
        if ($formato === 'csv') {
            return $exportacao->csv($arquivo, $tabela);
        }
        return $exportacao->xlsx($arquivo, 'PPCP', $tabela, $filtros);
    }

    private static function numero($valor, int $casas = 2): string
    {
        $texto = number_format((float) $valor, $casas, ',', '.');
        return $casas ? rtrim(rtrim($texto, '0'), ',') : $texto;
    }

    private static function percentual($valor): string
    {
        return number_format((float) $valor, 1, ',', '.') . '%';
    }

    private static function data($data): string
    {
        return $data && strtotime($data) > 0 && substr($data, 0, 4) !== '0000' ? date('d/m/Y', strtotime($data)) : '';
    }
}
