<?php

namespace App\Controllers;

use Dompdf\Dompdf;

class Sales extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    public function __construct()
    {
        $this->styles = [
            '/plugins/datatables-bs4/css/dataTables.bootstrap4.min.css',
            '/plugins/datatables-responsive/css/responsive.bootstrap4.min.css',
            '/plugins/datatables-buttons/css/buttons.bootstrap4.min.css',
            '/plugins/bs-stepper/css/bs-stepper.min.css',
        ];

        $this->scripts = [
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
            '/plugins/datatables-buttons/js/dataTables.buttons.min.js',
            '/plugins/datatables-buttons/js/buttons.bootstrap4.min.js',
            '/plugins/bs-stepper/js/bs-stepper.min.js',
            '/plugins/jszip/jszip.min.js',
            '/plugins/pdfmake/pdfmake.min.js',
            '/plugins/pdfmake/vfs_fonts.js',
            '/plugins/datatables-buttons/js/buttons.html5.min.js',
            '/plugins/datatables-buttons/js/buttons.print.min.js',
            '/plugins/datatables-buttons/js/buttons.colVis.min.js',
            '/plugins/moment/moment.min.js',
            '/plugins/select2/js/select2.full.min.js',
            '/plugins/inputmask/jquery.inputmask.min.js'
        ];

        $this->scripts_m = [];

        $this->context = [
            'pagetitle' => "Vendas",
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'styles' => $this->styles,
            'scripts' => $this->scripts,
            'scripts_m' => $this->scripts_m
        ];

        helper(['url', 'Form', 'Curl', 'Params']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    public function index()
    {
        $this->context['situacoes'] = get_situacoes_pedido();
        $this->context['tipos'] = get_tipos_pedido();
        $this->scripts_m[] = '/dist/js/pages/sales.js';
        $this->context['scripts_m'] = $this->scripts_m;
        return view('sales/index', $this->context);
    }

    public function create()
    {
        $this->styles[] = '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css';
        $this->scripts[] = '/plugins/datatables-checkboxes/js/dataTables.checkboxes.min.js';
        $this->scripts[] = '/plugins/bs-custom-file-input/bs-custom-file-input.min.js';
        $this->scripts[] = '/plugins/toastr/toastr.min.js';
        $this->scripts[] = '/plugins/datatables/dataTables.editor.min.js';
        $this->scripts[] = '/dist/js/pages/sales_contents.js';
        // sales_new.js usa import: precisa ir como módulo (antes ia em scripts e dava "Cannot use import statement outside a module")
        $this->scripts_m[] = '/dist/js/api_config.js';
        $this->scripts_m[] = '/dist/js/pages/sales_new.js';
        $this->scripts_m[] = '/dist/js/pages/sales.js';
        $this->context['scripts_m'] = $this->scripts_m;
        $this->context['scripts'] = $this->scripts;

        return view('sales/create', $this->context);
    }

    /**
     * Novo orçamento ou, com ?tipo=3, nova ordem de serviço, no formulário único (sales/budget).
     * Grava por POST /pedidos_venda (017.05; "Salvar e finalizar" também 017.11).
     */
    public function budget()
    {
        if ($negado = sem_permissao('017.05', 'general/quotes')) {
            return $negado;
        }
        $tipo = in_array($this->request->getGet('tipo'), ['3', '4'], true) ? $this->request->getGet('tipo') : '1';
        return $this->formulario(null, null, $tipo);
    }

    /**
     * Edição no formulário único: em aberto (EA) com 017.06 edita tudo; pedido aprovado (AI/AP) com 019.05 só os
     * dados gerais (itens e pagamento ficam bloqueados; para mudar, estorna). Nas demais situações abre a visualização.
     */
    public function details($id)
    {
        [$status, $registro] = $this->registroVenda($id);
        if ($status !== 200 || empty($registro->codigo)) {
            session()->setFlashdata('error_permissao', $registro->message ?? 'Registro de venda não encontrado.');
            return redirect()->to(base_url('general/sales'));
        }
        // Contrato só para consulta no Maestria ERP (empresa Educação ou condições de parcelamento por item): abre a visualização
        if ((string) $registro->tipo === '4' && !empty($registro->contrato->somente_consulta)) {
            session()->setFlashdata('error_permissao', $registro->contrato->somente_consulta);
            return redirect()->to(base_url('sales/details_view/' . (int) $id));
        }
        $aprovado = in_array($registro->situacao, ['AI', 'AP'], true);
        if (!$aprovado && $registro->situacao !== 'EA') {
            session()->setFlashdata('error_permissao', 'Este registro está ' . mb_strtolower($registro->situacao_nome) . ' e não pode ser alterado.');
            return redirect()->to(base_url('sales/details_view/' . (int) $id));
        }
        if ($negado = sem_permissao($aprovado ? '019.05' : '017.06', 'sales/details_view/' . (int) $id)) {
            return $negado;
        }
        $tipo = in_array((string) $registro->tipo, ['3', '4'], true) ? (string) $registro->tipo : '1';
        return $this->formulario((int) $id, $registro, $tipo, $aprovado ? 'dados_gerais' : 'completo');
    }

    /**
     * Dados do formulário (sales/budget, sales/m_budget e sales/checklist) a partir de GET /pedidos_venda/:id?formulario=1,
     * no formato que as views já usavam com o GET /pedido/:id antigo (que deixa de ser usado aqui). A leitura nova traz os
     * cadastros mesmo inativos (com `inativo`) e todos os itens gravados, por sequência; a antiga escondia os de produto
     * inativo, e salvar a edição apagava esses itens.
     */
    private function vendaDoRegistro($registro)
    {
        if (empty($registro->codigo) || empty($registro->formulario)) {
            return null;
        }
        $venda = clone $registro->formulario;
        $venda->codigo = $registro->codigo;
        $venda->tipo = $registro->tipo;
        $venda->situacao = $registro->situacao;
        $venda->observacoes = $registro->observacoes ?? '';
        $venda->transacao = $registro->transacao ?? null;
        // Cadastro inativo: o nome aparece com a marca, para o usuário saber por que ele não está nas buscas
        $marca = fn($o, $campo) => ($o && !empty($o->inativo) && isset($o->$campo)) ? ($o->$campo . ' (inativo)') : ($o->$campo ?? null);
        foreach (['cliente' => 'nome', 'filial' => 'razao_social', 'vendedor' => 'apelido', 'setor' => 'nome', 'tabela' => 'descricao',
            'centro_custo' => 'nome', 'tipo_pedido' => 'tipo', 'transportadora' => 'nome_fantasia', 'intermediador_marketplace' => 'nome_fantasia',
            'intermediador_pagamento' => 'nome_fantasia', 'forma_pagamento' => 'descricao', 'prod_clie' => 'descricao', 'projeto' => 'descricao'] as $chave => $campo) {
            if (!empty($venda->$chave) && is_object($venda->$chave)) {
                if ($campo === 'apelido' && empty($venda->$chave->apelido)) {
                    $venda->$chave->apelido = $venda->$chave->nome ?? '';
                }
                if ($campo === 'nome_fantasia' && empty($venda->$chave->nome_fantasia)) {
                    $venda->$chave->nome_fantasia = $venda->$chave->razao_social ?? '';
                }
                $venda->$chave->$campo = $marca($venda->$chave, $campo);
            }
        }
        // Previsão de viagem CIF: o unitário gravado tem o frete embutido (como o desktop); o formulário mostra o unitário
        // sem frete e a previsão põe o frete de volta ao gravar (general/sales/previsao_viagem.js)
        $venda->produtos = array_map(function ($i) {
            $frete = (float) ($i->frete_unitario ?? 0);
            $unitario = isset($i->unitario_sem_frete) ? (float) $i->unitario_sem_frete : round((float) $i->unitario - $frete, 7);
            return (object) [
                'sequencia' => $i->sequencia, 'codigo' => $i->produto_codigo, 'quantidade' => $i->quantidade, 'unitario' => $unitario,
                'desconto' => $i->desconto, 'unidade' => $i->unidade, 'item_unid' => $i->item_unid ?? 0, 'complemento' => $i->complemento ?? '',
                'total_liq' => round($unitario * (float) $i->quantidade - (float) $i->desconto, 2),
                'produto' => (object) ['codigo' => $i->produto_codigo, 'descricao' => $i->descricao],
            ];
        }, $registro->itens ?? []);
        $venda->servicos = array_map(fn($s) => (object) [
            'sequencia' => $s->sequencia, 'codigo' => $s->servico_codigo, 'quantidade' => $s->quantidade, 'unitario' => $s->unitario,
            'desconto' => $s->desconto, 'complemento' => $s->complemento ?? '', 'aplicacao' => $s->descricao,
            'servico' => (object) ['codigo' => $s->servico_codigo, 'aplicacao' => $s->descricao],
        ], $registro->servicos ?? []);
        $venda->parcelas = array_map(fn($p) => (object) [
            'parcela' => $p->parcela, 'valor' => $p->valor, 'vencimento' => $p->vencimento,
            'tipo_receb' => (object) ['codigo' => $p->tipo_recebimento_codigo ?? 0, 'nome' => $p->tipo_recebimento ?? ''],
        ], $registro->parcelas ?? []);
        return $venda;
    }

    /**
     * Previsão de viagem do orçamento (chamado 51693): ligada (parâmetro "Previsão de viagens"), a gravada e se o banco
     * tem a coluna do CT-e. Do registro lido (edição/visualização) ou de GET /pedidos_venda/previsao_viagem/situacao (novo).
     * null quando o banco não tem as tabelas.
     */
    private function previsaoViagem($registro)
    {
        $resposta = $this->curl->request('GET', 'pedidos_venda/previsao_viagem/situacao', ['http_errors' => false]);
        $situacao = $resposta->getStatusCode() === 200 ? json_decode((string) $resposta->getBody()) : null;
        if (!$situacao || empty($situacao->estrutura)) {
            return null;
        }
        return [
            'ativa' => !empty($situacao->ativa),
            'com_cte' => !empty($situacao->com_cte),
            'gravada' => $registro->previsao_viagem ?? null,
        ];
    }

    /** GET /pedidos_venda/:id com os dados do formulário; null se não encontrar. */
    private function registroVenda($id)
    {
        $resposta = $this->curl->request('GET', 'pedidos_venda/' . (int) $id . '?formulario=1', ['http_errors' => false]);
        $registro = json_decode((string) $resposta->getBody());
        return [$resposta->getStatusCode(), $registro];
    }

    /** Monta o formulário sales/budget (novo ou edição). */
    private function formulario(?int $id, $registro, string $tipo, string $edicao = 'completo')
    {
        $this->scripts[] = '/plugins/toastr/toastr.min.js';
        $this->styles[] = '/plugins/toastr/toastr.min.css';
        $this->scripts_m[] = '/dist/js/api_config.js';
        // Contrato só no formulário do computador (o do celular não tem os cards de contrato)
        $mobile = session()->get('mobile') == 'mobile' && $tipo !== '4';
        if ($mobile) {
            $this->scripts[] = 'https://cdn.jsdelivr.net/npm/@zxing/library@0.18.6/umd/index.min.js';
            $this->scripts_m[] = '/dist/js/pages/sales_mobile.js';
        } else {
            $this->scripts_m[] = '/dist/js/pages/sales_new.js';
            $this->scripts_m[] = '/dist/js/general/sales/formulario_venda.js';
            if ($tipo === '4') {
                $this->scripts_m[] = '/dist/js/general/sales/contrato_form.js';
            }
        }
        // helper_form_sale.js vem pelo import de sales_new.js / sales_mobile.js: carregado aqui também (com ?versão), virava
        // uma segunda cópia do módulo e cada evento dele rodava duas vezes (ex.: as parcelas da forma de pagamento em dobro)
        if (!$id) {
            $this->scripts_m[] = '/dist/js/pages/sales.js';
        }
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        $this->context['estados'] = get_uf();
        $this->context['baseURI'] = api_url_empresa(true);
        $this->context['tipoVenda'] = $tipo;
        $this->context['edicao'] = $edicao;
        if ($registro) {
            $this->context['registro'] = $registro;
        }
        if ($id) {
            $this->context['venda'] = $this->vendaDoRegistro($registro);
        }
        $this->context['pagetitle'] = $id ? ($registro->entidade . ' nº ' . $id) : ($tipo === '4' ? 'Novo contrato' : ($tipo === '3' ? 'Nova ordem de serviço' : 'Novo orçamento'));
        if ($tipo === '1' && !$mobile) {
            $this->context['previsaoViagem'] = $this->previsaoViagem($registro);
            if ($this->context['previsaoViagem']) {
                $this->context['scripts_m'][] = '/dist/js/general/sales/previsao_viagem.js';
            }
        }

        return view($mobile ? 'sales/m_budget' : 'sales/budget', $this->context);
    }

    /**
     * Visualização de um pedido, orçamento ou ordem de serviço: o formulário refeito (sales/budget) com os campos
     * bloqueados, a situação, a barra de ações (API /pedidos_venda), o histórico de status e o de alterações.
     * Os dados do formulário, a situação, as permissões e os históricos vêm de GET /pedidos_venda/:id?formulario=1
     * (que também confere a permissão de consulta da tela em que o registro aparece).
     */
    public function details_view($id)
    {
        [$status, $registro] = $this->registroVenda($id);
        if ($status !== 200 || empty($registro->codigo)) {
            session()->setFlashdata('error_permissao', $registro->message ?? 'Registro de venda não encontrado.');
            return redirect()->to(base_url('general/sales'));
        }
        $tela = (string) $registro->tipo === '4' ? 'contratos' : ($registro->entidade === 'Pedido de venda' ? 'pedidos' : ((string) $registro->tipo === '3' ? 'os' : 'orcamentos'));

        $this->context['venda'] = $this->vendaDoRegistro($registro);
        $this->context['registro'] = $registro;
        $this->context['tela'] = $tela;
        $this->context['ver'] = true;
        $this->context['baseURI'] = api_url_empresa(true);
        $this->context['estados'] = get_uf();
        $this->context['pagetitle'] = $registro->entidade . ' nº ' . $registro->codigo;
        $this->context['styles'] = array_merge($this->styles, ['/plugins/toastr/toastr.min.css']);
        $this->context['scripts'] = array_merge($this->scripts, ['/plugins/toastr/toastr.min.js']);
        $this->context['scripts_m'] = ['/dist/js/general/sales/visualizar.js'];
        if ((string) $registro->tipo === '1') {
            $this->context['previsaoViagem'] = $this->previsaoViagem($registro);
            if ($this->context['previsaoViagem']) {
                $this->context['scripts_m'][] = '/dist/js/general/sales/previsao_viagem.js';
            }
        }

        return view('sales/budget', $this->context);
    }

    public function checklist($id)
    {
        $this->scripts[] = '/plugins/toastr/toastr.min.js';
        // helper_form_sale.js vem pelo import de checklist.js (carregado aqui também, rodava em duas cópias)
        $this->scripts_m[] = '/dist/js/pages/sales_modules/checklist.js';
        $this->context['scripts_m'] = $this->scripts_m;
        $this->context['scripts'] = $this->scripts;

        // Leitura completa (GET /pedidos_venda/:id?formulario=1): todos os itens, mesmo de produto inativo, e a transação,
        // o consumidor final e a presença gravados, para o cálculo dos impostos da tela
        [$status, $registro] = $this->registroVenda($id);
        $this->context['registro'] = $status === 200 ? $registro : null;
        $this->context['venda'] = $status === 200 ? $this->vendaDoRegistro($registro) : null;
        $this->context['baseURI'] = api_url_empresa(true);

        return view('sales/checklist', $this->context);
    }

    public function print()
    {
        $whatsappOption = isset($_POST['whatsapp_option']) && $_POST['whatsapp_option'] === 'true';

        $sale_id = $_POST['sale_id'];
        $config_id = $_POST['imprimir_config'];

        $client = $this->curl;
        $url = 'pedido/imprimir/' . $sale_id . '/' . $config_id . '?whatsapp=' . ($whatsappOption ? 'true' : 'false');

        try {
            $response = $client->request('GET', $url, ['http_errors' => false]);
            $code = $response->getStatusCode();
            $reason = $response->getReasonPhrase();
            $body = $response->getBody();

            // A API confere a visibilidade e a permissão de imprimir do desktop (017.09 / 019.08): sem ela, o aviso com
            // o caminho da liberação (403) ou "não encontrado" (404), em vez da impressão
            if (in_array($code, [403, 404], true)) {
                $erro = json_decode((string) $body);
                $mensagem = is_object($erro) && !empty($erro->message) ? strip_tags($erro->message, '<br><b><small>') : 'Registro de venda não encontrado.';
                return '<div class="alert alert-' . ($code === 403 ? 'warning' : 'danger') . ' m-3">
                    <h4><i class="fas fa-lock"></i> ' . ($code === 403 ? 'Acesso Negado' : 'Não encontrado') . '</h4>
                    <p>' . $mensagem . '</p>
                </div>';
            }

            // A API retorna res.json(data) onde data é uma string HTML — chega como JSON string
            $decoded = json_decode($body);

            // Verifica se o retorno é um erro do Maestria ERP (objeto com campo "erro" ou "mensagem")
            if (is_object($decoded) && (isset($decoded->erro) || isset($decoded->mensagem))) {
                $mensagem = isset($decoded->mensagem) ? $decoded->mensagem : 'Erro ao gerar impressão no sistema Maestria ERP.';
                return '<div class="alert alert-danger m-3">
                    <h4><i class="fas fa-exclamation-triangle"></i> Erro ao gerar impressão</h4>
                    <p><strong>Detalhe:</strong> ' . htmlspecialchars($mensagem) . '</p>
                    <p>Verifique as configurações de impressão ou entre em contato com o suporte.</p>
                    <button onclick="window.history.back()" class="btn btn-primary">Voltar</button>
                </div>';
            }

            // Se o json_decode retornou uma string, é o HTML da impressão
            if (is_string($decoded)) {
                $body = $decoded;
            } elseif (is_object($decoded) && isset($decoded->html)) {
                $body = $decoded->html;
            } else {
                // Fallback: usa o body bruto como string (caso não seja JSON)
                $body = (string) $body;
            }

            $pattern = '/<img\s+([^>]*)src=("|\')([^"\']+)("|\')([^>]*)>/i';
            $replacement = '<img height="100" ${1}src="' . base_url('dist/img/logo.jpg') . '"${5}>';
            $body = preg_replace($pattern, $replacement, $body);

            return $body . '<script>window.onload = function() {window.print();};</script>';
        } catch (\Exception $e) {
            log_message('error', 'Erro ao imprimir pedido: ' . $e->getMessage());

            return '<div class="alert alert-danger">
            <h4>Erro ao gerar impressão</h4>
            <p>Ocorreu um erro ao tentar gerar o documento de impressão.</p>
            <p>Por favor, tente novamente ou entre em contato com o suporte.</p>
            <button onclick="window.history.back()" class="btn btn-primary">Voltar</button>
        </div>';
        }
    }

    public function print_tec($id)
    {

        $client = $this->curl;
        $response = $client->request('GET', 'pedido/' . $id);
        $code = $response->getStatusCode(); // 200
        $reason = $response->getReasonPhrase(); // OK
        $body = $response->getBody();

        $body = json_decode($body);
        $this->context['venda'] = $body;

        $dompdf = new Dompdf();

        $html = view('sales/print_tec', $this->context);
        $dompdf->loadHtml($html);
        $dompdf->render();
        $dompdf->stream($id, ['Attachment' => false]);
    }

    public function view($id)
    {
        // $this->styles[] = '/plugins/bs-stepper/css/bs-stepper.min.css';
        // $this->context['styles'] = $this->styles;

        $can_view = false;
        $params = ['offset' => 0, 'limit' => 1, 'id' => $id, 'historico' => 1];
        $params = [];

        $client = $this->curl;

        // echo "<pre>";
        // var_dump($client);
        // echo "</pre>";
        // exit();
        $response = $client->request('GET', 'status', ['form_params' => $params]);
        $code = $response->getStatusCode(); // 200
        $reason = $response->getReasonPhrase(); // OK
        $lista_status = $response->getBody();

        $response = $client->request('GET', 'pedido/view/' . $id, ['form_params' => $params]);
        $code = $response->getStatusCode(); // 200
        $reason = $response->getReasonPhrase(); // OK
        $venda = $response->getBody();

        // $response = $client->request('GET', 'chavenco/destaques');
        // $produtos = $response->getBody();
        $produtos = "";

        $venda = json_decode($venda);

        $this->context['venda'] = $venda;
        $this->context['produtos'] = json_decode($produtos);
        $this->context['lista_status'] = json_decode($lista_status);
        $this->context['baseURI'] = api_url_empresa(true);

        if (!isset($venda->expirado)) {
            return view('sales/view', $this->context);
        } else {
            return view('sales/expirado', $this->context);
        }
    }

    public function note($id)
    {
        $this->styles[] = '/plugins/bs-stepper/css/bs-stepper.min.css';
        $this->context['styles'] = $this->styles;

        $can_view = false;
        $params = ['offset' => 0, 'limit' => 1, 'id' => $id, 'historico' => 1];
        $params = [];

        $client = $this->curl;
        $response = $client->request('GET', 'pedido/nota/' . $id, ['form_params' => $params]);
        $code = $response->getStatusCode(); // 200
        $reason = $response->getReasonPhrase(); // OK
        $body = $response->getBody();

        $body = json_decode($body);

        $response = $client->request('GET', 'chavenco/destaques');
        $produtos = $response->getBody();

        $this->context['venda'] = $body;
        $this->context['produtos'] = json_decode($produtos);
        $this->context['baseURI'] = api_url_empresa(true);

        return view('sales/note', $this->context);
    }

    public function find()
    {
        return view('sales/find');
    }

    public function check()
    {
        $validation = $this->validate([
            'id' => [
                'rules' => 'required',
                'errors' => [
                    'required' => 'O código de O.S. é obrigatório.'
                ],
            ],
            'doc' => [
                'rules' => 'required',
                'errors' => [
                    'required' => 'O número do documento é obrigatório.'
                ],
            ],
        ]);

        if (!$validation) {
            return redirect()->to('/sales/find')->with('validation', $this->validator);
        } else {
            $client = $this->curl;

            //$response = $client->request('GET', 'loginDropship', [
            $response = $client->request('POST', 'pedido/find', [
                'json' => [
                    'id' => trim($this->request->getPost('id')),
                    'doc' => trim($this->request->getPost('doc'))
                ]
            ]);
            $code = $response->getStatusCode(); // 200
            $reason = $response->getReasonPhrase(); // OK
            $body = $response->getBody();
            if (strpos($response->getHeader('content-type'), 'application/json') !== false) {
                $body = json_decode($body);
            }

            if ($body->success == false) {
                session()->setFlashdata('error', $body->message);
                return redirect()->to('/sales/find')->withInput();
            }

            return redirect()->to('/sales/view/' . $body->id);
        }
    }

    public function tag($id)
    {

        $params = ['pedido_id' => $id];

        $client = $this->curl;
        $response = $client->request('GET', 'etiquetaPedido', ['form_params' => $params]);
        $code = $response->getStatusCode(); // 200
        $reason = $response->getReasonPhrase(); // OK
        $body = $response->getBody();

        if (strpos($response->getHeader('content-type'), 'application/json') !== false) {
            $body = json_decode(preg_replace("!\r?\n!", "", $body));
            if (!$body->erro) {
                $pdf_decoded = base64_decode($body->pdf_base64);
                $path = './uploads/etiquetas/';
                if (!file_exists($path)) {
                    mkdir($path, 0777, true);
                }
                $pdf = fopen($path . $id . '.pdf', 'w');
                fwrite($pdf, $pdf_decoded);
                fclose($pdf);

                $tofile = realpath($path . $id . '.pdf');
                header("Content-Type: application/pdf");
                header('Content-Length: ' . filesize($tofile));
                header('Content-Transfer-Encoding: binary');
                header('Accept-Ranges: bytes');
                header('Content-Disposition: inline; filename="' . $id . '.pdf"');
                header('Cache-Control: private, max-age=0, must-revalidate');
                readfile($tofile);
                unlink($tofile);
                exit;
            }
        }

        session()->setFlashdata('msg', display_error_msg("Etiqueta do pedido <b>" . $id . "</b> não encontrada."));
        return redirect()->to('/sales');
    }

    public function api_get_produto()
    {
        $columns = array(
            0 => 'id',
            1 => 'outro_codigo',
            2 => 'numero_fabricante',
            3 => 'descricao',
            4 => 'data_cadastro',
            5 => 'quantidade_volume',
            6 => 'ativo',
        );

        $params = gen_initial_params_api($columns);
        $params['ativo'] = 1;
        $client = $this->curl;
        $response = $client->request('GET', 'produto', ['form_params' => $params]);
        $code = $response->getStatusCode(); // 200
        $reason = $response->getReasonPhrase(); // OK
        $body = $response->getBody();

        if (strpos($response->getHeader('content-type'), 'application/json') !== false) {
            $body = json_decode($body);
        }

        $totalData = $body->total_count;
        $totalFiltered = $totalData;

        $data = array();

        foreach ($body->produtos as $produto) {
            $nestedData[0] = $produto->id;
            $nestedData[1] = $produto->descricao;
            $nestedData[2] = $produto->quantidade_volumes;
            $nestedData[3] = $produto->ativo;
            $data[] = $nestedData;
        }

        $json_data = array(
            "recordsTotal"    => intval($totalData),
            "recordsFiltered" => intval($totalFiltered),
            "data"            => $data
        );

        exit(json_encode($json_data));
    }


    public function api_get_foto()
    {
        if ($_POST["cliente"]) {
            $params = ['cliente' => $_POST['cliente']];
            $client = $this->curl;
            $response = $client->request('GET', 'foto', ['form_params' => $params]);
            $code = $response->getStatusCode(); // 200
            $reason = $response->getReasonPhrase(); // OK
            $body = $response->getBody();

            if (strpos($response->getHeader('content-type'), 'application/json') !== false) {
                $body = json_decode($body, JSON_UNESCAPED_UNICODE);
                $retorno = [];
                foreach ($body['fotos'] as $key => $foto) {
                    $ext = mime2ext($foto['mime_type']);
                    if ($ext) {
                        if (!file_exists('./uploads/' . $_POST['type'] . '/' . $_POST['product_id'])) {
                            mkdir('./uploads/' . $_POST['type'] . '/' . $_POST['product_id'], 0777, true);
                        }
                        file_put_contents('./uploads/' . $_POST['type'] . '/' . $_POST['product_id'] . '/' . $foto['descricao'] . '.' . $ext, base64_decode($foto['foto']));
                        $retorno[$key]['caminho_foto'] = base_url('uploads/' . $_POST['type'] . '/' . $_POST['product_id'] . '/' . $foto['descricao'] . '.' . $ext);
                        $retorno[$key]['file_name'] = $foto['descricao'] . '.' . $ext;
                        $retorno[$key]['descricao'] = $foto['descricao'];
                        $retorno[$key]['file_size'] = filesize('./uploads/' . $_POST['type'] . '/' . $_POST['product_id'] . '/' . $foto['descricao'] . '.' . $ext);
                    }
                }

                exit(json_encode(['erro' => false, 'data' => $retorno]));
            } else exit(json_encode(['erro' => true]));
        }
    }

    public function api_post()
    {

        if ($_POST["etapa"] == 1) {

            if ($_POST["action"] == "create") {
                $params = [
                    $base_param => [
                        [
                            'codigo' => $_POST['id'],
                            'nome' => $_POST['nome'],
                            'ativo' => 0,
                            'doc' => $_POST['cpf_cnpj'],
                            'rg' => $_POST['rg'],
                            'telefone_celular' => $_POST['telefone_celular'],
                            'telefone_residencial' => $_POST['telefone_residencial'],
                            'email' => $_POST['email'],
                            'endereço' => $_POST['endreço'],
                            'endereço_entrega' => $_POST['endereço_entrega'],
                        ]
                    ]
                ];
            }
        } elseif ($_POST["etapa"] == 2) {

            if ($base_param == "produtos") {

                if (isset($_POST['produtos'])) {
                    $aux = [];
                    foreach ($_POST['variacoes'] as $var) {
                        $var["peso"] = str_replace(",", ".", str_replace(".", "", $var["peso"]));
                        $aux[] = $var;
                    }

                    $params = [
                        $base_param => [
                            [
                                'id' => $_POST['product_id'],
                                'variacoes' => $aux
                            ]
                        ]
                    ];
                }
            } else {

                if (is_dir('./uploads/' . $_POST['type'] . '/' . $_POST['product_id'])) {
                    $imgs = [];
                    if ($handle = opendir('./uploads/' . $_POST['type'] . '/' . $_POST['product_id'])) {
                        while (false !== ($entry = readdir($handle))) {
                            if ($entry != "." && $entry != "..") {
                                //$imgs[] = base_url('/uploads/'.$_POST['type'].'/'.$_POST['product_id'].'/'.$entry);
                                $imgs[] = 'https://a-static.mlcdn.com.br/618x463/camiseta-ssb-brand-masculina-lisa-premium-100-algodao/theshirtbrazil/14691728895/20c5deb979bbf8f38ffe8424ce8c0bd3.jpg';
                            }
                        }
                        closedir($handle);
                    }

                    $params = [
                        $base_param => [
                            [
                                'id' => $_POST['product_id'],
                                'fotos' => $imgs
                            ]
                        ]
                    ];
                }
            }
        } elseif ($_POST["etapa"] == 3) {

            if ($base_param == "grades") {
                //exit("<pre>".print_r($_FILES,true)."</pre>");
                $imgs = [];

                $errors     = array();
                $maxsize    = 2097152;
                $acceptable = array(
                    'image/jpeg',
                    'image/jpg',
                    'image/png'
                );

                if (isset($_FILES)) {
                    $produtos = [];
                    foreach ($_FILES as $key => $campo) {
                        $prod_key_id = explode("_", $key);
                        $produto = [];
                        $i = 0;
                        foreach ($campo['name'] as $imagem) {
                            if (($campo['size'][$i] >= $maxsize) || ($campo['size'][$i] == 0)) {
                                $errors[] = 'Tamanho do arquivo excedido. A imagem deve ter até 2MB.';
                            }

                            if (!in_array($campo['type'][$i], $acceptable) && (!empty($campo['type'][$i]))) {
                                $errors[] = 'Tipo do arquivo inválido. Apenas JPG e PNG são aceitos.';
                            }

                            $image_info = getimagesize($campo["tmp_name"][$i]);
                            $image_width = $image_info[0];
                            $image_height = $image_info[1];
                            if ($image_width != 1200 || $image_height != 1200)
                                $errors[] = 'Largura e altura do arquivo deverá ser 1200px por 1200px.';

                            if (count($errors) === 0) {
                                $path = './uploads/' . $_POST['type'] . '/' . $_POST['product_id'] . '/';
                                if (!file_exists($path)) {
                                    mkdir($path, 0777, true);
                                }
                                $fileName = $campo['name'][$i];
                                $newFilePath = $path . $fileName;
                                $tmpFilePath = $campo['tmp_name'][$i];
                                if (!move_uploaded_file($tmpFilePath, $newFilePath)) {
                                    $errors[] = $campo["error"][$i];
                                } else {
                                    $produto["id"] = $prod_key_id[1];
                                    //$produto["fotos"][] = base_url('/uploads/'.$_POST['type'].'/'.$_POST['product_id'].'/'.$fileName);
                                    $produto["fotos"][] = 'https://a-static.mlcdn.com.br/618x463/camiseta-ssb-brand-masculina-lisa-premium-100-algodao/theshirtbrazil/14691728895/20c5deb979bbf8f38ffe8424ce8c0bd3.jpg';
                                }
                            }
                            $i++;
                        }
                        $produtos[] = $produto;
                    }

                    if (count($errors) > 0) {
                        exit(json_encode(['erro' => true, 'msg' => $errors]));
                    }

                    if (count($produtos)) {
                        $params = [
                            'produtos' => $produtos
                        ];
                    }
                }
            } else {
                if (isset($_FILES['manual'])) {
                    $validated = $this->validate([
                        'manual' => [
                            'uploaded[manual]',
                            'mime_in[manual,application/pdf]',
                            'max_size[manual,4096]',
                        ],
                    ]);

                    if (!$validated) {
                        exit(json_encode(['erro' => true, 'msg' => $this->validator->getErrors()['manual']]));
                    }
                    $avatar = $this->request->getFile('manual');
                    $avatar->move('./uploads/manuais/' . $base_param . '/' . $_POST['product_id'] . '/');
                }

                $params = [
                    $base_param => [
                        [
                            'id' => $_POST['product_id'],
                            'garantia' => $_POST['garantia']
                        ]
                    ]
                ];
            }
        } elseif ($_POST["etapa"] == 4) {

            $volumes = [];
            if (isset($_POST['altura']) && is_array($_POST['altura'])) {

                foreach ($_POST['altura'] as $key => $value) {
                    $volumes[] = [
                        'descricao' => $_POST['descricao'][$key],
                        'altura' => str_replace(",", ".", str_replace(".", "", $_POST['altura'][$key])),
                        'largura' => str_replace(",", ".", str_replace(".", "", $_POST['largura'][$key])),
                        'profundidade' => str_replace(",", ".", str_replace(".", "", $_POST['profundidade'][$key])),
                        'peso' => str_replace(",", ".", str_replace(".", "", $_POST['peso'][$key])),
                        'empilhamento_maximo' => $_POST['empilhamento_maximo'][$key],
                    ];
                }
            }

            if ($base_param == "grades") {
                if (isset($_FILES['manual'])) {
                    $validated = $this->validate([
                        'manual' => [
                            'uploaded[manual]',
                            'mime_in[manual,application/pdf]',
                            'max_size[manual,4096]',
                        ],
                    ]);

                    if (!$validated) {
                        exit(json_encode(['erro' => true, 'msg' => $this->validator->getErrors()['manual']]));
                    }
                    $avatar = $this->request->getFile('manual');
                    $avatar->move('./uploads/manuais/grades/' . $_POST['product_id'] . '/');
                }

                if (@count($_POST['prodvar']) > 0) {
                    $count_prodvar = 0;
                    $embalagens = [];
                    foreach ($_POST['prodvar'] as $prodvar) {
                        if ($_POST['emb_altura'])
                            $embalagens[] = ['caracteristica_id' => 2, 'valor' => $_POST['emb_altura']];
                        if ($_POST['emb_largura'])
                            $embalagens[] = ['caracteristica_id' => 3, 'valor' => $_POST['emb_largura']];
                        if ($_POST['emb_profundidade'])
                            $embalagens[] = ['caracteristica_id' => 4, 'valor' => $_POST['emb_profundidade']];
                        if ($_POST['emb_cubagem'])
                            $embalagens[] = ['caracteristica_id' => 5, 'valor' => $_POST['emb_cubagem']];

                        $params["produtos"][$count_prodvar] = [
                            'id' => $prodvar,
                            'peso' => str_replace(",", ".", str_replace(".", "", $_POST['emb_peso'])),
                            'garantia' => $_POST['garantia'],
                            'ultimo_fornecedor_id' => $_POST['fornecedor'],
                        ];
                        if (!empty($embalagens))
                            $params["produtos"][$count_prodvar]['embalagens'] = $embalagens;
                        if (!empty($volumes))
                            $params["produtos"][$count_prodvar]['volumes'] = $volumes;

                        $count_prodvar++;
                    }
                }
            } else {
                $params = [
                    "produtos" => [
                        [
                            'id' => $_POST['product_id'],
                            'embalagens' => [
                                ['caracteristica_id' => 2, 'valor' => $_POST['emb_altura']],
                                ['caracteristica_id' => 3, 'valor' => $_POST['emb_largura']],
                                ['caracteristica_id' => 4, 'valor' => $_POST['emb_profundidade']],
                                ['caracteristica_id' => 5, 'valor' => $_POST['emb_cubagem']],
                                //['caracteristica_id' => 10, 'valor' => $_POST['emb_peso']],
                            ],
                            'peso' => str_replace(",", ".", str_replace(".", "", $_POST['emb_peso']))
                        ]
                    ]
                ];

                $params["produtos"][0]['volumes'] = $volumes;
            }
        } elseif ($_POST["etapa"] == 5) {
            $params = [
                $base_param => [
                    [
                        'id' => $_POST['product_id'],
                        'ativo' => $_POST['ativo'],
                        'situacao_dropship' => $_POST['situacao_dropship'],
                        'ativo_dropship' => 1,
                    ]
                ]
            ];
        }

        if (isset($params)) {
            //exit(json_encode($params));
            if ($base_param == "grades") {
                if ($_POST["etapa"] == 3 || $_POST["etapa"] == 4) {
                    $base_request = 'produto';
                    $base_param = "produtos";
                }
            }

            $client = $this->curl;
            $response = $client->request('POST', $base_request, ['json' => $params]);
            $code = $response->getStatusCode(); // 200
            $reason = $response->getReasonPhrase(); // OK
            $body = $response->getBody();

            if (strpos($response->getHeader('content-type'), 'application/json') !== false) {
                $body = json_decode($body);
            }

            if ($base_param == "produtos") {
                if ($body->produtos[0]->id == 0) {
                    exit(json_encode(['erro' => true, 'msg' => $body->produtos[0]->mensagem]));
                }
                if (is_dir('./uploads/' . $_POST['type'] . '/' . $body->produtos[0]->id) && $_POST["etapa"] > 3) {
                    array_map('unlink', glob('./uploads/' . $_POST['type'] . '/' . $body->produtos[0]->id . "/*.*"));
                    rmdir('./uploads/' . $_POST['type'] . '/' . $body->produtos[0]->id);
                }
                exit(json_encode(['erro' => false, 'data' => $body->produtos[0]]));
            } else {
                if ($body->grades[0]->id == 0) {
                    exit(json_encode(['erro' => true, 'msg' => $body->grades[0]->mensagem]));
                }
                if (is_dir('./uploads/' . $_POST['type'] . '/' . $body->grades[0]->id) && $_POST["etapa"] > 3) {
                    array_map('unlink', glob('./uploads/' . $_POST['type'] . '/' . $body->grades[0]->id . "/*.*"));
                    rmdir('./uploads/' . $_POST['type'] . '/' . $body->grades[0]->id);
                }
                exit(json_encode(['erro' => false, 'data' => $body->grades[0]]));
            }

            //exit("<pre>".print_r($body,true)."</pre>");
        } else {
            exit(json_encode(['erro' => false, 'data' => ["id" => $_POST['product_id']]]));
        }
    }
}
