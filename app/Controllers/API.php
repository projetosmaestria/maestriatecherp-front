<?php
namespace App\Controllers;

use CodeIgniter\RESTful\ResourceController;
use CodeIgniter\API\ResponseTrait;

class API extends ResourceController
{
    protected $curl;

    public function __construct()
    {
        helper(['url', 'Form', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    public function measurement_unit(){
        $client = $this->curl;
        
        $response = $client->request('GET', 'unidade_medida', []);
        $code = $response->getStatusCode(); // 200
        $reason = $response->getReasonPhrase(); // OK
        $body = $response->getBody();
        if (strpos($response->getHeader('content-type'), 'application/json') !== false) {
            $body = json_decode($body);
        }
        
        return $this->respond($body);
    }

    public function request(){
        $data = json_decode($this->request->getBody());

        $client = $this->curl;
        $response = $client->request(
            $data->method?$data->method:'GET', 
            $data->url,
            isset($data->params)&&is_array($data->params)?$data->params:[]
        );
        $code = $response->getStatusCode(); // 200
        $reason = $response->getReasonPhrase(); // OK
        $body = $response->getBody();
        if (strpos($response->getHeader('content-type'), 'application/json') !== false) {
            $body = json_decode($body);
        }
        
        return $this->respond($body);
    }
}