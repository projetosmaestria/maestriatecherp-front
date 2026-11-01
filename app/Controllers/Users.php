<?php

namespace App\Controllers;

class Users extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];

    public function __construct() {
        $this->styles = [
            '/plugins/toastr/toastr.min.css'
        ];

        $this->scripts = [
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
            '/plugins/datatables-buttons/js/dataTables.buttons.min.js',
            '/plugins/datatables-buttons/js/buttons.bootstrap4.min.js',
            '/plugins/jszip/jszip.min.js',
            '/plugins/pdfmake/vfs_fonts.js',
            '/plugins/datatables-buttons/js/buttons.html5.min.js',
            '/plugins/datatables-buttons/js/buttons.print.min.js',
            '/plugins/datatables-buttons/js/buttons.colVis.min.js',
            '/plugins/datatables-buttons/js/pdfmake.min.js',
            '/plugins/datatables-buttons/js/vfs_fonts.js',
            '/plugins/moment/moment.min.js',
            '/plugins/inputmask/jquery.inputmask.min.js',
            '/plugins/toastr/toastr.min.js'
        ];

        $this->scripts_m = [];

        $this->context = [
            'pagetitle' => "Usuário",
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'styles' => $this->styles,
            'scripts' => $this->scripts,
            'scripts_m' => $this->scripts_m
        ];
    }

    public function profile() {

        $this->styles[] = '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css';
        $this->scripts[] = '/plugins/datatables-checkboxes/js/dataTables.checkboxes.min.js';
        $this->scripts[] = '/plugins/bootstrap-switch/js/bootstrap-switch.min.js';
        $this->scripts_m[] = '/dist/js/general/users/profile.js';
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        $this->context['estados'] = get_uf();
        return view('users/profile', $this->context);
    }

    /** Pasta das fotos dos colaboradores (por empresa, fora da pasta pública). */
    private function pastaFotos(): string
    {
        return WRITEPATH . 'uploads/' . empresa_pasta() . 'colaboradores/';
    }

    /**
     * POST users/foto (arquivo "foto"): grava a foto do próprio usuário e manda o nome do arquivo para a API
     * (PUT /colaborador/perfil). Aceita JPEG, PNG ou WebP até 2 MB.
     */
    public function enviarFoto()
    {
        helper('Curl');
        $arquivo = $this->request->getFile('foto');
        if (!$arquivo || !$arquivo->isValid()) {
            return $this->response->setStatusCode(422)->setJSON(['message' => 'Escolha uma imagem.']);
        }
        $tipos = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'];
        $mime = $arquivo->getMimeType();
        if (!isset($tipos[$mime]) || $arquivo->getSize() > 2 * 1024 * 1024) {
            return $this->response->setStatusCode(422)->setJSON(['message' => 'A foto deve ser JPEG, PNG ou WebP, com até 2 MB.']);
        }
        $codigo = (int) (session()->get('user_data')['id'] ?? 0);
        $nome = 'u' . $codigo . '_' . bin2hex(random_bytes(6)) . '.' . $tipos[$mime];
        $pasta = $this->pastaFotos();
        if (!is_dir($pasta)) {
            mkdir($pasta, 0775, true);
        }
        $arquivo->move($pasta, $nome);

        $curl = \Config\Services::curlrequest(curl_opts());
        $resposta = $curl->request('PUT', 'colaborador/perfil', ['json' => ['foto_perfil' => $nome], 'http_errors' => false]);
        if ($resposta->getStatusCode() !== 200) {
            @unlink($pasta . $nome);
            $dados = json_decode((string) $resposta->getBody());
            return $this->response->setStatusCode($resposta->getStatusCode())->setJSON(['message' => $dados->message ?? 'Não foi possível gravar a foto.']);
        }
        // Remove as fotos anteriores do usuário
        foreach (glob($pasta . 'u' . $codigo . '_*') ?: [] as $antiga) {
            if (basename($antiga) !== $nome) {
                @unlink($antiga);
            }
        }
        return $this->response->setJSON(['message' => 'Foto atualizada.', 'foto' => $nome]);
    }

    /** GET users/foto/{codigo}: foto de um colaborador (usuário logado). */
    public function foto($codigo)
    {
        helper('Curl');
        $curl = \Config\Services::curlrequest(curl_opts());
        $resposta = $curl->request('GET', 'colaborador/' . (int) $codigo, ['http_errors' => false]);
        $dados = json_decode((string) $resposta->getBody());
        $nome = $dados->foto_perfil ?? '';
        $caminho = $this->pastaFotos() . basename((string) $nome);
        if (!$nome || !preg_match('/^[A-Za-z0-9_-]+\.(jpg|jpeg|png|webp)$/', $nome) || !is_file($caminho)) {
            return $this->response->setStatusCode(404)->setBody('');
        }
        return $this->response->setContentType(mime_content_type($caminho) ?: 'image/jpeg')
            ->setHeader('Cache-Control', 'private, max-age=300')->setBody(file_get_contents($caminho));
    }
}
