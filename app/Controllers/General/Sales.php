<?php

namespace App\Controllers\General;
use App\Controllers\BaseController;
use App\Libraries\ListagemVendas;

class Sales extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];

    public function __construct() {
        $this->styles = [
            '/plugins/toastr/toastr.min.css'
        ];

        $this->scripts = [
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
            '/plugins/datatables-buttons/js/dataTables.buttons.min.js',
            '/plugins/datatables-buttons/js/buttons.bootstrap4.min.js',
            '/plugins/jszip/jszip.min.js',
            '/plugins/pdfmake/vfs_fonts.js',
            '/plugins/datatables-buttons/js/buttons.html5.min.js',
            '/plugins/datatables-buttons/js/buttons.print.min.js',
            '/plugins/datatables-buttons/js/buttons.colVis.min.js',
            '/plugins/datatables-buttons/js/pdfmake.min.js',
            '/plugins/datatables-buttons/js/vfs_fonts.js',
            '/plugins/moment/moment.min.js',
            '/plugins/inputmask/jquery.inputmask.min.js',
            '/plugins/toastr/toastr.min.js',
            '/plugins/select2/js/select2.full.min.js',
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
    }

    // Listagem no padrão de telas (App\Libraries\ListagemVendas); os formulários abaixo continuam os antigos
    public function index() {
        return ListagemVendas::tela('pedidos');
    }

    public function exportar($formato = 'xlsx') {
        return ListagemVendas::exportar('pedidos', (string) $formato, $this->request);
    }

    /** Planilha dos produtos e serviços dos registros (filtrados, selecionados ou um só), 017.64 em orçamentos. */
    public function exportarItens($formato = 'xlsx') {
        return ListagemVendas::exportarItens('pedidos', (string) $formato, $this->request);
    }

    /**
     * Mais ações > Comissão marketplace > Imprimir: o demonstrativo do pedido em PDF no modelo de relatório padrão
     * (GET /pedidos_venda/:id/comissao_marketplace). Permissões 696.01 (Acessar) e 696.06 (Relatório).
     */
    public function comissaoMarketplacePdf($id = null)
    {
        foreach (['696.01', '696.06'] as $codigo) {
            if ($negado = sem_permissao($codigo)) {
                return $negado;
            }
        }
        $id = (int) $id;
        $curl = \Config\Services::curlrequest(curl_opts());
        $resposta = $curl->request('GET', 'pedidos_venda/' . $id . '/comissao_marketplace', ['http_errors' => false]);
        $d = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($d->pedido)) {
            $motivo = isset($d->message) ? strip_tags(str_replace('<br>', ' ', $d->message)) : '';
            return $this->response->setStatusCode($resposta->getStatusCode() === 403 ? 403 : ($resposta->getStatusCode() === 404 ? 404 : 502))
                ->setBody('Não foi possível gerar o demonstrativo da comissão marketplace. ' . ($motivo ?: 'Volte e tente novamente.'));
        }
        $moeda = fn($v) => ($v < 0 ? '− ' : '') . 'R$ ' . number_format(abs((float) $v), 2, ',', '.');
        $p = $d->pedido;
        $r = $d->resumo;
        $filtros = implode(' · ', array_filter([
            'Pedido ' . $p->codigo,
            $p->marketplace ? ($p->intermediador ?: 'Marketplace sem intermediador') : 'Venda sem marketplace',
            $p->id_interna ? 'Id. interna ' . $p->id_interna : '',
            $p->pedido_externo ? 'Pedido no canal ' . $p->pedido_externo : '',
            $p->cliente,
            'Resultado ' . $moeda($r->resultado) . ($r->margem === null ? '' : ' (margem ' . number_format($r->margem, 1, ',', '.') . '%)'),
        ]));
        $colunas = [
            ['titulo' => 'Quadro', 'largura' => '16%'], ['titulo' => 'Descrição', 'largura' => '44%'],
            ['titulo' => 'Origem', 'largura' => '22%'], ['titulo' => 'Valor', 'largura' => '18%', 'classe' => 'num direita'],
        ];
        $linhas = [];
        if (!empty($d->sem_dados)) {
            $linhas[] = ['—', $d->mensagem, '', ''];
        } else {
            foreach ($d->quadro_pedido as $l) {
                $linhas[] = ['Pedido', $l->descricao, $l->origem_rotulo, $moeda($l->valor)];
            }
            $linhas[] = ['Pedido', ['texto' => 'Total do pedido', 'sub' => ''], '', $moeda($d->total_pedido)];
            foreach ($d->detalhes as $l) {
                $obs = trim(($l->conta ? '' : 'Não somado. ') . ($l->observacao ?? ''));
                $linhas[] = ['Comissões e detalhes', ['texto' => $l->descricao, 'sub' => $obs], $l->origem_rotulo, $moeda($l->valor)];
            }
            $linhas[] = ['Comissões e detalhes', 'Total dos detalhes', '', $moeda($d->total_detalhes)];
            if (!empty($d->frete)) {
                $linhas[] = ['Frete', 'Frete real (informado pelo canal)', '', $moeda($d->frete->real)];
                $linhas[] = ['Frete', 'Cobrado pelo canal', '', $moeda($d->frete->canal)];
                $linhas[] = ['Frete', 'Empresa' . ($d->frete->empresa_dc === 'C' ? ' (a pagar)' : ' (sobra)'), '', $moeda($d->frete->empresa)];
            }
            $linhas[] = ['Resultado', ['texto' => 'Resultado do pedido', 'sub' => 'Margem ' . ($r->margem === null ? '—' : number_format($r->margem, 1, ',', '.') . '%') . ' (resultado ÷ valor de venda)'], '', $moeda($r->resultado)];
        }
        $exportacao = new \App\Libraries\Exportacao($curl);
        return $exportacao->pdf('comissao-marketplace-pedido-' . $p->codigo, 'Comissão marketplace do pedido ' . $p->codigo, $colunas, $linhas, $filtros);
    }

    public function type()
    {
        return view('general/sales/type', $this->context);
    }

    public function create(){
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

    public function edit($id) {
        $this->scripts[] = '/plugins/bootstrap-switch/js/bootstrap-switch.min.js';
        $this->scripts_m[] = '/dist/js/general/sales/edit.js';
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        $this->context['id'] = $id;
        return view('general/sales/form', $this->context);
    }

    public function view($id) {
        $this->scripts[] = '/plugins/bootstrap-switch/js/bootstrap-switch.min.js';
        $this->scripts_m[] = '/dist/js/general/sales/view.js';
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        $this->context['id'] = $id;
        return view('general/sales/form', $this->context);
    }

    // Nova OS: no desktop usa o formulário único (Sales::budget com tipo 3); no celular continua a tela própria
    public function work_order(){
        if (!session()->get('mobile')) {
            return redirect()->to(base_url('sales/budget?tipo=3'));
        }
        $this->styles[] = '/plugins/bs-stepper/css/bs-stepper.min.css';
        //$this->scripts_m[] = '/dist/js/pages/sales_modules/helper_form_sale.js';

        if(session()->get('mobile'))
            $this->scripts_m[] = '/dist/js/pages/sales_mobile.js';
        else
            $this->scripts_m[] = '/dist/js/pages/sales_new.js';

        $this->scripts_m[] = '/dist/js/pages/sales.js';
        $this->context['scripts_m'] = $this->scripts_m;
        $this->context['styles'] = $this->styles;
        $this->context['estados'] = get_uf();
        $this->context['baseURI'] = api_url_empresa(true);
        
        if (session()->get('mobile')) {
            return view('general/sales/m_work_order', $this->context);
        }
        return view('general/sales/work_order', $this->context);
    }

}
