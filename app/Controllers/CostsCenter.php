<?php
namespace App\Controllers;
use \PhpOffice\PhpSpreadsheet\Spreadsheet;
use \PhpOffice\PhpSpreadsheet\Writer\Xlsx;

class CostsCenter extends BaseController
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
            '/plugins/inputmask/jquery.inputmask.min.js'
        ];

        $this->context = [
            'pagetitle' => "Centro de Custos",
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
        $this->scripts[] = '/dist/js/pages/costs_center.js';
        $this->context['scripts'] = $this->scripts;
        $this->context['situacoes'] = get_situacoes_custos();
        return view('costs_center/index', $this->context);
    }

    public function api_get() {

        if(@$_POST['id']) {
            $params = array_merge(['offset'=>0,'limit'=>1], gen_costs_params_api());
            $columns = array( 
                0 => 'cod', 
                1 => 'referencia', 
                2 => 'descricao',
                3 => 'custo_base',
                4 => 'novo_custo',
                5 => 'variacao',
                6 => 'actions'
            );
        } else {
            $columns = array( 
                0 => 'id', 
                1 => 'status', 
                2 => 'qtd_prod',
                3 => 'data',
                4 => 'nome_usuario',
                5 => 'data_alteracao',
                6 => 'actions'
            );
            $params = array_merge(gen_initial_params_api($columns), gen_costs_params_api());
        }
        
        //exit(json_encode($params));

        $client = $this->curl;
        $response = $client->request('GET', 'solicitacaoAlteracaoUltimoCusto', ['form_params' => $params]);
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

        $totalData = $body->total_count;
        $totalFiltered = $totalData;

        $data = array();
        if(!empty($body->solicitacoes))
        {
            foreach ($body->solicitacoes as $custo)
            {
                if(@$_POST['id']) {
                    foreach($custo->itens as $it) {
                        $nestedData[0] = $it->produto_id;
                        $nestedData[1] = $it->outro_codigo;
                        $nestedData[2] = $it->descricao;
                        $nestedData[3] = number_format($it->ultimo_custo_produto, 2, ",", ".");
                        $nestedData[4] = number_format($it->ultimo_custo_solicitacao, 2, ".", "");
                        $nestedData[5] = round(((float)$it->ultimo_custo_solicitacao - (float)$it->ultimo_custo_produto) / (float)$it->ultimo_custo_produto * 100, 2).'%';
                        $nestedData[6] = '
                            <div class="btn-group">
                                <button type="button" class="btn btn-danger" id="'.$it->produto_id.'" onclick="delProduto(this)"><i class="fas fa-trash"></i></button>
                            </div>';
                        $data[] = $nestedData;
                    }
                } else {
                    $nestedData[0] = $custo->id;
                    $nestedData[1] = get_situacoes_centro_custo($custo->status);
                    $nestedData[2] = count($custo->itens);
                    $nestedData[3] = date("d/m/Y", strtotime($custo->data));
                    $nestedData[4] = $custo->usuario_id." / ".utf8_decode($custo->nome_usuario);
                    $nestedData[5] = ($custo->data_alteracao) ? date("d/m/Y", strtotime($custo->data_alteracao)) : "-";
                    $nestedData[6] = '
                        <div class="btn-group">
                            <button type="button" class="btn btn-default">Ver</button>';
                    if($custo->usuario_id == session()->get('user_data')['id'] && $custo->status == "RASCUNHO") {
                        $nestedData[6] .= '
                            <button type="button" class="btn btn-default dropdown-toggle dropdown-icon" data-toggle="dropdown">
                                <span class="sr-only">Toggle Dropdown</span>
                            </button>
                            <div class="dropdown-menu" role="menu">
                                <a class="dropdown-item" href="'.base_url('costs_center/edit/'.$custo->id).'">Editar</a>
                            </div>';
                    }
                    $nestedData[6] .= '</div>';
                    $data[] = $nestedData;
                }
            }
        }

        $json_data = array(
              "draw"            => intval(@$_POST['draw']),  
              "recordsTotal"    => intval($totalData),  
              "recordsFiltered" => intval($totalFiltered), 
              "data"            => $data   
        );
              
        exit(json_encode($json_data)); 

    }

    public function create()
    {
        $this->styles[] = '/plugins/toastr/toastr.min.css';
        $this->styles[] = '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css';
        $this->scripts[] = '/plugins/toastr/toastr.min.js';
        $this->scripts[] = '/plugins/datatables/dataTables.editor.min.js';
        $this->scripts[] = '/plugins/datatables-checkboxes/js/dataTables.checkboxes.min.js';
        $this->scripts[] = '/dist/js/pages/costs_center_create.js';
        $this->context['scripts'] = $this->scripts;
        return view('costs_center/create', $this->context);
    }

    public function edit($id)
    {
        $this->styles[] = '/plugins/toastr/toastr.min.css';
        $this->scripts[] = '/plugins/toastr/toastr.min.js';
        $this->scripts[] = '/plugins/datatables/dataTables.editor.min.js';
        $this->scripts[] = '/dist/js/pages/costs_center_create.js';
        $this->context['scripts'] = $this->scripts;

        $params = ['id' => $id];
        $client = $this->curl;
        $response = $client->request('GET', 'solicitacaoAlteracaoUltimoCusto', ['form_params' => $params]);
        $code = $response->getStatusCode(); // 200
        $reason = $response->getReason(); // OK
        $body = $response->getBody();

        if (strpos($response->getHeader('content-type'), 'application/json') !== false) {
            $body = json_decode($body);
            if($body->solicitacoes[0]->usuario_id != session()->get('user_data')['id']) {
                session()->setFlashdata('msg', display_error_msg("A solicitação não pertence ao seu usuário."));
                return redirect()->to('/costs_center');
            }
            if($body->solicitacoes[0]->status != "RASCUNHO") {
                session()->setFlashdata('msg', display_error_msg("A solicitação deve estar com status RASCUNHO para edição."));
                return redirect()->to('/costs_center');
            }

        }

        //exit("<pre>".print_r($body,true)."</pre>");

        $this->context['custo'] = $body->solicitacoes[0];

        return view('costs_center/create', $this->context);
    }

    public function api_post() {

        if(count($_POST["itens"]) > 0 && $_POST["fornecedor"] && $_POST["data_limite"]) {
            $itens = [];
            foreach($_POST['itens'] as $it) {
                if((float)$it['ultimo_custo_solicitacao'] > 0) {
                    $itens[] = $it;
                }
            }
            $params = [
                'solicitacoes' => [
                    [
                        'fornecedor_id' => $_POST["fornecedor"], 
                        'status' => "RASCUNHO",
                        'usuario_id' => session()->get('user_data')['id'],
                        'data_limite' => convertDateBRToEU($_POST["data_limite"]),
                        'quantidade' => count($_POST["itens"]),
                        'itens' => $itens
                    ]
                ]
            ];

            if($_POST["id"]) {
                $params['solicitacoes'][0]['id'] = $_POST["id"];
            }

            $client = $this->curl;
            $response = $client->request('POST', 'solicitacaoAlteracaoUltimoCusto ', ['json' => $params]);
            $code = $response->getStatusCode(); // 200
            $reason = $response->getReason(); // OK
            $body = $response->getBody();
            if (strpos($response->getHeader('content-type'), 'application/json') !== false) {
                $body = json_decode($body);
                
                if($_POST["id"]) {
                    $msg = 'Solicitação de custo '.$_POST["id"].' alterada.';
                } else {
                    $msg = 'Solicitação de custo '.$body->solicitacoes[0]->id.' criada.';
                }
                
                session()->setFlashdata('msg', display_success_msg($msg));
                exit(json_encode(['erro'=>false,'data'=>$body->solicitacoes[0]]));
            }
            else exit(json_encode(['erro'=>true,'msg'=>'Houve um erro na comunicação com o servidor, tente novamente por favor.']));
        }
        else {
            if($_POST['novo'] == $_POST['atual'])
                exit(json_encode(['erro'=>false,'data'=>'']));
            exit(json_encode(['erro'=>true,'msg'=>'Houve um erro na comunicação com o servidor, tente novamente por favor.']));
        }
    }

    public function download_planilha() {
        $params = [];
        $marcas = [];
        foreach(session()->get('user_data')['marcas'] as $marc) {
            $marcas[] = $marc->id;
        }
        if($marcas) {
            if(@$_POST['marca'] && in_array(@$_POST['marca'], $marcas)) {
                $marcas = [];
                $marcas[] = $_POST['marca'];
            }
            $params['marca_id'] = implode(',', $marcas);
        }
        $params['ativo'] = 1;
        //exit(json_encode($params));

        $client = $this->curl;
        $response = $client->request('GET', 'produtoResumido', ['form_params' => $params]);
        $code = $response->getStatusCode(); // 200
        $reason = $response->getReason(); // OK
        $body = $response->getBody();

        if (strpos($response->getHeader('content-type'), 'application/json') !== false) {
            $body = json_decode($body);
        }

        /*if($body->erro == true) {
            session()->setFlashdata('error', $body->mensagem);
            return redirect()->to('/costs_center/create')->withInput();
        }*/

        //exit("<pre>".print_r($params,true)."</pre>");

        $totalData = $body->total_count;

        $fileName = 'produtos-alteracao-custo.xlsx';
        $spreadsheet = new Spreadsheet();

        $drawing = new \PhpOffice\PhpSpreadsheet\Worksheet\HeaderFooterDrawing();
        $drawing->setName('Trilar logo');
        $drawing->setPath('./dist/img/trilarLogo.png');
        $drawing->setHeight(100);
        $drawing->setCoordinates('A1');
        $drawing->setWorksheet($spreadsheet->getActiveSheet());

        $sheet = $spreadsheet->getActiveSheet();
        $sheet->setTitle("Custos");
        $sheet->getHeaderFooter()->addImage($drawing, \PhpOffice\PhpSpreadsheet\Worksheet\HeaderFooter::IMAGE_HEADER_LEFT);

        $sheet->mergeCells('A1:B1');
        $sheet->setCellValue('C1', '-Apenas a coluna Novo Custo é editável. Qualquer alteração em outros campos ou colunas adicionais serão tratadas como erro;'.PHP_EOL.'-O formato aceito no campo Novo Custo é o de moeda brasileira, exemplo: 930,50');
        $sheet->getStyle('C1')->getAlignment()->setVertical('center')->setWrapText(true);
        $sheet->mergeCells('C1:F1');

        $sheet->setCellValue('A2', 'Cód.');
        $sheet->setCellValue('B2', 'Referência');
        $sheet->setCellValue('C2', 'Descrição');
        $sheet->setCellValue('D2', 'Custo Base');
        $sheet->setCellValue('E2', 'Novo Custo');
        $sheet->setCellValue('F2', 'Variação');
        $sheet->getColumnDimension('A')->setAutoSize(true);
        $sheet->getRowDimension('1')->setRowHeight(80);
        $sheet->getColumnDimension('B')->setAutoSize(true);
        $sheet->getColumnDimension('C')->setAutoSize(true);
        $sheet->getColumnDimension('D')->setAutoSize(true);
        $sheet->getColumnDimension('E')->setAutoSize(true);
        $sheet->getColumnDimension('F')->setAutoSize(true);
        $sheet->getStyle('A2:F2')
            ->getFill()
            ->setFillType(\PhpOffice\PhpSpreadsheet\Style\Fill::FILL_SOLID)
            ->getStartColor()
            ->setARGB('e6e6e6');
        $sheet->getStyle('A2:F2' )->applyFromArray(['font' => ['bold' => true]]);
        $sheet->setAutoFilter('A2:F2');
        $rows = 3;

        if(!empty($body->produtos))
        {
            foreach ($body->produtos as $produto)
            {
                $sheet->setCellValue('A' . $rows, $produto->id);
                $sheet->setCellValue('B' . $rows, $produto->outro_codigo);
                $sheet->setCellValue('C' . $rows, $produto->descricao);
                $sheet->setCellValue('D' . $rows, $produto->custo_medio);
                $sheet->setCellValue('E' . $rows, '');
                $sheet->setCellValue('F' . $rows, '=IF(E' . $rows . ', IF(ISERROR(E' . $rows . '/D' . $rows . '-1), "", E' . $rows . '/D' . $rows . '-1), "")');
                $sheet->getStyle('E' . $rows)
                    ->getFill()
                    ->setFillType(\PhpOffice\PhpSpreadsheet\Style\Fill::FILL_SOLID)
                    ->getStartColor()
                    ->setARGB('fdd3d4');
                $sheet->getStyle('D' . $rows . ':E' . $rows)
                    ->applyFromArray(['numberFormat' => ['formatCode' => '#,##0.00']]);
                $rows++;
            }
        }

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
        $marcas = [];
        foreach(session()->get('user_data')['marcas'] as $marc) {
            $marcas[] = $marc->id;
        }
        if($marcas) {
            if(@$_POST['marca'] && in_array(@$_POST['marca'], $marcas)) {
                $marcas = [];
                $marcas[] = $_POST['marca'];
            }
            $params['marca_id'] = implode(',', $marcas);
        }
        //exit(json_encode($params));

        $client = $this->curl;
        $response = $client->request('GET', 'produtoResumido', ['form_params' => $params]);
        $code = $response->getStatusCode(); // 200
        $reason = $response->getReason(); // OK
        $body = $response->getBody();

        if (strpos($response->getHeader('content-type'), 'application/json') !== false) {
            $body = json_decode($body);
        }

        $product_list = [];
        $rows = [];
        if(!empty($body->produtos))
        {
            foreach ($body->produtos as $produto)
            {
                $product_list[] = $produto->id;
            }
        }

        if($product_list) {
            $validationRule = [
                'planilha' => [
                    'rules' => 'uploaded[planilha]'
                        . '|ext_in[planilha,xls,xlsx]'
                ],
            ];
            if (!$this->validate($validationRule)) {
                session()->setFlashdata('msg', display_error_msg($this->validator->getError()));
                return redirect()->to('/costs_center/create');
            }

            $file = $this->request->getFile('planilha');

            if ($file->isValid() && !$file->hasMoved()) {
                $inputFileName = $_FILES['planilha']['tmp_name'];
                $inputFileType = \PhpOffice\PhpSpreadsheet\IOFactory::identify($inputFileName);
                $reader = \PhpOffice\PhpSpreadsheet\IOFactory::createReader($inputFileType);
                $spreadsheet = $reader->load($inputFileName);
                $schdeules = $spreadsheet->getActiveSheet()->toArray();

                foreach ($schdeules as $idx => $row) {
                    if($idx < 2)
                        continue;
                    if(!empty(trim($row[4]))) {
                        $row[3] = str_replace(".",",",$row[3]);
                        $row[4] = str_replace(",","",$row[4]);
                        $rows[] = $row;
                    }
                }
            }
        }
        //exit("<pre>".print_r($schdeules,true)."</pre>");
        session()->setFlashdata('data', $rows);
        return redirect()->to('/costs_center/create');
    }
}
