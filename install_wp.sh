#!/bin/bash
set -e

echo "Downloading wp-cli..."
curl -O https://raw.githubusercontent.com/wp-cli/builds/gh-pages/phar/wp-cli.phar
chmod +x wp-cli.phar
mv wp-cli.phar /usr/local/bin/wp

echo "Starting MariaDB..."
service mariadb start || service mysql start

echo "Creating database..."
mysql -e "CREATE DATABASE IF NOT EXISTS wordpress; CREATE USER IF NOT EXISTS 'wpuser'@'localhost' IDENTIFIED BY 'wppass'; GRANT ALL PRIVILEGES ON wordpress.* TO 'wpuser'@'localhost'; FLUSH PRIVILEGES;"

echo "Downloading WordPress..."
mkdir -p /var/www/html
cd /var/www/html
wp core download --allow-root

echo "Configuring WordPress..."
wp core config --dbname=wordpress --dbuser=wpuser --dbpass=wppass --allow-root

echo "Installing WordPress..."
wp core install --url="http://localhost" --title="Test Site" --admin_user="admin" --admin_password="password" --admin_email="test@example.com" --allow-root

echo "Copying plugin..."
cp -r /app/applet/extracted_plugin_local/wp-newsmaster /var/www/html/wp-content/plugins/

echo "Activating plugin..."
wp plugin activate wp-newsmaster --allow-root

echo "Done!"
