<?php

	function gen_initial_params_api($columns) {
        $params = [
            'limit' => $_POST["length"], 
            'offset' => $_POST["start"],
            'ordem' => json_encode([['campo' => $columns[$_POST["order"][0]["column"]], 'ordem' => $_POST["order"][0]["dir"]]]),
        ];

        if(!empty(trim(@$_POST["qtxt"]))) {
            $params['texto'] = $_POST["qtxt"];
        } 
        elseif(!empty(trim(@$_POST["search"]["value"]))) {
            $params['texto'] = $_POST["search"]["value"];
        }
        if(isset($_POST["data_inicial"])) {
            if(!empty(trim($_POST["data_inicial"]))) {
                $params['data_inicial'] = convertDateBRToEU(trim($_POST["data_inicial"]));
            }
        }
        if(isset($_POST["data_final"])) {
            if(!empty(trim($_POST["data_final"]))) {
                $params['data_final'] = convertDateBRToEU(trim($_POST["data_final"]));
            }
        }
        if(!empty(trim($_POST["ativo"]))) {
            $params['ativo'] = trim($_POST["ativo"]);
        }
        return $params;
	}

	function gen_products_params_api() {
		if(!empty(trim($_POST["status"]))) {
            /*$params['search'][] = [
                'field' => [
                    'status'
                ],
                'condition' => 'eq',
                'value' => trim($_POST["status"])
            ];*/
            $params['ativo'] = trim($_POST["status"]);
        }
        /*$estoques = [];
        foreach(session()->get('user_data')['fornecedores'] as $forn) {
            if($forn->setor_estoque_dropship->ativo) {
                $estoques[] = $forn->setor_estoque_dropship->id;
            }
        }
        if($estoques) {
            //$params['search'][] = [
              //  'field' => ['estoque'],
                //'condition' => 'in',
                //'value' => implode(',', $estoques)
            //];
            //$params['estoque'] = implode(',', $estoques);
        }*/

        $marcas = [];
        foreach(session()->get('user_data')['marcas'] as $marc) {
            $marcas[] = $marc->id;
        }
        if($marcas) {
            if(@$_POST['marca'] && in_array(@$_POST['marca'], $marcas)) {
                $marcas = [];
                $marcas[] = $_POST['marca'];
            }
            /*$params['search'][] = [
                'field' => ['marca'],
                'condition' => 'in',
                'value' => implode(',', $marcas)
            ];*/
            $params['marca_id'] = implode(',', $marcas);
        }

        if(isset($_POST["data_inicial"])) {
            if(!empty(trim($_POST["data_inicial"]))) {
                /*$params['search'][] = [
                    'field' => [
                        'data_cadastro'
                    ],
                    'condition' => 'from',
                    'value' => trim($_POST["data_inicial"])
                ];*/
                $params['data_cadastro_inicio'] = convertDateBRToEU(trim($_POST["data_inicial"]));
            }
        }
        if(isset($_POST["data_final"])) {
            if(!empty(trim($_POST["data_final"]))) {
                /*$params['search'][] = [
                    'field' => [
                        'data_cadastro'
                    ],
                    'condition' => 'to',
                    'value' => trim($_POST["data_final"])
                ];*/
                $params['data_cadastro_final'] = convertDateBRToEU(trim($_POST["data_final"]));
            }
        }
        return $params;
	}

	function gen_sales_params_api() {
        $params = [];
        //$params['vendedor_id'] = session()->get('user_data')['id'];
        $situacaoTxt = "";
        if(isset($_POST['situacao'])) {
            foreach($_POST['situacao'] as $situacao) {
                if($situacaoTxt != "")
                    $situacaoTxt .= ",";
                $situacaoTxt .= "'".$situacao."'";
            }
            if($situacaoTxt != "") {
                $params['situacao'] = $situacaoTxt;
            }
        }

        $marcas = [];
        foreach(session()->get('user_data')['marcas'] as $marc) {
            $marcas[] = $marc->id;
        }
        $params['marca_id'] = implode(',', $marcas);

        if(!empty(trim($_POST["data_inicial"]))) {
            $params['periodo_lancamento_inicio'] = convertDateBRToEU(trim($_POST["data_inicial"]));
        }
        if(!empty(trim($_POST["data_final"]))) {
            $params['periodo_lancamento_final'] = convertDateBRToEU(trim($_POST["data_final"]));
        }

        return $params;
	}

	function gen_purchases_params_api() {
		$params = [];
        //$params['vendedor_id'] = session()->get('user_data')['id'];
        $situacaoTxt = "";
        if(isset($_POST['situacao'])) {
            foreach($_POST['situacao'] as $situacao) {
                if($situacaoTxt != "")
                    $situacaoTxt .= ",";
                $situacaoTxt .= "'".$situacao."'";
            }
            if($situacaoTxt != "") {
                $params['situacao'] = $situacaoTxt;
            }
        }

        $fornecedores = [];
        foreach(session()->get('user_data')['fornecedores'] as $forn) {
            $fornecedores[] = $forn->id;
        }
        if($fornecedores) {
            $params['fornecedor_id'] = implode(',', $fornecedores);
        }

        if(!empty(trim($_POST["data_inicial"]))) {
            $params['periodo_lancamento_inicio'] = convertDateBRToEU(trim($_POST["data_inicial"]));
        }
        if(!empty(trim($_POST["data_final"]))) {
            $params['periodo_lancamento_final'] = convertDateBRToEU(trim($_POST["data_final"]));
        }

        return $params;
	}

    function gen_dashboard_params_api($filtrar_periodo = false) {
        $params = [];
        $marcas = [];
        foreach(session()->get('user_data')['marcas'] as $marc) {
            $marcas[] = $marc->id;
        }
        $params['marca_id'] = implode(',', $marcas);

        $fornecedores = [];
        foreach(session()->get('user_data')['fornecedores'] as $forn) {
            $fornecedores[] = $forn->id;
        }
        if($fornecedores) {
            $params['fornecedor_id'] = implode(',', $fornecedores);
        }

        if($filtrar_periodo) {
            if(!empty(trim($_POST["data_inicial"]))) {
                $params['periodo_lancamento_inicio'] = convertDateBRToEU(trim($_POST["data_inicial"]));
            }
            if(!empty(trim($_POST["data_final"]))) {
                $params['periodo_lancamento_final'] = convertDateBRToEU(trim($_POST["data_final"]));
            }

            $situacaoTxt = "'RE','FP','AI','AP','EA','BM','FI'";
            $params['situacao'] = $situacaoTxt;
        }

        return $params;
    }

    function gen_dashboard_produtos_params_api() {
        $params = [];
        $marcas = [];
        foreach(session()->get('user_data')['marcas'] as $marc) {
            $marcas[] = $marc->id;
        }
        $params['marca_id'] = implode(',', $marcas);

        if(!empty(trim($_POST["data_inicial"]))) {
            $params['periodo_inicio_situacao_dropship'] = convertDateBRToEU(trim($_POST["data_inicial"])) . " 00:00:00";
        }
        if(!empty(trim($_POST["data_final"]))) {
            $params['periodo_final_situacao_dropship'] = convertDateBRToEU(trim($_POST["data_final"])) . " 23:59:59";
        }

        return $params;
    }

    function gen_costs_params_api() {
        $params = [];
        $situacaoTxt = "";
        if(isset($_POST['situacao'])) {
            foreach($_POST['situacao'] as $situacao) {
                if($situacaoTxt != "")
                    $situacaoTxt .= ",";
                $situacaoTxt .= "'".$situacao."'";
            }
            if($situacaoTxt != "") {
                $params['situacao'] = $situacaoTxt;
            }
        }
        $fornecedores = [];
        foreach(session()->get('user_data')['fornecedores'] as $forn) {
            $fornecedores[] = $forn->id;
        }
        if($fornecedores) {
            $params['fornecedor_id'] = implode(',', $fornecedores);
        }

        if(isset($_POST["data_inicial"])) {
            if(!empty(trim($_POST["data_inicial"]))) {
                $params['data_cadastro_inicio'] = convertDateBRToEU(trim($_POST["data_inicial"]));
            }
        }
        if(isset($_POST["data_final"])) {
            if(!empty(trim($_POST["data_final"]))) {
                $params['data_cadastro_final'] = convertDateBRToEU(trim($_POST["data_final"]));
            }
        }

        if(isset($_POST['id'])) {
            $params['id'] = $_POST['id'];
        }

        /*if(!empty(trim($_POST["data_limite_inicial"]))) {
            $params['data_limite_inicio'] = convertDateBRToEU(trim($_POST["data_limite_inicial"]));
        }
        if(!empty(trim($_POST["data_limite_final"]))) {
            $params['data_limite_final'] = convertDateBRToEU(trim($_POST["data_limite_final"]));
        }*/
        return $params;
    }


	function get_situacoes_pedido_sem_ea() {
        $map = [
            'AI' => 'Aprovado Integral',
            'AP' => 'Aprovado Parcial',
            'RE' => 'Reprovado',
            'FI' => 'Faturado Integral',
            'FP' => 'Faturado Parcial',
            'BM' => 'Baixa Manual',
            'CA' => 'Cancelado'
        ];
        return $map;
    }

    function get_situacoes_pedido($index = "") {
        $map = [
            'AI' => 'Aprovado Integral',
            'AP' => 'Aprovado Parcial',
            'EA' => 'Em andamento',
            'RE' => 'Reprovado',
            'FI' => 'Faturado Integral',
            'FP' => 'Faturado Parcial',
            'BM' => 'Baixa Manual',
            'CA' => 'Cancelado'
        ];
        if($index != "") {
            return $map[$index];
        }
        return $map;
    }

    function get_tipos_pedido($index = "") {
        $map = [
            '1' => 'Orçamento (gerado no sistema)',
            //'2' => 'Orçamento (gerado fora do sistema)',
            '3' => 'Ordem de Serviço',
            '4' => 'Contrato de Prestação de Serviços',
            //'5' => 'Devolução'
        ];
        if($index != "") {
            return $map[$index];
        }
        return $map;
    }

    function get_situacoes_custos($index = "") {
        $map = [
            'RASCUNHO' => 'RASCUNHO',
            'APLICADA' => 'APLICADA',
            'NEGADA' => 'NEGADA',
            'CANCELADA' => 'CANCELADA'
        ];
        if($index != "") {
            return $map[$index];
        }
        return $map;
    }

    function convertDateBRToEU($date)
    {
        $date = str_replace('/', '-', $date);
        return date('Y-m-d', strtotime($date));
    }

    function convertDateEUToBR($date)
    {
        return date('d/m/Y', strtotime($date));
    }