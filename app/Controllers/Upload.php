<?php

namespace App\Controllers;

use CodeIgniter\HTTP\ResponseInterface;

class Upload extends BaseController
{
    public function __construct()
    {
        helper(['form', 'url']);
    }

    public function index()
    {
        return view('general/sales/upload_photos');
    }

    public function do_upload()
    {
        // Uma subpasta por empresa quando a instalação atende várias (ver empresa_pasta())
        $uploadDir = WRITEPATH . 'uploads/' . empresa_pasta();


        $allowedTypes = ['image/jpeg', 'image/png'];


        $maxSize = 2 * 1024 * 1024;

        $file = $this->request->getFile('file');
        if (!$file || !$file->isValid()) {
            return $this->response->setJSON([
                'status'  => 'error',
                'message' => 'Nenhum arquivo enviado ou o arquivo é inválido.',
            ])->setStatusCode(ResponseInterface::HTTP_BAD_REQUEST);
        }

        if (!in_array($file->getMimeType(), $allowedTypes)) {
            return $this->response->setJSON([
                'status'  => 'error',
                'message' => 'Apenas arquivos JPEG e PNG são permitidos.',
            ])->setStatusCode(ResponseInterface::HTTP_BAD_REQUEST);
        }

        if ($file->getSize() > $maxSize) {
            return $this->response->setJSON([
                'status'  => 'error',
                'message' => 'O arquivo excede o tamanho máximo permitido de 2 MB.',
            ])->setStatusCode(ResponseInterface::HTTP_BAD_REQUEST);
        }

        $fileName = uniqid('img_') . '.' . $file->getExtension();

        if (!is_dir($uploadDir)) {
            mkdir($uploadDir, 0777, true);
        }

        if ($file->move($uploadDir, $fileName)) {
            $fileUrl = base_url('writable/uploads/' . empresa_pasta() . $fileName);

            return $this->response->setJSON([
                'status'  => 'success',
                'message' => 'Upload realizado com sucesso.',
                'file_url' => $fileUrl,
            ]);
        }

        return $this->response->setJSON([
            'status'  => 'error',
            'message' => 'Erro ao mover o arquivo para a pasta de destino.',
        ])->setStatusCode(ResponseInterface::HTTP_INTERNAL_SERVER_ERROR);
    }
}
