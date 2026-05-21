const { Client: SSHClient } = require('ssh2');

const config = {
    host: '141.164.41.138',
    port: 22,
    username: 'root',
    password: 'Ty4=YF]Sohiofk#h'
};

const conn = new SSHClient();
conn.on('ready', () => {
    conn.exec('pm2 logs server --lines 50 --nostream', (err, stream) => {
        if (err) throw err;
        let output = '';
        stream.on('close', () => {
            console.log(output);
            conn.end();
        }).on('data', (data) => {
            output += data.toString();
        }).stderr.on('data', (data) => {
            output += data.toString();
        });
    });
}).connect(config);
