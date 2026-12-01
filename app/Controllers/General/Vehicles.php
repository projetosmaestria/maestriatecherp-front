<?php

namespace App\Controllers\General;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

class Vehicles extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Cadastros > Colaboradores > Configurar Permissões > Cadastros > Veículos > 006 - Cadastro
    private const PERMISSAO_CONSULTAR = '006.01';
    private const PERMISSAO_NOVO = '006.02';
    private const PERMISSAO_ALTERAR = '006.03';
    private const PERMISSAO_EXCLUIR = '006.04';
    private const PERMISSAO_RELATORIOS = '006.05';
    private const PERMISSAO_OBS_CONSULTAR = '006.06';
    private const PERMISSAO_OBS_EXCLUIR = '006.07';

    // Valores usados pelo SAX desktop
    public const COMBUSTIVEIS = ['GASOLINA', 'ÁLCOOL', 'DIESEL', 'BI-COMBUSTÍVEL', 'GNV', 'ELÉTRICO', 'OUTRO'];
    public const TIPOS_PROPRIETARIO = ['0' => 'TAC agregado', '1' => 'TAC independente', '2' => 'Outros', '3' => 'Próprio'];
    public const TIPOS_RODADO = ['01' => 'Truck', '02' => 'Toco', '03' => 'Cavalo mecânico', '04' => 'Van', '05' => 'Utilitário', '06' => 'Outros'];
    public const TIPOS_CARROCERIA = ['00' => 'Não aplicável', '01' => 'Aberta', '02' => 'Fechada / baú', '03' => 'Granelera', '04' => 'Porta-contêiner', '05' => 'Sider'];
    private const ORDENACOES = ['codigo', 'placa', 'frota', 'ano', 'marca', 'cliente'];

    public function __construct() {
        $this->styles = [
            '/plugins/toastr/toastr.min.css'
        ];

        $this->scripts = [
            '/plugins/toastr/toastr.min.js'
        ];

        $this->context = [
            'pagetitle' => "Veículos",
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
            return redirect()->to(base_url('general/vehicles'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'general/vehicles') === false ? $anterior : base_url('modulos'));
    }

    // Só o que muda o comportamento da tela; os demais botões ficam visíveis e avisam no clique (bloqueio_permissao)
    private function permissoesTela(): array
    {
        return [
            'pode_excluir' => has_permission(self::PERMISSAO_EXCLUIR),
        ];
    }

    public function index() {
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
        $this->scripts_m[] = '/dist/js/general/vehicles/index.js';
        $this->context['combustiveis'] = self::COMBUSTIVEIS;
        $this->context['permissoes'] = $this->permissoesTela();
        return $this->tela('general/vehicles/index');
    }

    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/vehicles/create.js';
        return $this->formulario();
    }

    public function edit($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/vehicles/edit.js';
        $this->context['id'] = $id;
        return $this->formulario();
    }

    public function view($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/general/vehicles/view.js';
        $this->context['id'] = $id;
        return $this->formulario();
    }

    private function formulario() {
        $this->context['estados'] = get_uf();
        $this->context['combustiveis'] = self::COMBUSTIVEIS;
        $this->context['tipos_proprietario'] = self::TIPOS_PROPRIETARIO;
        $this->context['tipos_rodado'] = self::TIPOS_RODADO;
        $this->context['tipos_carroceria'] = self::TIPOS_CARROCERIA;
        $this->context['permissoes'] = $this->permissoesTela();
        return $this->tela('general/vehicles/form');
    }

    /**
     * Exporta os veículos com os mesmos filtros e ordem da listagem.
     * GET general/vehicles/exportar/{csv|xlsx|pdf}?texto=&marca_id=&marca=&combustivel=&ordem=&direcao=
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

        $filtros = [
            'texto'       => trim((string) $this->request->getGet('texto')),
            'marca_id'    => (string) (int) $this->request->getGet('marca_id'),
            'marca'       => trim((string) $this->request->getGet('marca')),
            'combustivel' => in_array($this->request->getGet('combustivel'), self::COMBUSTIVEIS, true) ? (string) $this->request->getGet('combustivel') : '',
            'avancado'    => trim((string) $this->request->getGet('avancado')),
            'avancado_texto' => trim((string) $this->request->getGet('avancado_texto')),
        ];
        // Ordem: os campos fixos ou uma das colunas escolhidas na grid (a API confere pelo catálogo)
        $colunas = preg_match('/^[a-z_,]+$/', (string) $this->request->getGet('colunas')) ? (string) $this->request->getGet('colunas') : '';
        $ordem = (string) $this->request->getGet('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'placa';
        $direcao = $this->request->getGet('direcao') === 'desc' ? 'desc' : 'asc';

        $resposta = $this->curl->request('GET', 'veiculos/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_filter(['avancado' => $filtros['avancado'], 'colunas' => $colunas], fn($v) => $v !== '') + [
                'texto'       => $filtros['texto'],
                'marca_id'    => $filtros['marca_id'] !== '0' ? $filtros['marca_id'] : '',
                'combustivel' => $filtros['combustivel'],
                'offset'      => 0,
                'limit'       => -1,
                'ordem'       => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        // Filtro avançado inválido: a API explica o problema
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação de veículos agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'veiculos-' . date('Ymd-Hi');
        $partes = [];
        if ($filtros['marca_id'] !== '0') {
            $partes[] = 'Marca: ' . ($filtros['marca'] !== '' ? $filtros['marca'] : $filtros['marca_id']);
        }
        if ($filtros['combustivel'] !== '') {
            $partes[] = 'Combustível: ' . $filtros['combustivel'];
        }
        if ($filtros['texto'] !== '') {
            $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        }
        if ($filtros['avancado'] !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($filtros['avancado_texto'] !== '' ? $filtros['avancado_texto'] : 'sim', 0, 400, '…');
        }
        $descricaoFiltros = $partes ? implode(' · ', $partes) : 'Todos os veículos';
        $cliente = fn($v) => $v->cliente && $v->cliente->nome ? ($v->cliente->apelido ?: $v->cliente->nome) : '';
        $fornecedor = fn($f) => $f ? ($f->nome_fantasia ?: $f->razao_social) : '';

        if ($formato === 'pdf') {
            // Relatório de veículos do desktop (RelVeiculos.pas): código, cadastro, cliente com contato, placa e veículo.
            // O desktop mostrava como "Contato" a referência comercial do cliente; aqui vai o telefone dele.
            $telefone = function ($v) {
                foreach ([$v->cliente->celular ?? '', $v->cliente->telefone ?? ''] as $t) {
                    $d = preg_replace('/\D/', '', (string) $t);
                    if (strlen($d) >= 10 && !preg_match('/^0+$/', substr($d, 2))) {
                        return trim((string) $t);
                    }
                }
                return '';
            };
            $colunas = [
                ['titulo' => 'Placa', 'largura' => '11%', 'classe' => 'num'],
                ['titulo' => 'Marca / modelo', 'largura' => '25%'],
                ['titulo' => 'Ano', 'largura' => '6%', 'classe' => 'num'],
                ['titulo' => 'Cliente', 'largura' => '28%'],
                ['titulo' => 'Frota', 'largura' => '10%'],
                ['titulo' => 'Cadastro', 'largura' => '10%', 'classe' => 'num'],
                ['titulo' => 'Código', 'largura' => '10%', 'classe' => 'num direita'],
            ];
            $linhas = array_map(fn($v) => [
                ['texto' => $v->placa, 'sub' => $v->uf_placa ?: ''],
                ['texto' => $v->modelo->descricao ?: '—', 'sub' => trim(($v->marca->descricao ?: '') . ($v->combustivel ? ' · ' . mb_convert_case(mb_strtolower($v->combustivel), MB_CASE_TITLE) : ''))],
                $v->ano ?: '—',
                ['texto' => $cliente($v) ?: '—', 'sub' => $telefone($v)],
                $v->frota ?: '—',
                $v->data_cadastro ? implode('/', array_reverse(explode('-', $v->data_cadastro))) : '—',
                (string) $v->codigo,
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de veículos', $colunas, $linhas, $descricaoFiltros, 'landscape');
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('veiculos', explode(',', $colunas), $dados->data, $colunasTexto, [
                'placa'       => fn($c) => [['Placa', fn($v) => (string) $v->placa, true], ['UF', fn($v) => (string) ($v->uf_placa ?? ''), false]],
                'veiculo'     => fn($c) => [['Marca', fn($v) => $v->marca->descricao ?? '', false], ['Modelo', fn($v) => $v->modelo->descricao ?? '', false]],
                'cliente'     => fn($c) => [[$c->rotulo, $cliente, false]],
                'combustivel' => fn($c) => [[$c->rotulo, fn($v) => (string) ($v->combustivel ?? ''), false]],
                // Cor do desktop (número BGR) em hexadecimal
                'cor'         => fn($c) => [[$c->rotulo, fn($v) => is_numeric($v->cor ?? null) ? sprintf('#%02x%02x%02x', $v->cor & 0xff, ($v->cor >> 8) & 0xff, ($v->cor >> 16) & 0xff) : '', false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Veículos', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        $linhas = [['Código', 'Placa', 'UF', 'Renavam', 'Marca', 'Modelo', 'Ano', 'Combustível', 'Frota', 'Cliente', 'Transportadora',
            'Tipo de proprietário', 'Peso (kg)', 'Tara (kg)', 'Controle de revisão', 'Tipo de rodado', 'Tipo de carroceria', 'Placa do reboque', 'Data de cadastro']];
        foreach ($dados->data as $v) {
            $linhas[] = [
                $v->codigo, $v->placa, $v->uf_placa, $v->renavam, $v->marca->descricao, $v->modelo->descricao, $v->ano, $v->combustivel, $v->frota,
                $cliente($v), $fornecedor($v->transportadora), self::TIPOS_PROPRIETARIO[(string) $v->tipo_proprietario] ?? '',
                $v->peso, $v->tara, $v->controle_revisao === 'HORAS' ? 'Horas' : 'Quilômetros',
                self::TIPOS_RODADO[$v->tipo_rodado] ?? '', self::TIPOS_CARROCERIA[$v->tipo_carroceria] ?? '', $v->reboque_placa,
                $v->data_cadastro ? implode('/', array_reverse(explode('-', $v->data_cadastro))) : '',
            ];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Veículos', $linhas, $descricaoFiltros, [2, 4], 'C2');
    }

    /**
     * Impressão de uma ordem de serviço do veículo ("Mais ações" > Ordens de serviço > Imprimir), no modelo padrão de
     * PDF. Desktop: CadOrdemServicoEquipamentos.pas, VisualizarImpressao (ordem, situação, produtos, serviços,
     * observações e o contador do veículo).
     * GET general/vehicles/ordem_servico/{veiculo}/{ordem}
     */
    public function ordem_servico($veiculo = '', $ordem = 0)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_RELATORIOS)) {
            return $negado;
        }
        $resposta = $this->curl->request('GET', 'veiculos/' . rawurlencode((string) $veiculo) . '/ordens_servico/' . (int) $ordem, ['http_errors' => false]);
        $os = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($os->id)) {
            return $this->response->setStatusCode($resposta->getStatusCode() === 404 ? 404 : 502)
                ->setBody(strip_tags($os->message ?? 'Não foi possível gerar a impressão da ordem de serviço agora. Volte e tente novamente.'));
        }

        $data = fn($d) => $d ? implode('/', array_reverse(explode('-', substr((string) $d, 0, 10)))) : '—';
        $un = ($os->veiculo->unidade ?? 'km') === 'h' ? 'h' : 'km';
        $contador = fn($n) => (float) $n ? number_format((float) $n, $un === 'h' ? 2 : 0, ',', '.') . ' ' . $un : '—';
        $qtd = fn($n) => rtrim(rtrim(number_format((float) $n, 2, ',', '.'), '0'), ',');
        $v = $os->veiculo;
        $linhaDado = fn($rotulo, $valor) => '<td class="rot">' . esc($rotulo) . '</td><td>' . esc($valor) . '</td>';

        $corpo = '<table class="dados"><tr>' . $linhaDado('Ordem', (string) $os->id) . $linhaDado('Situação', $os->situacao_texto) . $linhaDado('Data da ordem', $data($os->data)) . '</tr>'
            . '<tr>' . $linhaDado('Veículo', trim(($v->placa ?? '') . ' ' . ($v->uf_placa ?? ''))) . $linhaDado('Marca / modelo', trim(($v->marca ?? '') . ' ' . ($v->modelo ?? ''))) . $linhaDado('Ano / frota', trim(($v->ano ?? '') . (($v->frota ?? '') !== '' ? ' / ' . $v->frota : ''))) . '</tr>'
            . '<tr>' . $linhaDado('Cliente', $v->cliente ?? '—') . $linhaDado('Previsão do serviço', $data($os->data_servico)) . $linhaDado('Execução', $data($os->data_execucao)) . '</tr>'
            . '<tr>' . $linhaDado('Contador anterior', $contador($os->contador_anterior) . ($os->data_contador ? ' em ' . $data($os->data_contador) : '')) . $linhaDado('Contador atual', $contador($os->contador)) . $linhaDado('Responsável', $os->mecanico->nome ?? '—') . '</tr>'
            . '<tr>' . $linhaDado('Fornecedor', $os->fornecedor->nome ?? '—') . '<td colspan="4"></td></tr></table>';

        $tabela = function (string $titulo, array $cab, array $linhas) {
            if (!$linhas) {
                return '';
            }
            $html = '<h3>' . esc($titulo) . '</h3><table class="lista"><thead><tr>';
            foreach ($cab as [$t, $classe]) {
                $html .= '<th class="' . $classe . '">' . esc($t) . '</th>';
            }
            $html .= '</tr></thead><tbody>';
            foreach ($linhas as $l) {
                $html .= '<tr>' . implode('', array_map(fn($c) => '<td class="' . $c[1] . '">' . $c[0] . '</td>', $l)) . '</tr>';
            }
            return $html . '</tbody></table>';
        };
        $corpo .= $tabela('Produtos', [['Item', 'num'], ['Produto', ''], ['Quantidade', 'direita']], array_map(fn($p, $i) => [
            [str_pad((string) ($i + 1), 3, '0', STR_PAD_LEFT), 'num'], [esc($p->produto_id . ' - ' . $p->descricao), ''], [$qtd($p->quantidade), 'direita num'],
        ], $os->produtos ?? [], array_keys($os->produtos ?? [])));
        $corpo .= $tabela('Serviços', [['Item', 'num'], ['Serviço', ''], ['Quantidade', 'direita']], array_map(fn($s, $i) => [
            [str_pad((string) ($i + 1), 3, '0', STR_PAD_LEFT), 'num'],
            [esc($s->servico_id . ' - ' . $s->descricao) . ($s->observacao !== '' ? '<div class="sub">' . nl2br(esc($s->observacao)) . '</div>' : ''), ''],
            [$qtd($s->quantidade), 'direita num'],
        ], $os->servicos ?? [], array_keys($os->servicos ?? [])));
        if (($os->observacoes ?? '') !== '') {
            $corpo .= '<h3>Observações</h3><div class="obs">' . nl2br(esc($os->observacoes)) . '</div>';
        }
        $corpo .= '<table class="assinaturas"><tr><td>Responsável pela execução</td><td>Cliente / conferência</td></tr></table>';
        $estilos = 'table.dados{width:100%;border-collapse:collapse;margin-bottom:8px} table.dados td{padding:4px 6px;border:1px solid #dde2e8;vertical-align:top}'
            . ' table.dados td.rot{background:#f3f6fa;color:#4b5563;width:13%;font-weight:bold} h3{font-size:9pt;color:#3d5170;margin:10px 0 4px}'
            . ' .obs{border:1px solid #dde2e8;padding:6px;min-height:30px} table.assinaturas{width:100%;margin-top:40px} table.assinaturas td{width:50%;text-align:center;border-top:1px solid #6b7280;padding-top:4px}'
            . ' table.assinaturas td:first-child{border-right:20px solid #fff}';

        $exportacao = new Exportacao($this->curl);
        return $exportacao->pdf('ordem-servico-' . (int) $os->id, 'Ordem de serviço ' . (int) $os->id, [], [], 'Veículo ' . ($v->placa ?? ''), 'portrait',
            ['corpo' => $corpo, 'estilos' => $estilos, 'total' => count($os->produtos ?? []) + count($os->servicos ?? [])]);
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }

}
