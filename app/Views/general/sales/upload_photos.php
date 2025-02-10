<?= $this->extend('templates/admin_template') ?>
<?= $this->section('content') ?>

<?php
if (!function_exists('base_url')) {
    function base_url($path = '') {
        return 'http://localhost:8080/' . $path;
    }
}

$uploadDir = $_SERVER['DOCUMENT_ROOT'] . '/uploads/';
$uploadUrl = base_url('uploads/') . '/';
$allowedTypes = ['image/jpeg', 'image/png'];
$maxSize = 5 * 1024 * 1024;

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
    } elseif ($file['size'] > $maxSize) {
        $response = [
            'status' => 'error',
            'message' => 'O arquivo excede o tamanho máximo permitido de 2 MB.',
        ];
    } else {
        $fileName = uniqid('img_') . '.' . pathinfo($file['name'], PATHINFO_EXTENSION);
        $filePath = $uploadDir . $fileName;
        $fileUrl = $uploadUrl . $fileName;

        if (!is_dir($uploadDir)) {
            mkdir($uploadDir, 0777, true);
        }

        if (move_uploaded_file($file['tmp_name'], $filePath)) {
            $response = [
                'status' => 'success',
                'message' => 'Upload realizado com sucesso.',
                'file_url' => $fileUrl,
                'file_name' => $fileName,
                'file_size' => $file['size'],
                'file_type' => $file['type']
            ];
        } else {
            $response = [
                'status' => 'error',
                'message' => 'Erro ao mover o arquivo para a pasta de destino.',
            ];
        }
    }
    header('Content-Type: application/json');
    echo json_encode($response);
    exit;
}
?>

<?= $this->endSection() ?>
