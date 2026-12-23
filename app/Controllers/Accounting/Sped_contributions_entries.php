<?php

namespace App\Controllers\Accounting;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Contábil e Escrita > SPED > Gerar SPED PIS/COFINS > Lançamentos: o que não vem das notas (outras receitas e créditos,
 * depreciação e imobilizado, retenções, deduções, ajustes e uso do crédito). Monta as páginas e a exportação; a gravação é
 * feita pelo JS na API (/contabil_sped_contribuicoes/lancamentos), que confere a permissão de novo.
 *
 * Permissão 383.01, a mesma da geração do arquivo.
 */
class Sped_contributions_entries extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    private const PERMISSAO = '383.01';
    private const ORDENACOES = ['descricao', 'competencia', 'competencia_fim', 'empresa', 'tipo', 'valor', 'pis', 'cofins', 'participante', 'documento', 'cst', 'natureza_credito', 'conta', 'codigo'];
    private const TIPOS = [
        'OUTRA_OPERACAO' => 'Outra receita ou crédito', 'DEPRECIACAO' => 'Depreciação ou amortização', 'AQUISICAO_IMOBILIZADO' => 'Aquisição de imobilizado', 'RETENCAO' => 'Retenção na fonte', 'DEDUCAO' => 'Dedução',
        'AJUSTE_CREDITO' => 'Ajuste do crédito', 'AJUSTE_CONTRIBUICAO' => 'Ajuste da contribuição', 'USO_CREDITO' => 'Ressarcimento ou compensação',
    ];
    private const TELA = 'accounting/sped_contributions_entries';

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Lançamentos do PIS/COFINS',
            'controller' => '\App\Controllers\Accounting\Sped_contributions', // o menu destaca Gerar SPED PIS/COFINS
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
            '/plugins/select2/js/i18n/pt-BR.js'
        );
        $this->scripts_m[] = '/dist/js/accounting/sped_contributions_entries/index.js';
        return $this->tela('index');
    }

    public function create() {
        return $this->formulario('', 'create');
    }

    public function edit($id) {
        return $this->formulario($id, 'edit');
    }

    public function view($id) {
        return $this->formulario($id, 'view');
    }

    private function formulario($id, string $modo) {
        if ($negado = $this->semPermissao(self::PERMISSAO)) {
            return $negado;
        }
        $this->context['id'] = $id;
        $this->scripts_m[] = '/dist/js/accounting/sped_contributions_entries/' . $modo . '.js';
        return $this->tela('form');
    }

    /**
     * Exporta os lançamentos da listagem.
     * GET accounting/sped_contributions_entries/exportar/{csv|xlsx|pdf}?texto=&filial=&tipo=&mes_inicial=&mes_final=&avancado=&colunas=&ordem=&direcao=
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
        $mesValido = fn($nome) => preg_match('/^\d{4}-\d{2}$/', $this->parametro($nome)) ? $this->parametro($nome) : '';
        $filtros = [
            'texto' => $this->parametro('texto'),
            'filial' => preg_match('/^\d+$/', $this->parametro('filial')) ? $this->parametro('filial') : '',
            'tipo' => isset(self::TIPOS[$this->parametro('tipo')]) ? $this->parametro('tipo') : '',
            'mes_inicial' => $mesValido('mes_inicial'),
            'mes_final' => $mesValido('mes_final'),
            'avancado' => $this->parametro('avancado'),
        ];
        $colunas = preg_match('/^[a-z_,]+$/', $this->parametro('colunas')) ? $this->parametro('colunas') : '';
        $ordem = in_array($this->parametro('ordem'), self::ORDENACOES, true) ? $this->parametro('ordem') : 'competencia';
        $direcao = $this->parametro('direcao') === 'asc' ? 'asc' : 'desc';
        [$dados, $erro] = $this->buscar('contabil_sped_contribuicoes/lancamentos', array_filter($filtros + ['colunas' => $colunas], fn($v) => $v !== '')
            + ['ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]])]);
        if ($erro) {
            return $erro;
        }

        $exportacao = new Exportacao($this->curl);
        $titulo = 'Lançamentos do SPED PIS/COFINS';
        $arquivo = 'lancamentos-pis-cofins-' . date('Ymd-Hi');
        $moeda = fn($v) => number_format((float) $v, 2, ',', '.');
        $mes = fn($v) => $v ? substr($v, 5, 2) . '/' . substr($v, 0, 4) : '';
        $descricao = $this->descreverFiltros($filtros);

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Lançamento', 'largura' => '34%'],
                ['titulo' => 'Mês', 'largura' => '12%'],
                ['titulo' => 'Empresa', 'largura' => '21%'],
                ['titulo' => 'Valor', 'largura' => '11%', 'classe' => 'num'],
                ['titulo' => 'PIS', 'largura' => '11%', 'classe' => 'num'],
                ['titulo' => 'COFINS', 'largura' => '11%', 'classe' => 'num'],
            ];
            $linhas = array_map(fn($r) => [
                ['texto' => (string) $r->descricao, 'sub' => (string) $r->tipo_nome], ['texto' => $mes($r->competencia), 'sub' => $r->competencia_fim ? 'até ' . $mes($r->competencia_fim) : ''], (string) $r->empresa,
                $moeda($r->valor), $moeda($r->valor_pis), $moeda($r->valor_cofins),
            ], $dados->data);
            return $exportacao->pdf($arquivo, $titulo, $colunasPdf, $linhas, $descricao, 'landscape');
        }

        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('contabil_sped_contribuicoes_lancamentos', explode(',', $colunas), $dados->data, $colunasTexto, [
                'lancamento' => fn($c) => [['Lançamento', fn($r) => (string) $r->descricao, true], ['Tipo', fn($r) => (string) $r->tipo_nome, true]],
                'mes' => fn($c) => [[$c->rotulo, fn($r) => $mes($r->{$c->dado} ?? ''), true]],
                'codigo' => fn($c) => [['Código', fn($r) => (int) $r->codigo, false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, $colunasTexto, 'B2');
            }
        }

        $linhas = [['Código', 'Lançamento', 'Tipo', 'Mês', 'Repete até', 'Empresa', 'Cliente ou fornecedor', 'CNPJ', 'Documento', 'CST', 'Natureza do crédito', 'Valor', 'PIS', 'COFINS', 'Conta contábil']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->codigo, (string) $r->descricao, (string) $r->tipo_nome, $mes($r->competencia), $mes($r->competencia_fim), (string) $r->empresa, (string) $r->participante_nome, (string) $r->cnpj, (string) $r->documento, (string) $r->cst,
                (string) $r->natureza_credito_nome, (float) $r->valor, (float) $r->valor_pis, (float) $r->valor_cofins, (string) $r->conta_nome];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, [2, 4, 5, 8, 9, 10, 15], 'C2');
    }

    private function parametro(string $nome): string
    {
        return trim((string) $this->request->getGet($nome));
    }

    /** Dados da API ou a resposta de erro para o navegador: [dados, erro]. */
    private function buscar(string $url, array $query): array
    {
        $resposta = $this->curl->request('GET', $url, ['http_errors' => false, 'timeout' => 120, 'query' => $query + ['offset' => 0, 'limit' => -1]]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [404, 422], true)) {
            return [null, $this->response->setStatusCode($resposta->getStatusCode())->setBody(esc(strip_tags($dados->message ?? 'Filtro inválido.')) . ' Volte, ajuste o filtro e exporte de novo.')];
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return [null, $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação dos lançamentos agora. Volte e tente novamente.')];
        }
        return [$dados, null];
    }

    private function descreverFiltros(array $f): string
    {
        $mes = fn($v) => substr($v, 5) . '/' . substr($v, 0, 4);
        $partes = [];
        if ($f['texto'] !== '') $partes[] = 'Busca: "' . $f['texto'] . '"';
        if ($f['filial'] !== '') $partes[] = 'Empresa: ' . ($this->parametro('filial_texto') ?: $f['filial']);
        if ($f['tipo'] !== '') $partes[] = 'Tipo: ' . self::TIPOS[$f['tipo']];
        if ($f['mes_inicial'] !== '') $partes[] = 'A partir de ' . $mes($f['mes_inicial']);
        if ($f['mes_final'] !== '') $partes[] = 'Até ' . $mes($f['mes_final']);
        if ($f['avancado'] !== '') $partes[] = 'Filtro avançado: ' . mb_strimwidth($this->parametro('avancado_texto') ?: 'sim', 0, 400, '…');
        return $partes ? implode(' · ', $partes) : 'Todos os lançamentos';
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view(self::TELA . '/' . $view, $this->context);
    }
}
