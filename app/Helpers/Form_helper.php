<?php

	function display_error($validation, $field) {
		if($validation->hasError($field)) {
			return $validation->getError($field);
		} else {
			return false;
		}
	}

	function display_error_msg($msg) {
		return '<div class="alert alert-danger alert-dismissible"><button type="button" class="close" data-dismiss="alert" aria-hidden="true">&times;</button>'.$msg.'</div>';
	}

	function display_success_msg($msg) {
		return '<div class="alert alert-success alert-dismissible"><button type="button" class="close" data-dismiss="alert" aria-hidden="true">&times;</button>'.$msg.'</div>';
	}

	function get_situacoes_produto($situacao = "RASCUNHO") {
		if($situacao == "EM_APROVACAO") {
			$class = "badge-warning";
		} elseif($situacao == "APROVADO") {
			$class = "badge-success";
		} else {
			$class = "badge-secondary";
		}
		return '<span class="badge '.$class.'">'.$situacao.'</span>';
    }

    function get_situacoes_centro_custo($situacao = "RASCUNHO") {
		if($situacao == "CANCELADA") {
			$class = "badge-danger";
		} elseif($situacao == "NEGADA") {
			$class = "badge-warning";
		} elseif($situacao == "APLICADA") {
			$class = "badge-success";
		} else {
			$class = "badge-secondary";
		}
		return '<span class="badge '.$class.'">'.$situacao.'</span>';
    }

    function get_frete($index) {
		$map = [
			"C" => "Por conta do Emitente (C.I.F.)",
			"F" => "Por conta do Destinatário (F.O.B.)",
			"T" => "Por conta de Terceiros",
			"R" => "Pelo Proprio Remetente",
			"D" => "Pelo Proprio Destinatario",
			"S" => "Sem frete",
		];
		return $map[$index];
    }

    function get_uf()
    {
        return array(
	        "AC"=>"Acre",
	        "AL"=>"Alagoas",
	        "AP"=>"Amapá",
	        "AM"=>"Amazonas",
	        "BA"=>"Bahia",
	        "CE"=>"Ceará",
	        "DF"=>"Distrito Federal",
	        "ES"=>"Espírito Santo",
	        "GO"=>"Goiás",
	        "MA"=>"Maranhão",
	        "MT"=>"Mato Grosso",
	        "MS"=>"Mato Grosso do Sul",
	        "MG"=>"Minas Gerais",
	        "PA"=>"Pará",
	        "PB"=>"Paraíba",
	        "PR"=>"Paraná",
	        "PE"=>"Pernambuco",
	        "PI"=>"Piauí",
	        "RJ"=>"Rio de Janeiro",
	        "RN"=>"Rio Grande do Norte",
	        "RS"=>"Rio Grande do Sul",
	        "RO"=>"Rondônia",
	        "RR"=>"Roraima",
	        "SC"=>"Santa Catarina",
	        "SP"=>"São Paulo",
	        "SE"=>"Sergipe",
	        "TO"=>"Tocantins"
	    );
    }