<?php

namespace App\Controllers;

class Financial extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $curl;

    public function __construct() {
        $this->styles = [
            '/plugins/datatables-bs4/css/dataTables.bootstrap4.min.css',
            '/plugins/datatables-responsive/css/responsive.bootstrap4.min.css',
            '/plugins/datatables-buttons/css/buttons.bootstrap4.min.css',
        ];

        $this->scripts = [
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
            '/plugins/datatables-buttons/js/dataTables.buttons.min.js',
            '/plugins/datatables-buttons/js/buttons.bootstrap4.min.js',
            '/plugins/jszip/jszip.min.js',
            '/plugins/pdfmake/pdfmake.min.js',
            '/plugins/pdfmake/vfs_fonts.js',
            '/plugins/datatables-buttons/js/buttons.html5.min.js',
            '/plugins/datatables-buttons/js/buttons.print.min.js',
            '/plugins/datatables-buttons/js/buttons.colVis.min.js',
            '/plugins/moment/moment.min.js',
            '/plugins/select2/js/select2.full.min.js',
            '/plugins/inputmask/jquery.inputmask.min.js',
            '/dist/js/pages/financial.js'
        ];

        $this->context = [
            'pagetitle' => "Compras",
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'styles' => $this->styles,
            'scripts' => $this->scripts
        ];

        helper(['url', 'Form', 'Curl', 'Params']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    public function index()
    {
        //$this->context['situacoes'] = get_situacoes_pedido_sem_ea();
        return view('financial/index', $this->context);
    }

    public function api_get() {

        $pedidos = [];

        $columns = array( 
            0 => 'id', 
            1 => 'identificacao_interna', 
            2 => 'data_cadastro',
            3 => 'fornecedor.razao_social',
            4 => 'valor_total_geral',
            5 => 'situacao',
            6 => 'actions'
        );

        $params = array_merge(gen_initial_params_api($columns), gen_financial_params_api());

        $client = $this->curl;
        $response = $client->request('GET', 'pedidoCompra', ['form_params' => $params]);
        $code = $response->getStatusCode(); // 200
        $reason = $response->getReason(); // OK
        $body = $response->getBody();

        if (strpos($response->getHeader('content-type'), 'application/json') !== false) {
            $body = json_decode($body);
        }

        /*if($body->erro == true) {
            session()->setFlashdata('error', $body->mensagem);
            return redirect()->to('/dashboard')->withInput();
        }*/

        //exit("<pre>".print_r($params,true)."</pre>");

        //$totalData = count($body->pedidos);
        $totalData = $body->total_count;
        $totalFiltered = $totalData;

        $data = array();
        if(!empty($body->pedidos))
        {
            foreach ($body->pedidos as $pedido)
            {
                $nestedData[0] = $pedido->id;
                $nestedData[1] = $pedido->identificacao_interna;
                $nestedData[2] = date("d/m/Y", strtotime($pedido->data_cadastro));
                $nestedData[3] = $pedido->fornecedor->id." / ".$pedido->fornecedor->razao_social;
                $nestedData[4] = "R$".number_format($pedido->valor_total_geral, 2, ',', '.');
                $nestedData[5] = get_situacoes_pedido($pedido->situacao);
                $nestedData[6] = '
                    <div class="btn-group">
                        <a class="btn btn-default" href="'.base_url('financial/details/'.$pedido->id).'">Ver</a>
                    </div>';
                $data[] = $nestedData;
            }
        }

        $json_data = array(
              "draw"            => intval($_POST['draw']),  
              "recordsTotal"    => intval($totalData),  
              "recordsFiltered" => intval($totalFiltered), 
              "data"            => $data   
        );
              
        exit(json_encode($json_data)); 

    }

    public function details($id)
    {
        $this->styles[] = '/plugins/bs-stepper/css/bs-stepper.min.css';
        $this->context['styles'] = $this->styles;
        
        $params = ['offset' => 0, 'limit' => 1, 'id' => $id];

        $client = $this->curl;
        $response = $client->request('GET', 'pedidoCompra', ['form_params' => $params]);
        $code = $response->getStatusCode(); // 200
        $reason = $response->getReason(); // OK
        $body = $response->getBody();

        if (strpos($response->getHeader('content-type'), 'application/json') !== false) {
            $body = json_decode($body);
        }

        //exit("<pre>".print_r($body,true)."</pre>");
        $this->context['pedido'] = $body->pedidos[0];
        $this->context['situacoes'] = get_situacoes_pedido();
        return view('financial/details', $this->context);
    }
}
