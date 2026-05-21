const { Client } = require('ssh2');

const conn = new Client();
conn.on('ready', () => {
    conn.exec('pm2 logs --lines 20 --nostream', (err, stream) => {
        if (err) throw err;
        stream.on('close', (code, signal) => {
            conn.end();
        }).on('data', (data) => {
            console.log('' + data);
        }).stderr.on('data', (data) => {
            console.error('' + data);
        });
    });
}).connect({
    host: '141.164.41.138',
    port: 22,
    username: 'root',
    password: 'Ty4=YF]Sohiofk#h'
});
