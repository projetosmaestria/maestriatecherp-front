<?php

	function curl_opts() {
		return [
			'baseURI' => 'http://localhost:3000/',
	        'timeout' => 60,
	        'verify' => false,
	        'headers' => [
		        'Accept' => 'application/json',
		        'x-access-token' => 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6MSwiaWF0IjoxNjYyOTg3NTY5LCJleHAiOjE2NjMwMTc1Njl9.G0I-Qap0R3QKUZRORAS0cR8FCYfd_VEGraME16Ivkfw',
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
