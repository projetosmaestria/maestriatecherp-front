<?php

	function curl_opts() {
		return [
			'baseURI' => 'http://localhost:3000/',
	        'timeout' => 60,
	        'verify' => false,
	        'headers' => [
		        'Accept' => 'application/json',
		        'x-access-token' => 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6MSwiaWF0IjoxNjYzMTAwNTMzfQ.APsCh77nrLb9DXuD_ziKvNOVfljCie-qKh2QF2lNH2c',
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
