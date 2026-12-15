<?php

namespace App\Libraries;

use CodeIgniter\Debug\ExceptionHandler;
use CodeIgniter\Debug\ExceptionHandlerInterface;
use CodeIgniter\HTTP\IncomingRequest;
use CodeIgniter\HTTP\RequestInterface;
use CodeIgniter\HTTP\ResponseInterface;
use Config\Exceptions;
use Throwable;

/**
 * Tratador de exceções não tratadas (Config\Exceptions::handler): servidor fora do ar (ServidorForaDoAr ou falha de
 * conexão do cURL) responde 503 com a página "Servidor fora do ar" ou, para chamadas do JS, JSON
 * { fora_do_ar: true, message }. Os demais erros seguem o tratador padrão do CodeIgniter.
 */
class TratadorErros implements ExceptionHandlerInterface
{
    public function __construct(private readonly Exceptions $config)
    {
    }

    public function handle(Throwable $exception, RequestInterface $request, ResponseInterface $response, int $statusCode, int $exitCode): void
    {
        if (! ($request instanceof IncomingRequest) || ! ServidorForaDoAr::eh($exception)) {
            (new ExceptionHandler($this->config))->handle($exception, $request, $response, $statusCode, $exitCode);

            return;
        }

        $response->setStatusCode(503);
        if (str_contains($request->getHeaderLine('accept'), 'text/html')) {
            $response->setContentType('text/html')->setBody(view('errors/html/servidor_fora_do_ar'));
        } else {
            $response->setJSON(['fora_do_ar' => true, 'message' => ServidorForaDoAr::MENSAGEM, 'mensagem' => ServidorForaDoAr::MENSAGEM]);
        }
        $response->send();

        if (ENVIRONMENT !== 'testing') {
            exit($exitCode); // @codeCoverageIgnore
        }
    }
}
