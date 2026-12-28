<?php

namespace App\Controllers\Bi;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * BI > Planejamento estratégico: painel dos indicadores por nível de gestão (GET /bi/planejamento/painel) e a
 * configuração de cada empresa (GET/PUT /bi/planejamento/configuracao).
 * Permissões: 1078 - Planejamento estratégico (.01 Consultar, .02 Exportar) e 1080 - Metas e indicadores
 * (.01 Consultar, .02 Alterar indicadores e responsáveis, .03 Alterar metas, .04 Alterar pesos de influência).
 */
class PlanejamentoEstrategico extends BaseController
{
    private const VOLTAR = 'crm/home';
    private const SITUACOES = [
        'NA_META' => 'Na meta', 'ATENCAO' => 'Atenção', 'FORA_DA_META' => 'Fora da meta',
        'SEM_META' => 'Sem meta', 'SEM_DADOS' => 'Sem dados', 'PENDENTE' => 'Pendente',
    ];
    private const MESES = ['', 'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

    protected $curl;

    public function __construct()
    {
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    private function contexto(string $titulo, array $scripts, string $modulo): array
    {
        $css = '/dist/css/bi/planejamento_estrategico.css';
        return [
            'pagetitle' => $titulo,
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'styles' => ['/plugins/toastr/toastr.min.css', $css . '?' . @filemtime(FCPATH . ltrim($css, '/'))],
            'scripts' => array_merge(['/plugins/toastr/toastr.min.js'], $scripts),
            'scripts_m' => ['/dist/js/bi/planejamento_estrategico/' . $modulo . '.js'],
        ];
    }

    /** Painel de indicadores: mapa, por nível de gestão e catálogo. */
    public function index()
    {
        if ($negado = sem_permissao('1078.01', self::VOLTAR)) {
            return $negado;
        }
        return view('bi/planejamento_estrategico/index', $this->contexto('Planejamento estratégico', ['/plugins/chart.js/Chart.min.js'], 'index'));
    }

    /** Metas e indicadores: o que a empresa acompanha, responsáveis, metas do ano e pesos de influência. */
    public function metas()
    {
        if ($negado = sem_permissao('1080.01', self::VOLTAR)) {
            return $negado;
        }
        return view('bi/planejamento_estrategico/metas', $this->contexto('Metas e indicadores', [], 'metas'));
    }

    /** Indicadores do painel (empresa e mês escolhidos) em XLSX, CSV ou PDF. */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = sem_permissao('1078.02', 'bi/planejamento_estrategico')) {
            return $negado;
        }
        $query = [];
        foreach (['filial', 'competencia'] as $p) {
            $valor = trim((string) $this->request->getGet($p));
            if ($valor !== '') {
                $query[$p] = $valor;
            }
        }
        $resposta = $this->curl->request('GET', 'bi/planejamento/painel', ['http_errors' => false, 'query' => $query]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($dados->indicadores)) {
            $motivo = isset($dados->message) ? strip_tags(str_replace('<br>', ' ', $dados->message)) : '';
            return $this->response->setStatusCode(in_array($resposta->getStatusCode(), [403, 404, 422], true) ? $resposta->getStatusCode() : 502)
                ->setBody('Não foi possível gerar a exportação do planejamento estratégico agora. ' . ($motivo ?: 'Volte e tente novamente.'));
        }

        $niveis = [];
        foreach ($dados->niveis ?? [] as $n) {
            $niveis[$n->chave] = $n->nome;
        }
        $perspectivas = [];
        foreach ($dados->perspectivas ?? [] as $p) {
            $perspectivas[$p->chave] = $p->nome;
        }
        $nomes = [];
        foreach ($dados->indicadores as $i) {
            $nomes[$i->chave] = $i->nome;
        }

        // [nível, indicador, área, perspectiva, responsável, unidade, sentido, realizado, meta, atingimento, situação, influencia]
        $linhas = [];
        foreach ($dados->indicadores as $i) {
            $influencia = [];
            foreach ($i->influencia ?? [] as $l) {
                $influencia[] = ($nomes[$l->destino] ?? $l->destino) . ' (' . self::numero($l->peso, 0) . ')';
            }
            $linhas[] = [
                $niveis[$i->nivel] ?? $i->nivel,
                $i->nome,
                $i->area ?? '',
                $perspectivas[$i->perspectiva] ?? $i->perspectiva,
                isset($i->responsavel->nome) ? $i->responsavel->nome : '',
                self::unidade($i->unidade),
                $i->sentido === 'MENOR' ? 'Menor é melhor' : 'Maior é melhor',
                $i->valor,
                $i->meta,
                $i->atingimento,
                self::SITUACOES[$i->situacao] ?? $i->situacao,
                implode('; ', $influencia),
            ];
        }

        $mes = self::MESES[(int) substr((string) $dados->competencia, 5, 2)] . ' de ' . substr((string) $dados->competencia, 0, 4);
        $filtros = 'Empresa: ' . $dados->filial . ' · Mês: ' . $mes
            . ' (de ' . self::data($dados->inicio) . ' a ' . self::data($dados->fim) . ')'
            . ' · Tipo de sistema: ' . (isset($dados->perfil->nome) ? $dados->perfil->nome : 'não escolhido');
        $empresa = trim((string) $this->request->getGet('empresa_texto'));
        if ($empresa !== '') {
            $filtros = 'Empresa: ' . mb_substr($empresa, 0, 120) . mb_substr($filtros, mb_strlen('Empresa: ' . $dados->filial));
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'planejamento-estrategico-' . str_replace('-', '', (string) $dados->competencia) . '-' . date('Ymd-Hi');
        $titulo = 'Planejamento estratégico: indicadores';
        if ($formato === 'pdf') {
            $colunas = [['titulo' => 'Nível'], ['titulo' => 'Indicador'], ['titulo' => 'Área'], ['titulo' => 'Responsável'],
                ['titulo' => 'Realizado', 'classe' => 'num direita'], ['titulo' => 'Meta', 'classe' => 'num direita'],
                ['titulo' => 'Atingimento', 'classe' => 'num direita'], ['titulo' => 'Situação']];
            $comUnidade = static function ($valor, $unidade) {
                if ($valor === null) {
                    return '';
                }
                $texto = self::numero($valor, 2);
                return $unidade === 'R$' ? 'R$ ' . $texto : $texto . ($unidade === '%' ? '%' : ($unidade !== '' ? ' ' . $unidade : ''));
            };
            $saida = array_map(static fn ($l) => [$l[0], $l[1], $l[2], $l[4], $comUnidade($l[7], $l[5]), $comUnidade($l[8], $l[5]),
                $l[9] === null ? '' : self::numero($l[9], 1) . '%', $l[10]], $linhas);
            return $exportacao->pdf($arquivo, $titulo, $colunas, $saida, $filtros, 'landscape');
        }
        $tabela = [['Nível', 'Indicador', 'Área', 'Perspectiva', 'Responsável', 'Unidade', 'Sentido', 'Realizado', 'Meta', 'Atingimento (%)', 'Situação', 'Influencia (peso)']];
        foreach ($linhas as $l) {
            foreach ([7, 8, 9] as $c) {
                $l[$c] = $l[$c] === null ? '' : (float) $l[$c];
            }
            $tabela[] = $l;
        }
        if ($formato === 'csv') {
            return $exportacao->csv($arquivo, $tabela);
        }
        return $exportacao->xlsx($arquivo, $titulo, $tabela, $filtros);
    }

    private static function unidade($unidade): string
    {
        return ['moeda' => 'R$', 'percentual' => '%', 'dias' => 'dias', 'horas' => 'h', 'numero' => ''][$unidade] ?? '';
    }

    private static function numero($valor, int $casas): string
    {
        return number_format((float) $valor, $casas, ',', '.');
    }

    private static function data($data): string
    {
        return $data && strtotime($data) > 0 ? date('d/m/Y', strtotime($data)) : '';
    }
}
