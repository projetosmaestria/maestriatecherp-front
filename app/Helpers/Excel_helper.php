<?php

	function get_dados_cpm($path) {
		$fcontent = file_get_contents($path);
        $list = explode("|", $fcontent);
        $retorno = [];
        $regrex = '/\{(.*?)\}/';
        foreach($list as $el) {
            preg_match_all($regrex, $el, $resultado);
            foreach($resultado[1] as $texto){
              $retorno[$texto] = preg_replace($regrex, "" , $el);
            }
        }
        return $retorno;
	}

    function gerar_lista_coluna($sheet, $type, $style, $col, $list, $txt = "") {
        $validation = $sheet->getCell($col)->getDataValidation();
        $validation->setType($type);
        $validation->setFormula1('"'.(string)implode(", ", $list).'"');
        $validation->setAllowBlank(false);
        $validation->setShowDropDown(true);
        $validation->setShowErrorMessage(true);
        $validation->setErrorStyle($style);
        $validation->setErrorTitle('Opção inválida.');
        $validation->setError($txt);
    }