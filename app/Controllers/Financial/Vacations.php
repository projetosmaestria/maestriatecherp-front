<?php

namespace App\Controllers\Financial;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Financeiro > Pagamentos > Férias > Controle de férias (TFRM_ConsultaFerias / TFRM_CadastroFerias do desktop,
 * permissão 204): listagem dos períodos aquisitivos e das férias, cadastro, exportação (o "Relatório férias
 * colaboradores" do desktop) e o aviso de férias em PDF. Os dados e as regras ficam na API /ferias.
 */
class Vacations extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Colaboradores > Permissões de Acesso > Aba Financeiro > Pagamentos > Férias > 204 - Cadastro
    private const PERMISSAO_CONSULTAR = '204.01';
    private const PERMISSAO_NOVO = '204.02';
    private const PERMISSAO_ALTERAR = '204.03';
    private const PERMISSAO_RELATORIOS = '204.05';
    private const LIMITE_PDF = 1000;

    private const ORDENACOES = [
        'codigo', 'colaborador', 'funcao', 'departamento', 'aquisicao_inicial', 'aquisicao_final', 'limite', 'dias_atraso',
        'ferias_inicial', 'ferias_final', 'dias_ferias', 'situacao', 'contratacao', 'abono_inicial',
    ];
    private const SITUACOES = ['A' => 'Aberto', 'P' => 'Parcial', 'T' => 'Total'];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Controle de férias',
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
            return redirect()->to(base_url('financial/vacations'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'financial/vacations') === false ? $anterior : base_url('modulos'));
    }

    public function index()
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->styles[] = '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css';
        // Filtro avançado: escolha de campos e valores com busca (select2)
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
        $this->scripts_m[] = '/dist/js/financial/vacations/index.js';
        return $this->tela('financial/vacations/index');
    }

    public function create()
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $this->context['pagetitle'] = 'Lançar férias';
        $this->context['codigo'] = 0;
        $this->context['colaborador'] = ctype_digit((string) $this->request->getGet('colaborador')) ? (int) $this->request->getGet('colaborador') : 0;
        $this->scripts_m[] = '/dist/js/financial/vacations/form.js';
        return $this->tela('financial/vacations/form');
    }

    public function edit($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->context['pagetitle'] = 'Alterar férias';
        $this->context['codigo'] = (int) $id;
        $this->context['colaborador'] = 0;
        $this->scripts_m[] = '/dist/js/financial/vacations/form.js';
        return $this->tela('financial/vacations/form');
    }

    /** Filtros da listagem lidos do GET (os mesmos nomes da API), só com valores válidos. */
    private function filtros(): array
    {
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $data = fn($v) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $v) ? $v : '';
        return array_filter([
            'texto' => $g('texto'),
            'situacao' => isset(self::SITUACOES[$g('situacao')]) ? $g('situacao') : '',
            'vencimento' => in_array($g('vencimento'), ['vencidos', 'a_vencer'], true) ? $g('vencimento') : '',
            'aquisicao_de' => $data($g('aquisicao_de')),
            'aquisicao_ate' => $data($g('aquisicao_ate')),
            'departamento' => ctype_digit($g('departamento')) ? $g('departamento') : '',
            'colaborador' => ctype_digit($g('colaborador')) ? $g('colaborador') : '',
            'colaboradores' => $g('colaboradores') === 'todos' ? 'todos' : '',
            'avancado' => $g('avancado'),
        ], fn($v) => $v !== '');
    }

    /**
     * Exporta o controle de férias com os filtros, o filtro avançado e a ordem da grid (o PDF segue o "Relatório
     * férias colaboradores" do desktop). GET financial/vacations/exportar/{csv|xlsx|pdf}?<filtros>&colunas=&ordem=&direcao=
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
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) || in_array($g('ordem'), explode(',', $colunas), true) ? $g('ordem') : '';
        $direcao = $g('direcao') === 'desc' ? 'desc' : 'asc';
        $filtros = $this->filtros();
        $dados = $this->consultarApi('ferias/', array_merge($filtros, array_filter(['colunas' => $formato === 'pdf' ? '' : $colunas]), [
            'offset' => 0, 'limit' => -1,
        ], $ordem !== '' ? ['ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]])] : []));
        if (!is_object($dados)) {
            return $dados;
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'controle-de-ferias-' . date('Ymd-Hi');
        $descricao = $this->descreverFiltros($filtros, $g('departamento_texto'), $g('avancado_texto'));

        if ($formato === 'pdf') {
            ini_set('memory_limit', '512M');
            if (count($dados->data) > self::LIMITE_PDF) {
                $descricao .= ' · PDF com os primeiros ' . number_format(self::LIMITE_PDF, 0, ',', '.') . ' de ' . number_format(count($dados->data), 0, ',', '.') . ' lançamentos (use a planilha para todos)';
                $dados->data = array_slice($dados->data, 0, self::LIMITE_PDF);
            }
            $colunasPdf = [
                ['titulo' => 'Cód.', 'largura' => '6%', 'classe' => 'num'], ['titulo' => 'Colaborador', 'largura' => '25%'],
                ['titulo' => 'Aquisição inicial', 'largura' => '9%'], ['titulo' => 'Aquisição final', 'largura' => '9%'],
                ['titulo' => 'Data limite', 'largura' => '9%'], ['titulo' => 'Período de gozo', 'largura' => '15%'],
                ['titulo' => 'Dias', 'largura' => '5%', 'classe' => 'num'], ['titulo' => 'Abono', 'largura' => '8%', 'classe' => 'num'],
                ['titulo' => 'Situação', 'largura' => '14%'],
            ];
            $linhas = array_map(fn($r) => [
                (string) $r->colaborador,
                ['texto' => (string) $r->colaborador_nome, 'sub' => trim(implode(' · ', array_filter([(string) $r->funcao, (string) $r->departamento])))],
                self::data($r->aquisicao_inicial), self::data($r->aquisicao_final), self::data($r->data_limite),
                $r->ferias_inicial ? self::data($r->ferias_inicial) . ' a ' . self::data($r->ferias_final) : '',
                $r->dias_ferias ? (string) $r->dias_ferias : '', $r->dias_abono ? (string) $r->dias_abono : '',
                ['texto' => self::SITUACOES[$r->situacao] ?? 'Aberto', 'cor' => $r->situacao === 'T' ? '#2e7d32' : ($r->situacao === 'P' ? '#ef6c00' : '#607d8b'),
                    'sub' => $r->dias_atraso > 0 ? 'Vencido há ' . $r->dias_atraso . ' dia' . ($r->dias_atraso > 1 ? 's' : '') : ''],
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Relatório férias colaboradores', $colunasPdf, $linhas, $descricao, 'landscape');
        }

        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('ferias', explode(',', $colunas), $dados->data, $colunasTexto, [
                'colaborador' => fn($c) => [['Cód. colaborador', fn($r) => (int) $r->colaborador, false], [$c->rotulo, fn($r) => (string) $r->colaborador_nome, true]],
                'situacao' => fn($c) => [[$c->rotulo, fn($r) => self::SITUACOES[$r->situacao] ?? 'Aberto', true]],
                'atraso' => fn($c) => [[$c->rotulo, fn($r) => (int) $r->dias_atraso, false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Controle de férias', $linhas, $descricao, $colunasTexto, 'C2');
            }
        }
        $linhas = [['Código', 'Cód. colaborador', 'Colaborador', 'Função', 'Departamento', 'Aquisição inicial', 'Aquisição final', 'Data limite',
            'Dias vencido', 'Gozo inicial', 'Gozo final', 'Dias', 'Abono inicial', 'Abono final', 'Dias de abono', 'Situação']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->codigo, (int) $r->colaborador, (string) $r->colaborador_nome, (string) $r->funcao, (string) $r->departamento,
                self::data($r->aquisicao_inicial), self::data($r->aquisicao_final), self::data($r->data_limite), (int) $r->dias_atraso,
                self::data($r->ferias_inicial), self::data($r->ferias_final), (int) $r->dias_ferias, self::data($r->abono_inicial), self::data($r->abono_final),
                (int) $r->dias_abono, self::SITUACOES[$r->situacao] ?? 'Aberto'];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Controle de férias', $linhas, $descricao, [], 'C2');
    }

    /** Aviso de férias em PDF (relatorioAvisoFerias.fr3 do desktop). GET financial/vacations/aviso/{id} */
    public function aviso($id)
    {
        if (!ctype_digit((string) $id)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao(self::PERMISSAO_RELATORIOS)) {
            return $negado;
        }
        $resposta = $this->curl->request('GET', 'ferias/' . (int) $id . '/aviso', ['http_errors' => false]);
        $f = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 404) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($resposta->getStatusCode() !== 200 || !isset($f->codigo)) {
            return $this->response->setStatusCode(in_array($resposta->getStatusCode(), [403, 422], true) ? $resposta->getStatusCode() : 502)
                ->setBody(strip_tags($f->message ?? 'Não foi possível gerar o aviso de férias agora. Volte e tente novamente.'));
        }
        $exportacao = new Exportacao($this->curl);
        $html = view('financial/vacations/aviso_pdf', [
            'f' => $f,
            'logo' => !empty($f->empresa->filial) ? $exportacao->logoDaEmpresa($f->empresa->filial) : null,
            'emissao' => date('d/m/Y H:i'),
        ]);
        return $exportacao->pdfHtml('aviso-de-ferias-' . (int) $f->colaborador . '-' . (int) $f->codigo, $html, 'portrait',
            'Maestria ERP · Aviso de férias · emitido em ' . date('d/m/Y H:i'));
    }

    /** GET na API; devolve os dados ou a resposta de erro pronta para o navegador. */
    private function consultarApi(string $rota, array $query)
    {
        $resposta = $this->curl->request('GET', $rota, ['http_errors' => false, 'query' => $query]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())->setBody(strip_tags($dados->message ?? 'Filtro inválido.') . ' Volte, ajuste e tente de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar o arquivo do controle de férias agora. Volte e tente novamente.');
        }
        return $dados;
    }

    private function descreverFiltros(array $f, string $departamentoTexto, string $avancadoTexto): string
    {
        $partes = [];
        if (isset($f['situacao'])) $partes[] = 'Situação: ' . mb_strtolower(self::SITUACOES[$f['situacao']]);
        if (isset($f['vencimento'])) $partes[] = $f['vencimento'] === 'vencidos' ? '*somente vencidos*' : 'A vencer';
        if (isset($f['aquisicao_de']) || isset($f['aquisicao_ate'])) {
            $partes[] = 'Fim do período aquisitivo' . (isset($f['aquisicao_de']) ? ' de ' . self::data($f['aquisicao_de']) : '') . (isset($f['aquisicao_ate']) ? ' até ' . self::data($f['aquisicao_ate']) : '');
        }
        if (isset($f['departamento'])) $partes[] = 'Departamento: ' . ($departamentoTexto !== '' ? $departamentoTexto : $f['departamento']);
        if (isset($f['colaborador'])) $partes[] = 'Colaborador: ' . $f['colaborador'];
        $partes[] = isset($f['colaboradores']) ? 'Inclui colaboradores inativos e desligados' : 'Só colaboradores ativos';
        if (isset($f['texto'])) $partes[] = 'Busca: "' . $f['texto'] . '"';
        if (isset($f['avancado'])) $partes[] = 'Filtro avançado: ' . mb_strimwidth($avancadoTexto !== '' ? $avancadoTexto : 'sim', 0, 400, '…');
        return implode(' · ', $partes);
    }

    public static function data($valor): string
    {
        $v = (string) $valor;
        return preg_match('/^(\d{4})-(\d{2})-(\d{2})/', $v, $m) ? "$m[3]/$m[2]/$m[1]" : '';
    }

    public static function moeda($valor): string
    {
        return number_format((float) $valor, 2, ',', '.');
    }

    private function tela(string $view)
    {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
