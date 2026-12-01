<?php
	function curl_opts() {
		return [
			// Com várias empresas: API_URL/cnpj/<cnpj>/ (ver Empresa_helper.php). A barra final mantém
			// o /cnpj/<cnpj> ao resolver caminhos relativos como 'auth'
			'baseURI' => api_url_empresa() . '/',
	        'timeout' => 60,
	        'verify' => false,
	        'headers' => [
		        'Accept' => 'application/json',
				'token-api-sax' => api_token(),
				'x-empresa' => empresa_cnpj(),
				'x-access-token' => session()->get('token')
		    ],
		];
	}

    function mime2ext($mime) {
        $mime_map = [
            'image/gif'   => 'gif',
            'image/jpeg'  => 'jpg',
            'image/pjpeg' => 'jpeg',
            'image/png'   => 'png',
            'image/x-png' => 'png',
        ];

        return isset($mime_map[$mime]) ? $mime_map[$mime] : false;
    }
