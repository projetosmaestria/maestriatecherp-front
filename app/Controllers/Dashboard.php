<?php

namespace App\Controllers;

class Dashboard extends BaseController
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
            '/plugins/daterangepicker/daterangepicker.css',
        ];
        $this->scripts = [
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
            '/plugins/datatables-buttons/js/dataTables.buttons.min.js',
            '/plugins/datatables-buttons/js/buttons.bootstrap4.min.js',
            '/plugins/moment/moment.min.js',
            '/plugins/moment/locale/pt-br.js',
            '/plugins/daterangepicker/daterangepicker.js',
            '/dist/js/pages/dashboard3.js'
        ];
        $this->context = [
            'pagetitle' => "Dashboard",
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'styles' => $this->styles,
            'scripts' => $this->scripts
        ];
        helper(['url', 'Curl', 'Params']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    public function index()
    {
        return view('dashboard/index', $this->context);
    }

    public function api_get() {
        $params = array_merge(gen_dashboard_params_api(false));
        $client = $this->curl;
        $response = $client->request('GET', 'dashboardDropship', ['form_params' => $params]);
        $code = $response->getStatusCode(); // 200
        $reason = $response->getReason(); // OK
        $body = $response->getBody();

        if (strpos($response->getHeader('content-type'), 'application/json') !== false) {
            $body = json_decode($body);
            $body->valor_pedidos_venda_aberto = number_format($body->valor_pedidos_venda_aberto, 2, ",", ".");
            $body->valor_pedidos_compra_aberto = number_format($body->valor_pedidos_compra_aberto, 2, ",", ".");
            $body->valor_pedidos_venda_mes_vigente = number_format($body->valor_pedidos_venda_mes_vigente, 2, ",", ".");
            $body->valor_pedidos_venda_mes_anterior = number_format($body->valor_pedidos_venda_mes_anterior, 2, ",", ".");
            return json_encode($body);
        }

        return json_encode(["erro"=>true]);
    }

    public function api_get_prodDSD() {
        $params = array_merge(gen_dashboard_params_api(false));
        $client = $this->curl;
        $response = $client->request('GET', 'produtoDropshipDashboard', ['form_params' => $params]);
        $code = $response->getStatusCode(); // 200
        $reason = $response->getReason(); // OK
        $body = $response->getBody();

        if (strpos($response->getHeader('content-type'), 'application/json') !== false) {
            $body = json_decode($body);
            return json_encode($body);
        }

        return json_encode(["erro"=>true]);
    }

    public function api_get_vendas() {
        $params = array_merge(gen_dashboard_params_api(true));
        $client = $this->curl;
        $response = $client->request('GET', 'pedidoDropshipDashboard', ['form_params' => $params]);
        $code = $response->getStatusCode(); // 200
        $reason = $response->getReason(); // OK
        $body = $response->getBody();

        if (strpos($response->getHeader('content-type'), 'application/json') !== false) {
            $body = json_decode($body);

            $startTime = strtotime( convertDateBRToEU(trim($_POST["data_inicial"])) );
            $endTime = strtotime( convertDateBRToEU(trim($_POST["data_final"])) );

            $aux = [];
            for ( $i = $startTime; $i <= $endTime; $i = $i + 86400 ) {
              $aux[date( 'Y-m-d', $i )]["label"] = date( 'd/m/y', $i );
              $aux[date( 'Y-m-d', $i )]["data"] = 0;
              $aux[date( 'Y-m-d', $i )]["extra"] = 0;
            }

            $total_valor = 0;
            $total_qtd = 0;
            foreach($body->pedidos as $ped) {
                if(array_key_exists($ped->data_cadastro, $aux)) {
                    $aux[$ped->data_cadastro]["data"] += $ped->valor_total;
                    $aux[$ped->data_cadastro]["extra"] += $ped->quantidade;
                    $total_valor += $ped->valor_total;
                    $total_qtd += $ped->quantidade;
                }
            }

            $labels = [];
            $datas = [];
            $extras = [];
            foreach($aux as $x) {
                $labels[] = $x['label'];
                $datas[] = $x['data'];
                $extras[] = $x['extra'];
            }

            return json_encode(["erro"=>false,"data"=>array($labels, $datas, $extras, number_format($total_valor,2,",","."), $total_qtd)]);
        }

        return json_encode(["erro"=>true]);
    }

    public function api_get_produtos() {
        $columns = array( 
            0 => 'produto', 
            1 => 'situacao', 
            2 => 'data',
            3 => 'obs'
        );
        $params = array_merge(gen_initial_params_api($columns), gen_dashboard_produtos_params_api());
        $client = $this->curl;
        $response = $client->request('GET', 'situacaoProdutoDropship', ['form_params' => $params]);
        $code = $response->getStatusCode(); // 200
        $reason = $response->getReason(); // OK
        $body = $response->getBody();

        if (strpos($response->getHeader('content-type'), 'application/json') !== false) {
            $body = json_decode($body);
        }

        $totalData = $body->total_count;
        $totalFiltered = $totalData;

        $data = array();
        if(!empty($body->historico))
        {
            foreach ($body->historico as $prod)
            {
                $nestedData[0] = $prod->produto_id ." / ".$prod->descricao;
                $nestedData[1] = $prod->situacao;
                $nestedData[2] = date("d/m/Y", strtotime($prod->data));
                $nestedData[3] = $prod->OBSERVACOES;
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
}
