<?php

// Caminho do arquivo de configuração JavaScript
$apiConfigPath = '../../../../public/dist/js/api_config.js';

if (file_exists($apiConfigPath)) {
    $apiConfig = file_get_contents($apiConfigPath);

    // captura o valor da variável api_url
    preg_match("/const api_url = '(.*?)';/", $apiConfig, $matches);

    // Define a URL da API com base no arquivo, ou usa um valor padrão se não encontrar
    $apiUrl = isset($matches[1]) ? $matches[1] . "/uploadsFotos" : "http://localhost:3000/uploadsFotos";
} else {
    // Caso o arquivo não seja encontrado, define um valor padrão
    $apiUrl = "http://localhost:3000/uploadsFotos";
}

$allowedTypes = ['image/jpeg', 'image/png'];

if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_FILES['file'])) {
    $file = $_FILES['file'];
    $response = [];

    if ($file['error'] !== UPLOAD_ERR_OK) {
        $response = [
            'status' => 'error',
            'message' => 'Erro no envio do arquivo.',
        ];
    } elseif (!in_array($file['type'], $allowedTypes)) {
        $response = [
            'status' => 'error',
            'message' => 'Apenas arquivos JPEG e PNG são permitidos.',
        ];
    } else {
        $base64Image = base64_encode(file_get_contents($file['tmp_name']));

        if (!$base64Image) {
            $response = [
                'status' => 'error',
                'message' => 'Erro ao converter a imagem para Base64.',
            ];
        } else {
            // Envia para a API
            $apiResponse = sendToApi($apiUrl, $base64Image, $file['type']);
            $response = [
                'status' => 'success',
                'message' => 'Upload realizado com sucesso.',
                'file_name' => $file['name'],
                'file_size' => $file['size'],
                'file_type' => $file['type'],
                'api_response' => $apiResponse
            ];
        }
    }

    header('Content-Type: application/json');
    echo json_encode($response);
    exit;
}

function sendToApi($url, $base64Image, $mimeType) {
    $data = json_encode([
        'image' => $base64Image,
        'mime_type' => $mimeType
    ]);

    $ch = curl_init($url);
    curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
    curl_setopt($ch, CURLOPT_HTTPHEADER, [
        'Content-Type: application/json',
        'Content-Length: ' . strlen($data)
    ]);
    curl_setopt($ch, CURLOPT_POST, true);
    curl_setopt($ch, CURLOPT_POSTFIELDS, $data);

    $result = curl_exec($ch);
    $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    if ($httpCode !== 200) {
        return ['status' => 'error', 'message' => 'Erro na comunicação com API', 'http_code' => $httpCode];
    }

    return json_decode($result, true);
}
?>
