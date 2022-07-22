<?php

	function curl_opts() {
		return [
			'baseURI' => 'http://localhost:8081/sax/',
	        'timeout' => 60,
	        'verify' => false,
	        'headers' => [
		        'Accept' => 'application/json',
		        'token' => '4HYoeuqMI2HVuSseV6qxOf46l.ZLcnaifZaJNbjYMuPrGeN6u2R',
		    ],
		];
	}

    function mime2ext($mime) {
        $mime_map = [
            'image/gif'                                                                 => 'gif',
            'image/jpeg'                                                                => 'jpg',
            'image/pjpeg'                                                               => 'jpeg',
            'image/png'                                                                 => 'png',
            'image/x-png'                                                               => 'png',
        ];

        return isset($mime_map[$mime]) ? $mime_map[$mime] : false;
    }
