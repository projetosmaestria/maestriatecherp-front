FROM composer:2 AS composer

FROM php:8.4-apache

RUN apt-get update && apt-get install -y --no-install-recommends \
        libicu-dev \
        libzip-dev \
        libpng-dev \
        libonig-dev \
        libxml2-dev \
        unzip \
        git \
        openssl \
    && docker-php-ext-install -j"$(nproc)" intl gd zip mbstring xml \
    && a2enmod rewrite ssl \
    && rm -rf /var/lib/apt/lists/*

COPY --from=composer /usr/bin/composer /usr/bin/composer
COPY docker/apache-vhost.conf /etc/apache2/sites-available/000-default.conf
COPY docker/apache-ssl-vhost.conf /etc/apache2/sites-available/000-default-ssl.conf
RUN a2ensite 000-default-ssl \
    && mkdir -p /etc/apache2/ssl \
    && openssl req -x509 -nodes -days 825 -newkey rsa:2048 \
        -keyout /etc/apache2/ssl/localhost.key \
        -out /etc/apache2/ssl/localhost.crt \
        -subj "/CN=localhost" \
        -addext "subjectAltName=DNS:localhost,IP:127.0.0.1"

WORKDIR /var/www/html

COPY composer.json composer.lock ./
RUN composer install --no-dev --no-scripts --no-autoloader --prefer-dist

COPY . .
RUN composer dump-autoload --optimize \
    && chown -R www-data:www-data writable \
    && chmod -R 775 writable

EXPOSE 80 443
