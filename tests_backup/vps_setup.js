const { Client } = require('ssh2');
const fs = require('fs');
const path = require('path');

const conn = new Client();
const config = {
    host: '141.164.41.138',
    port: 22,
    username: 'root',
    password: 'Ty4=YF]Sohiofk#h'
};

const setupCommands = [
    // 1. Update and install prerequisites
    'apt-get update -y',
    'apt-get install -y curl wget gnupg nano nginx',
    
    // 2. Install Node.js 20
    'curl -fsSL https://deb.nodesource.com/setup_20.x | bash -',
    'apt-get install -y nodejs',
    
    // 3. Install PM2
    'npm install -g pm2',
    
    // 4. Install MongoDB
    'curl -fsSL https://www.mongodb.org/static/pgp/server-7.0.asc | \
     gpg -o /usr/share/keyrings/mongodb-server-7.0.gpg \
     --dearmor --yes',
    'echo "deb [ arch=amd64,arm64 signed-by=/usr/share/keyrings/mongodb-server-7.0.gpg ] https://repo.mongodb.org/apt/ubuntu jammy/mongodb-org/7.0 multiverse" | tee /etc/apt/sources.list.d/mongodb-org-7.0.list',
    'apt-get update -y',
    'apt-get install -y mongodb-org',
    'systemctl start mongod',
    'systemctl enable mongod',
    
    // 5. Configure NGINX reverse proxy for port 3000
    `cat << 'EOF' > /etc/nginx/sites-available/default
server {
    listen 80 default_server;
    listen [::]:80 default_server;
    server_name computepool.app;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
EOF`,
    'systemctl restart nginx',
    
    // 6. Create app directory
    'mkdir -p /root/Central_Server'
];

conn.on('ready', () => {
    console.log('SSH Client :: ready');
    
    let index = 0;
    
    function runNextCommand() {
        if (index >= setupCommands.length) {
            console.log('All setup commands executed successfully.');
            conn.end();
            return;
        }
        
        const cmd = setupCommands[index];
        console.log(`Executing: ${cmd.substring(0, 50)}...`);
        
        conn.exec(cmd, (err, stream) => {
            if (err) throw err;
            stream.on('close', (code, signal) => {
                console.log(`Command closed with code ${code}`);
                index++;
                runNextCommand();
            }).on('data', (data) => {
                console.log('STDOUT: ' + data);
            }).stderr.on('data', (data) => {
                console.log('STDERR: ' + data);
            });
        });
    }
    
    runNextCommand();
}).connect(config);

conn.on('error', (err) => {
    console.error('SSH Connection Error: ', err);
});
