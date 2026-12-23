<?php

namespace App\Controllers\Accounting;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Contábil e Escrita > SPED > Gerar SPED PIS/COFINS (EFD Contribuições; SAX desktop: CONTABIL/GerarSpedContribuicoes). Um
 * arquivo por CNPJ, com todas as empresas da mesma raiz. Monta a página do histórico das gerações, a das contas, naturezas da
 * receita e saldo inicial, e a exportação; a conferência, a geração (em segundo plano, com aviso no sino), o download e a
 * marcação de transmitido são feitos pelo JS na API (/contabil_sped_contribuicoes), que confere as permissões de novo.
 *
 * Permissões, as mesmas do SPED Fiscal: 383.01 abre, gera, baixa e exporta; 383.03 marca como transmitido.
 */
class Sped_contributions extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    private const PERMISSAO = '383.01';
    private const ORDENACOES = ['periodo', 'empresa', 'finalidade', 'situacao', 'pis', 'cofins', 'data_inicio', 'usuario', 'data_transmissao', 'recibo',
        'regime', 'versao_leiaute', 'linhas', 'tamanho', 'nome_arquivo', 'data_fim', 'codigo'];
    private const SITUACOES = ['PROCESSANDO' => 'Gerando', 'CONCLUIDA' => 'Concluídos', 'ERRO' => 'Com erro', 'TRANSMITIDA' => 'Transmitidos'];
    private const FINALIDADES = ['ORIGINAL' => 'Original', 'RETIFICADORA' => 'Retificadora'];
    private const TELA = 'accounting/sped_contributions';

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Gerar SPED PIS/COFINS',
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
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, self::TELA) === false ? $anterior : base_url('modulos'));
    }

    public function index() {
        if ($negado = $this->semPermissao(self::PERMISSAO)) {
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
            '/plugins/select2/js/i18n/pt-BR.js',
        );
        $this->scripts_m[] = '/dist/js/accounting/sped_contributions/index.js';
        return $this->tela('index');
    }

    /** Contas contábeis, naturezas das receitas sem tributação e saldo inicial dos créditos, por CNPJ. */
    public function settings() {
        if ($negado = $this->semPermissao(self::PERMISSAO)) {
            return $negado;
        }
        $this->context['pagetitle'] = 'Contas, naturezas e saldo do PIS/COFINS';
        $this->scripts_m[] = '/dist/js/accounting/sped_contributions/settings.js';
        return $this->tela('settings');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view(self::TELA . '/' . $view, $this->context);
    }

    /** Data da API ('AAAA-MM-DD' ou 'AAAA-MM-DD HH:MM', já no horário de Brasília). */
    private static function dataHora($valor): string
    {
        return preg_match('/^(\d{4})-(\d{2})-(\d{2})(?: (\d{2}:\d{2}))?/', (string) $valor, $p) ? "$p[3]/$p[2]/$p[1]" . (isset($p[4]) ? " $p[4]" : '') : '';
    }

    private static function moeda($valor): string
    {
        return $valor === null ? '' : number_format((float) $valor, 2, ',', '.');
    }

    private static function tamanho($bytes): string
    {
        $b = (float) $bytes;
        if ($b <= 0) {
            return '';
        }
        return $b >= 1048576 ? number_format($b / 1048576, 1, ',', '.') . ' MB' : number_format($b / 1024, 0, ',', '.') . ' KB';
    }

    /**
     * Exporta o histórico das gerações com os mesmos filtros e ordem da listagem.
     * GET accounting/sped_contributions/exportar/{csv|xlsx|pdf}?texto=&filial=&periodo_inicio=&periodo_fim=&situacao=&finalidade=&avancado=&colunas=&ordem=&direcao=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao(self::PERMISSAO)) {
            return $negado;
        }

        $g = fn($nome) => trim((string) $this->request->getGet($nome));
        $mes = fn($v) => preg_match('/^\d{4}-\d{2}$/', $v) ? $v : '';
        $f = [
            'texto' => $g('texto'),
            'filial' => preg_match('/^\d+$/', $g('filial')) ? $g('filial') : '',
            'filial_texto' => $g('filial_texto'),
            'periodo_inicio' => $mes($g('periodo_inicio')),
            'periodo_fim' => $mes($g('periodo_fim')),
            'situacao' => isset(self::SITUACOES[$g('situacao')]) ? $g('situacao') : '',
            'finalidade' => isset(self::FINALIDADES[$g('finalidade')]) ? $g('finalidade') : '',
            'avancado' => $g('avancado'),
            'avancado_texto' => $g('avancado_texto'),
        ];
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = $g('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'periodo';
        $direcao = $g('direcao') === 'asc' ? 'asc' : 'desc';

        $resposta = $this->curl->request('GET', 'contabil_sped_contribuicoes/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_filter([
                'filial' => $f['filial'], 'periodo_inicio' => $f['periodo_inicio'], 'periodo_fim' => $f['periodo_fim'],
                'situacao' => $f['situacao'], 'finalidade' => $f['finalidade'], 'avancado' => $f['avancado'], 'colunas' => $colunas,
            ], fn($v) => $v !== '') + [
                'texto' => $f['texto'],
                'offset' => 0,
                'limit' => -1,
                'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação das gerações do SPED PIS/COFINS agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'sped-pis-cofins-geracoes-' . date('Ymd-Hi');
        $descricao = $this->descreverFiltros($f);
        $cores = ['PROCESSANDO' => '#fef3c7', 'CONCLUIDA' => '#dbeafe', 'ERRO' => '#fee2e2', 'TRANSMITIDA' => '#dcfce7'];

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Período', 'largura' => '10%'],
                ['titulo' => 'Empresa', 'largura' => '22%'],
                ['titulo' => 'Finalidade', 'largura' => '9%'],
                ['titulo' => 'Situação', 'largura' => '10%'],
                ['titulo' => 'Gerado em', 'largura' => '14%'],
                ['titulo' => 'PIS a pagar', 'largura' => '11%', 'classe' => 'num'],
                ['titulo' => 'COFINS a pagar', 'largura' => '12%', 'classe' => 'num'],
                ['titulo' => 'Transmitido em', 'largura' => '12%'],
            ];
            $linhas = array_map(fn($r) => [
                ['texto' => (string) $r->periodo, 'sub' => (string) ($r->regime_nome ?? '')],
                (string) ($r->empresa ?? ''),
                (string) ($r->finalidade_nome ?? ''),
                ['texto' => (string) ($r->situacao_nome ?? ''), 'cor' => $cores[$r->situacao ?? ''] ?? '#e5e7eb'],
                ['texto' => self::dataHora($r->data_inicio ?? ''), 'sub' => (string) ($r->usuario_nome ?? '')],
                self::moeda($r->pis),
                self::moeda($r->cofins),
                self::dataHora($r->data_transmissao ?? ''),
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Gerações do SPED PIS/COFINS', $colunasPdf, $linhas, $descricao, 'landscape');
        }

        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('contabil_sped_contribuicoes', explode(',', $colunas), $dados->data, $colunasTexto, [
                'periodo' => fn($c) => [['Período', fn($r) => (string) $r->periodo, true]],
                'finalidade' => fn($c) => [[$c->rotulo, fn($r) => (string) ($r->finalidade_nome ?? ''), false]],
                'situacao' => fn($c) => [[$c->rotulo, fn($r) => (string) ($r->situacao_nome ?? ''), false]],
                'data_hora' => fn($c) => [[$c->rotulo, fn($r) => self::dataHora($r->{$c->dado} ?? ''), false]],
                'tamanho' => fn($c) => [[$c->rotulo . ' (bytes)', fn($r) => (int) ($r->tamanho ?? 0), false]],
                'codigo' => fn($c) => [['Código', fn($r) => (int) $r->id, false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'SPED PIS/COFINS', $linhas, $descricao, $colunasTexto, 'B2');
            }
        }

        $linhas = [['Código', 'Período', 'Empresa', 'Finalidade', 'Situação', 'Gerado em', 'Gerado por', 'Concluído em', 'Leiaute', 'Regime',
            'PIS a pagar', 'COFINS a pagar', 'Linhas', 'Tamanho', 'Arquivo', 'SHA-256', 'Transmitido em', 'Recibo']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->id, (string) $r->periodo, (string) ($r->empresa ?? ''), (string) ($r->finalidade_nome ?? ''), (string) ($r->situacao_nome ?? ''),
                self::dataHora($r->data_inicio ?? ''), (string) ($r->usuario_nome ?? ''), self::dataHora($r->data_fim ?? ''), (string) ($r->versao_leiaute ?? ''),
                (string) ($r->regime_nome ?? ''), (float) ($r->pis ?? 0), (float) ($r->cofins ?? 0), (int) ($r->linhas ?? 0), self::tamanho($r->tamanho ?? 0), (string) ($r->nome_arquivo ?? ''), (string) ($r->sha256 ?? ''),
                self::dataHora($r->data_transmissao ?? ''), (string) ($r->recibo ?? '')];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'SPED PIS/COFINS', $linhas, $descricao, [2, 9, 16, 18], 'C2');
    }

    private function descreverFiltros(array $f): string
    {
        $partes = [];
        if ($f['texto'] !== '') {
            $partes[] = 'Busca: "' . $f['texto'] . '"';
        }
        if ($f['filial'] !== '') {
            $partes[] = 'Empresa: ' . ($f['filial_texto'] !== '' ? $f['filial_texto'] : $f['filial']);
        }
        $mesBr = fn($v) => substr($v, 5, 2) . '/' . substr($v, 0, 4);
        if ($f['periodo_inicio'] !== '' && $f['periodo_inicio'] === $f['periodo_fim']) {
            $partes[] = 'Período ' . $mesBr($f['periodo_inicio']);
        } else {
            if ($f['periodo_inicio'] !== '') {
                $partes[] = 'A partir de ' . $mesBr($f['periodo_inicio']);
            }
            if ($f['periodo_fim'] !== '') {
                $partes[] = 'Até ' . $mesBr($f['periodo_fim']);
            }
        }
        if ($f['situacao'] !== '') {
            $partes[] = self::SITUACOES[$f['situacao']];
        }
        if ($f['finalidade'] !== '') {
            $partes[] = self::FINALIDADES[$f['finalidade']];
        }
        if ($f['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($f['avancado_texto'] !== '' ? $f['avancado_texto'] : 'sim', 0, 400, '…');
        }
        return $partes ? implode(' · ', $partes) : 'Todas as gerações';
    }
}
