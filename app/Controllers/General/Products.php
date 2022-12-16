<?php

namespace App\Controllers\General;
use App\Controllers\BaseController;

class Products extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];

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
            '/plugins/toastr/toastr.min.js'
        ];

        $this->scripts_m = [];

        $this->context = [
            'pagetitle' => "Produtos",
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'styles' => $this->styles,
            'scripts' => $this->scripts,
            'scripts_m' => $this->scripts_m
        ];
    }

    public function index() {
        $this->styles[] = '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css';
        $this->scripts[] = '/plugins/datatables-checkboxes/js/dataTables.checkboxes.min.js';
        $this->scripts_m[] ='/dist/js/general/products/index.js';
        $this->scripts_m[] ='/dist/js/helpers/filters.js';
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('general/products/index', $this->context);
    }

    public function create() {
        $this->scripts[] = '/plugins/bootstrap-switch/js/bootstrap-switch.min.js';
        $this->scripts_m[] = '/dist/js/general/products/create.js';
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('general/products/form', $this->context);
    }


public function create_simple()
    {
        $this->scripts[] = '/plugins/bootstrap-switch/js/bootstrap-switch.min.js';
        $this->scripts[] = '/dist/js/general/pages/product_contents.js';
        $this->scripts[] = '/dist/js/general/pages/product_simple.js';
        $this->context['scripts'] = $this->scripts;

        return view('general/products/create_simple', $this->context);
    }

    public function attribute()
    {
        $this->context['scripts'] = $this->scripts;

        $client = $this->curl;

        /*** início get características grade ***/
        $params = ['offset' => 0, 'limit' => 99];
        $response_caracs = $client->request('GET', 'caracteristicaGrade', ['form_params' => $params]);
        $code_caracs = $response_caracs->getStatusCode(); // 200
        $reason_caracs = $response_caracs->getReason(); // OK
        $body_caracs = $response_caracs->getBody();

        if (strpos($response_caracs->getHeader('content-type'), 'application/json') !== false) {
            $body_caracs = json_decode($body_caracs);
        }
        /*** fim get características grade ***/

        /*if($body->erro == true) {
            session()->setFlashdata('error', $body->mensagem);
            return redirect()->to('/dashboard')->withInput();
        }*/

        // exit("<pre>".print_r($body_caracs,true)."</pre>");

        $this->context['caracs'] = $body_caracs->caracteristicas;

        return view('products/attribute', $this->context);
    }

    public function create_configurable()
    {
        $this->scripts[] = '/plugins/bs-custom-file-input/bs-custom-file-input.min.js';
        $this->scripts[] = '/dist/js/general/pages/product_contents.js';
        $this->scripts[] = '/dist/js/general/pages/product_configurable.js';
        $this->context['scripts'] = $this->scripts;
        
        $client = $this->curl;

        //session()->setFlashdata('error', $body->mensagem);

        if(!isset($_POST['atributo'])) {
            /*** início get características grade ***/
            $params = ['offset' => 0, 'limit' => 99];
            $response_caracs = $client->request('GET', 'caracteristicaGrade', ['form_params' => $params]);
            $code_caracs = $response_caracs->getStatusCode(); // 200
            $reason_caracs = $response_caracs->getReason(); // OK
            $body_caracs = $response_caracs->getBody();

            if (strpos($response_caracs->getHeader('content-type'), 'application/json') !== false) {
                $body_caracs = json_decode($body_caracs);
            }
            /*** fim get características grade ***/

            /*if($body->erro == true) {
                session()->setFlashdata('error', $body->mensagem);
                return redirect()->to('/dashboard')->withInput();
            }*/

            // exit("<pre>".print_r($body_caracs,true)."</pre>");

            $this->context['caracs'] = $body_caracs->caracteristicas;

            return view('products/attribute', $this->context);
        }
        
        /*if($body->erro == true) {
            session()->setFlashdata('error', $body->mensagem);
            return redirect()->to('/dashboard')->withInput();
        }*/

        // exit("<pre>".print_r($body_caracs,true)."</pre>");

        $this->context['caracs'] = $_POST['atributo'];
        //session()->setFlashdata('atributo', $_POST['atributo']);

        return view('general/products/create_configurable', $this->context);
    }

    public function edit_simple($id)
    {
        $this->scripts[] = '/plugins/bs-custom-file-input/bs-custom-file-input.min.js';
        $this->scripts[] = '/dist/js/pages/product_contents.js';
        $this->scripts[] = '/dist/js/pages/product_simple.js';
        $this->context['scripts'] = $this->scripts;

        $params = ['id' => $id];
        $client = $this->curl;
        $response = $client->request('GET', 'produto', ['form_params' => $params]);
        $code = $response->getStatusCode(); // 200
        $reason = $response->getReason(); // OK
        $body = $response->getBody();

        if (strpos($response->getHeader('content-type'), 'application/json') !== false) {
            $body = json_decode($body);
        }

        //exit("<pre>".print_r($body,true)."</pre>");

        $this->context['produto'] = $body->produtos[0];

        return view('products/create_simple', $this->context);
    }

    public function edit_configurable($id)
    {
        $this->scripts[] = '/plugins/bs-custom-file-input/bs-custom-file-input.min.js';
        $this->scripts[] = '/dist/js/pages/product_contents.js';
        $this->scripts[] = '/dist/js/pages/product_configurable.js';
        $this->context['scripts'] = $this->scripts;

        $params = ['id' => $id];
        $client = $this->curl;
        $response = $client->request('GET', 'grade', ['form_params' => $params]);
        $code = $response->getStatusCode(); // 200
        $reason = $response->getReason(); // OK
        $body = $response->getBody();

        if (strpos($response->getHeader('content-type'), 'application/json') !== false) {
            $body = json_decode($body);

            if(count($body->grades[0]->variacoes) == 0) {
                session()->setFlashdata('msg', display_error_msg("A grade não possui características cadastradas."));
                return redirect()->to('/products');
            }

            $caracs = [];
            foreach($body->grades[0]->variacoes[0]->variacoes as $var) {
                $caracs[] = $var->caracteristica_id;
            }

            if(@$_POST['atributo']) {
                $this->context['caracs'] = $_POST['atributo'];
            } else {

                if(count($caracs) == 0) {
                    /*** início get características grade ***/
                    $params = ['offset' => 0, 'limit' => 99];
                    $response_caracs = $client->request('GET', 'caracteristicaGrade', ['form_params' => $params]);
                    $code_caracs = $response_caracs->getStatusCode(); // 200
                    $reason_caracs = $response_caracs->getReason(); // OK
                    $body_caracs = $response_caracs->getBody();

                    if (strpos($response_caracs->getHeader('content-type'), 'application/json') !== false) {
                        $body_caracs = json_decode($body_caracs);
                    }
                    /*** fim get características grade ***/

                    /*if($body->erro == true) {
                        session()->setFlashdata('error', $body->mensagem);
                        return redirect()->to('/dashboard')->withInput();
                    }*/

                    // exit("<pre>".print_r($body_caracs,true)."</pre>");

                    $this->context['caracs'] = $body_caracs->caracteristicas;
                    $this->context['produto_id'] = $id;

                    return view('products/attribute', $this->context);
                } else {
                    $this->context['caracs'] = $caracs;
                }

            }
        }

        //session()->setFlashdata('atributo', $this->context['caracs']);
        $this->context['produto'] = $body->grades[0];

        return view('products/create_configurable', $this->context);
    }



    public function edit($id) {
        $this->scripts[] = '/plugins/bootstrap-switch/js/bootstrap-switch.min.js';
        $this->scripts_m[] = '/dist/js/general/products/edit.js';
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        $this->context['id'] = $id;
        return view('general/products/form', $this->context);
    }

    public function view($id) {
        $this->scripts[] = '/plugins/bootstrap-switch/js/bootstrap-switch.min.js';
        $this->scripts_m[] = '/dist/js/general/products/view.js';
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        $this->context['id'] = $id;
        return view('general/products/form', $this->context);
    }

}
