<?php
namespace App\Controllers;

class Expedition extends BaseController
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
            '/plugins/inputmask/jquery.inputmask.min.js',
            //'/dist/js/pages/expeditions.js'
        ];

        $this->context = [
            'pagetitle' => "Expedições",
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'styles' => $this->styles,
            //'scripts' => $this->scripts
        ];

        helper(['url', 'Form', 'Curl', 'Params']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    public function index(){
        $this->scripts[] = '/dist/js/pages/expeditions.js';
        $this->context['scripts'] = $this->scripts;

        $client = $this->curl;
        $response = $client->request('GET', 'expedicao/');
        $code = $response->getStatusCode(); // 200
        $reason = $response->getReason(); // OK
        $expedicoes = $response->getBody();
        
        $this->context['expedicoes'] = json_decode($expedicoes);
        $this->context['baseURI'] = curl_opts()['baseURI'];

        return view('expedition/index', $this->context);
    }

    public function details($id){
        //$this->scripts[] = '/dist/js/pages/expedition_details.js';
        $this->context['scripts'] = $this->scripts;

        $client = $this->curl;
        $response = $client->request('GET', 'expedicao/'.$id);
        $code = $response->getStatusCode(); // 200
        $reason = $response->getReason(); // OK
        $expedicao = json_decode($response->getBody());
        
        $total = 0;
        for($i = 0; $i < count($expedicao->notas); $i++){
            $total += $expedicao->notas[$i]->total_nf;
        }

        $this->context['expedicao'] = $expedicao;
        $this->context['total'] = str_replace('.',',',$total);
        $this->context['baseURI'] = curl_opts()['baseURI'];

        return view('expedition/details', $this->context);
    }
}