<?php

namespace App\Controllers\General;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Venda e Faturamento > Cadastros > Tipos de veículo (TfrmTipoVeiculo / TfrmCadTipoVeiculos do desktop): a descrição
 * e o valor por km de cada tipo, usado no cadastro de veículos, na previsão de viagem do orçamento e na carga do produto.
 * Sem permissão própria, como no desktop: vale o login. Os dados e as regras ficam na API /tipo_veiculos.
 */
class Vehicle_types extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    private const LIMITE_PDF = 500;
    private const ORDENACOES = ['codigo', 'descricao', 'valor_km', 'ativo', 'veiculos'];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/inputmask/jquery.inputmask.min.js', '/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Tipos de veículo',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    public function index()
    {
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
        $this->scripts_m[] = '/dist/js/general/vehicle_types/index.js';
        return $this->tela('general/vehicle_types/index');
    }

    public function create()
    {
        $this->scripts_m[] = '/dist/js/general/vehicle_types/create.js';
        return $this->tela('general/vehicle_types/form');
    }

    public function edit($id)
    {
        $this->scripts_m[] = '/dist/js/general/vehicle_types/edit.js';
        $this->context['id'] = $id;
        return $this->tela('general/vehicle_types/form');
    }

    public function view($id)
    {
        $this->scripts_m[] = '/dist/js/general/vehicle_types/view.js';
        $this->context['id'] = $id;
        return $this->tela('general/vehicle_types/form');
    }

    /**
     * Exporta os tipos com a busca, o filtro avançado e a ordem da grid (o "Relatórios" do desktop não tinha relatório).
     * GET general/vehicle_types/exportar/{csv|xlsx|pdf}?texto=&ativo=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) || in_array($g('ordem'), explode(',', $colunas), true) ? $g('ordem') : 'descricao';
        $direcao = $g('direcao') === 'desc' ? 'desc' : 'asc';
        $ativo = in_array($g('ativo'), ['S', 'N'], true) ? $g('ativo') : '';
        $filtros = array_filter(['texto' => $g('texto'), 'ativo' => $ativo, 'avancado' => $g('avancado')], fn($v) => $v !== '');

        $resposta = $this->curl->request('GET', 'tipo_veiculos/', [
            'http_errors' => false,
            'query' => array_merge($filtros, array_filter(['colunas' => $colunas]), [
                'offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())->setBody(strip_tags($dados->message ?? 'Filtro inválido.') . ' Volte, ajuste e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação dos tipos de veículo agora. Volte e tente novamente.');
        }

        $comKm = !empty($dados->valor_km);
        $exportacao = new Exportacao($this->curl);
        $arquivo = 'tipos-veiculo-' . date('Ymd-Hi');
        $partes = ['Ordenado por ' . $ordem];
        if (isset($filtros['texto'])) $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        if (isset($filtros['ativo'])) $partes[] = 'Situação: ' . ($filtros['ativo'] === 'S' ? 'ativos' : 'inativos');
        if (isset($filtros['avancado'])) $partes[] = 'Filtro avançado: ' . mb_strimwidth($g('avancado_texto') ?: 'sim', 0, 400, '…');
        $descricao = implode(' · ', $partes);
        $moeda = fn($v) => 'R$ ' . number_format((float) $v, 2, ',', '.');

        if ($formato === 'pdf') {
            if (count($dados->data) > self::LIMITE_PDF) {
                $descricao .= ' · PDF com os primeiros ' . self::LIMITE_PDF . ' de ' . number_format(count($dados->data), 0, ',', '.') . ' (use a planilha para todos)';
                $dados->data = array_slice($dados->data, 0, self::LIMITE_PDF);
            }
            $colunasPdf = array_values(array_filter([
                ['titulo' => 'Cód.', 'largura' => '8%', 'classe' => 'num'], ['titulo' => 'Descrição', 'largura' => $comKm ? '37%' : '52%'],
                $comKm ? ['titulo' => 'Valor por km', 'largura' => '15%', 'classe' => 'num'] : null, ['titulo' => 'Uso', 'largura' => '40%'],
            ]));
            $linhas = array_map(fn($r) => array_values(array_filter([
                $r->codigo, (string) $r->descricao, $comKm ? $moeda($r->valor_km) : null, $r->uso->texto,
            ], fn($v) => $v !== null)), $dados->data);
            return $exportacao->pdf($arquivo, 'Tipos de veículo', $colunasPdf, $linhas, $descricao);
        }
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('tipos_veiculo', explode(',', $colunas), $dados->data, $colunasTexto, [
                'tipo' => fn($c) => [[$c->rotulo, fn($r) => (string) $r->descricao, false]],
                'uso' => fn($c) => [
                    ['Veículos', fn($r) => (int) $r->uso->veiculos, false], ['Previsões de viagem', fn($r) => (int) $r->uso->previsoes, false],
                    ['Cargas de produto', fn($r) => (int) $r->uso->cargas, false],
                ],
            ]);
            if ($linhas) {
                return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, 'Tipos de veículo', $linhas, $descricao, $colunasTexto, 'C2');
            }
        }
        $linhas = [array_values(array_filter(['Código', 'Descrição', $comKm ? 'Valor por km (R$)' : null, 'Veículos', 'Previsões de viagem', 'Cargas de produto']))];
        foreach ($dados->data as $r) {
            $linhas[] = array_values(array_filter([$r->codigo, (string) $r->descricao, $comKm ? (float) $r->valor_km : null, (int) $r->uso->veiculos, (int) $r->uso->previsoes,
                (int) $r->uso->cargas], fn($v) => $v !== null));
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, 'Tipos de veículo', $linhas, $descricao, ['B'], 'C2');
    }

    private function tela(string $view)
    {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
