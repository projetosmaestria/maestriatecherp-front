<?php

namespace Config;

use CodeIgniter\Config\BaseService;

/**
 * Services Configuration file.
 *
 * Services are simply other classes/libraries that the system uses
 * to do its job. This is used by CodeIgniter to allow the core of the
 * framework to be swapped out easily without affecting the usage within
 * the rest of your application.
 *
 * This file holds any application-specific services, or service overrides
 * that you might need. An example has been included with the general
 * method format you should use for your service methods. For more examples,
 * see the core Services file at system/Config/Services.php.
 */
class Services extends BaseService
{
    /*
     * public static function example($getShared = true)
     * {
     *     if ($getShared) {
     *         return static::getSharedInstance('example');
     *     }
     *
     *     return new \CodeIgniter\Example();
     * }
     */

    /**
     * Cliente HTTP com o aviso de servidor fora do ar (App\Libraries\CurlRequestSax): a página do ngrok com o túnel
     * desligado ou um 502/503/504 do proxy lança ServidorForaDoAr em vez de chegar à tela como resposta da API.
     */
    public static function curlrequest(array $options = [], ?\CodeIgniter\HTTP\ResponseInterface $response = null, ?\Config\App $config = null, bool $getShared = true)
    {
        if ($getShared) {
            return static::getSharedInstance('curlrequest', $options, $response, $config);
        }

        $config ??= config(\Config\App::class);
        $response ??= new \CodeIgniter\HTTP\Response($config);

        return new \App\Libraries\CurlRequestSax($config, new \CodeIgniter\HTTP\URI($options['baseURI'] ?? null), $response, $options);
    }
}
