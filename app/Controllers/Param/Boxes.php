<?php

namespace App\Controllers\Param;
use App\Controllers\BaseController;

class Boxes extends BaseController
{
    public function index() {
        return redirect()->to(base_url('general/boxes'));
    }

    public function create() {
        return redirect()->to(base_url('general/boxes/create'));
    }

    public function edit($id) {
        return redirect()->to(base_url('general/boxes/edit/' . $id));
    }

    public function history($id) {
        return redirect()->to(base_url('general/boxes/history/' . $id));
    }
}
