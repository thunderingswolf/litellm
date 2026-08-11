const target = process.env.PROXY_TARGET || 'https://192.168.0.110:18443';

const commonOptions = {
  target,
  secure: false,
  changeOrigin: true,
  logLevel: 'debug'
};

module.exports = {
  '/v2/login': commonOptions,
  '/credentials': commonOptions,
  '/team': commonOptions,
  '/key': commonOptions,
  '/model/info': commonOptions,
  '/model/new': commonOptions,
  '/model/delete': commonOptions,
  '/spend': commonOptions,
  '/ui/audit': commonOptions,
  '/user': commonOptions
};
