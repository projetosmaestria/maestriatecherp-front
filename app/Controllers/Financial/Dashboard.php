<?php

namespace App\Controllers\Financial;
use App\Controllers\BaseController;

class Dashboard extends BaseController
{
    protected $context = [];

    public function __construct() {
        $this->context = [
            'pagetitle' => "Tela Inicial",
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
    }

    public function index()
    {   
        return view('financial/dashboards/dashboard', $this->context);
    }
}
