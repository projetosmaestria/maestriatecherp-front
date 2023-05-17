<?php

	function curl_opts() {
		return [
			'baseURI' => 'http://187.62.13.143:3000', 
			//'baseURI' => 'http://192.168.100.241:3000', 
			//'baseURI' => 'http://localhost:3000/',
	        'timeout' => 60,
	        'verify' => false,
	        'headers' => [
		        'Accept' => 'application/json',
				//'token-api-sax' => "4HYoeuqMI2HVuSseV6qxOf46l.ZLcnaifZaJNbjYMuPrGeN6u2R",
				'token-api-sax' => "gEXnkNZ8PeF1V6xZkbaQZDLKz.kSEze1WkcvJitimNhDuJ4uadu",
		        //'x-access-token' => "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJjb2RpZ28iOjYsInRpcG8iOiJGIiwibm9tZSI6IkRFSVNFIFJFTkFUQSBNQVJUSU5TIiwiYXBlbGlkbyI6IkRFSVNFIiwiZGF0YV9uYXNjIjoiMTk4Ni0wOS0yNiIsImVuZGVyZWNvIjoiUlVBIEJFTS1URS1WSS1BU1NPQklBRE9SIiwibnVtZXJvIjoiOTEiLCJjb21wbGVtZW50byI6IkNBU0EiLCJiYWlycm8iOiJDT05KVU5UTyBOT1ZPIENFTlRBVVJPIiwiY2lkYWRlIjoiQVJBUE9OR0FTIiwiZXN0YWRvIjoiUFIiLCJjZXAiOiI4NjcwOS01MzgiLCJ0ZWxlZm9uZSI6IigwMCkwMDAwMC0wMDAwIiwiY2VsdWxhciI6Iig0Myk5OTYxNS0xMjk4IiwiZW1haWwiOiIiLCJjcGYiOiIwNTYuNTY3LjkwOS0wOCIsInJnIjoiOTc2NjM4OTAiLCJjb2RfY2lkYWRlX2liZ2UiOjAsImNvZF9wYWlzX2liZ2UiOiIxMDU4Iiwic2VuaGEiOiIwZDhkOGRjNWIxYWJlMDJmMzFhZDc4YjczNWFhYjQxOTFkMGRjYWQ1YzUyYjc1NGNiNWIxYjE4ZjA2YjA0MGM4IiwiYXRpdm8iOiJTIiwiYWNlc3NvIjoiUyIsInN1cGVydmlzb3IiOiJTIiwiY29taXNzaW9uYWRvIjoiTiIsImRhdGFfY2FkYXN0cm8iOiIyMDE5LTAxLTMwIiwiZGF0YV9hdGl2YWNhbyI6IjIwMTktMDEtMzAiLCJpZGlvbWFfc2lzdGVtYSI6IlBPUlRVR1VFU19CUkFTSUwiLCJjZW50cm9fY3VzdG8iOjAsInNldG9yIjowLCJ0aXBvX3BlZGlkbyI6bnVsbCwiZ3J1cG9fdXN1YXJpb19pZCI6bnVsbCwiZGVwYXJ0YW1lbnRvX2lkIjpudWxsLCJvYnNlcnZhY29lcyI6eyJ0eXBlIjoiQnVmZmVyIiwiZGF0YSI6W119LCJpYXQiOjE2NzMyODQyNjh9.V2lxB9WoaGqQjM0vxMFHAqBT52WDItLYrGVmEGpuxr0",
				'x-access-token' => session()->get('token')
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
