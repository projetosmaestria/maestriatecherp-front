<?php
	function curl_opts() {
		return [
			//'baseURI' => 'http://168.205.190.218:3001/',
			'baseURI' => 'http://localhost:3000/',
	        'timeout' => 60,
	        'verify' => false,
	        'headers' => [
		        'Accept' => 'application/json',
				'token-api-sax' => "RHc7DYHQMu58q9nEvAHmybw1n.sljK5o86aV1d5bW5EFVHUiBRd",
				//'token-api-sax' => "gt0W04sF5JqnroR4phCIcNImR.iUClM0xXbh3yZV3dMNcOqoaGn",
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
