#!/bin/sh
# Arranque del backend Laravel dentro de Docker
set -e
cd /var/www/html

# Carpetas que Laravel necesita (están excluidas en .dockerignore)
mkdir -p storage/app/public storage/framework/cache/data storage/framework/sessions storage/framework/views storage/logs bootstrap/cache
chown -R www-data:www-data storage bootstrap/cache

# Esperar a MySQL
echo "[entrypoint] Esperando a MySQL en ${DB_HOST}:${DB_PORT}..."
i=0
until php -r 'try { new PDO("mysql:host=".getenv("DB_HOST").";port=".getenv("DB_PORT").";dbname=".getenv("DB_DATABASE"), getenv("DB_USERNAME"), getenv("DB_PASSWORD")); exit(0);} catch (Exception $e) { exit(1);} ' ; do
  i=$((i+1))
  if [ "$i" -ge 60 ]; then echo "[entrypoint] MySQL no respondió a tiempo"; break; fi
  sleep 2
done

# Enlace público para fotos de perfil y certificados
php artisan storage:link >/dev/null 2>&1 || true

# Migraciones pendientes (la BD inicial se carga desde database/gym_track_db.sql)
php artisan migrate --force || echo "[entrypoint] Aviso: migrate devolvió error"

# Cuentas de demostración (idempotente)
php artisan db:seed --class=DemoUsersSeeder --force || echo "[entrypoint] Aviso: no se pudieron crear las cuentas demo"

php artisan config:clear >/dev/null 2>&1 || true

exec "$@"
