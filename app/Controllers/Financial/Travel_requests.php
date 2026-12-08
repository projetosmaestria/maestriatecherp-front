<?php

namespace App\Controllers\Financial;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Financeiro > Pagamentos > Solicitação de viagem (SolicitacaoViagem / CadSolicitacaoViagem do desktop, permissão
 * 201): listagem com aprovação, rejeição e estorno, cadastro (com as despesas) e exportação. Os dados e as regras ficam
 * na API /solicitacao_viagem, que também decide quem vê o quê (as próprias; todas com 201.01 ou 201.02).
 */
class Travel_requests extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Colaboradores > Permissões de Acesso > Aba Financeiro > Pagamentos > 201 - Solicitação de Viagem
    private const PERMISSAO_SOLICITAR = '201.04';
    private const LIMITE_PDF = 1000;

    private const ORDENACOES = [
        'codigo', 'cadastro', 'empresa', 'solicitante', 'destino', 'saida', 'retorno', 'valor', 'adiantamento', 'veiculo', 'status',
        'pagamento', 'dias', 'alteracao',
    ];
    private const STATUS = ['AGUARDANDO' => 'Aguardando', 'APROVADA' => 'Aprovada', 'REJEITADA' => 'Rejeitada'];
    private const CORES = ['AGUARDANDO' => '#ef6c00', 'APROVADA' => '#2e7d32', 'REJEITADA' => '#c62828'];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Solicitação de viagem',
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
        return redirect()->to(base_url('financial/travel_requests'));
    }

    public function index()
    {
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
        $this->scripts_m[] = '/dist/js/financial/travel_requests/index.js';
        return $this->tela('financial/travel_requests/index');
    }

    public function create()
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_SOLICITAR)) {
            return $negado;
        }
        return $this->formulario('Nova solicitação de viagem', 0, false);
    }

    public function edit($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_SOLICITAR)) {
            return $negado;
        }
        return $this->formulario('Alterar solicitação de viagem', (int) $id, false);
    }

    /** Consulta (o "Alterar" do desktop abre só para ver quando a solicitação não aguarda mais ou sem a 201.04). */
    public function view($id)
    {
        return $this->formulario('Solicitação de viagem', (int) $id, true);
    }

    private function formulario(string $titulo, int $codigo, bool $somenteLeitura)
    {
        $this->context['pagetitle'] = $titulo;
        $this->context['codigo'] = $codigo;
        $this->context['somente_leitura'] = $somenteLeitura;
        $this->scripts_m[] = '/dist/js/financial/travel_requests/form.js';
        return $this->tela('financial/travel_requests/form');
    }

    /** Filtros da listagem lidos do GET (os mesmos nomes da API), só com valores válidos. */
    private function filtros(): array
    {
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $data = fn($v) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $v) ? $v : '';
        $status = implode(',', array_filter(explode(',', strtoupper($g('status'))), fn($s) => isset(self::STATUS[$s])));
        return array_filter([
            'texto' => $g('texto'),
            'status' => $status,
            'empresa' => ctype_digit($g('empresa')) ? $g('empresa') : '',
            'solicitante' => ctype_digit($g('solicitante')) ? $g('solicitante') : '',
            'visao' => $g('visao') === 'minhas' ? 'minhas' : '',
            'saida_de' => $data($g('saida_de')),
            'saida_ate' => $data($g('saida_ate')),
            'adiantamento' => in_array($g('adiantamento'), ['S', 'N'], true) ? $g('adiantamento') : '',
            'veiculo' => in_array($g('veiculo'), ['S', 'N'], true) ? $g('veiculo') : '',
            'avancado' => $g('avancado'),
        ], fn($v) => $v !== '');
    }

    /**
     * Exporta as solicitações com os filtros, o filtro avançado e a ordem da grid (no lugar do botão Relatório do
     * desktop, que não fazia nada). GET financial/travel_requests/exportar/{csv|xlsx|pdf}?<filtros>&colunas=&ordem=&direcao=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) ? $g('ordem') : '';
        $direcao = $g('direcao') === 'asc' ? 'asc' : 'desc';
        $filtros = $this->filtros();
        $dados = $this->consultarApi(array_merge($filtros, array_filter(['colunas' => $formato === 'pdf' ? '' : $colunas]), [
            'offset' => 0, 'limit' => -1,
        ], $ordem !== '' ? ['ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]])] : []));
        if (!is_object($dados)) {
            return $dados;
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'solicitacoes-de-viagem-' . date('Ymd-Hi');
        $descricao = $this->descreverFiltros($filtros, $g('empresa_texto'), $g('avancado_texto'));
        $status = fn($r) => self::STATUS[$r->status] ?? 'Aguardando';
        $quando = fn($d, $h) => trim(self::data($d) . ' ' . (string) $h);

        if ($formato === 'pdf') {
            ini_set('memory_limit', '512M');
            if (count($dados->data) > self::LIMITE_PDF) {
                $descricao .= ' · PDF com as primeiras ' . number_format(self::LIMITE_PDF, 0, ',', '.') . ' de ' . number_format(count($dados->data), 0, ',', '.') . ' solicitações (use a planilha para todas)';
                $dados->data = array_slice($dados->data, 0, self::LIMITE_PDF);
            }
            $colunasPdf = [
                ['titulo' => 'Cód.', 'largura' => '5%', 'classe' => 'num'], ['titulo' => 'Data', 'largura' => '7%'],
                ['titulo' => 'Solicitante', 'largura' => '20%'], ['titulo' => 'Destino', 'largura' => '18%'],
                ['titulo' => 'Saída', 'largura' => '10%'], ['titulo' => 'Retorno', 'largura' => '10%'],
                ['titulo' => 'Valor', 'largura' => '9%', 'classe' => 'num'], ['titulo' => 'Adiant.', 'largura' => '6%'],
                ['titulo' => 'Veículo', 'largura' => '6%'], ['titulo' => 'Situação', 'largura' => '9%'],
            ];
            $linhas = array_map(fn($r) => [
                (string) $r->codigo, self::data($r->cadastro),
                ['texto' => (string) $r->colaborador_nome, 'sub' => trim((string) $r->empresa_nome)],
                (string) $r->destino, $quando($r->data_saida, $r->hora_saida), $quando($r->data_retorno, $r->hora_retorno),
                self::moeda($r->valor_total), $r->solicita_adiantamento === 'S' ? 'Sim' : 'Não', $r->solicita_veiculo === 'S' ? 'Sim' : 'Não',
                ['texto' => $status($r), 'cor' => self::CORES[$r->status] ?? '#607d8b', 'sub' => $r->pagamento ? 'Contas a pagar ' . $r->pagamento : ''],
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Solicitações de viagem', $colunasPdf, $linhas, $descricao, 'landscape');
        }

        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('solicitacoes_viagem', explode(',', $colunas), $dados->data, $colunasTexto, [
                'solicitante' => fn($c) => [['Cód. solicitante', fn($r) => (int) $r->colaborador, false], [$c->rotulo, fn($r) => (string) $r->colaborador_nome, true]],
                'periodo' => fn($c) => [[$c->rotulo, fn($r) => $c->coluna === 'retorno' ? $quando($r->data_retorno, $r->hora_retorno) : $quando($r->data_saida, $r->hora_saida), true]],
                'status' => fn($c) => [[$c->rotulo, $status, true]],
                'pagamento' => fn($c) => [[$c->rotulo, fn($r) => $r->pagamento ? (int) $r->pagamento : '', false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Solicitações de viagem', $linhas, $descricao, $colunasTexto, 'B2');
            }
        }
        $linhas = [['Código', 'Data da solicitação', 'Empresa', 'Cód. solicitante', 'Solicitante', 'Destino', 'Saída', 'Retorno', 'Valor',
            'Adiantamento', 'Veículo', 'Situação', 'Contas a pagar', 'Motivo da rejeição']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->codigo, self::data($r->cadastro), (string) $r->empresa_nome, (int) $r->colaborador, (string) $r->colaborador_nome,
                (string) $r->destino, $quando($r->data_saida, $r->hora_saida), $quando($r->data_retorno, $r->hora_retorno), (float) $r->valor_total,
                $r->solicita_adiantamento === 'S' ? 'Sim' : 'Não', $r->solicita_veiculo === 'S' ? 'Sim' : 'Não', $status($r),
                $r->pagamento ? (int) $r->pagamento : '', (string) $r->motivo_rejeicao];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Solicitações de viagem', $linhas, $descricao, [], 'B2');
    }

    /** GET na API; devolve os dados ou a resposta de erro pronta para o navegador. */
    private function consultarApi(array $query)
    {
        $resposta = $this->curl->request('GET', 'solicitacao_viagem/', ['http_errors' => false, 'query' => $query]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())->setBody(strip_tags($dados->message ?? 'Filtro inválido.') . ' Volte, ajuste e tente de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar o arquivo das solicitações de viagem agora. Volte e tente novamente.');
        }
        return $dados;
    }

    private function descreverFiltros(array $f, string $empresaTexto, string $avancadoTexto): string
    {
        $partes = [];
        $partes[] = isset($f['status'])
            ? 'Situação: ' . implode(', ', array_map(fn($s) => mb_strtolower(self::STATUS[$s]), explode(',', $f['status'])))
            : 'Todas as situações';
        if (isset($f['empresa'])) $partes[] = 'Empresa: ' . ($empresaTexto !== '' ? $empresaTexto : $f['empresa']);
        if (isset($f['saida_de']) || isset($f['saida_ate'])) {
            $partes[] = 'Saída' . (isset($f['saida_de']) ? ' de ' . self::data($f['saida_de']) : '') . (isset($f['saida_ate']) ? ' até ' . self::data($f['saida_ate']) : '');
        }
        if (isset($f['adiantamento'])) $partes[] = $f['adiantamento'] === 'S' ? 'Com adiantamento' : 'Sem adiantamento';
        if (isset($f['veiculo'])) $partes[] = $f['veiculo'] === 'S' ? 'Com veículo' : 'Sem veículo';
        if (isset($f['visao'])) $partes[] = 'Só as minhas';
        if (isset($f['solicitante'])) $partes[] = 'Solicitante: ' . $f['solicitante'];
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
