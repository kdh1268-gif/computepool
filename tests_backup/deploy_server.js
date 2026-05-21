const Client = require('ssh2-sftp-client');
const { Client: SSHClient } = require('ssh2');
const path = require('path');

const config = {
    host: '141.164.41.138',
    port: 22,
    username: 'root',
    password: 'Ty4=YF]Sohiofk#h'
};

async function deploy() {
    const sftp = new Client();
    try {
        console.log('Connecting SFTP...');
        await sftp.connect(config);
        
        console.log('Uploading package.json...');
        await sftp.put(path.join(__dirname, 'Central_Server', 'package.json'), '/root/Central_Server/package.json');
        
        console.log('Uploading db.js...');
        await sftp.put(path.join(__dirname, 'Central_Server', 'db.js'), '/root/Central_Server/db.js');
        
        console.log('Uploading server_mongo.js as server.js...');
        await sftp.put(path.join(__dirname, 'Central_Server', 'server_mongo.js'), '/root/Central_Server/server.js');
        
        console.log('Uploading login_external.html...');
        await sftp.put(path.join(__dirname, 'Central_Server', 'login_external.html'), '/root/Central_Server/login_external.html');

        
        console.log('Creating admin_dashboard dir...');
        try { await sftp.mkdir('/root/Central_Server/admin_dashboard'); } catch(e) {}
        
        console.log('Uploading admin_dashboard/index.html...');
        await sftp.put(path.join(__dirname, 'Central_Server', 'admin_dashboard', 'index.html'), '/root/Central_Server/admin_dashboard/index.html');
        
        console.log('Uploading admin_dashboard/login.html...');
        await sftp.put(path.join(__dirname, 'Central_Server', 'admin_dashboard', 'login.html'), '/root/Central_Server/admin_dashboard/login.html');
        
        await sftp.end();
        console.log('Upload complete.');
        
        console.log('Starting SSH to run PM2...');
        const conn = new SSHClient();
        conn.on('ready', () => {
            console.log('SSH Ready');
            conn.exec('cd /root/Central_Server && npm install mongoose && npm install && pm2 restart server', (err, stream) => {
                if (err) throw err;
                stream.on('close', (code, signal) => {
                    console.log('PM2 Started successfully');
                    conn.end();
                }).on('data', (data) => {
                    console.log('STDOUT: ' + data);
                }).stderr.on('data', (data) => {
                    console.log('STDERR: ' + data);
                });
            });
        }).connect(config);
        
    } catch (err) {
        console.error(err);
    }
}

deploy();
