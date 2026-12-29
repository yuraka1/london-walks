mkdir -p out; openssl req -x509 -newkey rsa:2048 -nodes -keyout out/k.pem -out out/c.pem -days 2 -subj /CN=localhost 2>/dev/null
node sw15.js
