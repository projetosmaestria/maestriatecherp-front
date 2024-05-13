<?php
namespace App\Controllers;

class Sales extends BaseController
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
            '/dist/js/pages/sales.js'
        ];

        $this->context = [
            'pagetitle' => "Vendas",
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'styles' => $this->styles,
            'scripts' => $this->scripts
        ];

        helper(['url', 'Form', 'Curl', 'Params']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    public function index(){
        $this->context['situacoes'] = get_situacoes_pedido();
        return view('sales/index', $this->context);
    }

    public function create(){
        $this->styles[] = '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css';
        $this->scripts[] = '/plugins/datatables-checkboxes/js/dataTables.checkboxes.min.js';
        $this->scripts[] = '/plugins/bs-custom-file-input/bs-custom-file-input.min.js';
        $this->scripts[] = '/plugins/toastr/toastr.min.js';
        $this->scripts[] = '/plugins/datatables/dataTables.editor.min.js';
        $this->scripts[] = '/dist/js/pages/sales_contents.js';
        $this->scripts[] = '/dist/js/pages/sales_new.js';
        $this->context['scripts'] = $this->scripts;

        return view('sales/create', $this->context);
    }

    public function budget(){
        $this->styles[] = '/plugins/bs-stepper/css/bs-stepper.min.css';
        $this->context['styles'] = $this->styles;
        $this->context['baseURI'] = curl_opts()['baseURI'];
        
        if(session()->get('mobile')){
            return view('sales/m_budget', $this->context);    
        }
        return view('sales/budget', $this->context);
    }

    public function stock(){
        return view('sales/stock', $this->context);
    }

    public function api_get() {
        
        $pedidos = [];

        // $columns = array( 
        //     0 => 'id', 
        //     1 => 'identificacao_interna', 
        //     2 => 'data_cadastro',
        //     3 => 'cliente.nome',
        //     4 => 'valor_total_geral',
        //     5 => 'data_prazo_faturamento',
        //     6 => 'situacao',
        //     7 => 'actions'
        // );
        $columns = array( 
            0 => 'codigo', 
            1 => 'id_interna', 
            2 => 'data_cadastro',
            3 => 'nome.nome',
            4 => 'valor_total_geral',
            5 => 'previsao_entrega',
            6 => 'situacao',
            7 => 'actions'
        );
        
        $params = array_merge(gen_initial_params_api($columns), gen_sales_params_api());
        //exit("<pre>".print_r($params,true)."</pre>");

        $client = $this->curl;
        $response = $client->request('GET', 'pedidoDropship', ['form_params' => $params]);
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
                // $nestedData[0] = $pedido->id;
                // $nestedData[1] = $pedido->identificacao_interna;
                // $nestedData[2] = date("d/m/Y", strtotime($pedido->data_cadastro));
                // //$nestedData[3] = $pedido->cliente->id." / ".utf8_decode($pedido->cliente->nome);
                // $nestedData[3] = $pedido->cliente->id." / ".$pedido->cliente->nome;
                // $nestedData[4] = "R$".number_format($pedido->valor_total_geral, 2, ',', '.');
                // $nestedData[5] = date("d/m/Y", strtotime($pedido->data_prazo_faturamento));
                // $nestedData[6] = get_situacoes_pedido($pedido->situacao);

                $nestedData[0] = $pedido->codigo;
                $nestedData[1] = $pedido->id_interna;
                $nestedData[2] = date("d/m/Y", strtotime($pedido->data_cadastro));
                //$nestedData[3] = $pedido->cliente->id." / ".utf8_decode($pedido->cliente->nome);
                $nestedData[3] = $pedido->cliente->nome;
                $nestedData[4] = "R$".number_format($pedido->valor_total_geral, 2, ',', '.');
                $nestedData[5] = date("d/m/Y", strtotime($pedido->previsao_entrega));
                $nestedData[6] = get_situacoes_pedido($pedido->situacao);
                $nestedData[7] = '
                    <div class="btn-group">
                        <a class="btn btn-default" href="'.base_url('sales/details/'.$pedido->id).'">Ver</a>
                        <button type="button" class="btn btn-default dropdown-toggle dropdown-icon" data-toggle="dropdown">
                            <span class="sr-only">Toggle Dropdown</span>
                        </button>
                        <div class="dropdown-menu" role="menu">
                            <a class="dropdown-item" href="'.base_url('sales/tag/'.$pedido->id).'" target="_blank">Etiqueta</button>
                        </div>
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

    public function api_get_cliente() {
            $columns = array( 
                0 => 'cod', 
                1 => 'nome',
                2 => 'doc',
                3 => 'rg'
            );
            
            $params = gen_initial_params_api($columns);
            $params['ativo'] = 1;
            $client = $this->curl;
            $response = $client->request('GET', 'cliente', ['form_params' => $params]);
            $code = $response->getStatusCode(); // 200
            $reason = $response->getReason(); // OK
            $body = $response->getBody();

            if (strpos($response->getHeader('content-type'), 'application/json') !== false) {
                $body = json_decode($body);
            }
            
            $totalData = $body->total_count;
            $totalFiltered = $totalData;

            $data = array();
            
            foreach ($body->clientes as $cliente)
            {
                $nestedData[0] = $cliente->id;
                $nestedData[1] = $cliente->nome;
                $nestedData[2] = $cliente->cpf_cnpj;
                $nestedData[3] = $cliente->rg;
                $data[] = $nestedData;
            }

            $json_data = array(
                  "recordsTotal"    => intval($totalData),  
                  "recordsFiltered" => intval($totalFiltered), 
                  "data"            => $data   
            );

            exit(json_encode($json_data));

    }

    public function api_get_estoque() {
        if($_POST["sales_id"]) {
            $params = ['sales_id' => $_POST['sales_id']];
            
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

    public function api_get_vendedor() {
            $columns = array( 
                0 => 'cod', 
                1 => 'nome',
            );
            
            $params = gen_initial_params_api($columns);
            $params['ativo'] = 1;
            $client = $this->curl;
            $response = $client->request('GET', 'vendedor', ['form_params' => $params]);
            $code = $response->getStatusCode(); // 200
            $reason = $response->getReason(); // OK
            $body = $response->getBody();

            if (strpos($response->getHeader('content-type'), 'application/json') !== false) {
                $body = json_decode($body);
            }
            
            $totalData = $body->total_count;
            $totalFiltered = $totalData;

            $data = array();
            
            foreach ($body->vendedor as $vendedor)
            {
                $nestedData[0] = $vendedor->id;
                $nestedData[1] = $vendedor->nome;
                $data[] = $nestedData;
            }

            $json_data = array(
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

        $can_view = false;
        $params = ['offset' => 0, 'limit' => 1, 'id' => $id, 'historico' => 1];
        $params = [];
        
        $client = $this->curl;
        $response = $client->request('GET', 'pedido/'.$id, ['form_params' => $params]);
        $code = $response->getStatusCode(); // 200
        $reason = $response->getReason(); // OK
        $body = $response->getBody();
        
        $body = json_decode($body);
        $this->context['venda'] = $body;
        $this->context['baseURI'] = curl_opts()['baseURI'];
        
        if(session()->get('mobile')=='mobile'){
            return view('sales/m_budget', $this->context);
        }else{
            return view('sales/budget', $this->context);
        }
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
        $reason = $response->getReason(); // OK
        $lista_status = $response->getBody();

        $response = $client->request('GET', 'pedido/view/'.$id, ['form_params' => $params]);
        $code = $response->getStatusCode(); // 200
        $reason = $response->getReason(); // OK
        $venda = $response->getBody();

        $response = $client->request('GET', 'chavenco/destaques');
        $produtos = $response->getBody();

        $venda = json_decode($venda);
        
        $this->context['venda'] = $venda;
        $this->context['produtos'] = json_decode($produtos);
        $this->context['lista_status'] = json_decode($lista_status);
        $this->context['baseURI'] = curl_opts()['baseURI'];

        if(!isset($venda->expirado)){
            return view('sales/view', $this->context);
        }else{
            return view('sales/expirado', $this->context);
        }
    }

    public function note($id){
        $this->styles[] = '/plugins/bs-stepper/css/bs-stepper.min.css';
        $this->context['styles'] = $this->styles;

        $can_view = false;
        $params = ['offset' => 0, 'limit' => 1, 'id' => $id, 'historico' => 1];
        $params = [];

        $client = $this->curl;
        $response = $client->request('GET', 'pedido/nota/'.$id, ['form_params' => $params]);
        $code = $response->getStatusCode(); // 200
        $reason = $response->getReason(); // OK
        $body = $response->getBody();
        
        $body = json_decode($body);

        $response = $client->request('GET', 'chavenco/destaques');
        $produtos = $response->getBody();

        $this->context['venda'] = $body;
        $this->context['produtos'] = json_decode($produtos);
        $this->context['baseURI'] = curl_opts()['baseURI'];
        
        return view('sales/note', $this->context);
    }

    public function find(){
        return view('sales/find');
    }
    
    public function check()
    {
        $validation = $this->validate([
            'id'=>[
                'rules'=>'required',
                'errors'=>[
                    'required'=>'O códiogo de O.S. é obrigatório.'
                ],
            ],
            'doc'=>[
                'rules'=>'required',
                'errors'=>[
                    'required'=>'O número do documento é obrigatório.'
                ],
            ],
        ]);
        
        if(!$validation) {
            return redirect()->to('/sales/find')->with('validation',$this->validator);
        } else {
            $client = $this->curl;
            
            //$response = $client->request('GET', 'loginDropship', [
            $response = $client->request('POST', 'pedido/find', [
                'json' => [
                    'id'=>trim($this->request->getPost('id')), 
                    'doc'=>trim($this->request->getPost('doc'))
                ]
            ]);
            $code = $response->getStatusCode(); // 200
            $reason = $response->getReason(); // OK
            $body = $response->getBody();
            if (strpos($response->getHeader('content-type'), 'application/json') !== false) {
                $body = json_decode($body);
            }

            if($body->success == false) {
                session()->setFlashdata('error', $body->message);
                return redirect()->to('/sales/find')->withInput();
            }
            
            return redirect()->to('/sales/view/'.$body->id);
        }
    }


    public function tag($id) {

        $params = ['pedido_id' => $id];

        $client = $this->curl;
        $response = $client->request('GET', 'etiquetaPedido', ['form_params' => $params]);
        $code = $response->getStatusCode(); // 200
        $reason = $response->getReason(); // OK
        $body = $response->getBody();
        
        if (strpos($response->getHeader('content-type'), 'application/json') !== false) {
            $body = json_decode(preg_replace("!\r?\n!", "", $body));
            if(!$body->erro) {
                $pdf_decoded = base64_decode ($body->pdf_base64);
                $path = './uploads/etiquetas/'; 
                if (!file_exists($path)) {
                    mkdir($path, 0777, true);
                }
                $pdf = fopen ($path.$id.'.pdf','w');
                fwrite ($pdf,$pdf_decoded);
                fclose ($pdf);

                $tofile = realpath($path.$id.'.pdf');
                header("Content-Type: application/pdf");
                header('Content-Length: '.filesize($tofile));
                header('Content-Transfer-Encoding: binary');
                header('Accept-Ranges: bytes');
                header('Content-Disposition: inline; filename="'.$id.'.pdf"');
                header('Cache-Control: private, max-age=0, must-revalidate');
                readfile($tofile);
                unlink($tofile);
                exit;
            }
        }
        
        session()->setFlashdata('msg', display_error_msg("Etiqueta do pedido <b>".$id."</b> não encontrada."));
        return redirect()->to('/sales');
    }

    public function api_get_produto() {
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
        $reason = $response->getReason(); // OK
        $body = $response->getBody();

        if (strpos($response->getHeader('content-type'), 'application/json') !== false) {
            $body = json_decode($body);
        }
        
        $totalData = $body->total_count;
        $totalFiltered = $totalData;

        $data = array();
        
        foreach ($body->produtos as $produto)
        {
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


public function api_get_foto() {
        if($_POST["cliente"]) {
            $params = ['cliente' => $_POST['cliente']];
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

        if($_POST["etapa"] == 1) {

            if($_POST["action"] == "create") {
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
                            'endereço_entrega' => $_POST['endereço_entrega'],                        ]
                    ]
                ];
            } 
        } elseif($_POST["etapa"] == 2) {
            
            if($base_param == "produtos") {

                if(isset($_POST['produtos'])) {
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

}

