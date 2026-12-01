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

	function get_uf_option($index){
		$html = "<option value=''></option>";
		$html .= "<option value='AC' ".($index=='AC'?'selected':'').">AC</option>";
		$html .= "<option value='AL' ".($index=='AL'?'selected':'').">AL</option>";
		$html .= "<option value='AP' ".($index=='AP'?'selected':'').">AP</option>";
		$html .= "<option value='AM' ".($index=='AM'?'selected':'').">AM</option>";
		$html .= "<option value='BA' ".($index=='BA'?'selected':'').">BA</option>";
		$html .= "<option value='CE' ".($index=='CE'?'selected':'').">CE</option>";
		$html .= "<option value='DF' ".($index=='DF'?'selected':'').">DF</option>";
		$html .= "<option value='ES' ".($index=='ES'?'selected':'').">ES</option>";
		$html .= "<option value='GO' ".($index=='GO'?'selected':'').">GO</option>";
		$html .= "<option value='MA' ".($index=='MA'?'selected':'').">MA</option>";
		$html .= "<option value='MT' ".($index=='MT'?'selected':'').">MT</option>";
		$html .= "<option value='MS' ".($index=='MS'?'selected':'').">MS</option>";
		$html .= "<option value='MG' ".($index=='MG'?'selected':'').">MG</option>";
		$html .= "<option value='PA' ".($index=='PA'?'selected':'').">PA</option>";
		$html .= "<option value='PB' ".($index=='PB'?'selected':'').">PB</option>";
		$html .= "<option value='PR' ".($index=='PR'?'selected':'').">PR</option>";
		$html .= "<option value='PE' ".($index=='PE'?'selected':'').">PE</option>";
		$html .= "<option value='PI' ".($index=='PI'?'selected':'').">PI</option>";
		$html .= "<option value='RJ' ".($index=='RJ'?'selected':'').">RJ</option>";
		$html .= "<option value='RN' ".($index=='RN'?'selected':'').">RN</option>";
		$html .= "<option value='RS' ".($index=='RS'?'selected':'').">RS</option>";
		$html .= "<option value='RO' ".($index=='RO'?'selected':'').">RO</option>";
		$html .= "<option value='RR' ".($index=='RR'?'selected':'').">RR</option>";
		$html .= "<option value='SC' ".($index=='SC'?'selected':'').">SC</option>";
		$html .= "<option value='SP' ".($index=='SP'?'selected':'').">SP</option>";
		$html .= "<option value='SE' ".($index=='SE'?'selected':'').">SE</option>";
		$html .= "<option value='TO' ".($index=='TO'?'selected':'').">TO</option>";

		return $html;
	}