<?php

namespace App\Controllers;

class Groups extends BaseController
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
            '/plugins/pdfmake/vfs_fonts.js',
            '/plugins/datatables-buttons/js/buttons.html5.min.js',
            '/plugins/datatables-buttons/js/buttons.print.min.js',
            '/plugins/datatables-buttons/js/buttons.colVis.min.js',
            '/plugins/datatables-buttons/js/pdfmake.min.js',
            '/plugins/datatables-buttons/js/vfs_fonts.js',
            '/plugins/moment/moment.min.js',
            '/plugins/inputmask/jquery.inputmask.min.js',
            '/dist/js/pages/groups.js'
        ];

        $this->context = [
            'pagetitle' => "Grupos",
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
        return view('groups/index', $this->context);
    }

    public function api_get() {

        $columns = array( 
            0 => 'codigo', 
            1 => 'nome',
            2 => 'ativo',
            3 => 'data_cadastro',
            4 => 'actions'
        );
        
        $params = array_merge(gen_initial_params_api($columns));

        $client = $this->curl;
        $response = $client->request('GET', 'grupo', ['query' => $params]);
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

        //exit("<pre>".print_r($body,true)."</pre>");

        //$totalData = count($body->produtos);
        $totalData = $body->total;
        $totalFiltered = $totalData;

        $data = array();
        if(!empty($body->data))
        {
            foreach ($body->data as $grupo)
            {
                $nestedData[0] = $grupo->codigo;
                $nestedData[1] = $grupo->nome;
                $nestedData[2] = $grupo->ativo;
                $nestedData[3] = date("d/m/Y", strtotime($grupo->data_cadastro));
                $nestedData[4] = '
                    <div class="btn-group">
                      <button type="button" class="btn btn-default">Ver</button>
                      <button type="button" class="btn btn-default dropdown-toggle dropdown-icon" data-toggle="dropdown" aria-expanded="false">
                        <span class="sr-only">Toggle Dropdown</span>
                      </button>
                      <div class="dropdown-menu" role="menu" style="">
                        <a class="dropdown-item" href="#">Editar</a>
                      </div>
                    </div>
                ';
                $data[] = $nestedData;
            }
        }

        $json_data = array(
              "draw"            => intval($_POST['draw']),  
              "recordsTotal"    => intval($totalData),  
              "recordsFiltered" => intval($totalFiltered), 
              "data"            => $data   
        );

        exit(json_encode($json_data, JSON_UNESCAPED_SLASHES|JSON_UNESCAPED_UNICODE)); 

    }

}
