<?php
	function curl_opts() {
		return [
			//'baseURI' => 'http://187.62.13.143:3000/', 
			'baseURI' => 'http://localhost:3000/',
			//'baseURI' => 'http://192.168.100.241:3000/', 
			//'baseURI' => 'http://7de6071c6aba.sn.mynetname.net:3000',
	        'timeout' => 60,
	        'verify' => false,
	        'headers' => [
		        'Accept' => 'application/json',
				'token-api-sax' => "qNPRzWNseg5QqI8s5L7dRi35u.NxH3oitAbTkN1is7GmsYW3gOv",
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
