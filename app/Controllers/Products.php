<?php

namespace App\Controllers;
use \PhpOffice\PhpSpreadsheet\Spreadsheet;
use \PhpOffice\PhpSpreadsheet\Writer\Xlsx;

class Products extends BaseController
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
            '/plugins/fileinput/fileinput.min.css',
            '/plugins/toastr/toastr.min.css',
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
            '/plugins/inputmask/jquery.inputmask.min.js',
            '/plugins/bs-stepper/js/bs-stepper.min.js',
            '/plugins/select2/js/select2.full.min.js',
            '/plugins/fileinput/piexif.min.js',
            '/plugins/fileinput/sortable.min.js',
            '/plugins/fileinput/bootstrap.bundle.min.js',
            '/plugins/fileinput/fileinput.min.js',
            '/plugins/fileinput/pt-BR.js',
            '/plugins/toastr/toastr.min.js',
            '/dist/js/pages/products.js'
        ];

        $this->context = [
            'pagetitle' => "Produtos",
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'styles' => $this->styles,
            'scripts' => $this->scripts
        ];
        helper(['url', 'Form', 'Curl', 'Params', 'Excel']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    public function index()
    {
        $this->scripts[] = '/plugins/datatables/dataTables.editor.min.js';
        $this->context['scripts'] = $this->scripts;
        return view('products/index', $this->context);
    }

    public function type()
    {
        return view('products/type', $this->context);
    }

    public function create_simple()
    {
        $this->scripts[] = '/plugins/bs-custom-file-input/bs-custom-file-input.min.js';
        $this->scripts[] = '/dist/js/pages/product_contents.js';
        $this->scripts[] = '/dist/js/pages/product_simple.js';
        $this->context['scripts'] = $this->scripts;

        return view('products/create_simple', $this->context);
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
        $this->scripts[] = '/dist/js/pages/product_contents.js';
        $this->scripts[] = '/dist/js/pages/product_configurable.js';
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

        return view('products/create_configurable', $this->context);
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

    public function api_get() {

        if($_POST["view"] == "products") {
            $columns = array( 
                0 => 'id', 
                1 => 'outro_codigo',
                2 => 'numero_fabricante',
                3 => 'descricao',
                4 => 'data_cadastro',
                5 => 'ultimo_custo',
                6 => 'ativo',
                7 => 'situacao_dropship',
                8 => 'actions'
            );
        } else {
            $columns = array( 
                0 => 'id', 
                1 => 'outro_codigo',
                2 => 'descricao',
                3 => 'ultimo_custo'
            );
        }
        
        $params = array_merge(gen_initial_params_api($columns), gen_products_params_api());
        //exit(json_encode($params));

        $client = $this->curl;
        $response = $client->request('GET', 'produto', ['form_params' => $params]);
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

        //$totalData = count($body->produtos);
        $totalData = $body->total_count;
        $totalFiltered = $totalData;

        $data = array();
        if(!empty($body->produtos))
        {
            foreach ($body->produtos as $produto)
            {
                if($_POST["view"] == "products") {
                    $nestedData[0] = $produto->id;
                    $nestedData[1] = $produto->outro_codigo;
                    $nestedData[2] = $produto->numero_fabricante;
                    $nestedData[3] = $produto->descricao;
                    $nestedData[4] = date("d/m/Y", strtotime($produto->data_cadastro));
                    $nestedData[5] = "R$".number_format($produto->ultimo_custo, 2, ',', '.');
                    $nestedData[6] = ($produto->ativo) ? 'Ativo' : 'Inativo';
                    $nestedData[7] = get_situacoes_produto($produto->situacao_dropship);
                    $nestedData[8] = '
                        <div class="btn-group">
                            <button type="button" class="btn btn-default">Ver</button>
                            <button type="button" class="btn btn-default dropdown-toggle dropdown-icon" data-toggle="dropdown">
                                <span class="sr-only">Toggle Dropdown</span>
                            </button>
                            <div class="dropdown-menu" role="menu">
                                <a class="dropdown-item" href="'.base_url('products/edit_simple/'.$produto->id).'">Editar</a>';
                    if($produto->grade_id != "0") {
                        $nestedData[8] .= '<a class="dropdown-item" href="'.base_url('products/edit_configurable/'.$produto->grade_id).'">Editar Grade</a>';
                    }
                    $nestedData[8] .= "<a class='dropdown-item' href='javascript:void(0);' onclick='getEstoque(\"".$produto->id."\")'>Estoque</a>
                            </div>
                        </div>";
                } else {
                    $nestedData[0] = $produto->id;
                    $nestedData[1] = $produto->outro_codigo;
                    $nestedData[2] = $produto->descricao;
                    //$nestedData[3] = number_format($produto->ultimo_custo, 2, ',', '.');
                    $nestedData[3] = number_format($produto->custo_medio, 2, ',', '.');
                }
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

     public function api_get_categorias() {
        $params = ['ativo' => 1];
        $client = $this->curl;
        $response = $client->request('GET', 'categoria', ['form_params' => $params]);
        $code = $response->getStatusCode(); // 200
        $reason = $response->getReason(); // OK
        $body = $response->getBody();

        if (strpos($response->getHeader('content-type'), 'application/json') !== false) {
            $body = json_decode($body);
        }

        $totalData = count($body->categorias);
        $totalFiltered = $totalData;

        $data = array();
        
        foreach ($body->categorias as $cat)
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

    public function api_get_grupos() {
        $params = ['ativo' => 1];
        $client = $this->curl;
        $response = $client->request('GET', 'grupo', ['form_params' => $params]);
        $code = $response->getStatusCode(); // 200
        $reason = $response->getReason(); // OK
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
        if($_POST["grupo_id"]) {
            $params = ['ativo' => 1, 'grupo_id' => $_POST['grupo_id']];
            $client = $this->curl;
            $response = $client->request('GET', 'subgrupo', ['form_params' => $params]);
            $code = $response->getStatusCode(); // 200
            $reason = $response->getReason(); // OK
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

    public function api_get_caracgrade() {
        //if(session()->getFlashdata('atributo')) {
        if($_POST['atributo']) {
            //session()->setFlashdata('atributo', session()->getFlashdata('atributo'));

            $params = ['offset' => 0, 'limit' => 99];
            $client = $this->curl;
            $response = $client->request('GET', 'caracteristicaGrade', ['form_params' => $params]);
            $code = $response->getStatusCode(); // 200
            $reason = $response->getReason(); // OK
            $body = $response->getBody();

            if (strpos($response->getHeader('content-type'), 'application/json') !== false) {
                $body = json_decode($body);
                $retorno = [];
                foreach($body->caracteristicas as $carac) {
                    //if(in_array($carac->id, session()->getFlashdata('atributo'))) {
                    if(in_array($carac->id, $_POST['atributo'])) {
                        $retorno[] = $carac;
                    }
                }

                exit(json_encode(['erro'=>false,'data'=>$retorno]));
            }
            else exit(json_encode(['erro'=>true]));
        }
    }

    public function api_get_foto() {
        if($_POST["product_id"]) {
            $params = ['produto_id' => $_POST['product_id']];
            $client = $this->curl;
            $response = $client->request('GET', 'foto', ['form_params' => $params]);
            $code = $response->getStatusCode(); // 200
            $reason = $response->getReason(); // OK
            $body = $response->getBody();

            if (strpos($response->getHeader('content-type'), 'application/json') !== false) {
                $body = json_decode($body, JSON_UNESCAPED_UNICODE);
                $retorno = [];
                foreach($body['fotos'] as $key => $foto) {
                    $ext = mime2ext($foto['mime_type']);
                    if($ext) {
                        if (!file_exists('./uploads/'.$_POST['type'].'/'.$_POST['product_id'])) {
                            mkdir('./uploads/'.$_POST['type'].'/'.$_POST['product_id'], 0777, true);
                        }
                        file_put_contents('./uploads/'.$_POST['type'].'/'.$_POST['product_id'].'/'.$foto['descricao'].'.'.$ext, base64_decode($foto['foto']));
                        $retorno[$key]['caminho_foto'] = base_url('uploads/'.$_POST['type'].'/'.$_POST['product_id'].'/'.$foto['descricao'].'.'.$ext);
                        $retorno[$key]['file_name'] = $foto['descricao'].'.'.$ext;
                        $retorno[$key]['descricao'] = $foto['descricao'];
                        $retorno[$key]['file_size'] = filesize('./uploads/'.$_POST['type'].'/'.$_POST['product_id'].'/'.$foto['descricao'].'.'.$ext);
                    }
                }

                exit(json_encode(['erro'=>false,'data'=>$retorno]));
            }
            else exit(json_encode(['erro'=>true]));
        }
    }

    public function api_post() {

        if($_POST["type"] == "simple") {
            $base_param = "produtos";
            $base_request = "produto";
        } else {
            $base_param = "grades";
            $base_request = "grade";
        }


        if($_POST["etapa"] == 1) {

            if($_POST["action"] == "create") {
                $params = [
                    $base_param => [
                        [
                            'descricao' => $_POST['nome'],
                            'descricao_reduzida' => $_POST['nome_curto'],
                            'ativo' => 0,
                            'outro_codigo' => $_POST['referencia'],
                            'numero_fabricante' => $_POST['codigo_ean'],
                            'descricao_ecommerce' => $_POST['nome'],
                            'informacao_html' => $_POST['descricao'],
                            'categoria_id' => $_POST['categoria_sax_id'],
                            'grupo_id' => $_POST['categoria_id'],
                            'subgrupo_id' => $_POST['subcategoria_id'],
                            'marca_id' => $_POST['marca'],
                            'classificacao_fiscal_id' => $_POST['class_fiscal_id'],
                            'ultimo_custo' => str_replace(",",".",str_replace(".","",$_POST['custo'])),
                            'situacao_dropship' => "RASCUNHO",
                            'data_cadastro' => date('Y-m-d')
                        ]
                    ]
                ];
                if($base_param == "produtos") {
                    $params[$base_param][0]['ultimo_fornecedor_id'] = $_POST['fornecedor'];
                }
            } else {
                $params = [
                    $base_param => [
                        [
                            'id' => $_POST['product_id'],
                            'descricao' => $_POST['nome'],
                            'descricao_reduzida' => $_POST['nome_curto'],
                            'outro_codigo' => $_POST['referencia'],
                            'numero_fabricante' => $_POST['codigo_ean'],
                            'descricao_ecommerce' => $_POST['nome'],
                            'informacao_html' => $_POST['descricao'],
                            'marca_id' => $_POST['marca'],
                            'ultimo_custo' => str_replace(",",".",str_replace(".","",$_POST['custo'])),
                            'ultimo_fornecedor_id' => @$_POST['fornecedor'],
                        ]
                    ]
                ];
            }
        } elseif($_POST["etapa"] == 2) {
            
            if($base_param == "grades") {

                if(isset($_POST['variacoes'])) {
                    $aux = [];
                    foreach( $_POST['variacoes'] as $var) {
                        $var["peso"] = str_replace(",",".",str_replace(".","",$var["peso"]));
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

                if(is_dir('./uploads/'.$_POST['type'].'/'.$_POST['product_id'])) {
                    $imgs = [];
                    if ($handle = opendir('./uploads/'.$_POST['type'].'/'.$_POST['product_id'])) {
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
            
        } elseif($_POST["etapa"] == 3) {

            if($base_param == "grades") {
                //exit("<pre>".print_r($_FILES,true)."</pre>");
                $imgs = [];

                $errors     = array();
                $maxsize    = 2097152;
                $acceptable = array(
                    'image/jpeg',
                    'image/jpg',
                    'image/png'
                );

                if(isset($_FILES)) {
                    $produtos = [];
                    foreach($_FILES as $key => $campo) {
                        $prod_key_id = explode("_", $key);
                        $produto = [];
                        $i = 0;
                        foreach($campo['name'] as $imagem) {
                            if(($campo['size'][$i] >= $maxsize) || ($campo['size'][$i] == 0)) {
                                $errors[] = 'Tamanho do arquivo excedido. A imagem deve ter até 2MB.';
                            }

                            if(!in_array($campo['type'][$i], $acceptable) && (!empty($campo['type'][$i]))) {
                                $errors[] = 'Tipo do arquivo inválido. Apenas JPG e PNG são aceitos.';
                            }

                            $image_info = getimagesize($campo["tmp_name"][$i]);
                            $image_width = $image_info[0];
                            $image_height = $image_info[1];
                            if ($image_width != 1200 || $image_height != 1200)
                                $errors[] = 'Largura e altura do arquivo deverá ser 1200px por 1200px.';

                            if(count($errors) === 0) {
                                $path = './uploads/'.$_POST['type'].'/'.$_POST['product_id'].'/';
                                if (!file_exists($path)) {
                                    mkdir($path, 0777, true);
                                }
                                $fileName = $campo['name'][$i];
                                $newFilePath = $path . $fileName;
                                $tmpFilePath = $campo['tmp_name'][$i];
                                if(!move_uploaded_file($tmpFilePath, $newFilePath))
                                {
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

                    if(count($errors) > 0) {
                        exit(json_encode(['erro'=>true,'msg'=>$errors]));
                    }

                    if(count($produtos)) {
                        $params = [
                            'produtos' => $produtos
                        ];
                    }
                }

            } else {
                if(isset($_FILES['manual'])) {
                    $validated = $this->validate([
                        'manual' => [
                            'uploaded[manual]',
                            'mime_in[manual,application/pdf]',
                            'max_size[manual,4096]',
                        ],
                    ]);

                    if (!$validated) {
                        exit(json_encode(['erro'=>true,'msg'=>$this->validator->getErrors()['manual']]));
                    }
                    $avatar = $this->request->getFile('manual');
                    $avatar->move('./uploads/manuais/'.$base_param.'/'.$_POST['product_id'].'/');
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
            
        } elseif($_POST["etapa"] == 4) {
            
            $volumes = [];
            if(isset($_POST['altura']) && is_array($_POST['altura'])) {

                foreach($_POST['altura'] as $key => $value) {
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
            
            if($base_param == "grades") {
                if(isset($_FILES['manual'])) {
                    $validated = $this->validate([
                        'manual' => [
                            'uploaded[manual]',
                            'mime_in[manual,application/pdf]',
                            'max_size[manual,4096]',
                        ],
                    ]);

                    if (!$validated) {
                        exit(json_encode(['erro'=>true,'msg'=>$this->validator->getErrors()['manual']]));
                    }
                    $avatar = $this->request->getFile('manual');
                    $avatar->move('./uploads/manuais/grades/'.$_POST['product_id'].'/');
                }

                if(@count($_POST['prodvar']) > 0) {
                    $count_prodvar = 0;
                    $embalagens = [];
                    foreach($_POST['prodvar'] as $prodvar) {
                        if($_POST['emb_altura']) 
                            $embalagens[] = ['caracteristica_id' => 2, 'valor' => $_POST['emb_altura']];
                        if($_POST['emb_largura']) 
                            $embalagens[] = ['caracteristica_id' => 3, 'valor' => $_POST['emb_largura']];
                        if($_POST['emb_profundidade']) 
                            $embalagens[] = ['caracteristica_id' => 4, 'valor' => $_POST['emb_profundidade']];
                        if($_POST['emb_cubagem']) 
                            $embalagens[] = ['caracteristica_id' => 5, 'valor' => $_POST['emb_cubagem']];
                        
                        $params["produtos"][$count_prodvar] = [
                            'id' => $prodvar,
                            'peso' => str_replace(",", ".", str_replace(".", "", $_POST['emb_peso'])),
                            'garantia' => $_POST['garantia'],
                            'ultimo_fornecedor_id' => $_POST['fornecedor'],
                        ];
                        if(!empty($embalagens))
                            $params["produtos"][$count_prodvar]['embalagens'] = $embalagens;
                        if(!empty($volumes))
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

        } elseif($_POST["etapa"] == 5) {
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

        if(isset($params)) {
            //exit(json_encode($params));
            if($base_param == "grades") {
                if($_POST["etapa"] == 3 || $_POST["etapa"] == 4) {
                    $base_request = 'produto';
                    $base_param = "produtos";
                }
            }

            $client = $this->curl;
            $response = $client->request('POST', $base_request, ['json' => $params]);
            $code = $response->getStatusCode(); // 200
            $reason = $response->getReason(); // OK
            $body = $response->getBody();

            if (strpos($response->getHeader('content-type'), 'application/json') !== false) {
                $body = json_decode($body);
            }

            if($base_param == "produtos") {
                if($body->produtos[0]->id == 0) {
                    exit(json_encode(['erro'=>true,'msg'=>$body->produtos[0]->mensagem]));
                }
                if (is_dir('./uploads/'.$_POST['type'].'/'.$body->produtos[0]->id) && $_POST["etapa"] > 3) {
                    array_map('unlink', glob('./uploads/'.$_POST['type'].'/'.$body->produtos[0]->id."/*.*"));
                    rmdir('./uploads/'.$_POST['type'].'/'.$body->produtos[0]->id);
                }
                exit(json_encode(['erro'=>false,'data'=>$body->produtos[0]]));
            } else {
                if($body->grades[0]->id == 0) {
                    exit(json_encode(['erro'=>true,'msg'=>$body->grades[0]->mensagem]));
                }
                if (is_dir('./uploads/'.$_POST['type'].'/'.$body->grades[0]->id) && $_POST["etapa"] > 3) {
                    array_map('unlink', glob('./uploads/'.$_POST['type'].'/'.$body->grades[0]->id."/*.*"));
                    rmdir('./uploads/'.$_POST['type'].'/'.$body->grades[0]->id);
                }
                exit(json_encode(['erro'=>false,'data'=>$body->grades[0]]));
            }

            //exit("<pre>".print_r($body,true)."</pre>");
        } else {
            exit(json_encode(['erro'=>false,'data'=>["id"=>$_POST['product_id']]]));
        }

    }

    public function upload_img() {        
        $preview = $config = $errors = [];
        $input = 'imagens'; 
        if (empty($_FILES[$input])) {
            return [];
        }
        $total = count($_FILES[$input]['name']);
        $path = './uploads/'.$_POST['type'].'/'.$_POST['product_id'].'/';
        if (!file_exists($path)) {
            mkdir($path, 0777, true);
        }

        for ($i = 0; $i < $total; $i++) {
            $tmpFilePath = $_FILES[$input]['tmp_name'][$i]; // the temp file path
            $fileName = $_FILES[$input]['name'][$i]; // the file name
            $fileSize = $_FILES[$input]['size'][$i]; // the file size
            
            //Make sure we have a file path
            if ($tmpFilePath != ""){
                //Setup our new file path
                $newFilePath = $path . $fileName;
                $newFileUrl = base_url('uploads/' . $_POST['type'] . '/'. $_POST['product_id'] . '/' .$fileName);
                
                //Upload the file into the new path
                if(move_uploaded_file($tmpFilePath, $newFilePath)) {
                    $fileId = $fileName . $i; // some unique key to identify the file
                    $preview[] = $newFileUrl;
                    $config[] = [
                        'key' => $fileId,
                        'caption' => $fileName,
                        'size' => $fileSize,
                        'zoomData' => $newFileUrl,
                        'extra' => ['type'=> 'simple', 'id'=> $fileName, 'product_id'=> $_POST['product_id']],
                    ];
                } else {
                    $errors[] = $fileName;
                }
            } else {
                $errors[] = $fileName;
            }
        }
        $out = ['initialPreview' => $preview, 'initialPreviewConfig' => $config, 'initialPreviewAsData' => true];
        if (!empty($errors)) {
            $img = count($errors) === 1 ? 'file "' . $error[0]  . '" ' : 'files: "' . implode('", "', $errors) . '" ';
            $out['error'] = 'Oh snap! We could not upload the ' . $img . 'now. Please try again later.';
        }
        exit(json_encode($out));
    }
    
    public function delete_img() {
        $path = './uploads/'.$_POST['type'].'/'.$_POST['product_id'].'/';
        if(unlink($path . $_POST['id'])) {
            exit(json_encode(['erro'=>false]));
        }
        exit(json_encode(['erro'=>true, 'msg'=>'Arquivo não encontrado.']));
    }

    public function api_get_classfiscal() {
        //if($_POST["type"] == "list") {
            $columns = array( 
                0 => 'cod', 
                1 => 'ncm',
                2 => 'descricao'
            );
            
            $params = gen_initial_params_api($columns);
            $client = $this->curl;
            $response = $client->request('GET', 'ncm', ['form_params' => $params]);
            $code = $response->getStatusCode(); // 200
            $reason = $response->getReason(); // OK
            $body = $response->getBody();

            if (strpos($response->getHeader('content-type'), 'application/json') !== false) {
                $body = json_decode($body);
            }

            $totalData = $body->total_count;
            $totalFiltered = $totalData;

            $data = array();
            if(!empty($body->ncm))
            {
                foreach ($body->ncm as $ncm)
                {
                    $nestedData[0] = $ncm->ID;
                    $nestedData[1] = $ncm->NCM;
                    $nestedData[2] = $ncm->DESCRICAO;
                    $data[] = $nestedData;
                }
            }

            $json_data = array(
                  "draw"            => intval($_POST['draw']),  
                  "recordsTotal"    => intval($totalData),  
                  "recordsFiltered" => intval($totalFiltered), 
                  "data"            => $data   
            );
        /*} else {
            $params = ['offset'=>0,'limit'=>1,'ncm'=>$_POST['ncm']];
            $client = $this->curl;
            $response = $client->request('GET', 'ncm', ['form_params' => $params]);
            $code = $response->getStatusCode(); // 200
            $reason = $response->getReason(); // OK
            $body = $response->getBody();

            if (strpos($response->getHeader('content-type'), 'application/json') !== false) {
                $json_data = json_decode($body);
            }
        }*/
        
        exit(json_encode($json_data)); 
        
    }

    public function api_get_estoque() {
        if($_POST["product_id"]) {
            $params = ['produto_id' => $_POST['product_id']];
            
            $estoques = [];
            foreach(session()->get('user_data')['fornecedores'] as $forn) {
                if($forn->setor_estoque_dropship->ativo) {
                    $estoques[] = $forn->setor_estoque_dropship->id;
                }
            }
            if($estoques) {
                /*$params['search'][] = [
                    'field' => ['estoque'],
                    'condition' => 'in',
                    'value' => implode(',', $estoques)
                ];*/
                $params['setor_estoque_id'] = implode(',', $estoques);
            }

            $client = $this->curl;
            $response = $client->request('GET', 'estoque', ['form_params' => $params]);
            $code = $response->getStatusCode(); // 200
            $reason = $response->getReason(); // OK
            $body = $response->getBody();

            if (strpos($response->getHeader('content-type'), 'application/json') !== false) {
                $body = json_decode($body);
            }

            $totalData = count($estoques);
            $totalFiltered = $totalData;

            $data = array();
            if(!empty($body->estoques))
            {
                foreach ($body->estoques as $estoque)
                {
                    $nestedData["DT_RowId"] = $estoque->setor_estoque_id;
                    $nestedData["setor"] = $estoque->descricao_setor_estoque;
                    $nestedData["atual"] = round($estoque->estoque_atual);
                    $nestedData["vendido"] = round($estoque->quantidade_vendido_pedidos);
                    $nestedData["comprado"] = round($estoque->quantidade_comprado);
                    $nestedData["real"] = round($estoque->estoque_real); //real = atual - vendido + comprado
                    $nestedData["reservado"] = round($estoque->quantidade_vendido_orcamentos);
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
        else exit(json_encode(['erro'=>true]));
    }

    public function api_get_volumes() {
        if($_POST["product_id"]) {
            $params = ['offset' => 0, 'limit' => 99, 'produto_id' => $_POST['product_id']];
            $client = $this->curl;
            $response = $client->request('GET', 'volumesProduto', ['form_params' => $params]);
            $code = $response->getStatusCode(); // 200
            $reason = $response->getReason(); // OK
            $body = $response->getBody();

            if (strpos($response->getHeader('content-type'), 'application/json') !== false) {
                $body = json_decode($body);
                exit(json_encode(['erro'=>false,'data'=>$body]));
            }
            else exit(json_encode(['erro'=>true]));
        }
        else exit(json_encode(['erro'=>true]));
    }

    public function api_post_estoques() {
        if($_POST["produto_id"] && $_POST["setor_estoque_id"] && ($_POST['novo'] != $_POST['atual'])) {
            
            if(intval($_POST['novo']) > intval($_POST['atual'])) {
                $acerto = intval($_POST['novo']) - intval($_POST['atual']);
                $movimento = "ENTRADA";
            } else {
                $acerto = intval($_POST['atual']) - intval($_POST['novo']);
                $movimento = "SAIDA";
            }

            $params = [
                'acertos' => [
                    [
                        'setor_estoque_id' => $_POST["setor_estoque_id"], 
                        'produto_id' => $_POST['produto_id'],
                        'quantidade' => $acerto,
                        'movimento' => $movimento,
                        'historico' => $movimento." DE ESTOQUE."
                    ]
                ]
            ];
            $client = $this->curl;
            $response = $client->request('POST', 'acertoEstoque', ['json' => $params]);
            $code = $response->getStatusCode(); // 200
            $reason = $response->getReason(); // OK
            $body = $response->getBody();

            if (strpos($response->getHeader('content-type'), 'application/json') !== false) {
                $body = json_decode($body);
                exit(json_encode(['erro'=>false,'data'=>'']));
            }
            else exit(json_encode(['erro'=>true,'msg'=>'Houve um erro na comunicação com o servidor, tente novamente por favor.']));
        }
        else {
            if($_POST['novo'] == $_POST['atual'])
                exit(json_encode(['erro'=>false,'data'=>'']));
            exit(json_encode(['erro'=>true,'msg'=>'Houve um erro na comunicação com o servidor, tente novamente por favor.']));
        }
    }

    public function mass()
    {
        $this->scripts[] = '/dist/js/pages/product_mass.js';
        $this->context['scripts'] = $this->scripts;
        return view('products/mass', $this->context);
    }

    public function download_planilha() {
        if(empty($_POST['categoria']) || empty($_POST['grupo'])) {
            session()->setFlashdata('msg', display_error_msg("É obrigatória a seleção de categoria e grupo."));
            return redirect()->to('/products/mass');
        }

        $params = [];
        $marcas = [];
        foreach(session()->get('user_data')['marcas'] as $marc) {
            $marcas[$marc->id] = $marc->descricao;
        }
        $fornecedores = [];
        foreach(session()->get('user_data')['fornecedores'] as $forn) {
            $fornecedores[$forn->id] = $forn->nome_fantasia;
        }

        $fileName = 'produtos-cadastro-massivo.xlsx';
        $spreadsheet = new Spreadsheet();

        $drawing = new \PhpOffice\PhpSpreadsheet\Worksheet\HeaderFooterDrawing();
        $drawing->setName('Trilar logo');
        $drawing->setPath('./dist/img/trilarLogo.png');
        $drawing->setHeight(100);
        $drawing->setCoordinates('A1');
        $drawing->setWorksheet($spreadsheet->getActiveSheet());

        $sheet = $spreadsheet->getActiveSheet();
        $sheet->setTitle("Cadastro");
        $sheet->getHeaderFooter()->addImage($drawing, \PhpOffice\PhpSpreadsheet\Worksheet\HeaderFooter::IMAGE_HEADER_LEFT);

        $sheet->setCellValue('B1', '-Nos campos em destaque é obrigatório o preenchimento;'.PHP_EOL.'-O formato aceito nos campos do tipo moeda é o de moeda brasileira, exemplo: 930,50'.PHP_EOL.'-O formato aceito nos campos peso, altura, largura, profundidade e cubagem é o decimal, exemplo: 12,50');
        $sheet->getStyle('B1')->getAlignment()->setVertical('center')->setWrapText(true);
        $sheet->mergeCells('B1:AG1');

        $rows = 2;
        $sheet->setCellValue('A'.$rows, 'Categoria');
        $sheet->setCellValue('B'.$rows, (@$_POST['categoria']) ? @$_POST['categoria'] ." - ". @$_POST['categoria_txt'] : "");
        $sheet->mergeCells('B'.$rows.':AG'.$rows);
        $sheet->getStyle('A'.$rows) ->getFill() ->setFillType(\PhpOffice\PhpSpreadsheet\Style\Fill::FILL_SOLID) ->getStartColor() ->setARGB('e6e6e6'); 
        $sheet->getStyle('A'.$rows)->applyFromArray(['font' => ['bold' => true]]);
        $rows++;
        $sheet->setCellValue('A'.$rows, 'Grupo');
        $sheet->setCellValue('B'.$rows, (@$_POST['grupo']) ? @$_POST['grupo'] ." - ". @$_POST['grupo_txt'] : "");
        $sheet->mergeCells('B'.$rows.':AG'.$rows);
        $sheet->getStyle('A'.$rows) ->getFill() ->setFillType(\PhpOffice\PhpSpreadsheet\Style\Fill::FILL_SOLID) ->getStartColor() ->setARGB('e6e6e6'); 
        $sheet->getStyle('A'.$rows)->applyFromArray(['font' => ['bold' => true]]);
        $rows++;
        $sheet->setCellValue('A'.$rows, 'Subgrupo');
        $sheet->setCellValue('B'.$rows, (@$_POST['subgrupo']) ? @$_POST['subgrupo'] ." - ". @$_POST['subgrupo_txt'] : "");
        $sheet->mergeCells('B'.$rows.':AG'.$rows);
        $sheet->getStyle('A'.$rows) ->getFill() ->setFillType(\PhpOffice\PhpSpreadsheet\Style\Fill::FILL_SOLID) ->getStartColor() ->setARGB('e6e6e6'); 
        $sheet->getStyle('A'.$rows)->applyFromArray(['font' => ['bold' => true]]);

        $rows++;

        $sheet->setCellValue('A'.$rows, 'Classificação Fiscal');
        $sheet->setCellValue('B'.$rows, 'Referência');
        $sheet->setCellValue('C'.$rows, 'Código EAN');
        $sheet->setCellValue('D'.$rows, 'Nome do Produto');
        $sheet->setCellValue('E'.$rows, 'Nome curto do produto');
        $sheet->setCellValue('F'.$rows, 'Marca');
        $sheet->setCellValue('G'.$rows, 'Fornecedor');
        $sheet->setCellValue('H'.$rows, 'Custo');
        $sheet->setCellValue('I'.$rows, 'Descrição do produto');
        $sheet->setCellValue('J'.$rows, 'Garantia');
        $sheet->setCellValue('K'.$rows, 'Peso');
        $sheet->setCellValue('L'.$rows, 'Altura');
        $sheet->setCellValue('M'.$rows, 'Largura');
        $sheet->setCellValue('N'.$rows, 'Profundidade');
        $sheet->setCellValue('O'.$rows, 'Cubagem');
        $sheet->setCellValue('P'.$rows, 'Volume 1 - Referência');
        $sheet->setCellValue('Q'.$rows, 'Volume 1 - Altura');
        $sheet->setCellValue('R'.$rows, 'Volume 1 - Largura');
        $sheet->setCellValue('S'.$rows, 'Volume 1 - Profundidade');
        $sheet->setCellValue('T'.$rows, 'Volume 1 - Peso');
        $sheet->setCellValue('U'.$rows, 'Volume 1 - Empilhamento Máx.');
        $sheet->setCellValue('V'.$rows, 'Volume 2 - Referência');
        $sheet->setCellValue('W'.$rows, 'Volume 2 - Altura');
        $sheet->setCellValue('X'.$rows, 'Volume 2 - Largura');
        $sheet->setCellValue('Y'.$rows, 'Volume 2 - Profundidade');
        $sheet->setCellValue('Z'.$rows, 'Volume 2 - Peso');
        $sheet->setCellValue('AA'.$rows, 'Volume 2 - Empilhamento Máx.');
        $sheet->setCellValue('AB'.$rows, 'Volume 3 - Referência');
        $sheet->setCellValue('AC'.$rows, 'Volume 3 - Altura');
        $sheet->setCellValue('AD'.$rows, 'Volume 3 - Largura');
        $sheet->setCellValue('AE'.$rows, 'Volume 3 - Profundidade');
        $sheet->setCellValue('AF'.$rows, 'Volume 3 - Peso');
        $sheet->setCellValue('AG'.$rows, 'Volume 3 - Empilhamento Máx.');
        $sheet->getColumnDimension('A')->setAutoSize(true);
        $sheet->getRowDimension('1')->setRowHeight(80);
        $sheet->getColumnDimension('B')->setAutoSize(true);
        $sheet->getColumnDimension('C')->setAutoSize(true);
        $sheet->getColumnDimension('D')->setAutoSize(true);
        $sheet->getColumnDimension('E')->setAutoSize(true);
        $sheet->getColumnDimension('F')->setAutoSize(true);
        $sheet->getColumnDimension('G')->setAutoSize(true);
        $sheet->getColumnDimension('H')->setAutoSize(true);
        $sheet->getColumnDimension('I')->setAutoSize(true);
        $sheet->getColumnDimension('J')->setAutoSize(true);
        $sheet->getColumnDimension('K')->setAutoSize(true);
        $sheet->getColumnDimension('L')->setAutoSize(true);
        $sheet->getColumnDimension('M')->setAutoSize(true);
        $sheet->getColumnDimension('N')->setAutoSize(true);
        $sheet->getColumnDimension('O')->setAutoSize(true);
        $sheet->getColumnDimension('P')->setAutoSize(true);
        $sheet->getColumnDimension('Q')->setAutoSize(true);
        $sheet->getColumnDimension('R')->setAutoSize(true);
        $sheet->getColumnDimension('S')->setAutoSize(true);
        $sheet->getColumnDimension('T')->setAutoSize(true);
        $sheet->getColumnDimension('U')->setAutoSize(true);
        $sheet->getColumnDimension('V')->setAutoSize(true);
        $sheet->getColumnDimension('W')->setAutoSize(true);
        $sheet->getColumnDimension('X')->setAutoSize(true);
        $sheet->getColumnDimension('Y')->setAutoSize(true);
        $sheet->getColumnDimension('Z')->setAutoSize(true);
        $sheet->getColumnDimension('AA')->setAutoSize(true);
        $sheet->getColumnDimension('AB')->setAutoSize(true);
        $sheet->getColumnDimension('AC')->setAutoSize(true);
        $sheet->getColumnDimension('AD')->setAutoSize(true);
        $sheet->getColumnDimension('AE')->setAutoSize(true);
        $sheet->getColumnDimension('AF')->setAutoSize(true);
        $sheet->getColumnDimension('AG')->setAutoSize(true);
        $sheet->getStyle('A'.$rows.':AG'.$rows)
            ->getFill()
            ->setFillType(\PhpOffice\PhpSpreadsheet\Style\Fill::FILL_SOLID)
            ->getStartColor()
            ->setARGB('e6e6e6');
        $sheet->getStyle('A'.$rows.':AG'.$rows)->applyFromArray(['font' => ['bold' => true]]);
        $sheet->getStyle('H')->applyFromArray(['numberFormat' => ['formatCode' => '#,##0.00']]);
        $sheet->getStyle('K')->applyFromArray(['numberFormat' => ['formatCode' => '###0.00']]);
        $sheet->getStyle('L')->applyFromArray(['numberFormat' => ['formatCode' => '###0.00']]);
        $sheet->getStyle('M')->applyFromArray(['numberFormat' => ['formatCode' => '###0.00']]);
        $sheet->getStyle('N')->applyFromArray(['numberFormat' => ['formatCode' => '###0.00']]);
        $sheet->getStyle('O')->applyFromArray(['numberFormat' => ['formatCode' => '###0.00']]);
        $sheet->getStyle('Q')->applyFromArray(['numberFormat' => ['formatCode' => '###0.00']]);
        $sheet->getStyle('R')->applyFromArray(['numberFormat' => ['formatCode' => '###0.00']]);
        $sheet->getStyle('S')->applyFromArray(['numberFormat' => ['formatCode' => '###0.00']]);
        $sheet->getStyle('W')->applyFromArray(['numberFormat' => ['formatCode' => '###0.00']]);
        $sheet->getStyle('X')->applyFromArray(['numberFormat' => ['formatCode' => '###0.00']]);
        $sheet->getStyle('Y')->applyFromArray(['numberFormat' => ['formatCode' => '###0.00']]);
        $sheet->getStyle('Z')->applyFromArray(['numberFormat' => ['formatCode' => '###0.00']]);
        $sheet->getStyle('AC')->applyFromArray(['numberFormat' => ['formatCode' => '###0.00']]);
        $sheet->getStyle('AD')->applyFromArray(['numberFormat' => ['formatCode' => '###0.00']]);
        $sheet->getStyle('AE')->applyFromArray(['numberFormat' => ['formatCode' => '###0.00']]);
        $sheet->getStyle('AF')->applyFromArray(['numberFormat' => ['formatCode' => '###0.00']]);

        $rows++;

        $sheet->getStyle('A1')->getProtection()->setLocked(\PhpOffice\PhpSpreadsheet\Style\Protection::PROTECTION_INHERIT);

        //adicionando lista de marcas permitidas
        gerar_lista_coluna($sheet, \PhpOffice\PhpSpreadsheet\Cell\DataValidation::TYPE_LIST, \PhpOffice\PhpSpreadsheet\Cell\DataValidation::STYLE_STOP, 'F'.$rows, $marcas, 'Selecione uma marca da lista.');

        //adicionando lista de fornecedores permitidos
        gerar_lista_coluna($sheet, \PhpOffice\PhpSpreadsheet\Cell\DataValidation::TYPE_LIST, \PhpOffice\PhpSpreadsheet\Cell\DataValidation::STYLE_STOP, 'G'.$rows, $fornecedores, 'Selecione um fornecedor da lista.');

        $writer = new Xlsx($spreadsheet);
        $path = "./uploads/".$fileName;
        $writer->save($path);
        header("Content-Type: application/vnd.ms-excel");
        header('Content-Disposition: attachment; filename="' . basename($path) . '"');
        header('Expires: 0');
        header('Cache-Control: must-revalidate');
        header('Pragma: public');
        header('Content-Length:' . filesize($path));
        readfile($path);
        unlink($path);
        exit;
    }

    public function upload_planilha() {
        $params = [];
        $validationRule = [
            'planilha' => [
                'rules' => 'uploaded[planilha]'
                    . '|ext_in[planilha,xls,xlsx]'
            ],
        ];
        if (!$this->validate($validationRule)) {
            session()->setFlashdata('msg', display_error_msg($this->validator->getError()));
            return redirect()->to('/products/mass');
        }

        $file = $this->request->getFile('planilha');

        if ($file->isValid() && !$file->hasMoved()) {
            $inputFileName = $_FILES['planilha']['tmp_name'];
            $inputFileType = \PhpOffice\PhpSpreadsheet\IOFactory::identify($inputFileName);
            $reader = \PhpOffice\PhpSpreadsheet\IOFactory::createReader($inputFileType);
            $spreadsheet = $reader->load($inputFileName);
            $schdeules = $spreadsheet->getActiveSheet()->toArray();

            foreach(session()->get('user_data')['marcas'] as $marc) {
                $marcas[$marc->id] = $marc->descricao;
            }
            foreach(session()->get('user_data')['fornecedores'] as $forn) {
                $fornecedores[$forn->id] = $forn->nome_fantasia;
            }

            $categoria = [];
            $grupo = [];
            $subgrupo = [];
       
            foreach ($schdeules as $idx => $row) {
                if($idx < 5) {
                    if($idx == 1) {
                        $categoria = explode(" - ", $row[1]);
                        continue;
                    } elseif($idx == 2) {
                        $grupo = explode(" - ", $row[1]);
                        continue;
                    } elseif($idx == 3) {
                        $subgrupo = explode(" - ", $row[1]);
                        continue;
                    } else
                        continue;
                }

                if($row[5] != "") {
                    $marca = "";
                    foreach(session()->get('user_data')['marcas'] as $marc) {
                        if($marc->descricao == $row[5]) {
                            $marca = $marc->id;
                            break;
                        }
                    }
                }
                if($row[6] != "") {
                    $fornecedor = "";
                    foreach(session()->get('user_data')['fornecedores'] as $forn) {
                        if($forn->nome_fantasia == $row[6]) {
                            $fornecedor = $forn->id;
                            break;
                        }
                    }
                }

                $params['produtos'][] = [
                    'categoria_id' => $categoria[0],
                    'grupo_id' => $grupo[0],
                    'subgrupo_id' => $subgrupo[0],
                    'classificacao_fiscal' => $row[0],
                    'outro_codigo' => $row[1],
                    'numero_fabricante' => $row[2],
                    'descricao' => $row[3],
                    'descricao_reduzida' => $row[4],
                    'marca_id' => $marca,
                    'ultimo_fornecedor_id' => $fornecedor,
                    'ultimo_custo' => str_replace(",",".",str_replace(".","",$row[7])),
                    'descricao_ecommerce' => $row[3],
                    'informacao_html' => $row[8],
                    'garantia' => $row[9],
                    'peso' => $row[10],
                    'embalagens' => [
                        ['caracteristica_id' => 2, 'valor' => $row[11]],
                        ['caracteristica_id' => 3, 'valor' => $row[12]],
                        ['caracteristica_id' => 4, 'valor' => $row[13]],
                        ['caracteristica_id' => 5, 'valor' => $row[14]],
                    ],
                    'situacao_dropship' => "RASCUNHO",
                    'data_cadastro' => date('Y-m-d')
                ];

                $volumes = [];
                if((float)$row[15] > 0 || (float)$row[16] > 0 || (float)$row[17] > 0 || (float)$row[18] > 0 || (float)$row[19] > 0) {
                    $volumes[] = [];
                }
            }

            $client = $this->curl;
            $response = $client->request('POST', 'produto', ['json' => $params]);
            $code = $response->getStatusCode(); // 200
            $reason = $response->getReason(); // OK
            $body = $response->getBody();

            if (strpos($response->getHeader('content-type'), 'application/json') !== false) {
                $body = json_decode($body);
            }

            if($body->produtos[0]->id == 0) {
                exit(json_encode(['erro'=>true,'msg'=>$body->produtos[0]->mensagem]));
            }
            exit(json_encode(['erro'=>false,'data'=>$body->produtos[0]]));
            
        }

        exit("<pre>".print_r($params,true)."</pre>");
        session()->setFlashdata('data', $rows);
        return redirect()->to('/costs_center/create');
    }
}
