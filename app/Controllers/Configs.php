<?php

namespace App\Controllers;

class Configs extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    public function __construct() {
        $this->styles = [
            '/plugins/datatables-bs4/css/dataTables.bootstrap4.min.css',
            '/plugins/datatables-responsive/css/responsive.bootstrap4.min.css',
            '/plugins/datatables-buttons/css/buttons.bootstrap4.min.css',
        ];

        $this->scripts = [
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
            '/plugins/datatables-buttons/js/buttons.bootstrap4.min.js',
            '/plugins/jszip/jszip.min.js',
            '/plugins/pdfmake/vfs_fonts.js',
            '/plugins/datatables-buttons/js/buttons.html5.min.js',
            '/plugins/datatables-buttons/js/buttons.print.min.js',
            '/plugins/datatables-buttons/js/buttons.colVis.min.js',
            '/plugins/moment/moment.min.js',
            '/plugins/inputmask/jquery.inputmask.min.js',
            '/plugins/select2/js/select2.full.min.js',
            '/plugins/fileinput/piexif.min.js',
            '/plugins/fileinput/sortable.min.js',
            '/plugins/fileinput/bootstrap.bundle.min.js',
            '/plugins/fileinput/pt-BR.js',
        ];

        $this->context = [
            'pagetitle' => "Configurações",
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'styles' => $this->styles,
            'scripts' => $this->scripts
        ];
        helper(['url', 'Form', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    public function api_get_categorias() {
        $params = ['ativo' => 1];
        $client = $this->curl;
        $response = $client->request('GET', 'categoria', ['form_params' => $params]);
        $code = $response->getStatusCode(); // 200
        $reason = $response->getReasonPhrase(); // OK
        $body = $response->getBody();

        if (strpos($response->getHeader('content-type'), 'application/json') !== false) {
            $body = json_decode($body);
            $aux = [];
            if(count($body->categorias)) {
                if (!file_exists('./uploads/dados_cpm')) {
                    mkdir('./uploads/dados_cpm', 0777, true);
                }
                $fp = fopen("./uploads/dados_cpm/categorias.txt","wb");
                $content = "";
                foreach($body->categorias as $cat) {
                    if(!preg_grep( "/".$cat->DESCRICAO."/i" , $aux ) && !empty(trim($cat->DESCRICAO))) {
                        $content .= "{".$cat->ID."}".$cat->DESCRICAO."|";
                        $aux[] = $cat->DESCRICAO;
                    }
                }
            }
            fwrite($fp,substr($content, 0, -1));
            fclose($fp);
            session()->setFlashdata('msg', display_success_msg("Categorias para geração de planilha atualizadas."));
        } else {
            session()->setFlashdata('msg', display_error_msg($body->mensagem));
        }
        return redirect()->to('/configs')->withInput();

    }

    public function api_get_grupos() {
        $params = ['ativo' => 1];
        $client = $this->curl;
        $response = $client->request('GET', 'grupo', ['form_params' => $params]);
        $code = $response->getStatusCode(); // 200
        $reason = $response->getReasonPhrase(); // OK
        $body = $response->getBody();

        if (strpos($response->getHeader('content-type'), 'application/json') !== false) {
            $body = json_decode($body);
        }

        $totalData = count($body->grupos);
        $totalFiltered = $totalData;

        $data = array();
        
        foreach ($body->grupos as $cat)
        {
            $nestedData[0] = $cat->ID;
            $nestedData[1] = $cat->NOME;
            $data[] = $nestedData;
        }

        $json_data = array(
              "recordsTotal"    => intval($totalData),  
              "recordsFiltered" => intval($totalFiltered), 
              "data"            => $data   
        );

        exit(json_encode($json_data));

    }

    public function api_get_subgrupos() {
        $params = ['ativo' => 1];
        $client = $this->curl;
        $response = $client->request('GET', 'subgrupo', ['form_params' => $params]);
        $code = $response->getStatusCode(); // 200
        $reason = $response->getReasonPhrase(); // OK
        $body = $response->getBody();

        if (strpos($response->getHeader('content-type'), 'application/json') !== false) {
            $body = json_decode($body);
        }
        
        $totalData = count($body->subgrupos);
        $totalFiltered = $totalData;

        $data = array();
        
        foreach ($body->subgrupos as $cat)
        {
            $nestedData[0] = $cat->ID;
            $nestedData[1] = $cat->DESCRICAO;
            $data[] = $nestedData;
        }

        $json_data = array(
              "recordsTotal"    => intval($totalData),  
              "recordsFiltered" => intval($totalFiltered), 
              "data"            => $data   
        );

        exit(json_encode($json_data));

    }

}
