module.exports = {
  apps: [
    {
      name: 'computepool-server',
      script: './server_mongo.js',
      instances: 'max',             // Cluster mode utilizing all CPU cores
      exec_mode: 'cluster',         // Enables seamless zero-downtime reloads
      watch: false,
      env: {
        NODE_ENV: 'production',
        PORT: 3000
      },
      listen_timeout: 5000,         // Wait for app ready signal
      kill_timeout: 3000,           // Graceful shutdown period
      wait_ready: true,             // PM2 waits for process.send('ready')
      max_memory_restart: '1G'
    }
  ]
};
